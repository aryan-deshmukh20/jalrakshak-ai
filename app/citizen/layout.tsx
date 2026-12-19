import { requirePageRole } from "@/lib/auth/session";
import { MobileShell } from "@/components/dashboard/shells";

export default async function CitizenLayout({ children }: LayoutProps<"/citizen">) {
  const user = await requirePageRole(["citizen"]);
  return <MobileShell user={user} role="citizen">{children}</MobileShell>;
}
