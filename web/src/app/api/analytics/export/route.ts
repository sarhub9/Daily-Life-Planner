import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { analyticsSummary, computeAnalytics } from "@/lib/server/analytics-data";
import { corsOptions, handleApiError } from "@/lib/server/http";
import { serializeUser } from "@/lib/server/mappers";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": process.env.CORS_ORIGIN || "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Platform, X-Device-Name",
};

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const rangeParam = searchParams.get("range");
    const range = rangeParam === "month" ? "month" : "week";

    const data = await computeAnalytics(user.id);
    const report = {
      ...analyticsSummary(data, range),
      user: serializeUser(user),
      habits: data.habits.map((h) => ({
        id: h.id,
        name: h.name,
        streak: h.streak,
        consistencyLast28Days: h.history.length
          ? Math.round((h.history.reduce((a, b) => a + b, 0) / h.history.length) * 100)
          : 0,
      })),
    };

    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `daily-life-planner-analytics-${range}-${stamp}.json`;
    const body = JSON.stringify(report, null, 2);

    return new NextResponse(body, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}