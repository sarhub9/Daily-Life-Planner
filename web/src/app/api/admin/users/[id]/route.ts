import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/server/auth";
import { syncClerkPublicMetadata } from "@/lib/server/clerk-app-user";
import { ApiError, corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { formatRelativeTime, roleFromUi, roleToUi } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const patchUserSchema = z.object({
  role: z.enum(["User", "Super Admin", "USER", "SUPER_ADMIN"]).optional(),
  status: z.enum(["active", "suspended", "pending"]).optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user: actor } = await requireSuperAdmin(req);
    const { id } = await context.params;
    const body = await parseBody(req, patchUserSchema);

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target || target.deletedAt) {
      throw new ApiError("User not found", 404);
    }

    const actions: string[] = [];

    if (body.role !== undefined) {
      if (!actor.isPrimarySuperAdmin) {
        throw new ApiError("Only the primary Super Admin can assign or change roles", 403);
      }
      const nextRole = roleFromUi(body.role);
      if (target.isPrimarySuperAdmin && nextRole !== "SUPER_ADMIN") {
        throw new ApiError("The primary Super Admin cannot be demoted", 400);
      }
      if (nextRole !== target.role) {
        actions.push(`Changed role to ${roleToUi(nextRole)}`);
      }
    }

    const statusMap = { active: "ACTIVE", suspended: "SUSPENDED", pending: "PENDING" } as const;
    const nextStatus = body.status ? statusMap[body.status] : target.status;

    if (body.status !== undefined) {
      if (target.isPrimarySuperAdmin && nextStatus !== "ACTIVE") {
        throw new ApiError("The primary Super Admin cannot be suspended", 400);
      }
      if (target.role === "SUPER_ADMIN" && !actor.isPrimarySuperAdmin && nextStatus !== target.status) {
        throw new ApiError("Only the primary Super Admin can change another Super Admin's status", 403);
      }
      if (nextStatus !== target.status) {
        actions.push(
          nextStatus === "ACTIVE"
            ? target.status === "PENDING"
              ? "Approved account"
              : "Reactivated account"
            : "Suspended account",
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(body.role !== undefined ? { role: roleFromUi(body.role) } : {}),
        ...(body.status !== undefined ? { status: nextStatus } : {}),
      },
      include: {
        _count: {
          select: {
            sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } },
          },
        },
      },
    });

    if (updated.clerkUserId) {
      await syncClerkPublicMetadata(updated.clerkUserId, updated);
      if (nextStatus === "SUSPENDED") {
        const client = await clerkClient();
        const { data: sessions } = await client.sessions.getSessionList({
          userId: updated.clerkUserId,
          status: "active",
        });
        await Promise.all(sessions.map((s) => client.sessions.revokeSession(s.id)));
      }
    }

    for (const action of actions) {
      await prisma.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          action,
          target: updated.email,
        },
      });
    }

    return jsonOk({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: roleToUi(updated.role),
        isPrimarySuperAdmin: updated.isPrimarySuperAdmin,
        status: updated.status.toLowerCase(),
        joined: updated.createdAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        lastActive: formatRelativeTime(updated.lastActiveAt),
        devices: updated._count.sessions,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user: actor } = await requireSuperAdmin(req);
    const { id } = await context.params;

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target || target.deletedAt) {
      throw new ApiError("User not found", 404);
    }
    if (target.isPrimarySuperAdmin) {
      throw new ApiError("The primary Super Admin account cannot be deleted", 400);
    }
    if (target.role === "SUPER_ADMIN" && !actor.isPrimarySuperAdmin) {
      throw new ApiError("Only the primary Super Admin can delete a Super Admin account", 403);
    }

    if (target.clerkUserId) {
      const client = await clerkClient();
      await client.users.deleteUser(target.clerkUserId).catch(() => undefined);
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { deletedAt: new Date(), clerkUserId: null },
      }),
      prisma.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          action: "Deleted account",
          target: target.email,
        },
      }),
    ]);

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
