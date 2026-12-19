import { NextResponse } from "next/server";
import { adminDb, isFirebaseConfigured, isStorageConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/**
 * Public status check: which integrations are switched on, and whether Firestore
 * answers. Reports only yes/no and error codes, never keys or data.
 */
export async function GET() {
  const missing = ["FIREBASE_PROJECT_ID", "FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY"].filter((k) => !process.env[k]);
  let firestore: string;
  if (!isFirebaseConfigured()) {
    firestore = `not configured (missing: ${missing.join(", ")})`;
  } else {
    try {
      await adminDb().collection("meta").limit(1).get();
      firestore = "connected";
    } catch (e) {
      firestore = `error: ${e instanceof Error ? e.message.slice(0, 200) : "unknown"}`;
    }
  }
  return NextResponse.json({
    database: isFirebaseConfigured() ? "firestore" : process.env.VERCEL ? "temporary (/tmp – data is lost between requests)" : "local file (.data/db.json)",
    firestore,
    photoStorage: isStorageConfigured() ? "firebase storage" : "inline in records",
    clerk: Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY),
    adminEmailsSet: Boolean(process.env.ADMIN_EMAILS),
    ai: Boolean(process.env.GEMINI_API_KEY),
    weather: Boolean(process.env.OPENWEATHER_API_KEY),
  });
}
