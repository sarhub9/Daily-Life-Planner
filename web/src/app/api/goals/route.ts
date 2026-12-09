import { z } from "zod";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk, parseBody } from "@/lib/server/http";
import { serializeGoal } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(60).default("Career"),
  term: z.enum(["short", "long"]).default("short"),
  target: z.string().trim().max(120).default("Not set"),
  deadline: z.string().nullable().optional(),
  milestones: z
    .array(z.object({ title: z.string().trim().min(1), done: z.boolean().default(false) }))
    .default([{ title: "First milestone", done: false }]),
});

function parseDeadline(raw?: string | null): Date | null {
  if (!raw || raw === "No deadline") return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  const withYear = new Date(`${raw} ${new Date().getFullYear()}`);
  return Number.isNaN(withYear.getTime()) ? null : withYear;
}

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const goals = await prisma.goal.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { milestones: true },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ goals: goals.map(serializeGoal) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseBody(req, createGoalSchema);

    const doneCount = body.milestones.filter((m) => m.done).length;
    const progress = body.milestones.length
      ? Math.round((doneCount / body.milestones.length) * 100)
      : 0;

    const created = await prisma.goal.create({
      data: {
        userId: user.id,
        title: body.title,
        category: body.category,
        term: body.term.toUpperCase() as "SHORT" | "LONG",
        target: body.target || "Not set",
        deadline: parseDeadline(body.deadline),
        progress,
        milestones: {
          create: body.milestones.map((m, idx) => ({
            title: m.title,
            done: m.done,
            position: idx,
          })),
        },
      },
      include: { milestones: true },
    });

    return jsonOk({ goal: serializeGoal(created) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
