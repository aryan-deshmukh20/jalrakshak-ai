"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, BrainCircuit, CloudSun, ClipboardList, FileBarChart, Gauge, Home, LayoutDashboard,
  ListTodo, LogOut, UserCog, Map, Menu, MessageSquareWarning, Settings, CalendarClock, Layers, X, Camera,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useClerk } from "@clerk/nextjs";
import { LanguageSwitcher, useT, type TKey } from "@/components/i18n";
import { Logo } from "./common";
import type { SessionUser } from "@/types";

type NavItem = { href: string; key: TKey; icon: React.ElementType };

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", key: "overview", icon: LayoutDashboard },
  { href: "/admin/monitoring", key: "monitoring", icon: Gauge },
  { href: "/admin/zones", key: "zones", icon: Layers },
  { href: "/admin/map", key: "map", icon: Map },
  { href: "/admin/ai", key: "ai", icon: BrainCircuit },
  { href: "/admin/complaints", key: "complaints", icon: MessageSquareWarning },
  { href: "/admin/schedules", key: "scheduling", icon: CalendarClock },
  { href: "/admin/weather", key: "weather", icon: CloudSun },
  { href: "/admin/reports", key: "reports", icon: FileBarChart },
  { href: "/admin/users", key: "users", icon: UserCog },
  { href: "/admin/settings", key: "settings", icon: Settings },
];

function useLogout() {
  const { signOut } = useClerk();
  return () => signOut({ redirectUrl: "/" });
}

function isActive(path: string, href: string, root: string) {
  return href === root ? path === root : path.startsWith(href);
}

export function AdminShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const path = usePathname();
  const { t } = useT();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 p-3">
      {ADMIN_NAV.map((n) => {
        const active = isActive(path, n.href, "/admin");
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              active ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <n.icon className={cn("size-4", active ? "text-blue-600" : "text-slate-400")} />
            {t(n.key)}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-white lg:flex">
        <div className="flex h-16 items-center border-b px-4"><Logo /></div>
        {nav}
        <UserFooter user={user} onLogout={logout} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b px-4">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
            </div>
            {nav}
            <UserFooter user={user} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-white/85 px-4 backdrop-blur sm:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <div className="lg:hidden"><Logo compact /></div>
          <div className="flex-1" />
          <LanguageSwitcher />
          <Link href="/admin/complaints" className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications"><Bell className="size-4.5" /></Link>
          <span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 sm:inline">Admin</span>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

function UserFooter({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const { t } = useT();
  return (
    <div className="border-t p-3">
      <div className="mb-2 px-2">
        <div className="truncate text-sm font-medium">{user.name}</div>
        <div className="truncate text-xs text-muted-foreground">{user.email}</div>
      </div>
      <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-600 hover:bg-slate-100">
        <LogOut className="size-4" /> {t("logout")}
      </button>
    </div>
  );
}

const CITIZEN_NAV: NavItem[] = [
  { href: "/citizen", key: "home", icon: Home },
  { href: "/citizen/report", key: "report", icon: Camera },
  { href: "/citizen/complaints", key: "myComplaints", icon: ClipboardList },
];
const OFFICER_NAV: NavItem[] = [{ href: "/officer", key: "tasks", icon: ListTodo }];

export function MobileShell({ user, role, children }: { user: SessionUser; role: "citizen" | "officer"; children: React.ReactNode }) {
  const path = usePathname();
  const { t } = useT();
  const logout = useLogout();
  const items = role === "citizen" ? CITIZEN_NAV : OFFICER_NAV;
  const root = role === "citizen" ? "/citizen" : "/officer";
  return (
    <div className="min-h-screen pb-20 sm:pb-0">
      <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
          <Logo />
          <div className="flex-1" />
          <nav className="hidden items-center gap-1 sm:flex">
            {items.map((n) => (
              <Link key={n.href} href={n.href} className={cn("rounded-lg px-3 py-1.5 text-sm", isActive(path, n.href, root) ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-100")}>
                {t(n.key)}
              </Link>
            ))}
          </nav>
          <LanguageSwitcher />
          <button onClick={logout} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={t("logout")}><LogOut className="size-4" /></button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4">
        <p className="mb-3 text-xs text-muted-foreground">
          {role === "officer" ? "Field Officer" : "Citizen"} · <span className="font-medium text-foreground">{user.name}</span>
        </p>
        {children}
      </main>
      {items.length > 1 && (
        <nav className="fixed inset-x-0 bottom-0 z-20 grid border-t bg-white sm:hidden" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
          {items.map((n) => {
            const active = isActive(path, n.href, root);
            return (
              <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px]", active ? "text-blue-700" : "text-slate-500")}>
                <n.icon className="size-5" />
                {t(n.key)}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
