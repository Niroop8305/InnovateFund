import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { validateRequest, schemas } from "../middleware/validation.js";
import { sendWelcomeEmail } from "../utils/emailService.js";
import { firebaseAdmin } from "../config/firebase.js";
import crypto from "crypto";

const router = express.Router();

// Register
router.post(
  "/register",
  validateRequest(schemas.register),
  async (req, res) => {
    try {
      const { name, email, password, userType, company, bio } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res
          .status(400)
          .json({ message: "User already exists with this email" });
      }

      // Create new user
      const user = new User({
        name,
        email,
        password,
        userType,
        company,
        bio,
      });

      await user.save();

      // Generate JWT token
      const token = jwt.sign(
        { id: user._id, userType: user.userType },
        process.env.JWT_SECRET || "fallback_secret",
        { expiresIn: "7d" }
      );

      // Fire and forget welcome email (don't block response)
      sendWelcomeEmail(user).catch((err) =>
        console.error("Deferred welcome email error:", err.message)
      );

      res.status(201).json({
        message: "User registered successfully",
        token,
        user: user.toJSON(),
        isNewUser: true,
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Server error during registration" });
    }
  }
);

// Login
router.post("/login", validateRequest(schemas.login), async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Update last active
    user.lastActive = new Date();
    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, userType: user.userType },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error during login" });
  }
});

// Google OAuth Login / Register
router.post("/google", validateRequest(schemas.googleAuth), async (req, res) => {
  try {
    const { idToken, userType } = req.body;

    if (!firebaseAdmin) {
      return res.status(500).json({ message: "Firebase Admin is not configured." });
    }

    // Verify the Firebase ID token
    const decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
    const { email, name, picture } = decodedToken;

    if (!email) {
      return res.status(400).json({ message: "Google account must have an email address." });
    }

    // Check if user exists
    let user = await User.findOne({ email });

    let isNewUser = false;

    if (!user) {
      // User doesn't exist, we need to create them
      if (!userType) {
        return res.status(400).json({ 
          message: "User not found. Please register first or provide userType to create an account." 
        });
      }

      // Create a random secure password for OAuth users
      const randomPassword = crypto.randomBytes(32).toString('hex');

      user = new User({
        name: name || email.split('@')[0],
        email,
        password: randomPassword,
        userType,
        profilePicture: picture || "",
        isVerified: true // Google accounts are implicitly verified
      });

      await user.save();
      isNewUser = true;

      // Fire and forget welcome email
      sendWelcomeEmail(user).catch((err) =>
        console.error("Deferred welcome email error:", err.message)
      );
    }

    // Update last active
    user.lastActive = new Date();
    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, userType: user.userType },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "7d" }
    );

    res.json({
      message: "Google login successful",
      token,
      user: user.toJSON(),
      isNewUser,
    });
  } catch (error) {
    console.error("Google Auth error:", error);
    res.status(500).json({ message: "Server error during Google Auth. " + (error.message || "") });
  }
});

// Get current user
router.get("/me", async (req, res) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "fallback_secret"
    );
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ user: user.toJSON() });
  } catch (error) {
    console.error("Get me error:", error);
    res.status(401).json({ message: "Invalid token" });
  }
});

export default router;
