import { z } from "zod";
import { attachSessionCookie, createSession, verifyPassword } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(true),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, loginSchema);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || user.deletedAt) {
      throw new ApiError("Invalid email or password", 401);
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      throw new ApiError("Invalid email or password", 401);
    }

    if (user.status === "SUSPENDED") {
      throw new ApiError("Your account has been suspended", 403);
    }
    if (user.status === "PENDING") {
      throw new ApiError("Your account is pending approval by a Super Admin", 403);
    }

    if (user.role !== "SUPER_ADMIN") {
      const sys = await prisma.systemSetting.findUnique({ where: { id: "global" } });
      if (sys?.maintenanceMode) {
        throw new ApiError("System is currently in maintenance mode", 503);
      }
    }

    const { token, session, ttlSeconds } = await createSession(user, req, body.rememberMe);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    const res = jsonOk({
      user: serializeUser(user),
      token,
      sessionId: session.id,
    });
    attachSessionCookie(res, token, ttlSeconds);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
