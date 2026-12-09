import { z } from "zod";
import { clearSessionCookie, requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  city: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  widgets: z.array(z.string()).optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const dashboardPref = await prisma.dashboardPreference.findUnique({ where: { userId: user.id } });
    return jsonOk({
      user: serializeUser(user),
      widgets: dashboardPref?.widgets ?? ["schedule", "priorityTasks", "habits", "goals"],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, updateProfileSchema);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.email !== undefined ? { email: body.email } : {}),
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
      },
    });

    if (body.widgets) {
      await prisma.dashboardPreference.upsert({
        where: { userId: user.id },
        update: { widgets: body.widgets },
        create: { userId: user.id, widgets: body.widgets },
      });
    }

    return jsonOk({ user: serializeUser(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user } = await requireAuth(req);
    await prisma.$transaction([
      prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.user.delete({ where: { id: user.id } }),
    ]);

    const res = jsonOk({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
