import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { scheduleInput } from "@/lib/services/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireApiRole();
    const all = await repo.schedules();
    if (user.role === "admin") return all;
    return all.filter((s) => s.status === "published");
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireApiRole(["admin"]);
    const body = await req.json();
    const parsed = scheduleInput.safeParse(body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid schedule");
    if (parsed.data.endTime <= parsed.data.startTime) throw new HttpError(400, "End time must be after start time");
    const zone = await repo.zone(parsed.data.zoneId);
    if (!zone) throw new HttpError(400, "Zone not found");
    const now = new Date().toISOString();
    const sched = {
      ...parsed.data,
      id: `sch-${Date.now().toString(36)}`,
      zoneName: zone.name,
      source: body.source === "ai-suggested" ? "ai-suggested" : "manual",
      createdBy: user.name,
      createdAt: now,
      updatedAt: now,
    };
    await store().set(COLLECTIONS.supplySchedules, sched);
    if (sched.status === "published") {
      await repo.notify({ audience: `zone:${zone.id}`, type: "schedule", title: `Water supply: ${zone.name}`, body: `${sched.date} ${sched.startTime}–${sched.endTime}. ${sched.announcement}`.trim() });
    }
    return sched;
  });
}
