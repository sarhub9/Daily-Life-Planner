import { serializeHabit } from "@/lib/server/mappers";
import { getPool } from "@/lib/server/prisma";

const palette: Record<string, { label: string; color: string }> = {
  FOCUS: { label: "Deep work", color: "#f5b301" },
  MEETING: { label: "Meetings", color: "#f08a24" },
  APPOINTMENT: { label: "Appointments", color: "#3f9e6a" },
  BLOCK: { label: "Time blocks", color: "#4a90d9" },
  PERSONAL: { label: "Personal", color: "#9b6bd1" },
};

export interface AnalyticsPayload {
  weeklyScores: { day: string; score: number; tasks: number }[];
  scoreDelta: number;
  monthlyTrend: number[];
  timeDistribution: { label: string; value: number; color: string }[];
  habitConsistency: number;
  goalRate: number;
  habits: ReturnType<typeof serializeHabit>[];
  totalTasksDone: number;
  totalTasks: number;
}

export async function computeAnalytics(userId: string): Promise<AnalyticsPayload> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  const monOffset = (todayStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - monOffset);

  const { rows } = await getPool().query<{
    tasks: Array<{ status: string; completedAt: string | null; dueDate: string | null }>;
    events: Array<{ type: string; startAt: string; endAt: string }>;
    habits: Array<Record<string, unknown>>;
    goals: Array<{ progress: number }>;
  }>(
    `SELECT
        COALESCE((
          SELECT json_agg(json_build_object('status', t.status, 'completedAt', t."completedAt", 'dueDate', t."dueDate"))
          FROM "Task" t WHERE t."userId" = $1 AND t."deletedAt" IS NULL
        ), '[]'::json) AS tasks,
        COALESCE((
          SELECT json_agg(json_build_object('type', e.type, 'startAt', e."startAt", 'endAt', e."endAt"))
          FROM "CalendarEvent" e WHERE e."userId" = $1 AND e."deletedAt" IS NULL
        ), '[]'::json) AS events,
        COALESCE((
          SELECT json_agg(h_row) FROM (
            SELECT h.*, COALESCE((
              SELECT json_agg(l) FROM "HabitLog" l WHERE l."habitId" = h.id
            ), '[]'::json) AS logs
            FROM "Habit" h WHERE h."userId" = $1 AND h."deletedAt" IS NULL
          ) h_row
        ), '[]'::json) AS habits,
        COALESCE((
          SELECT json_agg(json_build_object('progress', g.progress))
          FROM "Goal" g WHERE g."userId" = $1 AND g."deletedAt" IS NULL
        ), '[]'::json) AS goals`,
    [userId],
  );

  const row = rows[0];
  const tasks = (row?.tasks ?? []).map((t) => ({
    status: t.status,
    completedAt: t.completedAt ? new Date(t.completedAt) : null,
    dueDate: t.dueDate ? new Date(t.dueDate) : null,
  }));
  const events = (row?.events ?? []).map((e) => ({
    type: e.type,
    startAt: new Date(e.startAt),
    endAt: new Date(e.endAt),
  }));
  const rawHabits = (row?.habits ?? []).map((h) => ({
    ...(h as unknown as Parameters<typeof serializeHabit>[0]),
    createdAt: new Date(String(h.createdAt)),
    updatedAt: new Date(String(h.updatedAt)),
    deletedAt: null,
    logs: ((h.logs as Array<Record<string, unknown>>) ?? []).map((l) => ({
      ...(l as unknown as Parameters<typeof serializeHabit>[0]["logs"][number]),
      createdAt: new Date(String(l.createdAt)),
      updatedAt: new Date(String(l.updatedAt)),
    })),
  }));
  const goals = row?.goals ?? [];

  const serializedHabits = rawHabits.map(serializeHabit);
  const habitConsistency = serializedHabits.length
    ? Math.round(
        serializedHabits.reduce((sum, h) => {
          const created = h.createdAt ? new Date(h.createdAt) : todayStart;
          const createdStart = new Date(created.getFullYear(), created.getMonth(), created.getDate()).getTime();
          const ageDays = Math.floor((todayStart.getTime() - createdStart) / 86_400_000) + 1;
          const activeDays = Math.min(28, Math.max(1, ageDays));
          const slice = h.history.slice(-activeDays);
          const hits = slice.reduce((a, b) => a + b, 0);
          return sum + (hits / activeDays) * 100;
        }, 0) / serializedHabits.length,
      )
    : 0;

  const goalRate = goals.length
    ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
    : 0;

  const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const computeWeekScores = (baseStart: Date) =>
    dayLabels.map((day, idx) => {
      const dStart = new Date(baseStart.getTime() + idx * 86_400_000);
      const dEnd = new Date(dStart.getTime() + 86_400_000);
      const completedTasks = tasks.filter(
        (t) => t.status === "DONE" && t.completedAt && t.completedAt >= dStart && t.completedAt < dEnd,
      ).length;
      const dateStr = `${dStart.getFullYear()}-${String(dStart.getMonth() + 1).padStart(2, "0")}-${String(dStart.getDate()).padStart(2, "0")}`;
      const habitHits = rawHabits.filter((h) =>
        h.logs.some((l) => l.date === dateStr && l.completed),
      ).length;
      const habitRatio = rawHabits.length ? habitHits / rawHabits.length : 0;
      const rawScore = Math.min(100, Math.round(completedTasks * 12 + habitRatio * 55 + 20));
      return { day, score: completedTasks === 0 && habitHits === 0 ? 0 : rawScore, tasks: completedTasks };
    });

  const weeklyScores = computeWeekScores(weekStart);
  const prevWeekStart = new Date(weekStart.getTime() - 7 * 86_400_000);
  const prevWeeklyScores = computeWeekScores(prevWeekStart);
  const currAvg = weeklyScores.length
    ? Math.round(weeklyScores.reduce((a, d) => a + d.score, 0) / weeklyScores.length)
    : 0;
  const prevAvg = prevWeeklyScores.length
    ? Math.round(prevWeeklyScores.reduce((a, d) => a + d.score, 0) / prevWeeklyScores.length)
    : 0;
  const scoreDelta = currAvg - prevAvg;

  const endOfToday = new Date(todayStart.getTime() + 86_400_000);
  const monthlyTrend = Array.from({ length: 12 }, (_, idx) => {
    const wEnd = new Date(endOfToday.getTime() - (11 - idx) * 7 * 86_400_000);
    const wStart = new Date(wEnd.getTime() - 7 * 86_400_000);
    const done = tasks.filter(
      (t) => t.status === "DONE" && t.completedAt && t.completedAt >= wStart && t.completedAt < wEnd,
    ).length;
    const dueInWeek = tasks.filter((t) => t.dueDate && t.dueDate >= wStart && t.dueDate < wEnd).length;
    if (done === 0 && dueInWeek === 0) return 0;
    const denom = Math.max(dueInWeek, done, 1);
    return Math.min(100, Math.round((done / denom) * 100));
  });

  const minutesByType = new Map<string, number>();
  let totalMinutes = 0;
  for (const ev of events) {
    const mins = Math.max(15, (ev.endAt.getTime() - ev.startAt.getTime()) / 60_000);
    minutesByType.set(ev.type, (minutesByType.get(ev.type) || 0) + mins);
    totalMinutes += mins;
  }

  const timeDistribution = totalMinutes
    ? Array.from(minutesByType.entries()).map(([type, mins]) => ({
        label: palette[type]?.label || type,
        value: Math.round((mins / totalMinutes) * 100),
        color: palette[type]?.color || "#f5b301",
      }))
    : [];

  const totalTasksDone = tasks.filter((t) => t.status === "DONE").length;

  return {
    weeklyScores,
    scoreDelta,
    monthlyTrend,
    timeDistribution,
    habitConsistency,
    goalRate,
    habits: serializedHabits,
    totalTasksDone,
    totalTasks: tasks.length,
  };
}

export function analyticsSummary(data: AnalyticsPayload, range: "week" | "month") {
  const avg = data.weeklyScores.length
    ? Math.round(data.weeklyScores.reduce((a, d) => a + d.score, 0) / data.weeklyScores.length)
    : 0;
  const totalTasksWeek = data.weeklyScores.reduce((a, d) => a + d.tasks, 0);
  const best = data.weeklyScores.reduce(
    (m, d) => (d.score > m.score ? d : m),
    data.weeklyScores[0] ?? { day: "Mon", score: 0, tasks: 0 },
  );

  return {
    range,
    generatedAt: new Date().toISOString(),
    productivityScoreAvg: avg,
    tasksCompletedThisWeek: totalTasksWeek,
    habitConsistencyPercent: data.habitConsistency,
    goalAchievementPercent: data.goalRate,
    bestDay: best,
    weeklyScores: data.weeklyScores,
    monthlyTrend: data.monthlyTrend,
    timeDistribution: data.timeDistribution,
    totals: {
      tasksDone: data.totalTasksDone,
      tasksOpen: data.totalTasks - data.totalTasksDone,
    },
  };
}