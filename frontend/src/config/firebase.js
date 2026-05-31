import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase only if the API key is provided
let app;
let auth;
let googleProvider;

if (firebaseConfig.apiKey) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    // Request additional scopes if needed
    // googleProvider.addScope('profile');
    // googleProvider.addScope('email');
  } catch (error) {
    console.error("Firebase frontend initialization error:", error);
  }
}

export const signInWithGooglePopup = async () => {
  if (!auth || !googleProvider) {
    throw new Error("Firebase Auth is not configured. Please add VITE_FIREBASE_* variables to your .env file.");
  }
  
  try {
    const result = await signInWithPopup(auth, googleProvider);
    // Get the Google ID token
    const idToken = await result.user.getIdToken();
    return { user: result.user, idToken };
  } catch (error) {
    console.error("Google popup error:", error);
    throw error;
  }
};

export { auth, googleProvider };
