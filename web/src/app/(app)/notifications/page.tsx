"use client";

import { pickIconColor } from "@/lib/color";
import {
  AlarmClock,
  Bell,
  BellRing,
  CheckCheck,
  Flame,
  ListChecks,
  Mail,
  Moon,
  Download,
  Smartphone,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotificationsSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Button,
  Card,
  cn,
  IconChip,
  Input,
  PageHeader,
  SectionTitle,
  Select,
  Toggle,
} from "@/components/ui";
import { useVisibleNotifications } from "@/lib/notifications";
import { notificationSupport, showSystemNotification } from "@/lib/system-notify";
import { notifications as seed } from "@/lib/mock";
import type { AppNotification } from "@/lib/types";

const kindIcon = { reminder: AlarmClock, task: ListChecks, habit: Flame, system: Bell } as const;

interface NotificationsPayload {
  notifications: AppNotification[];
  preferences: {
    push: boolean;
    email: boolean;
    local: boolean;
    tasks: boolean;
    habits: boolean;
    events: boolean;
    digest: boolean;
    quiet: boolean;
    quietFrom: string;
    quietTo: string;
    defaultSnoozeMinutes: number;
  };
}

const defaultPrefs = {
  push: true,
  email: true,
  local: true,
  tasks: true,
  habits: true,
  events: true,
  digest: false,
  quiet: true,
  quietFrom: "22:00",
  quietTo: "07:00",
  defaultSnoozeMinutes: 10,
};

export default function NotificationsPage() {
  const { dbReady } = useAuth();
  const [fallbackItems, setFallbackItems] = useState<AppNotification[]>(seed);
  const [fallbackPrefs, setFallbackPrefs] = useState(defaultPrefs);
  const { data, loading } = useCachedQuery<NotificationsPayload>(
    "/api/notifications",
    dbReady,
    dbReady ? { notifications: [], preferences: defaultPrefs } : { notifications: fallbackItems, preferences: fallbackPrefs },
  );
  const allItems = dbReady ? data.notifications : fallbackItems;
  const items = useVisibleNotifications(allItems);
  const prefState = dbReady ? data.preferences : fallbackPrefs;
  const prefs = {
    push: prefState.push,
    email: prefState.email,
    local: prefState.local,
    tasks: prefState.tasks,
    habits: prefState.habits,
    events: prefState.events,
    digest: prefState.digest,
    quiet: prefState.quiet,
  };
  const quiet = { from: prefState.quietFrom, to: prefState.quietTo };
  const snoozeDefault = String(prefState.defaultSnoozeMinutes);
  const [snooze, setSnooze] = useState<string | null>(null);
  const [perm, setPerm] = useState<ReturnType<typeof notificationSupport>>("default");
  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setPerm(notificationSupport());
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as Event & { prompt: () => Promise<void> });
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const allowAlerts = async () => {
    if (typeof Notification === "undefined") return;
    const res = await Notification.requestPermission();
    setPerm(res);
    if (res === "granted") {
      void showSystemNotification("Alerts are on 🎉", "You'll get reminders on this device.", "welcome");
    }
  };
  const installApp = async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    setInstallEvt(null);
  };

  const set = (k: keyof typeof prefs) => (v: boolean) => {
    if (!dbReady) {
      setFallbackPrefs((p) => ({ ...p, [k]: v }));
      return;
    }
    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
      ...prev,
      preferences: { ...prev.preferences, [k]: v },
    }));
    void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { [k]: v } }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };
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

  // Push / local channels: ask the browser for permission when switched on.
  const setChannel = (k: keyof typeof prefs) => (v: boolean) => {
    if (v && (k === "push" || k === "local") && typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission();
    }
    set(k)(v);
  };

  return (
    <>
      <PageHeader
        eyebrow="Notifications and reminders"
        title="Notifications"
        description="Push, local and email reminders on your terms."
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
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="p-7 lg:col-span-3">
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

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-7">
            <SectionTitle title="This device" />
            <p className="mb-4 text-xs text-muted">
              Get reminders as real Windows / phone notifications, even from the installed app.
            </p>
            <div className="flex flex-wrap gap-2">
              {perm === "unsupported" ? (
                <p className="text-xs font-semibold text-danger">This browser doesn&apos;t support notifications.</p>
              ) : perm === "granted" ? (
                <Button
                  variant="outline"
                  onClick={() => void showSystemNotification("Test notification", "Alerts are working on this device.", "test")}
                >
                  <BellRing size={18} /> Send test
                </Button>
              ) : perm === "denied" ? (
                <p className="text-xs font-semibold text-danger">
                  Notifications are blocked. Allow them from the lock icon in the address bar, then reload.
                </p>
              ) : (
                <Button onClick={() => void allowAlerts()}>
                  <BellRing size={18} /> Allow notifications
                </Button>
              )}
              {!installed && installEvt && (
                <Button variant="outline" onClick={() => void installApp()}>
                  <Download size={18} /> Install app
                </Button>
              )}
            </div>
            {perm === "granted" && (
              <p className="mt-3 text-xs font-semibold text-success">Notifications are enabled on this device.</p>
            )}
            {!installed && !installEvt && (
              <p className="mt-3 text-xs text-muted">
                To install: on Windows use the install icon in the address bar; on iPhone use Share → Add to Home Screen; on Android use menu → Install app.
              </p>
            )}
          </Card>

          <Card className="p-7">
            <SectionTitle title="Channels" />
            <ul className="space-y-5">
              {[
                { k: "push", l: "Push notifications", d: "Mobile & browser", i: BellRing },
                { k: "email", l: "Email", d: "Daily summaries and alerts", i: Mail },
                { k: "local", l: "Local reminders", d: "Works offline on mobile", i: Smartphone },
              ].map((c, ci) => (
                <li key={c.k} className="flex items-center gap-4">
                  <IconChip color={pickIconColor(ci + 2)}><c.i size={20} /></IconChip>
                  <div className="flex-1">
                    <p className="text-sm font-bold">{c.l}</p>
                    <p className="text-xs text-muted">{c.d}</p>
                  </div>
                  <Toggle label={c.l} checked={prefs[c.k as keyof typeof prefs]} onChange={setChannel(c.k as keyof typeof prefs)} />
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-7">
            <SectionTitle title="Remind me about" />
            <ul className="space-y-5">
              {[
                { k: "tasks", l: "Task deadlines" },
                { k: "habits", l: "Habit reminders" },
                { k: "events", l: "Upcoming events" },
                { k: "digest", l: "Weekly digest" },
              ].map((c) => (
                <li key={c.k} className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{c.l}</span>
                  <Toggle label={c.l} checked={prefs[c.k as keyof typeof prefs]} onChange={set(c.k as keyof typeof prefs)} />
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold"><Moon size={20} className="text-violet" /> Quiet hours</h2>
              <Toggle label="Quiet hours" checked={prefs.quiet} onChange={set("quiet")} />
            </div>
            <div className={cn("grid grid-cols-2 gap-4", !prefs.quiet && "pointer-events-none opacity-40")}>
              <label className="text-xs font-semibold text-ink-2">From
                <Input
                  type="time"
                  value={quiet.from}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!dbReady) {
                      setFallbackPrefs((p) => ({ ...p, quietFrom: val }));
                      return;
                    }
                    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, quietFrom: val },
                    }));
                    void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { quietFrom: val } }).catch(() => {
                      void revalidateKey("/api/notifications", true);
                    });
                  }}
                  className="mt-1.5"
                />
              </label>
              <label className="text-xs font-semibold text-ink-2">To
                <Input
                  type="time"
                  value={quiet.to}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!dbReady) {
                      setFallbackPrefs((p) => ({ ...p, quietTo: val }));
                      return;
                    }
                    mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, quietTo: val },
                    }));
                    void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { quietTo: val } }).catch(() => {
                      void revalidateKey("/api/notifications", true);
                    });
                  }}
                  className="mt-1.5"
                />
              </label>
            </div>
            <label className="mt-4 block text-xs font-semibold text-ink-2">Default snooze
              <Select
                value={snoozeDefault}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!dbReady) {
                    setFallbackPrefs((p) => ({ ...p, defaultSnoozeMinutes: val }));
                    return;
                  }
                  mutateCache<NotificationsPayload>("/api/notifications", (prev) => ({
                    ...prev,
                    preferences: { ...prev.preferences, defaultSnoozeMinutes: val },
                  }));
                  void apiFetch("/api/notifications/preferences", {
                    method: "PATCH",
                    json: { defaultSnoozeMinutes: val },
                  }).catch(() => {
                    void revalidateKey("/api/notifications", true);
                  });
                }}
                className="mt-1.5"
              >
                <option value="5">5 minutes</option>
                <option value="10">10 minutes</option>
                <option value="30">30 minutes</option>
                <option value="60">1 hour</option>
              </Select>
            </label>
          </Card>
        </div>
      </div>
      )}
    </>
  );
}
