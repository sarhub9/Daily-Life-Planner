import { z } from "zod";
import { requireSuperAdmin } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

const settingsSchema = z.object({
  registration: z.boolean().optional(),
  twoFactor: z.boolean().optional(),
  maintenance: z.boolean().optional(),
  permissions: z
    .object({
      USER: z.record(z.string(), z.boolean()),
    })
    .optional(),
  auditAction: z.string().optional(),
  auditTarget: z.string().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH(req: Request) {
  try {
    const { user: actor } = await requireSuperAdmin(req);
    const body = await parseBody(req, settingsSchema);

    const current = await prisma.systemSetting.upsert({
      where: { id: "global" },
      update: {},
      create: { id: "global" },
    });

    const updated = await prisma.systemSetting.update({
      where: { id: "global" },
      data: {
        ...(body.registration !== undefined ? { registrationOpen: body.registration } : {}),
        ...(body.twoFactor !== undefined ? { twoFactorAdmins: body.twoFactor } : {}),
        ...(body.maintenance !== undefined ? { maintenanceMode: body.maintenance } : {}),
        ...(body.permissions !== undefined ? { permissions: body.permissions } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: body.auditAction || "Updated system settings",
        target: body.auditTarget || "System settings",
      },
    });

    return jsonOk({
      settings: {
        registration: updated.registrationOpen,
        twoFactor: updated.twoFactorAdmins,
        maintenance: updated.maintenanceMode,
      },
      permissions: updated.permissions ?? current.permissions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
