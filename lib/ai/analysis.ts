import "server-only";
import { z } from "zod";
import type { AIRecommendationResult, AnalysisType, LeakAlert, LiveTank, WeatherData, Zone, ZoneFlow } from "@/types";
import { getProvider, withTimeout } from "./ai-provider";

export interface ZoneContext {
  zone: Pick<Zone, "id" | "name" | "type" | "population" | "dailyDemandKL" | "supplyTimings">;
  tanks: Pick<LiveTank, "name" | "capacityKL" | "currentKL" | "levelPct" | "status" | "outflowKLh" | "lastUpdated" | "stale">[];
  flow: ZoneFlow;
  alerts: LeakAlert[];
}

export interface AnalysisInput {
  type: AnalysisType;
  scope: "zone" | "city";
  zones: ZoneContext[];
  weather: Pick<WeatherData, "temperatureC" | "humidityPct" | "rainfallMm" | "condition" | "droughtRisk" | "droughtScore" | "source"> | null;
  perCapitaLpcd: number;
  istTime: string;
}

const schema = z.object({
  riskLevel: z.enum(["Low", "Moderate", "High", "Critical"]),
  zone: z.string(),
  situation: z.string(),
  analysis: z.string(),
  potentialShortageKL: z.coerce.number(),
  recommendations: z.array(z.string()).min(1).max(8),
  proposedSchedule: z
    .object({ startTime: z.string(), endTime: z.string(), quantityKL: z.coerce.number(), reason: z.string() })
    .nullable()
    .optional(),
});

const TYPE_GOAL: Record<AnalysisType, string> = {
  demand: "Analyse water demand versus per-capita benchmark and current supply.",
  shortage: "Assess whether available water (tank storage + expected supply) will cover estimated demand, and quantify any shortage.",
  depletion: "Estimate tank depletion risk: hours of storage left at the current outflow rate.",
  leakage: "Explain suspected abnormal-flow alerts (inflow exceeding metered consumption). Treat them as suspected, NOT confirmed leaks; list plausible causes (leak, meter error, unauthorised connection, valve issue) and inspection steps.",
  distribution: "Recommend fair water distribution across zones, prioritising minimum household supply and critical zones.",
  drought: "Assess drought and heat-related water stress from weather and storage. Give general El Niño context (El Niño years are often associated with weaker Indian monsoons) but do NOT predict El Niño from local weather.",
};

const SYSTEM = `You are a municipal water-management analyst assisting Butibori Nagar Parishad engineers.
Data comes from municipal sensor/manual readings; null means no reading is available – never invent values for missing data and say when data is insufficient. Be concise, practical and cautious.
Never claim an anomaly is a confirmed leak. Your output is advisory: an administrator must approve any change.
Respond ONLY with JSON of this shape:
{"riskLevel":"Low|Moderate|High|Critical","zone":"<zone name or 'All zones'>","situation":"<1 sentence>","analysis":"<2-4 sentences with numbers>","potentialShortageKL":<number, 0 if none>,"recommendations":["<3-6 short actionable items>"],"proposedSchedule":{"startTime":"HH:mm","endTime":"HH:mm","quantityKL":<number>,"reason":"..."} or null}
Only include proposedSchedule for a single-zone analysis where a schedule change would help.`;

export async function runAnalysis(input: AnalysisInput): Promise<{
  result: AIRecommendationResult;
  source: "ai" | "rule-based-fallback";
  provider: string;
  model: string | null;
  fallbackReason?: string;
}> {
  const provider = getProvider();
  if (!provider.isConfigured()) {
    return { result: ruleBased(input), source: "rule-based-fallback", provider: "rules", model: null, fallbackReason: `${provider.name.toUpperCase()} API key not configured` };
  }
  try {
    const prompt = `Task: ${TYPE_GOAL[input.type]}\nCurrent IST time: ${input.istTime}\nPer-capita benchmark: ${input.perCapitaLpcd} lpcd\nData (JSON):\n${JSON.stringify({ zones: input.zones, weather: input.weather })}`;
    const text = await withTimeout(provider.generateJSON(SYSTEM, prompt));
    const parsed = schema.parse(JSON.parse(text.replace(/^```json\s*|```$/g, "").trim()));
    if (input.scope === "city") parsed.proposedSchedule = null;
    return { result: { ...parsed, proposedSchedule: parsed.proposedSchedule ?? null }, source: "ai", provider: provider.name, model: provider.model };
  } catch (e) {
    return {
      result: ruleBased(input),
      source: "rule-based-fallback",
      provider: "rules",
      model: null,
      fallbackReason: e instanceof Error ? e.message.slice(0, 200) : "AI request failed",
    };
  }
}

const RISK_ORDER = ["Low", "Moderate", "High", "Critical"] as const;
const maxRisk = (a: (typeof RISK_ORDER)[number], b: (typeof RISK_ORDER)[number]) =>
  RISK_ORDER.indexOf(a) >= RISK_ORDER.indexOf(b) ? a : b;

/** Transparent rule-based fallback used when no AI provider is available. */
export function ruleBased(input: AnalysisInput): AIRecommendationResult {
  const { zones, weather, type } = input;
  const label = input.scope === "city" ? "All zones" : zones[0]?.zone.name ?? "—";
  let risk: (typeof RISK_ORDER)[number] = "Low";
  const recs = new Set<string>();
  const lines: string[] = [];
  let shortage = 0;

  for (const zc of zones) {
    const measured = zc.tanks.filter((t) => t.levelPct != null && t.currentKL != null);
    const storage = measured.reduce((s, t) => s + (t.currentKL ?? 0), 0);
    const outflow = measured.reduce((s, t) => s + (t.outflowKLh ?? 0), 0) || zc.flow.consumedKLh || zc.flow.expectedKLh;
    const hoursLeft = outflow > 0 ? storage / outflow : 99;
    const hasFlow = zc.flow.inflowKLh != null;
    const benchmarkKL = (zc.zone.population * input.perCapitaLpcd) / 1000;
    const supplyRatio = zc.flow.demandTodayKL ? zc.flow.suppliedTodayKL / zc.flow.demandTodayKL : 1;
    const avgLevel = measured.length ? measured.reduce((s, t) => s + (t.levelPct ?? 0), 0) / measured.length : 50;
    const gap = hasFlow ? Math.max(0, Math.round(zc.flow.demandTodayKL - zc.flow.suppliedTodayKL)) : 0;
    shortage += gap;

    if (type === "demand") {
      const lpcd = (zc.zone.dailyDemandKL * 1000) / Math.max(1, zc.zone.population);
      lines.push(`${zc.zone.name}: configured demand ${zc.zone.dailyDemandKL} KL/day (${Math.round(lpcd)} lpcd vs ${input.perCapitaLpcd} lpcd benchmark ≈ ${Math.round(benchmarkKL)} KL/day).`);
      if (lpcd > input.perCapitaLpcd * 1.6 && !/industrial/i.test(zc.zone.type)) { risk = maxRisk(risk, "Moderate"); recs.add(`Audit high per-capita demand in ${zc.zone.name}; check for bulk/unmetered users.`); }
    }
    if ((type === "shortage" || type === "distribution") && !hasFlow) {
      lines.push(`${zc.zone.name}: no flow-meter readings yet – supply vs demand cannot be assessed.`);
      recs.add(`Record zone inflow/consumption readings for ${zc.zone.name} (Monitoring → Record reading or the sensor API).`);
    } else if (type === "shortage" || type === "distribution") {
      lines.push(`${zc.zone.name}: supplied ${zc.flow.suppliedTodayKL} KL of ${zc.flow.demandTodayKL} KL estimated so far today (${Math.round(supplyRatio * 100)}%).`);
      if (supplyRatio < 0.8) { risk = maxRisk(risk, "High"); recs.add(`Prioritise minimum household supply (≥ 40 lpcd) in ${zc.zone.name}.`); }
      else if (supplyRatio < 0.92) { risk = maxRisk(risk, "Moderate"); recs.add(`Review the supply schedule for ${zc.zone.name} to close the supply gap.`); }
    }
    if ((type === "depletion" || type === "shortage") && zc.tanks.length === 0) {
      lines.push(`${zc.zone.name}: no overhead tank assigned – storage cannot be assessed.`);
      recs.add(`Assign an overhead tank to ${zc.zone.name} in Zone Management.`);
    } else if ((type === "depletion" || type === "shortage") && measured.length === 0) {
      lines.push(`${zc.zone.name}: no tank level readings yet – storage cannot be assessed.`);
      recs.add(`Record tank level readings for ${zc.zone.name}.`);
    } else if (type === "depletion" || type === "shortage") {
      lines.push(`${zc.zone.name}: storage ${Math.round(storage)} KL (${Math.round(avgLevel)}% avg) ≈ ${hoursLeft.toFixed(1)} h at current outflow.`);
      if (hoursLeft < 3 || avgLevel < 20) { risk = maxRisk(risk, "Critical"); recs.add(`Refill tanks in ${zc.zone.name} before the next peak; consider tanker backup.`); }
      else if (hoursLeft < 6 || avgLevel < 40) { risk = maxRisk(risk, "High"); recs.add(`Increase pumping to ${zc.zone.name} tanks during off-peak hours.`); }
    }
    if (type === "leakage") {
      for (const a of zc.alerts) {
        lines.push(`${a.zoneName}: inflow exceeds metered consumption by ${a.deviationPct}% (${a.abnormalFlowKLh} KL/h) on ${a.section} since ${new Date(a.detectedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}.`);
        risk = maxRisk(risk, a.severity === "High" ? "High" : "Moderate");
        recs.add(`Inspect ${a.section}: check joints, valves and possible unauthorised connections.`);
        recs.add(`Verify bulk-meter calibration in ${a.zoneName} before confirming a leak.`);
      }
    }
    if (zc.flow.pressureBar != null && zc.flow.pressureBar < 1.2) recs.add(`Low pressure (${zc.flow.pressureBar} bar) in ${zc.zone.name}: check valve settings and tail-end connections.`);
  }

  if (type === "leakage" && lines.length === 0) lines.push("No section currently shows inflow above the configured abnormal-flow threshold.");
  if (!weather && (type === "drought" || type === "distribution" || type === "shortage")) {
    lines.push("Live weather is not available (OPENWEATHER_API_KEY not configured), so weather stress is not included.");
  }
  if (weather && (type === "drought" || type === "distribution" || type === "shortage")) {
    lines.push(`Weather (${weather.source}): ${weather.temperatureC}°C, ${weather.humidityPct}% humidity, ${weather.rainfallMm} mm rain – drought indicator ${weather.droughtRisk} (${weather.droughtScore}/100).`);
    if (weather.droughtRisk === "Severe" || weather.droughtRisk === "High") {
      risk = maxRisk(risk, "High");
      recs.add("Issue a water-conservation advisory to citizens.");
      recs.add("Restrict non-essential uses (vehicle washing, construction curing) during peak hours.");
    }
  }
  if (type === "drought") {
    recs.add("Track IMD monsoon outlooks and official ENSO (El Niño) bulletins; plan reserve storage if a weak monsoon is forecast.");
    recs.add("Prepare a contingency plan for tanker supply to peripheral zones.");
  }
  if (type === "distribution") {
    const worst = zones.filter((z) => z.flow.inflowKLh != null).sort((a, b) => a.flow.suppliedTodayKL / Math.max(1, a.flow.demandTodayKL) - b.flow.suppliedTodayKL / Math.max(1, b.flow.demandTodayKL))[0];
    if (worst) recs.add(`Shift surplus from zones above 95% supply to ${worst.zone.name} during the next cycle (admin approval required).`);
  }
  if (recs.size === 0) recs.add("Situation within normal range – continue routine monitoring.");

  const single = input.scope === "zone" ? zones[0] : null;
  let proposedSchedule: AIRecommendationResult["proposedSchedule"] = null;
  if (single && (risk === "High" || risk === "Critical") && type !== "leakage") {
    const m = single.zone.supplyTimings.match(/(\d{2}):(\d{2})-(\d{2}):(\d{2})/);
    const sh = m ? +m[1] : 6, sm = m ? m[2] : "00", eh = m ? +m[3] : 8, em = m ? m[4] : "00";
    proposedSchedule = {
      startTime: `${String(Math.max(4, sh - 0)).padStart(2, "0")}:${sm}`,
      endTime: `${String(Math.min(23, eh + 1)).padStart(2, "0")}:${em}`,
      quantityKL: Math.round(single.zone.dailyDemandKL * 0.62),
      reason: "Extend morning supply window by 1 hour to reduce the supply gap.",
    };
  }

  return {
    riskLevel: risk,
    zone: label,
    situation:
      risk === "Low" ? "Water situation is within normal operating range." :
      risk === "Moderate" ? "Some indicators need attention." :
      risk === "High" ? "Available water may fall short of demand without intervention." :
      "Urgent: storage is critically low relative to demand.",
    analysis: lines.join(" "),
    potentialShortageKL: type === "shortage" || type === "distribution" ? shortage : 0,
    recommendations: [...recs].slice(0, 6),
    proposedSchedule,
  };
}
