"use client";

import { BellRing, Download, Mail, Moon, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import { pickIconColor } from "@/lib/color";
import { notificationSupport, showSystemNotification } from "@/lib/system-notify";
import { Button, Card, cn, IconChip, Input, SectionTitle, Select, Toggle } from "@/components/ui";
import type { AppNotification } from "@/lib/types";

export interface NotificationPrefs {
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
}

interface Payload {
  notifications: AppNotification[];
  preferences: NotificationPrefs;
}

export const defaultPrefs: NotificationPrefs = {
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

type BoolKey = "push" | "email" | "local" | "tasks" | "habits" | "events" | "digest" | "quiet";

/** Device alerts, channels, "remind me about" and quiet hours: everything that controls how reminders reach you. */
export function NotificationPreferences() {
  const { dbReady } = useAuth();
  const [fallback, setFallback] = useState<NotificationPrefs>(defaultPrefs);
  const { data } = useCachedQuery<Payload>(
    "/api/notifications",
    dbReady,
    dbReady ? { notifications: [], preferences: defaultPrefs } : { notifications: [], preferences: fallback },
  );
  const prefs = dbReady ? data.preferences : fallback;

  const [perm, setPerm] = useState<ReturnType<typeof notificationSupport>>("default");
  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  const patch = (change: Partial<NotificationPrefs>) => {
    if (!dbReady) {
      setFallback((p) => ({ ...p, ...change }));
      return;
    }
    mutateCache<Payload>("/api/notifications", (prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...change },
    }));
    void apiFetch("/api/notifications/preferences", { method: "PATCH", json: change }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };
  const setBool = (k: BoolKey) => (v: boolean) => {
    if (v && (k === "push" || k === "local") && typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission();
    }
    patch({ [k]: v });
  };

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

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card className="p-5 sm:p-7">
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

      <Card className="p-5 sm:p-7">
        <SectionTitle title="Channels" />
        <ul className="space-y-5">
          {[
            { k: "push", l: "Push notifications", d: "Mobile & browser", i: BellRing },
            { k: "email", l: "Email", d: "Daily summaries and alerts", i: Mail },
            { k: "local", l: "Local reminders", d: "Works offline on mobile", i: Smartphone },
          ].map((c, ci) => (
            <li key={c.k} className="flex items-center gap-4">
              <IconChip color={pickIconColor(ci + 2)}><c.i size={20} /></IconChip>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{c.l}</p>
                <p className="text-xs text-muted">{c.d}</p>
              </div>
              <Toggle label={c.l} checked={prefs[c.k as BoolKey]} onChange={setBool(c.k as BoolKey)} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5 sm:p-7">
        <SectionTitle title="Remind me about" />
        <ul className="space-y-5">
          {[
            { k: "tasks", l: "Task deadlines" },
            { k: "habits", l: "Habit reminders" },
            { k: "events", l: "Upcoming events" },
            { k: "digest", l: "Weekly digest" },
          ].map((c) => (
            <li key={c.k} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{c.l}</span>
              <Toggle label={c.l} checked={prefs[c.k as BoolKey]} onChange={setBool(c.k as BoolKey)} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold"><Moon size={20} className="text-violet" /> Quiet hours</h2>
          <Toggle label="Quiet hours" checked={prefs.quiet} onChange={setBool("quiet")} />
        </div>
        <div className={cn("grid grid-cols-2 gap-3 sm:gap-4", !prefs.quiet && "pointer-events-none opacity-40")}>
          <label className="text-xs font-semibold text-ink-2">From
            <Input type="time" value={prefs.quietFrom} onChange={(e) => patch({ quietFrom: e.target.value })} className="mt-1.5" />
          </label>
          <label className="text-xs font-semibold text-ink-2">To
            <Input type="time" value={prefs.quietTo} onChange={(e) => patch({ quietTo: e.target.value })} className="mt-1.5" />
          </label>
        </div>
        <label className="mt-4 block text-xs font-semibold text-ink-2">Default snooze
          <Select
            value={String(prefs.defaultSnoozeMinutes)}
            onChange={(e) => patch({ defaultSnoozeMinutes: Number(e.target.value) })}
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
  );
}
