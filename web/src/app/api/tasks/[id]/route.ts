import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeTask } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  priority: z.enum(["urgent", "high", "medium", "low"]).optional(),
  status: z.enum(["todo", "in-progress", "review", "done"]).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim()).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  dueOffset: z.number().int().optional(),
  recurring: z.string().nullable().optional(),
  attachments: z.number().int().min(0).optional(),
  attachmentUrls: z.array(z.string()).optional(),
  dependsOn: z.string().nullable().optional(),
  dependsOnId: z.string().nullable().optional(),
  position: z.number().int().optional(),
  subtasks: z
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
    const body = await parseBody(req, patchTaskSchema);

    const existing = await prisma.task.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Task not found", 404);

    let dueDateUpdate: Date | null | undefined = undefined;
    if (body.dueDate !== undefined) {
      dueDateUpdate = body.dueDate ? new Date(body.dueDate) : null;
    } else if (body.dueOffset !== undefined) {
      const d = new Date();
      d.setDate(d.getDate() + body.dueOffset);
      d.setHours(17, 0, 0, 0);
      dueDateUpdate = d;
    }

    const nextStatus = body.status
      ? (body.status.toUpperCase().replace("-", "_") as "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE")
      : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      if (body.subtasks) {
        await tx.subtask.deleteMany({ where: { taskId: id } });
      }
      return tx.task.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.priority !== undefined
            ? { priority: body.priority.toUpperCase() as "URGENT" | "HIGH" | "MEDIUM" | "LOW" }
            : {}),
          ...(nextStatus !== undefined
            ? {
                status: nextStatus,
                completedAt: nextStatus === "DONE" ? new Date() : null,
              }
            : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.tags !== undefined ? { tags: body.tags } : {}),
          ...(dueDateUpdate !== undefined ? { dueDate: dueDateUpdate } : {}),
          ...(body.recurring !== undefined ? { recurring: body.recurring } : {}),
          ...(body.attachments !== undefined ? { attachments: body.attachments } : {}),
          ...(body.attachmentUrls !== undefined ? { attachmentUrls: body.attachmentUrls } : {}),
          ...(body.dependsOn !== undefined ? { dependsOnTitle: body.dependsOn } : {}),
          ...(body.dependsOnId !== undefined ? { dependsOnId: body.dependsOnId } : {}),
          ...(body.position !== undefined ? { position: body.position } : {}),
          version: { increment: 1 },
          ...(body.subtasks
            ? {
                subtasks: {
                  create: body.subtasks.map((s, idx) => ({
                    title: s.title,
                    done: s.done,
                    position: idx,
                  })),
                },
              }
            : {}),
        },
        include: { subtasks: true },
      });
    });

    return jsonOk({ task: serializeTask(updated) });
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
    const existing = await prisma.task.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Task not found", 404);

    await prisma.task.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
