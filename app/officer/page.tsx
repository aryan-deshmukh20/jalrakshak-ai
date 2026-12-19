"use client";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Hammer, Loader2, Navigation, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { compressImage, timeAgo, useApi } from "@/lib/utils/api";
import { useT } from "@/components/i18n";
import { ComplaintStatusBadge, Empty, ErrorNote, Loading, PriorityBadge, inputCls } from "@/components/dashboard/common";
import { LocationLink, Photo, PhotoPicker, Timeline } from "@/components/complaints/shared";
import { CATEGORY_LABELS } from "@/lib/services/constants";
import { cn } from "@/lib/utils";
import type { Complaint } from "@/types";

const PRIORITY_ORDER = { Urgent: 0, High: 1, Medium: 2, Low: 3 } as const;

export default function OfficerTasks() {
  const { t } = useT();
  const { data, error, reload, setData } = useApi<Complaint[]>("/api/complaints", 15000);
  const [tab, setTab] = useState<"active" | "done">("active");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  const active = data.filter((c) => ["Assigned", "In Progress"].includes(c.status)).sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  const done = data.filter((c) => c.status === "Resolved");
  const list = tab === "active" ? active : done;

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">{t("tasks")}</h1>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border bg-white p-3"><div className="tabular text-xl font-semibold">{data.filter((c) => c.status === "Assigned").length}</div><div className="text-[11px] text-muted-foreground">New</div></div>
        <div className="rounded-xl border bg-white p-3"><div className="tabular text-xl font-semibold text-amber-600">{data.filter((c) => c.status === "In Progress").length}</div><div className="text-[11px] text-muted-foreground">In progress</div></div>
        <div className="rounded-xl border bg-white p-3"><div className="tabular text-xl font-semibold text-emerald-600">{done.length}</div><div className="text-[11px] text-muted-foreground">Resolved</div></div>
      </div>
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {(["active", "done"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-md py-1.5 text-sm", tab === k ? "bg-white font-medium shadow-xs" : "text-slate-600")}>{k === "active" ? `Active (${active.length})` : `Resolved (${done.length})`}</button>
        ))}
      </div>
      {list.length === 0 && <Empty>{tab === "active" ? "No active tasks. New assignments will appear here." : "No resolved tasks yet."}</Empty>}
      {list.map((c) => (
        <TaskCard key={c.id} c={c} onUpdated={(u) => { setData((d) => d?.map((x) => (x.id === u.id ? u : x)) ?? null); reload(); }} />
      ))}
    </div>
  );
}

function TaskCard({ c, onUpdated }: { c: Complaint; onUpdated: (c: Complaint) => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const act = async (action: string) => {
    setBusy(action);
    try {
      const fd = new FormData();
      fd.set("action", action);
      if (note) fd.set("note", note);
      if (photo && (action === "resolve" || action === "photo")) fd.set("photo", await compressImage(photo));
      const res = await fetch(`/api/complaints/${c.id}`, { method: "PATCH", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed");
      toast.success(action === "accept" ? "Task accepted" : action === "start" ? "Work started" : action === "photo" ? "Photo uploaded" : "Marked resolved");
      if (action === "photo" || action === "resolve") setPhoto(null);
      onUpdated(data);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const spin = (a: string) => busy === a && <Loader2 className="animate-spin" />;

  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular text-sm font-semibold">{c.id}</span>
        <PriorityBadge priority={c.priority} />
        <ComplaintStatusBadge status={c.status} />
        {c.status === "Assigned" && c.acceptedByOfficer && <span className="text-[11px] font-medium text-emerald-700">Accepted</span>}
        <span className="ml-auto text-[11px] text-muted-foreground">{timeAgo(c.createdAt)}</span>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{CATEGORY_LABELS[c.category]} · {c.zoneName}</div>
      <p className="mt-3 text-sm">{c.description}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Photo src={c.photoUrl} label="Citizen photo" />
        {c.resolutionPhotoUrl && <Photo src={c.resolutionPhotoUrl} label="Resolution photo" />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <LocationLink c={c} />
        {c.lat != null && c.lng != null && (
          <a className="inline-flex items-center gap-1 text-xs font-medium text-blue-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`}><Navigation className="size-3.5" /> Directions</a>
        )}
      </div>

      {c.status === "Assigned" && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" disabled={!!busy || c.acceptedByOfficer} onClick={() => act("accept")}>{spin("accept") || <ClipboardCheck />} {t("acceptTask")}</Button>
          <Button className="h-11" disabled={!!busy} onClick={() => act("start")}>{spin("start") || <Hammer />} {t("startWork")}</Button>
        </div>
      )}

      {c.status === "In Progress" && (
        <div className="mt-4 space-y-3 rounded-lg border bg-slate-50/60 p-3">
          <PhotoPicker file={photo} onChange={setPhoto} cameraLabel={t("takePhoto")} galleryLabel={t("gallery")} />
          <textarea className={cn(inputCls, "h-16 py-2")} placeholder="Resolution note (what was done)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="outline" className="h-11" disabled={!!busy || !photo} onClick={() => act("photo")}>{spin("photo") || <Upload />} {t("uploadPhoto")}</Button>
            <Button className="h-11 bg-emerald-600 hover:bg-emerald-700" disabled={!!busy || (!photo && !c.resolutionPhotoUrl && !c.isSample)} onClick={() => act("resolve")}>{spin("resolve") || <CheckCircle2 />} {t("markResolved")}</Button>
          </div>
          {!photo && !c.resolutionPhotoUrl && !c.isSample && <p className="text-[11px] text-muted-foreground">A resolution photo is required before marking the task resolved.</p>}
        </div>
      )}

      <button className="mt-3 text-xs text-blue-700" onClick={() => setShowHistory(!showHistory)}>{showHistory ? "Hide" : "Show"} history</button>
      {showHistory && <div className="mt-2"><Timeline c={c} /></div>}
    </div>
  );
}
