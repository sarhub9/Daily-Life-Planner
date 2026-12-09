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
  Smartphone,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiFetch, notifyRefresh } from "@/lib/api-client";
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
import { notifications as seed } from "@/lib/mock";
import type { AppNotification } from "@/lib/types";

const kindIcon = { reminder: AlarmClock, task: ListChecks, habit: Flame, system: Bell } as const;

export default function NotificationsPage() {
  const { dbReady } = useAuth();
  const [items, setItems] = useState<AppNotification[]>(() => (dbReady ? [] : seed));
  const [prefs, setPrefs] = useState({
    push: true,
    email: true,
    local: true,
    tasks: true,
    habits: true,
    events: true,
    digest: false,
    quiet: true,
  });
  const [quiet, setQuiet] = useState({ from: "22:00", to: "07:00" });
  const [snoozeDefault, setSnoozeDefault] = useState("10");
  const [snooze, setSnooze] = useState<string | null>(null);

  useEffect(() => {
    if (!dbReady) return;
    let active = true;
    const sync = () => {
      apiFetch<{
        notifications: AppNotification[];
        preferences: typeof prefs & { quietFrom: string; quietTo: string; defaultSnoozeMinutes: number };
      }>("/api/notifications")
        .then((res) => {
          if (!active) return;
          setItems(res.notifications);
          setPrefs({
            push: res.preferences.push,
            email: res.preferences.email,
            local: res.preferences.local,
            tasks: res.preferences.tasks,
            habits: res.preferences.habits,
            events: res.preferences.events,
            digest: res.preferences.digest,
            quiet: res.preferences.quiet,
          });
          setQuiet({ from: res.preferences.quietFrom, to: res.preferences.quietTo });
          setSnoozeDefault(String(res.preferences.defaultSnoozeMinutes));
        })
        .catch(() => undefined);
    };
    sync();
    window.addEventListener("dlp:refresh", sync);
    return () => {
      active = false;
      window.removeEventListener("dlp:refresh", sync);
    };
  }, [dbReady]);

  const set = (k: keyof typeof prefs) => (v: boolean) => {
    setPrefs((p) => ({ ...p, [k]: v }));
    if (dbReady) {
      void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { [k]: v } }).catch(() => undefined);
    }
  };
  const unread = items.filter((i) => i.unread).length;

  const markAllRead = async () => {
    setItems((is) => is.map((i) => ({ ...i, unread: false })));
    if (dbReady) {
      await apiFetch("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
      notifyRefresh();
    }
  };

  const snoozeItem = async (id: string, label: string) => {
    setSnooze(id + label);
    const mins = label === "10 min" ? 10 : label === "1 hour" ? 60 : 1440;
    if (dbReady) {
      await apiFetch(`/api/notifications/${id}`, {
        method: "PATCH",
        json: { snoozeMinutes: mins, unread: false },
      }).catch(() => undefined);
    }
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

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="p-7 lg:col-span-3">
          <SectionTitle title={`Inbox${unread ? ` · ${unread} new` : ""}`} />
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
                  <div className="min-w-0 flex-1">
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
                </li>
              );
            })}
          </ul>
          {snooze && (
            <p className="mt-4 rounded-2xl bg-success/10 px-4 py-2.5 text-xs font-semibold text-success">
              Reminder snoozed. You&apos;ll be notified again soon.
            </p>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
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
                  <Toggle label={c.l} checked={prefs[c.k as keyof typeof prefs]} onChange={set(c.k as keyof typeof prefs)} />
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
                    setQuiet({ ...quiet, from: val });
                    if (dbReady) {
                      void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { quietFrom: val } }).catch(() => undefined);
                    }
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
                    setQuiet({ ...quiet, to: val });
                    if (dbReady) {
                      void apiFetch("/api/notifications/preferences", { method: "PATCH", json: { quietTo: val } }).catch(() => undefined);
                    }
                  }}
                  className="mt-1.5"
                />
              </label>
            </div>
            <label className="mt-4 block text-xs font-semibold text-ink-2">Default snooze
              <Select
                value={snoozeDefault}
                onChange={(e) => {
                  const val = e.target.value;
                  setSnoozeDefault(val);
                  if (dbReady) {
                    void apiFetch("/api/notifications/preferences", {
                      method: "PATCH",
                      json: { defaultSnoozeMinutes: Number(val) },
                    }).catch(() => undefined);
                  }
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
    </>
  );
}
