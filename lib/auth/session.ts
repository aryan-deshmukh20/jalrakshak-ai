import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { store, COLLECTIONS } from "@/lib/db/store";
import { ensureSeeded } from "@/lib/services/seed";
import type { Role, SessionUser } from "@/types";

type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: Role;
  zoneId: string | null;
  phone: string | null;
  authProvider: "clerk";
  createdAt: string;
};

/** Emails listed in ADMIN_EMAILS (comma separated, server env) are made admins on sign-in. */
function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Clerk proves who the user is; JalRakshak's own user record decides their role.
 * The role is never read from Clerk metadata the browser can see or from anything
 * the client sends. A first sign-in creates the record as a citizen, unless the
 * verified email is listed in ADMIN_EMAILS.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  // auth() reads the request first, so pages using this are always rendered per request
  // and the build never connects to the database.
  const { userId } = await auth();
  if (!userId) return null;
  await ensureSeeded();

  let record = await store().get<UserRecord>(COLLECTIONS.users, userId);
  if (!record) {
    const cu = await currentUser();
    if (!cu) return null;
    const primary = cu.emailAddresses.find((e) => e.id === cu.primaryEmailAddressId);
    const email = primary?.emailAddress ?? "";
    const verified = primary?.verification?.status === "verified";
    record = {
      id: userId,
      name: [cu.firstName, cu.lastName].filter(Boolean).join(" ") || cu.username || email.split("@")[0] || "User",
      email,
      role: verified && adminEmails().includes(email.toLowerCase()) ? "admin" : "citizen",
      zoneId: null,
      phone: cu.phoneNumbers.find((p) => p.id === cu.primaryPhoneNumberId)?.phoneNumber ?? null,
      authProvider: "clerk",
      createdAt: new Date().toISOString(),
    };
    await store().set(COLLECTIONS.users, record);
  } else if (record.role !== "admin" && adminEmails().includes(record.email.toLowerCase())) {
    // An email added to ADMIN_EMAILS later is promoted on its next request.
    await store().update(COLLECTIONS.users, userId, { role: "admin" });
    record = { ...record, role: "admin" };
  }

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role ?? "citizen",
    zoneId: record.zoneId ?? null,
    phone: record.phone ?? null,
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
