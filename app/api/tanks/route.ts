import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { tankInput } from "@/lib/services/validation";

export async function POST(req: Request) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const parsed = tankInput.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid tank");
    if (!(await repo.zone(parsed.data.zoneId))) throw new HttpError(400, "Choose an existing zone for the tank");
    const tank = { ...parsed.data, id: `tank-${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
    await store().set(COLLECTIONS.tanks, tank);
    const zone = await repo.zone(tank.zoneId);
    if (zone) await store().update(COLLECTIONS.zones, zone.id, { tankIds: [...new Set([...zone.tankIds, tank.id])] });
    return tank;
  });
}
