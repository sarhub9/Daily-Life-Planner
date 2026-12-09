import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { formatRelativeTime } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user, session } = await requireAuth(req);
    const sessions = await prisma.session.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastActiveAt: "desc" },
    });

    return jsonOk({
      sessions: sessions.map((s) => ({
        id: s.id,
        device: s.deviceName,
        platform: s.platform.toLowerCase(),
        place: s.location || s.ipAddress || "Unknown location",
        last: s.id === session.id ? "Active now" : formatRelativeTime(s.lastActiveAt),
        current: s.id === session.id,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
