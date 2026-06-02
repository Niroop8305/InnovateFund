import express from "express";
import multer from "multer";
import crypto from "crypto";
import Idea from "../models/Idea.js";
import User from "../models/User.js";
import AccessRequest from "../models/AccessRequest.js";
import { requireRole, optionalAuth } from "../middleware/auth.js";
import { validateRequest, schemas } from "../middleware/validation.js";
import { uploadFileToFirebase, generateImpactScore, deleteFileFromFirebase, fetchGitHubMetrics } from "../utils/helpers.js";
import { sendNotification } from "../controllers/notificationController.js";
import { sendEmail } from "../utils/emailService.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});
// Update (edit) an idea (only by creator)
router.put("/:id", requireRole(["innovator"]), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }
    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }
    // Only allow updating certain fields
    const allowedFields = [
      "title",
      "description",
      "category",
      "stage",
      "fundingGoal",
      "tags",
      "status",
      "githubRepoUrl",
      "liveDemoUrl",
      "investorOnly",
      "stealthMode",
      "stealthTeaser",
    ];
    let githubRepoChanged = false;
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === "githubRepoUrl" && idea.githubRepoUrl !== req.body[field]) {
          githubRepoChanged = true;
        }
        idea[field] = req.body[field];
      }
    });

    if (githubRepoChanged && idea.githubRepoUrl) {
      const metrics = await fetchGitHubMetrics(idea.githubRepoUrl);
      if (metrics) idea.githubMetrics = metrics;
    } else if (githubRepoChanged && !idea.githubRepoUrl) {
      idea.githubMetrics = undefined;
    }

    await idea.save();
    await idea.populate("creator", "name profilePicture company");
    res.json({ message: "Idea updated successfully", idea });
  } catch (error) {
    console.error("Update idea error:", error);
    res.status(500).json({ message: "Server error", details: error.message });
  }
});

// Delete an idea (only by creator)
router.delete("/:id", requireRole(["innovator"]), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }
    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }
    // Delete all attachments from Firebase
    if (idea.attachments && idea.attachments.length > 0) {
      for (const attachment of idea.attachments) {
        if (attachment.fileUrl) {
          try {
            await deleteFileFromFirebase(attachment.fileUrl);
          } catch (err) {
            console.error("Failed to delete attachment from Firebase:", err);
          }
        }
      }
    }

    await Idea.findByIdAndDelete(req.params.id);
    res.json({ message: "Idea deleted successfully" });
  } catch (error) {
    console.error("Delete idea error:", error);
    res.status(500).json({ message: "Server error", details: error.message });
  }
});

// Get all published ideas with filtering and pagination
router.get("/", optionalAuth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      stage,
      search,
      sortBy = "createdAt",
    } = req.query;
    const skip = (page - 1) * limit;

    const filter = { status: "published" };

    if (category) filter.category = category;
    if (stage) filter.stage = stage;
    if (search) {
      filter.$text = { $search: search };
    }

    // Investor-Only Visibility Logic
    if (!req.user || req.user.userType !== "investor") {
      filter.$or = [
        { investorOnly: { $ne: true } },
        ...(req.user ? [{ creator: req.user._id }] : []),
      ];
    }

    const sortOptions = {
      createdAt: { createdAt: -1 },
      likes: { likes: -1 },
      funding: { currentFunding: -1 },
      impact: { impactScore: -1 },
    };

    let ideas = await Idea.find(filter)
      .populate("creator", "name profilePicture company")
      .populate("likes.user", "name")
      .populate("comments.user", "name profilePicture")
      .sort(sortOptions[sortBy] || { createdAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    // Redact Stealth Mode ideas
    ideas = ideas.map((idea) => {
      const ideaObj = idea.toObject();
      if (ideaObj.stealthMode) {
        const isCreator = req.user && ideaObj.creator._id.toString() === req.user._id.toString();
        const isApproved = req.user && ideaObj.approvedViewers && ideaObj.approvedViewers.some(id => id.toString() === req.user._id.toString());
        
        if (!isCreator && !isApproved) {
          ideaObj.title = "Confidential Idea";
          ideaObj.description = ideaObj.stealthTeaser || "This idea is in stealth mode.";
          ideaObj.attachments = [];
          ideaObj.githubRepoUrl = null;
          ideaObj.liveDemoUrl = null;
          ideaObj._isRedacted = true;
        }
      }
      return ideaObj;
    });

    const total = await Idea.countDocuments(filter);

    res.json({
      ideas,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        hasNext: skip + limit < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Get ideas error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get single idea by ID
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const idea = await Idea.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    )
      .populate("creator", "name profilePicture company bio")
      .populate("collaborators.user", "name profilePicture")
      .populate("likes.user", "name")
      .populate("comments.user", "name profilePicture")
      .populate("investments.investor", "name profilePicture company");

    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    // Protection logic for investorOnly ideas
    if (idea.investorOnly && (!req.user || (req.user.userType !== "investor" && idea.creator._id.toString() !== req.user._id.toString()))) {
      return res.status(403).json({ message: "This idea is restricted to investors only." });
    }

    let ideaObj = idea.toObject();

    // Redact Stealth Mode idea
    if (ideaObj.stealthMode) {
      const isCreator = req.user && ideaObj.creator._id.toString() === req.user._id.toString();
      const isApproved = req.user && ideaObj.approvedViewers && ideaObj.approvedViewers.some(id => id.toString() === req.user._id.toString());
      
      if (!isCreator && !isApproved) {
        ideaObj.title = "Confidential Idea";
        ideaObj.description = ideaObj.stealthTeaser || "This idea is in stealth mode.";
        ideaObj.attachments = [];
        ideaObj.githubRepoUrl = null;
        ideaObj.liveDemoUrl = null;
        ideaObj._isRedacted = true; // Flag for frontend
      }
    }

    res.json({ idea: ideaObj });
  } catch (error) {
    console.error("Get idea error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Create new idea
router.post(
  "/",
  requireRole(["innovator"]),
  validateRequest(schemas.createIdea),
  async (req, res) => {
    try {
      const { title, description, category, stage, fundingGoal, tags, githubRepoUrl, liveDemoUrl, investorOnly, stealthMode, stealthTeaser } =
        req.body;

      // Generate AI impact score (dummy implementation)
      const impactScore = await generateImpactScore({
        title,
        description,
        category,
        stage,
      });

      let githubMetrics = undefined;
      if (githubRepoUrl) {
        githubMetrics = await fetchGitHubMetrics(githubRepoUrl);
      }

      // Generate digital proof of origin
      const hashContent = `${title}:${description}:${req.user._id}:${Date.now()}`;
      const certificateHash = crypto.createHash('sha256').update(hashContent).digest('hex');

      const idea = new Idea({
        title,
        description,
        category,
        stage,
        fundingGoal,
        tags: tags || [],
        creator: req.user._id,
        impactScore,
        githubRepoUrl,
        liveDemoUrl,
        githubMetrics: githubMetrics || undefined,
        certificateHash,
        investorOnly: investorOnly || false,
        stealthMode: stealthMode || false,
        stealthTeaser: stealthTeaser || "",
      });

      await idea.save();
      await idea.populate("creator", "name profilePicture company");

      res.status(201).json({
        message: "Idea created successfully",
        idea,
      });
    } catch (error) {
      console.error("Create idea error:", error);
      if (error.name === "ValidationError") {
        return res
          .status(400)
          .json({ message: "Validation error", details: error.message });
      }
      if (error.code && error.code === 11000) {
        return res
          .status(400)
          .json({ message: "Duplicate key error", details: error.keyValue });
      }
      res.status(500).json({ message: "Server error", details: error.message });
    }
  }
);

// Upload files for idea
router.post("/:id/upload", upload.array("files", 5), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);

    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const uploadedFiles = [];

    for (const file of req.files) {
      try {
        const fileUrl = await uploadFileToFirebase(file, `ideas/${idea._id}`);
        uploadedFiles.push({
          fileName: file.originalname,
          fileUrl,
          fileType: file.mimetype,
        });
      } catch (uploadError) {
        console.error("File upload error:", uploadError);
      }
    }

    idea.attachments.push(...uploadedFiles);
    await idea.save();

    res.json({
      message: "Files uploaded successfully",
      files: uploadedFiles,
    });
  } catch (error) {
    console.error("Upload files error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Delete an attachment from an idea
router.delete("/:id/attachments/:attachmentId", requireRole(["innovator"]), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);

    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const initialLength = idea.attachments.length;
    let deletedAttachmentUrl = null;
    
    idea.attachments = idea.attachments.filter((att) => {
      if (att._id.toString() === req.params.attachmentId) {
        deletedAttachmentUrl = att.fileUrl;
        return false;
      }
      return true;
    });

    if (idea.attachments.length === initialLength) {
      return res.status(404).json({ message: "Attachment not found" });
    }

    // Delete from Firebase
    if (deletedAttachmentUrl) {
      try {
        await deleteFileFromFirebase(deletedAttachmentUrl);
      } catch (err) {
        console.error("Failed to delete attachment from Firebase:", err);
      }
    }

    await idea.save();

    res.json({ message: "Attachment deleted successfully", idea });
  } catch (error) {
    console.error("Delete attachment error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Like/unlike idea
router.post("/:id/like", async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);

    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    const existingLike = idea.likes.find(
      (like) => like.user.toString() === req.user._id.toString()
    );

    if (existingLike) {
      // Unlike
      idea.likes = idea.likes.filter(
        (like) => like.user.toString() !== req.user._id.toString()
      );
    } else {
      // Like
      idea.likes.push({ user: req.user._id });

      // Send notification to idea creator
      if (idea.creator.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipient: idea.creator,
          sender: req.user._id,
          type: "idea_liked",
          title: "Your idea was liked!",
          message: `${req.user.name} liked your idea "${idea.title}"`,
          relatedItem: {
            itemType: "idea",
            itemId: idea._id,
          },
          actionUrl: `/ideas/${idea._id}`,
        });
      }
    }

    await idea.save();

    res.json({
      message: existingLike ? "Idea unliked" : "Idea liked",
      likesCount: idea.likes.length,
    });
  } catch (error) {
    console.error("Like idea error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Add comment to idea
router.post(
  "/:id/comments",
  validateRequest(schemas.addComment),
  async (req, res) => {
    try {
      const { content } = req.body;
      const idea = await Idea.findById(req.params.id);

      if (!idea) {
        return res.status(404).json({ message: "Idea not found" });
      }

      const comment = {
        user: req.user._id,
        content,
        createdAt: new Date(),
      };

      idea.comments.push(comment);
      await idea.save();

      await idea.populate("comments.user", "name profilePicture");

      // Send notification to idea creator
      if (idea.creator.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipient: idea.creator,
          sender: req.user._id,
          type: "idea_commented",
          title: "New comment on your idea",
          message: `${req.user.name} commented on your idea "${idea.title}"`,
          relatedItem: {
            itemType: "idea",
            itemId: idea._id,
          },
          actionUrl: `/ideas/${idea._id}`,
        });
      }

      res.status(201).json({
        message: "Comment added successfully",
        comment: idea.comments[idea.comments.length - 1],
      });
    } catch (error) {
      console.error("Add comment error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// Request to join as collaborator
router.post("/:id/collaborate", async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);

    if (!idea) {
      return res.status(404).json({ message: "Idea not found" });
    }

    if (idea.creator.toString() === req.user._id.toString()) {
      return res
        .status(400)
        .json({ message: "You cannot collaborate on your own idea" });
    }

    const existingCollaborator = idea.collaborators.find(
      (collab) => collab.user.toString() === req.user._id.toString()
    );

    if (existingCollaborator) {
      return res
        .status(400)
        .json({ message: "You are already a collaborator" });
    }

    // Send collaboration request notification
    await sendNotification({
      recipient: idea.creator,
      sender: req.user._id,
      type: "collaboration_request",
      title: "Collaboration Request",
      message: `${req.user.name} wants to collaborate on "${idea.title}"`,
      relatedItem: {
        itemType: "idea",
        itemId: idea._id,
      },
      actionUrl: `/ideas/${idea._id}`,
    });

    res.json({ message: "Collaboration request sent successfully" });
  } catch (error) {
    console.error("Collaborate request error:", error);
    res.status(500).json({ message: "Server error" });
  }
});
// ==========================================
// STEALTH MODE: Access Requests
// ==========================================

// Request access to a stealth idea (investor only)
router.post("/:id/request-access", requireRole(["investor"]), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) return res.status(404).json({ message: "Idea not found" });
    if (!idea.stealthMode) return res.status(400).json({ message: "Idea is not in stealth mode" });

    // Check if already requested
    const existing = await AccessRequest.findOne({ idea: idea._id, user: req.user._id });
    if (existing) {
      return res.status(400).json({ message: "You have already requested access." });
    }

    const request = new AccessRequest({
      idea: idea._id,
      user: req.user._id,
      status: "pending"
    });
    await request.save();

    // Send notification to creator
    await sendNotification({
      recipient: idea.creator,
      sender: req.user._id,
      type: "access_request",
      title: "Access Request",
      message: `${req.user.name} has requested access to view your confidential idea "${idea.title}".`,
      relatedItem: { itemType: "idea", itemId: idea._id },
      actionUrl: `/ideas/${idea._id}`,
    });

    const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
    await idea.populate("creator");
    if (idea.creator && idea.creator.email) {
      await sendEmail({
        to: idea.creator.email,
        subject: `Access Request: ${idea.title}`,
        template: "notification",
        data: {
          recipientName: idea.creator.name,
          title: "New Access Request",
          message: `${req.user.name} has requested access to view your confidential idea "${idea.title}".`,
          actionUrl: `${FRONTEND_URL}/ideas/${idea._id}`,
        }
      });
    }

    res.json({ message: "Access request sent successfully." });
  } catch (error) {
    console.error("Request access error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get pending access requests (creator only)
router.get("/:id/access-requests", requireRole(["innovator", "investor"]), async (req, res) => {
  try {
    const idea = await Idea.findById(req.params.id);
    if (!idea) return res.status(404).json({ message: "Idea not found" });
    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to view requests" });
    }

    const requests = await AccessRequest.find({ idea: idea._id, status: "pending" })
      .populate("user", "name profilePicture bio company investmentRange");
    
    res.json({ requests });
  } catch (error) {
    console.error("Get access requests error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Approve or Deny access request (creator only)
router.post("/:id/access-requests/:userId/:action", requireRole(["innovator", "investor"]), async (req, res) => {
  try {
    const { action, userId } = req.params;
    if (!["approve", "deny"].includes(action)) {
      return res.status(400).json({ message: "Invalid action" });
    }

    const idea = await Idea.findById(req.params.id);
    if (!idea) return res.status(404).json({ message: "Idea not found" });
    if (idea.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const request = await AccessRequest.findOne({ idea: idea._id, user: userId, status: "pending" });
    if (!request) return res.status(404).json({ message: "Pending request not found" });

    request.status = action === "approve" ? "approved" : "denied";
    request.respondedAt = new Date();
    await request.save();

    if (action === "approve") {
      idea.approvedViewers.push(userId);
      await idea.save();
    }

    // Notify user via in-app notification
    await sendNotification({
      recipient: userId,
      sender: req.user._id,
      type: "system",
      title: `Access ${action === "approve" ? "Granted" : "Denied"}`,
      message: `Your request to view the confidential idea "${idea.title}" has been ${action}d.`,
      relatedItem: { itemType: "idea", itemId: idea._id },
      actionUrl: `/ideas/${idea._id}`,
    });

    const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
    const investor = await User.findById(userId);
    if (investor && investor.email) {
      await sendEmail({
        to: investor.email,
        subject: `Access Request ${action === "approve" ? "Granted" : "Denied"}`,
        template: "notification",
        data: {
          recipientName: investor.name,
          title: `Access ${action === "approve" ? "Granted" : "Denied"}`,
          message: `Your request to view the confidential idea "${idea.title}" has been ${action}d.`,
          actionUrl: `${FRONTEND_URL}/ideas/${idea._id}`,
        }
      });
    }

    res.json({ message: `Access request ${action}d.` });
  } catch (error) {
    console.error("Handle access request error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
