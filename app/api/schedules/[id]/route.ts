import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { scheduleInput } from "@/lib/services/validation";
import type { SupplySchedule } from "@/types";

export async function PATCH(req: Request, ctx: RouteContext<"/api/schedules/[id]">) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    const cur = await store().get<SupplySchedule & Record<string, unknown>>(COLLECTIONS.supplySchedules, id);
    if (!cur) throw new HttpError(404, "Schedule not found");
    const parsed = scheduleInput.partial().safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid schedule");
    const next = { ...cur, ...parsed.data, updatedAt: new Date().toISOString() };
    if (next.endTime <= next.startTime) throw new HttpError(400, "End time must be after start time");
    if (parsed.data.zoneId) {
      const z = await repo.zone(parsed.data.zoneId);
      if (!z) throw new HttpError(400, "Zone not found");
      next.zoneName = z.name;
    }
    await store().set(COLLECTIONS.supplySchedules, next);
    if (cur.status !== "published" && next.status === "published") {
      await repo.notify({ audience: `zone:${next.zoneId}`, type: "schedule", title: `Water supply: ${next.zoneName}`, body: `${next.date} ${next.startTime}–${next.endTime}. ${next.announcement}`.trim() });
    }
    return next;
  });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/schedules/[id]">) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    await store().remove(COLLECTIONS.supplySchedules, id);
    return { ok: true };
  });
}
