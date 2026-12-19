import { SignUp } from "@clerk/nextjs";
import { AuthLayout } from "@/components/auth-layout";

/** Clerk sign-up. New users then choose their water zone on /onboarding. */
export default function RegisterPage() {
  return (
    <AuthLayout>
      <SignUp path="/register" routing="path" signInUrl="/login" fallbackRedirectUrl="/onboarding" />
    </AuthLayout>
  );
}
