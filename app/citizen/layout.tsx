import { redirect } from "next/navigation";
import { requirePageRole } from "@/lib/auth/session";
import { MobileShell } from "@/components/dashboard/shells";

export const dynamic = "force-dynamic";

export default async function CitizenLayout({ children }: LayoutProps<"/citizen">) {
  const user = await requirePageRole(["citizen"]);
  if (!user.zoneId) redirect("/onboarding");
  return <MobileShell user={user} role="citizen">{children}</MobileShell>;
}
