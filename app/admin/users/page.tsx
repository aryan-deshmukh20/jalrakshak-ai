"use client";
import { useState } from "react";
import { Loader2, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, useApi } from "@/lib/utils/api";
import { Empty, ErrorNote, Loading, PageHeader, inputCls } from "@/components/dashboard/common";
import { cn } from "@/lib/utils";
import type { Role, Zone } from "@/types";

type U = { id: string; name: string; email: string; phone: string | null; role: Role; zoneId: string | null; officerZoneIds: string[] };

export default function UsersPage() {
  const { data, error, reload } = useApi<U[]>("/api/users");
  const { data: zd } = useApi<{ zones: Zone[] }>("/api/zones");
  const { data: me } = useApi<{ user: { id: string } }>("/api/me");
  const [q, setQ] = useState("");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  const list = data.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Users & Roles" subtitle="Everyone registers as a citizen. Promote municipal staff to field officer and choose the zones they cover." />
      <div className="relative mb-4 sm:w-72">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <input className={cn(inputCls, "pl-8")} placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 ? <Empty>No users found.</Empty> : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-muted-foreground">
              <tr><th className="px-4 py-2.5 font-medium">User</th><th className="px-3 py-2.5 font-medium">Home zone</th><th className="px-3 py-2.5 font-medium">Role</th><th className="px-3 py-2.5 font-medium">Officer zones</th><th className="px-4 py-2.5" /></tr>
            </thead>
            <tbody>
              {list.map((u) => <Row key={u.id} u={u} zones={zd?.zones ?? []} isMe={u.id === me?.user.id} onSaved={reload} />)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Row({ u, zones, isMe, onSaved }: { u: U; zones: Zone[]; isMe: boolean; onSaved: () => void }) {
  const [role, setRole] = useState<Role>(u.role);
  const [zoneIds, setZoneIds] = useState<string[]>(u.officerZoneIds);
  const [busy, setBusy] = useState(false);
  const dirty = role !== u.role || (role === "officer" && zoneIds.join() !== u.officerZoneIds.join());

  const save = async () => {
    if (role === "admin" && u.role !== "admin" && !confirm(`Give ${u.name} full administrator access?`)) return;
    setBusy(true);
    try {
      await api(`/api/users/${u.id}`, { method: "PATCH", json: { role, officerZoneIds: role === "officer" ? zoneIds : [] } });
      toast.success(`${u.name} is now ${role}`);
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-t align-top">
      <td className="px-4 py-3"><div className="font-medium">{u.name}{isMe && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}</div><div className="text-xs text-muted-foreground">{u.email}{u.phone ? ` · ${u.phone}` : ""}</div></td>
      <td className="px-3 py-3 text-xs">{zones.find((z) => z.id === u.zoneId)?.name ?? "—"}</td>
      <td className="px-3 py-3">
        <select className={cn(inputCls, "h-8 w-28")} value={role} disabled={isMe} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="citizen">Citizen</option>
          <option value="officer">Officer</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td className="px-3 py-3">
        {role === "officer" ? (
          zones.length === 0 ? <span className="text-xs text-muted-foreground">Create zones first</span> : (
            <div className="flex max-w-sm flex-wrap gap-1.5">
              {zones.map((z) => (
                <label key={z.id} className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs">
                  <input type="checkbox" checked={zoneIds.includes(z.id)} onChange={(e) => setZoneIds(e.target.checked ? [...zoneIds, z.id] : zoneIds.filter((x) => x !== z.id))} />
                  {z.code}
                </label>
              ))}
            </div>
          )
        ) : <span className="text-xs text-muted-foreground">—</span>}
      </td>
      <td className="px-4 py-3 text-right">
        <Button size="sm" disabled={!dirty || busy || isMe} onClick={save}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Save</Button>
      </td>
    </tr>
  );
}
