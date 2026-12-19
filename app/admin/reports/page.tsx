"use client";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmt, useApi } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import { CATEGORY_LABELS } from "@/lib/services/constants";
import { ErrorNote, Loading, NoReadings, PageHeader, Panel } from "@/components/dashboard/common";
import { DailyTrend } from "@/components/charts/charts";
import type { Complaint } from "@/types";

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { data: s, error } = useApi<Snapshot>("/api/monitoring");
  const { data: complaints } = useApi<Complaint[]>("/api/complaints");
  if (error) return <ErrorNote message={error} />;
  if (!s || !complaints) return <Loading />;

  const resolved = complaints.filter((c) => c.status === "Resolved");
  const avgHrs = resolved.length
    ? resolved.reduce((sum, c) => sum + (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()) / 3600000, 0) / resolved.length
    : 0;
  const byCat = Object.entries(CATEGORY_LABELS).map(([k, label]) => ({ label, n: complaints.filter((c) => c.category === k).length }));

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Daily water balance and complaint performance"
        actions={<Button variant="outline" onClick={() => window.print()}><Printer /> Print</Button>}
      />
      <Panel title="7-day water balance (KL)" action={<Button size="sm" variant="outline" onClick={() => downloadCsv("water-balance.csv", [["Day", "Demand KL", "Supplied KL", "Consumed KL", "Non-revenue %"], ...s.daily.map((d) => [d.day, d.demand, d.supplied ?? "", d.consumed ?? "", d.supplied && d.consumed != null ? Math.round(((d.supplied - d.consumed) / d.supplied) * 1000) / 10 : ""])])}><Download /> CSV</Button>}>
        {s.daily.some((d) => d.supplied != null) ? <DailyTrend data={s.daily} /> : <NoReadings what="flow readings" />}
      </Panel>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Zone summary (today)" action={<Button size="sm" variant="outline" onClick={() => downloadCsv("zone-summary.csv", [["Zone", "Population", "Daily demand KL", "Supplied today KL", "Demand so far KL"], ...s.zones.map((z) => { const f = s.flows.find((x) => x.zoneId === z.id)!; return [z.name, z.population, z.dailyDemandKL, f.suppliedTodayKL, f.demandTodayKL]; })])}><Download /> CSV</Button>}>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 font-medium">Zone</th><th className="py-2 text-right font-medium">Supplied</th><th className="py-2 text-right font-medium">Demand</th><th className="py-2 text-right font-medium">Coverage</th></tr></thead>
            <tbody>
              {s.flows.map((f) => (
                <tr key={f.zoneId} className="border-b last:border-0">
                  <td className="py-2">{f.zoneName}</td>
                  <td className="tabular py-2 text-right">{fmt(f.suppliedTodayKL)}</td>
                  <td className="tabular py-2 text-right">{fmt(f.demandTodayKL)}</td>
                  <td className="tabular py-2 text-right font-medium">{f.demandTodayKL ? Math.round((f.suppliedTodayKL / f.demandTodayKL) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Complaint performance" action={<Button size="sm" variant="outline" onClick={() => downloadCsv("complaints.csv", [["ID", "Category", "Zone", "Status", "Priority", "Officer", "Created", "Updated"], ...complaints.map((c) => [c.id, CATEGORY_LABELS[c.category], c.zoneName, c.status, c.priority, c.assignedOfficerName ?? "", c.createdAt, c.updatedAt])])}><Download /> CSV</Button>}>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-slate-50 p-3"><div className="tabular text-xl font-semibold">{complaints.length}</div><div className="text-xs text-muted-foreground">Total</div></div>
            <div className="rounded-lg bg-emerald-50 p-3"><div className="tabular text-xl font-semibold">{resolved.length}</div><div className="text-xs text-muted-foreground">Resolved</div></div>
            <div className="rounded-lg bg-blue-50 p-3"><div className="tabular text-xl font-semibold">{avgHrs ? avgHrs.toFixed(1) : "—"}</div><div className="text-xs text-muted-foreground">Avg hours to resolve</div></div>
          </div>
          <ul className="mt-4 space-y-1.5 text-sm">
            {byCat.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <span className="w-44 truncate text-xs">{c.label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-500" style={{ width: `${complaints.length ? (c.n / complaints.length) * 100 : 0}%` }} /></span>
                <span className="tabular w-6 text-right text-xs">{c.n}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
