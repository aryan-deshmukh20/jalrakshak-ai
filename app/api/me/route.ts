import { z } from "zod";
import { HttpError, getSessionUser, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => ({ user: await getSessionUser() }));
}

/** Users may update only their own zone/phone. Role is never accepted from the client. */
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireApiRole();
    const parsed = z.object({ zoneId: z.string().optional(), phone: z.string().max(15).optional() }).safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Invalid profile");
    if (parsed.data.zoneId && !(await repo.zone(parsed.data.zoneId))) throw new HttpError(400, "Zone not found");
    await store().update(COLLECTIONS.users, user.id, parsed.data);
    return { ok: true };
  });
}
