import { handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/tanks/[id]">) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    for (const z of await repo.zones()) {
      if (z.tankIds.includes(id)) await store().update(COLLECTIONS.zones, z.id, { tankIds: z.tankIds.filter((t) => t !== id) });
    }
    await store().remove(COLLECTIONS.tanks, id);
    return { ok: true };
  });
}
