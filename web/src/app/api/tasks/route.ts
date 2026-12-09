import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeTask } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const subtaskInput = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1),
  done: z.boolean().default(false),
});

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().optional(),
  priority: z.enum(["urgent", "high", "medium", "low"]).default("medium"),
  status: z.enum(["todo", "in-progress", "review", "done"]).default("todo"),
  category: z.string().trim().min(1).max(60).default("Work"),
  tags: z.array(z.string().trim()).default([]),
  dueDate: z.string().datetime().nullable().optional(),
  dueOffset: z.number().int().optional(),
  recurring: z.string().nullable().optional(),
  subtasks: z.array(subtaskInput).default([]),
  attachments: z.number().int().min(0).default(0),
  attachmentUrls: z.array(z.string()).default([]),
  dependsOn: z.string().nullable().optional(),
  dependsOnId: z.string().nullable().optional(),
  position: z.number().int().optional().default(0),
});

function resolveDueDate(dueDate?: string | null, dueOffset?: number): Date | null {
  if (dueDate) return new Date(dueDate);
  if (dueOffset !== undefined) {
    const d = new Date();
    d.setDate(d.getDate() + dueOffset);
    d.setHours(17, 0, 0, 0);
    return d;
  }
  return new Date();
}

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const category = searchParams.get("category");
    const q = searchParams.get("q")?.trim().toLowerCase();

    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        ...(status && status !== "all"
          ? { status: status.toUpperCase().replace("-", "_") as "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE" }
          : {}),
        ...(priority && priority !== "all"
          ? { priority: priority.toUpperCase() as "URGENT" | "HIGH" | "MEDIUM" | "LOW" }
          : {}),
        ...(category && category !== "all" ? { category } : {}),
      },
      include: { subtasks: true },
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    });

    const filtered = q
      ? tasks.filter((t) =>
          `${t.title} ${t.description || ""} ${t.tags.join(" ")}`.toLowerCase().includes(q),
        )
      : tasks;

    return jsonOk({ tasks: filtered.map(serializeTask) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createTaskSchema);
    const statusEnum = body.status.toUpperCase().replace("-", "_") as
      | "TODO"
      | "IN_PROGRESS"
      | "REVIEW"
      | "DONE";
    const priorityEnum = body.priority.toUpperCase() as "URGENT" | "HIGH" | "MEDIUM" | "LOW";

    const created = await prisma.task.create({
      data: {
        userId: user.id,
        title: body.title,
        description: body.description || null,
        priority: priorityEnum,
        status: statusEnum,
        category: body.category,
        tags: body.tags,
        dueDate: resolveDueDate(body.dueDate, body.dueOffset),
        recurring: body.recurring || null,
        attachments: body.attachments,
        attachmentUrls: body.attachmentUrls,
        dependsOnId: body.dependsOnId || null,
        dependsOnTitle: body.dependsOn || null,
        position: body.position,
        completedAt: statusEnum === "DONE" ? new Date() : null,
        subtasks: {
          create: body.subtasks.map((s, idx) => ({
            title: s.title,
            done: s.done,
            position: idx,
          })),
        },
      },
      include: { subtasks: true },
    });

    return jsonOk({ task: serializeTask(created) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
