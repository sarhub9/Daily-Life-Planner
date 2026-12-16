import { ClerkAuthShell } from "@/components/clerk-auth-shell";
import { CustomSignIn } from "@/components/custom-auth";

export default function SignInPage() {
  return (
    <ClerkAuthShell>
      <CustomSignIn />
    </ClerkAuthShell>
  );
}
