"use client";

import { useEffect, useState } from "react";

/** Full-screen loading visual: logo pops in, pulses with a glowing ring, then the name and a progress bar appear. */
export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#fef7ec]">
      <div className="pointer-events-none absolute -left-32 -top-32 size-80 rounded-full bg-[#fde8c4]" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 size-96 rounded-full bg-[#fdeed4]" />

      <div className="relative flex size-44 items-center justify-center">
        <span className="splash-ring absolute inset-0 rounded-full bg-[#ffb12a]/30" />
        <span className="splash-ring absolute inset-0 rounded-full bg-[#ffb12a]/25 [animation-delay:0.8s]" />
        <span className="splash-spin absolute inset-3 rounded-full border-[3px] border-transparent border-t-[#ff9f1c] border-r-[#ffd27a]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-auth.png"
          alt="Daily Life Planner"
          width={96}
          height={96}
          className="splash-logo relative size-24 drop-shadow-[0_14px_22px_rgba(246,138,5,0.45)]"
        />
      </div>

      <p className="splash-text mt-8 text-[28px] font-extrabold leading-none tracking-tight text-[#14110c]">
        Daily Life <span className="text-[#f58a07]">Planner</span>
      </p>
      <p className="splash-text mt-3 text-[15px] text-[#8a8174] [animation-delay:0.25s]">Plan smarter. Live better.</p>

      <div className="mt-8 h-1.5 w-40 overflow-hidden rounded-full bg-[#f3e4c8]">
        <div className="splash-bar h-full w-1/2 rounded-full bg-[linear-gradient(90deg,#ffc93c,#ff8a05)]" />
      </div>
    </div>
  );
}

/** Shown once per browser session when the app first opens. */
export function Splash() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("splash-seen") === "1";
      sessionStorage.setItem("splash-seen", "1");
    } catch {}
    const t1 = setTimeout(() => setPhase("fade"), seen ? 0 : 1900);
    const t2 = setTimeout(() => setPhase("gone"), seen ? 0 : 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div className={phase === "fade" ? "pointer-events-none opacity-0 transition-opacity duration-500" : ""}>
      <LoadingScreen />
    </div>
  );
}
