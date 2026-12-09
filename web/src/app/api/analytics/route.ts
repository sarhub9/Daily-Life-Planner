import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { serializeHabit } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    const monOffset = (todayStart.getDay() + 6) % 7;
    weekStart.setDate(weekStart.getDate() - monOffset);

    const [tasks, events, habits, goals] = await Promise.all([
      prisma.task.findMany({ where: { userId: user.id, deletedAt: null } }),
      prisma.calendarEvent.findMany({ where: { userId: user.id, deletedAt: null } }),
      prisma.habit.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { logs: true },
      }),
      prisma.goal.findMany({ where: { userId: user.id, deletedAt: null } }),
    ]);

    const serializedHabits = habits.map(serializeHabit);
    const habitConsistency = serializedHabits.length
      ? Math.round(
          (serializedHabits.reduce(
            (sum, h) => sum + h.history.reduce((a, b) => a + b, 0),
            0,
          ) /
            (serializedHabits.length * 28)) *
            100,
        )
      : 0;

    const goalRate = goals.length
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0;

    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weeklyScores = dayLabels.map((day, idx) => {
      const dStart = new Date(weekStart.getTime() + idx * 86_400_000);
      const dEnd = new Date(dStart.getTime() + 86_400_000);
      const completedTasks = tasks.filter(
        (t) => t.status === "DONE" && t.completedAt && t.completedAt >= dStart && t.completedAt < dEnd,
      ).length;
      const dateStr = `${dStart.getFullYear()}-${String(dStart.getMonth() + 1).padStart(2, "0")}-${String(dStart.getDate()).padStart(2, "0")}`;
      const habitHits = habits.filter((h) => h.logs.some((l) => l.date === dateStr && l.completed)).length;
      const habitRatio = habits.length ? habitHits / habits.length : 0;
      const rawScore = Math.min(100, Math.round(completedTasks * 12 + habitRatio * 55 + 20));
      return { day, score: completedTasks === 0 && habitHits === 0 ? 0 : rawScore, tasks: completedTasks };
    });

    const endOfToday = new Date(todayStart.getTime() + 86_400_000);
    const monthlyTrend = Array.from({ length: 12 }, (_, idx) => {
      const wEnd = new Date(endOfToday.getTime() - (11 - idx) * 7 * 86_400_000);
      const wStart = new Date(wEnd.getTime() - 7 * 86_400_000);
      const done = tasks.filter(
        (t) => t.status === "DONE" && t.completedAt && t.completedAt >= wStart && t.completedAt < wEnd,
      ).length;
      const dueInWeek = tasks.filter(
        (t) => t.dueDate && t.dueDate >= wStart && t.dueDate < wEnd,
      ).length;
      if (done === 0 && dueInWeek === 0) return 0;
      const denom = Math.max(dueInWeek, done, 1);
      return Math.min(100, Math.round((done / denom) * 100));
    });

    const palette: Record<string, { label: string; color: string }> = {
      FOCUS: { label: "Deep work", color: "#f5b301" },
      MEETING: { label: "Meetings", color: "#f08a24" },
      APPOINTMENT: { label: "Appointments", color: "#3f9e6a" },
      BLOCK: { label: "Time blocks", color: "#4a90d9" },
      PERSONAL: { label: "Personal", color: "#9b6bd1" },
    };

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
      : [
          { label: "Deep work", value: 34, color: "#f5b301" },
          { label: "Meetings", value: 22, color: "#f08a24" },
          { label: "Appointments", value: 16, color: "#3f9e6a" },
          { label: "Time blocks", value: 14, color: "#4a90d9" },
          { label: "Personal", value: 14, color: "#9b6bd1" },
        ];

    return jsonOk({
      weeklyScores,
      monthlyTrend,
      timeDistribution,
      habitConsistency,
      goalRate,
      habits: serializedHabits,
      totalTasksDone: tasks.filter((t) => t.status === "DONE").length,
      totalTasks: tasks.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
