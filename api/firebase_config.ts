/**
 * Firebase Initialization and configuration module
 * This module handles setup for the firebase module
 * @module
 */

import { initializeApp } from "firebase/app";
// Remove auth imports like: import { initializeAuth, getReactNativePersistence } from "firebase/auth";
// Remove: import AsyncStorage from "@react-native-async-storage/async-storage";

//=====================================================================================
//  CONFIGURATION
//=====================================================================================

/**
 * Firebase configuration object containing all necessary credentials
 * @type {object}
 */
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

console.log("API Key:", process.env.EXPO_PUBLIC_FIREBASE_API_KEY);

/**
 * Initialize Firebase application with configuration
 */
const app = initializeApp(firebaseConfig);

// Remove all auth-related code:
// const auth = initializeAuth(app, {
//   persistence: getReactNativePersistence(AsyncStorage),
// });

// Remove: export { auth };
export default app;