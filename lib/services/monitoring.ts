/**
 * Monitoring computed from REAL readings stored in `sensorReadings`
 * (posted by devices through /api/sensor-readings or entered manually by an admin).
 * No values are generated: when there is no reading, fields are null.
 */
import type { AppSettings, LeakAlert, LiveTank, SensorReading, Status, Tank, Zone, ZoneFlow } from "@/types";

const IST_MS = 330 * 60000;
const HOUR = 3600000;

type TankReading = Extract<SensorReading, { kind: "tank" }>;
type FlowReading = Extract<SensorReading, { kind: "zoneFlow" }>;

const ms = (iso: string) => new Date(iso).getTime();
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Start of the current IST day, as epoch ms. */
export function istDayStart(t: number) {
  return Math.floor((t + IST_MS) / 86400000) * 86400000 - IST_MS;
}

export function tankStatus(pct: number | null, s: Pick<AppSettings, "tankWarningPct" | "tankCriticalPct">): Status {
  if (pct == null) return "unknown";
  if (pct <= s.tankCriticalPct) return "critical";
  if (pct <= s.tankWarningPct) return "warning";
  return "normal";
}

export function splitReadings(readings: SensorReading[]) {
  const sorted = [...readings].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  return {
    tanks: sorted.filter((r): r is TankReading => r.kind === "tank"),
    flows: sorted.filter((r): r is FlowReading => r.kind === "zoneFlow"),
  };
}

export function liveTanks(tanks: Tank[], zones: Zone[], readings: TankReading[], settings: AppSettings, t: number): LiveTank[] {
  return tanks.map((tk) => {
    const last = readings.filter((r) => r.tankId === tk.id).at(-1);
    const levelPct = last ? round1(last.levelPct) : null;
    return {
      ...tk,
      zoneName: zones.find((z) => z.id === tk.zoneId)?.name ?? "Unassigned",
      levelPct,
      currentKL: last ? Math.round(last.volumeKL) : null,
      inflowKLh: last?.inflowKLh ?? null,
      outflowKLh: last?.outflowKLh ?? null,
      status: tankStatus(levelPct, settings),
      lastUpdated: last?.recordedAt ?? null,
      stale: last ? t - ms(last.recordedAt) > settings.staleAfterMin * 60000 : false,
    };
  });
}

/** Trapezoidal integration of a KL/h series over [from, to). Returns KL. */
function integrate(rs: { at: number; v: number }[], from: number, to: number) {
  const pts = rs.filter((r) => r.at >= from && r.at < to);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dtH = (pts[i].at - pts[i - 1].at) / HOUR;
    if (dtH > 3) continue; // ignore gaps longer than 3 h rather than inventing data
    total += ((pts[i].v + pts[i - 1].v) / 2) * dtH;
  }
  return total;
}

export function zoneFlows(zones: Zone[], readings: FlowReading[], settings: AppSettings, t: number): ZoneFlow[] {
  const dayStart = istDayStart(t);
  return zones.map((z) => {
    const rs = readings.filter((r) => r.zoneId === z.id);
    const last = rs.at(-1);
    const deviation = last && last.consumedKLh > 0 ? ((last.inflowKLh - last.consumedKLh) / last.consumedKLh) * 100 : null;
    return {
      zoneId: z.id,
      zoneName: z.name,
      inflowKLh: last ? round1(last.inflowKLh) : null,
      consumedKLh: last ? round1(last.consumedKLh) : null,
      expectedKLh: round1(z.dailyDemandKL / 24),
      deviationPct: deviation == null ? null : round1(deviation),
      pressureBar: last?.pressureBar ?? null,
      suppliedTodayKL: Math.round(integrate(rs.map((r) => ({ at: ms(r.recordedAt), v: r.inflowKLh })), dayStart, t + 1)),
      demandTodayKL: Math.round(z.dailyDemandKL * ((t - dayStart) / 86400000)),
      lastUpdated: last?.recordedAt ?? null,
      stale: last ? t - ms(last.recordedAt) > settings.staleAfterMin * 60000 : false,
    };
  });
}

/** Abnormal-flow rule on the latest fresh reading of each zone. */
export function detectLeaks(zones: Zone[], tanks: Tank[], flows: ZoneFlow[], readings: FlowReading[], settings: AppSettings): LeakAlert[] {
  const th = settings.leakDeviationThresholdPct;
  const alerts: LeakAlert[] = [];
  for (const f of flows) {
    if (f.deviationPct == null || f.stale || f.deviationPct <= th || f.inflowKLh == null || f.consumedKLh == null) continue;
    const z = zones.find((x) => x.id === f.zoneId)!;
    const tank = tanks.find((tk) => tk.zoneId === z.id);
    const rs = readings.filter((r) => r.zoneId === z.id);
    let since = f.lastUpdated!;
    for (let i = rs.length - 1; i >= 0; i--) {
      const r = rs[i];
      if (r.consumedKLh > 0 && ((r.inflowKLh - r.consumedKLh) / r.consumedKLh) * 100 > th) since = r.recordedAt;
      else break;
    }
    const severity = f.deviationPct > 30 ? "High" : f.deviationPct > 22 ? "Medium" : "Low";
    alerts.push({
      id: `leak-${z.id}`,
      zoneId: z.id,
      zoneName: z.name,
      section: `${tank?.name ?? z.code} → distribution main`,
      abnormalFlowKLh: round1(f.inflowKLh - f.consumedKLh),
      expectedKLh: f.consumedKLh,
      deviationPct: f.deviationPct,
      severity,
      detectedAt: since,
      recommendation:
        severity === "High"
          ? "Suspected abnormal flow. Dispatch a field team to walk the distribution main and check valves, joints and unauthorised connections. Verify meter calibration before concluding a leak."
          : "Monitor the next readings. If the excess persists, schedule a night-flow (minimum flow) test and a visual inspection of exposed pipe sections.",
      lat: (tank?.lat ?? z.lat) + 0.0025,
      lng: (tank?.lng ?? z.lng) + 0.002,
    });
  }
  return alerts.sort((a, b) => b.deviationPct - a.deviationPct);
}

export interface HistoryPoint {
  time: string;
  label: string;
  supplied: number | null;
  demand: number;
  consumed: number | null;
  [tankId: string]: number | string | null;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/** Hourly averages over the last `hours` hours; null where no reading exists. */
export function history(zones: Zone[], tanks: Tank[], tankR: TankReading[], flowR: FlowReading[], hours: number, t: number): HistoryPoint[] {
  const end = Math.floor(t / HOUR) * HOUR;
  const demand = Math.round(zones.reduce((s, z) => s + z.dailyDemandKL, 0) / 24);
  const pts: HistoryPoint[] = [];
  for (let i = hours - 1; i >= 0; i--) {
    const from = end - i * HOUR;
    const to = from + HOUR;
    const inBucket = <T extends { recordedAt: string }>(r: T) => ms(r.recordedAt) >= from && ms(r.recordedAt) < to;
    let supplied: number | null = null;
    let consumed: number | null = null;
    for (const z of zones) {
      const rs = flowR.filter((r) => r.zoneId === z.id && inBucket(r));
      const a = avg(rs.map((r) => r.inflowKLh));
      const c = avg(rs.map((r) => r.consumedKLh));
      if (a != null) supplied = (supplied ?? 0) + a;
      if (c != null) consumed = (consumed ?? 0) + c;
    }
    const d = new Date(from + IST_MS);
    const p: HistoryPoint = {
      time: new Date(from).toISOString(),
      label: `${String(d.getUTCHours()).padStart(2, "0")}:00`,
      supplied: supplied == null ? null : Math.round(supplied),
      consumed: consumed == null ? null : Math.round(consumed),
      demand,
    };
    for (const tk of tanks) {
      const v = avg(tankR.filter((r) => r.tankId === tk.id && inBucket(r)).map((r) => r.levelPct));
      p[tk.id] = v == null ? null : Math.round(v);
    }
    pts.push(p);
  }
  return pts;
}

/** Daily totals (KL) for the last `days` IST days, integrated from flow readings. */
export function dailyTrend(zones: Zone[], flowR: FlowReading[], days: number, t: number) {
  const today = istDayStart(t);
  const totalDemand = zones.reduce((s, z) => s + z.dailyDemandKL, 0);
  const out: { day: string; supplied: number | null; demand: number; consumed: number | null }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const from = today - i * 86400000;
    const to = Math.min(from + 86400000, t + 1);
    let supplied = 0, consumed = 0, any = false;
    for (const z of zones) {
      const rs = flowR.filter((r) => r.zoneId === z.id);
      if (rs.some((r) => ms(r.recordedAt) >= from && ms(r.recordedAt) < to)) any = true;
      supplied += integrate(rs.map((r) => ({ at: ms(r.recordedAt), v: r.inflowKLh })), from, to);
      consumed += integrate(rs.map((r) => ({ at: ms(r.recordedAt), v: r.consumedKLh })), from, to);
    }
    out.push({
      day: new Date(from + IST_MS).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" }),
      demand: totalDemand,
      supplied: any ? Math.round(supplied) : null,
      consumed: any ? Math.round(consumed) : null,
    });
  }
  return out;
}
