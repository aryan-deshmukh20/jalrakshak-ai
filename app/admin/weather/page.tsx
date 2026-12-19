"use client";
import { AlertTriangle, Info } from "lucide-react";
import { useApi } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import { ErrorNote, Loading, PageHeader, Panel } from "@/components/dashboard/common";
import { DroughtGauge, WeatherSummary, type WeatherResponse } from "@/components/weather-panel";

export default function WeatherPage() {
  const { data: wr, error } = useApi<WeatherResponse>("/api/weather", 600000);
  const { data: s } = useApi<Snapshot>("/api/monitoring", 30000);
  if (error) return <ErrorNote message={error} />;
  if (!wr) return <Loading />;
  if (!wr.available) {
    return (
      <>
        <PageHeader title="Weather & Drought Monitoring" subtitle="Live weather is not connected" />
        <Panel>
          <p className="text-sm">Weather data is unavailable: <b>{wr.reason}</b>.</p>
          <p className="mt-2 text-sm text-muted-foreground">Add a free OpenWeather API key as <code>OPENWEATHER_API_KEY</code> in <code>.env.local</code> and restart the server. No simulated weather is shown.</p>
        </Panel>
        <ElNino />
      </>
    );
  }
  const w = wr;

  const alerts: { level: "warn" | "info"; text: string }[] = [];
  if (w.temperatureC >= 38) alerts.push({ level: "warn", text: `Heat alert: ${w.temperatureC}°C. Expect higher evening demand; pre-fill tanks before 17:00.` });
  if (w.droughtRisk === "High" || w.droughtRisk === "Severe") alerts.push({ level: "warn", text: `Drought indicator ${w.droughtRisk}. Publish a conservation advisory to all zones.` });
  s?.tanks.filter((t) => t.status === "critical").forEach((t) => alerts.push({ level: "warn", text: `${t.name} is critically low (${t.levelPct}%).` }));
  if (w.rainfallMm > 20) alerts.push({ level: "info", text: "Heavy rain: check for turbidity at intake and dirty-water complaints." });
  if (!alerts.length) alerts.push({ level: "info", text: "No weather or storage alerts right now." });

  return (
    <>
      <PageHeader title="Weather & Drought Monitoring" subtitle={`${w.location} · ${w.condition}`} />
      <WeatherSummary w={w} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <DroughtGauge w={w} />
        <Panel title="Alerts">
          <ul className="space-y-2 text-sm">
            {alerts.map((a, i) => (
              <li key={i} className={a.level === "warn" ? "flex gap-2 rounded-lg bg-amber-50 p-2.5 text-amber-900" : "flex gap-2 rounded-lg bg-slate-50 p-2.5 text-slate-700"}>
                {a.level === "warn" ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0" />}{a.text}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="5-day outlook" className="mt-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {w.forecast.map((f) => (
            <div key={f.day} className="rounded-lg border p-3 text-center">
              <div className="text-xs font-medium">{f.day}</div>
              <div className="tabular mt-1 text-lg font-semibold">{f.tempMaxC}°<span className="text-sm font-normal text-muted-foreground"> / {f.tempMinC}°</span></div>
              <div className="text-xs text-muted-foreground">{f.condition}</div>
              <div className="text-xs text-blue-700">{f.rainMm} mm</div>
            </div>
          ))}
        </div>
      </Panel>
      <ElNino />
    </>
  );
}

function ElNino() {
  return (
    <Panel title="El Niño – what it means for Butibori" className="mt-4">
        <div className="space-y-2 text-sm leading-relaxed text-slate-700">
          <p>El Niño is a recurring warming of sea-surface temperatures in the central and eastern tropical Pacific. Historically, several El Niño years have coincided with below-normal Indian monsoon rainfall, which can reduce reservoir and groundwater recharge in Vidarbha.</p>
          <p>This dashboard <b>does not predict El Niño</b> – local temperature or rainfall readings cannot do that. Use official ENSO outlooks (IMD, NOAA) for planning, and use JalRakshak to act early: build reserve storage, tighten leak response, and run conservation campaigns when an El Niño watch is issued.</p>
        </div>
      </Panel>
  );
}
