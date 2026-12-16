import { ClerkAuthShell } from "@/components/clerk-auth-shell";
import { CustomSignUp } from "@/components/custom-auth";

export default function SignUpPage() {
  return (
    <ClerkAuthShell>
      <CustomSignUp />
    </ClerkAuthShell>
  );
}
