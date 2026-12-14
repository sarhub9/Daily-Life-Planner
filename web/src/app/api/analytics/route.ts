import { requireAuth } from "@/lib/server/auth";
import { computeAnalytics } from "@/lib/server/analytics-data";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const data = await computeAnalytics(user.id);
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}