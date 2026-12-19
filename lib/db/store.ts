import "server-only";
import fs from "node:fs";
import path from "node:path";
import { adminDb, isFirebaseConfigured } from "@/lib/firebase/admin";

/**
 * Minimal document-store abstraction.
 *  - FirestoreStore: used when Firebase Admin credentials are configured.
 *  - LocalStore: JSON-file fallback so the app runs locally with zero setup.
 *    (On Vercel without Firebase it writes to /tmp, which is ephemeral.)
 */
export type HasId = { id: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Doc = { id: string } & Record<string, any>;

export interface DataStore {
  kind: "firestore" | "local";
  list<T extends HasId = Doc>(col: string): Promise<T[]>;
  where<T extends HasId = Doc>(col: string, field: string, value: unknown): Promise<T[]>;
  /** Documents whose string field (e.g. ISO timestamp) is >= value. */
  since<T extends HasId = Doc>(col: string, field: string, value: string): Promise<T[]>;
  get<T extends HasId = Doc>(col: string, id: string): Promise<T | null>;
  set<T extends HasId = Doc>(col: string, doc: T): Promise<T>;
  update<T extends HasId = Doc>(col: string, id: string, patch: Record<string, unknown>): Promise<T | null>;
  remove(col: string, id: string): Promise<void>;
}

function clean<T>(obj: T): T {
  // Firestore rejects undefined; JSON drops it. Normalise.
  return JSON.parse(JSON.stringify(obj));
}

class FirestoreStore implements DataStore {
  kind = "firestore" as const;
  async list<T extends HasId = Doc>(col: string) {
    const snap = await adminDb().collection(col).get();
    return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
  }
  async where<T extends HasId = Doc>(col: string, field: string, value: unknown) {
    const snap = await adminDb().collection(col).where(field, "==", value).get();
    return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
  }
  async since<T extends HasId = Doc>(col: string, field: string, value: string) {
    const snap = await adminDb().collection(col).where(field, ">=", value).get();
    return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
  }
  async get<T extends HasId = Doc>(col: string, id: string) {
    const d = await adminDb().collection(col).doc(id).get();
    return d.exists ? ({ ...(d.data() as object), id: d.id } as T) : null;
  }
  async set<T extends HasId = Doc>(col: string, doc: T) {
    await adminDb().collection(col).doc(doc.id).set(clean(doc));
    return doc;
  }
  async update<T extends HasId = Doc>(col: string, id: string, patch: Record<string, unknown>) {
    const ref = adminDb().collection(col).doc(id);
    const d = await ref.get();
    if (!d.exists) return null;
    await ref.update(clean(patch) as Record<string, unknown>);
    return { ...(d.data() as object), ...patch, id } as T;
  }
  async remove(col: string, id: string) {
    await adminDb().collection(col).doc(id).delete();
  }
}

type LocalData = Record<string, Record<string, Doc>>;

class LocalStore implements DataStore {
  kind = "local" as const;
  private file: string;
  private data: LocalData;

  constructor() {
    const dir = process.env.VERCEL
      ? "/tmp/jalrakshak"
      : path.join(process.cwd(), ".data");
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, "db.json");
    try {
      this.data = JSON.parse(fs.readFileSync(this.file, "utf8"));
    } catch {
      this.data = {};
    }
  }
  private persist() {
    fs.writeFileSync(this.file, JSON.stringify(this.data));
  }
  private col(name: string) {
    return (this.data[name] ??= {});
  }
  async list<T extends HasId = Doc>(col: string) {
    return Object.values(this.col(col)).map((d) => clean(d)) as unknown as T[];
  }
  async where<T extends HasId = Doc>(col: string, field: string, value: unknown) {
    return (await this.list<T>(col)).filter((d) => (d as Doc)[field] === value);
  }
  async since<T extends HasId = Doc>(col: string, field: string, value: string) {
    return (await this.list<T>(col)).filter((d) => String((d as Doc)[field] ?? "") >= value);
  }
  async get<T extends HasId = Doc>(col: string, id: string) {
    const d = this.col(col)[id];
    return d ? (clean(d) as unknown as T) : null;
  }
  async set<T extends HasId = Doc>(col: string, doc: T) {
    this.col(col)[doc.id] = clean(doc) as Doc;
    this.persist();
    return doc;
  }
  async update<T extends HasId = Doc>(col: string, id: string, patch: Record<string, unknown>) {
    const cur = this.col(col)[id];
    if (!cur) return null;
    const next = clean({ ...cur, ...patch, id }) as Doc;
    this.col(col)[id] = next;
    this.persist();
    return next as unknown as T;
  }
  async remove(col: string, id: string) {
    delete this.col(col)[id];
    this.persist();
  }
}

const g = globalThis as unknown as { __jrStore?: DataStore };

export function store(): DataStore {
  if (!g.__jrStore) {
    g.__jrStore = isFirebaseConfigured() ? new FirestoreStore() : new LocalStore();
  }
  return g.__jrStore;
}

export const COLLECTIONS = {
  users: "users",
  sessions: "authSessions",
  accounts: "authAccounts",
  verifications: "authVerifications",
  zones: "zones",
  tanks: "tanks",
  sensorReadings: "sensorReadings",
  complaints: "complaints",
  officers: "officers",
  supplySchedules: "supplySchedules",
  notifications: "notifications",
  aiReports: "aiReports",
  weatherData: "weatherData",
  settings: "settings",
  meta: "meta",
} as const;
