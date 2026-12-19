import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import type {
  AppSettings, Complaint, Notification, Officer, SensorReading, SupplySchedule, Tank, Zone,
} from "@/types";
import { defaultSettings } from "./constants";
import { dailyTrend, detectLeaks, history, liveTanks, splitReadings, zoneFlows } from "./monitoring";

type D<T> = T & Record<string, unknown>;

export const repo = {
  zones: async () => (await store().list<D<Zone>>(COLLECTIONS.zones)).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
  zone: (id: string) => store().get<D<Zone>>(COLLECTIONS.zones, id),
  tanks: async () => (await store().list<D<Tank>>(COLLECTIONS.tanks)).sort((a, b) => a.name.localeCompare(b.name)),
  tank: (id: string) => store().get<D<Tank>>(COLLECTIONS.tanks, id),
  officers: () => store().list<D<Officer>>(COLLECTIONS.officers),
  settings: async (): Promise<AppSettings> => ({
    ...defaultSettings(),
    ...((await store().get<D<AppSettings>>(COLLECTIONS.settings, "app")) ?? {}),
  }),
  complaints: async () =>
    (await store().list<D<Complaint>>(COLLECTIONS.complaints)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  complaint: (id: string) => store().get<D<Complaint>>(COLLECTIONS.complaints, id),
  schedules: async () =>
    (await store().list<D<SupplySchedule>>(COLLECTIONS.supplySchedules)).sort((a, b) =>
      (a.date + a.startTime).localeCompare(b.date + b.startTime),
    ),
  notifications: async () =>
    (await store().list<D<Notification>>(COLLECTIONS.notifications)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  readingsSince: (iso: string) => store().since<D<SensorReading>>(COLLECTIONS.sensorReadings, "recordedAt", iso),
  notify: (n: Omit<Notification, "id" | "createdAt">) =>
    store().set(COLLECTIONS.notifications, {
      ...n,
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    } as D<Notification>),
};

/** Monitoring snapshot computed from stored real readings (last 7 days). */
export async function monitoringSnapshot() {
  const t = Date.now();
  const [zones, tanks, settings, readings] = await Promise.all([
    repo.zones(),
    repo.tanks(),
    repo.settings(),
    repo.readingsSince(new Date(t - 8 * 86400000).toISOString()),
  ]);
  const { tanks: tankR, flows: flowR } = splitReadings(readings);
  const live = liveTanks(tanks, zones, tankR, settings, t);
  const flows = zoneFlows(zones, flowR, settings, t);
  const alerts = detectLeaks(zones, tanks, flows, flowR, settings);
  const withLevel = live.filter((x) => x.levelPct != null);
  const fresh = flows.filter((f) => f.inflowKLh != null && !f.stale);
  return {
    generatedAt: new Date(t).toISOString(),
    refreshMs: 30000,
    hasReadings: readings.length > 0,
    lastReadingAt: readings.length ? readings.reduce((m, r) => (r.recordedAt > m ? r.recordedAt : m), "") : null,
    settings,
    zones,
    tanks: live,
    flows,
    alerts,
    history: history(zones, tanks, tankR, flowR, 24, t),
    daily: dailyTrend(zones, flowR, 7, t),
    totals: {
      zones: zones.length,
      suppliedTodayKL: flows.reduce((s, f) => s + f.suppliedTodayKL, 0),
      demandTodayKL: flows.reduce((s, f) => s + f.demandTodayKL, 0),
      dailyDemandKL: zones.reduce((s, z) => s + z.dailyDemandKL, 0),
      avgTankPct: withLevel.length ? Math.round((withLevel.reduce((s, x) => s + x.levelPct!, 0) / withLevel.length) * 10) / 10 : null,
      currentInflowKLh: fresh.length ? Math.round(fresh.reduce((s, f) => s + f.inflowKLh!, 0)) : null,
    },
  };
}

export type Snapshot = Awaited<ReturnType<typeof monitoringSnapshot>>;
