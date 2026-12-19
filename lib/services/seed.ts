import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import type { Complaint, Notification, Officer, SupplySchedule } from "@/types";
import { DEMO_USERS, defaultSettings, demoTanks, demoZones } from "./demo-data";
import { tankLevelPct } from "./simulation";

const SEED_VERSION = "v1";
const g = globalThis as unknown as { __jrSeed?: Promise<void> };

/** Seeds synthetic demo data once (idempotent, guarded by a meta doc). */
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

  const zones = demoZones();
  const tanks = demoTanks();
  for (const z of zones) await s.set(COLLECTIONS.zones, z);
  for (const tk of tanks) await s.set(COLLECTIONS.tanks, tk);
  await s.set(COLLECTIONS.settings, defaultSettings());

  // 12 hourly simulated sensor readings per zone tank
  const nowMs = Date.now();
  for (const tk of tanks) {
    for (let i = 12; i >= 1; i--) {
      const at = nowMs - i * 3600000;
      const pct = tankLevelPct(tk, at);
      await s.set(COLLECTIONS.sensorReadings, {
        id: `${tk.id}-seed-${i}`,
        tankId: tk.id,
        zoneId: tk.zoneId,
        levelPct: Math.round(pct * 10) / 10,
        volumeKL: Math.round((pct / 100) * tk.capacityKL),
        simulated: true,
        recordedAt: new Date(at).toISOString(),
      });
    }
  }

  // Demo users via Better Auth (hashing handled by Better Auth), then set role server-side.
  const { auth } = await import("@/lib/auth/auth");
  const ids: Record<string, string> = {};
  for (const u of DEMO_USERS) {
    const existing = await s.where(COLLECTIONS.users, "email", u.email);
    let id = existing[0]?.id as string | undefined;
    if (!id) {
      const res = await auth.api.signUpEmail({
        body: { email: u.email, password: u.password, name: u.name, zoneId: u.zoneId ?? undefined, phone: u.phone },
      });
      id = res.user.id;
    }
    await s.update(COLLECTIONS.users, id, { role: u.role, zoneId: u.zoneId, phone: u.phone, isDemo: true });
    ids[u.email] = id;
    if (u.role === "officer") {
      const officer: Officer = {
        id, name: u.name, email: u.email, phone: u.phone,
        zoneIds: u.zoneId === "zone-2" ? ["zone-2", "zone-5"] : ["zone-4", "zone-1", "zone-3"],
        designation: "Junior Engineer – Water Supply",
      };
      await s.set(COLLECTIONS.officers, officer as unknown as Officer & Record<string, unknown>);
    }
  }
  // Remove any demo auth sessions created by signUpEmail
  for (const sess of await s.list(COLLECTIONS.sessions)) {
    if (Object.values(ids).includes(sess.userId as string)) await s.remove(COLLECTIONS.sessions, sess.id);
  }

  const zn = (id: string) => zones.find((z) => z.id === id)!.name;
  const h = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3600000).toISOString();
  const c1 = ids["citizen@jalrakshak.demo"]!;
  const c2 = ids["citizen2@jalrakshak.demo"]!;
  const o1 = ids["officer1@jalrakshak.demo"]!;
  const o2 = ids["officer2@jalrakshak.demo"]!;
  const base = { photoUrl: null, resolutionPhotoUrl: null, acceptedByOfficer: false, isSample: true } as const;

  const complaints: Complaint[] = [
    { ...base, id: "JRK-DEMO01", category: "pipeline_leakage", description: "[Sample] Water is leaking continuously from a joint near the lane corner for two days.", lat: 20.9425, lng: 78.9545, zoneId: "zone-2", zoneName: zn("zone-2"), status: "Submitted", priority: "High", citizenId: c1, citizenName: "Demo Citizen", assignedOfficerId: null, assignedOfficerName: null, history: [{ status: "Submitted", at: h(3), by: "Demo Citizen" }], createdAt: h(3), updatedAt: h(3) },
    { ...base, id: "JRK-DEMO02", category: "low_pressure", description: "[Sample] Very low pressure during morning supply; upper floors get no water.", lat: 20.9349, lng: 78.9398, zoneId: "zone-4", zoneName: zn("zone-4"), status: "Under Review", priority: "Medium", citizenId: c2, citizenName: "Demo Citizen Two", assignedOfficerId: null, assignedOfficerName: null, history: [{ status: "Submitted", at: h(9), by: "Demo Citizen Two" }, { status: "Under Review", at: h(7), by: "Municipal Admin (Demo)" }], createdAt: h(9), updatedAt: h(7) },
    { ...base, id: "JRK-DEMO03", category: "no_supply", description: "[Sample] No water supply in our street since yesterday evening.", lat: 20.9572, lng: 78.9671, zoneId: "zone-5", zoneName: zn("zone-5"), status: "Assigned", priority: "Urgent", citizenId: c1, citizenName: "Demo Citizen", assignedOfficerId: o1, assignedOfficerName: "Field Officer R. Patil (Demo)", history: [{ status: "Submitted", at: h(20), by: "Demo Citizen" }, { status: "Approved", at: h(18), by: "Municipal Admin (Demo)" }, { status: "Assigned", at: h(18), by: "Municipal Admin (Demo)", note: "Assigned to R. Patil" }], createdAt: h(20), updatedAt: h(18) },
    { ...base, acceptedByOfficer: true, id: "JRK-DEMO04", category: "dirty_water", description: "[Sample] Tap water is muddy and has a smell after supply starts.", lat: 20.9362, lng: 78.9418, zoneId: "zone-4", zoneName: zn("zone-4"), status: "In Progress", priority: "High", citizenId: c2, citizenName: "Demo Citizen Two", assignedOfficerId: o2, assignedOfficerName: "Field Officer S. Khan (Demo)", history: [{ status: "Submitted", at: h(30), by: "Demo Citizen Two" }, { status: "Approved", at: h(28), by: "Municipal Admin (Demo)" }, { status: "Assigned", at: h(28), by: "Municipal Admin (Demo)" }, { status: "Accepted", at: h(27), by: "Field Officer S. Khan (Demo)" }, { status: "In Progress", at: h(26), by: "Field Officer S. Khan (Demo)" }], createdAt: h(30), updatedAt: h(26) },
    { ...base, acceptedByOfficer: true, id: "JRK-DEMO05", category: "water_wastage", description: "[Sample] Public stand-post tap left open, water flowing onto road.", lat: 20.9215, lng: 78.9281, zoneId: "zone-1", zoneName: zn("zone-1"), status: "Resolved", priority: "Low", citizenId: c1, citizenName: "Demo Citizen", assignedOfficerId: o2, assignedOfficerName: "Field Officer S. Khan (Demo)", resolutionNote: "Faulty tap replaced with self-closing tap.", history: [{ status: "Submitted", at: h(60), by: "Demo Citizen" }, { status: "Approved", at: h(58), by: "Municipal Admin (Demo)" }, { status: "Assigned", at: h(58), by: "Municipal Admin (Demo)" }, { status: "In Progress", at: h(50), by: "Field Officer S. Khan (Demo)" }, { status: "Resolved", at: h(46), by: "Field Officer S. Khan (Demo)", note: "Faulty tap replaced with self-closing tap." }], createdAt: h(60), updatedAt: h(46) },
    { ...base, id: "JRK-DEMO06", category: "damaged_infrastructure", description: "[Sample] Valve chamber cover broken – risk to pedestrians.", lat: 20.9050, lng: 78.9548, zoneId: "zone-3", zoneName: zn("zone-3"), status: "Rejected", priority: "Medium", citizenId: c2, citizenName: "Demo Citizen Two", assignedOfficerId: null, assignedOfficerName: null, adminNote: "Duplicate of an existing work order.", history: [{ status: "Submitted", at: h(40), by: "Demo Citizen Two" }, { status: "Rejected", at: h(38), by: "Municipal Admin (Demo)", note: "Duplicate of an existing work order." }], createdAt: h(40), updatedAt: h(38) },
  ];
  for (const c of complaints) await s.set(COLLECTIONS.complaints, c as Complaint & Record<string, unknown>);

  const today = new Date(nowMs + 330 * 60000);
  const dstr = (off: number) => new Date(today.getTime() + off * 86400000).toISOString().slice(0, 10);
  const sched: SupplySchedule[] = [];
  for (const z of zones) {
    const [first] = z.supplyTimings.split(",");
    const m = first.match(/(\d{2}:\d{2})-(\d{2}:\d{2})/);
    for (const off of [0, 1, 2]) {
      sched.push({
        id: `sch-${z.id}-${off}`, zoneId: z.id, zoneName: z.name, date: dstr(off),
        startTime: m?.[1] ?? "06:00", endTime: m?.[2] ?? "08:00",
        quantityKL: Math.round(z.dailyDemandKL * 0.55), announcement: off === 0 ? "Regular morning supply." : "",
        status: "published", source: "manual", createdBy: "seed", createdAt: h(1), updatedAt: h(1),
      });
    }
  }
  for (const sc of sched) await s.set(COLLECTIONS.supplySchedules, sc as SupplySchedule & Record<string, unknown>);

  const notes: Notification[] = [
    { id: "n-1", audience: "all", type: "announcement", title: "Conserve water this summer", body: "Reservoir levels are being monitored closely. Please avoid washing vehicles with running hose pipes. (Demo announcement)", createdAt: h(5) },
    { id: "n-2", audience: "zone:zone-5", type: "schedule", title: "Alternate-day supply in Zone 5", body: "Zone 5 will receive supply on alternate days, 07:00–08:30, until tank levels recover. (Demo announcement)", createdAt: h(10) },
    { id: "n-3", audience: "zone:zone-2", type: "announcement", title: "Pipeline maintenance – Ward 5", body: "Short interruption expected on Sunday 10:00–12:00 for valve maintenance. (Demo announcement)", createdAt: h(26) },
  ];
  for (const n of notes) await s.set(COLLECTIONS.notifications, n as Notification & Record<string, unknown>);

  await s.set(COLLECTIONS.meta, { id: "seed", version: SEED_VERSION, seededAt: new Date().toISOString() });
}
