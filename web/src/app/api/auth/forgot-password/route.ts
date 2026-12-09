import { z } from "zod";
import { generateOpaqueToken, hashToken } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, forgotSchema);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    let devResetToken: string | undefined;

    if (user && !user.deletedAt) {
      const raw = generateOpaqueToken(24);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(raw),
          expiresAt: new Date(Date.now() + 1000 * 60 * 30), // 30 min
        },
      });
      if (process.env.NODE_ENV !== "production") {
        devResetToken = raw;
      }
    }

    return jsonOk({
      ok: true,
      message: "If that email exists, a reset link is on its way.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
