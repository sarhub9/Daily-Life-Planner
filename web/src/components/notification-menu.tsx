"use client";

import {
  AlarmClock,
  Bell,
  CheckCheck,
  Flame,
  ListChecks,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { AppNotification } from "@/lib/types";
import { cn } from "./ui";

const kindIcon = {
  reminder: AlarmClock,
  task: ListChecks,
  habit: Flame,
  system: Bell,
} as const;

export function NotificationMenu({
  items,
  open,
  onToggle,
  onClose,
  onMarkAll,
  onRead,
}: {
  items: AppNotification[];
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onMarkAll: () => void;
  onRead: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const unread = items.filter((n) => n.unread).length;

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);

  return (
    <div ref={ref} className="relative">
      <button
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "relative inline-flex size-12 items-center justify-center rounded-full text-ink-2 shadow-card transition hover:brightness-95",
          open
            ? "bg-[#ffe3b3]"
            : "bg-white",
        )}
      >
        <Bell size={22} strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute right-3 top-3 size-2.5 rounded-full bg-[#ef4444] ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="pop absolute right-0 top-[calc(100%+10px)] z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-line bg-[color:var(--surface-2)] shadow-pop"
        >
          <div className="flex items-center justify-between border-b-2 border-line-soft px-4 py-3">
            <div>
              <p className="text-sm font-extrabold">Notifications</p>
              <p className="text-[12px] sm:text-[14px] text-muted">
                {unread ? `${unread} unread` : "You're all caught up"}
              </p>
            </div>
            <button
              onClick={onMarkAll}
              disabled={!unread}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] sm:text-[14px] font-bold text-amber-700 transition hover:bg-amber-100 disabled:opacity-40"
            >
              <CheckCheck size={13} /> Mark all read
            </button>
          </div>

          <ul className="max-h-[22rem] divide-y divide-line-soft overflow-y-auto">
            {items.map((n) => {
              const Icon = kindIcon[n.kind];
              return (
                <li key={n.id}>
                  <button
                    role="menuitem"
                    onClick={() => onRead(n.id)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-amber-100/60",
                      n.unread && "bg-amber-100/40",
                    )}
                  >
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center text-ink-2">
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] sm:text-[14px] font-bold leading-snug">
                        {n.title}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {n.body}
                      </span>
                      <span className="mt-0.5 block text-[12px] sm:text-[14px] font-semibold text-amber-700">
                        {n.time}
                      </span>
                    </span>
                    {n.unread && (
                      <span className="gradient-amber-dark mt-1.5 size-2.5 shrink-0 rounded-full" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <Link
            href="/notifications"
            onClick={onClose}
            className="block border-t-2 border-line-soft bg-amber-100/50 px-4 py-3 text-center text-xs font-extrabold text-amber-700 transition hover:bg-amber-100"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
