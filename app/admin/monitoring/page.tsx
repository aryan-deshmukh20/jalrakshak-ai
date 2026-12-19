"use client";
import { useState } from "react";
import { AlertTriangle, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, useApi, fmt, istTime, timeAgo } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import { Empty, ErrorNote, Loading, NoReadings, PageHeader, Panel, RiskBadge, TankStatusBadge, inputCls } from "@/components/dashboard/common";
import { TankGauge } from "@/components/monitoring/tank-card";
import { ConsumptionTrend } from "@/components/charts/charts";
import { cn } from "@/lib/utils";
import type { SensorReading } from "@/types";

export default function MonitoringPage() {
  const { data: s, error, reload } = useApi<Snapshot>("/api/monitoring", 30000);
  const { data: recent, reload: reloadRecent } = useApi<SensorReading[]>("/api/sensor-readings?limit=15");
  if (error) return <ErrorNote message={error} />;
  if (!s) return <Loading />;
  const n = (v: number | null, d = 1) => (v == null ? "—" : fmt(v, d));
  const hasFlow = s.flows.some((f) => f.inflowKLh != null);

  return (
    <>
      <PageHeader title="Water Monitoring" subtitle={s.lastReadingAt ? `Last reading ${timeAgo(s.lastReadingAt)} · refreshes every 30 s` : "No readings recorded yet"} />

      <Panel title="Suspected abnormal-flow alerts" subtitle={`Rule: flag a zone when its latest inflow exceeds metered consumption by more than ${s.settings.leakDeviationThresholdPct}% (configurable in Settings). Alerts are suspected, not confirmed leaks. Readings older than ${s.settings.staleAfterMin} min are ignored.`}>
        {s.alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{hasFlow ? "No zone currently exceeds the threshold." : "Needs zone flow readings (inflow and consumption)."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-medium">Zone / section</th><th className="py-2 pr-3 font-medium">Abnormal flow</th><th className="py-2 pr-3 font-medium">Deviation</th>
                  <th className="py-2 pr-3 font-medium">Severity</th><th className="py-2 pr-3 font-medium">Detected</th><th className="py-2 font-medium">Recommended inspection</th>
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
      {s.tanks.length === 0 ? <Empty>No tanks yet. Add tanks in Zone Management.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{s.tanks.map((t) => <TankGauge key={t.id} tank={t} />)}</div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Panel title="Zone flow & pressure" subtitle="Latest flow-meter reading per zone" className="lg:col-span-3">
          {s.zones.length === 0 ? <p className="text-sm text-muted-foreground">No zones yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Zone</th><th className="py-2 pr-3 text-right font-medium">Inflow KL/h</th><th className="py-2 pr-3 text-right font-medium">Avg demand</th>
                    <th className="py-2 pr-3 text-right font-medium">Consumed</th><th className="py-2 pr-3 text-right font-medium">Deviation</th><th className="py-2 pr-3 text-right font-medium">Pressure</th><th className="py-2 text-right font-medium">Reading</th>
                  </tr>
                </thead>
                <tbody>
                  {s.flows.map((f) => (
                    <tr key={f.zoneId} className="border-b last:border-0">
                      <td className="py-2.5 pr-3 font-medium">{f.zoneName}</td>
                      <td className="tabular py-2.5 pr-3 text-right">{n(f.inflowKLh)}</td>
                      <td className="tabular py-2.5 pr-3 text-right text-muted-foreground">{n(f.expectedKLh)}</td>
                      <td className="tabular py-2.5 pr-3 text-right">{n(f.consumedKLh)}</td>
                      <td className={cn("tabular py-2.5 pr-3 text-right font-medium", f.deviationPct == null ? "text-muted-foreground" : f.deviationPct > s.settings.leakDeviationThresholdPct ? "text-red-600" : "text-emerald-600")}>{f.deviationPct == null ? "—" : `${f.deviationPct}%`}</td>
                      <td className={cn("tabular py-2.5 pr-3 text-right", f.pressureBar != null && f.pressureBar < 1.2 && "text-amber-600")}>{f.pressureBar == null ? "—" : `${f.pressureBar} bar`}</td>
                      <td className={cn("py-2.5 text-right text-xs", f.stale ? "text-amber-700" : "text-muted-foreground")}>{f.lastUpdated ? timeAgo(f.lastUpdated) : "none"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Tank register" subtitle="Status thresholds from Settings" className="lg:col-span-2">
          {s.tanks.length === 0 ? <p className="text-sm text-muted-foreground">No tanks yet.</p> : (
            <ul className="divide-y text-sm">
              {s.tanks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0"><div className="truncate font-medium">{t.name}</div><div className="text-xs text-muted-foreground">{t.currentKL == null ? "—" : fmt(t.currentKL)} / {fmt(t.capacityKL)} KL</div></div>
                  <div className="flex items-center gap-2"><span className="tabular text-sm font-medium">{t.levelPct == null ? "—" : `${t.levelPct}%`}</span><TankStatusBadge status={t.status} /></div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Green: normal (&gt; {s.settings.tankWarningPct}%) · Yellow: warning · Red: critical (≤ {s.settings.tankCriticalPct}%) · Grey: no reading</p>
        </Panel>
      </div>

      <Panel title="Pipeline flow – last 24 h" subtitle="Hourly averages of zone inflow and metered consumption (KL/h)" className="mt-4">
        {hasFlow ? <ConsumptionTrend data={s.history} height={280} /> : <NoReadings what="flow readings" />}
      </Panel>

      <div id="record" className="mt-4 grid scroll-mt-20 gap-4 lg:grid-cols-2">
        <RecordReading snap={s} onSaved={() => { reload(); reloadRecent(); }} />
        <Panel title="Recent readings">
          {!recent?.length ? <p className="text-sm text-muted-foreground">No readings yet.</p> : (
            <ul className="divide-y text-xs">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 truncate">
                    {r.kind === "tank"
                      ? <><b>{s.tanks.find((t) => t.id === r.tankId)?.name ?? r.tankId}</b> · {r.levelPct}% ({fmt(r.volumeKL)} KL)</>
                      : <><b>{s.zones.find((z) => z.id === r.zoneId)?.name ?? r.zoneId}</b> · in {r.inflowKLh} / used {r.consumedKLh} KL/h{r.pressureBar != null && ` · ${r.pressureBar} bar`}</>}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{r.source} · {timeAgo(r.recordedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function RecordReading({ snap, onSaved }: { snap: Snapshot; onSaved: () => void }) {
  const [kind, setKind] = useState<"tank" | "zoneFlow">("tank");
  const [f, setF] = useState({ tankId: "", levelPct: "", zoneId: "", inflowKLh: "", consumedKLh: "", pressureBar: "", recordedAt: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const at = f.recordedAt ? new Date(f.recordedAt).toISOString() : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = kind === "tank"
        ? { tankId: f.tankId, levelPct: Number(f.levelPct), recordedAt: at }
        : { zoneId: f.zoneId, inflowKLh: Number(f.inflowKLh), consumedKLh: Number(f.consumedKLh), pressureBar: f.pressureBar ? Number(f.pressureBar) : undefined, recordedAt: at };
      await api("/api/sensor-readings", { method: "POST", json: body });
      toast.success("Reading recorded");
      setF({ ...f, levelPct: "", inflowKLh: "", consumedKLh: "", pressureBar: "" });
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Record a reading" subtitle="Manual entry from a field visit or meter log. Devices can post to /api/sensor-readings with an x-sensor-key header.">
      <div className="mb-3 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
        {(["tank", "zoneFlow"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={cn("flex-1 rounded-md py-1.5", kind === k ? "bg-white font-medium shadow-xs" : "text-slate-600")}>{k === "tank" ? "Tank level" : "Zone flow meter"}</button>
        ))}
      </div>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3 text-sm">
        {kind === "tank" ? (
          <>
            <label className="col-span-2 text-xs font-medium">Tank
              <select required className={cn(inputCls, "mt-1")} value={f.tankId} onChange={set("tankId")}>
                <option value="">Select…</option>
                {snap.tanks.map((t) => <option key={t.id} value={t.id}>{t.name} ({fmt(t.capacityKL)} KL)</option>)}
              </select>
            </label>
            <label className="text-xs font-medium">Level (% full)<input required type="number" min={0} max={100} step="0.1" className={cn(inputCls, "mt-1")} value={f.levelPct} onChange={set("levelPct")} /></label>
          </>
        ) : (
          <>
            <label className="col-span-2 text-xs font-medium">Zone
              <select required className={cn(inputCls, "mt-1")} value={f.zoneId} onChange={set("zoneId")}>
                <option value="">Select…</option>
                {snap.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium">Inflow (KL/h)<input required type="number" min={0} step="0.1" className={cn(inputCls, "mt-1")} value={f.inflowKLh} onChange={set("inflowKLh")} /></label>
            <label className="text-xs font-medium">Consumed (KL/h)<input required type="number" min={0} step="0.1" className={cn(inputCls, "mt-1")} value={f.consumedKLh} onChange={set("consumedKLh")} /></label>
            <label className="text-xs font-medium">Pressure (bar, optional)<input type="number" min={0} step="0.1" className={cn(inputCls, "mt-1")} value={f.pressureBar} onChange={set("pressureBar")} /></label>
          </>
        )}
        <label className="text-xs font-medium">Reading time (blank = now)<input type="datetime-local" className={cn(inputCls, "mt-1")} value={f.recordedAt} onChange={set("recordedAt")} /></label>
        <div className="col-span-2">
          <Button type="submit" disabled={busy || (kind === "tank" ? !snap.tanks.length : !snap.zones.length)}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} Save reading</Button>
        </div>
      </form>
    </Panel>
  );
}
