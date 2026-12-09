"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AuthButton, AuthHeading, AuthInput } from "@/components/auth";
import { apiFetch } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        json: { email },
      });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset link");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <AuthHeading title="Forgot Password?" subtitle="We'll email you a reset link" />
      <div className="mt-[46px]">
        <AuthInput
          label="Email address"
          icon={Mail}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          autoComplete="email"
        />
      </div>
      {error && (
        <p className="mt-6 rounded-2xl bg-[#ffe3e1] px-5 py-4 text-[22px] font-semibold text-[#c4161c]">
          {error}
        </p>
      )}
      {sent && (
        <p className="mt-6 rounded-2xl bg-success/10 px-5 py-4 text-[22px] font-semibold text-success">
          If that email exists, a reset link is on its way.
        </p>
      )}
      <div className="mt-[38px]">
        <AuthButton type="submit" disabled={submitting}>
          {submitting ? "Sending..." : "Send reset link"}
        </AuthButton>
      </div>
      <Link href="/login" className="mt-[38px] flex items-center justify-center gap-2 text-[25px] text-[#f58a07] hover:underline">
        <ArrowLeft size={28} /> Back to sign in
      </Link>
    </form>
  );
}
