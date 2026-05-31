import express from "express";
import aiController, { openrouterChat } from "../controllers/aiController.js";

const router = express.Router();

// AI Chatbot endpoint (Legacy OpenRouter route)
router.post("/openrouter-chat", openrouterChat);

// AI Chatbot endpoint (Ollama-powered streaming)
router.post("/chat", aiController.chat);

// AI Chatbot endpoint (Ollama-powered synchronous)
router.post("/chat-sync", aiController.chatSync);

// Generate impact score (Ollama-powered)
router.post("/impact-score", aiController.getImpactScore);

export default router;
