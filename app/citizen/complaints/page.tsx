"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, timeAgo, useApi } from "@/lib/utils/api";
import { useT } from "@/components/i18n";
import { ComplaintStatusBadge, Empty, ErrorNote, Loading, inputCls } from "@/components/dashboard/common";
import { LocationLink, Photo, StatusStepper, Timeline } from "@/components/complaints/shared";
import { CATEGORY_LABELS } from "@/lib/services/constants";
import { cn } from "@/lib/utils";
import type { Complaint } from "@/types";

export default function MyComplaints() {
  const { t } = useT();
  const { data, error, reload } = useApi<Complaint[]>("/api/complaints", 10000);
  const [open, setOpen] = useState<string | null>(null);
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("myComplaints")}</h1>
        <Link href="/citizen/report" className="text-sm font-medium text-blue-700">+ {t("report")}</Link>
      </div>
      {data.length === 0 && <Empty>You have not reported any complaints yet.</Empty>}
      {data.map((c) => (
        <div key={c.id} className="rounded-xl border bg-card shadow-xs">
          <button className="flex w-full items-start gap-3 p-4 text-left" onClick={() => setOpen(open === c.id ? null : c.id)}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular text-sm font-semibold">{c.id}</span>
                <ComplaintStatusBadge status={c.status} />
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{CATEGORY_LABELS[c.category]} · {c.zoneName} · {timeAgo(c.createdAt)}</div>
            </div>
            <ChevronDown className={cn("mt-1 size-4 text-muted-foreground transition-transform", open === c.id && "rotate-180")} />
          </button>
          <div className="px-4 pb-4"><StatusStepper status={c.status} /></div>
          {open === c.id && <Detail c={c} onSaved={reload} />}
        </div>
      ))}
    </div>
  );
}

function Detail({ c, onSaved }: { c: Complaint; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState(c.description);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-4 border-t p-4">
      {editing ? (
        <div className="space-y-2">
          <textarea className={cn(inputCls, "h-24 py-2")} value={desc} onChange={(e) => setDesc(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={async () => {
              setBusy(true);
              try { await api(`/api/complaints/${c.id}`, { method: "PATCH", json: { action: "edit", description: desc } }); toast.success("Updated"); setEditing(false); onSaved(); }
              catch (e) { toast.error((e as Error).message); }
              finally { setBusy(false); }
            }}>{busy && <Loader2 className="animate-spin" />} Save</Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2">
          <p className="flex-1 text-sm">{c.description}</p>
          {c.status === "Submitted" && <Button size="icon-sm" variant="ghost" aria-label="Edit description" onClick={() => setEditing(true)}><Pencil /></Button>}
        </div>
      )}
      <LocationLink c={c} />
      {c.assignedOfficerName && <p className="text-xs">Field officer: <b>{c.assignedOfficerName}</b></p>}
      {c.adminNote && <p className="rounded-md bg-red-50 p-2 text-xs text-red-800">{c.adminNote}</p>}
      {c.resolutionNote && <p className="rounded-md bg-emerald-50 p-2 text-xs text-emerald-800">Resolution: {c.resolutionNote}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Photo src={c.photoUrl} label="Your photo" />
        {c.status === "Resolved" && <Photo src={c.resolutionPhotoUrl} label="After resolution" />}
      </div>
      <Timeline c={c} />
    </div>
  );
}
