"use client";
import { useState } from "react";
import { Loader2, Megaphone, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, fmt, useApi } from "@/lib/utils/api";
import { Empty, ErrorNote, Loading, PageHeader, Panel, inputCls } from "@/components/dashboard/common";
import { cn } from "@/lib/utils";
import type { SupplySchedule, Zone } from "@/types";

const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default function SchedulesPage() {
  const { data, error, reload } = useApi<SupplySchedule[]>("/api/schedules");
  const { data: zd } = useApi<{ zones: Zone[] }>("/api/zones");
  const [form, setForm] = useState({ zoneId: "", date: today(), startTime: "06:00", endTime: "08:00", quantityKL: 800, announcement: "", status: "published" as "draft" | "published" });
  const [busy, setBusy] = useState(false);
  const [zoneFilter, setZoneFilter] = useState("");
  const [ann, setAnn] = useState({ title: "", body: "", audience: "all" });

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/schedules", { method: "POST", json: form });
      toast.success(form.status === "published" ? "Schedule published – citizens notified" : "Draft saved");
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const patch = async (s: SupplySchedule, body: Partial<SupplySchedule>) => {
    try { await api(`/api/schedules/${s.id}`, { method: "PATCH", json: body }); toast.success("Schedule updated"); reload(); }
    catch (err) { toast.error((err as Error).message); }
  };
  const del = async (s: SupplySchedule) => {
    if (!confirm("Delete this schedule?")) return;
    try { await api(`/api/schedules/${s.id}`, { method: "DELETE" }); toast.success("Deleted"); reload(); }
    catch (err) { toast.error((err as Error).message); }
  };
  const announce = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api("/api/notifications", { method: "POST", json: ann }); toast.success("Announcement sent"); setAnn({ title: "", body: "", audience: "all" }); }
    catch (err) { toast.error((err as Error).message); }
  };

  const list = data.filter((s) => !zoneFilter || s.zoneId === zoneFilter);
  const drafts = list.filter((s) => s.status === "draft");
  const published = list.filter((s) => s.status === "published");
  const zone = zd?.zones.find((z) => z.id === form.zoneId);

  return (
    <>
      <PageHeader title="Water Supply Scheduling" subtitle="Create, review and publish supply schedules. Citizens see only published schedules for their zone." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Panel title="New schedule">
            <form className="grid grid-cols-2 gap-3 text-sm" onSubmit={create}>
              <label className="col-span-2 text-xs font-medium">Zone
                <select required className={cn(inputCls, "mt-1")} value={form.zoneId} onChange={(e) => {
                  const z = zd?.zones.find((x) => x.id === e.target.value);
                  setForm({ ...form, zoneId: e.target.value, quantityKL: z ? Math.round(z.dailyDemandKL * 0.55) : form.quantityKL });
                }}>
                  <option value="">Select…</option>
                  {zd?.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </label>
              <label className="col-span-2 text-xs font-medium">Supply date<input type="date" required className={cn(inputCls, "mt-1")} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
              <label className="text-xs font-medium">Start<input type="time" required className={cn(inputCls, "mt-1")} value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></label>
              <label className="text-xs font-medium">End<input type="time" required className={cn(inputCls, "mt-1")} value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></label>
              <label className="col-span-2 text-xs font-medium">Estimated quantity (KL)<input type="number" min={0} required className={cn(inputCls, "mt-1")} value={form.quantityKL} onChange={(e) => setForm({ ...form, quantityKL: +e.target.value })} /></label>
              {zone && <p className="col-span-2 -mt-1 text-[11px] text-muted-foreground">{zone.name} daily demand: {fmt(zone.dailyDemandKL)} KL · usual timings {zone.supplyTimings}</p>}
              <label className="col-span-2 text-xs font-medium">Announcement<textarea className={cn(inputCls, "mt-1 h-16 py-2")} value={form.announcement} onChange={(e) => setForm({ ...form, announcement: e.target.value })} placeholder="e.g. Supply delayed by 30 minutes due to maintenance." /></label>
              <div className="col-span-2 flex gap-2">
                <Button type="submit" className="flex-1" disabled={busy} onClick={() => setForm((f) => ({ ...f, status: "published" }))}>{busy ? <Loader2 className="animate-spin" /> : <Send />} Publish</Button>
                <Button type="submit" variant="outline" disabled={busy} onClick={() => setForm((f) => ({ ...f, status: "draft" }))}><Plus /> Save draft</Button>
              </div>
            </form>
          </Panel>
          <Panel title="Send announcement">
            <form className="space-y-2 text-sm" onSubmit={announce}>
              <input className={inputCls} required minLength={3} placeholder="Title" value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} />
              <textarea className={cn(inputCls, "h-16 py-2")} required minLength={3} placeholder="Message" value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} />
              <select className={inputCls} value={ann.audience} onChange={(e) => setAnn({ ...ann, audience: e.target.value })}>
                <option value="all">All citizens</option>
                {zd?.zones.map((z) => <option key={z.id} value={`zone:${z.id}`}>{z.name}</option>)}
              </select>
              <Button type="submit" variant="secondary" className="w-full"><Megaphone /> Send</Button>
            </form>
          </Panel>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <select className={cn(inputCls, "w-full sm:w-64")} value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
            <option value="">All zones</option>
            {zd?.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <Panel title={`Drafts awaiting approval (${drafts.length})`} subtitle="AI-suggested schedules appear here after you approve them on the AI page">
            {drafts.length === 0 ? <p className="text-sm text-muted-foreground">No drafts.</p> : <ScheduleTable rows={drafts} onPublish={(s) => patch(s, { status: "published" })} onDelete={del} />}
          </Panel>
          <Panel title={`Published (${published.length})`}>
            {published.length === 0 ? <Empty>No published schedules.</Empty> : <ScheduleTable rows={published} onUnpublish={(s) => patch(s, { status: "draft" })} onDelete={del} />}
          </Panel>
        </div>
      </div>
    </>
  );
}

function ScheduleTable({ rows, onPublish, onUnpublish, onDelete }: { rows: SupplySchedule[]; onPublish?: (s: SupplySchedule) => void; onUnpublish?: (s: SupplySchedule) => void; onDelete: (s: SupplySchedule) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 pr-2 font-medium">Date</th><th className="py-2 pr-2 font-medium">Zone</th><th className="py-2 pr-2 font-medium">Time</th><th className="py-2 pr-2 text-right font-medium">KL</th><th className="py-2 pr-2 font-medium">Announcement</th><th /></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-b last:border-0">
              <td className="py-2 pr-2 text-xs">{s.date}</td>
              <td className="py-2 pr-2 text-xs font-medium">{s.zoneName}{s.source === "ai-suggested" && <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-violet-50 px-1 text-[10px] text-violet-700"><Sparkles className="size-2.5" />AI</span>}</td>
              <td className="tabular py-2 pr-2 text-xs">{s.startTime}–{s.endTime}</td>
              <td className="tabular py-2 pr-2 text-right text-xs">{fmt(s.quantityKL)}</td>
              <td className="max-w-[200px] truncate py-2 pr-2 text-xs text-muted-foreground">{s.announcement || "—"}</td>
              <td className="whitespace-nowrap py-2 text-right">
                {onPublish && <Button size="xs" onClick={() => onPublish(s)}>Approve & publish</Button>}
                {onUnpublish && <Button size="xs" variant="ghost" onClick={() => onUnpublish(s)}>Unpublish</Button>}
                <Button size="icon-xs" variant="ghost" aria-label="Delete" onClick={() => onDelete(s)}><Trash2 className="text-red-600" /></Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
