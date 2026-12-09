import { clearSessionCookie, getAuthContext } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const ctx = await getAuthContext(req);
    if (ctx) {
      await prisma.session.update({
        where: { id: ctx.session.id },
        data: { revokedAt: new Date() },
      });
    }
    const res = jsonOk({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
