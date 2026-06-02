import express from "express";
import User from "../models/User.js";
import Idea from "../models/Idea.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Middleware to check if user is an admin
const isAdmin = (req, res, next) => {
  if (req.user && req.user.userType === "admin") {
    next();
  } else {
    res.status(403).json({ message: "Access denied: Admins only" });
  }
};

// Protect all admin routes and ensure they are admins
router.use(authMiddleware, isAdmin);

// @route   GET /api/admin/stats
// @desc    Get platform wide statistics
// @access  Private/Admin
router.get("/stats", async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalInnovators = await User.countDocuments({ userType: "innovator" });
    const totalInvestors = await User.countDocuments({ userType: "investor" });
    const totalIdeas = await Idea.countDocuments();

    // Aggregate total funding amount across all ideas
    const fundingData = await Idea.aggregate([
      {
        $group: {
          _id: null,
          totalFundingRaised: { $sum: "$fundingRaised" }
        }
      }
    ]);

    const totalFundingRaised = fundingData.length > 0 ? fundingData[0].totalFundingRaised : 0;

    res.json({
      totalUsers,
      totalInnovators,
      totalInvestors,
      totalIdeas,
      totalFundingRaised,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Private/Admin
router.get("/users", async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    console.error("Admin users error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   DELETE /api/admin/users/:id
// @desc    Delete a user
// @access  Private/Admin
router.delete("/users/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Prevent admin from deleting themselves
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot delete your own admin account" });
    }

    await User.deleteOne({ _id: req.params.id });
    
    // Optionally: delete all ideas created by this user
    await Idea.deleteMany({ creator: req.params.id });

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Admin delete user error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/admin/ideas
// @desc    Get all ideas
// @access  Private/Admin
router.get("/ideas", async (req, res) => {
  try {
    const ideas = await Idea.find()
      .populate("creator", "name email")
      .sort({ createdAt: -1 });
    res.json(ideas);
  } catch (error) {
    console.error("Admin ideas error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   DELETE /api/admin/ideas/:id
// @desc    Delete an idea
// @access  Private/Admin
router.delete("/ideas/:id", async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    await Idea.deleteOne({ _id: req.params.id });
    res.json({ message: "Idea deleted successfully" });
  } catch (error) {
    console.error("Admin delete idea error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
