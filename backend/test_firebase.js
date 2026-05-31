import dotenv from 'dotenv';
import { firebaseAdmin, bucket } from './config/firebase.js';

dotenv.config();

async function testFirebase() {
  try {
    console.log('Testing Firebase Initialization...');
    if (firebaseAdmin.apps.length > 0) {
      console.log('Firebase App initialized successfully.');
      console.log('App name:', firebaseAdmin.app().name);
    } else {
      console.log('Firebase App NOT initialized.');
    }
    
    if (bucket) {
      console.log('Storage bucket initialized:', bucket.name);
      // Let's try to list files to see if access works
      try {
        const [files] = await bucket.getFiles({ maxResults: 1 });
        console.log('Successfully connected to storage bucket.');
      } catch (e) {
        console.error('Failed to access storage bucket. Error:', e.message);
      }
    } else {
      console.log('Storage bucket NOT initialized.');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Test script error:', error);
    process.exit(1);
  }
}

testFirebase();
