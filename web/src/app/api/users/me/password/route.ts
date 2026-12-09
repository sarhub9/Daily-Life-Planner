import { z } from "zod";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH(req: Request) {
  try {
    const { user, session } = await requireAuth(req);
    const body = await parseBody(req, passwordSchema);

    const valid = await verifyPassword(body.currentPassword, user.passwordHash);
    if (!valid) {
      throw new ApiError("Current password is incorrect", 400);
    }

    const passwordHash = await hashPassword(body.newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.updateMany({
        where: { userId: user.id, id: { not: session.id }, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
