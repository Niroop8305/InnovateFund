import express from "express";
import Ticket from "../models/Ticket.js";
import User from "../models/User.js";
import { authMiddleware } from "../middleware/auth.js";
import { sendEmail } from "../utils/emailService.js";
import { sendNotification } from "../controllers/notificationController.js";

const router = express.Router();

// Admin middleware
const isAdmin = (req, res, next) => {
  if (req.user?.userType === "admin") return next();
  return res.status(403).json({ message: "Access denied: Admins only" });
};

// ─── USER ROUTES ─────────────────────────────────────────────────────────────

// POST /api/tickets — Create a new ticket
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { title, description, category, priority } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: "Title and description are required" });
    }

    const ticket = await Ticket.create({
      creator: req.user._id,
      title,
      description,
      category: category || "other",
      priority: priority || "medium",
    });

    res.status(201).json({ message: "Ticket submitted successfully", ticket });
  } catch (err) {
    console.error("Create ticket error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/tickets/my — Get logged-in user's own tickets
router.get("/my", authMiddleware, async (req, res) => {
  try {
    const tickets = await Ticket.find({ creator: req.user._id }).sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    console.error("Get my tickets error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────

// GET /api/tickets — Get all tickets (admin only)
router.get("/", authMiddleware, isAdmin, async (req, res) => {
  try {
    const { status, priority } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const tickets = await Ticket.find(filter)
      .populate("creator", "name email userType")
      .sort({ createdAt: -1 });

    res.json(tickets);
  } catch (err) {
    console.error("Get all tickets error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/tickets/:id — Get a single ticket (creator only OR admin)
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate("creator", "name email");
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });

    const isOwner = ticket.creator._id.toString() === req.user._id.toString();
    const isAdminUser = req.user.userType === "admin";
    if (!isOwner && !isAdminUser) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(ticket);
  } catch (err) {
    console.error("Get ticket error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// PATCH /api/tickets/:id/status — Update status + admin reply (admin only)
router.patch("/:id/status", authMiddleware, isAdmin, async (req, res) => {
  try {
    const { status, adminReply, adminNotes } = req.body;
    if (!status) return res.status(400).json({ message: "Status is required" });

    const ticket = await Ticket.findById(req.params.id).populate("creator", "name email");
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });

    ticket.status = status;
    if (adminReply !== undefined) ticket.adminReply = adminReply;
    if (adminNotes !== undefined) ticket.adminNotes = adminNotes;
    if (status === "resolved" || status === "closed") {
      ticket.resolvedAt = new Date();
    }
    await ticket.save();

    // ── In-app notification to user (via sendNotification for Socket.IO + FCM) ──
    const notifMessage = adminReply
      ? `Your ticket "${ticket.title}" is now "${status.replace("_", " ")}". Admin replied: "${adminReply.substring(0, 80)}${adminReply.length > 80 ? "..." : ""}"`
      : `Your ticket "${ticket.title}" status has been updated to "${status.replace("_", " ")}"`;

    await sendNotification({
      recipient: ticket.creator._id,
      type: "ticket_update",
      title: "Support Ticket Updated",
      message: notifMessage,
      relatedItem: { itemType: "ticket", itemId: ticket._id },
      actionUrl: "/support",
    });

    // ── Email notification to user (never to admin) ──
    const user = ticket.creator;
    if (user?.email) {
      sendEmail({
        to: user.email,
        subject: `[InnovateFund Support] Ticket Update: ${ticket.title}`,
        template: "ticketUpdate",
        data: {
          recipientName: user.name,
          ticketTitle: ticket.title,
          status,
          adminReply,
        },
      }).catch((e) => console.error("[tickets] Email error:", e.message));
    }

    res.json({ message: "Ticket updated successfully", ticket });
  } catch (err) {
    console.error("Update ticket status error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
