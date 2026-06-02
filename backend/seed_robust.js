import mongoose from "mongoose";
import dotenv from "dotenv";
import crypto from "crypto";

import User from "./models/User.js";
import Idea from "./models/Idea.js";
import Notification from "./models/Notification.js";
import AccessRequest from "./models/AccessRequest.js";
import { Chat } from "./models/Chat.js";
import connectDB from "./config/database.js";
import { firebaseAdmin, bucket } from "./config/firebase.js";
import { uploadFileToFirebase } from "./utils/helpers.js";
import { addMessageToFirestore } from "./utils/firebaseChat.js";

dotenv.config();

// Create dummy files in memory
const DUMMY_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<<\n/Title (Pitch Deck)\n>>\nendobj\ntrailer\n<<\n/Root 1 0 R\n>>\n%%EOF"
);
const DUMMY_IMAGE_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64" // A 1x1 transparent png
);

async function clearFirebase() {
  console.log("Clearing Firebase Storage...");
  try {
    if (bucket) {
      await bucket.deleteFiles({ prefix: "" });
      console.log("Firebase Storage wiped.");
    }
  } catch (err) {
    console.error("Error clearing Firebase Storage:", err.message);
  }

  console.log("Clearing Firestore Chats...");
  try {
    if (firebaseAdmin?.apps?.length) {
      const db = firebaseAdmin.firestore();
      const messagesRef = db.collectionGroup("messages");
      const messagesSnapshot = await messagesRef.get();
      
      let count = 0;
      if (!messagesSnapshot.empty) {
        const batch = db.batch();
        messagesSnapshot.forEach((doc) => {
          batch.delete(doc.ref);
          count++;
        });
        await batch.commit();
      }

      const chatsRef = db.collection("chats");
      const chatsSnapshot = await chatsRef.get();
      if (!chatsSnapshot.empty) {
        const chatBatch = db.batch();
        chatsSnapshot.forEach((doc) => chatBatch.delete(doc.ref));
        await chatBatch.commit();
      }

      console.log(`Firestore wiped. Deleted ${count} messages and ${chatsSnapshot.size} chat docs.`);
    }
  } catch (err) {
    console.error("Error clearing Firestore:", err.message);
  }
}

async function clearMongoDB() {
  console.log("Clearing MongoDB collections...");
  await User.deleteMany({});
  await Idea.deleteMany({});
  await Notification.deleteMany({});
  await AccessRequest.deleteMany({});
  await Chat.deleteMany({});
  const collections = await mongoose.connection.db.collections();
  for (let collection of collections) {
    if (collection.collectionName === "messages") {
        await mongoose.connection.db.collection("messages").deleteMany({});
    }
  }
  console.log("MongoDB wiped.");
}

const mockUsers = [
  // Innovators (10)
  { name: "Alex Innovator", email: "alex.innovator@example.com", password: "Innovator123!", userType: "innovator", isVerified: true, bio: "Serial tech entrepreneur.", company: "TechVentures Inc.", expertise: ["technology"] },
  { name: "Sarah Chen", email: "sarah@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Green energy advocate.", expertise: ["environment"] },
  { name: "David Kumar", email: "david@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "EdTech founder.", expertise: ["education"] },
  { name: "Jessica Alba", email: "jessica@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Consumer goods expert.", expertise: ["consumer"] },
  { name: "Michael Chang", email: "michael@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "FinTech disruptor.", expertise: ["finance"] },
  { name: "Rachel Green", email: "rachel@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Fashion tech innovator.", expertise: ["consumer"] },
  { name: "Tom Hardy", email: "tom@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Hardware engineer.", expertise: ["technology"] },
  { name: "Lucy Liu", email: "lucy@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Healthcare AI researcher.", expertise: ["healthcare"] },
  { name: "Omar Sy", email: "omar@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Social enterprise leader.", expertise: ["social"] },
  { name: "Nina Dobrev", email: "nina@example.com", password: "Password123!", userType: "innovator", isVerified: true, bio: "Enterprise SaaS builder.", expertise: ["enterprise"] },
  
  // Investors (5)
  { name: "Elena Rodriguez", email: "elena@example.com", password: "Password123!", userType: "investor", isVerified: true, bio: "Angel investor.", company: "Rodriguez Capital", investmentRange: { min: 10000, max: 250000 }, sectorsOfInterest: ["environment", "healthcare"] },
  { name: "Venture Partners LLC", email: "vp@example.com", password: "Password123!", userType: "investor", isVerified: true, bio: "Institutional VC firm.", company: "Venture Partners", investmentRange: { min: 100000, max: 5000000 }, sectorsOfInterest: ["technology", "finance"] },
  { name: "Demo Investor", email: "demo.investor@example.com", password: "Investor123!", userType: "investor", isVerified: true, bio: "Testing account.", company: "Demo Corp", investmentRange: { min: 0, max: 1000000 }, sectorsOfInterest: ["technology"] },
  { name: "Alice Blue", email: "alice@example.com", password: "Password123!", userType: "investor", isVerified: true, bio: "Seed stage investor.", company: "Blue Seed", investmentRange: { min: 10000, max: 50000 }, sectorsOfInterest: ["social", "education"] },
  { name: "Bob Green", email: "bob@example.com", password: "Password123!", userType: "investor", isVerified: true, bio: "Hardware focused VC.", company: "Green Hardware", investmentRange: { min: 50000, max: 200000 }, sectorsOfInterest: ["technology"] },
  
  // Admin (1)
  { name: "Platform Admin", email: "admin@example.com", password: "123456", userType: "admin", isVerified: true, bio: "Platform Administrator.", company: "InnovateFund" }
];

const mockIdeasData = [
  { title: "NeuroLink", desc: "Non-invasive Brain Interface for prosthetics.", cat: "healthcare", stage: "prototype", goal: 2000000, tags: ["AI", "Healthcare"] },
  { title: "EcoGrid", desc: "Decentralized Power Marketplace via blockchain.", cat: "environment", stage: "mvp", goal: 500000, tags: ["Blockchain", "Green Energy"] },
  { title: "EduSphere", desc: "Virtual reality environments for remote learning.", cat: "education", stage: "beta", goal: 100000, tags: ["VR", "EdTech"] },
  { title: "Project Phoenix", desc: "Chemical process that breaks down forever chemicals.", cat: "environment", stage: "idea", goal: 3000000, tags: ["DeepTech", "Chemistry"] },
  { title: "FinFlow", desc: "AI-driven personal finance manager for Gen Z.", cat: "finance", stage: "launched", goal: 50000, tags: ["FinTech", "AI"] },
  { title: "AgriTech Drones", desc: "Autonomous drones for precision farming.", cat: "technology", stage: "prototype", goal: 150000, tags: ["Drones", "AgriTech"] },
  { title: "HealthSync", desc: "Interoperable health records via blockchain.", cat: "healthcare", stage: "mvp", goal: 400000, tags: ["Blockchain", "Healthcare"] },
  { title: "SmartCity OS", desc: "Operating system for municipal traffic management.", cat: "enterprise", stage: "beta", goal: 1000000, tags: ["SmartCity", "IoT"] },
  { title: "OceanClean", desc: "Autonomous vessels to collect ocean plastic.", cat: "environment", stage: "prototype", goal: 800000, tags: ["Cleantech", "Hardware"] },
  { title: "CodeMentor AI", desc: "AI pair programmer for high school students.", cat: "education", stage: "mvp", goal: 75000, tags: ["AI", "EdTech"] },
  { title: "MicroLend", desc: "P2P micro-lending platform for developing nations.", cat: "finance", stage: "beta", goal: 250000, tags: ["FinTech", "Social"] },
  { title: "Quantum Secure", desc: "Quantum-resistant encryption libraries.", cat: "technology", stage: "idea", goal: 5000000, tags: ["Cybersecurity", "DeepTech"] },
  { title: "LocalBite", desc: "Marketplace connecting local farmers to restaurants.", cat: "consumer", stage: "launched", goal: 120000, tags: ["Marketplace", "Food"] },
  { title: "SleepWell", desc: "Smart mattress that adjusts temperature via AI.", cat: "consumer", stage: "prototype", goal: 300000, tags: ["IoT", "Health"] },
  { title: "CarbonTrack", desc: "Enterprise SaaS for real-time carbon accounting.", cat: "enterprise", stage: "mvp", goal: 600000, tags: ["SaaS", "Environment"] },
  { title: "MediDeliver", desc: "Drone delivery for essential medical supplies.", cat: "healthcare", stage: "beta", goal: 1500000, tags: ["Drones", "Healthcare"] },
  { title: "SkillSwap", desc: "Social platform for bartering professional skills.", cat: "social", stage: "idea", goal: 50000, tags: ["Social", "Marketplace"] },
  { title: "AeroTaxi", desc: "eVTOL (electric vertical takeoff) urban mobility.", cat: "technology", stage: "prototype", goal: 10000000, tags: ["Transport", "Hardware"] },
  { title: "Mindful AI", desc: "Mental health chatbot with clinically proven CBT.", cat: "healthcare", stage: "launched", goal: 200000, tags: ["AI", "Mental Health"] },
  { title: "RetailAnalytics", desc: "In-store computer vision for customer behavior.", cat: "enterprise", stage: "mvp", goal: 350000, tags: ["AI", "Retail"] }
];

async function seedDatabase() {
  console.log("Connecting to MongoDB...");
  await connectDB();

  await clearFirebase();
  await clearMongoDB();

  console.log("Seeding Users (15+)...");
  const users = await User.create(mockUsers);
  
  const innovators = users.filter(u => u.userType === "innovator");
  const investors = users.filter(u => u.userType === "investor");
  const alex = users.find(u => u.email === "alex.innovator@example.com");
  const elena = users.find(u => u.email === "elena@example.com");
  const vp = users.find(u => u.email === "vp@example.com");

  console.log("Uploading dummy attachments to Firebase Storage...");
  let pdfUrl = null;
  let imgUrl = null;
  try {
    const pdfFile = { buffer: DUMMY_PDF_BUFFER, originalname: "pitch_deck.pdf", mimetype: "application/pdf" };
    pdfUrl = await uploadFileToFirebase(pdfFile, "ideas");
    
    const imgFile = { buffer: DUMMY_IMAGE_BUFFER, originalname: "diagram.png", mimetype: "image/png" };
    imgUrl = await uploadFileToFirebase(imgFile, "ideas");
    console.log("Mock files uploaded successfully.");
  } catch (err) {
    console.log("Mock file upload failed, attachments will be empty:", err.message);
  }

  const attachments = pdfUrl && imgUrl ? [
    { fileName: "pitch_deck.pdf", fileUrl: pdfUrl, fileType: "application/pdf" },
    { fileName: "diagram.png", fileUrl: imgUrl, fileType: "image/png" }
  ] : [];

  console.log("Seeding 20 Ideas...");
  const genHash = (title) => crypto.createHash('sha256').update(title + Date.now()).digest('hex');

  const ideas = [];
  for (let i = 0; i < mockIdeasData.length; i++) {
    const data = mockIdeasData[i];
    
    // Random innovator creator (force Alex to have a few)
    const creator = (i < 3) ? alex : innovators[Math.floor(Math.random() * innovators.length)];
    
    const isStealth = Math.random() < 0.2; // 20% stealth
    const isInvestorOnly = Math.random() < 0.3; // 30% investor only
    
    const ideaObj = {
      title: data.title,
      description: data.desc,
      category: data.cat,
      stage: data.stage,
      fundingGoal: data.goal,
      currentFunding: Math.floor(Math.random() * data.goal),
      creator: creator._id,
      tags: data.tags,
      status: "published",
      impactScore: Math.floor(Math.random() * 40) + 60,
      certificateHash: genHash(data.title),
      investorOnly: isInvestorOnly,
      stealthMode: isStealth,
      stealthTeaser: isStealth ? `A revolutionary project in ${data.cat}. Request access to learn more.` : "",
      attachments: attachments,
      views: Math.floor(Math.random() * 5000),
      likes: []
    };

    // Add github links to some tech ideas
    if (data.cat === "technology" || data.cat === "finance") {
      ideaObj.githubRepoUrl = `https://github.com/innovatefund/${data.title.replace(/\s/g, '').toLowerCase()}`;
      ideaObj.githubMetrics = { stars: Math.floor(Math.random() * 5000), forks: Math.floor(Math.random() * 500), issues: Math.floor(Math.random() * 20) };
    }

    // Add likes
    const numLikes = Math.floor(Math.random() * 5);
    for (let j=0; j<numLikes; j++) {
      ideaObj.likes.push({ user: investors[Math.floor(Math.random() * investors.length)]._id });
    }

    const idea = await Idea.create(ideaObj);
    ideas.push(idea);
  }
  console.log("Ideas seeded.");

  console.log("Seeding Access Requests for Stealth Ideas...");
  const stealthIdeas = ideas.filter(i => i.stealthMode);
  for (let idea of stealthIdeas) {
    // Elena requests access to all stealth ideas
    await AccessRequest.create({ idea: idea._id, user: elena._id, status: "pending" });
    
    // VP is approved for all stealth ideas
    await AccessRequest.create({ idea: idea._id, user: vp._id, status: "approved", respondedAt: new Date() });
    
    idea.approvedViewers.push(vp._id);
    await idea.save();
  }

  console.log("Seeding Comments & Investments...");
  const neuroLink = ideas.find(i => i.title === "NeuroLink");
  if (neuroLink) {
    neuroLink.comments.push({ user: vp._id, content: "Incredible clinical trial data.", createdAt: new Date() });
    neuroLink.comments.push({ user: elena._id, content: "Looking forward to the demo.", createdAt: new Date() });
    neuroLink.investments.push({ investor: vp._id, amount: 250000, terms: "Priced Round" });
    await neuroLink.save();
  }

  console.log("Seeding Chat History in Firestore & MongoDB...");
  if (firebaseAdmin?.apps?.length) {
    // Create a chat between Alex and Elena
    const chat = await Chat.create({
      participants: [alex._id, elena._id],
      isGroupChat: false,
      chatName: "Alex & Elena"
    });

    try {
      await addMessageToFirestore(chat._id.toString(), {
        senderId: elena._id.toString(),
        content: "Hi Alex, I saw NeuroLink and I'm very interested. Are you available for a call?",
        messageType: "text"
      });
      
      // Delay slightly for ordering
      await new Promise(r => setTimeout(r, 500));
      
      await addMessageToFirestore(chat._id.toString(), {
        senderId: alex._id.toString(),
        content: "Hi Elena! Absolutely. I can walk you through the MVP this Thursday.",
        messageType: "text"
      });

      console.log("Chat history generated.");
    } catch (chatErr) {
      console.log("Failed to seed chat history:", chatErr.message);
    }
  }

  console.log("==========================================");
  console.log("Massive Database Wiped and Seeded Successfully!");
  console.log(`Users: ${users.length} | Ideas: ${ideas.length}`);
  console.log("==========================================");
  mongoose.connection.close();
}

seedDatabase().catch((err) => {
  console.error("Critical error during massive seeding:", err);
  process.exit(1);
});
