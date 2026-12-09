import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

const prefSchema = z.object({
  push: z.boolean().optional(),
  email: z.boolean().optional(),
  local: z.boolean().optional(),
  tasks: z.boolean().optional(),
  habits: z.boolean().optional(),
  events: z.boolean().optional(),
  digest: z.boolean().optional(),
  quiet: z.boolean().optional(),
  quietFrom: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietTo: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  defaultSnoozeMinutes: z.number().int().min(1).max(1440).optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, prefSchema);

    const data = {
      ...(body.push !== undefined ? { pushEnabled: body.push } : {}),
      ...(body.email !== undefined ? { emailEnabled: body.email } : {}),
      ...(body.local !== undefined ? { localEnabled: body.local } : {}),
      ...(body.tasks !== undefined ? { taskDeadlines: body.tasks } : {}),
      ...(body.habits !== undefined ? { habitReminders: body.habits } : {}),
      ...(body.events !== undefined ? { upcomingEvents: body.events } : {}),
      ...(body.digest !== undefined ? { weeklyDigest: body.digest } : {}),
      ...(body.quiet !== undefined ? { quietHoursEnabled: body.quiet } : {}),
      ...(body.quietFrom !== undefined ? { quietFrom: body.quietFrom } : {}),
      ...(body.quietTo !== undefined ? { quietTo: body.quietTo } : {}),
      ...(body.defaultSnoozeMinutes !== undefined
        ? { defaultSnoozeMinutes: body.defaultSnoozeMinutes }
        : {}),
    };

    const pref = await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: data,
      create: { userId: user.id, ...data },
    });

    return jsonOk({
      preferences: {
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
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
