import express from "express";
import { Chat, Message } from "../models/Chat.js";
import { validateRequest, schemas } from "../middleware/validation.js";
import { io } from "../server.js";
import {
  getMessagesFromFirestore,
  addMessageToFirestore,
  deleteMessageFromFirestore,
  hideMessageFromFirestore,
} from "../utils/firebaseChat.js";
import { syncMessageToMongo } from "../services/chatSyncWorker.js";
import User from "../models/User.js";
import multer from "multer";
import { uploadFileToFirebase } from "../utils/helpers.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Get all chats for current user
router.get("/", async (req, res) => {
  try {
    const chats = await Chat.find({
      participants: req.user._id,
      hiddenBy: { $ne: req.user._id },
    })
      .populate("participants", "name profilePicture lastActive")
      .populate("lastMessage")
      .sort({ lastActivity: -1 });

    res.json({ chats });
  } catch (error) {
    console.error("Get chats error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get or create chat between users
router.post("/create", async (req, res) => {
  try {
    const { participantId } = req.body;

    if (!participantId) {
      return res.status(400).json({ message: "Participant ID is required" });
    }

    if (participantId === req.user._id.toString()) {
      return res
        .status(400)
        .json({ message: "Cannot create chat with yourself" });
    }

    // Check if chat already exists
    let chat = await Chat.findOne({
      participants: { $all: [req.user._id, participantId] },
      isGroupChat: false,
    }).populate("participants", "name profilePicture lastActive");

    // If chat exists but is hidden, unhide it for the current user
    if (chat && chat.hiddenBy && chat.hiddenBy.includes(req.user._id)) {
      chat.hiddenBy = chat.hiddenBy.filter(id => id.toString() !== req.user._id.toString());
      await chat.save();
    }

    if (!chat) {
      // Create new chat
      chat = new Chat({
        participants: [req.user._id, participantId],
        isGroupChat: false,
      });

      await chat.save();
      await chat.populate("participants", "name profilePicture lastActive");
    }

    res.json({ chat });
  } catch (error) {
    console.error("Create chat error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get messages for a specific chat
router.get("/:chatId/messages", async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query; // page ignored for Firestore simple fetch
    const parsedLimit = Number.parseInt(limit, 10) || 50;
    const parsedPage = Number.parseInt(page, 10) || 1;

    const chat = await Chat.findById(req.params.chatId);
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }
    if (!chat.participants.includes(req.user._id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    // Fetch from Firestore, fallback to Mongo on auth errors
    try {
      const rawMessages = await getMessagesFromFirestore(
        req.params.chatId,
        parsedLimit,
      );

      // Collect unique senderIds and fetch user profiles from Mongo
      const senderIds = [...new Set(rawMessages.map((m) => m.senderId))];
      const users = await User.find({ _id: { $in: senderIds } }).select(
        "name profilePicture",
      );
      const userMap = new Map(users.map((u) => [u._id.toString(), u]));

      const messages = rawMessages.map((m) => ({
        _id: m._id,
        chat: m.chat,
        sender: userMap.get(m.senderId)?.toObject
          ? userMap.get(m.senderId)
          : { _id: m.senderId, name: "Unknown User" },
        content: m.content,
        messageType: m.messageType,
        attachments: m.attachments || [],
        createdAt: m.createdAt,
        readBy: m.readBy || [],
        edited: m.edited,
        editedAt: m.editedAt,
        isDeleted: m.isDeleted,
        hiddenBy: m.hiddenBy || [],
      })).filter(m => !m.hiddenBy.includes(req.user._id.toString()));

      return res.json({
        messages,
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: messages.length,
        },
      });
    } catch (e) {
      console.error("[ChatRoute] Firestore fetch error:", e.message);
      // Continue with Mongo fallback
    }

    const totalItems = await Message.countDocuments({
      chat: req.params.chatId,
    });
    const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
    const mongoMessages = await Message.find({ chat: req.params.chatId })
      .populate("sender", "name profilePicture")
      .sort({ createdAt: -1 })
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit)
      .lean();

    const messages = mongoMessages.reverse().map((m) => ({
      _id: m._id,
      chat: m.chat,
      sender: m.sender || { _id: m.sender, name: "Unknown User" },
      content: m.content,
      messageType: m.messageType,
      attachments: m.attachments || [],
      createdAt: m.createdAt,
      readBy: m.readBy || [],
      edited: m.edited,
      editedAt: m.editedAt,
      isDeleted: m.isDeleted,
      hiddenBy: m.hiddenBy || [],
    })).filter(m => {
      // safely handle ObjectIds in hiddenBy
      return !m.hiddenBy.some(id => id.toString() === req.user._id.toString());
    });

    res.json({
      messages,
      pagination: {
        currentPage: parsedPage,
        totalPages,
        totalItems,
      },
    });
  } catch (error) {
    console.error("Get messages (Firestore) error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Send message
router.post(
  "/:chatId/messages",
  upload.array("files", 5),
  async (req, res) => {
    try {
      // Validate after multer parses the multipart body
      const { content, messageType = "text" } = req.body;
      const { chatId } = req.params;

      if (!content && (!req.files || req.files.length === 0)) {
        return res.status(400).json({ message: "Message must have content or at least one file" });
      }

      const chat = await Chat.findById(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
      if (!chat.participants.includes(req.user._id)) {
        return res.status(403).json({ message: "Access denied" });
      }

      const sender = await User.findById(req.user._id).select(
        "name profilePicture",
      );

      // Handle file uploads
      const attachments = [];
      if (req.files && req.files.length > 0) {
        for (const file of req.files) {
          try {
            console.log(`[ChatRoute] Uploading file: ${file.originalname} (${file.size} bytes)`);
            const fileUrl = await uploadFileToFirebase(file, `chat/${chatId}`);
            console.log(`[ChatRoute] Uploaded to: ${fileUrl}`);
            attachments.push({
              fileName: file.originalname,
              fileUrl,
              fileType: file.mimetype,
            });
          } catch (uploadError) {
            console.error("File upload error:", uploadError.message, uploadError.stack);
          }
        }
      }

      // Auto-determine messageType
      const resolvedMessageType = attachments.length > 0
        ? (content ? "mixed" : "file")
        : messageType || "text";

      // Write to Firestore for real-time messaging, fallback to Mongo if unavailable
      let apiMessage;
      try {
        const fbMessage = await addMessageToFirestore(chatId, {
          senderId: req.user._id.toString(),
          content: content || "",
          messageType: resolvedMessageType,
          attachments,
        });

        apiMessage = {
          _id: fbMessage._id,
          chat: chatId,
          sender,
          content: content || "",
          messageType: resolvedMessageType,
          attachments,
          createdAt: fbMessage.createdAt,
          readBy: fbMessage.readBy,
          edited: false,
          editedAt: null,
        };

        // Unhide chat for all participants on new message
        await Chat.findByIdAndUpdate(chatId, {
          lastActivity: new Date(),
          $set: { hiddenBy: [] }
        });

        // Fire-and-forget sync to Mongo for archival & lastMessage reference
        setImmediate(() => {
          syncMessageToMongo(fbMessage, chatId);
        });
      } catch (e) {
        if (e.message === "FIREBASE_NOT_INITIALIZED") {
          console.warn(
            "[ChatRoute] Firestore not initialized; using Mongo fallback.",
          );
        } else {
          console.warn(
            "[ChatRoute] Firestore send error; using Mongo fallback:",
            e.message,
          );
        }

        const mongoMessage = await Message.create({
          chat: chatId,
          sender: req.user._id,
          content: content || "",
          messageType: resolvedMessageType,
          attachments,
          readBy: [{ user: req.user._id, readAt: new Date() }],
        });

        await Chat.findByIdAndUpdate(chatId, {
          lastMessage: mongoMessage._id,
          lastActivity: new Date(),
          $set: { hiddenBy: [] }
        });

        apiMessage = {
          _id: mongoMessage._id,
          chat: chatId,
          sender,
          content: content || "",
          messageType: resolvedMessageType,
          attachments,
          createdAt: mongoMessage.createdAt,
          readBy: mongoMessage.readBy,
          edited: mongoMessage.edited,
          editedAt: mongoMessage.editedAt || null,
        };
      }

      // Emit to other participants via Socket.IO
      const otherParticipants = chat.participants.filter(
        (p) => p.toString() !== req.user._id.toString(),
      );
      otherParticipants.forEach((participantId) => {
        io.to(`user_${participantId}`).emit("new_message", {
          chatId,
          message: apiMessage,
        });
      });
      // Also emit to chat room for participants currently viewing it
      io.to(`chat_${chatId}`).emit("new_message", {
        chatId,
        message: apiMessage,
      });

      res.status(201).json({ message: apiMessage });
    } catch (error) {
      console.error(
        "Send message (Firestore) error:",
        error.message,
        error.stack,
      );
      res.status(500).json({ message: "Server error" });
    }
  },
);

// Mark messages as read
router.post("/:chatId/read", async (req, res) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    // Check if user is participant
    if (!chat.participants.includes(req.user._id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    await Message.updateMany(
      {
        chat: chatId,
        "readBy.user": { $ne: req.user._id },
      },
      {
        $push: { readBy: { user: req.user._id, readAt: new Date() } },
      },
    );

    res.json({ message: "Messages marked as read" });
  } catch (error) {
    console.error("Mark read error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Hide/Delete an entire chat for the current user
router.delete("/:chatId", async (req, res) => {
  try {
    const { chatId } = req.params;
    const chat = await Chat.findById(chatId);
    
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }
    if (!chat.participants.includes(req.user._id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!chat.hiddenBy.includes(req.user._id)) {
      chat.hiddenBy.push(req.user._id);
      await chat.save();
    }

    res.json({ message: "Chat deleted successfully" });
  } catch (error) {
    console.error("Delete chat error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Soft delete or Hide a specific message
router.delete("/:chatId/messages/:messageId", async (req, res) => {
  try {
    const { chatId, messageId } = req.params;
    const { type = 'me' } = req.query; // 'me' or 'everyone'
    const chat = await Chat.findById(chatId);
    
    if (!chat || !chat.participants.includes(req.user._id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    let deleted = false;
    
    // 1. Try Firebase
    try {
      if (type === 'me') {
        await hideMessageFromFirestore(chatId, messageId, req.user._id.toString());
      } else {
        await deleteMessageFromFirestore(chatId, messageId, req.user._id.toString());
      }
      deleted = true;
    } catch (fbErr) {
      if (fbErr.message === "Message not found" || fbErr.message === "Unauthorized to delete this message") {
        return res.status(400).json({ message: fbErr.message });
      }
      console.error("[ChatRoute] Firebase message delete error:", fbErr.message);
    }

    // 2. Fallback to Mongo if needed
    if (!deleted) {
      const message = await Message.findOne({ _id: messageId, chat: chatId });
      if (!message) return res.status(404).json({ message: "Message not found" });

      if (type === 'everyone') {
        if (message.sender.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: "Unauthorized to delete this message" });
        }
        message.isDeleted = true;
        message.content = "This message was deleted";
        message.attachments = [];
      } else {
        message.hiddenBy.push(req.user._id);
      }
      
      await message.save();
      deleted = true;
    }

    if (type === 'everyone') {
      // Notify participants to show "This message was deleted"
      const otherParticipants = chat.participants.filter(p => p.toString() !== req.user._id.toString());
      otherParticipants.forEach(participantId => {
        io.to(`user_${participantId}`).emit("message_deleted", { chatId, messageId });
      });
      io.to(`chat_${chatId}`).emit("message_deleted", { chatId, messageId });
    }

    res.json({ message: type === 'me' ? "Message hidden" : "Message deleted", messageId, type });
  } catch (error) {
    console.error("Delete message error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
