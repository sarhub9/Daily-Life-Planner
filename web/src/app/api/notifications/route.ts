import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeNotification } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const createNotificationSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().default(""),
  kind: z.enum(["reminder", "task", "habit", "system"]).default("reminder"),
  scheduledFor: z.string().datetime().nullable().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const [notifications, pref] = await Promise.all([
      prisma.appNotification.findMany({
        where: { userId: user.id, deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notificationPreference.findUnique({ where: { userId: user.id } }),
    ]);

    return jsonOk({
      notifications: notifications.map(serializeNotification),
      preferences: pref
        ? {
            push: pref.pushEnabled,
            email: pref.emailEnabled,
            local: pref.localEnabled,
            tasks: pref.taskDeadlines,
            habits: pref.habitReminders,
            events: pref.upcomingEvents,
            digest: pref.weeklyDigest,
            quiet: pref.quietHoursEnabled,
            quietFrom: pref.quietFrom,
            quietTo: pref.quietTo,
            defaultSnoozeMinutes: pref.defaultSnoozeMinutes,
          }
        : {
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
          },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createNotificationSchema);
    const created = await prisma.appNotification.create({
      data: {
        userId: user.id,
        title: body.title,
        body: body.body,
        kind: body.kind.toUpperCase() as "REMINDER" | "TASK" | "HABIT" | "SYSTEM",
        scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
      },
    });
    return jsonOk({ notification: serializeNotification(created) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
