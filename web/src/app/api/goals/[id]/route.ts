import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeGoal } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchGoalSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  term: z.enum(["short", "long"]).optional(),
  target: z.string().trim().max(120).optional(),
  deadline: z.string().nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  milestones: z
    .array(z.object({ id: z.string().optional(), title: z.string().trim().min(1), done: z.boolean() }))
    .optional(),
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
    const body = await parseBody(req, patchGoalSchema);

    const existing = await prisma.goal.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Goal not found", 404);

    let progress = body.progress;
    if (body.milestones) {
      const done = body.milestones.filter((m) => m.done).length;
      progress = body.milestones.length ? Math.round((done / body.milestones.length) * 100) : 0;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.milestones) {
        await tx.milestone.deleteMany({ where: { goalId: id } });
      }
      return tx.goal.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.term !== undefined ? { term: body.term.toUpperCase() as "SHORT" | "LONG" } : {}),
          ...(body.target !== undefined ? { target: body.target } : {}),
          ...(body.deadline !== undefined
            ? { deadline: body.deadline ? new Date(body.deadline) : null }
            : {}),
          ...(progress !== undefined ? { progress } : {}),
          version: { increment: 1 },
          ...(body.milestones
            ? {
                milestones: {
                  create: body.milestones.map((m, idx) => ({
                    title: m.title,
                    done: m.done,
                    position: idx,
                  })),
                },
              }
            : {}),
        },
        include: { milestones: true },
      });
    });

    return jsonOk({ goal: serializeGoal(updated) });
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
    const existing = await prisma.goal.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Goal not found", 404);

    await prisma.goal.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
