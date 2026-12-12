import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import {
  serializeEvent,
  serializeGoal,
  serializeHabit,
  serializeTask,
  serializeUser,
} from "@/lib/server/mappers";
import { getPool } from "@/lib/server/prisma";

function parsePgTimestamp(val: unknown): Date {
  const s = String(val);
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(s)) return new Date(s);
  return new Date(`${s}Z`);
}

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);

    // Execute all dashboard reads in a single PostgreSQL round-trip.
    const { rows } = await getPool().query<{
      tasks: Array<Record<string, unknown>>;
      events: Array<Record<string, unknown>>;
      habits: Array<Record<string, unknown>>;
      goals: Array<Record<string, unknown>>;
      unread: number;
      widgets: unknown;
    }>(
      `SELECT
        COALESCE((
          SELECT json_agg(t_row) FROM (
            SELECT t.*, COALESCE((
              SELECT json_agg(st ORDER BY st.position ASC)
              FROM "Subtask" st WHERE st."taskId" = t.id
            ), '[]'::json) AS subtasks
            FROM "Task" t
            WHERE t."userId" = $1 AND t."deletedAt" IS NULL
            ORDER BY t."dueDate" ASC NULLS LAST, t."createdAt" DESC
          ) t_row
        ), '[]'::json) AS tasks,
        COALESCE((
          SELECT json_agg(e_row) FROM (
            SELECT * FROM "CalendarEvent" e
            WHERE e."userId" = $1 AND e."deletedAt" IS NULL
            ORDER BY e."startAt" ASC
          ) e_row
        ), '[]'::json) AS events,
        COALESCE((
          SELECT json_agg(h_row) FROM (
            SELECT h.*, COALESCE((
              SELECT json_agg(l) FROM "HabitLog" l WHERE l."habitId" = h.id
            ), '[]'::json) AS logs
            FROM "Habit" h
            WHERE h."userId" = $1 AND h."deletedAt" IS NULL
            ORDER BY h."createdAt" ASC
          ) h_row
        ), '[]'::json) AS habits,
        COALESCE((
          SELECT json_agg(g_row) FROM (
            SELECT g.*, COALESCE((
              SELECT json_agg(m ORDER BY m.position ASC)
              FROM "Milestone" m WHERE m."goalId" = g.id
            ), '[]'::json) AS milestones
            FROM "Goal" g
            WHERE g."userId" = $1 AND g."deletedAt" IS NULL
            ORDER BY g."updatedAt" DESC
          ) g_row
        ), '[]'::json) AS goals,
        (
          SELECT COUNT(*)::int FROM "AppNotification" n
          WHERE n."userId" = $1 AND n.unread = true AND n."deletedAt" IS NULL
        ) AS unread,
        (
          SELECT dp.widgets FROM "DashboardPreference" dp WHERE dp."userId" = $1 LIMIT 1
        ) AS widgets`,
      [user.id],
    );

    const row = rows[0];
    const tasks = (row?.tasks ?? []).map((t) =>
      serializeTask({
        ...(t as unknown as Parameters<typeof serializeTask>[0]),
        dueDate: t.dueDate ? parsePgTimestamp(t.dueDate) : null,
        completedAt: t.completedAt ? parsePgTimestamp(t.completedAt) : null,
        createdAt: parsePgTimestamp(t.createdAt),
        updatedAt: parsePgTimestamp(t.updatedAt),
        deletedAt: null,
        subtasks: ((t.subtasks as Array<Record<string, unknown>>) ?? []).map((s) => ({
          ...(s as unknown as Parameters<typeof serializeTask>[0]["subtasks"][number]),
          createdAt: parsePgTimestamp(s.createdAt),
          updatedAt: parsePgTimestamp(s.updatedAt),
        })),
      }),
    );

    const events = (row?.events ?? []).map((e) =>
      serializeEvent(
        {
          ...(e as unknown as Parameters<typeof serializeEvent>[0]),
          startAt: parsePgTimestamp(e.startAt),
          endAt: parsePgTimestamp(e.endAt),
          createdAt: parsePgTimestamp(e.createdAt),
          updatedAt: parsePgTimestamp(e.updatedAt),
          deletedAt: null,
        },
        { timeZone: user.timezone },
      ),
    );

    const habits = (row?.habits ?? []).map((h) =>
      serializeHabit({
        ...(h as unknown as Parameters<typeof serializeHabit>[0]),
        createdAt: parsePgTimestamp(h.createdAt),
        updatedAt: parsePgTimestamp(h.updatedAt),
        deletedAt: null,
        logs: ((h.logs as Array<Record<string, unknown>>) ?? []).map((l) => ({
          ...(l as unknown as Parameters<typeof serializeHabit>[0]["logs"][number]),
          createdAt: parsePgTimestamp(l.createdAt),
          updatedAt: parsePgTimestamp(l.updatedAt),
        })),
      }),
    );

    const goals = (row?.goals ?? []).map((g) =>
      serializeGoal({
        ...(g as unknown as Parameters<typeof serializeGoal>[0]),
        deadline: g.deadline ? parsePgTimestamp(g.deadline) : null,
        createdAt: parsePgTimestamp(g.createdAt),
        updatedAt: parsePgTimestamp(g.updatedAt),
        deletedAt: null,
        milestones: ((g.milestones as Array<Record<string, unknown>>) ?? []).map((m) => ({
          ...(m as unknown as Parameters<typeof serializeGoal>[0]["milestones"][number]),
          createdAt: parsePgTimestamp(m.createdAt),
          updatedAt: parsePgTimestamp(m.updatedAt),
        })),
      }),
    );

    return jsonOk({
      user: serializeUser(user),
      tasks,
      events,
      habits,
      goals,
      unreadNotifications: row?.unread ?? 0,
      widgets: row?.widgets ?? ["schedule", "priorityTasks", "habits", "goals"],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
