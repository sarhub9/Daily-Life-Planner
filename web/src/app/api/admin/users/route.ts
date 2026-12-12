import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/server/auth";
import { syncClerkPublicMetadata } from "@/lib/server/clerk-app-user";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { formatRelativeTime, roleFromUi, roleToUi } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128).optional().default("ChangeMe123!"),
  role: z.enum(["User", "Super Admin", "USER", "SUPER_ADMIN"]).default("User"),
  status: z.enum(["active", "suspended", "pending"]).optional().default("pending"),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const { user: actor } = await requireSuperAdmin(req);
    const body = await parseBody(req, createUserSchema);
    const targetRole = roleFromUi(body.role);

    if (targetRole === "SUPER_ADMIN" && !actor.isPrimarySuperAdmin) {
      throw new ApiError("Only the primary Super Admin can grant the Super Admin role", 403);
    }

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      throw new ApiError("A user with this email already exists", 409);
    }

    const statusMap = { active: "ACTIVE", suspended: "SUSPENDED", pending: "PENDING" } as const;
    const status = statusMap[body.status];
    const nameParts = body.name.trim().split(/\s+/);
    const firstName = nameParts[0] || body.name;
    const lastName = nameParts.slice(1).join(" ") || undefined;

    const created = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        role: targetRole,
        isPrimarySuperAdmin: false,
        status,
        emailVerifiedAt: status === "ACTIVE" ? new Date() : null,
        notificationPref: { create: {} },
        dashboardPref: { create: {} },
      },
    });

    const client = await clerkClient();
    const clerkUser = await client.users.createUser({
      emailAddress: [body.email],
      firstName,
      lastName,
      password: body.password,
      externalId: created.id,
      skipPasswordChecks: false,
    });
    await prisma.user.update({
      where: { id: created.id },
      data: { clerkUserId: clerkUser.id },
    });
    await syncClerkPublicMetadata(clerkUser.id, { ...created, role: targetRole, status });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: `Created account (${roleToUi(created.role)})`,
        target: created.email,
      },
    });

    return jsonOk(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: roleToUi(created.role),
          isPrimarySuperAdmin: created.isPrimarySuperAdmin,
          status: created.status.toLowerCase(),
          joined: created.createdAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          lastActive: formatRelativeTime(created.lastActiveAt),
          devices: 0,
        },
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}
