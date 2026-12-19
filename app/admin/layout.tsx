import { requirePageRole } from "@/lib/auth/session";
import { AdminShell } from "@/components/dashboard/shells";
import { isFirebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requirePageRole(["admin"]);
  // On Vercel without Firebase, data goes to /tmp and disappears between requests.
  const temporary = Boolean(process.env.VERCEL) && !isFirebaseConfigured();
  return (
    <AdminShell user={user}>
      {temporary && (
        <div className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <b>Data is not being saved.</b> Firebase is not configured on this deployment, so zones, readings, complaints and
          roles are kept in temporary storage and disappear. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and
          FIREBASE_PRIVATE_KEY in Vercel → Settings → Environment Variables, then redeploy.
        </div>
      )}
      {children}
    </AdminShell>
  );
}
