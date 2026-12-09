import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, session } = await requireAuth(req);
    const { id } = await context.params;
    if (id === session.id) {
      throw new ApiError("Use /api/auth/logout to end your current session", 400);
    }

    const target = await prisma.session.findFirst({ where: { id, userId: user.id } });
    if (!target) {
      throw new ApiError("Session not found", 404);
    }

    await prisma.session.update({ where: { id }, data: { revokedAt: new Date() } });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
