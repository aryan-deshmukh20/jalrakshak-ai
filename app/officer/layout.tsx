import { requirePageRole } from "@/lib/auth/session";
import { MobileShell } from "@/components/dashboard/shells";

export const dynamic = "force-dynamic";

export default async function OfficerLayout({ children }: LayoutProps<"/officer">) {
  const user = await requirePageRole(["officer"]);
  return <MobileShell user={user} role="officer">{children}</MobileShell>;
}
