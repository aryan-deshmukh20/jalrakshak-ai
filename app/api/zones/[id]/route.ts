import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { zoneInput } from "@/lib/services/validation";

export async function PUT(req: Request, ctx: RouteContext<"/api/zones/[id]">) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    const parsed = zoneInput.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid zone");
    const updated = await store().update(COLLECTIONS.zones, id, { ...parsed.data, updatedAt: new Date().toISOString() });
    if (!updated) throw new HttpError(404, "Zone not found");
    // keep tank ownership consistent
    for (const t of await repo.tanks()) {
      if (parsed.data.tankIds.includes(t.id) && t.zoneId !== id) {
        await store().update(COLLECTIONS.tanks, t.id, { zoneId: id });
        const other = await repo.zone(t.zoneId);
        if (other) await store().update(COLLECTIONS.zones, other.id, { tankIds: other.tankIds.filter((x) => x !== t.id) });
      }
    }
    return updated;
  });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/zones/[id]">) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    const zone = await repo.zone(id);
    if (!zone) throw new HttpError(404, "Zone not found");
    for (const t of await repo.tanks()) if (t.zoneId === id) await store().update(COLLECTIONS.tanks, t.id, { zoneId: "" });
    await store().remove(COLLECTIONS.zones, id);
    return { ok: true };
  });
}
