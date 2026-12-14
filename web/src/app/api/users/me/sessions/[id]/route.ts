import { clerkClient } from "@clerk/nextjs/server";
import { requireAuth } from "@/lib/server/auth";
import { ApiError, corsOptions, handleApiError, jsonOk } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { clerkUserId } = await requireAuth(req);
    const { id } = await params;
    if (id.startsWith(`clerk:${clerkUserId}`)) {
      throw new ApiError("Use the account menu to sign out of the current session", 400);
    }

    const client = await clerkClient();
    const session = await client.sessions.getSession(id);
    if (session.userId !== clerkUserId) {
      throw new ApiError("Session not found", 404);
    }
    await client.sessions.revokeSession(id);
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}