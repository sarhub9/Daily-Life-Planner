"use client";

import { Lock, Mail, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthButton, AuthHeading, AuthInput, SocialButtons } from "@/components/auth";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        json: { name, email, password },
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 503) {
        router.push("/dashboard");
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <AuthHeading title="Create Account" subtitle="Start planning your best days" />
      <div className="mt-[30px] space-y-[20px]">
        <AuthInput
          label="Full name"
          icon={User}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          autoComplete="name"
        />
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
        <AuthInput
          label="Password"
          icon={Lock}
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 8 characters)"
          autoComplete="new-password"
        />
      </div>
      {error && (
        <p className="mt-[20px] rounded-2xl bg-[#ffe3e1] px-5 py-3 text-[22px] font-semibold text-[#c4161c]">
          {error}
        </p>
      )}
      <div className="mt-[32px]">
        <AuthButton type="submit" disabled={submitting}>
          <UserPlus size={38} strokeWidth={1.6} /> {submitting ? "Creating..." : "Sign Up"}
        </AuthButton>
      </div>
      <div className="mt-[32px]">
        <SocialButtons />
      </div>
      <p className="mt-[32px] text-center text-[25px] leading-[30px] text-[#3d3c52]">
        Already have an account?{" "}
        <Link href="/login" className="ml-2 text-[#f58a07] hover:underline">
          Sign In
        </Link>
      </p>
    </form>
  );
}
