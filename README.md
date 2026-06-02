# InnovateFund 💡

> **Connecting Visionary Innovators with Forward-Thinking Investors**

InnovateFund is a comprehensive crowdfunding and networking platform designed to bridge the gap between innovators with groundbreaking ideas and investors seeking high-impact opportunities. Built with modern web technologies, it provides a seamless, real-time experience for discovering, evaluating, funding, and communicating about the next generation of innovative projects.

Recently supercharged with **Generative AI**, **Military-Grade IP Protection**, **Digital NDAs**, and **GitHub Integrations**, InnovateFund is the most secure and powerful platform for innovators to launch their ideas.

---

## 🎯 Why InnovateFund?

In today's fast-paced innovation landscape, great ideas often struggle to find the right funding, and innovators fear having their ideas stolen. InnovateFund solves this by:

- **🔒 Ultimate IP Protection**: From Stealth Mode to cryptographic Proof of Origin certificates, your ideas are safe.
- **🤖 Generative AI Assistant**: Integrated AI helps innovators refine pitches, and helps investors evaluate risks.
- **🧠 Smart Matching**: Recommendations match investors with ideas aligned to their interests and investment criteria.
- **💬 Rich Real-Time Chat**: Socket.IO + Firebase Firestore powered messaging with emoji support, file/image sharing, drag & drop, and WhatsApp-style media rendering.
- **📊 Transparent Tracking**: Milestone-based funding with clear progress indicators builds trust and accountability.

---

## ✨ Features

### 🛡️ Unrivaled IP Security & Visibility Control (New!)
- **Stealth Mode (Maximum Security)**: Completely hide an idea's details. The public only sees a "Confidential Idea" and a 150-character Teaser. Investors must request access, and the creator can approve/deny requests.
- **Investor-Only Visibility**: Easily hide ideas from competitor innovators. Only registered investors can view the idea in the feed or via direct link.
- **Cryptographic Proof of Origin**: Every idea is hashed (SHA-256) and timestamped upon creation. This cryptographic certificate serves as undeniable proof of authorship.
- **Digital NDAs**: Attachments on ideas are locked. Investors must sign a legally-binding digital Non-Disclosure Agreement (recording their IP and timestamp) before they are allowed to download attachments.
- **Copy Protection**: UI-level copy protection and right-click blocking on idea descriptions to deter casual scraping.

### 🤖 Generative AI Assistant (New!)
- **Innovator Mode**: AI helps innovators refine their pitch, anticipate challenges, and format their ideas better.
- **Investor Mode**: AI analyzes ideas to highlight investment risks, market potential, and suggests critical questions to ask the founder.
- **Context-Aware**: The AI assistant automatically reads the full context of the idea you are viewing, providing highly specific and relevant advice without needing manual prompt engineering.

### 💻 GitHub & Developer Integrations (New!)
- **Automatic GitHub Metrics**: Link a GitHub repository to an idea. The backend automatically fetches and displays Stars, Forks, Issues, and primary Languages in real-time.
- **Live Demo Linking**: Directly link deployed MVPs and prototypes for investors to test.

### 👤 Authentication & User Management
- **Role-based Registration**: Separate flows for **Innovators** and **Investors** with role-specific fields
- **JWT Authentication**: Secure stateless authentication with token-based sessions
- **Profile Management**: Full profile editing — name, bio, company, location, website, LinkedIn, expertise tags, and investment range
- **Profile Pictures**: Upload, preview, and delete profile pictures stored in Firebase Storage
- **User Search**: Search users by name to start conversations

### 💡 Idea Management (Innovators)
- **Create Ideas**: Rich idea creation form with title, description, category, stage, funding goal, and tags
- **File Attachments**: Attach up to **5 files** (documents, images, etc.) per idea with a **10 MB per file** limit, stored in Firebase Storage
- **Edit Ideas** — Full-screen editing experience with:
  - Update all idea fields (title, description, category, stage, tags, funding goal)
  - Add new file attachments
  - **Delete individual attachments** — automatically removes files from Firebase Storage
- **Delete Ideas**: Permanently delete an idea and all its associated attachments from Firebase Storage
- **Idea Detail View**: Full idea detail page with rich investor information, investment history, and comments
- **Investment Details**: Innovators can see full investment details including terms, amounts, and investor info

### 🔍 Idea Discovery (Investors)
- **Browse Ideas**: Paginated, filterable idea listing
- **Search & Filter**: Filter by category, stage, funding range, and tags
- **Like Ideas**: Like/unlike ideas to show interest
- **Comment on Ideas**: Threaded commenting on ideas
- **Idea Detail**: Full view with milestones, attachments, and investor discussion

### 💰 Investments (Investors)
- **Make Investments**: Invest in ideas with a specified amount and optional investment terms/notes
- **Investment Limit Enforcement**: Backend validates that investments do not exceed the defined funding goal; over-funding is blocked with a clear error
- **Investment Terms**: Terms are included in both email notifications and in-app notifications sent to the innovator
- **Investment Dashboard**: Track portfolio, view leaderboard standings, and monitor funded projects
- **My Investments**: Dedicated view of all investments made by the investor

### 💬 Real-Time Chat
The chat system is built on a dual-layer architecture: **Firebase Firestore** for real-time delivery with **MongoDB** as a persistent fallback.

#### Messaging
- **Real-time delivery** via Socket.IO + Firestore
- **Typing indicators**: See when the other person is typing
- **Read receipts**: Messages marked as read
- **Online presence**: See who's currently online in chat headers and sidebar
- **Message history**: Paginated message loading from Firestore (MongoDB fallback)

#### Rich Media Support
- **📎 File Attachments**: Attach up to **5 files** per message (max **10 MB** each)
- **🖼️ Inline Image Preview**: Images are displayed directly in the bubble (WhatsApp-style), tap to open full size
- **🎬 Inline Video Playback**: Videos render with a native player directly in the message bubble
- **📄 Document Cards**: Non-media files are shown as download cards with file name and type
- **Multi-image grid**: Multiple images in one message are shown in a 2-column grid

#### Upload Methods — 3 ways to attach files
1. **📎 Paperclip button**: Click to open the file picker
2. **🖱️ Drag & Drop**: Drag files directly onto the chat area — a full-screen overlay appears with a "Drop files to attach" indicator
3. **📋 Paste from clipboard**: Press `Ctrl+V` / `Cmd+V` to paste images/screenshots directly from your clipboard

#### Emoji Support
- **😊 Emoji Picker**: Click the Smile button to open a full native emoji picker panel
- Select any emoji — it drops directly into your message text

#### Validation & Errors
- Attempting to attach more than 5 files shows a toast error
- Files over 10 MB are rejected individually with a clear error message
- Dropping files without a chat selected prompts "Please select a conversation first"

### 🔔 Notifications
- **Real-time notifications** via Socket.IO
- **Notification types**: Investment received, comment on idea, message received, idea liked
- **Investment notifications include investment terms** in both email and in-app notifications
- **Email notifications** via Nodemailer for key events
- Mark notifications as read

### 🎨 UI/UX
- **Dark Mode**: Full dark theme support across all pages
- **Responsive Design**: Desktop, tablet, and mobile-friendly layouts
- **Smooth Animations**: Framer Motion transitions and micro-animations throughout
- **Toast Notifications**: Instant feedback for all actions (success/error)
- **Loading States**: Skeleton loaders and spinners for async operations

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React 18** | UI library with hooks |
| **Vite** | Build tool with HMR |
| **React Router v6** | Client-side routing |
| **React Query** | Server state management & caching |
| **Tailwind CSS** | Utility-first styling |
| **Framer Motion** | Animations & gestures |
| **Socket.IO Client** | Real-time WebSocket communication |
| **Axios** | HTTP client with interceptors |
| **emoji-picker-react** | Native emoji picker component |
| **react-hot-toast** | Toast notification system |

### Backend

| Technology | Purpose |
|---|---|
| **Node.js + Express.js** | Server runtime & web framework |
| **MongoDB + Mongoose** | NoSQL database & ODM |
| **Socket.IO** | Real-time WebSocket server |
| **Firebase Admin SDK** | Firestore (real-time chat) & Storage (file uploads) |
| **JWT + bcrypt** | Authentication & password hashing |
| **Multer** | Multipart file upload handling |
| **Joi** | Request validation schemas |
| **Nodemailer** | Email notifications |
| **Local Ollama (llama3.2:1b)** | AI assistant for pitch refinement & evaluation |
| **Helmet.js** | Security headers |
| **express-rate-limit** | DDoS & abuse protection |

### Storage Architecture

| Data | Storage |
|---|---|
| User data, ideas, investments, notifications | MongoDB |
| Real-time chat messages | Firebase Firestore (with MongoDB archival) |
| Profile pictures, idea attachments, chat files | Firebase Storage |
| Chat message sync (fire-and-forget) | `chatSyncWorker` background service |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** v16+ — [Download](https://nodejs.org/)
- **MongoDB** — Local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
- **Firebase Project** — [Console](https://console.firebase.google.com) with Firestore and Storage enabled
- **Local Ollama** _(Optional)_ — Running locally on port 11434 with llama3.2:1b model for AI features

### Installation

#### 1. Clone the Repository

```bash
git clone https://github.com/Niroop8305/InnovateFund.git
cd InnovateFund
```

#### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your credentials (see Environment Variables section)
```

#### 3. Frontend Setup

```bash
cd ../frontend
npm install
echo "VITE_API_URL=http://localhost:5000/api" > .env
```

#### 4. Firebase Configuration

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create or open a project
3. Enable **Cloud Firestore** (for real-time chat)
4. Enable **Cloud Storage** (for file uploads)
5. Go to **Project Settings → Service Accounts → Generate New Private Key**
6. Copy the JSON content to your `.env` as `FIREBASE_SERVICE_ACCOUNT`
7. Set `FIREBASE_STORAGE_BUCKET` to your bucket name (e.g. `your-project.appspot.com`)

#### 5. Seed Demo Data (Optional)

```bash
cd backend
npm run seed
```

Creates 2 test accounts, 5 sample ideas, and demo interactions using `mockData.js`. Perfect for cloning and getting started quickly!

#### 6. Start the Application

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

### Access

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:5000/api |
| Health Check | http://localhost:5000/health |

---

## 🔐 Test Credentials

Test accounts are displayed directly on the login page — just click "Use" next to either account.

### Innovator Account
```
Email:    innovator@test.com
Password: Test123!
```

What to explore:
- ✅ **New!** Create a Stealth Idea and approve incoming Access Requests.
- ✅ **New!** Use the AI Assistant to refine your pitch.
- ✅ **New!** View cryptographic Proof of Origin certificates.
- ✅ Link GitHub repositories.
- ✅ Create, edit, and delete ideas
- ✅ Attach files to ideas and delete individual attachments
- ✅ Chat with investors using emoji, files, drag & drop

### Investor Account
```
Email:    investor@test.com
Password: Test123!
```

What to explore:
- ✅ **New!** Request access to view Confidential Stealth Ideas.
- ✅ **New!** Sign Digital NDAs to download attachments.
- ✅ **New!** Use the AI Assistant to automatically evaluate an idea's risks and potential.
- ✅ Browse, filter, like, and comment on ideas
- ✅ Make investments with custom terms
- ✅ Investment limit enforcement (cannot over-fund)

---

## 📁 Project Structure

```
InnovateFund/
├── backend/
│   ├── config/           # Firebase & database config
│   ├── middleware/        # Auth, validation (Joi schemas)
│   ├── models/           # Mongoose schemas (User, Idea, Chat, Investment, Notification, AccessRequest)
│   ├── routes/           # REST API routes
│   ├── services/         # chatSyncWorker (Firestore → MongoDB background sync)
│   ├── utils/            # helpers.js (Firebase upload/delete), firebaseChat.js
│   └── server.js         # App entry point + Socket.IO setup
├── frontend/
│   └── src/
│       ├── components/   # Reusable UI components (Button, Input, Modal, etc.)
│       ├── context/      # AuthContext, SocketContext
│       ├── pages/        # Page components (Chat, Ideas, Profile, etc.)
│       └── services/     # api.js (Axios client)
├── README.md
└── package.json
```

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```env
# Database
MONGODB_URI=mongodb://localhost:27017/innovatefund

# Authentication
JWT_SECRET=your_super_secure_random_string_min_32_characters_long

# CORS
FRONTEND_URL=http://localhost:5173

# Firebase (paste the full service account JSON as a single line)
FIREBASE_SERVICE_ACCOUNT={"type":"service_account","project_id":"your-project",...}
FIREBASE_STORAGE_BUCKET=your-project.appspot.com

# AI Assistant (Currently hardcoded to Local Ollama in aiController.js)
# Ensure Ollama is running locally on port 11434 if you want to test AI features

# Email Notifications (Optional)
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_specific_password

# Server
PORT=5000
NODE_ENV=development
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 📚 API Reference

### Authentication

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Register (innovator or investor) | No |
| POST | `/api/auth/login` | Login, receive JWT | No |
| GET | `/api/auth/me` | Get current user | Yes |

### Ideas & IP Protection

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/ideas` | List ideas (with filters & auto-redaction for Stealth) | No |
| GET | `/api/ideas/:id` | Get idea detail (auto-redaction for Stealth) | No |
| POST | `/api/ideas` | Create idea (with file attachments & Stealth options) | Yes (Innovator) |
| POST | `/api/ideas/:id/request-access` | Request access to a Stealth Idea | Yes (Investor) |
| POST | `/api/ideas/:id/access-requests/:userId/:action` | Approve or Deny an access request | Yes (Owner) |
| POST | `/api/ideas/:id/sign-nda` | Sign Digital NDA to unlock attachments | Yes (Investor) |
| PUT | `/api/ideas/:id` | Update idea | Yes (Owner) |
| DELETE | `/api/ideas/:id` | Delete idea + Firebase files | Yes (Owner) |

### Chat & Messaging

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/chat` | List conversations | Yes |
| POST | `/api/chat/create` | Start a new chat | Yes |
| GET | `/api/chat/:id/messages` | Fetch messages | Yes |
| POST | `/api/chat/:id/messages` | Send message (supports `multipart/form-data` for file uploads) | Yes |

### AI Assistant

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/ai/chat` | Get streaming AI response | Yes |

---

## 🏗️ Architecture

### System Overview

```
┌─────────────────┐      HTTP/REST       ┌──────────────────┐      ┌──────────────┐
│  React Frontend │◄────────────────────►│  Express Backend │◄────►│   MongoDB    │
│     (Vite)      │      Socket.IO       │   (Node.js)      │      │  (Primary DB)│
└─────────────────┘                      └──────────────────┘      └──────────────┘
                                                  │
                                    ┌─────────────┴────────────┐
                                    │                          │
                             ┌──────▼──────┐         ┌────────▼───────┐
                             │  Firebase   │         │  Firebase      │
                             │  Firestore  │         │  Storage       │
                             │ (Real-time  │         │ (Files, Images,│
                             │   Chat)     │         │  Videos)       │
                             └─────────────┘         └────────────────┘
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Niroop Papani**

- GitHub: [@Niroop8305](https://github.com/Niroop8305)
- Email: nirooppapani8305@gmail.com

**Built with ❤️ by [Niroop Papani](https://github.com/Niroop8305)**

_Empowering innovation, securely._
