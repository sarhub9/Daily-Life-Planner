"use client";

import {
  ArrowRight,
  CalendarDays,
  Check,
  ChartNoAxesColumn,
  CircleCheck,
  Clock,
  Dumbbell,
  Flame,
  MapPin,
  Phone,
  Play,
  Star,
  Target,
  UtensilsCrossed,
  Video,
  Zap,
  ArrowUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { ClientOnly } from "@/components/client-only";
import { DashboardSkeleton } from "@/components/skeletons";
import { cn } from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { getCached, invalidateCache, mutateCache, revalidateKey, setCached, useCachedQuery } from "@/lib/data-cache";
import { dueLabel, fmtHour, greeting } from "@/lib/date";
import { events as mockEvents, goals as mockGoals, habits as mockHabits, tasks as seedTasks } from "@/lib/mock";
import type { CalendarEvent, Goal, Habit, Task } from "@/lib/types";

const card = "rounded-[24px] border border-line bg-surface p-4 shadow-card sm:rounded-[28px] sm:p-6";

function ViewAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-amber-600 sm:text-[14px] transition hover:text-amber-700">
      {children} <ArrowRight size={16} strokeWidth={2.4} />
    </Link>
  );
}

function useIsNight() {
  const [night, setNight] = useState(false);
  useEffect(() => {
    const h = new Date().getHours();
    const forced = new URLSearchParams(window.location.search).get("night") === "1";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNight(forced || h >= 18 || h < 5);
  }, []);
  return night;
}

/** Covers the sun baked into the banner art and draws a moon + stars in its place (image space 396x139). */
function MoonOverlay() {
  return (
    <svg aria-hidden viewBox="0 0 396 139" className="pointer-events-none absolute inset-0 h-full w-full">
      <defs>
        <radialGradient id="sunPatch">
          <stop offset="0" stopColor="rgb(254,235,203)" />
          <stop offset="0.78" stopColor="rgb(254,235,203)" />
          <stop offset="1" stopColor="rgb(254,235,203)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moonGlow">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity=".7" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        <mask id="crescent">
          <rect width="396" height="139" fill="black" />
          <circle cx="91" cy="51" r="30" fill="white" />
          <circle cx="104" cy="44" r="26" fill="black" />
        </mask>
      </defs>
      <circle cx="91" cy="51" r="50" fill="url(#sunPatch)" />
      <circle cx="91" cy="51" r="46" fill="url(#moonGlow)" />
      <circle cx="91" cy="51" r="30" fill="#ffc94d" mask="url(#crescent)" />
      <g fill="#ffb21f">
        <path d="M140 24l2.2 5.3 5.3 2.2-5.3 2.2-2.2 5.3-2.2-5.3-5.3-2.2 5.3-2.2z" />
        <path d="M52 20l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z" />
        <circle cx="132" cy="78" r="2" />
        <circle cx="60" cy="86" r="1.8" />
      </g>
    </svg>
  );
}

function Hero({ firstName }: { firstName: string }) {
  const night = useIsNight();
  return (
    <section className="hero-card relative overflow-hidden rounded-[24px] border border-line/40 px-5 py-6 shadow-card sm:rounded-[28px] sm:px-9 sm:py-8">
      <div className="relative z-10">
        <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-ink min-[400px]:text-[28px] sm:text-[40px]">
          {greeting()}, {firstName}!
        </h1>
        <p className="mt-1 text-[14px] font-medium text-ink min-[400px]:text-[16px] sm:text-[19px]">
          You&apos;re on track. Keep going!
        </p>
      </div>
      <div className="pointer-events-none relative -mx-5 -mb-6 mt-4 sm:absolute sm:bottom-0 sm:right-0 sm:m-0 sm:h-full sm:max-w-[60%] sm:[mask-image:linear-gradient(to_right,transparent,#000_22%)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/hero-art.png"
          alt=""
          aria-hidden
          className="block w-full max-w-none sm:h-full sm:w-auto sm:object-cover sm:object-right"
        />
        {night && <MoonOverlay />}
      </div>
    </section>
  );
}

function StatCard({ icon, value, label, bar }: { icon: ReactNode; value: string; label: string; bar?: number }) {
  return (
    <div className="flex items-center gap-2 rounded-[18px] border border-line bg-surface px-2.5 py-3 shadow-card sm:gap-4 sm:rounded-[24px] sm:px-5 sm:py-5">
      <span className="stat-icon flex size-8 shrink-0 items-center justify-center rounded-full text-amber-500 max-sm:[&_svg]:size-4 sm:size-14">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-extrabold leading-none tracking-tight sm:text-[26px]">{value}</p>
        <p className="mt-1 text-[11.5px] text-muted sm:mt-1.5 sm:text-[15px]">{label}</p>
        {bar !== undefined && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#f3ece0]">
            <div className="h-full rounded-full gradient-yellow" style={{ width: `${bar}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

const eventIcon = (title: string): { icon: LucideIcon; cls: string } => {
  const t = title.toLowerCase();
  if (/standup|meet|sync/.test(t)) return { icon: Video, cls: "text-[#4b8df8]" };
  if (/deep work|focus/.test(t)) return { icon: Play, cls: "text-amber-500 fill-amber-500" };
  if (/lunch|dinner|coffee/.test(t)) return { icon: UtensilsCrossed, cls: "text-ink-2" };
  if (/call/.test(t)) return { icon: Phone, cls: "text-ink-2" };
  if (/gym|workout/.test(t)) return { icon: Dumbbell, cls: "text-ink-2" };
  return { icon: CalendarDays, cls: "text-amber-500" };
};

const prio = {
  urgent: { label: "Urgent", cls: "bg-[#ffe3e1] text-[#e5392f]", icon: Zap },
  high: { label: "High", cls: "bg-[#ffe9c7] text-[#e07a00]", icon: ArrowUp },
  medium: { label: "Medium", cls: "bg-[#ffecc2] text-[#c47a00]", icon: CalendarDays },
  low: { label: "Low", cls: "bg-[#f1eeea] text-ink-2", icon: null },
} as const;

interface DashboardPayload {
  tasks: Task[];
  events: CalendarEvent[];
  habits: Habit[];
  goals: Goal[];
}

const emptyDashboard: DashboardPayload = { tasks: [], events: [], habits: [], goals: [] };
const mockDashboard: DashboardPayload = { tasks: seedTasks, events: mockEvents, habits: mockHabits, goals: mockGoals };

function Dashboard() {
  const { user, dbReady } = useAuth();
  const [fallbackState, setFallbackState] = useState<DashboardPayload>(mockDashboard);

  const seedSubCaches = useCallback((d: DashboardPayload) => {
    if (!getCached("/api/tasks")) setCached("/api/tasks", { tasks: d.tasks }, false);
    if (!getCached("/api/events")) setCached("/api/events", { events: d.events }, false);
    if (!getCached("/api/habits")) setCached("/api/habits", { habits: d.habits }, false);
    if (!getCached("/api/goals")) setCached("/api/goals", { goals: d.goals }, false);
  }, []);

  const { data, loading } = useCachedQuery<DashboardPayload>(
    "/api/dashboard",
    dbReady,
    dbReady ? emptyDashboard : fallbackState,
    seedSubCaches,
  );

  const tasks = dbReady ? data.tasks : fallbackState.tasks;
  const habitState = dbReady ? data.habits : fallbackState.habits;
  const eventState = dbReady ? data.events : fallbackState.events;
  const goalState = dbReady ? data.goals : fallbackState.goals;

  const todayTasks = tasks.filter((t) => t.dueOffset <= 0);
  const doneCount = todayTasks.filter((t) => t.status === "done").length;
  const habitsDone = habitState.filter((h) => h.doneToday).length;
  const topStreak = habitState.length ? Math.max(...habitState.map((h) => h.streak)) : 0;
  const todays = eventState.filter((e) => e.dayOffset === 0).sort((a, b) => a.start - b.start);
  const priority = tasks
    .filter((t) => t.status !== "done" && t.dueOffset <= 3)
    .sort((a, b) => a.dueOffset - b.dueOffset)
    .slice(0, 5);
  const goal = goalState[0];
  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;

  const toggleTask = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextStatus = target.status === "done" ? "todo" : "done";
    if (!dbReady) {
      setFallbackState((s) => ({
        ...s,
        tasks: s.tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
      }));
      return;
    }
    mutateCache<DashboardPayload>("/api/dashboard", (prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
    }));
    mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
    }));
    try {
      await apiFetch(`/api/tasks/${id}`, { method: "PATCH", json: { status: nextStatus } });
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/dashboard", true);
      void revalidateKey("/api/tasks", true);
    }
  };
  const toggleHabit = async (id: string) => {
    if (!dbReady) {
      setFallbackState((s) => ({
        ...s,
        habits: s.habits.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)),
      }));
      return;
    }
    mutateCache<DashboardPayload>("/api/dashboard", (prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)),
    }));
    mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
      habits: prev.habits.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)),
    }));
    try {
      const res = await apiFetch<{ habit: Habit }>(`/api/habits/${id}/toggle`, { method: "POST" });
      if (res?.habit) {
        mutateCache<DashboardPayload>("/api/dashboard", (prev) => ({
          ...prev,
          habits: prev.habits.map((h) => (h.id === id ? res.habit : h)),
        }));
        mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
          habits: prev.habits.map((h) => (h.id === id ? res.habit : h)),
        }));
      }
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/dashboard", true);
      void revalidateKey("/api/habits", true);
    }
  };

  const R = 50;
  const C = 2 * Math.PI * R;

  return (
    <div className="space-y-4 sm:space-y-6">
      <Hero firstName={user.first} />

      {loading ? (
        <DashboardSkeleton />
      ) : (
      <>
      <section className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
        <StatCard
          icon={<Check size={28} strokeWidth={3.2} />}
          value={loading ? "—" : `${doneCount} of ${todayTasks.length}`}
          label={todayTasks.length > 0 && doneCount === todayTasks.length ? "Completed today" : "Due today"}
          bar={todayTasks.length ? (doneCount / todayTasks.length) * 100 : 0}
        />
        <StatCard icon={<Flame size={28} fill="currentColor" />} value={loading ? "—" : `${topStreak} ${topStreak === 1 ? "day" : "days"}`} label="Best streak" />
        <StatCard
          icon={<ChartNoAxesColumn size={28} strokeWidth={3.4} />}
          value={loading ? "—" : `${habitsDone} / ${habitState.length}`}
          label="Habits today"
        />
        <StatCard icon={<Star size={28} fill="currentColor" />} value="On track" label="Daily goal" />
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {/* schedule */}
        <section className={card}>
          <div className="mb-4 flex items-center justify-between gap-2 sm:mb-5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <CalendarDays className="size-6 text-amber-500 sm:size-8" strokeWidth={2.2} />
              <h2 className="text-[16px] font-bold tracking-tight sm:text-[22px]">Today&apos;s Schedule</h2>
            </div>
            <ViewAll href="/calendar">View Calendar</ViewAll>
          </div>
          <ol className="relative space-y-2.5 sm:space-y-3">
            <span aria-hidden className="absolute bottom-6 left-[8px] top-6 w-0.5 bg-[#fcd9a0] sm:left-[10px]" />
            {todays.map((e) => {
              const past = e.end <= nowHour;
              const current = e.start <= nowHour && nowHour < e.end;
              const soon = !past && !current && e.type === "meeting";
              const { icon: Icon, cls } = eventIcon(e.title);
              const statusBadge = (
                <>
                    {past && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d9f3df] px-2.5 py-1 text-[12.5px] font-semibold sm:px-3.5 sm:py-1.5 sm:text-[14px] text-[#1b8a46]">
                        <CircleCheck size={16} fill="#2fb560" className="text-white" /> Done
                      </span>
                    )}
                    {current && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffdf8f] px-2.5 py-1 text-[12.5px] font-semibold sm:px-3.5 sm:py-1.5 sm:text-[14px] text-[#b36b00]">
                        <span className="flex size-[18px] items-center justify-center rounded-full bg-amber-500">
                          <Play size={9} fill="white" className="text-white" />
                        </span>
                        Now
                      </span>
                    )}
                    {soon && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe0dd] px-2.5 py-1 text-[12.5px] font-semibold sm:px-3.5 sm:py-1.5 sm:text-[14px] text-[#e5392f]">
                        <Clock size={16} className="rounded-full bg-[#ef4444] p-[3px] text-white" /> Soon
                      </span>
                    )}
                </>
              );
              return (
                <li key={e.id} className="relative flex items-center gap-2.5 sm:gap-4">
                  <span
                    aria-hidden
                    className={cn(
                      "relative z-10 size-[18px] shrink-0 rounded-full border-[3px] sm:size-[22px] border-amber-500 bg-white",
                      current && "bg-amber-500 ring-4 ring-white",
                    )}
                  />
                  <div
                    className={cn(
                      "flex min-h-[54px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-3 py-2.5 sm:min-h-[72px] sm:gap-4 sm:px-5 sm:py-3",
                      current ? "border border-[#fbd593] bg-[#fff1d6]" : "bg-[#f7f4f0]",
                    )}
                  >
                    <Icon className={cn("size-5 shrink-0 sm:size-[30px]", cls)} strokeWidth={2} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] text-ink-2 sm:text-[14px]">
                        {fmtHour(e.start).replace(":00", "")} – {fmtHour(e.end).replace(":00", "")}
                      </p>
                      <p className="truncate text-[12px] font-semibold leading-snug sm:text-[16px]">{e.title}</p>
                      <div className="mt-1.5 min-[420px]:hidden">{statusBadge}</div>
                      {e.location && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] sm:text-[13.5px] text-muted">
                          {e.location === "Zoom" ? <Video size={13} fill="currentColor" /> : <MapPin size={14} fill="currentColor" />}
                          {e.location}
                        </p>
                      )}
                    </div>
                    <div className="hidden shrink-0 min-[420px]:block">{statusBadge}</div>
                  </div>
                </li>
              );
            })}
            {todays.length === 0 && <li className="py-8 text-center text-muted">Nothing scheduled today.</li>}
          </ol>
        </section>

        {/* priority tasks */}
        <section className={card}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#ffb12a,#f68a05)] text-white max-sm:size-8">
                <Check size={22} strokeWidth={3.2} />
              </span>
              <h2 className="text-[16px] font-bold tracking-tight sm:text-[22px]">Priority Tasks</h2>
            </div>
            <ViewAll href="/tasks">View All</ViewAll>
          </div>
          <ul className="divide-y divide-line">
            {priority.map((t) => {
              const p = prio[t.priority];
              return (
                <li key={t.id} className="flex items-center gap-3 py-2.5 sm:gap-4 sm:py-4">
                  <button
                    role="checkbox"
                    aria-checked={t.status === "done"}
                    aria-label={`Complete ${t.title}`}
                    onClick={() => toggleTask(t.id)}
                    className="size-6 shrink-0 rounded-full border-2 border-[#e2dcd3] sm:size-9 bg-white transition hover:border-amber-500"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium sm:text-[16px]">{t.title}</p>
                    <p className="truncate text-[13px] text-muted sm:text-[13.5px]">
                      {t.category} <span className="text-[#ef4444]">•</span>{" "}
                      <span className={t.dueOffset < 0 ? "text-[#ef4444]" : undefined}>{dueLabel(t.dueOffset)}</span>
                    </p>
                  </div>
                  <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold sm:px-4 sm:py-2 sm:text-[14px]", p.cls)}>
                    {p.icon && <p.icon size={15} fill="currentColor" strokeWidth={2} />}
                    {p.label}
                  </span>
                </li>
              );
            })}
            {priority.length === 0 && <li className="py-8 text-center text-muted">All caught up</li>}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {/* habits */}
        <section className={card}>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Flame className="size-7 text-amber-500 sm:size-10" fill="currentColor" strokeWidth={1.5} />
              <div>
                <h2 className="text-[16px] font-bold leading-tight tracking-tight sm:text-[22px]">Habits Today</h2>
                <p className="text-[12px] sm:text-[14.5px] text-ink-2">
                  {habitsDone} of {habitState.length} done
                </p>
              </div>
            </div>
            <ViewAll href="/habits">View All</ViewAll>
          </div>
          <div className="mb-5 mt-4 h-2 overflow-hidden rounded-full bg-[#f3ece0]">
            <div className="h-full rounded-full gradient-yellow" style={{ width: `${habitState.length ? (habitsDone / habitState.length) * 100 : 0}%` }} />
          </div>
          <div className="grid gap-3 min-[440px]:grid-cols-2 sm:gap-4">
            {habitState.slice(0, 4).map((h) => (
              <button
                key={h.id}
                onClick={() => toggleHabit(h.id)}
                aria-pressed={h.doneToday}
                className={cn(
                  "flex min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-[12px] font-medium transition sm:gap-4 sm:px-5 sm:py-4 sm:text-[15px]",
                  h.doneToday ? "bg-[#fff0d2]" : "bg-[#f7f4f0] hover:bg-[#f1ece5]",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full",
                    h.doneToday ? "bg-amber-500 text-white" : "border-2 border-[#d9d3ca] bg-white",
                  )}
                >
                  {h.doneToday && <Check size={18} strokeWidth={3.4} />}
                </span>
                <span className="truncate">{h.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* goals */}
        <section className={card}>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Target className="size-6 text-amber-500 sm:size-[38px]" strokeWidth={2.2} />
              <h2 className="text-[16px] font-bold tracking-tight sm:text-[22px]">Goals in Progress</h2>
            </div>
            <ViewAll href="/goals">View All</ViewAll>
          </div>
          {goal ? (
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="relative size-[100px] shrink-0 sm:size-[124px]">
              <svg viewBox="0 0 124 124" className="-rotate-90">
                <defs>
                  <linearGradient id="gr" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ffc93c" />
                    <stop offset="1" stopColor="#f68a05" />
                  </linearGradient>
                </defs>
                <circle cx="62" cy="62" r={R} fill="none" stroke="#fde9c9" strokeWidth="12" />
                <circle
                  cx="62"
                  cy="62"
                  r={R}
                  fill="none"
                  stroke="url(#gr)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C - (C * goal.progress) / 100}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[18px] font-extrabold sm:text-[28px]">{goal.progress}%</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold leading-snug sm:text-[19px]">{goal.title}</p>
              <p className="mt-1 text-[12px] sm:text-[14.5px] text-ink-2">Due {goal.deadline}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#f3ece0]">
                <div className="h-full rounded-full gradient-yellow" style={{ width: `${goal.progress}%` }} />
              </div>
            </div>
          </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted">No goals yet.</p>
          )}
        </section>
      </div>
      </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <ClientOnly>
      <Dashboard />
    </ClientOnly>
  );
}
