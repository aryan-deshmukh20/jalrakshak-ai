import { handle, requireApiRole } from "@/lib/auth/session";
import { repo } from "@/lib/services/repo";
import { tankLevelPct } from "@/lib/services/simulation";
import { getWeather } from "@/lib/services/weather";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireApiRole();
    const tanks = await repo.tanks();
    const avg = tanks.length ? tanks.reduce((s, t) => s + tankLevelPct(t, Date.now()), 0) / tanks.length : 50;
    return getWeather(Math.round(avg));
  });
}
