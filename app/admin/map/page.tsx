"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Info } from "lucide-react";
import { useApi } from "@/lib/utils/api";
import type { Snapshot } from "@/lib/services/repo";
import type { Complaint } from "@/types";
import { ErrorNote, Loading, PageHeader } from "@/components/dashboard/common";
import type { MapLayers } from "@/components/maps/water-map";

const WaterMap = dynamic(() => import("@/components/maps/water-map"), { ssr: false, loading: () => <Loading label="Loading map…" /> });

const LAYERS: { key: keyof MapLayers; label: string; swatch: string }[] = [
  { key: "zones", label: "Distribution zones", swatch: "bg-sky-400/40 border border-sky-500" },
  { key: "tanks", label: "Overhead tanks", swatch: "bg-emerald-500" },
  { key: "pipelines", label: "Tank → zone links", swatch: "bg-blue-600" },
  { key: "leaks", label: "Suspected leakage", swatch: "bg-red-300 border-2 border-red-600 border-dashed" },
  { key: "complaints", label: "Citizen complaints", swatch: "bg-violet-500" },
];

export default function MapPage() {
  const { data: s, error } = useApi<Snapshot>("/api/monitoring", 30000);
  const { data: complaints } = useApi<Complaint[]>("/api/complaints", 30000);
  const [layers, setLayers] = useState<MapLayers>({ zones: true, tanks: true, pipelines: true, leaks: true, complaints: true });

  if (error) return <ErrorNote message={error} />;
  return (
    <>
      <PageHeader title="GIS Map" subtitle="Butibori area – water infrastructure overview" />
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        Zones are drawn as circles from the centre and radius entered in Zone Management; tank-to-zone lines are schematic, not surveyed pipeline routes.
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {LAYERS.map((l) => (
          <label key={l.key} className="flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-1.5 text-xs shadow-xs">
            <input type="checkbox" checked={layers[l.key]} onChange={(e) => setLayers({ ...layers, [l.key]: e.target.checked })} />
            <span className={`size-3 rounded-full ${l.swatch}`} /> {l.label}
          </label>
        ))}
      </div>
      <div className="rounded-xl border bg-white p-1.5 shadow-xs">
        {s ? <WaterMap zones={s.zones} tanks={s.tanks} alerts={s.alerts} complaints={complaints ?? []} layers={layers} /> : <Loading />}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Tank colours: green normal · amber warning · red critical · grey no reading. Complaint colours: violet open · green resolved · grey rejected.</p>
    </>
  );
}
