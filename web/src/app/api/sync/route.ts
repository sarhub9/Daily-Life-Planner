import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { recomputeHabitStreaks } from "@/lib/server/habits";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import {
  serializeEvent,
  serializeGoal,
  serializeHabit,
  serializeNote,
  serializeNotification,
  serializeTask,
} from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const syncMutationSchema = z.object({
  entity: z.enum(["task", "event", "habit", "habitLog", "goal", "note"]),
  action: z.enum(["upsert", "delete"]),
  id: z.string().min(1),
  clientVersion: z.number().int().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

const pushSchema = z.object({
  mutations: z.array(syncMutationSchema).max(200),
});

export async function OPTIONS() {
  return corsOptions();
}

/** Delta pull for offline-first mobile SQLite sync. */
export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const sinceParam = searchParams.get("since");
    const since = sinceParam ? new Date(sinceParam) : new Date(0);
    const serverTime = new Date().toISOString();

    const [tasks, events, habits, habitLogs, goals, notes, notifications] = await Promise.all([
      prisma.task.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
        include: { subtasks: true },
      }),
      prisma.calendarEvent.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
      }),
      prisma.habit.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
        include: { logs: true },
      }),
      prisma.habitLog.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
      }),
      prisma.goal.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
        include: { milestones: true },
      }),
      prisma.note.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
        include: { linkedTask: { select: { title: true } } },
      }),
      prisma.appNotification.findMany({
        where: { userId: user.id, updatedAt: { gt: since } },
      }),
    ]);

    return jsonOk({
      serverTime,
      changes: {
        tasks: tasks.map((t) => ({ ...serializeTask(t), deletedAt: t.deletedAt?.toISOString() ?? null })),
        events: events.map((e) => ({
          ...serializeEvent(e, { timeZone: user.timezone }),
          deletedAt: e.deletedAt?.toISOString() ?? null,
        })),
        habits: habits.map((h) => ({ ...serializeHabit(h), deletedAt: h.deletedAt?.toISOString() ?? null })),
        habitLogs: habitLogs.map((l) => ({
          id: l.id,
          habitId: l.habitId,
          date: l.date,
          completed: l.completed,
          updatedAt: l.updatedAt.toISOString(),
        })),
        goals: goals.map((g) => ({ ...serializeGoal(g), deletedAt: g.deletedAt?.toISOString() ?? null })),
        notes: notes.map((n) => ({ ...serializeNote(n), deletedAt: n.deletedAt?.toISOString() ?? null })),
        notifications: notifications.map((n) => ({
          ...serializeNotification(n),
          deletedAt: n.deletedAt?.toISOString() ?? null,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Batch push for offline-first mobile SQLite sync with version conflict detection. */
export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, pushSchema);
    const applied: Array<{ entity: string; id: string }> = [];
    const conflicts: Array<{ entity: string; id: string; reason: string; serverVersion: number }> = [];

    for (const m of body.mutations) {
      const d = m.data ?? {};
      if (m.entity === "task") {
        const existing = await prisma.task.findFirst({ where: { id: m.id, userId: user.id } });
        if (existing && m.clientVersion !== undefined && existing.version > m.clientVersion) {
          conflicts.push({ entity: "task", id: m.id, reason: "version_mismatch", serverVersion: existing.version });
          continue;
        }
        if (m.action === "delete") {
          if (existing) {
            await prisma.task.update({
              where: { id: m.id },
              data: { deletedAt: new Date(), version: { increment: 1 } },
            });
          }
        } else {
          const status = String(d.status || "TODO").toUpperCase().replace("-", "_") as
            | "TODO"
            | "IN_PROGRESS"
            | "REVIEW"
            | "DONE";
          const priority = String(d.priority || "MEDIUM").toUpperCase() as
            | "URGENT"
            | "HIGH"
            | "MEDIUM"
            | "LOW";
          await prisma.task.upsert({
            where: { id: m.id },
            update: {
              title: String(d.title || existing?.title || "Untitled"),
              description: d.description !== undefined ? (d.description as string | null) : existing?.description,
              status,
              priority,
              category: String(d.category || existing?.category || "Work"),
              tags: Array.isArray(d.tags) ? (d.tags as string[]) : existing?.tags || [],
              dueDate: d.dueDate ? new Date(String(d.dueDate)) : existing?.dueDate ?? null,
              deletedAt: null,
              version: { increment: 1 },
            },
            create: {
              id: m.id,
              userId: user.id,
              title: String(d.title || "Untitled"),
              description: (d.description as string | null) ?? null,
              status,
              priority,
              category: String(d.category || "Work"),
              tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
              dueDate: d.dueDate ? new Date(String(d.dueDate)) : null,
            },
          });
        }
        applied.push({ entity: "task", id: m.id });
      } else if (m.entity === "event") {
        const existing = await prisma.calendarEvent.findFirst({ where: { id: m.id, userId: user.id } });
        if (existing && m.clientVersion !== undefined && existing.version > m.clientVersion) {
          conflicts.push({ entity: "event", id: m.id, reason: "version_mismatch", serverVersion: existing.version });
          continue;
        }
        if (m.action === "delete") {
          if (existing) {
            await prisma.calendarEvent.update({
              where: { id: m.id },
              data: { deletedAt: new Date(), version: { increment: 1 } },
            });
          }
        } else {
          const startAt = d.startAt ? new Date(String(d.startAt)) : existing?.startAt ?? new Date();
          const endAt = d.endAt ? new Date(String(d.endAt)) : existing?.endAt ?? new Date(startAt.getTime() + 3_600_000);
          const type = String(d.type || "MEETING").toUpperCase() as
            | "MEETING"
            | "FOCUS"
            | "PERSONAL"
            | "APPOINTMENT"
            | "BLOCK";
          await prisma.calendarEvent.upsert({
            where: { id: m.id },
            update: {
              title: String(d.title || existing?.title || "Event"),
              startAt,
              endAt,
              type,
              location: d.location !== undefined ? (d.location as string | null) : existing?.location,
              deletedAt: null,
              version: { increment: 1 },
            },
            create: {
              id: m.id,
              userId: user.id,
              title: String(d.title || "Event"),
              startAt,
              endAt,
              type,
              location: (d.location as string | null) ?? null,
            },
          });
        }
        applied.push({ entity: "event", id: m.id });
      } else if (m.entity === "habitLog") {
        const habitId = String(d.habitId || "");
        const date = String(d.date || "");
        const completed = Boolean(d.completed ?? true);
        if (habitId && date) {
          const habit = await prisma.habit.findFirst({ where: { id: habitId, userId: user.id } });
          if (habit) {
            await prisma.habitLog.upsert({
              where: { habitId_date: { habitId, date } },
              update: { completed },
              create: { habitId, userId: user.id, date, completed },
            });
            await recomputeHabitStreaks(habitId);
            applied.push({ entity: "habitLog", id: m.id });
          }
        }
      } else if (m.entity === "note") {
        const existing = await prisma.note.findFirst({ where: { id: m.id, userId: user.id } });
        if (existing && m.clientVersion !== undefined && existing.version > m.clientVersion) {
          conflicts.push({ entity: "note", id: m.id, reason: "version_mismatch", serverVersion: existing.version });
          continue;
        }
        if (m.action === "delete") {
          if (existing) {
            await prisma.note.update({
              where: { id: m.id },
              data: { deletedAt: new Date(), version: { increment: 1 } },
            });
          }
        } else {
          const bodyText = String(d.body ?? existing?.body ?? "");
          await prisma.note.upsert({
            where: { id: m.id },
            update: {
              title: String(d.title || existing?.title || "Untitled note"),
              body: bodyText,
              excerpt: bodyText.slice(0, 120),
              folder: String(d.folder || existing?.folder || "Personal"),
              tags: Array.isArray(d.tags) ? (d.tags as string[]) : existing?.tags || [],
              deletedAt: null,
              version: { increment: 1 },
            },
            create: {
              id: m.id,
              userId: user.id,
              title: String(d.title || "Untitled note"),
              body: bodyText,
              excerpt: bodyText.slice(0, 120),
              folder: String(d.folder || "Personal"),
              tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
            },
          });
        }
        applied.push({ entity: "note", id: m.id });
      }
    }

    return jsonOk({
      serverTime: new Date().toISOString(),
      applied,
      conflicts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
