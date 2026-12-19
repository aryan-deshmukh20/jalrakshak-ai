import { z } from "zod";
import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { repo } from "@/lib/services/repo";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireApiRole();
    const all = await repo.notifications();
    return all
      .filter((n) =>
        n.audience === "all" ||
        n.audience === `role:${user.role}` ||
        n.audience === `user:${user.id}` ||
        (user.role === "admin" && n.audience.startsWith("zone:")) ||
        (user.zoneId && n.audience === `zone:${user.zoneId}`),
      )
      .slice(0, 30);
  });
}

const body = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(3).max(600),
  audience: z.string().regex(/^(all|zone:[\w-]+)$/),
});

export async function POST(req: Request) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid announcement");
    await repo.notify({ ...parsed.data, type: "announcement" });
    return { ok: true };
  });
}
