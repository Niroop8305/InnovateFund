# InnovateFund 💡

> **Connecting Visionary Innovators with Forward-Thinking Investors**

InnovateFund is a comprehensive crowdfunding and networking platform designed to bridge the gap between innovators with groundbreaking ideas and investors seeking high-impact opportunities. Built with modern web technologies, it provides a seamless, real-time experience for discovering, evaluating, funding, and communicating about the next generation of innovative projects.

---

## 🎯 Why InnovateFund?

In today's fast-paced innovation landscape, great ideas often struggle to find the right funding, and investors miss opportunities buried in noise. InnovateFund solves this by:

- **🧠 Smart Matching**: Recommendations match investors with ideas aligned to their interests and investment criteria
- **💬 Rich Real-Time Chat**: Socket.IO + Firebase Firestore powered messaging with emoji support, file/image sharing, drag & drop, and WhatsApp-style media rendering
- **📊 Transparent Tracking**: Milestone-based funding with clear progress indicators builds trust and accountability
- **🤖 AI Assistance**: Integrated AI assistant helps innovators refine pitches and develop compelling narratives
- **🔒 Secure & Verified**: JWT authentication, role-based access, and verified user profiles ensure platform integrity

---

## ✨ Features

### 👤 Authentication & User Management

- **Role-based Registration**: Separate flows for **Innovators** and **Investors** with role-specific fields
- **JWT Authentication**: Secure stateless authentication with token-based sessions
- **Profile Management**: Full profile editing — name, bio, company, location, website, LinkedIn, expertise tags, and investment range
- **Profile Pictures**: Upload, preview, and delete profile pictures stored in Firebase Storage
- **User Search**: Search users by name to start conversations

---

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

---

### 🔍 Idea Discovery (Investors)

- **Browse Ideas**: Paginated, filterable idea listing
- **Search & Filter**: Filter by category, stage, funding range, and tags
- **Like Ideas**: Like/unlike ideas to show interest
- **Comment on Ideas**: Threaded commenting on ideas
- **Idea Detail**: Full view with milestones, attachments, and investor discussion

---

### 💰 Investments (Investors)

- **Make Investments**: Invest in ideas with a specified amount and optional investment terms/notes
- **Investment Limit Enforcement**: Backend validates that investments do not exceed the defined funding goal; over-funding is blocked with a clear error
- **Investment Terms**: Terms are included in both email notifications and in-app notifications sent to the innovator
- **Investment Dashboard**: Track portfolio, view leaderboard standings, and monitor funded projects
- **My Investments**: Dedicated view of all investments made by the investor

---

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

#### Chat Sidebar
- Conversation list with last message preview (shows "📎 Attachment" for media messages)
- Online status indicators
- Search conversations by name

---

### 🔔 Notifications

- **Real-time notifications** via Socket.IO
- **Notification types**: Investment received, comment on idea, message received, idea liked
- **Investment notifications include investment terms** in both email and in-app notifications
- **Email notifications** via Nodemailer for key events
- Mark notifications as read

---

### 👤 User Profiles

- **Public profiles**: View any user's profile including their ideas (if innovator) or investment history (if investor)
- **Contact button**: Navigate directly to a chat with a user from their profile page
- **Rich profile fields**: Bio, company, location, website, LinkedIn, expertise/sector tags, investment range
- **Profile picture management**: Upload/delete avatar stored in Firebase

---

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
| **Cohere AI** | AI assistant for pitch refinement |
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
- **Cohere API Key** _(Optional)_ — For AI features ([cohere.com](https://cohere.com/))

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

Creates 2 test accounts, 5 sample ideas, and demo interactions.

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
- ✅ Create, edit, and delete ideas
- ✅ Attach files to ideas and delete individual attachments
- ✅ View full investment details and terms from investors
- ✅ Chat with investors using emoji, files, drag & drop

### Investor Account
```
Email:    investor@test.com
Password: Test123!
```

What to explore:
- ✅ Browse, filter, like, and comment on ideas
- ✅ Make investments with custom terms
- ✅ Investment limit enforcement (cannot over-fund)
- ✅ View investment dashboard and leaderboard
- ✅ Chat with innovators with rich media support

---

## 📁 Project Structure

```
InnovateFund/
├── backend/
│   ├── config/           # Firebase & database config
│   ├── middleware/        # Auth, validation (Joi schemas)
│   ├── models/           # Mongoose schemas (User, Idea, Chat, Investment, Notification)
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

# AI Assistant (Optional)
COHERE_API_KEY=your_cohere_api_key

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

### Ideas

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/ideas` | List ideas (with filters) | No |
| GET | `/api/ideas/:id` | Get idea detail | No |
| POST | `/api/ideas` | Create idea (with file attachments) | Yes (Innovator) |
| PUT | `/api/ideas/:id` | Update idea | Yes (Owner) |
| DELETE | `/api/ideas/:id` | Delete idea + Firebase files | Yes (Owner) |
| POST | `/api/ideas/:id/like` | Like / unlike | Yes |
| POST | `/api/ideas/:id/comments` | Add comment | Yes |
| DELETE | `/api/ideas/:id/attachments/:attachmentId` | Delete single attachment + Firebase file | Yes (Owner) |

### Chat & Messaging

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/chat` | List conversations | Yes |
| POST | `/api/chat/create` | Start a new chat | Yes |
| GET | `/api/chat/:id/messages` | Fetch messages | Yes |
| POST | `/api/chat/:id/messages` | Send message (supports `multipart/form-data` for file uploads) | Yes |
| POST | `/api/chat/:id/read` | Mark as read | Yes |

### Users

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/users/profile/:id` | View user profile | No |
| PUT | `/api/users/profile` | Update own profile | Yes |
| POST | `/api/users/profile-picture` | Upload profile picture | Yes |
| DELETE | `/api/users/profile-picture` | Delete profile picture | Yes |
| GET | `/api/users/search` | Search users by name | Yes |

### Investments

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/investors/invest/:ideaId` | Make an investment | Yes (Investor) |
| GET | `/api/investors/my-investments` | View my investments | Yes (Investor) |
| GET | `/api/investors/dashboard` | Investment dashboard | Yes (Investor) |
| GET | `/api/investors/leaderboard` | Investor leaderboard | Yes (Investor) |

### Notifications

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/notifications` | Get notifications | Yes |
| PATCH | `/api/notifications/:id/read` | Mark as read | Yes |
| DELETE | `/api/notifications/:id` | Delete notification | Yes |

### AI Assistant

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/ai/assist` | Get AI pitch suggestions | Yes |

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

### Chat Architecture

```
Send Message
     │
     ▼
Multer (parse multipart/form-data)
     │
     ▼
Upload files → Firebase Storage → get URLs
     │
     ▼
Write to Firestore (real-time) ──── success ──► return to client
     │                                               │
     │ failure                                  Background:
     ▼                                          syncMessageToMongo()
Write to MongoDB (fallback)
     │
     ▼
Emit via Socket.IO → all chat participants
```

### Data Flow

1. **Authentication**: JWT issued on login, stored in `localStorage`, attached to every API request via Axios interceptor
2. **Real-time**: Socket.IO connection established post-login; chat joins per-chat rooms
3. **File Uploads**: Files processed by Multer in memory → uploaded to Firebase Storage → URL saved in document
4. **Chat Sync**: Firestore messages are asynchronously synced to MongoDB by `chatSyncWorker` (fire-and-forget)
5. **Notifications**: Emitted via Socket.IO for online users + persisted in MongoDB for offline delivery + email via Nodemailer

---

## 🔒 Security

- **Helmet.js**: Security headers on all responses
- **JWT**: Stateless, short-lived tokens
- **bcrypt**: Password hashing (salt rounds: 10)
- **Joi validation**: All request bodies validated before processing
- **Rate limiting**: `express-rate-limit` on all routes
- **CORS**: Configured to only allow the trusted frontend origin
- **Firebase rules**: Storage and Firestore protected by backend-only access (service account)
- **File size limits**: 10 MB enforced by Multer on the server side
- **Investment limits**: Server-side enforcement prevents over-funding

**Found a security issue?** Email: nirooppapani8305@gmail.com

---

## 🗺️ Roadmap

### ✅ Implemented (Current)
- Full idea CRUD with Firebase attachment management
- Real-time chat with Firestore + MongoDB fallback
- Rich chat media: images, videos, documents, emoji, drag & drop, clipboard paste
- Role-based investment system with limit enforcement and email terms
- Profile management with Firebase picture storage
- AI-powered pitch refinement
- Real-time notifications (Socket.IO + email)
- Dark mode and responsive design

### 🔮 Planned (v2.0)
- [ ] Stripe payment integration for real funding transactions
- [ ] Email verification and 2FA
- [ ] Advanced analytics dashboard for innovators
- [ ] Video pitch uploads with transcoding

### 🔮 Planned (v2.1)
- [ ] Multi-language support (i18n)
- [ ] Advanced search with Elasticsearch
- [ ] Batch notification digests
- [ ] Export reports (PDF/CSV)

### 🔮 Planned (v3.0)
- [ ] Mobile applications (iOS/Android via React Native)
- [ ] Smart contracts for automated fund release
- [ ] AI-powered investor-idea matching
- [ ] LinkedIn and OAuth integrations

---

## 🚀 Deployment

### Quick Options

| Service | Use for |
|---|---|
| **Railway** (recommended) | Backend hosting |
| **Vercel** (recommended) | Frontend hosting |
| **MongoDB Atlas** | Database |
| **Firebase** | Storage + Firestore |

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed step-by-step instructions.

### Pre-Deployment Checklist

- [ ] All `.env` variables set for production
- [ ] JWT secret is 32+ random characters
- [ ] CORS set to production frontend URL
- [ ] MongoDB uses SSL/TLS
- [ ] Firebase security rules configured
- [ ] Rate limiting enabled
- [ ] Health check endpoint accessible

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for full guidelines.

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Niroop Papani**

- GitHub: [@Niroop8305](https://github.com/Niroop8305)
- Email: nirooppapani8305@gmail.com

## 🙏 Acknowledgments

- [Cohere AI](https://cohere.com/) — AI assistant functionality
- [Firebase](https://firebase.google.com/) — Firestore real-time DB & Cloud Storage
- [MongoDB](https://www.mongodb.com/) — Flexible document database
- [Socket.IO](https://socket.io/) — Real-time communication
- All open-source contributors and maintainers

---

**Built with ❤️ by [Niroop Papani](https://github.com/Niroop8305)**

_Empowering innovation, one connection at a time._
