"use client";
import { useMemo, useState } from "react";
import { CheckCircle2, Eye, Loader2, Search, UserCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, timeAgo, useApi } from "@/lib/utils/api";
import { CATEGORY_LABELS } from "@/lib/services/demo-data";
import { ComplaintStatusBadge, Empty, ErrorNote, Loading, PageHeader, PriorityBadge, inputCls } from "@/components/dashboard/common";
import { LocationLink, Photo, Timeline } from "@/components/complaints/shared";
import { cn } from "@/lib/utils";
import type { Complaint, ComplaintStatus, Officer, Priority } from "@/types";

const TABS: (ComplaintStatus | "All" | "Open")[] = ["Open", "Submitted", "Under Review", "Approved", "Assigned", "In Progress", "Resolved", "Rejected", "All"];

export default function AdminComplaints() {
  const { data, error, reload, setData } = useApi<Complaint[]>("/api/complaints", 10000);
  const { data: officers } = useApi<(Officer & { openTasks: number })[]>("/api/officers");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Open");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    let l = data ?? [];
    if (tab === "Open") l = l.filter((c) => !["Resolved", "Rejected"].includes(c.status));
    else if (tab !== "All") l = l.filter((c) => c.status === tab);
    if (q) l = l.filter((c) => `${c.id} ${c.description} ${c.zoneName} ${c.citizenName}`.toLowerCase().includes(q.toLowerCase()));
    return l;
  }, [data, tab, q]);

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  const open = data.find((c) => c.id === openId) ?? null;

  return (
    <>
      <PageHeader title="Citizen Complaints" subtitle="Verify, approve or reject, and assign complaints to field officers" />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => {
            const n = t === "All" ? data.length : t === "Open" ? data.filter((c) => !["Resolved", "Rejected"].includes(c.status)).length : data.filter((c) => c.status === t).length;
            return (
              <button key={t} onClick={() => setTab(t)} className={cn("rounded-lg px-2.5 py-1.5 text-xs font-medium", tab === t ? "bg-blue-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")}>
                {t} <span className="opacity-70">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="relative lg:ml-auto lg:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <input className={cn(inputCls, "pl-8")} placeholder="Search ID, text, zone…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {list.length === 0 ? <Empty>No complaints in this view.</Empty> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Complaint</th>
                <th className="px-3 py-2.5 font-medium">Zone</th>
                <th className="px-3 py-2.5 font-medium">Priority</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Officer</th>
                <th className="px-3 py-2.5 font-medium">Received</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-t hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {c.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.photoUrl} alt="" className="size-10 rounded-md object-cover" />
                      ) : <div className="size-10 rounded-md bg-slate-100" />}
                      <div className="min-w-0">
                        <div className="font-medium">{c.id} <span className="font-normal text-muted-foreground">· {CATEGORY_LABELS[c.category]}</span></div>
                        <div className="max-w-xs truncate text-xs text-muted-foreground">{c.description}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs">{c.zoneName}</td>
                  <td className="px-3 py-3"><PriorityBadge priority={c.priority} /></td>
                  <td className="px-3 py-3"><ComplaintStatusBadge status={c.status} /></td>
                  <td className="px-3 py-3 text-xs">{c.assignedOfficerName ?? "—"}</td>
                  <td className="px-3 py-3 text-xs text-muted-foreground">{timeAgo(c.createdAt)}</td>
                  <td className="px-4 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setOpenId(c.id)}><Eye /> Open</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          {open && (
            <ComplaintDetail
              c={open}
              officers={officers ?? []}
              onUpdated={(u) => {
                setData((d) => d?.map((x) => (x.id === u.id ? u : x)) ?? null);
                reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ComplaintDetail({ c, officers, onUpdated }: { c: Complaint; officers: (Officer & { openTasks: number })[]; onUpdated: (c: Complaint) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const zoneOfficers = [...officers].sort((a, b) => Number(b.zoneIds.includes(c.zoneId)) - Number(a.zoneIds.includes(c.zoneId)));
  const [officerId, setOfficerId] = useState(c.assignedOfficerId ?? zoneOfficers[0]?.id ?? "");

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(action);
    try {
      const u = await api<Complaint>(`/api/complaints/${c.id}`, { method: "PATCH", json: { action, note: note || undefined, ...extra } });
      toast.success(`Complaint ${c.id}: ${u.status}`);
      setNote("");
      onUpdated(u);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const B = ({ action, children, variant, extra, icon: Icon }: { action: string; children: React.ReactNode; variant?: "outline" | "destructive"; extra?: Record<string, unknown>; icon: React.ElementType }) => (
    <Button variant={variant} onClick={() => act(action, extra)} disabled={!!busy}>{busy === action ? <Loader2 className="animate-spin" /> : <Icon />} {children}</Button>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-2">{c.id} <ComplaintStatusBadge status={c.status} /> <PriorityBadge priority={c.priority} /></DialogTitle>
        <DialogDescription>{CATEGORY_LABELS[c.category]} · {c.zoneName} · by {c.citizenName}{c.isSample ? " · sample record" : ""}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Photo src={c.photoUrl} label="Citizen photograph" />
          {(c.resolutionPhotoUrl || c.status === "Resolved") && <Photo src={c.resolutionPhotoUrl} label="Resolution photograph" />}
        </div>
        <div className="space-y-4 text-sm">
          <p className="leading-relaxed">{c.description}</p>
          <LocationLink c={c} />
          {c.adminNote && <p className="rounded-md bg-red-50 p-2 text-xs text-red-800">Admin note: {c.adminNote}</p>}
          {c.resolutionNote && <p className="rounded-md bg-emerald-50 p-2 text-xs text-emerald-800">Resolution: {c.resolutionNote}</p>}

          {["Submitted", "Under Review", "Approved", "Assigned"].includes(c.status) && (
            <div className="space-y-3 rounded-lg border bg-slate-50/60 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Admin actions</div>
              <textarea className={cn(inputCls, "h-16 py-2")} placeholder="Note (optional; required context for rejection)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                {c.status === "Submitted" && <B action="review" variant="outline" icon={Eye}>Mark under review</B>}
                {["Submitted", "Under Review"].includes(c.status) && <B action="approve" icon={CheckCircle2}>Approve</B>}
                {["Submitted", "Under Review", "Approved"].includes(c.status) && <B action="reject" variant="destructive" icon={XCircle}>Reject</B>}
              </div>
              {["Approved", "Assigned"].includes(c.status) && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select className={inputCls} value={officerId} onChange={(e) => setOfficerId(e.target.value)}>
                    {zoneOfficers.map((o) => <option key={o.id} value={o.id}>{o.name}{o.zoneIds.includes(c.zoneId) ? " ★ zone" : ""} · {o.openTasks} open</option>)}
                  </select>
                  <B action="assign" extra={{ officerId }} icon={UserCheck}>{c.status === "Assigned" ? "Reassign" : "Assign"}</B>
                </div>
              )}
              <label className="flex items-center gap-2 text-xs">Priority
                <select className={cn(inputCls, "h-8 w-32")} value={c.priority} onChange={(e) => act("priority", { priority: e.target.value as Priority })}>
                  {["Low", "Medium", "High", "Urgent"].map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
            </div>
          )}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">History</div>
            <Timeline c={c} />
          </div>
        </div>
      </div>
    </>
  );
}
