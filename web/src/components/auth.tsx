"use client";

import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { useState, type ComponentProps } from "react";

// All sizes here are in the 1536x1024 design space; <AuthStage> scales everything to the screen.

export function AuthInput({
  label,
  icon: Icon,
  type = "text",
  ...rest
}: Omit<ComponentProps<"input">, "className"> & { label: string; icon: LucideIcon }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label className="relative block">
      <Icon size={38} strokeWidth={1.5} className="pointer-events-none absolute left-[26px] top-1/2 -translate-y-1/2 text-[#6b6a80]" />
      <input
        aria-label={label}
        {...rest}
        type={isPw && show ? "text" : type}
        className="h-[77px] w-full rounded-[26px] border-2 border-[#e9e6ef] bg-[#fdfcfd] pl-[94px] pr-[70px] text-[25px] text-ink transition placeholder:text-[#8d8c9c] focus:border-amber-500 focus:bg-white focus:outline-4 focus:outline-amber-500/15"
      />
      {isPw && (
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-[26px] top-1/2 -translate-y-1/2 text-[#6b6a80] transition hover:text-ink"
        >
          {show ? <Eye size={38} strokeWidth={1.5} /> : <EyeOff size={38} strokeWidth={1.5} />}
        </button>
      )}
    </label>
  );
}

export function AuthButton({ children, ...rest }: ComponentProps<"button">) {
  return (
    <button
      {...rest}
      className="flex h-[76px] w-full items-center justify-center gap-4 rounded-[24px] bg-[linear-gradient(90deg,#ffb62e,#ff8a05)] text-[28px] font-semibold text-white transition hover:brightness-105 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
    >
      {children}
    </button>
  );
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="text-center">
      <h1 className="text-[56px] font-extrabold leading-[66px] tracking-tight text-[#14110c]">{title}</h1>
      <p className="mt-[6px] text-[27px] leading-[36px] text-[#55546a]">{subtitle}</p>
    </div>
  );
}

export function SocialButtons() {
  const btn =
    "flex h-[71px] flex-1 items-center justify-center gap-5 rounded-[24px] border-2 border-[#e9e6ef] bg-white text-[25px] text-ink transition hover:bg-amber-100";
  return (
    <div>
      <div className="flex h-6 items-center gap-6 text-[22px] text-[#55546a]">
        <span className="h-px flex-1 bg-[#e3dfe8]" />
        or continue with
        <span className="h-px flex-1 bg-[#e3dfe8]" />
      </div>
      <div className="mt-[25px] flex gap-6">
        <button type="button" className={btn}>
          <svg width="42" height="42" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 10.9z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
          </svg>
          Google
        </button>
        <button type="button" className={btn}>
          <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden fill="#14110c">
            <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" />
          </svg>
          GitHub
        </button>
      </div>
    </div>
  );
}
