import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeNotification } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchNotificationSchema = z.object({
  unread: z.boolean().optional(),
  snoozeMinutes: z.number().int().min(1).max(10_080).optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireAuth(req);
    const { id } = await context.params;
    const body = await parseBody(req, patchNotificationSchema);

    const existing = await prisma.appNotification.findFirst({
      where: { id, userId: user.id, deletedAt: null },
    });
    if (!existing) throw new ApiError("Notification not found", 404);

    const snoozedUntil =
      body.snoozeMinutes !== undefined
        ? new Date(Date.now() + body.snoozeMinutes * 60_000)
        : undefined;

    const updated = await prisma.appNotification.update({
      where: { id },
      data: {
        ...(body.unread !== undefined ? { unread: body.unread } : {}),
        ...(snoozedUntil !== undefined ? { snoozedUntil } : {}),
      },
    });
    return jsonOk({ notification: serializeNotification(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
