/**
 * DEMO MODE – SIMULATED SENSOR DATA
 *
 * Deterministic simulation: every value is a pure function of (entity id, time),
 * so all users, devices and serverless instances see the same readings at the
 * same moment and the demo behaves reliably. Values refresh every TICK_MS.
 */
import type { AppSettings, LeakAlert, LiveTank, Status, Tank, Zone, ZoneFlow } from "@/types";

export const TICK_MS = 5000;
const IST_OFFSET_MIN = 330;

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Smooth noise in [-1, 1] that changes every tick. */
function noise(key: string, t: number, periodMs = TICK_MS) {
  const b = Math.floor(t / periodMs);
  const f = (t % periodMs) / periodMs;
  const a = hash(`${key}:${b}`) * 2 - 1;
  const c = hash(`${key}:${b + 1}`) * 2 - 1;
  return a + (c - a) * f;
}

function istMinutes(t: number) {
  const d = new Date(t + IST_OFFSET_MIN * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
}

/** Diurnal demand multiplier (mean ≈ 1) with peaks around 07:00 and 19:00 IST. */
export function diurnal(t: number) {
  const h = istMinutes(t) / 60;
  const peak = (c: number, w: number) => Math.exp(-((h - c) ** 2) / (2 * w * w));
  return 0.45 + 1.15 * peak(7, 1.6) + 0.95 * peak(19, 1.5) + 0.25 * peak(13, 2.5);
}

export function tankStatus(pct: number, s: Pick<AppSettings, "tankWarningPct" | "tankCriticalPct">): Status {
  if (pct <= s.tankCriticalPct) return "critical";
  if (pct <= s.tankWarningPct) return "warning";
  return "normal";
}

export function tankLevelPct(tank: Tank, t: number) {
  const phase = hash(tank.id) * Math.PI * 2;
  const day = (istMinutes(t) / 1440) * Math.PI * 2;
  const v =
    tank.baseLevelPct +
    14 * Math.sin(day * 2 + phase) + // twice-daily fill/draw cycle
    2.2 * noise(tank.id, t, 30000) +
    0.6 * noise(tank.id + "f", t);
  return Math.max(3, Math.min(98, v));
}

export function liveTank(tank: Tank, zones: Zone[], settings: AppSettings, t = Date.now()): LiveTank {
  const pct = tankLevelPct(tank, t);
  const prev = tankLevelPct(tank, t - 60000);
  const zone = zones.find((z) => z.id === tank.zoneId);
  const deltaKLh = ((pct - prev) / 100) * tank.capacityKL * 60;
  const outflow = zone ? (zone.dailyDemandKL / 24) * diurnal(t) * 0.6 : 20;
  return {
    ...tank,
    zoneName: zone?.name ?? "Unassigned",
    levelPct: Math.round(pct * 10) / 10,
    currentKL: Math.round((pct / 100) * tank.capacityKL),
    status: tankStatus(pct, settings),
    outflowKLh: Math.round(outflow),
    inflowKLh: Math.max(0, Math.round(outflow + deltaKLh)),
    lastUpdated: new Date(Math.floor(t / TICK_MS) * TICK_MS).toISOString(),
  };
}

/**
 * Injected demo anomalies so the abnormal-flow rule has something to detect.
 * Zone 4 shows a sustained excess; Zone 1 shows an intermittent one.
 */
function anomalyFactor(zoneId: string, t: number) {
  if (zoneId === "zone-4") return 0.32 + 0.06 * noise("anom4", t, 60000);
  if (zoneId === "zone-1") {
    const m = istMinutes(t) % 20; // excess during 8 of every 20 minutes
    return m < 8 ? 0.21 + 0.04 * noise("anom1", t, 60000) : 0;
  }
  return 0;
}

export function zoneFlow(zone: Zone, t = Date.now()): ZoneFlow {
  const expected = (zone.dailyDemandKL / 24) * diurnal(t);
  const consumed = expected * (1 + 0.025 * noise(zone.id + "c", t));
  const inflow = consumed * (1 + 0.04 * Math.abs(noise(zone.id + "i", t)) + anomalyFactor(zone.id, t));
  const deviation = ((inflow - consumed) / consumed) * 100;
  // Integrate supply since IST midnight in 30-min steps (deterministic).
  const mins = istMinutes(t);
  const start = t - mins * 60000;
  let supplied = 0;
  let demand = 0;
  for (let s = start; s < t; s += 30 * 60000) {
    const e = (zone.dailyDemandKL / 24) * diurnal(s) * 0.5;
    demand += e;
    supplied += e * (1 + anomalyFactor(zone.id, s) + 0.02) * (zone.id === "zone-5" ? 0.78 : zone.id === "zone-2" ? 0.88 : 0.97);
  }
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    inflowKLh: round1(inflow),
    expectedKLh: round1(expected),
    consumedKLh: round1(consumed),
    deviationPct: round1(deviation),
    pressureBar: round1(Math.max(0.4, 2.1 - (zone.id === "zone-5" ? 0.9 : 0) - anomalyFactor(zone.id, t) * 1.6 + 0.15 * noise(zone.id + "p", t))),
    suppliedTodayKL: Math.round(supplied),
    demandTodayKL: Math.round(demand),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function detectLeaks(zones: Zone[], tanks: Tank[], settings: AppSettings, t = Date.now()): LeakAlert[] {
  const alerts: LeakAlert[] = [];
  for (const z of zones) {
    const f = zoneFlow(z, t);
    if (f.deviationPct <= settings.leakDeviationThresholdPct) continue;
    const severity = f.deviationPct > 30 ? "High" : f.deviationPct > 22 ? "Medium" : "Low";
    const tank = tanks.find((tk) => tk.zoneId === z.id);
    // Find when this excess started (look back in 1-min steps, max 3h).
    let since = t;
    for (let s = t; s > t - 3 * 3600000; s -= 60000) {
      if (zoneFlow(z, s).deviationPct > settings.leakDeviationThresholdPct) since = s;
      else break;
    }
    alerts.push({
      id: `leak-${z.id}`,
      zoneId: z.id,
      zoneName: z.name,
      section: `${tank?.name ?? z.code} → distribution main`,
      abnormalFlowKLh: round1(f.inflowKLh - f.consumedKLh),
      expectedKLh: f.consumedKLh,
      deviationPct: f.deviationPct,
      severity,
      detectedAt: new Date(since).toISOString(),
      recommendation:
        severity === "High"
          ? "Suspected abnormal flow. Dispatch a field team to walk the distribution main and check valves, joints and unauthorised connections. Verify meter calibration before concluding a leak."
          : "Monitor for the next 2 hours. If excess persists, schedule a night-flow (minimum flow) test and a visual inspection of exposed pipe sections.",
      lat: (tank?.lat ?? z.lat) + 0.0025,
      lng: (tank?.lng ?? z.lng) + 0.002,
    });
  }
  return alerts.sort((a, b) => b.deviationPct - a.deviationPct);
}

export interface HistoryPoint {
  time: string;
  label: string;
  supplied: number;
  demand: number;
  consumed: number;
  [tankId: string]: number | string;
}

/** Hourly history for the last `hours` hours. */
export function history(zones: Zone[], tanks: Tank[], hours = 24, t = Date.now()): HistoryPoint[] {
  const pts: HistoryPoint[] = [];
  const hourMs = 3600000;
  const end = Math.floor(t / hourMs) * hourMs;
  for (let i = hours - 1; i >= 0; i--) {
    const at = end - i * hourMs;
    let supplied = 0, demand = 0, consumed = 0;
    for (const z of zones) {
      const f = zoneFlow(z, at);
      supplied += f.inflowKLh;
      demand += f.expectedKLh;
      consumed += f.consumedKLh;
    }
    const d = new Date(at + IST_OFFSET_MIN * 60000);
    const p: HistoryPoint = {
      time: new Date(at).toISOString(),
      label: `${String(d.getUTCHours()).padStart(2, "0")}:00`,
      supplied: Math.round(supplied),
      demand: Math.round(demand),
      consumed: Math.round(consumed),
    };
    for (const tk of tanks) p[tk.id] = Math.round(tankLevelPct(tk, at));
    pts.push(p);
  }
  return pts;
}

/** Daily totals for last N days (simple deterministic variation per day). */
export function dailyTrend(zones: Zone[], days = 7, t = Date.now()) {
  const out: { day: string; supplied: number; demand: number; consumed: number }[] = [];
  const totalDemand = zones.reduce((s, z) => s + z.dailyDemandKL, 0);
  for (let i = days - 1; i >= 0; i--) {
    const at = t - i * 86400000;
    const d = new Date(at + IST_OFFSET_MIN * 60000);
    const key = d.toISOString().slice(0, 10);
    const dv = hash("day" + key) * 2 - 1;
    const demand = totalDemand * (1 + 0.04 * dv);
    out.push({
      day: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" }),
      demand: Math.round(demand),
      supplied: Math.round(demand * (0.93 + 0.05 * hash("sup" + key))),
      consumed: Math.round(demand * (0.86 + 0.04 * hash("con" + key))),
    });
  }
  return out;
}
