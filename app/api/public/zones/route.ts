import { handle } from "@/lib/auth/session";
import { ensureSeeded } from "@/lib/services/seed";
import { repo } from "@/lib/services/repo";

export const dynamic = "force-dynamic";

/** Public: zone names only, used by citizen onboarding. */
export async function GET() {
  return handle(async () => {
    await ensureSeeded();
    return (await repo.zones()).map((z) => ({ id: z.id, name: z.name, code: z.code }));
  });
}
