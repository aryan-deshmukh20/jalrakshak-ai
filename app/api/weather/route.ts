import { handle, requireApiRole } from "@/lib/auth/session";
import { monitoringSnapshot } from "@/lib/services/repo";
import { getWeather } from "@/lib/services/weather";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireApiRole();
    const avg = user.role === "citizen" ? null : (await monitoringSnapshot()).totals.avgTankPct;
    return getWeather(avg);
  });
}
