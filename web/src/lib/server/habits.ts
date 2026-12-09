import { prisma } from "./prisma";
import { isoDateStr } from "./mappers";

/** Recomputes current streak and bestStreak from completed HabitLogs. */
export async function recomputeHabitStreaks(habitId: string) {
  const habit = await prisma.habit.findUnique({
    where: { id: habitId },
    include: { logs: { where: { completed: true }, orderBy: { date: "desc" } } },
  });
  if (!habit) return null;

  const doneSet = new Set(habit.logs.map((l) => l.date));
  const today = new Date();
  let streak = 0;

  // Start counting from today if done today, otherwise from yesterday
  const todayKey = isoDateStr(today);
  const startOffset = doneSet.has(todayKey) ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (doneSet.has(isoDateStr(d))) {
      streak++;
    } else {
      break;
    }
  }

  const bestStreak = Math.max(habit.bestStreak, streak);
  return prisma.habit.update({
    where: { id: habitId },
    data: { streak, bestStreak, version: { increment: 1 } },
    include: { logs: true },
  });
}
