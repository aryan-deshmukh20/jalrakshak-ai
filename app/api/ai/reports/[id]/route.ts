import { z } from "zod";
import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import type { AIReport } from "@/types";

const body = z.object({ decision: z.enum(["approve", "dismiss"]), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });

/**
 * Admin decision on an AI-proposed schedule change. Approval creates a DRAFT
 * schedule; it is only visible to citizens after the admin publishes it.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/ai/reports/[id]">) {
  return handle(async () => {
    const user = await requireApiRole(["admin"]);
    const { id } = await ctx.params;
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Invalid decision");
    const report = await store().get<AIReport & Record<string, unknown>>(COLLECTIONS.aiReports, id);
    if (!report) throw new HttpError(404, "Report not found");
    if (report.approvalStatus !== "pending") throw new HttpError(409, "Already decided");
    if (parsed.data.decision === "dismiss") {
      return store().update(COLLECTIONS.aiReports, id, { approvalStatus: "dismissed" });
    }
    const ps = report.result.proposedSchedule;
    const zone = report.zoneId ? await repo.zone(report.zoneId) : null;
    if (!ps || !zone) throw new HttpError(400, "No schedule proposal on this report");
    const tomorrow = new Date(Date.now() + 330 * 60000 + 86400000).toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const sched = {
      id: `sch-${Date.now().toString(36)}`,
      zoneId: zone.id, zoneName: zone.name, date: parsed.data.date ?? tomorrow,
      startTime: ps.startTime, endTime: ps.endTime, quantityKL: ps.quantityKL,
      announcement: ps.reason, status: "draft" as const, source: "ai-suggested" as const,
      createdBy: user.name, createdAt: now, updatedAt: now,
    };
    await store().set(COLLECTIONS.supplySchedules, sched);
    await store().update(COLLECTIONS.aiReports, id, { approvalStatus: "approved" });
    return { ok: true, schedule: sched };
  });
}
