import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "@/components/auth-forms";
import { getSessionUser, homeFor } from "@/lib/auth/session";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(homeFor(user.role));
  return (
    <AuthLayout title="Welcome back" subtitle="Log in to your JalRakshak account.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
