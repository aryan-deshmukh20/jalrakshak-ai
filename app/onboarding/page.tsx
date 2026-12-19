import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth/session";
import { AuthLayout } from "@/components/auth-layout";
import { OnboardingForm } from "./onboarding-form";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "citizen") redirect(homeFor(user.role));
  return (
    <AuthLayout title={`Welcome, ${user.name}`} subtitle="Choose your water zone so you see your area's supply schedule and can report issues.">
      <OnboardingForm zoneId={user.zoneId ?? null} phone={user.phone ?? null} />
    </AuthLayout>
  );
}
