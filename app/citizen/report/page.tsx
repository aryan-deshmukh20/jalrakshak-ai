"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, LocateFixed, MapPin, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { compressImage, useApi } from "@/lib/utils/api";
import { useT } from "@/components/i18n";
import { Panel, inputCls } from "@/components/dashboard/common";
import { PhotoPicker } from "@/components/complaints/shared";
import { CATEGORY_LABELS } from "@/lib/services/demo-data";
import { cn } from "@/lib/utils";
import type { Complaint, SessionUser } from "@/types";

export default function ReportPage() {
  const { t } = useT();
  const router = useRouter();
  const { data: me } = useApi<{ user: SessionUser }>("/api/me");
  const { data: zones } = useApi<{ id: string; name: string }[]>("/api/public/zones");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [geo, setGeo] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [geoState, setGeoState] = useState<"idle" | "loading" | "denied" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Complaint | null>(null);

  useEffect(() => { if (me?.user.zoneId && !zoneId) setZoneId(me.user.zoneId); }, [me, zoneId]);

  const locate = () => {
    if (!("geolocation" in navigator)) return setGeoState("error");
    setGeoState("loading");
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); setGeoState("idle"); },
      (err) => setGeoState(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) return toast.error("Choose a complaint category");
    if (!zoneId) return toast.error("Choose your zone");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("category", category);
      fd.set("description", description);
      fd.set("zoneId", zoneId);
      if (geo) { fd.set("lat", String(geo.lat)); fd.set("lng", String(geo.lng)); }
      if (photo) fd.set("photo", await compressImage(photo));
      const res = await fetch("/api/complaints", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submission failed");
      setDone(data);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Panel>
        <div className="py-6 text-center">
          <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
          <h1 className="mt-3 text-lg font-semibold">Complaint submitted</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your complaint ID is</p>
          <p className="tabular mt-1 text-2xl font-bold tracking-wider text-blue-700">{done.id}</p>
          <p className="mx-auto mt-3 max-w-xs text-sm text-slate-600">The municipal team will verify it. You can follow every step in “{t("myComplaints")}”.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button onClick={() => router.push("/citizen/complaints")}>{t("trackCta")}</Button>
            <Button variant="outline" onClick={() => { setDone(null); setPhoto(null); setDescription(""); setCategory(""); setGeo(null); }}>Report another</Button>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h1 className="text-lg font-semibold">{t("report")}</h1>

      <Panel title="1. Photo">
        <PhotoPicker file={photo} onChange={setPhoto} cameraLabel={t("takePhoto")} galleryLabel={t("gallery")} />
        <p className="mt-2 text-xs text-muted-foreground">On a phone, “{t("takePhoto")}” opens the rear camera directly.</p>
      </Panel>

      <Panel title={`2. ${t("category")}`}>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <button type="button" key={k} onClick={() => setCategory(k)} className={cn("rounded-xl border px-3 py-3 text-left text-sm", category === k ? "border-blue-500 bg-blue-50 font-medium text-blue-800 ring-2 ring-blue-500/20" : "hover:bg-slate-50")}>{v}</button>
          ))}
        </div>
      </Panel>

      <Panel title={`3. ${t("description")} & ${t("location")}`}>
        <textarea required minLength={5} maxLength={1000} className={cn(inputCls, "h-24 py-2")} placeholder="What is the problem? Since when? Any landmark?" value={description} onChange={(e) => setDescription(e.target.value)} />
        <label className="mt-3 block text-xs font-medium">{t("zone")}
          <select required className={cn(inputCls, "mt-1")} value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
            <option value="">Select zone…</option>
            {zones?.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
        </label>
        <div className="mt-3">
          {geo ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <span className="flex items-center gap-2"><MapPin className="size-4" /> {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)} <span className="text-xs opacity-75">±{geo.acc} m</span></span>
              <button type="button" className="text-xs underline" onClick={() => setGeo(null)}>Remove</button>
            </div>
          ) : (
            <Button type="button" variant="outline" className="h-11 w-full" onClick={locate} disabled={geoState === "loading"}>
              {geoState === "loading" ? <Loader2 className="animate-spin" /> : <LocateFixed />} {t("attachGps")}
            </Button>
          )}
          {geoState === "denied" && <p className="mt-2 text-xs text-amber-700">Location permission was denied. You can still submit; please mention a landmark in the description.</p>}
          {geoState === "error" && <p className="mt-2 text-xs text-amber-700">Could not get your location. You can still submit.</p>}
          <p className="mt-2 text-[11px] text-muted-foreground">Location is attached only with your permission and is shared only with the municipal team.</p>
        </div>
      </Panel>

      <Button type="submit" className="h-12 w-full text-base" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />} {t("submit")}</Button>
    </form>
  );
}
