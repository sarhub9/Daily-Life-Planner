import type {
  AppNotification,
  CalendarEvent,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Note,
  Subtask,
  Task,
  User,
} from "@/generated/prisma/client";
import {
  dayOffsetFromInstant,
  hourDecimalInTimeZone,
  resolveTimeZone,
} from "@/lib/server/timezone";

export function roleToUi(role: User["role"]): "Super Admin" | "User" {
  return role === "SUPER_ADMIN" ? "Super Admin" : "User";
}

export function roleFromUi(role: string): "SUPER_ADMIN" | "USER" {
  return role === "Super Admin" || role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
}

export function serializeUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    first: u.name.split(" ")[0] || u.name,
    email: u.email,
    role: roleToUi(u.role),
    isPrimarySuperAdmin: u.isPrimarySuperAdmin,
    status: u.status.toLowerCase() as "active" | "suspended" | "pending",
    city: u.city,
    timezone: u.timezone,
    emailVerified: Boolean(u.emailVerifiedAt),
    lastActiveAt: u.lastActiveAt.toISOString(),
    createdAt: u.createdAt.toISOString(),
  };
}

function dayOffsetFromDate(date: Date | null | undefined): number {
  if (!date) return 0;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((targetStart - todayStart) / 86_400_000);
}

export function serializeTask(t: Task & { subtasks: Subtask[] }) {
  return {
    id: t.id,
    title: t.title,
    description: t.description ?? undefined,
    priority: t.priority.toLowerCase() as "urgent" | "high" | "medium" | "low",
    status: t.status.toLowerCase().replace("_", "-") as "todo" | "in-progress" | "review" | "done",
    category: t.category,
    tags: t.tags,
    dueOffset: dayOffsetFromDate(t.dueDate),
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    recurring: t.recurring ?? undefined,
    subtasks: t.subtasks
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ id: s.id, title: s.title, done: s.done })),
    attachments: t.attachments,
    attachmentUrls: t.attachmentUrls,
    dependsOn: t.dependsOnTitle ?? undefined,
    dependsOnId: t.dependsOnId ?? undefined,
    position: t.position,
    version: t.version,
    updatedAt: t.updatedAt.toISOString(),
  };
}

export function serializeEvent(
  e: CalendarEvent,
  opts?: { timeZone?: string | null },
) {
  const tz = resolveTimeZone(opts?.timeZone);
  const start = hourDecimalInTimeZone(e.startAt, tz);
  const endRaw = hourDecimalInTimeZone(e.endAt, tz);
  const end = endRaw > start ? endRaw : start + 0.5;
  return {
    id: e.id,
    title: e.title,
    description: e.description ?? undefined,
    dayOffset: dayOffsetFromInstant(e.startAt, tz),
    start,
    end,
    startAt: e.startAt.toISOString(),
    endAt: e.endAt.toISOString(),
    allDay: e.allDay,
    type: e.type.toLowerCase() as "meeting" | "focus" | "personal" | "appointment" | "block",
    location: e.location ?? undefined,
    recurring: e.recurring ?? undefined,
    version: e.version,
    updatedAt: e.updatedAt.toISOString(),
  };
}

export function isoDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function serializeHabit(h: Habit & { logs: HabitLog[] }) {
  const today = new Date();
  const doneSet = new Set(h.logs.filter((l) => l.completed).map((l) => l.date));
  const history: number[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    history.push(doneSet.has(isoDateStr(d)) ? 1 : 0);
  }
  const todayKey = isoDateStr(today);
  return {
    id: h.id,
    name: h.name,
    icon: h.icon.toLowerCase() as "fitness" | "read" | "mind" | "water" | "plan" | "sleep" | "other",
    frequency: h.frequency,
    routine: h.routine.toLowerCase() as "morning" | "evening" | "anytime",
    streak: h.streak,
    best: h.bestStreak,
    target: h.target,
    reminder: h.reminder ?? undefined,
    history,
    doneToday: doneSet.has(todayKey),
    createdAt: h.createdAt.toISOString(),
    version: h.version,
    updatedAt: h.updatedAt.toISOString(),
  };
}

export function serializeGoal(g: Goal & { milestones: Milestone[] }) {
  return {
    id: g.id,
    title: g.title,
    category: g.category,
    term: g.term.toLowerCase() as "short" | "long",
    progress: g.progress,
    target: g.target,
    deadline: g.deadline
      ? g.deadline.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
      : "No deadline",
    deadlineIso: g.deadline ? g.deadline.toISOString() : null,
    milestones: g.milestones
      .sort((a, b) => a.position - b.position)
      .map((m) => ({ id: m.id, title: m.title, done: m.done })),
    version: g.version,
    updatedAt: g.updatedAt.toISOString(),
  };
}

export function formatRelativeTime(d: Date): string {
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function serializeNote(n: Note & { linkedTask?: { title: string } | null }) {
  return {
    id: n.id,
    title: n.title,
    excerpt: n.excerpt,
    body: n.body,
    folder: n.folder,
    tags: n.tags,
    updated: formatRelativeTime(n.updatedAt),
    updatedAt: n.updatedAt.toISOString(),
    kind: n.kind.toLowerCase() as "note" | "journal",
    mood: (n.mood ?? undefined) as 1 | 2 | 3 | 4 | 5 | undefined,
    linkedTask: n.linkedTask?.title ?? undefined,
    linkedTaskId: n.linkedTaskId ?? undefined,
    pinned: n.pinned,
    version: n.version,
  };
}

export function serializeNotification(n: AppNotification) {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    time: formatRelativeTime(n.createdAt),
    kind: n.kind.toLowerCase() as "reminder" | "task" | "habit" | "system",
    unread: n.unread,
    snoozedUntil: n.snoozedUntil ? n.snoozedUntil.toISOString() : null,
    scheduledFor: n.scheduledFor ? n.scheduledFor.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}
