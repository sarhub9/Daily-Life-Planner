// Shared UI & API types aligned with the Prisma schema and Next.js REST APIs.

export type UserRole = "Super Admin" | "User";
export type Priority = "urgent" | "high" | "medium" | "low";
export type TaskStatus = "todo" | "in-progress" | "review" | "done";

export interface CurrentUser {
  id: string;
  name: string;
  first: string;
  email: string;
  role: UserRole;
  isPrimarySuperAdmin: boolean;
  status: "active" | "suspended" | "pending";
  city: string;
  timezone: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  status: TaskStatus;
  category: string;
  tags: string[];
  /** days from today (0 = today, -1 = yesterday) */
  dueOffset: number;
  dueDate?: string | null;
  recurring?: string;
  subtasks: Subtask[];
  attachments: number;
  dependsOn?: string;
  dependsOnId?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  dayOffset: number;
  start: number; // hour, decimal (9.5 = 9:30)
  end: number;
  startAt?: string;
  endAt?: string;
  type: "meeting" | "focus" | "personal" | "appointment" | "block";
  location?: string;
  recurring?: string;
}

export type HabitIconKey =
  | "fitness"
  | "read"
  | "mind"
  | "water"
  | "plan"
  | "sleep"
  | "other";

export interface Habit {
  id: string;
  name: string;
  icon: HabitIconKey;
  frequency: string;
  routine: "morning" | "evening" | "anytime";
  streak: number;
  best: number;
  target: string;
  reminder?: string;
  /** last 28 days, index 0 = oldest. 1 done, 0 missed */
  history: number[];
  doneToday: boolean;
  createdAt?: string;
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  category: string;
  term: "short" | "long";
  progress: number;
  target: string;
  deadline: string;
  milestones: Milestone[];
}

export interface Note {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  folder: string;
  tags: string[];
  updated: string;
  kind: "note" | "journal";
  mood?: 1 | 2 | 3 | 4 | 5;
  linkedTask?: string;
  linkedTaskId?: string;
  pinned?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  kind: "reminder" | "task" | "habit" | "system";
  unread: boolean;
  snoozedUntil?: string | null;
  scheduledFor?: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isPrimarySuperAdmin?: boolean;
  status: "active" | "suspended" | "pending";
  joined: string;
  lastActive: string;
  devices: number;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
}
