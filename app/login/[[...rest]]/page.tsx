import { SignIn } from "@clerk/nextjs";
import { AuthLayout } from "@/components/auth-layout";

/** Clerk sign-in. After sign-in, /go sends each user to their role's home page. */
export default function LoginPage() {
  return (
    <AuthLayout>
      <SignIn path="/login" routing="path" signUpUrl="/register" fallbackRedirectUrl="/go" />
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Citizens, field officers and admins all log in here. New accounts start as citizens; an admin assigns officer roles.
      </p>
    </AuthLayout>
  );
}
