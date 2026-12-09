import { corsOptions, jsonOk } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET() {
  const dbConfigured = Boolean(process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL);
  if (!dbConfigured) {
    return jsonOk({
      ok: true,
      database: "unconfigured",
      message: "Set DATABASE_URL in .env to connect Neon PostgreSQL.",
    });
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({ ok: true, database: "connected" });
  } catch (err) {
    return jsonOk(
      {
        ok: false,
        database: "error",
        message: err instanceof Error ? err.message : "Database connection failed",
      },
      503,
    );
  }
}
