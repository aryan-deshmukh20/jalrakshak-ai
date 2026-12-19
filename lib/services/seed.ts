import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import { DEMO_ADMIN, defaultSettings } from "./constants";

/**
 * Bootstraps a fresh installation with ONLY the admin account and default settings.
 * No zones, tanks, readings, complaints or schedules are created – the municipality
 * enters its own. Also removes the sample data that earlier versions seeded.
 */
const SEED_VERSION = "v2-no-demo-data";
const g = globalThis as unknown as { __jrSeed?: Promise<void> };

export function ensureSeeded(): Promise<void> {
  if (!g.__jrSeed) {
    g.__jrSeed = seed().catch((e) => {
      g.__jrSeed = undefined;
      throw e;
    });
  }
  return g.__jrSeed;
}

async function seed() {
  const s = store();
  const meta = await s.get(COLLECTIONS.meta, "seed");
  if (meta?.version === SEED_VERSION) return;
  if (meta) await removeLegacyDemoData();

  if (!(await s.get(COLLECTIONS.settings, "app"))) await s.set(COLLECTIONS.settings, defaultSettings());

  const existing = (await s.where(COLLECTIONS.users, "email", DEMO_ADMIN.email))[0];
  let adminId = existing?.id as string | undefined;
  if (!adminId) {
    const { auth } = await import("@/lib/auth/auth");
    const res = await auth.api.signUpEmail({ body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password, name: DEMO_ADMIN.name } });
    adminId = res.user.id;
    for (const sess of await s.where(COLLECTIONS.sessions, "userId", adminId)) await s.remove(COLLECTIONS.sessions, sess.id);
  }
  await s.update(COLLECTIONS.users, adminId, { role: "admin", name: DEMO_ADMIN.name });

  await s.set(COLLECTIONS.meta, { id: "seed", version: SEED_VERSION, seededAt: new Date().toISOString() });
}

/** Deletes everything the v1 demo seed created (and records derived from it). */
async function removeLegacyDemoData() {
  const s = store();
  const DEMO_ZONES = ["zone-1", "zone-2", "zone-3", "zone-4", "zone-5"];
  const DEMO_TANKS = ["tank-1", "tank-2", "tank-3", "tank-4", "tank-5"];

  const demoUsers = (await s.list(COLLECTIONS.users)).filter((u) => u.isDemo && u.role !== "admin");
  const demoUserIds = new Set(demoUsers.map((u) => u.id));

  for (const id of DEMO_ZONES) await s.remove(COLLECTIONS.zones, id);
  for (const id of DEMO_TANKS) await s.remove(COLLECTIONS.tanks, id);

  for (const r of await s.list(COLLECTIONS.sensorReadings)) if (r.simulated || r.kind === undefined) await s.remove(COLLECTIONS.sensorReadings, r.id);
  for (const c of await s.list(COLLECTIONS.complaints)) {
    if (c.isSample || demoUserIds.has(c.citizenId) || DEMO_ZONES.includes(c.zoneId)) await s.remove(COLLECTIONS.complaints, c.id);
  }
  for (const sc of await s.list(COLLECTIONS.supplySchedules)) {
    if (sc.createdBy === "seed" || DEMO_ZONES.includes(sc.zoneId)) await s.remove(COLLECTIONS.supplySchedules, sc.id);
  }
  for (const n of await s.list(COLLECTIONS.notifications)) {
    const target = String(n.audience);
    if (["n-1", "n-2", "n-3"].includes(n.id) || DEMO_ZONES.some((z) => target === `zone:${z}`) || [...demoUserIds].some((u) => target === `user:${u}`) || /JRK-DEMO|\(Demo/.test(`${n.title} ${n.body}`)) {
      await s.remove(COLLECTIONS.notifications, n.id);
    }
  }
  // AI reports from v1 were computed on simulated readings.
  for (const r of await s.list(COLLECTIONS.aiReports)) await s.remove(COLLECTIONS.aiReports, r.id);
  for (const o of await s.list(COLLECTIONS.officers)) if (demoUserIds.has(o.id)) await s.remove(COLLECTIONS.officers, o.id);

  for (const col of [COLLECTIONS.accounts, COLLECTIONS.sessions]) {
    for (const d of await s.list(col)) if (demoUserIds.has(d.userId)) await s.remove(col, d.id);
  }
  for (const id of demoUserIds) await s.remove(COLLECTIONS.users, id);

  const settings = await s.get(COLLECTIONS.settings, "app");
  if (settings && settings.staleAfterMin === undefined) await s.update(COLLECTIONS.settings, "app", { staleAfterMin: 60 });
}
