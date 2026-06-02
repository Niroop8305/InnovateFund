import { bucket } from '../config/firebase.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import axios from 'axios';
import crypto from 'crypto';

export const fetchGitHubMetrics = async (githubRepoUrl) => {
  if (!githubRepoUrl) return null;
  
  try {
    const urlObj = new URL(githubRepoUrl);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    if (pathParts.length < 2) return null;
    
    const owner = pathParts[0];
    const repo = pathParts[1];
    
    const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        'Accept': 'application/vnd.github.v3+json'
      }
    });
    
    const data = response.data;
    return {
      stars: data.stargazers_count || 0,
      forks: data.forks_count || 0,
      issues: data.open_issues_count || 0,
      language: data.language || null,
      lastUpdate: data.updated_at || null
    };
  } catch (error) {
    console.error("Error fetching GitHub metrics:", error.message);
    return null;
  }
};

export const uploadFileToFirebase = async (file, folderPath) => {
  try {
    if (!bucket) {
      throw new Error("Firebase storage not configured");
    }

    const fileName = `${folderPath}/${Date.now()}_${file.originalname}`;
    const fileUpload = bucket.file(fileName);
    const downloadToken = crypto.randomUUID();

    await fileUpload.save(file.buffer, {
      metadata: {
        contentType: file.mimetype,
        metadata: {
          firebaseStorageDownloadTokens: downloadToken
        }
      }
    });

    // Return the standard Firebase Storage download URL with token
    return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(fileName)}?alt=media&token=${downloadToken}`;
  } catch (error) {
    console.error("Firebase upload error, falling back to local storage:", error.message);
    
    try {
      // Fallback to local storage if Firebase fails
      const ext = file.originalname ? file.originalname.split('.').pop() : 'jpg';
      const localFileName = `${Date.now()}_fallback.${ext}`;
      
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const uploadDir = path.join(currentDir, '..', 'uploads', folderPath);
      
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      
      fs.writeFileSync(path.join(uploadDir, localFileName), file.buffer);
      
      // Return relative URL for static serving
      return `${process.env.BACKEND_URL || 'http://localhost:5000'}/uploads/${folderPath}/${localFileName}`;
    } catch (fallbackError) {
      console.error("Critical fallback failure:", fallbackError);
      throw new Error("Both Firebase and local fallback failed.");
    }
  }
};

export const deleteFileFromFirebase = async (fileUrl) => {
  if (!fileUrl) return false;

  if (fileUrl.includes('/uploads/')) {
    // Handle local fallback deletion
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    
    try {
      const urlPath = fileUrl.startsWith('http') ? new URL(fileUrl).pathname : fileUrl; // e.g. /uploads/profiles/123.jpg
      const filePath = path.join(currentDir, '..', urlPath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return true;
    } catch (err) {
      console.warn("Could not delete local file:", err.message);
      return false;
    }
  }

  try {
    if (!bucket) {
      throw new Error("Firebase storage not configured");
    }

    const bucketName = bucket.name;
    
    // Check for both old and new URL formats
    const oldUrlPrefix = `https://storage.googleapis.com/${bucketName}/`;
    const newUrlPrefix = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/`;
    
    let fileName = null;
    
    if (fileUrl.startsWith(oldUrlPrefix)) {
      fileName = fileUrl.replace(oldUrlPrefix, "");
    } else if (fileUrl.startsWith(newUrlPrefix)) {
      // The filename is URL encoded in the new format, before '?alt=media'
      const pathPart = fileUrl.replace(newUrlPrefix, "").split("?")[0];
      fileName = decodeURIComponent(pathPart);
    }
    
    if (fileName) {
      const file = bucket.file(fileName);
      
      const [exists] = await file.exists();
      if (exists) {
        await file.delete();
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error("File deletion error:", error);
    // Don't throw to avoid crashing the server on deletion failure
    return false;
  }
};

export const generateImpactScore = async (ideaData) => {
  // Use OpenRouter AI to generate impact score
  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
  const OPENROUTER_API_URL = process.env.OPENROUTER_API_URL;

  const { title, description, category, stage } = ideaData;
  const ideaText = `Title: ${title}\nDescription: ${description}\nCategory: ${category}\nStage: ${stage}`;

  const messages = [
    {
      role: "user",
      content: `Rate the impact of this idea on a scale of 1 to 100. Only return the number. Idea: ${ideaText}`,
    },
  ];

  try {
    const response = await axios.post(
      OPENROUTER_API_URL,
      {
        model: "nousresearch/deephermes-3-llama-3-8b-preview:free",
        messages,
      },
      {
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Extract the score from the AI response
    const aiContent = response.data.choices?.[0]?.message?.content || "";
    // Parse the score as an integer (ensure it's between 0-100)
    const score = Math.min(100, Math.max(0, parseInt(aiContent, 10) || 0));
    return score;
  } catch (error) {
    console.error("AI impact score error:", error?.response?.data || error);
    // Fallback to a default score if AI fails
    return 50;
  }
};

export const sanitizeFileName = (fileName) => {
  return fileName
    .replace(/[^a-zA-Z0-9.-]/g, "_")
    .replace(/_+/g, "_")
    .toLowerCase();
};

export const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export const calculateFundingProgress = (current, goal) => {
  return Math.min(100, Math.round((current / goal) * 100));
};

export const generateSlug = (text) => {
  return text
    .toLowerCase()
    .replace(/[^\w ]+/g, "")
    .replace(/ +/g, "-");
};

export const validateFileType = (file, allowedTypes) => {
  return allowedTypes.includes(file.mimetype);
};

export const getFileExtension = (fileName) => {
  return path.extname(fileName).toLowerCase();
};
