"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AuthButton, AuthHeading, AuthInput } from "@/components/auth";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true); // TODO(backend): POST /api/auth/forgot-password
      }}
    >
      <AuthHeading title="Forgot Password?" subtitle="We'll email you a reset link" />
      <div className="mt-[46px]">
        <AuthInput label="Email address" icon={Mail} type="email" required placeholder="Email address" autoComplete="email" />
      </div>
      {sent && (
        <p className="mt-6 rounded-2xl bg-success/10 px-5 py-4 text-[22px] font-semibold text-success">
          If that email exists, a reset link is on its way.
        </p>
      )}
      <div className="mt-[38px]">
        <AuthButton type="submit">Send reset link</AuthButton>
      </div>
      <Link href="/login" className="mt-[38px] flex items-center justify-center gap-2 text-[25px] text-[#f58a07] hover:underline">
        <ArrowLeft size={28} /> Back to sign in
      </Link>
    </form>
  );
}
