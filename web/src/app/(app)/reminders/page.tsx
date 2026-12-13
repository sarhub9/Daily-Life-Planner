"use client";

import { AlarmClock, Clock, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotificationsSkeleton } from "@/components/skeletons";
import { Badge, Card, IconButton, PageHeader, SectionTitle } from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import type { AppNotification } from "@/lib/types";

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function RemindersPage() {
  const { dbReady } = useAuth();
  const { data, loading } = useCachedQuery<{ notifications: AppNotification[] }>(
    "/api/notifications",
    dbReady,
    { notifications: [] },
  );

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const all = (dbReady ? data.notifications : []).filter((n) => n.kind === "reminder");
    const when = (n: AppNotification) =>
      new Date(n.snoozedUntil || n.scheduledFor || 0).getTime();
    return {
      upcoming: all.filter((n) => when(n) > now).sort((a, b) => when(a) - when(b)),
      past: all.filter((n) => when(n) <= now).sort((a, b) => when(b) - when(a)),
    };
  }, [data, dbReady]);

  const remove = async (id: string) => {
    mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
    await apiFetch(`/api/notifications/${id}`, { method: "DELETE" }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };

  const row = (n: AppNotification, isUpcoming: boolean) => (
    <li
      key={n.id}
      className="flex items-center gap-3 rounded-2xl border border-line bg-[var(--glass)] p-3 backdrop-blur-lg sm:gap-4 sm:p-4"
    >
      <span className="flex size-9 shrink-0 sm:size-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
        <AlarmClock size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-bold">{n.title}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <Clock size={13} className="shrink-0" />
          {n.snoozedUntil || n.scheduledFor ? fmtWhen((n.snoozedUntil || n.scheduledFor)!) : n.time}
          {n.body && n.body !== "Reminder" ? ` · ${n.body}` : ""}
        </p>
      </div>
      {n.snoozedUntil && isUpcoming && <Badge tone="amber">Snoozed</Badge>}
      <IconButton label="Delete reminder" onClick={() => void remove(n.id)}>
        <Trash2 size={18} />
      </IconButton>
    </li>
  );

  return (
    <>
      <PageHeader
        eyebrow="Never miss a thing"
        title="Reminders"
        description="Everything you've asked to be reminded about. Add new ones from Quick Add."
      />

      {loading ? (
        <NotificationsSkeleton />
      ) : (
        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
          <Card className="p-4 sm:p-7">
            <SectionTitle title={`Upcoming · ${upcoming.length}`} />
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No upcoming reminders.</p>
            ) : (
              <ul className="space-y-2.5">{upcoming.map((n) => row(n, true))}</ul>
            )}
          </Card>
          <Card className="p-4 sm:p-7">
            <SectionTitle title={`Past · ${past.length}`} />
            {past.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Nothing here yet.</p>
            ) : (
              <ul className="space-y-2.5">{past.map((n) => row(n, false))}</ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
