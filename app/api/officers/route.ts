import { handle, requireApiRole } from "@/lib/auth/session";
import { repo } from "@/lib/services/repo";

export async function GET() {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const [officers, complaints] = await Promise.all([repo.officers(), repo.complaints()]);
    return officers.map((o) => ({
      ...o,
      openTasks: complaints.filter((c) => c.assignedOfficerId === o.id && ["Assigned", "In Progress"].includes(c.status)).length,
    }));
  });
}
