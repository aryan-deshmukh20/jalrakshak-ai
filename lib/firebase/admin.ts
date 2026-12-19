import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

/**
 * Firebase Admin is used server-side only. All reads/writes go through API
 * routes that enforce role checks, so Firestore rules can deny direct client
 * access entirely (see firestore.rules).
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY,
  );
}

export function isStorageConfigured(): boolean {
  return isFirebaseConfigured() && Boolean(process.env.FIREBASE_STORAGE_BUCKET);
}

/**
 * Hosting dashboards mangle multi-line keys in different ways: wrapping quotes,
 * literal "\n", real line breaks turned into spaces, or the whole service-account
 * JSON pasted in. Rebuild a clean PEM from whatever was pasted.
 */
export function normalizePrivateKey(raw: string): string {
  let v = raw.trim();
  if (v.startsWith("{")) {
    try {
      v = String((JSON.parse(v) as { private_key?: string }).private_key ?? v);
    } catch {
      /* not JSON – keep going */
    }
  }
  v = v.replace(/^["']|["']$/g, "").trim();
  v = v.replace(/\\r/g, "").replace(/\\n/g, "\n").replace(/\r/g, "");
  if (!v.includes("PRIVATE KEY")) {
    try {
      const decoded = Buffer.from(v, "base64").toString("utf8");
      if (decoded.includes("PRIVATE KEY")) v = decoded;
    } catch {
      /* not base64 */
    }
  }
  const m = v.match(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/);
  if (!m) return v;
  const body = m[2].replace(/[^A-Za-z0-9+/=]/g, "");
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${m[1]}-----\n${lines.join("\n")}\n-----END ${m[1]}-----\n`;
}

let app: App | null = null;

function getAdminApp(): App {
  if (app) return app;
  if (getApps().length) {
    app = getApps()[0]!;
    return app;
  }
  let credential;
  try {
    credential = cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY ?? ""),
    });
  } catch {
    throw new Error(
      "FIREBASE_PRIVATE_KEY could not be read. Paste the private_key value from the service-account JSON " +
        "(from -----BEGIN PRIVATE KEY----- to -----END PRIVATE KEY-----), without extra quotes.",
    );
  }
  app = initializeApp({ credential, storageBucket: process.env.FIREBASE_STORAGE_BUCKET });
  return app;
}

let firestore: Firestore | null = null;
export function adminDb(): Firestore {
  if (!firestore) {
    firestore = getFirestore(getAdminApp());
    firestore.settings({ ignoreUndefinedProperties: true });
  }
  return firestore;
}

export function adminBucket() {
  return getStorage(getAdminApp()).bucket();
}
