import { handle, requireApiRole } from "@/lib/auth/session";
import { monitoringSnapshot } from "@/lib/services/repo";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireApiRole(["admin", "officer"]);
    return monitoringSnapshot();
  });
}
