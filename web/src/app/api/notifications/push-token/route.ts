import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

const pushTokenSchema = z.object({
  token: z.string().min(10),
  platform: z.enum(["WEB", "ANDROID", "IOS", "web", "android", "ios"]).default("ANDROID"),
  deviceId: z.string().optional(),
});

export async function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, pushTokenSchema);
    const platform = body.platform.toUpperCase() as "WEB" | "ANDROID" | "IOS";

    const saved = await prisma.pushToken.upsert({
      where: { token: body.token },
      update: { userId: user.id, platform, deviceId: body.deviceId || null },
      create: { userId: user.id, token: body.token, platform, deviceId: body.deviceId || null },
    });

    return jsonOk({ id: saved.id, ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
