import { ClerkAuthShell } from "@/components/clerk-auth-shell";
import { CustomForgot } from "@/components/custom-auth";

export default function ForgotPasswordPage() {
  return (
    <ClerkAuthShell>
      <CustomForgot />
    </ClerkAuthShell>
  );
}
