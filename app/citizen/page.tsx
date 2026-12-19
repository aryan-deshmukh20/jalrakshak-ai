"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, CalendarClock, Camera, ClipboardList, Droplets, Lightbulb } from "lucide-react";
import { useApi, timeAgo } from "@/lib/utils/api";
import { useT } from "@/components/i18n";
import { Panel, inputCls } from "@/components/dashboard/common";
import type { Notification, SessionUser, SupplySchedule } from "@/types";
import { TIPS, dailyTip } from "@/lib/services/tips";

export default function CitizenHome() {
  const { t } = useT();
  const { data: me } = useApi<{ user: SessionUser }>("/api/me");
  const { data: schedules } = useApi<SupplySchedule[]>("/api/schedules", 60000);
  const { data: notes } = useApi<Notification[]>("/api/notifications", 60000);
  const { data: zones } = useApi<{ id: string; name: string }[]>("/api/public/zones");
  const [zoneOverride, setZoneOverride] = useState("");
  const zoneId = zoneOverride || me?.user.zoneId || "";
  const [today] = useState(() => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10));
  const mine = (schedules ?? []).filter((s) => s.zoneId === zoneId && s.date >= today).slice(0, 5);
  const [tip] = useState(dailyTip);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 p-5 text-white shadow-sm">
        <div className="flex items-center gap-2 text-sm text-blue-100"><Droplets className="size-4" /> JalRakshak</div>
        <h1 className="mt-1 text-xl font-semibold">Namaste{me ? `, ${me.user.name.split(" ")[0]}` : ""}!</h1>
        <p className="mt-1 text-sm text-blue-50">Water problem in your area? Report it with a photo in under a minute.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href="/citizen/report" className="flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-3 text-sm font-semibold text-blue-700 shadow-sm"><Camera className="size-4" /> {t("reportCta")}</Link>
          <Link href="/citizen/complaints" className="flex items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-3 text-sm font-semibold ring-1 ring-white/30"><ClipboardList className="size-4" /> {t("trackCta")}</Link>
        </div>
      </div>

      <Panel title={t("schedule")} action={<CalendarClock className="size-4 text-blue-600" />}>
        <select className={`${inputCls} mb-3`} value={zoneId} onChange={(e) => setZoneOverride(e.target.value)}>
          <option value="">Select your zone…</option>
          {zones?.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        {mine.length === 0 ? <p className="text-sm text-muted-foreground">{t("noSchedule")}</p> : (
          <ul className="space-y-2">
            {mine.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border p-3">
                <div className="grid w-14 shrink-0 place-items-center rounded-lg bg-blue-50 py-1.5 text-blue-700">
                  <span className="text-[10px] uppercase">{new Date(s.date).toLocaleDateString("en-IN", { weekday: "short" })}</span>
                  <span className="text-lg font-semibold leading-none">{s.date.slice(8)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="tabular text-base font-semibold">{s.startTime} – {s.endTime}{s.date === today && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">{t("today")}</span>}</div>
                  {s.announcement && <div className="truncate text-xs text-muted-foreground">{s.announcement}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t("announcements")} action={<Bell className="size-4 text-blue-600" />}>
        {!notes?.length ? <p className="text-sm text-muted-foreground">No announcements.</p> : (
          <ul className="space-y-3">
            {notes.slice(0, 6).map((n) => (
              <li key={n.id} className="border-l-2 border-blue-500 pl-3">
                <div className="text-sm font-medium">{n.title}</div>
                <div className="text-xs text-slate-600">{n.body}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t("tips")} action={<Lightbulb className="size-4 text-amber-500" />}>
        <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><b>Today&apos;s message:</b> {tip}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          {TIPS.map((g) => (
            <div key={g.title}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.title}</div>
              <ul className="list-disc space-y-1 pl-4 text-sm text-slate-700">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
