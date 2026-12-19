import { handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";

export const dynamic = "force-dynamic";

/** Admin: list registered users with their role and officer zones. */
export async function GET() {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const [users, officers] = await Promise.all([store().list(COLLECTIONS.users), repo.officers()]);
    return users
      .map((u) => ({
        id: u.id as string,
        name: u.name as string,
        email: u.email as string,
        phone: (u.phone as string) ?? null,
        role: (u.role as string) ?? "citizen",
        zoneId: (u.zoneId as string) ?? null,
        officerZoneIds: officers.find((o) => o.id === u.id)?.zoneIds ?? [],
        createdAt: String(u.createdAt ?? ""),
      }))
      .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  });
}
