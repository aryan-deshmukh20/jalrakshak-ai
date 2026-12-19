import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { zoneInput } from "@/lib/services/validation";

export async function GET() {
  return handle(async () => {
    await requireApiRole();
    const [zones, tanks] = await Promise.all([repo.zones(), repo.tanks()]);
    return { zones, tanks };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const parsed = zoneInput.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid zone");
    const now = new Date().toISOString();
    const zone = { ...parsed.data, id: `zone-${Date.now().toString(36)}`, createdAt: now, updatedAt: now };
    await store().set(COLLECTIONS.zones, zone);
    for (const tid of zone.tankIds) await store().update(COLLECTIONS.tanks, tid, { zoneId: zone.id });
    return zone;
  });
}
