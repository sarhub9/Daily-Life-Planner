"use client";

import { Card, Skeleton } from "./ui";

const cardCls =
  "rounded-[28px] border border-line bg-surface p-5 shadow-card sm:p-7";

/** Skeleton placeholders matched to the Dashboard 2x2 + stat-row layout. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 space-y-2.5">
                <Skeleton className="h-3.5 w-20 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
              <Skeleton className="size-10 shrink-0 rounded-2xl" />
            </div>
            <Skeleton className="mt-4 h-2 w-full rounded-full" />
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section className={cardCls}>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-xl" />
              <Skeleton className="h-5 w-36 rounded-full" />
            </div>
            <Skeleton className="h-4 w-24 rounded-full" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl border border-line-soft/70 p-3">
                <Skeleton className="size-5 shrink-0 rounded-full" />
                <Skeleton className="size-9 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-44 rounded-full" />
                  <Skeleton className="h-3 w-28 rounded-full" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </section>

        <section className={cardCls}>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-xl" />
              <Skeleton className="h-5 w-32 rounded-full" />
            </div>
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
          <div className="divide-y divide-line-soft">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-3.5">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48 rounded-full" />
                  <Skeleton className="h-3 w-28 rounded-full" />
                </div>
                <Skeleton className="h-7 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section className={cardCls}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-32 rounded-full" />
                <Skeleton className="h-3 w-20 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
          <Skeleton className="mb-5 h-2 w-full rounded-full" />
          <div className="grid gap-3 min-[440px]:grid-cols-2 sm:gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-2xl" />
            ))}
          </div>
        </section>

        <section className={cardCls}>
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-xl" />
              <Skeleton className="h-5 w-40 rounded-full" />
            </div>
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
          <div className="flex items-center gap-5">
            <Skeleton className="size-[110px] shrink-0 rounded-full" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-5 w-48 rounded-full" />
              <Skeleton className="h-3.5 w-28 rounded-full" />
              <Skeleton className="mt-3 h-2 w-full rounded-full" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Skeleton placeholders for Tasks list or Kanban board view. */
export function TasksSkeleton({ view }: { view: "list" | "board" }) {
  if (view === "board") {
    return (
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading tasks board">
        {Array.from({ length: 4 }).map((_, col) => (
          <div key={col} className="min-h-64 rounded-3xl border border-dashed border-line bg-surface/50 p-3">
            <div className="mb-3 flex items-center justify-between px-1">
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-5 w-7 rounded-full" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((__, idx) => (
                <Card key={idx} className="p-4">
                  <div className="flex items-start gap-3">
                    <Skeleton className="size-6 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4 rounded-full" />
                      <Skeleton className="h-3 w-full rounded-full" />
                      <div className="flex gap-2 pt-1">
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-5 w-14 rounded-full" />
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: 2 }).map((_, grp) => (
        <section key={grp}>
          <Skeleton className="mb-3 h-4 w-28 rounded-full" />
          <div className="grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((__, i) => (
              <Card key={i} className="p-5">
                <div className="flex items-start gap-3.5">
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2.5">
                    <Skeleton className="h-4 w-2/3 rounded-full" />
                    <Skeleton className="h-3 w-5/6 rounded-full" />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Skeleton className="h-6 w-20 rounded-full" />
                      <Skeleton className="h-6 w-16 rounded-full" />
                      <Skeleton className="h-6 w-24 rounded-full" />
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Skeleton placeholders for the Calendar summary + schedule grid. */
export function CalendarSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading calendar">
      <div className="grid gap-5 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="p-6 space-y-2.5">
            <Skeleton className="h-3.5 w-24 rounded-full" />
            <Skeleton className="h-5 w-44 rounded-full" />
            <Skeleton className="h-3.5 w-32 rounded-full" />
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-2">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="ml-2 h-5 w-40 rounded-full" />
          </div>
          <Skeleton className="h-9 w-60 rounded-full" />
        </div>
        <div className="grid grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-8 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Skeleton placeholders for Habits KPI cards + daily checklist + grid. */
export function HabitsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading habits">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className={i === 2 ? "col-span-2 p-5 sm:col-span-1" : "flex items-center gap-4 p-5"}>
            {i < 2 && <Skeleton className="size-[76px] shrink-0 rounded-full" />}
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-3 w-24 rounded-full" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="space-y-3 p-7 lg:col-span-2">
          <Skeleton className="mb-4 h-5 w-36 rounded-full" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl border border-line-soft p-4">
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32 rounded-full" />
                <Skeleton className="h-3 w-20 rounded-full" />
              </div>
              <Skeleton className="size-7 shrink-0 rounded-full" />
            </div>
          ))}
        </Card>
        <Card className="space-y-4 p-7 lg:col-span-3">
          <Skeleton className="h-5 w-44 rounded-full" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-32 rounded-full" />
                <Skeleton className="h-4 w-12 rounded-full" />
              </div>
              <Skeleton className="h-7 w-full rounded-xl" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/** Skeleton placeholders for Goals KPI cards + goal milestone cards. */
export function GoalsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading goals">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className={i === 0 ? "col-span-2 flex items-center gap-5 p-5 sm:col-span-1" : "p-5 space-y-2"}>
            {i === 0 && <Skeleton className="size-[76px] shrink-0 rounded-full" />}
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-7 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-2">
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-16 rounded-full" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-5 w-3/4 rounded-full" />
                <Skeleton className="h-3 w-1/2 rounded-full" />
              </div>
              <Skeleton className="size-16 shrink-0 rounded-full" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
            <div className="space-y-2 pt-1">
              <Skeleton className="h-9 w-full rounded-xl" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Skeleton placeholders for Notes & Journal 3-column workspace. */
export function NotesSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[15rem_20rem_1fr]" aria-busy="true" aria-label="Loading notes">
      <Card className="hidden space-y-2.5 p-5 lg:block">
        <Skeleton className="h-3.5 w-16 rounded-full" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-xl" />
        ))}
      </Card>
      <div className="space-y-3">
        <Skeleton className="h-11 w-full rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="space-y-2 p-4">
            <Skeleton className="h-4 w-3/4 rounded-full" />
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-3 w-1/2 rounded-full" />
          </Card>
        ))}
      </div>
      <Card className="hidden min-h-[24rem] space-y-4 p-7 lg:block">
        <Skeleton className="h-7 w-2/3 rounded-full" />
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </Card>
    </div>
  );
}

/** Skeleton placeholders for Notifications inbox + settings panels. */
export function NotificationsSkeleton() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-5" aria-busy="true" aria-label="Loading notifications">
      <Card className="space-y-3 p-7 lg:col-span-3">
        <Skeleton className="mb-4 h-5 w-32 rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-start gap-4 rounded-2xl border border-line-soft p-5">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-48 rounded-full" />
              <Skeleton className="h-3 w-64 rounded-full" />
            </div>
          </div>
        ))}
      </Card>
      <div className="space-y-6 lg:col-span-2">
        <Card className="space-y-4 p-7">
          <Skeleton className="h-5 w-28 rounded-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-36 rounded-full" />
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/** Skeleton placeholders for Analytics KPIs, bar chart, and distributions. */
export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading analytics">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className={i === 0 ? "col-span-2 flex items-center gap-4 p-5 lg:col-span-1" : "p-5 space-y-2.5"}>
            {i === 0 && <Skeleton className="size-[72px] shrink-0 rounded-full" />}
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-7 w-20 rounded-full" />
              {i > 1 && <Skeleton className="h-2 w-full rounded-full" />}
            </div>
          </Card>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="space-y-5 p-7 lg:col-span-3">
          <Skeleton className="h-5 w-36 rounded-full" />
          <div className="flex h-56 items-end gap-4 pt-6">
            {[65, 85, 50, 90, 72, 60, 80].map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <Skeleton className="w-full rounded-t-xl" style={{ height: `${h}%` }} />
                <Skeleton className="h-3 w-8 rounded-full" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="space-y-4 p-7 lg:col-span-2">
          <Skeleton className="h-5 w-40 rounded-full" />
          <div className="flex items-center gap-5">
            <Skeleton className="size-32 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-3.5 w-full rounded-full" />
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Skeleton placeholders for Admin console metrics, usage chart, and user table. */
export function AdminSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading admin overview">
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="space-y-2.5 p-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="size-7 rounded-xl" />
            </div>
            <Skeleton className="h-8 w-16 rounded-full" />
            <Skeleton className="h-3 w-28 rounded-full" />
          </Card>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-7 lg:col-span-2">
          <Skeleton className="h-5 w-40 rounded-full" />
          <div className="flex h-44 items-end gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-36 flex-1 rounded-full" />
            ))}
          </div>
        </Card>
        <Card className="space-y-4 p-7">
          <Skeleton className="h-5 w-36 rounded-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-2.5 w-full rounded-full" />
            </div>
          ))}
        </Card>
      </div>
      <Card className="space-y-3 p-7">
        <Skeleton className="mb-3 h-5 w-32 rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-line-soft py-3 last:border-b-0">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-3 w-52 rounded-full" />
            </div>
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
        ))}
      </Card>
    </div>
  );
}

/** Skeleton rows for active device sessions in Settings. */
export function SessionsSkeleton() {
  return (
    <ul className="space-y-4" aria-busy="true" aria-label="Loading sessions">
      {Array.from({ length: 2 }).map((_, i) => (
        <li key={i} className="flex items-center gap-4">
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-3 w-48 rounded-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </li>
      ))}
    </ul>
  );
}
