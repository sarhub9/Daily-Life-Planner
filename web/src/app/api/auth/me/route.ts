import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user, clerkUserId } = await requireAuth(req);
    return jsonOk({
      user: serializeUser(user),
      session: {
        id: `clerk:${clerkUserId}`,
        deviceName: "Clerk session",
        platform: "WEB",
        lastActiveAt: user.lastActiveAt.toISOString(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}