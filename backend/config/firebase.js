import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Firebase Admin SDK
let serviceAccount = null;
try {
  serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT 
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : null;
} catch (error) {
  console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT JSON:', error.message);
}

let bucket = null;

if (serviceAccount) {
  try {
    const storageBucket = process.env.FIREBASE_STORAGE_BUCKET 
      ? process.env.FIREBASE_STORAGE_BUCKET.replace('gs://', '')
      : undefined;

    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        storageBucket
      });
    }
    bucket = admin.storage().bucket();
  } catch (error) {
    console.error('Firebase initialization error:', error.message);
  }
} else {
  console.warn('Firebase service account not configured. Fallbacks will be used.');
}

export const firebaseAdmin = admin;
export { bucket };