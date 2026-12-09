import { z } from "zod";
import {
  attachSessionCookie,
  createSession,
  generateOpaqueToken,
  hashPassword,
  hashToken,
} from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  city: z.string().trim().max(80).optional(),
  timezone: z.string().trim().max(80).optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, registerSchema);

    const sys = await prisma.systemSetting.findUnique({ where: { id: "global" } });
    if (sys && !sys.registrationOpen) {
      throw new ApiError("Registration is currently closed by the administrator", 403);
    }

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing && !existing.deletedAt) {
      throw new ApiError("An account with this email already exists", 409);
    }

    const userCount = await prisma.user.count({ where: { deletedAt: null } });
    const isFirstUser = userCount === 0;
    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash,
        role: isFirstUser ? "SUPER_ADMIN" : "USER",
        isPrimarySuperAdmin: isFirstUser,
        status: "ACTIVE",
        city: body.city || "Lahore",
        timezone: body.timezone || "Asia/Karachi",
        notificationPref: { create: {} },
        dashboardPref: { create: {} },
      },
    });

    const verifyRaw = generateOpaqueToken();
    await prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(verifyRaw),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: isFirstUser ? "Registered primary Super Admin" : "Registered account",
        target: user.email,
      },
    });

    const { token, session, ttlSeconds } = await createSession(user, req, true);
    const res = jsonOk(
      {
        user: serializeUser(user),
        token,
        sessionId: session.id,
        ...(process.env.NODE_ENV !== "production" ? { devVerificationToken: verifyRaw } : {}),
      },
      201,
    );
    attachSessionCookie(res, token, ttlSeconds);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
