"use client";
import { useState } from "react";
import Link from "next/link";
import { BrainCircuit, CheckCircle2, Cpu, Droplets, Gauge, Loader2, ShieldAlert, Sparkles, SunMedium, TrendingUp, Waves, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, istTime, useApi } from "@/lib/utils/api";
import { ErrorNote, Loading, PageHeader, Panel, RiskBadge, inputCls } from "@/components/dashboard/common";
import { cn } from "@/lib/utils";
import type { AIReport, AnalysisType, Zone } from "@/types";

const TYPES: { key: AnalysisType; label: string; icon: React.ElementType; desc: string }[] = [
  { key: "demand", label: "Water demand", icon: TrendingUp, desc: "Demand vs per-capita benchmark" },
  { key: "shortage", label: "Shortage", icon: Droplets, desc: "Will supply cover demand?" },
  { key: "depletion", label: "Tank depletion risk", icon: Gauge, desc: "Hours of storage left" },
  { key: "leakage", label: "Suspected leakage", icon: ShieldAlert, desc: "Explain abnormal-flow alerts" },
  { key: "distribution", label: "Distribution", icon: Waves, desc: "Fair allocation across zones" },
  { key: "drought", label: "El Niño & drought", icon: SunMedium, desc: "Weather & storage stress" },
];

export default function AIPage() {
  const { data, error, reload } = useApi<{ provider: string; model: string; configured: boolean; reports: AIReport[] }>("/api/ai/analyze");
  const { data: zd } = useApi<{ zones: Zone[] }>("/api/zones");
  const [type, setType] = useState<AnalysisType>("shortage");
  const [zoneId, setZoneId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<AIReport | null>(null);

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  const run = async () => {
    setBusy(true);
    try {
      const r = await api<AIReport>("/api/ai/analyze", { method: "POST", json: { type, zoneId: zoneId || null } });
      setCurrent(r);
      reload();
      if (r.source === "rule-based-fallback") toast.info("Rule-based fallback used", { description: r.fallbackReason });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const decide = async (r: AIReport, decision: "approve" | "dismiss") => {
    try {
      await api(`/api/ai/reports/${r.id}`, { method: "PATCH", json: { decision } });
      toast.success(decision === "approve" ? "Approved – draft schedule created. Publish it from Supply Scheduling." : "Recommendation dismissed");
      const upd = { ...r, approvalStatus: decision === "approve" ? "approved" : "dismissed" } as AIReport;
      if (current?.id === r.id) setCurrent(upd);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const shown = current ?? data.reports[0] ?? null;

  return (
    <>
      <PageHeader
        title="AI Water Intelligence"
        subtitle="Advisory analysis from live (simulated) monitoring, zone and weather data"
        actions={
          <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", data.configured ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600")}>
            <Cpu className="size-3.5" />
            {data.configured ? `${data.provider} · ${data.model}` : `No ${data.provider} key – rule-based fallback`}
          </span>
        }
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Run an analysis" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => setType(t.key)}
                className={cn("rounded-lg border p-3 text-left transition-colors", type === t.key ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20" : "hover:bg-slate-50")}
              >
                <t.icon className={cn("size-4", type === t.key ? "text-blue-600" : "text-slate-400")} />
                <div className="mt-1.5 text-xs font-semibold">{t.label}</div>
                <div className="text-[11px] text-muted-foreground">{t.desc}</div>
              </button>
            ))}
          </div>
          <label className="mt-4 block text-xs font-medium">Scope
            <select className={cn(inputCls, "mt-1")} value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">All zones (city-wide)</option>
              {zd?.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </label>
          <Button className="mt-4 h-10 w-full" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {busy ? "Analysing…" : "Analyse"}
          </Button>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            AI recommendations never change water allocation automatically. A proposed schedule becomes a <b>draft</b> only after you approve it, and citizens see it only after you publish it.
          </p>
        </Panel>

        <div className="lg:col-span-3">
          {shown ? <ReportCard report={shown} onDecide={decide} /> : (
            <Panel><div className="py-12 text-center text-sm text-muted-foreground"><BrainCircuit className="mx-auto mb-2 size-8 text-slate-300" />Choose an analysis and press Analyse.</div></Panel>
          )}
        </div>
      </div>

      {type === "drought" && <ElNinoNote />}

      <Panel title="Recent analyses" className="mt-4">
        {data.reports.length === 0 ? <p className="text-sm text-muted-foreground">No analyses yet.</p> : (
          <ul className="divide-y text-sm">
            {data.reports.map((r) => (
              <li key={r.id}>
                <button className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50" onClick={() => setCurrent(r)}>
                  <RiskBadge risk={r.result.riskLevel} />
                  <span className="flex-1 truncate"><span className="font-medium capitalize">{r.type}</span> · {r.result.zone}</span>
                  <span className="hidden text-xs text-muted-foreground sm:inline">{r.source === "ai" ? `AI (${r.provider})` : "Rule-based"}</span>
                  <span className="text-xs text-muted-foreground">{istTime(r.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function ReportCard({ report: r, onDecide }: { report: AIReport; onDecide: (r: AIReport, d: "approve" | "dismiss") => void }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-2">
        <RiskBadge risk={r.result.riskLevel} />
        <span className="text-sm font-semibold capitalize">{r.type} analysis · {r.result.zone}</span>
        <span className="ml-auto text-xs text-muted-foreground">{istTime(r.createdAt)}</span>
      </div>
      <div className={cn("mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium", r.source === "ai" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-700")}>
        {r.source === "ai" ? <><Sparkles className="size-3" /> Generated by {r.provider} ({r.model})</> : <><Cpu className="size-3" /> Rule-based fallback (no AI used){r.fallbackReason ? ` – ${r.fallbackReason}` : ""}</>}
      </div>
      <p className="mt-4 text-base font-medium">{r.result.situation}</p>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">{r.result.analysis}</p>
      {r.result.potentialShortageKL > 0 && (
        <p className="mt-3 text-sm"><span className="text-muted-foreground">Potential shortage so far today:</span> <b className="tabular">{r.result.potentialShortageKL.toLocaleString("en-IN")} KL</b></p>
      )}
      <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recommended actions</h3>
      <ol className="mt-2 space-y-1.5 text-sm">
        {r.result.recommendations.map((x, i) => (
          <li key={i} className="flex gap-2"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700">{i + 1}</span>{x}</li>
        ))}
      </ol>
      {r.result.proposedSchedule && (
        <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50/60 p-3">
          <div className="text-xs font-semibold text-blue-900">Proposed schedule change (requires admin approval)</div>
          <div className="mt-1 text-sm">{r.result.proposedSchedule.startTime}–{r.result.proposedSchedule.endTime} · {r.result.proposedSchedule.quantityKL.toLocaleString("en-IN")} KL</div>
          <div className="text-xs text-slate-600">{r.result.proposedSchedule.reason}</div>
          {r.approvalStatus === "pending" ? (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => onDecide(r, "approve")}><CheckCircle2 /> Approve as draft</Button>
              <Button size="sm" variant="outline" onClick={() => onDecide(r, "dismiss")}><XCircle /> Dismiss</Button>
            </div>
          ) : (
            <div className="mt-2 text-xs font-medium capitalize text-slate-600">
              {r.approvalStatus}{r.approvalStatus === "approved" && <> · <Link href="/admin/schedules" className="text-blue-700 hover:underline">review draft →</Link></>}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

function ElNinoNote() {
  return (
    <Panel title="About El Niño and drought" className="mt-4">
      <p className="text-sm leading-relaxed text-slate-700">
        El Niño is a periodic warming of the central and eastern tropical Pacific Ocean. In many El Niño years the Indian summer monsoon has been weaker than normal, which can reduce reservoir inflows in Maharashtra. However, not every El Niño year causes drought.
        JalRakshak AI does <b>not</b> predict El Niño from local weather. Refer to official IMD and NOAA/BoM ENSO bulletins, and use this dashboard to plan storage and conservation measures accordingly.
      </p>
    </Panel>
  );
}
