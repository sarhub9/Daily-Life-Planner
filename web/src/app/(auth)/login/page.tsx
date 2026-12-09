"use client";

import { LogIn, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthButton, AuthHeading, AuthInput, SocialButtons } from "@/components/auth";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        json: { email, password, rememberMe },
      });
      const nextParam = new URLSearchParams(window.location.search).get("next");
      const target = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";
      router.push(target);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 503) {
        router.push("/dashboard");
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <AuthHeading title="Welcome Back!" subtitle="Sign in to continue to your planner" />
      <div className="mt-[46px] space-y-[24px]">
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
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
        />
      </div>
      {error && (
        <p className="mt-[20px] rounded-2xl bg-[#ffe3e1] px-5 py-3 text-[22px] font-semibold text-[#c4161c]">
          {error}
        </p>
      )}
      <div className="mt-[27px] flex h-8 items-center justify-between">
        <label className="flex cursor-pointer items-center gap-[24px] text-[25px] text-[#14110c]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="size-8 rounded-md border-2 border-[#cfcbd6] accent-[#ff9f1c]"
          />{" "}
          Remember me
        </label>
        <Link href="/forgot-password" className="text-[25px] text-[#f58a07] hover:underline">
          Forgot password?
        </Link>
      </div>
      <div className="mt-[38px]">
        <AuthButton type="submit" disabled={submitting}>
          <LogIn size={38} strokeWidth={1.6} /> {submitting ? "Signing In..." : "Sign In"}
        </AuthButton>
      </div>
      <div className="mt-[38px]">
        <SocialButtons />
      </div>
      <p className="mt-[38px] text-center text-[25px] leading-[30px] text-[#3d3c52]">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="ml-2 text-[#f58a07] hover:underline">
          Sign Up
        </Link>
      </p>
    </form>
  );
}
