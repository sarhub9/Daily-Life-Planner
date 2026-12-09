import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import {
  serializeEvent,
  serializeGoal,
  serializeHabit,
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

    const [tasks, events, habits, goals, unreadCount, dashboardPref] = await Promise.all([
      prisma.task.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { subtasks: true },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      }),
      prisma.calendarEvent.findMany({
        where: { userId: user.id, deletedAt: null },
        orderBy: { startAt: "asc" },
      }),
      prisma.habit.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { logs: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.goal.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { milestones: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.appNotification.count({
        where: { userId: user.id, unread: true, deletedAt: null },
      }),
      prisma.dashboardPreference.findUnique({ where: { userId: user.id } }),
    ]);

    return jsonOk({
      user: serializeUser(user),
      tasks: tasks.map(serializeTask),
      events: events.map(serializeEvent),
      habits: habits.map(serializeHabit),
      goals: goals.map(serializeGoal),
      unreadNotifications: unreadCount,
      widgets: dashboardPref?.widgets ?? ["schedule", "priorityTasks", "habits", "goals"],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
