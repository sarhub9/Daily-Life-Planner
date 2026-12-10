import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeNote } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).default("Untitled note"),
  body: z.string().default(""),
  excerpt: z.string().optional(),
  folder: z.string().trim().min(1).max(60).default("Personal"),
  tags: z.array(z.string().trim()).default([]),
  kind: z.enum(["note", "journal"]).default("note"),
  mood: z.number().int().min(1).max(5).nullable().optional(),
  pinned: z.boolean().default(false),
  linkedTaskId: z.string().nullable().optional(),
  linkedTask: z.string().nullable().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const [notes, tasks] = await Promise.all([
      prisma.note.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { linkedTask: { select: { title: true } } },
        orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      }),
      prisma.task.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, title: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return jsonOk({ notes: notes.map(serializeNote), taskOptions: tasks });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createNoteSchema);

    let linkedTaskId = body.linkedTaskId || null;
    if (!linkedTaskId && body.linkedTask) {
      const task = await prisma.task.findFirst({
        where: { userId: user.id, title: body.linkedTask, deletedAt: null },
        select: { id: true },
      });
      linkedTaskId = task?.id ?? null;
    }

    const created = await prisma.note.create({
      data: {
        userId: user.id,
        title: body.title,
        body: body.body,
        excerpt: body.excerpt ?? body.body.slice(0, 120),
        folder: body.folder,
        tags: body.tags,
        kind: body.kind.toUpperCase() as "NOTE" | "JOURNAL",
        mood: body.kind === "journal" ? body.mood ?? 3 : null,
        pinned: body.pinned,
        linkedTaskId,
      },
      include: { linkedTask: { select: { title: true } } },
    });

    return jsonOk({ note: serializeNote(created) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
