import { UserProfile } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";

export default function AccountPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col items-center px-2 py-4 sm:px-4 sm:py-8">
      <Link
        href="/dashboard"
        className="mb-5 flex w-full max-w-5xl items-center gap-2 text-[14px] font-semibold text-ink-2 transition hover:text-amber-600"
      >
        <ArrowLeft size={18} />
        Back to dashboard
      </Link>
      <div className="clerk-account-page flex w-full justify-center">
        <Suspense>
          <UserProfile routing="path" path="/account" appearance={{ variables: { colorPrimary: "#f58a07" } }} />
        </Suspense>
      </div>
    </div>
  );
}