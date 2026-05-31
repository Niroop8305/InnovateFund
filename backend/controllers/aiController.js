import axios from "axios";

const OLLAMA_API_URL = "http://localhost:11434/api/chat";
const OLLAMA_MODEL = "llama3.2:1b";

export const chat = async (req, res) => {
  try {
    let messages = req.body.messages;
    
    // Support legacy prompt/message for compatibility
    if (!messages && (req.body.prompt || req.body.message)) {
      messages = [
        { role: "user", content: req.body.prompt || req.body.message },
      ];
    }
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const response = await axios.post(OLLAMA_API_URL, {
      model: OLLAMA_MODEL,
      messages: messages,
      stream: true
    }, {
      responseType: 'stream'
    });

    // Set headers for streaming
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Pipe the Ollama stream directly to the client
    response.data.pipe(res);
    
    // Handle client disconnect to abort the upstream request
    req.on('close', () => {
      response.data.destroy();
    });

  } catch (error) {
    console.error("Ollama API error:", error?.response?.data || error.message);
    res.status(503).json({
      error: `AI service is unavailable. Please check if Ollama is running locally with ${OLLAMA_MODEL} model.`,
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

export const getImpactScore = async (req, res) => {
  try {
    const { idea } = req.body;
    if (!idea) {
      return res.status(400).json({ error: "Idea data is required." });
    }
    
    const messages = [
      {
        role: "user",
        content: `Rate the impact of this idea on a scale of 1 to 100 and explain your reasoning. Idea: ${idea}`,
      },
    ];

    const response = await axios.post(OLLAMA_API_URL, {
      model: OLLAMA_MODEL,
      messages: messages,
      stream: false
    });

    const aiMessage = response.data.message?.content || "";
    res.json({ impactScore: aiMessage });
  } catch (error) {
    console.error("Ollama API error:", error?.response?.data || error.message);
    res.status(503).json({
      error: "Unable to calculate impact score. Please check if Ollama is running locally.",
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

export const chatSync = async (req, res) => {
  try {
    let messages = req.body.messages;
    
    if (!messages && (req.body.prompt || req.body.message)) {
      messages = [
        { role: "user", content: req.body.prompt || req.body.message },
      ];
    }
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const response = await axios.post(OLLAMA_API_URL, {
      model: OLLAMA_MODEL,
      messages: messages,
      stream: false
    });

    const aiMessage = response.data.message?.content || "";
    res.json({ response: aiMessage });

  } catch (error) {
    console.error("Ollama API error:", error?.response?.data || error.message);
    res.status(503).json({
      error: `AI service is unavailable. Please check if Ollama is running locally with ${OLLAMA_MODEL} model.`,
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

// For compatibility, export openrouterChat as chat
export const openrouterChat = chat;

export default { chat, chatSync, getImpactScore, openrouterChat };
