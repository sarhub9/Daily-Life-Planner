"use client";

import { Lock, Mail, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthButton, AuthHeading, AuthInput, SocialButtons } from "@/components/auth";

export default function RegisterPage() {
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/dashboard"); // TODO(backend): POST /api/auth/register
      }}
    >
      <AuthHeading title="Create Account" subtitle="Start planning your best days" />
      <div className="mt-[30px] space-y-[20px]">
        <AuthInput label="Full name" icon={User} required placeholder="Full name" autoComplete="name" />
        <AuthInput label="Email address" icon={Mail} type="email" required placeholder="Email address" autoComplete="email" />
        <AuthInput label="Password" icon={Lock} type="password" required minLength={8} placeholder="Password (min 8 characters)" autoComplete="new-password" />
      </div>
      <div className="mt-[32px]">
        <AuthButton type="submit">
          <UserPlus size={38} strokeWidth={1.6} /> Sign Up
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
