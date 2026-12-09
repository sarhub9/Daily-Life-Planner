import { AuthStage } from "@/components/auth-stage";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <AuthStage>{children}</AuthStage>;
}
