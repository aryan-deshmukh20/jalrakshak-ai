"use client";
import { useRef } from "react";
import { Camera, CheckCircle2, Circle, ImageIcon, ImagePlus, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { istTime } from "@/lib/utils/api";
import type { Complaint, ComplaintStatus } from "@/types";

export const FLOW: ComplaintStatus[] = ["Submitted", "Under Review", "Approved", "Assigned", "In Progress", "Resolved"];

/** Progress stepper for citizens (shows Rejected as a terminal state). */
export function StatusStepper({ status }: { status: ComplaintStatus }) {
  if (status === "Rejected") {
    return <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">This complaint was rejected after verification.</div>;
  }
  const idx = FLOW.indexOf(status);
  return (
    <ol className="flex items-center gap-1">
      {FLOW.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col items-center gap-1">
          <div className="flex w-full items-center">
            <div className={cn("h-0.5 flex-1", i === 0 ? "bg-transparent" : i <= idx ? "bg-blue-500" : "bg-slate-200")} />
            {i <= idx ? <CheckCircle2 className="size-4 shrink-0 text-blue-600" /> : <Circle className="size-4 shrink-0 text-slate-300" />}
            <div className={cn("h-0.5 flex-1", i === FLOW.length - 1 ? "bg-transparent" : i < idx ? "bg-blue-500" : "bg-slate-200")} />
          </div>
          <span className={cn("text-center text-[9px] leading-tight sm:text-[10px]", i <= idx ? "font-medium text-slate-800" : "text-slate-400")}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function Timeline({ c }: { c: Complaint }) {
  return (
    <ol className="relative space-y-3 border-l pl-4">
      {[...c.history].reverse().map((h, i) => (
        <li key={i} className="text-xs">
          <span className="absolute -left-[5px] mt-1 size-2.5 rounded-full border-2 border-white bg-blue-500" />
          <div className="font-medium">{h.status}</div>
          <div className="text-muted-foreground">{istTime(h.at)} · {h.by}</div>
          {h.note && <div className="mt-0.5 text-slate-700">{h.note}</div>}
        </li>
      ))}
    </ol>
  );
}

export function Photo({ src, label }: { src: string | null; label: string }) {
  if (!src) {
    return (
      <div className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed bg-slate-50 text-xs text-muted-foreground">
        <div className="flex flex-col items-center gap-1"><ImageIcon className="size-5" />No {label.toLowerCase()}</div>
      </div>
    );
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} className="aspect-[4/3] w-full rounded-lg border object-cover" />
      <span className="mt-1 block text-[11px] text-muted-foreground">{label}</span>
    </a>
  );
}

export function LocationLink({ c }: { c: Pick<Complaint, "lat" | "lng"> }) {
  if (c.lat == null || c.lng == null) return <span className="text-xs text-muted-foreground">No GPS location attached</span>;
  return (
    <a className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lng}#map=18/${c.lat}/${c.lng}`}>
      <MapPin className="size-3.5" /> {c.lat.toFixed(5)}, {c.lng.toFixed(5)} – open map
    </a>
  );
}

/** Camera capture + gallery picker. Uses capture="environment" to open the rear camera on phones. */
export function PhotoPicker({ file, onChange, cameraLabel, galleryLabel }: { file: File | null; onChange: (f: File | null) => void; cameraLabel: string; galleryLabel: string }) {
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const preview = file ? URL.createObjectURL(file) : null;
  return (
    <div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      <input ref={gal} type="file" accept="image/*" className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {preview ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected" className="aspect-[4/3] w-full rounded-xl border object-cover" />
          <Button type="button" size="sm" variant="secondary" className="absolute right-2 top-2" onClick={() => onChange(null)}>Remove</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button type="button" className="h-14 text-base font-semibold" onClick={() => cam.current?.click()}><Camera className="size-5" /> {cameraLabel}</Button>
          <Button type="button" variant="outline" className="h-14" onClick={() => gal.current?.click()}><ImagePlus className="size-5" /> {galleryLabel}</Button>
        </div>
      )}
    </div>
  );
}
