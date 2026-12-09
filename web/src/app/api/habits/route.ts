import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeHabit } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const createHabitSchema = z.object({
  name: z.string().trim().min(1).max(120),
  icon: z.enum(["fitness", "read", "mind", "water", "plan", "sleep", "other"]).default("other"),
  frequency: z.string().trim().min(1).max(60).default("Daily"),
  routine: z.enum(["morning", "evening", "anytime"]).default("anytime"),
  target: z.string().trim().min(1).max(60).default("1x"),
  reminder: z.string().nullable().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const habits = await prisma.habit.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { logs: true },
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({ habits: habits.map(serializeHabit) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createHabitSchema);
    const created = await prisma.habit.create({
      data: {
        userId: user.id,
        name: body.name,
        icon: body.icon.toUpperCase() as
          | "FITNESS"
          | "READ"
          | "MIND"
          | "WATER"
          | "PLAN"
          | "SLEEP"
          | "OTHER",
        frequency: body.frequency,
        routine: body.routine.toUpperCase() as "MORNING" | "EVENING" | "ANYTIME",
        target: body.target,
        reminder: body.reminder || null,
      },
      include: { logs: true },
    });
    return jsonOk({ habit: serializeHabit(created) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
