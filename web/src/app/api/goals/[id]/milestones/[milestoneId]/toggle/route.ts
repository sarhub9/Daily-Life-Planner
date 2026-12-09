import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { serializeGoal } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; milestoneId: string }> },
) {
  try {
    const { user } = await requireAuth(req);
    const { id, milestoneId } = await context.params;

    const goal = await prisma.goal.findFirst({
      where: { id, userId: user.id, deletedAt: null },
      include: { milestones: true },
    });
    if (!goal) throw new ApiError("Goal not found", 404);

    const milestone = goal.milestones.find((m) => m.id === milestoneId);
    if (!milestone) throw new ApiError("Milestone not found", 404);

    const nextDone = !milestone.done;
    const doneCount = goal.milestones.filter((m) => (m.id === milestoneId ? nextDone : m.done)).length;
    const progress = goal.milestones.length ? Math.round((doneCount / goal.milestones.length) * 100) : 0;

    await prisma.$transaction([
      prisma.milestone.update({ where: { id: milestoneId }, data: { done: nextDone } }),
      prisma.goal.update({ where: { id }, data: { progress, version: { increment: 1 } } }),
    ]);

    const updated = await prisma.goal.findUniqueOrThrow({
      where: { id },
      include: { milestones: true },
    });
    return jsonOk({ goal: serializeGoal(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
