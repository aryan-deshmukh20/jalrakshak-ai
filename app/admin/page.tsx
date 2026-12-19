"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Gauge, Layers, MessageSquareWarning, Waves, TrendingUp, Rocket } from "lucide-react";
import { useApi, fmt, timeAgo } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import type { Complaint } from "@/types";
import { ErrorNote, Loading, NoReadings, PageHeader, Panel, RiskBadge, StatCard } from "@/components/dashboard/common";
import { ComplaintDonut, ConsumptionTrend, DistributionComparison, TankLevelLines, ZoneDemandBars } from "@/components/charts/charts";
import { TankGauge } from "@/components/monitoring/tank-card";

const STATUSES = ["Submitted", "Under Review", "Approved", "Assigned", "In Progress", "Resolved", "Rejected"] as const;

export default function AdminOverview() {
  const { data: s, error } = useApi<Snapshot>("/api/monitoring", 30000);
  const { data: complaints } = useApi<Complaint[]>("/api/complaints", 30000);

  if (error) return <ErrorNote message={error} />;
  if (!s) return <Loading label="Loading dashboard…" />;

  const active = complaints?.filter((c) => !["Resolved", "Rejected"].includes(c.status)).length ?? 0;
  const donut = STATUSES.map((st) => ({ name: st, value: complaints?.filter((c) => c.status === st).length ?? 0 })).filter((d) => d.value > 0);
  const hasFlow = s.flows.some((f) => f.inflowKLh != null);
  const hasTankHistory = s.history.some((p) => s.tanks.some((t) => p[t.id] != null));
  const code = (zoneId: string) => s.zones.find((z) => z.id === zoneId)?.code ?? "";

  return (
    <>
      <PageHeader
        title="Water Management Overview"
        subtitle={`Butibori Nagar Parishad · ${s.zones.length} distribution zone${s.zones.length === 1 ? "" : "s"} · ${s.lastReadingAt ? `last reading ${timeAgo(s.lastReadingAt)}` : "no readings yet"}`}
      />

      {(s.zones.length === 0 || !s.hasReadings) && <GettingStarted hasZones={s.zones.length > 0} hasTanks={s.tanks.length > 0} />}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total water zones" value={s.totals.zones} icon={Layers} />
        <StatCard label="Supplied today" value={hasFlow ? fmt(s.totals.suppliedTodayKL) : "—"} unit={hasFlow ? "KL" : undefined} icon={Waves} tone="cyan" hint={s.totals.currentInflowKLh != null ? `${fmt(s.totals.currentInflowKLh)} KL/h now` : "from flow readings"} />
        <StatCard label="Average tank level" value={s.totals.avgTankPct ?? "—"} unit={s.totals.avgTankPct != null ? "%" : undefined} icon={Gauge} tone={s.totals.avgTankPct != null && s.totals.avgTankPct < s.settings.tankWarningPct ? "amber" : "green"} hint={`${s.tanks.filter((t) => t.levelPct != null).length}/${s.tanks.length} tanks reporting`} />
        <StatCard label="Total daily demand" value={fmt(s.totals.dailyDemandKL)} unit="KL/day" icon={TrendingUp} tone="violet" hint="configured per zone" />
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
        <Panel title="Water consumption trend" subtitle="Last 24 hours, hourly averages of flow readings (KL/h)" className="lg:col-span-2">
          {hasFlow ? <ConsumptionTrend data={s.history} /> : <NoReadings what="flow readings" />}
        </Panel>
        <Panel title="Complaint status" subtitle="All complaints">
          {donut.length ? <ComplaintDonut data={donut} /> : <div className="grid min-h-40 place-items-center text-sm text-muted-foreground">No complaints yet</div>}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Zone-wise water demand" subtitle="Demand due so far today vs supplied (from flow readings, KL)">
          {s.zones.length ? <ZoneDemandBars data={s.flows.map((f) => ({ name: code(f.zoneId), demand: f.demandTodayKL, supplied: f.suppliedTodayKL }))} /> : <NoReadings what="zones" />}
        </Panel>
        <Panel title="Tank-level monitoring" subtitle="Last 24 hours (% full) · dashed lines = warning / critical">
          {hasTankHistory ? <TankLevelLines data={s.history} tanks={s.tanks} warn={s.settings.tankWarningPct} crit={s.settings.tankCriticalPct} /> : <NoReadings what="tank level readings" />}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Distribution comparison" subtitle="Latest inflow vs consumption per zone (KL/h)">
          {hasFlow ? <DistributionComparison data={s.flows.map((f) => ({ name: code(f.zoneId), inflow: f.inflowKLh, consumed: f.consumedKLh }))} /> : <NoReadings what="flow readings" />}
        </Panel>
        <Panel title="Overhead tanks" subtitle="Latest levels" className="lg:col-span-2" action={<Link href="/admin/monitoring" className="text-xs font-medium text-blue-700 hover:underline">All monitoring →</Link>}>
          {s.tanks.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {s.tanks.slice(0, 6).map((t) => <TankGauge key={t.id} tank={t} compact />)}
            </div>
          ) : <div className="grid min-h-40 place-items-center text-sm text-muted-foreground"><Link href="/admin/zones" className="text-blue-700 hover:underline">Add overhead tanks in Zone Management</Link></div>}
        </Panel>
      </div>
    </>
  );
}

function GettingStarted({ hasZones, hasTanks }: { hasZones: boolean; hasTanks: boolean }) {
  const steps = [
    { done: hasZones, text: "Create your water distribution zones", href: "/admin/zones" },
    { done: hasTanks, text: "Add overhead tanks to each zone", href: "/admin/zones" },
    { done: false, text: "Record tank levels and zone flow readings (manually or via the sensor API)", href: "/admin/monitoring#record" },
    { done: false, text: "Promote registered staff to field officers", href: "/admin/users" },
  ];
  return (
    <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-blue-900"><Rocket className="size-4" /> Set up JalRakshak with your municipal data</div>
      <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {steps.map((st, i) => (
          <li key={i}>
            <Link href={st.href} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-blue-100 hover:ring-blue-300">
              <span className={st.done ? "grid size-5 place-items-center rounded-full bg-emerald-500 text-[11px] text-white" : "grid size-5 place-items-center rounded-full bg-blue-100 text-[11px] font-semibold text-blue-700"}>{st.done ? "✓" : i + 1}</span>
              <span className={st.done ? "text-muted-foreground line-through" : ""}>{st.text}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
