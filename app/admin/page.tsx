"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Droplet, Gauge, Layers, MessageSquareWarning, Waves, TrendingUp } from "lucide-react";
import { useApi, fmt, timeAgo } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import type { Complaint } from "@/types";
import { DemoBanner, ErrorNote, Loading, PageHeader, Panel, RiskBadge, StatCard } from "@/components/dashboard/common";
import { ComplaintDonut, ConsumptionTrend, DistributionComparison, TankLevelLines, ZoneDemandBars } from "@/components/charts/charts";
import { TankGauge } from "@/components/monitoring/tank-card";

const STATUSES = ["Submitted", "Under Review", "Approved", "Assigned", "In Progress", "Resolved", "Rejected"] as const;

export default function AdminOverview() {
  const { data: s, error } = useApi<Snapshot>("/api/monitoring", 5000);
  const { data: complaints } = useApi<Complaint[]>("/api/complaints", 15000);

  if (error) return <ErrorNote message={error} />;
  if (!s) return <Loading label="Loading live dashboard…" />;

  const active = complaints?.filter((c) => !["Resolved", "Rejected"].includes(c.status)).length ?? 0;
  const donut = STATUSES.map((st) => ({ name: st, value: complaints?.filter((c) => c.status === st).length ?? 0 })).filter((d) => d.value > 0);

  return (
    <>
      <PageHeader
        title="Water Management Overview"
        subtitle={`Butibori Nagar Parishad · ${s.zones.length} distribution zones · refreshed every ${s.tickMs / 1000}s`}
        actions={<DemoBanner />}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total water zones" value={s.totals.zones} icon={Layers} />
        <StatCard label="Supplied today" value={fmt(s.totals.suppliedTodayKL)} unit="KL" icon={Waves} tone="cyan" hint={`${fmt(s.totals.currentInflowKLh)} KL/h now`} />
        <StatCard label="Average tank level" value={s.totals.avgTankPct} unit="%" icon={Gauge} tone={s.totals.avgTankPct < s.settings.tankWarningPct ? "amber" : "green"} />
        <StatCard label="Total daily demand" value={fmt(s.totals.dailyDemandKL)} unit="KL/day" icon={TrendingUp} tone="violet" hint={`${fmt(s.totals.demandTodayKL)} KL due so far`} />
        <StatCard label="Active complaints" value={active} icon={MessageSquareWarning} tone="amber" hint={<Link href="/admin/complaints" className="text-blue-700 hover:underline">Manage →</Link>} />
        <StatCard label="Suspected leak alerts" value={s.alerts.length} icon={AlertTriangle} tone={s.alerts.length ? "red" : "green"} hint="abnormal-flow rule" />
      </div>

      {s.alerts.length > 0 && (
        <div className="mt-4 space-y-2">
          {s.alerts.map((a) => (
            <div key={a.id} className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3 text-sm sm:flex-row sm:items-center">
              <AlertTriangle className="size-4 shrink-0 text-red-600" />
              <div className="flex-1">
                <span className="font-medium text-red-900">Suspected abnormal flow – {a.zoneName}</span>
                <span className="text-red-800"> · inflow {a.deviationPct}% above metered consumption (+{a.abnormalFlowKLh} KL/h) · since {timeAgo(a.detectedAt)}</span>
              </div>
              <RiskBadge risk={a.severity} />
              <Link href="/admin/monitoring" className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline">Inspect <ArrowRight className="size-3" /></Link>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Water consumption trend" subtitle="Last 24 hours, all zones (KL/h)" className="lg:col-span-2">
          <ConsumptionTrend data={s.history} />
        </Panel>
        <Panel title="Complaint status" subtitle="All complaints">
          {donut.length ? <ComplaintDonut data={donut} /> : <Loading />}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Zone-wise water demand" subtitle="Estimated demand vs supplied since midnight (KL)">
          <ZoneDemandBars data={s.flows.map((f) => ({ name: s.zones.find((z) => z.id === f.zoneId)?.code ?? "", demand: f.demandTodayKL, supplied: f.suppliedTodayKL }))} />
        </Panel>
        <Panel title="Tank-level monitoring" subtitle="Last 24 hours (% full) · dashed lines = warning / critical">
          <TankLevelLines data={s.history} tanks={s.tanks} warn={s.settings.tankWarningPct} crit={s.settings.tankCriticalPct} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Distribution comparison" subtitle="Current inflow vs consumption (KL/h)">
          <DistributionComparison data={s.flows.map((f) => ({ name: s.zones.find((z) => z.id === f.zoneId)?.code ?? "", inflow: f.inflowKLh, consumed: f.consumedKLh }))} />
        </Panel>
        <Panel title="Overhead tanks" subtitle="Live levels" className="lg:col-span-2" action={<Link href="/admin/monitoring" className="text-xs font-medium text-blue-700 hover:underline">All monitoring →</Link>}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {s.tanks.slice(0, 6).map((t) => <TankGauge key={t.id} tank={t} compact />)}
          </div>
        </Panel>
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground"><Droplet className="size-3.5" /> All readings are generated by the simulation service for demonstration and are not real municipal measurements.</p>
    </>
  );
}
