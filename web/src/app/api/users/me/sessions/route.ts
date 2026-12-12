import { clerkClient } from "@clerk/nextjs/server";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { formatRelativeTime } from "@/lib/server/mappers";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { clerkUserId } = await requireAuth(req);
    const client = await clerkClient();
    const { data } = await client.sessions.getSessionList({ userId: clerkUserId, status: "active" });

    const sessions = data.map((s) => ({
      id: s.id,
      device: "Clerk session",
      platform: "web",
      place: "—",
      last: formatRelativeTime(new Date(s.lastActiveAt)),
      current: false,
    }));

    if (sessions[0]) {
      sessions[0].current = true;
      sessions[0].last = "Active now";
    }

    return jsonOk({ sessions });
  } catch (err) {
    return handleApiError(err);
  }
}