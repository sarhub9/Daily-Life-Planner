import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user, session } = await requireAuth(req);
    return jsonOk({
      user: serializeUser(user),
      session: {
        id: session.id,
        deviceName: session.deviceName,
        platform: session.platform,
        lastActiveAt: session.lastActiveAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
