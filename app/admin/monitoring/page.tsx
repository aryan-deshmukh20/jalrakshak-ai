"use client";
import { AlertTriangle, Search } from "lucide-react";
import { useApi, fmt, istTime, timeAgo } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import { DemoBanner, ErrorNote, Loading, PageHeader, Panel, RiskBadge, TankStatusBadge } from "@/components/dashboard/common";
import { TankGauge } from "@/components/monitoring/tank-card";
import { ConsumptionTrend } from "@/components/charts/charts";
import { cn } from "@/lib/utils";

export default function MonitoringPage() {
  const { data: s, error } = useApi<Snapshot>("/api/monitoring", 5000);
  if (error) return <ErrorNote message={error} />;
  if (!s) return <Loading />;

  return (
    <>
      <PageHeader
        title="Smart Water Monitoring"
        subtitle={`Last update ${new Date(s.generatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST · auto-refresh ${s.tickMs / 1000}s`}
        actions={<DemoBanner />}
      />

      <Panel title="Suspected abnormal-flow alerts" subtitle={`Rule: flag a section when inflow exceeds metered consumption by more than ${s.settings.leakDeviationThresholdPct}% (configurable in Settings). Alerts are suspected, not confirmed leaks.`}>
        {s.alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No section currently exceeds the threshold.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-medium">Zone / section</th>
                  <th className="py-2 pr-3 font-medium">Abnormal flow</th>
                  <th className="py-2 pr-3 font-medium">Deviation</th>
                  <th className="py-2 pr-3 font-medium">Severity</th>
                  <th className="py-2 pr-3 font-medium">Detected</th>
                  <th className="py-2 font-medium">Recommended inspection</th>
                </tr>
              </thead>
              <tbody>
                {s.alerts.map((a) => (
                  <tr key={a.id} className="border-b align-top last:border-0">
                    <td className="py-3 pr-3"><div className="font-medium">{a.zoneName}</div><div className="text-xs text-muted-foreground">{a.section}</div></td>
                    <td className="tabular py-3 pr-3">+{a.abnormalFlowKLh} KL/h<div className="text-xs text-muted-foreground">vs {a.expectedKLh} metered</div></td>
                    <td className="tabular py-3 pr-3 font-medium text-red-700">{a.deviationPct}%</td>
                    <td className="py-3 pr-3"><RiskBadge risk={a.severity} /></td>
                    <td className="py-3 pr-3 text-xs">{istTime(a.detectedAt)}<div className="text-muted-foreground">{timeAgo(a.detectedAt)}</div></td>
                    <td className="max-w-sm py-3 text-xs text-slate-700"><AlertTriangle className="mr-1 inline size-3.5 text-amber-600" />{a.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <h2 className="mb-3 mt-6 text-sm font-semibold">Overhead tanks</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {s.tanks.map((t) => <TankGauge key={t.id} tank={t} />)}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Panel title="Zone flow & pressure" subtitle="Water entering each distribution section vs consumption" className="lg:col-span-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-medium">Zone</th>
                  <th className="py-2 pr-3 text-right font-medium">Inflow KL/h</th>
                  <th className="py-2 pr-3 text-right font-medium">Expected</th>
                  <th className="py-2 pr-3 text-right font-medium">Consumed</th>
                  <th className="py-2 pr-3 text-right font-medium">Deviation</th>
                  <th className="py-2 text-right font-medium">Pressure</th>
                </tr>
              </thead>
              <tbody>
                {s.flows.map((f) => (
                  <tr key={f.zoneId} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{f.zoneName}</td>
                    <td className="tabular py-2.5 pr-3 text-right">{fmt(f.inflowKLh, 1)}</td>
                    <td className="tabular py-2.5 pr-3 text-right text-muted-foreground">{fmt(f.expectedKLh, 1)}</td>
                    <td className="tabular py-2.5 pr-3 text-right">{fmt(f.consumedKLh, 1)}</td>
                    <td className={cn("tabular py-2.5 pr-3 text-right font-medium", f.deviationPct > s.settings.leakDeviationThresholdPct ? "text-red-600" : "text-emerald-600")}>{f.deviationPct}%</td>
                    <td className={cn("tabular py-2.5 text-right", f.pressureBar < 1.2 && "text-amber-600")}>{f.pressureBar} bar</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Tank register" subtitle="Status thresholds from Settings" className="lg:col-span-2">
          <ul className="divide-y text-sm">
            {s.tanks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0"><div className="truncate font-medium">{t.name}</div><div className="text-xs text-muted-foreground">{fmt(t.currentKL)} / {fmt(t.capacityKL)} KL</div></div>
                <div className="flex items-center gap-2"><span className="tabular text-sm font-medium">{t.levelPct}%</span><TankStatusBadge status={t.status} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Green: normal (&gt; {s.settings.tankWarningPct}%) · Yellow: warning · Red: critical (≤ {s.settings.tankCriticalPct}%)</p>
        </Panel>
      </div>

      <Panel title="Pipeline flow – last 24 h" subtitle="Total inflow, metered consumption and expected demand (KL/h)" className="mt-4">
        <ConsumptionTrend data={s.history} height={280} />
      </Panel>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground"><Search className="size-3.5" /> Simulated readings are also stored to the <code>sensorReadings</code> collection every 10 minutes.</p>
    </>
  );
}
