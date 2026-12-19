import { AuthLayout } from "@/components/auth-layout";
import { RegisterForm } from "@/components/auth-forms";

export default function RegisterPage() {
  return (
    <AuthLayout title="Citizen registration" subtitle="Report water issues and see your area's supply schedule.">
      <RegisterForm />
    </AuthLayout>
  );
}
