import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeEvent } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";
import {
  dateFromOffsetAndHour,
  dayOffsetFromInstant,
  hourDecimalInTimeZone,
} from "@/lib/server/timezone";

const patchEventSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  dayOffset: z.number().int().optional(),
  start: z.number().min(0).max(24).optional(),
  end: z.number().min(0).max(24).optional(),
  allDay: z.boolean().optional(),
  type: z.enum(["meeting", "focus", "personal", "appointment", "block"]).optional(),
  location: z.string().nullable().optional(),
  recurring: z.string().nullable().optional(),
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
    const body = await parseBody(req, patchEventSchema);

    const existing = await prisma.calendarEvent.findFirst({
      where: { id, userId: user.id, deletedAt: null },
    });
    if (!existing) throw new ApiError("Event not found", 404);

    let startAt = existing.startAt;
    let endAt = existing.endAt;
    if (body.startAt) startAt = new Date(body.startAt);
    if (body.endAt) endAt = new Date(body.endAt);
    if (!body.startAt && (body.dayOffset !== undefined || body.start !== undefined)) {
      const dayOff =
        body.dayOffset !== undefined
          ? body.dayOffset
          : dayOffsetFromInstant(existing.startAt, user.timezone);
      const currStart = hourDecimalInTimeZone(existing.startAt, user.timezone);
      const startH = body.start ?? currStart;
      startAt = dateFromOffsetAndHour(dayOff, startH, user.timezone);
      const durMs = existing.endAt.getTime() - existing.startAt.getTime();
      endAt =
        body.end !== undefined
          ? dateFromOffsetAndHour(dayOff, body.end, user.timezone)
          : new Date(startAt.getTime() + durMs);
    }

    const updated = await prisma.calendarEvent.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        startAt,
        endAt,
        ...(body.allDay !== undefined ? { allDay: body.allDay } : {}),
        ...(body.type !== undefined
          ? { type: body.type.toUpperCase() as "MEETING" | "FOCUS" | "PERSONAL" | "APPOINTMENT" | "BLOCK" }
          : {}),
        ...(body.location !== undefined ? { location: body.location } : {}),
        ...(body.recurring !== undefined ? { recurring: body.recurring } : {}),
        version: { increment: 1 },
      },
    });

    return jsonOk({ event: serializeEvent(updated, { timeZone: user.timezone }) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireAuth(req);
    const { id } = await context.params;
    const existing = await prisma.calendarEvent.findFirst({
      where: { id, userId: user.id, deletedAt: null },
    });
    if (!existing) throw new ApiError("Event not found", 404);

    await prisma.calendarEvent.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}