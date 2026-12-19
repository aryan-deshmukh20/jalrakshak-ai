import "server-only";
import { COLLECTIONS, store } from "@/lib/db/store";
import type { WeatherData } from "@/types";
import { BUTIBORI_CENTER } from "./demo-data";

const CACHE_MS = 10 * 60 * 1000;
const g = globalThis as unknown as { __jrWeather?: { at: number; data: WeatherData } };

export function droughtFrom(tempC: number, humidity: number, rainMm: number, avgTankPct = 50) {
  // Simple, transparent heuristic indicator (not a forecast model).
  let score = 0;
  score += Math.max(0, Math.min(35, (tempC - 28) * 3.5));
  score += Math.max(0, Math.min(25, (60 - humidity) * 0.6));
  score += rainMm < 1 ? 20 : rainMm < 5 ? 10 : 0;
  score += Math.max(0, Math.min(20, (55 - avgTankPct) * 0.6));
  score = Math.round(Math.max(0, Math.min(100, score)));
  const risk: WeatherData["droughtRisk"] =
    score >= 70 ? "Severe" : score >= 50 ? "High" : score >= 30 ? "Moderate" : "Low";
  return { score, risk };
}

function simulated(): WeatherData {
  const d = new Date();
  const month = d.getMonth(); // 0-11
  // Approximate central-India seasonal pattern.
  const seasonal = [27, 30, 35, 39, 42, 37, 31, 30, 31, 31, 29, 27][month];
  const rainy = month >= 5 && month <= 8;
  const temp = seasonal - 4 + ((d.getHours() + 6) % 24 > 12 ? 4 : 0);
  const humidity = rainy ? 78 : month >= 2 && month <= 4 ? 24 : 45;
  const rain = rainy ? 6.5 : 0;
  const { score, risk } = droughtFrom(temp, humidity, rain);
  const days = ["Today", "Tomorrow", "Day 3", "Day 4", "Day 5"];
  return {
    source: "simulated",
    location: "Butibori (approx.)",
    temperatureC: temp,
    feelsLikeC: temp + 2,
    humidityPct: humidity,
    rainfallMm: rain,
    windKmh: 11,
    condition: rainy ? "Light rain" : temp > 36 ? "Hot and sunny" : "Clear sky",
    droughtRisk: risk,
    droughtScore: score,
    forecast: days.map((day, i) => ({
      day,
      tempMaxC: seasonal + (i % 2),
      tempMinC: seasonal - 10 + (i % 3),
      rainMm: rainy ? [4, 8, 2, 0, 5][i] : 0,
      condition: rainy ? "Rain showers" : "Sunny",
    })),
    fetchedAt: new Date().toISOString(),
  };
}

export async function getWeather(avgTankPct?: number): Promise<WeatherData & { fallbackReason?: string }> {
  if (g.__jrWeather && Date.now() - g.__jrWeather.at < CACHE_MS) return withTank(g.__jrWeather.data, avgTankPct);
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) return { ...withTank(simulated(), avgTankPct), fallbackReason: "OPENWEATHER_API_KEY not configured" };
  try {
    const { lat, lng } = BUTIBORI_CENTER;
    const [cur, fc] = await Promise.all([
      fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=metric&appid=${key}`, { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`OpenWeather ${r.status}`);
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
    return withTank(data, avgTankPct);
  } catch (e) {
    return { ...withTank(simulated(), avgTankPct), fallbackReason: e instanceof Error ? e.message : "Weather API failed" };
  }
}

function withTank(d: WeatherData, avgTankPct?: number): WeatherData {
  if (avgTankPct === undefined) return d;
  const { score, risk } = droughtFrom(d.temperatureC, d.humidityPct, d.rainfallMm, avgTankPct);
  return { ...d, droughtScore: score, droughtRisk: risk };
}
