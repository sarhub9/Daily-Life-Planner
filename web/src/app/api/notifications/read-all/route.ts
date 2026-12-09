import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    await prisma.appNotification.updateMany({
      where: { userId: user.id, unread: true, deletedAt: null },
      data: { unread: false },
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
