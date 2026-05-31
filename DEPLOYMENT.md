# Deployment Guide

This guide will walk you through the process of deploying the InnovateFund backend and frontend for production.

## Backend Deployment (Railway/Render/Heroku)

### Prerequisites
* A MongoDB database (e.g., MongoDB Atlas).
* A Firebase account and service account JSON for Storage.

### Steps for Deploying to Render
1. Create a new Web Service on Render.
2. Connect your GitHub repository.
3. Configure the following build and start commands:
   * **Build Command**: `npm install` (in the `backend` directory)
   * **Start Command**: `npm run prod` or `node server.js` (in the `backend` directory)
4. Add the following Environment Variables in the Render dashboard:
   * `NODE_ENV=production`
   * `MONGODB_URI`
   * `JWT_SECRET`
   * `FRONTEND_URL` (your deployed frontend URL, e.g., `https://innovatefund.vercel.app`)
   * `FIREBASE_SERVICE_ACCOUNT` (the entire JSON string)
   * `FIREBASE_STORAGE_BUCKET`
   * `OPENROUTER_API_KEY` (if using AI features)

## Frontend Deployment (Vercel)

Vercel is highly recommended for Vite/React applications.

1. Go to Vercel and import your GitHub repository.
2. Ensure the **Framework Preset** is set to `Vite`.
3. Set the **Root Directory** to `frontend`.
4. Configure Environment Variables:
   * `VITE_API_URL` (your deployed backend URL, e.g., `https://innovatefund-backend.onrender.com/api`)
5. Click **Deploy**. Vercel will run `npm run build` and deploy the static files.

## Production Checklist
* [ ] Database is secured and IP whitelisted for production servers.
* [ ] Firebase Storage rules are properly configured to prevent unauthorized access.
* [ ] `FRONTEND_URL` on the backend matches exactly the URL deployed on Vercel.
* [ ] `VITE_API_URL` on the frontend matches exactly the API URL deployed for the backend.
* [ ] CORS is properly enabled in `backend/server.js` matching `FRONTEND_URL`.
* [ ] `helmet` and `express-rate-limit` are active in the backend for security.
