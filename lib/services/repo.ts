import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import type {
  AppSettings, Complaint, Notification, Officer, SupplySchedule, Tank, Zone,
} from "@/types";
import { defaultSettings } from "./demo-data";
import { detectLeaks, history, dailyTrend, liveTank, zoneFlow, TICK_MS } from "./simulation";

type D<T> = T & Record<string, unknown>;

export const repo = {
  zones: async () => (await store().list<D<Zone>>(COLLECTIONS.zones)).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
  zone: (id: string) => store().get<D<Zone>>(COLLECTIONS.zones, id),
  tanks: async () => (await store().list<D<Tank>>(COLLECTIONS.tanks)).sort((a, b) => a.name.localeCompare(b.name)),
  officers: () => store().list<D<Officer>>(COLLECTIONS.officers),
  settings: async (): Promise<AppSettings> =>
    (await store().get<D<AppSettings>>(COLLECTIONS.settings, "app")) ?? defaultSettings(),
  complaints: async () =>
    (await store().list<D<Complaint>>(COLLECTIONS.complaints)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  complaint: (id: string) => store().get<D<Complaint>>(COLLECTIONS.complaints, id),
  schedules: async () =>
    (await store().list<D<SupplySchedule>>(COLLECTIONS.supplySchedules)).sort((a, b) =>
      (a.date + a.startTime).localeCompare(b.date + b.startTime),
    ),
  notifications: async () =>
    (await store().list<D<Notification>>(COLLECTIONS.notifications)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  notify: (n: Omit<Notification, "id" | "createdAt">) =>
    store().set(COLLECTIONS.notifications, {
      ...n,
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    } as D<Notification>),
};

/** Full live monitoring snapshot computed by the simulation service. */
export async function monitoringSnapshot() {
  const [zones, tanks, settings] = await Promise.all([repo.zones(), repo.tanks(), repo.settings()]);
  const t = Date.now();
  const live = tanks.map((tk) => liveTank(tk, zones, settings, t));
  const flows = zones.map((z) => zoneFlow(z, t));
  const alerts = detectLeaks(zones, tanks, settings, t);
  await recordSensorReadings(live, t);
  return {
    demoMode: true,
    generatedAt: new Date(t).toISOString(),
    tickMs: TICK_MS,
    settings,
    zones,
    tanks: live,
    flows,
    alerts,
    history: history(zones, tanks, 24, t),
    daily: dailyTrend(zones, 7, t),
    totals: {
      zones: zones.length,
      suppliedTodayKL: flows.reduce((s, f) => s + f.suppliedTodayKL, 0),
      demandTodayKL: flows.reduce((s, f) => s + f.demandTodayKL, 0),
      dailyDemandKL: zones.reduce((s, z) => s + z.dailyDemandKL, 0),
      avgTankPct: live.length ? Math.round((live.reduce((s, x) => s + x.levelPct, 0) / live.length) * 10) / 10 : 0,
      currentInflowKLh: Math.round(flows.reduce((s, f) => s + f.inflowKLh, 0)),
    },
  };
}

/** Persist one simulated reading per tank per 10-minute bucket (overwrites within bucket). */
async function recordSensorReadings(live: ReturnType<typeof liveTank>[], t: number) {
  const bucket = Math.floor(t / 600000);
  const g = globalThis as unknown as { __jrLastBucket?: number };
  if (g.__jrLastBucket === bucket) return;
  g.__jrLastBucket = bucket;
  await Promise.all(
    live.map((tk) =>
      store().set(COLLECTIONS.sensorReadings, {
        id: `${tk.id}-${bucket}`,
        tankId: tk.id,
        zoneId: tk.zoneId,
        levelPct: tk.levelPct,
        volumeKL: tk.currentKL,
        inflowKLh: tk.inflowKLh,
        outflowKLh: tk.outflowKLh,
        simulated: true,
        recordedAt: new Date(t).toISOString(),
      }),
    ),
  ).catch((e) => console.warn("sensor reading persist failed", e));
}

export type Snapshot = Awaited<ReturnType<typeof monitoringSnapshot>>;
