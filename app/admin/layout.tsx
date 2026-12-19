import { requirePageRole } from "@/lib/auth/session";
import { AdminShell } from "@/components/dashboard/shells";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requirePageRole(["admin"]);
  return <AdminShell user={user}>{children}</AdminShell>;
}
