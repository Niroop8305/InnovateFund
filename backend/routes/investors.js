import express from 'express';
import User from '../models/User.js';
import Idea from '../models/Idea.js';
import { requireRole } from '../middleware/auth.js';
import { validateRequest, schemas } from '../middleware/validation.js';
import Razorpay from 'razorpay';
import crypto from 'crypto';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummykey',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret'
});

const router = express.Router();

// Get investor leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const investors = await User.find({ userType: 'investor' })
      .select('name profilePicture company totalInvestments successfulInvestments reputationScore sectorsOfInterest')
      .sort({ reputationScore: -1, totalInvestments: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    const total = await User.countDocuments({ userType: 'investor' });

    res.json({
      investors,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total
      }
    });

  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get sector-specific ideas for investor rooms
router.get('/rooms/:sector', requireRole(['investor']), async (req, res) => {
  try {
    const { sector } = req.params;
    const { page = 1, limit = 12 } = req.query;
    const skip = (page - 1) * limit;

    const validSectors = ['technology', 'healthcare', 'finance', 'education', 'environment', 'social', 'consumer', 'enterprise'];
    
    if (!validSectors.includes(sector)) {
      return res.status(400).json({ message: 'Invalid sector' });
    }

    const ideas = await Idea.find({ 
      category: sector, 
      status: 'published' 
    })
      .populate('creator', 'name profilePicture company')
      .sort({ createdAt: -1, impactScore: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    const total = await Idea.countDocuments({ category: sector, status: 'published' });

    res.json({
      sector,
      ideas,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total
      }
    });

  } catch (error) {
    console.error('Get sector room error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create Razorpay investment order
router.post('/invest/:ideaId/order', requireRole(['investor']), validateRequest(schemas.makeInvestment), async (req, res) => {
  try {
    const { amount } = req.body;
    const { ideaId } = req.params;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid investment amount is required' });
    }

    const idea = await Idea.findById(ideaId);
    if (!idea) {
      return res.status(404).json({ message: 'Idea not found' });
    }

    // Check if already invested
    const existingInvestment = idea.investments.find(inv => 
      inv.investor.toString() === req.user._id.toString()
    );

    if (existingInvestment) {
      return res.status(400).json({ message: 'You have already invested in this idea' });
    }

    // Check if investment exceeds funding goal
    const remainingFunding = idea.fundingGoal - idea.currentFunding;
    if (amount > remainingFunding) {
      return res.status(400).json({ message: `Investment amount exceeds the remaining funding goal of ₹${remainingFunding}` });
    }

    const options = {
      amount: Math.round(amount * 100), // amount in smallest currency unit
      currency: "INR",
      receipt: `inv_${Date.now()}` // Max 40 characters
    };

    // Razorpay Route Automated Transfers
    const creator = await User.findById(idea.creator);
    if (creator && creator.razorpayAccountId) {
      const platformFee = Math.round((amount * 100) * 0.05); // 5% fee
      const transferAmount = Math.round(amount * 100) - platformFee;
      
      options.transfers = [
        {
          account: creator.razorpayAccountId,
          amount: transferAmount,
          currency: "INR",
          notes: {
            ideaId: ideaId.toString(),
            type: "investment"
          },
          on_hold: 0 // Instantly transfer the funds
        }
      ];
    }

    const order = await razorpay.orders.create(options);

    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency
    });

  } catch (error) {
    console.error('Create investment order error:', error);
    if (error.statusCode === 401) {
      return res.status(500).json({ 
        message: 'Payment gateway configuration error. Please ensure valid Razorpay API keys are set in the backend environment.' 
      });
    }
    res.status(500).json({ 
      message: error.error?.description || 'Server error creating order' 
    });
  }
});

// Verify investment payment
router.post('/invest/:ideaId/verify', requireRole(['investor']), async (req, res) => {
  try {
    const { amount, terms, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const { ideaId } = req.params;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid investment amount is required' });
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || 'dummy_secret')
      .update(body.toString())
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    const idea = await Idea.findById(ideaId);
    if (!idea) {
      return res.status(404).json({ message: 'Idea not found' });
    }

    // Add investment
    idea.investments.push({
      investor: req.user._id,
      amount,
      terms: terms || '',
      investedAt: new Date(),
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id
    });

    idea.currentFunding += amount;
    await idea.save();

    // Update investor stats
    req.user.totalInvestments += 1;
    req.user.reputationScore = Math.min(100, req.user.reputationScore + 2);
    await req.user.save();

    // Send notification to idea creator
    const { sendNotification } = await import('../controllers/notificationController.js');
    await sendNotification({
      recipient: idea.creator,
      sender: req.user._id,
      type: 'new_investment',
      title: 'New Investment Received!',
      message: `${req.user.name} invested ₹${amount.toLocaleString()} in your idea "${idea.title}".${terms ? ` Terms: ${terms}` : ''}`,
      relatedItem: {
        itemType: 'idea',
        itemId: idea._id
      },
      actionUrl: `/ideas/${idea._id}`
    });

    res.json({
      message: 'Investment made successfully',
      investment: {
        amount,
        terms,
        investor: req.user.name,
        investedAt: new Date()
      }
    });

  } catch (error) {
    console.error('Verify investment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get investment history for current investor
router.get('/my-investments', requireRole(['investor']), async (req, res) => {
  try {
    const ideas = await Idea.find({
      'investments.investor': req.user._id
    })
      .populate('creator', 'name profilePicture company')
      .select('title description category currentFunding fundingGoal status createdAt investments')
      .sort({ 'investments.investedAt': -1 });

    const investments = ideas.map(idea => {
      const investment = idea.investments.find(inv => 
        inv.investor.toString() === req.user._id.toString()
      );
      return {
        idea: {
          _id: idea._id,
          title: idea.title,
          description: idea.description,
          category: idea.category,
          creator: idea.creator,
          currentFunding: idea.currentFunding,
          fundingGoal: idea.fundingGoal,
          status: idea.status,
          createdAt: idea.createdAt
        },
        investment
      };
    });

    res.json({ investments });

  } catch (error) {
    console.error('Get investments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;