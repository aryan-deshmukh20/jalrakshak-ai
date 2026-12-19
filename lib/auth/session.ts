import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { store, COLLECTIONS } from "@/lib/db/store";
import { ensureSeeded } from "@/lib/services/seed";
import type { Role, SessionUser } from "@/types";

/**
 * Role is always read from the stored user record on the server —
 * never from anything the client sends.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  await ensureSeeded();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const record = await store().get<Record<string, unknown> & { id: string }>(
    COLLECTIONS.users,
    session.user.id,
  );
  const role = (record?.role as Role) ?? "citizen";
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role,
    zoneId: (record?.zoneId as string) ?? null,
    phone: (record?.phone as string) ?? null,
  };
}

export const homeFor = (role: Role) =>
  role === "admin" ? "/admin" : role === "officer" ? "/officer" : "/citizen";

/** For server components / layouts. */
export async function requirePageRole(roles: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** For API routes. Throws HttpError, use with `handle`. */
export async function requireApiRole(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Not signed in");
  if (roles && !roles.includes(user.role)) throw new HttpError(403, "Not allowed for your role");
  return user;
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unexpected error" },
      { status: 500 },
    );
  }
}
