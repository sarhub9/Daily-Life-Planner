import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeNote } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().optional(),
  excerpt: z.string().optional(),
  folder: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim()).optional(),
  kind: z.enum(["note", "journal"]).optional(),
  mood: z.number().int().min(1).max(5).nullable().optional(),
  pinned: z.boolean().optional(),
  linkedTaskId: z.string().nullable().optional(),
  linkedTask: z.string().nullable().optional(),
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
    const body = await parseBody(req, patchNoteSchema);

    const existing = await prisma.note.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Note not found", 404);

    let linkedTaskId = body.linkedTaskId;
    if (linkedTaskId === undefined && body.linkedTask !== undefined) {
      if (!body.linkedTask) {
        linkedTaskId = null;
      } else {
        const t = await prisma.task.findFirst({
          where: { userId: user.id, title: body.linkedTask, deletedAt: null },
          select: { id: true },
        });
        linkedTaskId = t?.id ?? null;
      }
    }

    const updated = await prisma.note.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.body !== undefined
          ? { body: body.body, excerpt: body.excerpt ?? body.body.slice(0, 120) }
          : body.excerpt !== undefined
            ? { excerpt: body.excerpt }
            : {}),
        ...(body.folder !== undefined ? { folder: body.folder } : {}),
        ...(body.tags !== undefined ? { tags: body.tags } : {}),
        ...(body.kind !== undefined ? { kind: body.kind.toUpperCase() as "NOTE" | "JOURNAL" } : {}),
        ...(body.mood !== undefined ? { mood: body.mood } : {}),
        ...(body.pinned !== undefined ? { pinned: body.pinned } : {}),
        ...(linkedTaskId !== undefined ? { linkedTaskId } : {}),
        version: { increment: 1 },
      },
      include: { linkedTask: { select: { title: true } } },
    });

    return jsonOk({ note: serializeNote(updated) });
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
    const existing = await prisma.note.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw new ApiError("Note not found", 404);

    await prisma.note.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
