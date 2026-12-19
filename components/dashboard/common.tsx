"use client";
import { cn } from "@/lib/utils";
import { Droplets, Loader2 } from "lucide-react";
import type { ComplaintStatus, Priority, Status } from "@/types";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm">
        <Droplets className="size-4.5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">JalRakshak AI</div>
          <div className="text-[10px] text-muted-foreground">Butibori Nagar Parishad · Prototype</div>
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label, value, unit, icon: Icon, hint, tone = "blue",
}: {
  label: string; value: string | number; unit?: string; icon: React.ElementType; hint?: React.ReactNode;
  tone?: "blue" | "cyan" | "amber" | "red" | "green" | "violet";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-600", cyan: "bg-cyan-50 text-cyan-600", amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600", green: "bg-emerald-50 text-emerald-600", violet: "bg-violet-50 text-violet-600",
  };
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={cn("grid size-8 place-items-center rounded-lg", tones[tone])}><Icon className="size-4" /></span>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="tabular text-2xl font-semibold tracking-tight">{value}</span>
        {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className }: { title?: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card p-4 shadow-xs sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export const STATUS_STYLES: Record<Status, string> = {
  normal: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  critical: "bg-red-50 text-red-700 border-red-200",
  unknown: "bg-slate-50 text-slate-500 border-slate-200",
};
export const STATUS_DOT: Record<Status, string> = { normal: "bg-emerald-500", warning: "bg-amber-500", critical: "bg-red-500", unknown: "bg-slate-400" };
export const STATUS_HEX: Record<Status, string> = { normal: "#10b981", warning: "#f59e0b", critical: "#ef4444", unknown: "#94a3b8" };

export function TankStatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize", STATUS_STYLES[status])}>
      <span className={cn("size-1.5 rounded-full", STATUS_DOT[status])} /> {status === "unknown" ? "no data" : status}
    </span>
  );
}

const C_STYLES: Record<ComplaintStatus, string> = {
  Submitted: "bg-slate-100 text-slate-700 border-slate-200",
  "Under Review": "bg-violet-50 text-violet-700 border-violet-200",
  Approved: "bg-blue-50 text-blue-700 border-blue-200",
  Assigned: "bg-cyan-50 text-cyan-700 border-cyan-200",
  "In Progress": "bg-amber-50 text-amber-700 border-amber-200",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};
export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", C_STYLES[status])}>{status}</span>;
}

const P_STYLES: Record<Priority, string> = {
  Low: "text-slate-600 bg-slate-100", Medium: "text-blue-700 bg-blue-50", High: "text-amber-700 bg-amber-50", Urgent: "text-red-700 bg-red-50",
};
export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold", P_STYLES[priority])}>{priority}</span>;
}

export function RiskBadge({ risk }: { risk: string }) {
  const s: Record<string, string> = {
    Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Moderate: "bg-amber-50 text-amber-700 border-amber-200",
    High: "bg-orange-50 text-orange-700 border-orange-200",
    Critical: "bg-red-50 text-red-700 border-red-200",
    Severe: "bg-red-50 text-red-700 border-red-200",
    Medium: "bg-amber-50 text-amber-700 border-amber-200",
  };
  return <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", s[risk] ?? s.Low)}>{risk}</span>;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{message}</div>;
}

export function NoReadings({ what = "readings" }: { what?: string }) {
  return (
    <div className="grid h-full min-h-40 place-items-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      <div>No {what} recorded yet.<br /><a href="/admin/monitoring#record" className="text-blue-700 hover:underline">Record a reading</a> or connect a sensor.</div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{children}</div>;
}

export const inputCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50";
