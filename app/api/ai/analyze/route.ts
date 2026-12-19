import { z } from "zod";
import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { runAnalysis, type AnalysisInput } from "@/lib/ai/analysis";
import { getProvider } from "@/lib/ai/ai-provider";
import { monitoringSnapshot } from "@/lib/services/repo";
import { getWeather } from "@/lib/services/weather";
import type { AIReport } from "@/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const body = z.object({
  type: z.enum(["demand", "shortage", "depletion", "leakage", "distribution", "drought"]),
  zoneId: z.string().nullable().optional(),
});

export async function GET() {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const p = getProvider();
    const reports = (await store().list<AIReport & Record<string, unknown>>(COLLECTIONS.aiReports))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20);
    return { provider: p.name, model: p.model, configured: p.isConfigured(), reports };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireApiRole(["admin"]);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Invalid analysis request");
    const { type, zoneId } = parsed.data;
    const snap = await monitoringSnapshot();
    const weather = await getWeather(snap.totals.avgTankPct);
    const zones = zoneId ? snap.zones.filter((z) => z.id === zoneId) : snap.zones;
    if (!zones.length) throw new HttpError(400, "Zone not found");

    const input: AnalysisInput = {
      type,
      scope: zoneId ? "zone" : "city",
      perCapitaLpcd: snap.settings.perCapitaLpcd,
      istTime: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      weather: weather.available
        ? {
            temperatureC: weather.temperatureC, humidityPct: weather.humidityPct, rainfallMm: weather.rainfallMm,
            condition: weather.condition, droughtRisk: weather.droughtRisk, droughtScore: weather.droughtScore, source: weather.source,
          }
        : null,
      zones: zones.map((z) => ({
        zone: { id: z.id, name: z.name, type: z.type, population: z.population, dailyDemandKL: z.dailyDemandKL, supplyTimings: z.supplyTimings },
        tanks: snap.tanks.filter((t) => t.zoneId === z.id).map((t) => ({ name: t.name, capacityKL: t.capacityKL, currentKL: t.currentKL, levelPct: t.levelPct, status: t.status, outflowKLh: t.outflowKLh, lastUpdated: t.lastUpdated, stale: t.stale })),
        flow: snap.flows.find((f) => f.zoneId === z.id)!,
        alerts: snap.alerts.filter((a) => a.zoneId === z.id),
      })),
    };

    const out = await runAnalysis(input);
    const report: AIReport = {
      id: `ai-${Date.now().toString(36)}`,
      type,
      zoneId: zoneId ?? null,
      source: out.source,
      provider: out.provider,
      model: out.model,
      fallbackReason: out.fallbackReason,
      result: out.result,
      input: { ...input, readingsAvailable: snap.hasReadings },
      createdBy: user.name,
      createdAt: new Date().toISOString(),
      approvalStatus: out.result.proposedSchedule ? "pending" : undefined,
    };
    await store().set(COLLECTIONS.aiReports, report as AIReport & Record<string, unknown>);
    return report;
  });
}
