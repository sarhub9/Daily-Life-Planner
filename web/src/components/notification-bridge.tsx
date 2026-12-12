"use client";

import { useEffect } from "react";
import { registerServiceWorker, showSystemNotification } from "@/lib/system-notify";
import type { AppNotification } from "@/lib/types";

const KEY = "dlp-announced-notifications";

/**
 * Registers the service worker and raises an OS notification whenever a reminder becomes due
 * (while the app, or the installed app window, is running).
 */
export function NotificationBridge({
  items,
  enabled,
}: {
  items: AppNotification[];
  enabled: boolean;
}) {
  useEffect(() => {
    void registerServiceWorker();
  }, []);

  useEffect(() => {
    let seen: string[] | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      seen = raw ? (JSON.parse(raw) as string[]) : null;
    } catch {
      seen = null;
    }
    const known = new Set(seen ?? []);
    // First ever run on this device: remember what exists, don't spam old items.
    const baseline = seen === null;
    const fresh: AppNotification[] = [];
    for (const n of items) {
      const key = `${n.id}|${n.snoozedUntil ?? ""}`;
      if (known.has(key)) continue;
      known.add(key);
      if (!baseline && n.unread) fresh.push(n);
    }
    if (known.size !== (seen?.length ?? -1)) {
      try {
        localStorage.setItem(KEY, JSON.stringify(Array.from(known).slice(-300)));
      } catch {
        /* ignore */
      }
    }
    if (!enabled) return;
    for (const n of fresh) void showSystemNotification(n.title, n.body, n.id);
  }, [items, enabled]);

  return null;
}
