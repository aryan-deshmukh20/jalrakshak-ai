"use client";
import { cn } from "@/lib/utils";
import { fmt } from "@/lib/utils/api";
import { STATUS_HEX, TankStatusBadge } from "@/components/dashboard/common";
import type { LiveTank } from "@/types";

export function TankGauge({ tank, compact = false }: { tank: LiveTank; compact?: boolean }) {
  const color = STATUS_HEX[tank.status];
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{tank.name}</div>
          <div className="truncate text-xs text-muted-foreground">{tank.zoneName}</div>
        </div>
        <TankStatusBadge status={tank.status} />
      </div>
      <div className="mt-4 flex items-end gap-4">
        <div className="relative h-24 w-14 shrink-0 overflow-hidden rounded-lg border-2 border-slate-200 bg-slate-50">
          <div
            className="absolute inset-x-0 bottom-0 transition-[height] duration-1000 ease-out"
            style={{ height: `${tank.levelPct}%`, background: `linear-gradient(180deg, ${color}cc, ${color})` }}
          />
          <div className="absolute inset-0 grid place-items-center text-xs font-semibold text-slate-800 mix-blend-multiply">{Math.round(tank.levelPct)}%</div>
        </div>
        <dl className={cn("grid flex-1 gap-x-3 gap-y-1 text-xs", compact ? "grid-cols-1" : "grid-cols-2")}>
          <dt className="text-muted-foreground">Current</dt><dd className="tabular text-right font-medium">{fmt(tank.currentKL)} KL</dd>
          <dt className="text-muted-foreground">Capacity</dt><dd className="tabular text-right font-medium">{fmt(tank.capacityKL)} KL</dd>
          {!compact && (<>
            <dt className="text-muted-foreground">Inflow</dt><dd className="tabular text-right font-medium">{fmt(tank.inflowKLh)} KL/h</dd>
            <dt className="text-muted-foreground">Outflow</dt><dd className="tabular text-right font-medium">{fmt(tank.outflowKLh)} KL/h</dd>
          </>)}
        </dl>
      </div>
      <div className="mt-3 text-[11px] text-muted-foreground">
        Updated {new Date(tank.lastUpdated).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST · simulated
      </div>
    </div>
  );
}
