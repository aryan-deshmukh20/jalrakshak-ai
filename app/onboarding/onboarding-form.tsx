"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputCls } from "@/components/dashboard/common";
import { api, useApi } from "@/lib/utils/api";

type PublicZone = { id: string; name: string; code: string };

export function OnboardingForm({ zoneId, phone }: { zoneId: string | null; phone: string | null }) {
  const router = useRouter();
  const { data: zones } = useApi<PublicZone[]>("/api/public/zones");
  const [form, setForm] = useState({ zoneId: zoneId ?? "", phone: phone ?? "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/me", { method: "PATCH", json: { zoneId: form.zoneId, phone: form.phone || undefined } });
      router.replace("/citizen");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full space-y-4">
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Your water zone</span>
        <select className={inputCls} required value={form.zoneId} onChange={(e) => setForm({ ...form, zoneId: e.target.value })}>
          <option value="">{zones?.length === 0 ? "No zones set up yet – please try later" : "Select…"}</option>
          {zones?.map((z) => <option key={z.id} value={z.id}>{z.name} ({z.code})</option>)}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Mobile number (optional)</span>
        <input className={inputCls} inputMode="tel" pattern="[0-9]{10}" title="10-digit mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <Button type="submit" className="w-full" disabled={busy || !form.zoneId}>{busy && <Loader2 className="animate-spin" />} Continue</Button>
    </form>
  );
}
