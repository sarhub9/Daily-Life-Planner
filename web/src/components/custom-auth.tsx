"use client";

import { useSignIn, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

/**
 * Sign-in / sign-up / reset forms that mirror the mobile app: email + password on one step,
 * social buttons under an "or" divider. Compact on phones, larger on PCs.
 */

const clerkError = (err: unknown): string => {
  const e = err as { code?: string; longMessage?: string; message?: string; errors?: { code?: string; longMessage?: string; message?: string }[] } | null;
  const code = e?.errors?.[0]?.code || e?.code;
  const text = e?.errors?.[0]?.longMessage || e?.longMessage || e?.errors?.[0]?.message || e?.message || "";
  if (code === "strategy_for_user_invalid" || /verification strategy is not valid/i.test(text)) {
    return 'This account has no password (it was created with Google/Microsoft/Apple). Use that button below, or tap "Forgot password?" to set a password.';
  }
  return text || "Something went wrong. Please try again.";
};

function Card({ title, subtitle, children }: { title?: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-3.5 rounded-[26px] bg-white px-[18px] pb-[18px] pt-5 shadow-[0_14px_40px_-16px_rgba(180,110,20,0.25)] sm:gap-6 sm:rounded-[36px] sm:px-9 sm:pb-9 sm:pt-10 lg:gap-5 lg:rounded-[36px] lg:px-9 lg:pb-9 lg:pt-10">
      {/* On PC the page header has no logo, so it sits at the top of the card (phones show it above the card) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-auth.png" alt="Daily Life Planner" width={72} height={72} className="mx-auto hidden size-[72px] min-[1000px]:block lg:size-[64px]" />
      <div className="flex flex-col gap-[3px] text-center sm:gap-1.5">
        {title ? (
          <h1 className="text-[1.3rem] font-extrabold leading-tight tracking-tight text-[#14110c] sm:text-[2.1rem] lg:text-[2.1rem]">{title}</h1>
        ) : null}
        <p className="text-[0.8rem] leading-snug text-[#55546a] sm:text-[1.05rem] lg:text-[0.95rem]">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  inputMode,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "email" | "text";
}) {
  return (
    <label className="flex flex-col gap-[5px] sm:gap-2">
      <span className="text-[0.78rem] font-semibold text-[#3d3c52] sm:text-[0.92rem] lg:text-[0.95rem]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        className="h-11 rounded-[14px] border-2 border-[#e9e6ef] bg-[#fdfcfd] px-3.5 text-[0.9rem] text-[#14110c] outline-none transition placeholder:text-[#a9a6b6] focus:border-[#f58a07] focus:bg-white focus:ring-4 focus:ring-[#f58a07]/15 sm:h-14 sm:rounded-[18px] sm:px-4 sm:text-[1rem] lg:h-[52px] lg:rounded-[18px] lg:text-[1rem]"
      />
    </label>
  );
}

function PrimaryButton({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="h-[46px] rounded-[14px] bg-gradient-to-br from-[#ffb12a] to-[#f68a05] text-[0.95rem] font-semibold text-white transition hover:brightness-105 disabled:opacity-60 sm:h-14 sm:rounded-[18px] sm:text-[1.08rem] lg:h-[52px] lg:rounded-[18px] lg:text-[0.95rem]"
    >
      {busy ? "Please wait…" : children}
    </button>
  );
}

function ErrorText({ children }: { children: ReactNode }) {
  return <p className="text-center text-[0.8rem] text-[#d92d20] sm:text-[0.95rem]">{children}</p>;
}

function Footer({ text, href, link }: { text: string; href: string; link: string }) {
  return (
    <p className="text-center text-[0.85rem] text-[#3d3c52] sm:text-[1rem] lg:text-[1rem]">
      {text}{" "}
      <Link href={href} className="font-semibold text-[#f58a07] hover:text-[#d97706]">
        {link}
      </Link>
    </p>
  );
}

const GoogleLogo = () => (
  <svg viewBox="0 0 24 24" className="size-6 sm:size-7" aria-hidden>
    <path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.9a5.05 5.05 0 0 1-2.19 3.31v2.75h3.55c2.08-1.91 3.28-4.73 3.28-8.09Z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.55-2.75c-.98.66-2.24 1.06-3.73 1.06-2.87 0-5.3-1.94-6.17-4.55H2.15v2.84A11 11 0 0 0 12 23Z" />
    <path fill="#FBBC05" d="M5.83 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88l3.68-2.84Z" />
    <path fill="#EA4335" d="M12 5.35c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.15 7.06l3.68 2.84C6.7 7.29 9.13 5.35 12 5.35Z" />
  </svg>
);
const MicrosoftLogo = () => (
  <svg viewBox="0 0 24 24" className="size-6 sm:size-7" aria-hidden>
    <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
    <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
    <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
    <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
  </svg>
);
const AppleLogo = () => (
  <svg viewBox="0 0 24 24" className="size-6 sm:size-7" aria-hidden>
    <path
      fill="#111"
      d="M16.37 12.6c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.89-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.89 2.65 3.24 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.38.82 1.4-.03 2.28-1.27 3.13-2.52.99-1.45 1.4-2.85 1.42-2.92-.03-.01-2.72-1.04-2.75-4.15ZM13.8 4.96c.71-.87 1.2-2.07 1.07-3.27-1.03.04-2.28.69-3.02 1.55-.66.77-1.24 2-1.09 3.18 1.15.09 2.32-.58 3.04-1.46Z"
    />
  </svg>
);

const providers = [
  { strategy: "oauth_google", label: "Google", Logo: GoogleLogo },
  { strategy: "oauth_microsoft", label: "Microsoft", Logo: MicrosoftLogo },
  { strategy: "oauth_apple", label: "Apple", Logo: AppleLogo },
] as const;

type Strategy = (typeof providers)[number]["strategy"];

function Socials({ onPick, busy }: { onPick: (s: Strategy) => void; busy: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-[#e3dfe8]" />
        <span className="text-[0.78rem] text-[#55546a] sm:text-[0.95rem] lg:text-[0.95rem]">or</span>
        <span className="h-px flex-1 bg-[#e3dfe8]" />
      </div>
      <div className="flex gap-3 sm:gap-4">
        {providers.map(({ strategy, label, Logo }) => (
          <button
            key={strategy}
            type="button"
            aria-label={`Continue with ${label}`}
            disabled={busy}
            onClick={() => onPick(strategy)}
            className="flex h-11 flex-1 items-center justify-center rounded-[14px] border-2 border-[#e9e6ef] bg-white transition hover:bg-[#fff4de] disabled:opacity-60 sm:h-14 sm:rounded-[18px] lg:h-[52px] lg:rounded-[18px]"
          >
            <Logo />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Finalize the session and go to the dashboard. */
function useGoToApp() {
  const router = useRouter();
  return ({ decorateUrl }: { decorateUrl: (url: string) => string }) => {
    const url = decorateUrl("/dashboard");
    if (url.startsWith("http")) window.location.href = url;
    else router.push(url);
  };
}

type Factor = "email_code" | "phone_code" | "totp" | "backup_code";

export function CustomSignIn() {
  const { signIn } = useSignIn();
  const go = useGoToApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [factor, setFactor] = useState<Factor>("email_code");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    if (signIn.status === "complete") {
      const { error: e } = await signIn.finalize({ navigate: go });
      if (e) throw e;
      return;
    }
    if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor") {
      const kinds = signIn.supportedSecondFactors.map((f) => f.strategy);
      if (kinds.includes("email_code")) {
        const { error: e } = await signIn.mfa.sendEmailCode();
        if (e) throw e;
        setFactor("email_code");
      } else if (kinds.includes("phone_code")) {
        const { error: e } = await signIn.mfa.sendPhoneCode();
        if (e) throw e;
        setFactor("phone_code");
      } else if (kinds.includes("totp")) setFactor("totp");
      else if (kinds.includes("backup_code")) setFactor("backup_code");
      else throw new Error("This account needs a sign-in step that is not supported here yet.");
      setNeedCode(true);
      return;
    }
    throw new Error(`Additional sign-in step required (${signIn.status}).`);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(clerkError(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    void run(async () => {
      if (!email.trim() || !password) throw new Error("Enter your email and password.");
      const { error: e } = await signIn.password({ emailAddress: email.trim(), password });
      if (e) throw e;
      await finish();
    });
  };

  const verify = (ev: React.FormEvent) => {
    ev.preventDefault();
    void run(async () => {
      const c = code.trim();
      if (!c) throw new Error("Enter the code.");
      const { error: e } =
        factor === "email_code"
          ? await signIn.mfa.verifyEmailCode({ code: c })
          : factor === "phone_code"
            ? await signIn.mfa.verifyPhoneCode({ code: c })
            : factor === "totp"
              ? await signIn.mfa.verifyTOTP({ code: c })
              : await signIn.mfa.verifyBackupCode({ code: c });
      if (e) throw e;
      await finish();
    });
  };

  const social = (strategy: Strategy) =>
    void run(async () => {
      const { error: e } = await signIn.sso({ strategy, redirectUrl: "/dashboard", redirectCallbackUrl: "/sso-callback" });
      if (e) throw e;
    });

  if (needCode) {
    const sub =
      factor === "email_code"
        ? `We sent a verification code to ${email.trim()}.`
        : factor === "phone_code"
          ? "We texted you a verification code."
          : factor === "totp"
            ? "Enter the code from your authenticator app."
            : "Enter one of your backup codes.";
    return (
      <Card title="Check your email" subtitle={sub}>
        <form onSubmit={verify} className="flex flex-col gap-3.5 sm:gap-5">
          <Field label="Verification code" value={code} onChange={setCode} placeholder="123456" inputMode="numeric" autoComplete="one-time-code" />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <PrimaryButton busy={busy}>Verify</PrimaryButton>
        </form>
      </Card>
    );
  }

  return (
    <Card subtitle="Welcome back! Please sign in to continue">
      <form onSubmit={submit} className="flex flex-col gap-3 sm:gap-5">
        <Field label="Email address" type="email" value={email} onChange={setEmail} placeholder="Enter your email address" autoComplete="email" inputMode="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />
        <Link href="/forgot-password" className="self-end text-[0.78rem] font-semibold text-[#f58a07] sm:text-[0.95rem]">
          Forgot password?
        </Link>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <PrimaryButton busy={busy}>Continue</PrimaryButton>
      </form>
      <Socials onPick={social} busy={busy} />
      <Footer text="Don't have an account?" href="/sign-up" link="Sign up" />
    </Card>
  );
}

export function CustomSignUp() {
  const { signUp } = useSignUp();
  const go = useGoToApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(clerkError(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    void run(async () => {
      if (name.trim().length < 2) throw new Error("Enter your name.");
      if (!email.trim()) throw new Error("Enter your email.");
      if (password.length < 8) throw new Error("Password must be at least 8 characters.");
      const [firstName, ...rest] = name.trim().split(/\s+/);
      const { error: e } = await signUp.password({ emailAddress: email.trim(), password, firstName, lastName: rest.join(" ") || undefined });
      if (e) throw e;
      const { error: s } = await signUp.verifications.sendEmailCode();
      if (s) throw s;
      setNeedCode(true);
    });
  };

  const verify = (ev: React.FormEvent) => {
    ev.preventDefault();
    void run(async () => {
      if (!code.trim()) throw new Error("Enter the code we emailed you.");
      const { error: e } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (e) throw e;
      const { error: f } = await signUp.finalize({ navigate: go });
      if (f) throw f;
    });
  };

  const social = (strategy: Strategy) =>
    void run(async () => {
      const { error: e } = await signUp.sso({ strategy, redirectUrl: "/dashboard", redirectCallbackUrl: "/sso-callback" });
      if (e) throw e;
    });

  if (needCode) {
    return (
      <Card title="Verify your email" subtitle={`Enter the code we sent to ${email.trim()}.`}>
        <form onSubmit={verify} className="flex flex-col gap-3.5 sm:gap-5">
          <Field label="Verification code" value={code} onChange={setCode} placeholder="123456" inputMode="numeric" autoComplete="one-time-code" />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <PrimaryButton busy={busy}>Verify &amp; continue</PrimaryButton>
        </form>
      </Card>
    );
  }

  return (
    <Card title="Create your account" subtitle="Welcome! Please fill in the details to get started.">
      <form onSubmit={submit} className="flex flex-col gap-3 sm:gap-5">
        <Field label="Full name" value={name} onChange={setName} placeholder="Enter your name" autoComplete="name" />
        <Field label="Email address" type="email" value={email} onChange={setEmail} placeholder="Enter your email address" autoComplete="email" inputMode="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <div id="clerk-captcha" />
        <PrimaryButton busy={busy}>Continue</PrimaryButton>
      </form>
      <Socials onPick={social} busy={busy} />
      <Footer text="Already have an account?" href="/sign-in" link="Sign in" />
    </Card>
  );
}

type ResetStep = "email" | "code" | "password";

export function CustomForgot() {
  const { signIn } = useSignIn();
  const go = useGoToApp();
  const [step, setStep] = useState<ResetStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (fn: () => Promise<void>) => async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(clerkError(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = run(async () => {
    if (!email.trim()) throw new Error("Enter your email.");
    const { error: e1 } = await signIn.create({ identifier: email.trim() });
    if (e1) throw e1;
    const { error: e2 } = await signIn.resetPasswordEmailCode.sendCode();
    if (e2) throw e2;
    setStep("code");
  });
  const verify = run(async () => {
    if (!code.trim()) throw new Error("Enter the code we emailed you.");
    const { error: e } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (e) throw e;
    setStep("password");
  });
  const submitPassword = run(async () => {
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    const { error: e1 } = await signIn.resetPasswordEmailCode.submitPassword({ password });
    if (e1) throw e1;
    if (signIn.status === "complete") {
      const { error: e2 } = await signIn.finalize({ navigate: go });
      if (e2) throw e2;
    }
  });

  const sub =
    step === "email" ? "We'll email you a reset code." : step === "code" ? `Enter the code sent to ${email.trim()}.` : "Choose a new password.";

  return (
    <Card title="Reset your password" subtitle={sub}>
      <form onSubmit={step === "email" ? sendCode : step === "code" ? verify : submitPassword} className="flex flex-col gap-3.5 sm:gap-5">
        {step === "email" && <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" inputMode="email" />}
        {step === "code" && <Field label="Reset code" value={code} onChange={setCode} placeholder="123456" inputMode="numeric" autoComplete="one-time-code" />}
        {step === "password" && <Field label="New password" type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" />}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <PrimaryButton busy={busy}>{step === "email" ? "Send code" : step === "code" ? "Verify code" : "Save password"}</PrimaryButton>
      </form>
      <Footer text="Remembered it?" href="/sign-in" link="Back to sign in" />
    </Card>
  );
}
