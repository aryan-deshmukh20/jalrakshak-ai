"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";

/**
 * Browser-side Firebase (web app config). Values are public by design.
 * Data access still goes through the server API (Admin SDK + role checks);
 * this client is used only for optional browser features such as Analytics.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseClientConfigured = () => Boolean(firebaseConfig.apiKey && firebaseConfig.appId);

export function firebaseApp(): FirebaseApp | null {
  if (!isFirebaseClientConfigured()) return null;
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

/** Initialise Analytics only in supported browsers (never during SSR). */
export async function initAnalytics() {
  if (typeof window === "undefined" || !firebaseConfig.measurementId) return null;
  const app = firebaseApp();
  if (!app) return null;
  const { getAnalytics, isSupported } = await import("firebase/analytics");
  return (await isSupported()) ? getAnalytics(app) : null;
}
