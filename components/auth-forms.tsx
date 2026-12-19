"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signIn, signUp } from "@/lib/auth/client";
import { api } from "@/lib/utils/api";
import { inputCls } from "@/components/dashboard/common";
import type { SessionUser } from "@/types";

const DEMO = [
  { label: "Admin", icon: ShieldCheck, email: "admin@jalrakshak.demo", password: "Admin@123" },
  { label: "Field Officer", icon: Wrench, email: "officer1@jalrakshak.demo", password: "Officer@123" },
  { label: "Citizen", icon: Users, email: "citizen@jalrakshak.demo", password: "Citizen@123" },
];

async function goHome(router: ReturnType<typeof useRouter>, next?: string | null) {
  const { user } = await api<{ user: SessionUser | null }>("/api/me");
  const home = user?.role === "admin" ? "/admin" : user?.role === "officer" ? "/officer" : "/citizen";
  router.push(next && next.startsWith(home) ? next : home);
  router.refresh();
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function login(e: string, p: string, key: string) {
    setBusy(key);
    const { error } = await signIn.email({ email: e, password: p });
    if (error) {
      toast.error(error.message ?? "Login failed");
      setBusy(null);
      return;
    }
    await goHome(router, params.get("next"));
  }

  return (
    <div className="space-y-5">
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          login(email, password, "form");
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Email</span>
          <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Password</span>
          <input className={inputCls} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <Button type="submit" className="h-10 w-full" disabled={!!busy}>
          {busy === "form" && <Loader2 className="animate-spin" />} Log in
        </Button>
      </form>
      <div className="rounded-xl border border-dashed bg-slate-50 p-3">
        <div className="mb-2 text-xs font-medium text-muted-foreground">Demo accounts (synthetic data)</div>
        <div className="grid grid-cols-3 gap-2">
          {DEMO.map((d) => (
            <Button key={d.label} variant="outline" className="h-auto flex-col gap-1 py-2 text-xs" disabled={!!busy} onClick={() => login(d.email, d.password, d.label)}>
              {busy === d.label ? <Loader2 className="animate-spin" /> : <d.icon className="text-blue-600" />}
              {d.label}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-center text-sm text-muted-foreground">
        New citizen? <Link href="/register" className="font-medium text-blue-700 hover:underline">Create an account</Link>
      </p>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [zones, setZones] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", zoneId: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ id: string; name: string }[]>("/api/public/zones").then(setZones).catch(() => {});
  }, []);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      className="space-y-3"
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!form.zoneId) return toast.error("Please choose your zone");
        setBusy(true);
        const { error } = await signUp.email({ name: form.name, email: form.email, password: form.password, phone: form.phone, zoneId: form.zoneId } as Parameters<typeof signUp.email>[0]);
        if (error) {
          toast.error(error.message ?? "Registration failed");
          setBusy(false);
          return;
        }
        toast.success("Account created");
        await goHome(router);
      }}
    >
      <label className="block text-sm"><span className="mb-1 block font-medium">Full name</span><input className={inputCls} required value={form.name} onChange={set("name")} /></label>
      <label className="block text-sm"><span className="mb-1 block font-medium">Email</span><input className={inputCls} type="email" required value={form.email} onChange={set("email")} /></label>
      <label className="block text-sm"><span className="mb-1 block font-medium">Mobile number</span><input className={inputCls} inputMode="tel" pattern="[0-9]{10}" title="10-digit mobile number" value={form.phone} onChange={set("phone")} /></label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Your area / zone</span>
        <select className={inputCls} value={form.zoneId} onChange={set("zoneId")} required>
          <option value="">Select zone…</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
      </label>
      <label className="block text-sm"><span className="mb-1 block font-medium">Password</span><input className={inputCls} type="password" minLength={6} required value={form.password} onChange={set("password")} /></label>
      <Button type="submit" className="h-10 w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Create citizen account</Button>
      <p className="text-center text-xs text-muted-foreground">Registration creates a citizen account. Officer and admin roles are assigned by the municipality.</p>
      <p className="text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-medium text-blue-700 hover:underline">Log in</Link></p>
    </form>
  );
}
