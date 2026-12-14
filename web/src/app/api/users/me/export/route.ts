import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import {
  serializeEvent,
  serializeGoal,
  serializeHabit,
  serializeNote,
  serializeNotification,
  serializeTask,
  serializeUser,
} from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const [tasks, events, habits, goals, notes, notifications] = await Promise.all([
      prisma.task.findMany({ where: { userId: user.id, deletedAt: null }, include: { subtasks: true } }),
      prisma.calendarEvent.findMany({ where: { userId: user.id, deletedAt: null } }),
      prisma.habit.findMany({ where: { userId: user.id, deletedAt: null }, include: { logs: true } }),
      prisma.goal.findMany({ where: { userId: user.id, deletedAt: null }, include: { milestones: true } }),
      prisma.note.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { linkedTask: { select: { title: true } } },
      }),
      prisma.appNotification.findMany({ where: { userId: user.id, deletedAt: null } }),
    ]);

    return jsonOk({
      exportedAt: new Date().toISOString(),
      user: serializeUser(user),
      tasks: tasks.map(serializeTask),
      events: events.map((e) => serializeEvent(e, { timeZone: user.timezone })),
      habits: habits.map(serializeHabit),
      goals: goals.map(serializeGoal),
      notes: notes.map(serializeNote),
      notifications: notifications.map(serializeNotification),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
