"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine,
} from "recharts";

export const C = {
  blue: "#2563eb",
  cyan: "#06b6d4",
  amber: "#f59e0b",
  green: "#10b981",
  red: "#ef4444",
  violet: "#8b5cf6",
  slate: "#94a3b8",
  grid: "#e2e8f0",
  axis: "#64748b",
};
const SERIES = [C.blue, C.cyan, C.amber, C.green, C.violet, "#ec4899", "#14b8a6"];

const axisProps = { stroke: C.axis, fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  contentStyle: { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 4px 16px rgba(15,23,42,.08)" },
  labelStyle: { fontWeight: 600, color: "#0f172a" },
};

export function ConsumptionTrend({ data, height = 260 }: { data: { label: string; supplied: number | null; demand: number; consumed: number | null }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 5, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="gSup" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.blue} stopOpacity={0.25} />
            <stop offset="100%" stopColor={C.blue} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
        <YAxis {...axisProps} width={52} />
        <Tooltip {...tooltipStyle} formatter={(v) => `${v} KL/h`} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Area isAnimationActive={false} type="monotone" dataKey="supplied" name="Inflow (supplied)" stroke={C.blue} fill="url(#gSup)" strokeWidth={2} dot={{ r: 2 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="consumed" name="Metered consumption" stroke={C.cyan} strokeWidth={2} dot={{ r: 2 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="demand" name="Average demand" stroke={C.slate} strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ZoneDemandBars({ data, height = 260 }: { data: { name: string; demand: number; supplied: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 5, right: 8, left: -12, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="name" {...axisProps} />
        <YAxis {...axisProps} width={52} />
        <Tooltip {...tooltipStyle} formatter={(v) => `${Number(v).toLocaleString("en-IN")} KL`} cursor={{ fill: "#f1f5f9" }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar isAnimationActive={false} dataKey="demand" name="Demand today (est.)" fill={C.slate} radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Bar isAnimationActive={false} dataKey="supplied" name="Supplied today" fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TankLevelLines({ data, tanks, warn, crit, height = 260 }: { data: Record<string, number | string | null>[]; tanks: { id: string; name: string }[]; warn: number; crit: number; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
        <YAxis {...axisProps} domain={[0, 100]} unit="%" width={48} />
        <Tooltip {...tooltipStyle} formatter={(v) => `${v}%`} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
        <ReferenceLine y={warn} stroke={C.amber} strokeDasharray="3 3" />
        <ReferenceLine y={crit} stroke={C.red} strokeDasharray="3 3" />
        {tanks.map((t, i) => (
          <Line isAnimationActive={false} key={t.id} type="monotone" dataKey={t.id} name={t.name.split(" ")[0]} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={{ r: 2 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DistributionComparison({ data, height = 260 }: { data: { name: string; inflow: number | null; consumed: number | null }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke={C.grid} horizontal={false} />
        <XAxis type="number" {...axisProps} />
        <YAxis type="category" dataKey="name" {...axisProps} width={40} />
        <Tooltip {...tooltipStyle} formatter={(v) => `${v} KL/h`} cursor={{ fill: "#f1f5f9" }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar isAnimationActive={false} dataKey="inflow" name="Inflow" fill={C.blue} radius={[0, 4, 4, 0]} maxBarSize={14} />
        <Bar isAnimationActive={false} dataKey="consumed" name="Consumed" fill={C.cyan} radius={[0, 4, 4, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const STATUS_COLORS: Record<string, string> = {
  Submitted: C.slate, "Under Review": C.violet, Approved: C.blue, Assigned: C.cyan,
  "In Progress": C.amber, Resolved: C.green, Rejected: C.red,
};

export function ComplaintDonut({ data, height = 240 }: { data: { name: string; value: number }[]; height?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none">
            {data.map((d) => <Cell key={d.name} fill={STATUS_COLORS[d.name] ?? C.slate} />)}
          </Pie>
          <Tooltip {...tooltipStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-12 flex flex-col items-center justify-center">
        <span className="tabular text-2xl font-semibold">{total}</span>
        <span className="text-[11px] text-muted-foreground">complaints</span>
      </div>
    </div>
  );
}

export function DailyTrend({ data, height = 240 }: { data: { day: string; supplied: number | null; demand: number; consumed: number | null }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 5, right: 8, left: -6, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="day" {...axisProps} />
        <YAxis {...axisProps} width={56} />
        <Tooltip {...tooltipStyle} formatter={(v) => `${Number(v).toLocaleString("en-IN")} KL`} cursor={{ fill: "#f1f5f9" }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar isAnimationActive={false} dataKey="demand" name="Demand" fill={C.slate} radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar isAnimationActive={false} dataKey="supplied" name="Supplied" fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar isAnimationActive={false} dataKey="consumed" name="Consumed" fill={C.cyan} radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
