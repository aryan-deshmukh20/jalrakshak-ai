import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import type { WeatherData } from "@/types";
import { BUTIBORI_CENTER } from "./constants";

const CACHE_MS = 10 * 60 * 1000;
const g = globalThis as unknown as { __jrWeather?: { at: number; data: WeatherData } };

export function droughtFrom(tempC: number, humidity: number, rainMm: number, avgTankPct: number | null = null) {
  // Simple, transparent heuristic indicator (not a forecast model).
  let score = 0;
  score += Math.max(0, Math.min(35, (tempC - 28) * 3.5));
  score += Math.max(0, Math.min(25, (60 - humidity) * 0.6));
  score += rainMm < 1 ? 20 : rainMm < 5 ? 10 : 0;
  if (avgTankPct != null) score += Math.max(0, Math.min(20, (55 - avgTankPct) * 0.6));
  score = Math.round(Math.max(0, Math.min(100, score)));
  const risk: WeatherData["droughtRisk"] =
    score >= 70 ? "Severe" : score >= 50 ? "High" : score >= 30 ? "Moderate" : "Low";
  return { score, risk };
}

export type WeatherResult = ({ available: true } & WeatherData) | { available: false; reason: string };

/** Live weather from OpenWeather. No simulated fallback: returns available:false instead. */
export async function getWeather(avgTankPct?: number | null): Promise<WeatherResult> {
  if (g.__jrWeather && Date.now() - g.__jrWeather.at < CACHE_MS) return { available: true, ...withTank(g.__jrWeather.data, avgTankPct) };
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) return { available: false, reason: "OPENWEATHER_API_KEY is not configured" };
  try {
    const { lat, lng } = BUTIBORI_CENTER;
    const [cur, fc] = await Promise.all([
      fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=metric&appid=${key}`, { cache: "no-store" }).then((r) => {
        if (r.status === 401) throw new Error("OpenWeather rejected the API key (401). New keys can take up to 2 hours to activate; otherwise check the key");
        if (!r.ok) throw new Error(`OpenWeather error ${r.status}`);
        return r.json();
      }),
      fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lng}&units=metric&appid=${key}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ]);
    const rain = cur.rain?.["1h"] ?? cur.rain?.["3h"] ?? 0;
    const byDay = new Map<string, { max: number; min: number; rain: number; cond: string }>();
    for (const item of fc?.list ?? []) {
      const day = (item.dt_txt as string).slice(0, 10);
      const e = byDay.get(day) ?? { max: -99, min: 99, rain: 0, cond: item.weather?.[0]?.main ?? "" };
      e.max = Math.max(e.max, item.main.temp_max);
      e.min = Math.min(e.min, item.main.temp_min);
      e.rain += item.rain?.["3h"] ?? 0;
      byDay.set(day, e);
    }
    const { score, risk } = droughtFrom(cur.main.temp, cur.main.humidity, rain);
    const data: WeatherData = {
      source: "openweather",
      location: cur.name ? `${cur.name} (nearest station)` : "Butibori",
      temperatureC: Math.round(cur.main.temp * 10) / 10,
      feelsLikeC: Math.round(cur.main.feels_like * 10) / 10,
      humidityPct: cur.main.humidity,
      rainfallMm: rain,
      windKmh: Math.round((cur.wind?.speed ?? 0) * 3.6),
      condition: cur.weather?.[0]?.description ?? "—",
      icon: cur.weather?.[0]?.icon,
      droughtRisk: risk,
      droughtScore: score,
      forecast: [...byDay.entries()].slice(0, 5).map(([day, e]) => ({
        day: new Date(day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }),
        tempMaxC: Math.round(e.max), tempMinC: Math.round(e.min), rainMm: Math.round(e.rain * 10) / 10, condition: e.cond,
      })),
      fetchedAt: new Date().toISOString(),
    };
    g.__jrWeather = { at: Date.now(), data };
    store().set(COLLECTIONS.weatherData, { ...data, id: `w-${Math.floor(Date.now() / 3600000)}` }).catch(() => {});
    return { available: true, ...withTank(data, avgTankPct) };
  } catch (e) {
    return { available: false, reason: e instanceof Error ? e.message : "Weather API failed" };
  }
}

function withTank(d: WeatherData, avgTankPct?: number | null): WeatherData {
  if (avgTankPct == null) return d;
  const { score, risk } = droughtFrom(d.temperatureC, d.humidityPct, d.rainfallMm, avgTankPct);
  return { ...d, droughtScore: score, droughtRisk: risk };
}
