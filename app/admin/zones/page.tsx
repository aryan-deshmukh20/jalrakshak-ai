"use client";
import { useState } from "react";
import { Loader2, MapPin, Pencil, Plus, Trash2, Users, Droplets, Clock, Container } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { api, fmt, useApi } from "@/lib/utils/api";
import { BUTIBORI_CENTER } from "@/lib/services/demo-data";
import { Empty, ErrorNote, Loading, PageHeader, inputCls } from "@/components/dashboard/common";
import type { Tank, Zone } from "@/types";

type ZoneForm = Omit<Zone, "id" | "createdAt" | "updatedAt" | "localities"> & { localities: string };

const blank = (): ZoneForm => ({
  code: "", name: "", type: "Residential", localities: "", population: 0, dailyDemandKL: 0, tankIds: [],
  supplyTimings: "06:00-08:00", lat: BUTIBORI_CENTER.lat, lng: BUTIBORI_CENTER.lng, radiusM: 700, color: "#0ea5e9",
});

export default function ZonesPage() {
  const { data, error, reload } = useApi<{ zones: Zone[]; tanks: Tank[] }>("/api/zones");
  const [editing, setEditing] = useState<{ id: string | null; form: ZoneForm } | null>(null);
  const [tankZone, setTankZone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const payload = { ...editing.form, localities: editing.form.localities.split(",").map((s) => s.trim()).filter(Boolean) };
      await api(editing.id ? `/api/zones/${editing.id}` : "/api/zones", { method: editing.id ? "PUT" : "POST", json: payload });
      toast.success(editing.id ? "Zone updated" : "Zone created");
      setEditing(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (z: Zone) => {
    if (!confirm(`Delete ${z.name}? Its tanks will become unassigned.`)) return;
    try {
      await api(`/api/zones/${z.id}`, { method: "DELETE" });
      toast.success("Zone deleted");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const f = editing?.form;
  const set = <K extends keyof ZoneForm>(k: K, v: ZoneForm[K]) => editing && setEditing({ ...editing, form: { ...editing.form, [k]: v } });

  return (
    <>
      <PageHeader
        title="Zone Management"
        subtitle="Create and configure water distribution zones (sample zones are editable demo data)"
        actions={<Button onClick={() => setEditing({ id: null, form: blank() })}><Plus /> New zone</Button>}
      />
      {data.zones.length === 0 && <Empty>No zones yet. Create the first zone.</Empty>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.zones.map((z) => {
          const tanks = data.tanks.filter((t) => t.zoneId === z.id);
          return (
            <div key={z.id} className="flex flex-col rounded-xl border bg-card p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ background: z.color }} />
                  <div>
                    <div className="text-sm font-semibold">{z.name}</div>
                    <div className="text-xs text-muted-foreground">{z.code} · {z.type}</div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setEditing({ id: z.id, form: { ...z, localities: z.localities.join(", ") } })}><Pencil /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Delete" onClick={() => remove(z)}><Trash2 className="text-red-600" /></Button>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div><dt className="flex items-center gap-1 text-muted-foreground"><Users className="size-3" /> Population</dt><dd className="tabular mt-0.5 text-sm font-medium">{fmt(z.population)}</dd></div>
                <div><dt className="flex items-center gap-1 text-muted-foreground"><Droplets className="size-3" /> Daily demand</dt><dd className="tabular mt-0.5 text-sm font-medium">{fmt(z.dailyDemandKL)} KL</dd></div>
                <div className="col-span-2"><dt className="flex items-center gap-1 text-muted-foreground"><Clock className="size-3" /> Supply timings</dt><dd className="mt-0.5 font-medium">{z.supplyTimings || "—"}</dd></div>
                <div className="col-span-2"><dt className="flex items-center gap-1 text-muted-foreground"><MapPin className="size-3" /> Localities</dt><dd className="mt-1 flex flex-wrap gap-1">{z.localities.map((l) => <span key={l} className="rounded-md bg-slate-100 px-1.5 py-0.5">{l}</span>)}</dd></div>
              </dl>
              <div className="mt-4 border-t pt-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 font-medium"><Container className="size-3.5" /> Overhead tanks</span>
                  <button className="text-blue-700 hover:underline" onClick={() => setTankZone(z.id)}>+ Add tank</button>
                </div>
                {tanks.length === 0 ? <p className="text-xs text-muted-foreground">No tank assigned</p> : tanks.map((t) => (
                  <div key={t.id} className="flex justify-between text-xs"><span>{t.name}</span><span className="tabular text-muted-foreground">{fmt(t.capacityKL)} KL</span></div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit zone" : "Create zone"}</DialogTitle>
            <DialogDescription>Coordinates are approximate and used only for the illustrative map.</DialogDescription>
          </DialogHeader>
          {f && (
            <form className="grid grid-cols-2 gap-3 text-sm" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <Field label="Code"><input className={inputCls} required value={f.code} onChange={(e) => set("code", e.target.value)} placeholder="Z6" /></Field>
              <Field label="Type"><input className={inputCls} required value={f.type} onChange={(e) => set("type", e.target.value)} /></Field>
              <Field label="Zone name" full><input className={inputCls} required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Zone 6 – New Layout" /></Field>
              <Field label="Localities (comma separated)" full><input className={inputCls} value={f.localities} onChange={(e) => set("localities", e.target.value)} /></Field>
              <Field label="Population"><input className={inputCls} type="number" min={0} required value={f.population} onChange={(e) => set("population", +e.target.value)} /></Field>
              <Field label="Daily demand (KL)"><input className={inputCls} type="number" min={0} required value={f.dailyDemandKL} onChange={(e) => set("dailyDemandKL", +e.target.value)} /></Field>
              <p className="col-span-2 -mt-1 text-xs text-muted-foreground">Tip: at 135 lpcd, {fmt(f.population)} people need ≈ {fmt(Math.round(f.population * 0.135))} KL/day.</p>
              <Field label="Supply timings" full><input className={inputCls} value={f.supplyTimings} onChange={(e) => set("supplyTimings", e.target.value)} placeholder="06:00-08:00, 18:00-19:00" /></Field>
              <Field label="Assigned tanks" full>
                <div className="flex flex-wrap gap-2">
                  {data.tanks.map((t) => (
                    <label key={t.id} className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs">
                      <input type="checkbox" checked={f.tankIds.includes(t.id)} onChange={(e) => set("tankIds", e.target.checked ? [...f.tankIds, t.id] : f.tankIds.filter((x) => x !== t.id))} />
                      {t.name}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Latitude"><input className={inputCls} type="number" step="0.0001" value={f.lat} onChange={(e) => set("lat", +e.target.value)} /></Field>
              <Field label="Longitude"><input className={inputCls} type="number" step="0.0001" value={f.lng} onChange={(e) => set("lng", +e.target.value)} /></Field>
              <Field label="Map radius (m)"><input className={inputCls} type="number" min={50} value={f.radiusM} onChange={(e) => set("radiusM", +e.target.value)} /></Field>
              <Field label="Colour"><input className="h-9 w-full rounded-lg border" type="color" value={f.color} onChange={(e) => set("color", e.target.value)} /></Field>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save zone</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AddTankDialog zone={data.zones.find((z) => z.id === tankZone) ?? null} onClose={() => setTankZone(null)} onSaved={reload} />
    </>
  );
}

function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return <label className={full ? "col-span-2 block" : "block"}><span className="mb-1 block text-xs font-medium">{label}</span>{children}</label>;
}

function AddTankDialog({ zone, onClose, onSaved }: { zone: Zone | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [cap, setCap] = useState(500);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={!!zone} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add overhead tank</DialogTitle>
          <DialogDescription>{zone?.name} · a simulated sensor will start reporting immediately.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!zone) return;
            setBusy(true);
            try {
              await api("/api/tanks", { method: "POST", json: { name, zoneId: zone.id, capacityKL: cap, baseLevelPct: 60, lat: zone.lat + 0.001, lng: zone.lng - 0.001 } });
              toast.success("Tank added");
              setName("");
              onSaved();
              onClose();
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Tank name"><input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="ESR-6 New Layout" /></Field>
          <Field label="Capacity (KL)"><input className={inputCls} type="number" min={10} required value={cap} onChange={(e) => setCap(+e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Add tank</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
