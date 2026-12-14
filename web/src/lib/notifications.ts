"use client";

import { useEffect, useMemo, useState } from "react";
import type { AppNotification } from "@/lib/types";

/** A notification is visible once it is scheduled-due and no longer snoozed. */
export function isNotificationDue(n: AppNotification, now = Date.now()): boolean {
  if (n.scheduledFor && new Date(n.scheduledFor).getTime() > now) return false;
  if (n.snoozedUntil && new Date(n.snoozedUntil).getTime() > now) return false;
  return true;
}

/** Filters out snoozed / not-yet-due notifications and re-evaluates every 15s so they reappear on time. */
export function useVisibleNotifications(items: AppNotification[]): AppNotification[] {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  return useMemo(() => items.filter((n) => isNotificationDue(n, now)), [items, now]);
}
