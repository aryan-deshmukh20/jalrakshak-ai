"use client";
import { CloudRain, Droplets, Thermometer, Wind } from "lucide-react";
import { Panel, RiskBadge, StatCard } from "@/components/dashboard/common";
import type { WeatherData } from "@/types";

export function WeatherSummary({ w }: { w: WeatherData & { fallbackReason?: string } }) {
  return (
    <>
      <div className={w.source === "simulated" ? "mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" : "mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"}>
        {w.source === "simulated"
          ? <>Simulated weather (demo fallback){w.fallbackReason ? ` – ${w.fallbackReason}` : ""}. Configure OPENWEATHER_API_KEY for live data.</>
          : <>Live data from OpenWeather · {w.location} · fetched {new Date(w.fetchedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST</>}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Temperature" value={w.temperatureC} unit="°C" icon={Thermometer} tone="amber" hint={`Feels like ${w.feelsLikeC}°C`} />
        <StatCard label="Humidity" value={w.humidityPct} unit="%" icon={Droplets} tone="cyan" />
        <StatCard label="Rainfall" value={w.rainfallMm} unit="mm" icon={CloudRain} tone="blue" hint={w.condition} />
        <StatCard label="Wind" value={w.windKmh} unit="km/h" icon={Wind} tone="violet" />
      </div>
    </>
  );
}

export function DroughtGauge({ w }: { w: WeatherData }) {
  const color = w.droughtScore >= 70 ? "#ef4444" : w.droughtScore >= 50 ? "#f97316" : w.droughtScore >= 30 ? "#f59e0b" : "#10b981";
  return (
    <Panel title="Drought risk indicator" subtitle="Heuristic from temperature, humidity, rainfall and average tank level – not a forecast">
      <div className="flex items-center gap-4">
        <div className="relative size-24 shrink-0 rounded-full" style={{ background: `conic-gradient(${color} ${w.droughtScore * 3.6}deg, #e2e8f0 0)` }}>
          <div className="absolute inset-2.5 grid place-items-center rounded-full bg-white">
            <span className="tabular text-xl font-semibold">{w.droughtScore}</span>
          </div>
        </div>
        <div>
          <RiskBadge risk={w.droughtRisk} />
          <p className="mt-2 text-sm text-slate-700">
            {w.droughtRisk === "Low" && "Conditions are comfortable for supply. Continue routine conservation messaging."}
            {w.droughtRisk === "Moderate" && "Some water stress. Encourage citizens to avoid wastage during peak hours."}
            {w.droughtRisk === "High" && "High water stress. Issue conservation advisories and review supply schedules."}
            {w.droughtRisk === "Severe" && "Severe stress. Consider rationing plans and tanker contingency for peripheral zones."}
          </p>
        </div>
      </div>
    </Panel>
  );
}
