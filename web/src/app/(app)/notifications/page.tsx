"use client";

import { pickIconColor } from "@/lib/color";
import { AlarmClock, Bell, CheckCheck, Flame, ListChecks, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotificationsSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import { Button, Card, cn, IconChip, PageHeader, SectionTitle } from "@/components/ui";
import { useVisibleNotifications } from "@/lib/notifications";
import { notifications as seed } from "@/lib/mock";
import type { AppNotification } from "@/lib/types";

const kindIcon = { reminder: AlarmClock, task: ListChecks, habit: Flame, system: Bell } as const;

interface NotificationsPayload {
  notifications: AppNotification[];
  preferences: Record<string, unknown>;
}

export default function NotificationsPage() {
  const { dbReady } = useAuth();
  const [fallbackItems, setFallbackItems] = useState<AppNotification[]>(seed);
  const { data, loading } = useCachedQuery<NotificationsPayload>(
    "/api/notifications",
    dbReady,
    dbReady ? { notifications: [], preferences: {} } : { notifications: fallbackItems, preferences: {} },
  );
  const allItems = dbReady ? data.notifications : fallbackItems;
  const items = useVisibleNotifications(allItems);
  const [snooze, setSnooze] = useState<string | null>(null);
  const unread = items.filter((i) => i.unread).length;

  const markAllRead = async () => {
    if (!dbReady) {
      setFallbackItems((is) => is.map((i) => ({ ...i, unread: false })));
      return;
    }
    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.map((i) => ({ ...i, unread: false })),
    }));
    try {
      await apiFetch("/api/notifications/read-all", { method: "POST" });
    } catch {
      void revalidateKey("/api/notifications", true);
    }
  };

  const snoozeItem = async (id: string, label: string) => {
    setSnooze(id + label);
    const mins = label === "10 min" ? 10 : label === "1 hour" ? 60 : 1440;
    const until = new Date(Date.now() + mins * 60_000).toISOString();
    if (!dbReady) {
      setFallbackItems((is) => is.map((i) => (i.id === id ? { ...i, unread: true, snoozedUntil: until } : i)));
      return;
    }
    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.map((i) => (i.id === id ? { ...i, unread: true, snoozedUntil: until } : i)),
    }));
    await apiFetch(`/api/notifications/${id}`, {
      method: "PATCH",
      json: { snoozeMinutes: mins },
    }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };

  const markRead = async (id: string) => {
    if (!dbReady) {
      setFallbackItems((is) => is.map((i) => (i.id === id ? { ...i, unread: false } : i)));
      return;
    }
    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.map((i) => (i.id === id ? { ...i, unread: false } : i)),
    }));
    await apiFetch(`/api/notifications/${id}`, { method: "PATCH", json: { unread: false } }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };

  const dismiss = async (id: string) => {
    if (!dbReady) {
      setFallbackItems((is) => is.filter((i) => i.id !== id));
      return;
    }
    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.filter((i) => i.id !== id),
    }));
    await apiFetch(`/api/notifications/${id}`, { method: "DELETE" }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };

  // Hide the "snoozed" banner after a few seconds.
  useEffect(() => {
    if (!snooze) return;
    const t = setTimeout(() => setSnooze(null), 4000);
    return () => clearTimeout(t);
  }, [snooze]);

  return (
    <>
      <PageHeader
        eyebrow="Notifications and reminders"
        title="Notifications"
        description="Your inbox. Reminder channels, quiet hours and device alerts live in Settings."
        actions={
          <Button
            variant="outline"
            onClick={markAllRead}
            disabled={!unread}
          >
            <CheckCheck size={19} /> Mark all read
          </Button>
        }
      />

      {loading ? (
        <NotificationsSkeleton />
      ) : (
      <div className="mx-auto max-w-3xl">
        <Card className="p-4 sm:p-7">
          <SectionTitle title={`Inbox${unread ? ` · ${unread} new` : ""}`} />
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              You&apos;re all caught up — no notifications right now.
            </p>
          ) : (
          <ul className="space-y-2.5">
            {items.map((n) => {
              const Icon = kindIcon[n.kind];
              return (
                <li
                  key={n.id}
                  className={cn(
                    "flex items-start gap-4 rounded-2xl border p-5",
                    n.unread ? "border-amber-300 bg-amber-100/50" : "border-line bg-[var(--glass)] backdrop-blur-lg",
                  )}
                >
                  <IconChip color={pickIconColor(n.title.length)}><Icon size={20} /></IconChip>
                  <div
                    className="min-w-0 flex-1"
                    onClick={() => n.unread && void markRead(n.id)}
                    title={n.unread ? "Click to mark as read" : undefined}
                  >
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="text-xs text-muted">{n.body} · {n.time}</p>
                    {n.kind === "reminder" && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {["10 min", "1 hour", "Tomorrow"].map((s) => (
                          <Button
                            key={s}
                            size="sm"
                            variant={snooze === n.id + s ? "amber" : "outline"}
                            onClick={() => snoozeItem(n.id, s)}
                          >
                            Snooze {s}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                  {n.unread && <span className="mt-1.5 size-2.5 rounded-full bg-amber-500" />}
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    title="Dismiss"
                    onClick={() => void dismiss(n.id)}
                    className="-mr-1 -mt-1 rounded-full p-1.5 text-muted transition hover:bg-black/5 hover:text-ink"
                  >
                    <X size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
          )}
          {snooze && (
            <p className="mt-4 rounded-2xl bg-success/10 px-4 py-2.5 text-xs font-semibold text-success">
              Reminder snoozed. You&apos;ll be notified again soon.
            </p>
          )}
        </Card>

      </div>
      )}
    </>
  );
}
