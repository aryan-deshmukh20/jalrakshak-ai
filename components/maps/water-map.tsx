"use client";
import { Circle, CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip } from "react-leaflet";
import type { Complaint, LeakAlert, LiveTank, Zone } from "@/types";
import { BUTIBORI_CENTER, CATEGORY_LABELS, SOURCE_PLANT } from "@/lib/services/constants";
import { STATUS_HEX } from "@/components/dashboard/common";

export type MapLayers = { zones: boolean; tanks: boolean; pipelines: boolean; leaks: boolean; complaints: boolean };

export default function WaterMap({
  zones, tanks, alerts, complaints, layers, height = 560,
}: {
  zones: Zone[]; tanks: LiveTank[]; alerts: LeakAlert[]; complaints: Complaint[]; layers: MapLayers; height?: number;
}) {
  return (
    <MapContainer center={[BUTIBORI_CENTER.lat, BUTIBORI_CENTER.lng]} zoom={13} scrollWheelZoom style={{ height, width: "100%", borderRadius: 12 }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {layers.zones && zones.map((z) => (
        <Circle key={z.id} center={[z.lat, z.lng]} radius={z.radiusM} pathOptions={{ color: z.color, fillColor: z.color, fillOpacity: 0.12, weight: 1.5 }}>
          <Tooltip direction="center" permanent className="!border-0 !bg-white/90 !text-[11px] !font-semibold !shadow-sm">{z.code}</Tooltip>
          <Popup>
            <div className="text-xs">
              <div className="text-sm font-semibold">{z.name}</div>
              <div>Population: {z.population.toLocaleString("en-IN")}</div>
              <div>Daily demand: {z.dailyDemandKL.toLocaleString("en-IN")} KL</div>
              <div>Supply: {z.supplyTimings}</div>
            </div>
          </Popup>
        </Circle>
      ))}

      {layers.pipelines && (
        <>
          <CircleMarker center={[SOURCE_PLANT.lat, SOURCE_PLANT.lng]} radius={9} pathOptions={{ color: "#1e3a8a", fillColor: "#1d4ed8", fillOpacity: 1 }}>
            <Popup><div className="text-xs font-semibold">{SOURCE_PLANT.name}</div></Popup>
          </CircleMarker>
          {tanks.map((t) => (
            <Polyline key={`p-${t.id}`} positions={[[SOURCE_PLANT.lat, SOURCE_PLANT.lng], [(SOURCE_PLANT.lat + t.lat) / 2 + 0.002, (SOURCE_PLANT.lng + t.lng) / 2], [t.lat, t.lng]]} pathOptions={{ color: "#2563eb", weight: 3, opacity: 0.6, dashArray: "6 6" }}>
              <Tooltip>Rising main → {t.name} (illustrative route)</Tooltip>
            </Polyline>
          ))}
          {zones.map((z) => {
            const t = tanks.find((tk) => tk.zoneId === z.id);
            if (!t) return null;
            return <Polyline key={`d-${z.id}`} positions={[[t.lat, t.lng], [z.lat, z.lng]]} pathOptions={{ color: "#06b6d4", weight: 2, opacity: 0.7 }} />;
          })}
        </>
      )}

      {layers.tanks && tanks.map((t) => (
        <CircleMarker key={t.id} center={[t.lat, t.lng]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: STATUS_HEX[t.status], fillOpacity: 1 }}>
          <Popup>
            <div className="text-xs">
              <div className="text-sm font-semibold">{t.name}</div>
              <div>{t.zoneName}</div>
              <div>Level: <b>{t.levelPct}%</b> ({t.currentKL} / {t.capacityKL} KL)</div>
              <div className="capitalize">Status: {t.status}</div>
              <div className="mt-1 text-[10px] text-slate-500">Simulated sensor</div>
            </div>
          </Popup>
        </CircleMarker>
      ))}

      {layers.leaks && alerts.map((a) => (
        <CircleMarker key={a.id} center={[a.lat, a.lng]} radius={12} pathOptions={{ color: "#dc2626", weight: 3, fillColor: "#fecaca", fillOpacity: 0.8, dashArray: "3 3" }}>
          <Popup>
            <div className="text-xs">
              <div className="text-sm font-semibold text-red-700">Suspected abnormal flow</div>
              <div>{a.zoneName}</div>
              <div>+{a.abnormalFlowKLh} KL/h ({a.deviationPct}% above consumption)</div>
              <div>Severity: {a.severity}</div>
            </div>
          </Popup>
        </CircleMarker>
      ))}

      {layers.complaints && complaints.filter((c) => c.lat && c.lng).map((c) => (
        <CircleMarker key={c.id} center={[c.lat!, c.lng!]} radius={6} pathOptions={{ color: "#fff", weight: 1.5, fillColor: c.status === "Resolved" ? "#10b981" : c.status === "Rejected" ? "#94a3b8" : "#8b5cf6", fillOpacity: 1 }}>
          <Popup>
            <div className="text-xs">
              <div className="text-sm font-semibold">{c.id}</div>
              <div>{CATEGORY_LABELS[c.category]} · {c.status}</div>
              <div className="mt-1 max-w-[200px]">{c.description}</div>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
