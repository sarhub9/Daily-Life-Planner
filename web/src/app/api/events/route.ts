import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeEvent } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";
import { dateFromOffsetAndHour } from "@/lib/server/timezone";

const createEventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  dayOffset: z.number().int().optional(),
  start: z.number().min(0).max(24).optional(),
  end: z.number().min(0).max(24).optional(),
  allDay: z.boolean().optional().default(false),
  type: z.enum(["meeting", "focus", "personal", "appointment", "block"]).default("meeting"),
  location: z.string().nullable().optional(),
  recurring: z.string().nullable().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const events = await prisma.calendarEvent.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: { startAt: "asc" },
    });

    return jsonOk({
      events: events.map((e) => serializeEvent(e, { timeZone: user.timezone })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createEventSchema);

    const startAt = body.startAt
      ? new Date(body.startAt)
      : dateFromOffsetAndHour(body.dayOffset ?? 0, body.start ?? 9, user.timezone);
    const endAt = body.endAt
      ? new Date(body.endAt)
      : dateFromOffsetAndHour(
          body.dayOffset ?? 0,
          body.end ?? (body.start ?? 9) + 1,
          user.timezone,
        );

    const created = await prisma.calendarEvent.create({
      data: {
        userId: user.id,
        title: body.title,
        description: body.description || null,
        startAt,
        endAt: endAt > startAt ? endAt : new Date(startAt.getTime() + 3_600_000),
        allDay: body.allDay,
        type: body.type.toUpperCase() as "MEETING" | "FOCUS" | "PERSONAL" | "APPOINTMENT" | "BLOCK",
        location: body.location || null,
        recurring: body.recurring || null,
      },
    });

    return jsonOk({ event: serializeEvent(created, { timeZone: user.timezone }) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}