import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import { defaultSettings } from "./constants";

/**
 * Bootstraps a fresh installation with default settings only. Users sign in with
 * Clerk; the first admin is whoever signs in with an email listed in ADMIN_EMAILS.
 * Also removes data left by earlier versions (v1 sample data, Better Auth accounts).
 */
const SEED_VERSION = "v3-clerk";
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
  if (meta && meta.version !== "v2-no-demo-data") await removeLegacyDemoData();
  if (meta) await removeBetterAuthData();

  if (!(await s.get(COLLECTIONS.settings, "app"))) await s.set(COLLECTIONS.settings, defaultSettings());
  await s.set(COLLECTIONS.meta, { id: "seed", version: SEED_VERSION, seededAt: new Date().toISOString() });
}

/**
 * Better Auth kept its own users, sessions and accounts. Those accounts cannot sign in
 * through Clerk, so they (and any officer profiles tied to them) are removed.
 */
async function removeBetterAuthData() {
  const s = store();
  for (const col of [COLLECTIONS.sessions, COLLECTIONS.accounts, COLLECTIONS.verifications]) {
    for (const d of await s.list(col)) await s.remove(col, d.id);
  }
  for (const u of await s.list(COLLECTIONS.users)) {
    if (u.authProvider === "clerk") continue;
    await s.remove(COLLECTIONS.users, u.id);
    await s.remove(COLLECTIONS.officers, u.id);
  }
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
