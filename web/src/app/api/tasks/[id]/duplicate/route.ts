import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { serializeTask } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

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

    const orig = await prisma.task.findFirst({
      where: { id, userId: user.id, deletedAt: null },
      include: { subtasks: true },
    });
    if (!orig) throw new ApiError("Task not found", 404);

    const copy = await prisma.task.create({
      data: {
        userId: user.id,
        title: `${orig.title} (copy)`,
        description: orig.description,
        priority: orig.priority,
        status: "TODO",
        category: orig.category,
        tags: orig.tags,
        dueDate: orig.dueDate,
        recurring: orig.recurring,
        attachments: orig.attachments,
        attachmentUrls: orig.attachmentUrls,
        dependsOnId: orig.dependsOnId,
        dependsOnTitle: orig.dependsOnTitle,
        subtasks: {
          create: orig.subtasks.map((s) => ({
            title: s.title,
            done: false,
            position: s.position,
          })),
        },
      },
      include: { subtasks: true },
    });

    return jsonOk({ task: serializeTask(copy) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
