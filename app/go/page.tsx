import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Post-login router: sends each user to their role's home, citizens without a zone to onboarding. */
export default async function Go() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "citizen" && !user.zoneId) redirect("/onboarding");
  redirect(homeFor(user.role));
}
