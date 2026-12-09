"use client";

import { LogIn, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthButton, AuthHeading, AuthInput, SocialButtons } from "@/components/auth";

export default function LoginPage() {
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/dashboard"); // TODO(backend): POST /api/auth/login
      }}
    >
      <AuthHeading title="Welcome Back!" subtitle="Sign in to continue to your planner" />
      <div className="mt-[46px] space-y-[24px]">
        <AuthInput label="Email address" icon={Mail} type="email" required placeholder="Email address" autoComplete="email" />
        <AuthInput label="Password" icon={Lock} type="password" required placeholder="Password" autoComplete="current-password" />
      </div>
      <div className="mt-[27px] flex h-8 items-center justify-between">
        <label className="flex cursor-pointer items-center gap-[24px] text-[25px] text-[#14110c]">
          <input type="checkbox" className="size-8 rounded-md border-2 border-[#cfcbd6] accent-[#ff9f1c]" /> Remember me
        </label>
        <Link href="/forgot-password" className="text-[25px] text-[#f58a07] hover:underline">
          Forgot password?
        </Link>
      </div>
      <div className="mt-[38px]">
        <AuthButton type="submit">
          <LogIn size={38} strokeWidth={1.6} /> Sign In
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
