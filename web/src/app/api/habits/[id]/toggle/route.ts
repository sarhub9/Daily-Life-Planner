import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { recomputeHabitStreaks } from "@/lib/server/habits";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { isoDateStr, serializeHabit } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const toggleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completed: z.boolean().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireAuth(req);
    const { id } = await context.params;
    let body: z.infer<typeof toggleSchema> = {};
    try {
      body = await parseBody(req, toggleSchema);
    } catch {
      // Allow empty POST body to toggle today
    }

    const habit = await prisma.habit.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!habit) throw new ApiError("Habit not found", 404);

    const dateKey = body.date || isoDateStr(new Date());
    const existingLog = await prisma.habitLog.findUnique({
      where: { habitId_date: { habitId: id, date: dateKey } },
    });

    const nextCompleted =
      body.completed !== undefined ? body.completed : !(existingLog?.completed ?? false);

    await prisma.habitLog.upsert({
      where: { habitId_date: { habitId: id, date: dateKey } },
      update: { completed: nextCompleted },
      create: { habitId: id, userId: user.id, date: dateKey, completed: nextCompleted },
    });

    const updated = await recomputeHabitStreaks(id);
    return jsonOk({ habit: updated ? serializeHabit(updated) : null });
  } catch (err) {
    return handleApiError(err);
  }
}
