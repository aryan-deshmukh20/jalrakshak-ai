import { z } from "zod";
import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import type { Officer } from "@/types";

const body = z.object({
  role: z.enum(["citizen", "officer", "admin"]),
  officerZoneIds: z.array(z.string()).max(50).default([]),
  designation: z.string().trim().max(80).optional(),
});

/** Admin: change a user's role (e.g. promote a registered user to field officer). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/users/[id]">) {
  return handle(async () => {
    const admin = await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request");
    if (id === admin.id && parsed.data.role !== "admin") throw new HttpError(400, "You cannot remove your own admin role");
    const user = await store().get(COLLECTIONS.users, id);
    if (!user) throw new HttpError(404, "User not found");

    if (parsed.data.role === "officer") {
      const zoneIds = new Set((await store().list(COLLECTIONS.zones)).map((z) => z.id));
      if (parsed.data.officerZoneIds.some((z) => !zoneIds.has(z))) throw new HttpError(400, "Unknown zone in officer zones");
      const officer: Officer = {
        id,
        name: user.name,
        email: user.email,
        phone: user.phone ?? "",
        zoneIds: parsed.data.officerZoneIds,
        designation: parsed.data.designation ?? "Field Officer – Water Supply",
      };
      await store().update(COLLECTIONS.users, id, { role: parsed.data.role });
      await store().set(COLLECTIONS.officers, officer as Officer & Record<string, unknown>);
    } else {
      await store().update(COLLECTIONS.users, id, { role: parsed.data.role });
      await store().remove(COLLECTIONS.officers, id);
    }
    // Authorization reads the role from this record on every request, so the change applies at once.
    return { ok: true };
  });
}
