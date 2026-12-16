"use client";

import { ChartNoAxesColumn, Check, Star } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const W = 1536;
const H = 1024;

const points = [
  { icon: Check, text: "Stay organized", fill: false },
  { icon: ChartNoAxesColumn, text: "Track your progress", fill: false },
  { icon: Star, text: "Achieve your goals", fill: true },
];

function AuthLogo({ size }: { size: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/logo-auth.png" alt="" width={size} height={size} className="shrink-0" />;
}

function Illustration({ className = "absolute left-[70px] top-[610px]" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 -60 640 360" width="660" height="371" className={className}>
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffbd3a" />
          <stop offset="1" stopColor="#f58a07" />
        </linearGradient>
        <linearGradient id="leafB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7fb856" />
          <stop offset="1" stopColor="#3d8a3a" />
        </linearGradient>
        <linearGradient id="pot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff9ee" />
          <stop offset="1" stopColor="#f0dcc0" />
        </linearGradient>
        <linearGradient id="leafA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9bc96b" />
          <stop offset="1" stopColor="#4f9a3f" />
        </linearGradient>
      </defs>
      <ellipse cx="320" cy="268" rx="300" ry="26" fill="#fde3b0" />
      <g stroke="#ffb02e" strokeWidth="7" strokeLinecap="round">
        <path d="M34 120l30 18M70 84l12 30M28 160h32" />
      </g>
      <g transform="rotate(-8 130 190)">
        <path d="M58 250L84 120h170l-14 130Z" fill="#f7a53a" />
        <rect x="76" y="112" width="180" height="140" rx="14" fill="#fffaf2" />
        <path d="M76 126a14 14 0 0 1 14-14h152a14 14 0 0 1 14 14v18H76Z" fill="#ffe3a8" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={100 + i * 42} y="92" width="12" height="34" rx="6" fill="#ffd270" stroke="#f5a623" strokeWidth="3" />
        ))}
        <g fill="#fbe9cf">
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={92 + c * 54} y={158 + r * 28} width="42" height="20" rx="6" />),
          )}
        </g>
        <g fill="none" stroke="#ff9f1c" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M202 164l8 8 16-18" />
          <path d="M104 192l7 7 14-15" />
        </g>
      </g>
      <circle cx="320" cy="170" r="96" fill="url(#ring)" />
      <circle cx="320" cy="170" r="78" fill="#fff8ec" />
      <g stroke="#2a2420" strokeWidth="5" strokeLinecap="round">
        <path d="M320 108v12M320 220v12M258 170h12M370 170h12" />
        <path d="M320 170l-30-22" strokeWidth="8" />
        <path d="M320 170l32-26" strokeWidth="6" />
      </g>
      <circle cx="320" cy="170" r="8" fill="#2a2420" />
      {/* plant */}
      <g>
        <path d="M514 168C520 110 540 60 580 20C600 70 580 130 514 168Z" fill="url(#leafB)" />
        <path d="M512 166C470 150 440 110 440 62C490 76 516 118 512 166Z" fill="url(#leafA)" />
        <path d="M516 166C468 120 462 36 500 -36C540 20 548 110 516 166Z" fill="url(#leafA)" />
        <path d="M522 166C522 92 566 32 626 14C634 82 590 140 522 166Z" fill="url(#leafB)" />
        <path d="M526 170C560 122 604 118 630 136C610 172 566 186 526 170Z" fill="url(#leafA)" />
        <g fill="none" stroke="#d6efb4" strokeWidth="2.5" strokeLinecap="round" opacity=".7">
          <path d="M514 160C500 100 498 40 500 -20" />
          <path d="M524 160C550 100 590 50 618 24" />
          <path d="M512 160C490 130 468 100 452 74" />
        </g>
        <path d="M466 164h104l-6 6c-2 40-8 66-16 86h-60c-8-20-14-46-16-86Z" fill="url(#pot)" />
        <rect x="462" y="158" width="112" height="16" rx="8" fill="#fffaf1" />
      </g>
    </svg>
  );
}

function Card({
  children,
  width = 678,
  compact = false,
  minHeight = 843,
}: {
  children: ReactNode;
  width?: number;
  compact?: boolean;
  minHeight?: number;
}) {
  return (
    <div
      className={`rounded-[48px] bg-white shadow-[0_30px_80px_-30px_rgba(180,110,20,0.22)] ${
        compact ? "px-[40px] pb-[44px] pt-[52px]" : "px-[48px] pb-[42px] pt-[71px]"
      }`}
      style={{ width, minHeight: compact ? undefined : minHeight }}
    >
      {children}
    </div>
  );
}

export function AuthStage({
  children,
  panelSize = "default",
  barePanel = false,
}: {
  children: ReactNode;
  panelSize?: "default" | "large";
  /** When true, skip the outer white card (e.g. Clerk brings its own). */
  barePanel?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const wide = size.w >= 1000;
  const scale = wide ? Math.min(size.w / W, size.h / H) : Math.min(0.62, Math.max(0.45, size.w / 720));
  const designCardW = barePanel ? 520 : panelSize === "large" ? 748 : 678;
  const designCardLeft = barePanel ? 920 : panelSize === "large" ? 752 : 772;
  const designCardTop = barePanel ? 95 : 72;
  const cardW = Math.min(designCardW, Math.round((size.w - 32) / scale));

  return (
    <div ref={ref} className={`fixed inset-0 bg-[#fef7ec] ${wide ? "overflow-hidden" : "overflow-y-auto overflow-x-hidden"}`}>
      {size.w > 0 && wide && (
        <div
          className="absolute left-1/2 top-1/2"
          style={{ width: W, height: H, transform: `translate(-50%,-50%) scale(${scale})` }}
        >
          {/* background shapes (card layout only; the centred layout draws its own) */}
          {!barePanel && (
            <>
              <div className="absolute -left-[260px] -top-[260px] size-[430px] rounded-full bg-[#fde8c4]" />
              <div className="absolute -right-[220px] -top-[180px] size-[420px] rounded-full bg-[#fdeed4]" />
              <div className="absolute -right-[280px] top-[700px] size-[560px] rounded-full bg-[#fde6bf]/80" />
              <div className="absolute -bottom-[360px] left-[520px] size-[900px] rounded-full bg-[#fdeed4]" />
            </>
          )}

          {!barePanel && (
            <>
          {/* logo */}
          <div className="absolute left-[124px] top-[97px] flex items-center gap-[22px]">
            <AuthLogo size={113} />
            <div className="text-[46px] font-extrabold leading-[43px] tracking-tight">
              <span className="block text-[#14110c]">Daily Life</span>
              <span className="block text-[#f58a07]">Planner</span>
            </div>
          </div>

          <h2 className="absolute left-[124px] top-[261px] text-[70px] font-extrabold leading-[71px] tracking-tight text-[#14110c]">
            Plan Smarter.
            <br />
            <span className="text-[#f58a07]">Live Better.</span>
          </h2>
          <p className="absolute left-[126px] top-[424px] w-[480px] text-[27px] leading-[38px] text-[#55546a]">
            Organize your tasks, track your goals and make every day count.
          </p>

          {points.map((p, i) => (
            <div key={p.text} className="absolute left-[127px] flex items-center" style={{ top: 528 + i * 67.5 }}>
              <span className="flex size-[66px] items-center justify-center rounded-full bg-[#fdebd0] text-[#f58a07]">
                <p.icon size={34} strokeWidth={p.fill ? 2 : 3.4} fill={p.fill ? "currentColor" : "none"} />
              </span>
              <span className="ml-[31px] text-[25px] text-[#3d3c52]">{p.text}</span>
            </div>
          ))}

          <Illustration />
            </>
          )}

          {!barePanel && (
            <div className="absolute" style={{ left: designCardLeft, top: designCardTop }}>
              <Card width={designCardW} minHeight={panelSize === "large" ? 900 : 843}>
                {children}
              </Card>
            </div>
          )}
        </div>
      )}

      {size.w > 0 && wide && barePanel && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-[10vmin] -top-[10vmin] size-[46vmin] rounded-full bg-[#fde8c4]" />
          <div className="absolute -right-[12vmin] top-[4vmin] size-[42vmin] rounded-full bg-[#fdeed4]" />
          <div className="absolute -bottom-[18vmin] -left-[8vmin] size-[54vmin] rounded-full bg-[#fdeed4]" />
          <div className="absolute -bottom-[14vmin] -right-[10vmin] size-[50vmin] rounded-full bg-[#fde6bf]/80" />
        </div>
      )}

      {/* PC: form on the left, branding text right beside it, the pair centred on screen */}
      {size.w > 0 && wide && barePanel && (
        <div className="absolute inset-0 flex items-center justify-center overflow-auto">
          <div
            className="flex shrink-0 items-center gap-14"
            style={{ zoom: Math.min(1.3, (size.w - 64) / 1020, (size.h - 48) / 800) }}
          >
            <div className="w-[480px] shrink-0">{children}</div>
            <div className="w-[440px] shrink-0">
              <h2 className="text-[52px] font-extrabold leading-[56px] tracking-tight text-[#14110c]">
                Plan Smarter.
                <br />
                <span className="text-[#f58a07]">Live Better.</span>
              </h2>
              <p className="mt-5 max-w-[420px] text-[19px] leading-[28px] text-[#55546a]">
                Organize your tasks, track your goals and make every day count.
              </p>
              <div className="mt-6 flex flex-col gap-3">
                {points.map((p) => (
                  <div key={p.text} className="flex items-center">
                    <span className="flex size-[44px] items-center justify-center rounded-full bg-[#fdebd0] text-[#f58a07]">
                      <p.icon size={22} strokeWidth={p.fill ? 2 : 3.4} fill={p.fill ? "currentColor" : "none"} />
                    </span>
                    <span className="ml-4 text-[18px] text-[#3d3c52]">{p.text}</span>
                  </div>
                ))}
              </div>
              <Illustration className="mt-3 -ml-3 h-auto w-[340px]" />
            </div>
          </div>
        </div>
      )}

      {size.w > 0 && !wide && (
        <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-4 py-8">
          <div className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-[#fde8c4]" />
          <div className="pointer-events-none absolute -right-28 top-40 size-60 rounded-full bg-[#fdeed4]" />
          <div className="relative mb-6 flex flex-col items-center text-center">
            <AuthLogo size={72} />
            <span className="mt-3 text-[26px] font-extrabold leading-tight text-[#14110c]">
              Daily Life <span className="text-[#f58a07]">Planner</span>
            </span>
            <span className="mt-1 text-[14px] text-[#55546a]">Plan smarter. Live better.</span>
          </div>
          <div
            className="relative w-full max-w-[min(100%,28rem)]"
            style={barePanel ? undefined : { zoom: scale }}
          >
            {barePanel ? children : (
              <Card width={cardW} compact>
                {children}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
