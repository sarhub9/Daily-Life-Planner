import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeHabit } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchHabitSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  icon: z.enum(["fitness", "read", "mind", "water", "plan", "sleep", "other"]).optional(),
  frequency: z.string().trim().min(1).max(60).optional(),
  routine: z.enum(["morning", "evening", "anytime"]).optional(),
  target: z.string().trim().min(1).max(60).optional(),
  reminder: z.string().nullable().optional(),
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
    const body = await parseBody(req, patchHabitSchema);

    const existing = await prisma.habit.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Habit not found", 404);

    const updated = await prisma.habit.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.icon !== undefined
          ? {
              icon: body.icon.toUpperCase() as
                | "FITNESS"
                | "READ"
                | "MIND"
                | "WATER"
                | "PLAN"
                | "SLEEP"
                | "OTHER",
            }
          : {}),
        ...(body.frequency !== undefined ? { frequency: body.frequency } : {}),
        ...(body.routine !== undefined
          ? { routine: body.routine.toUpperCase() as "MORNING" | "EVENING" | "ANYTIME" }
          : {}),
        ...(body.target !== undefined ? { target: body.target } : {}),
        ...(body.reminder !== undefined ? { reminder: body.reminder } : {}),
        version: { increment: 1 },
      },
      include: { logs: true },
    });

    return jsonOk({ habit: serializeHabit(updated) });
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
    const existing = await prisma.habit.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Habit not found", 404);

    await prisma.habit.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
