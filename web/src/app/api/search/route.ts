import { SEARCH_LIMIT_PER_TYPE, searchMatch, type SearchResultItem } from "@/lib/search-types";
import { requireAuth } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { prisma } from "@/lib/server/prisma";

export type { SearchResultItem };

const LIMIT = SEARCH_LIMIT_PER_TYPE;

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireAuth(req);
    const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
    if (q.length < 1) {
      return jsonOk({ results: [] as SearchResultItem[] });
    }

    const needle = q.toLowerCase();

    const [tasks, notes, events, goals, habits] = await Promise.all([
      prisma.task.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, title: true, category: true, status: true, tags: true, description: true },
        orderBy: { updatedAt: "desc" },
        take: 80,
      }),
      prisma.note.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, title: true, folder: true, kind: true, body: true },
        orderBy: { updatedAt: "desc" },
        take: 80,
      }),
      prisma.calendarEvent.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, title: true, type: true, location: true },
        orderBy: { startAt: "desc" },
        take: 80,
      }),
      prisma.goal.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, title: true, category: true },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
      prisma.habit.findMany({
        where: { userId: user.id, deletedAt: null },
        select: { id: true, name: true, frequency: true },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ]);

    const results: SearchResultItem[] = [];

    for (const t of tasks) {
      if (results.filter((r) => r.type === "task").length >= LIMIT) break;
      if (!searchMatch(needle, [t.title, t.description, t.category, ...t.tags])) continue;
      results.push({
        type: "task",
        id: t.id,
        title: t.title,
        subtitle: `${t.category} · ${t.status.replace("_", " ").toLowerCase()}`,
        href: `/tasks?q=${encodeURIComponent(q)}`,
      });
    }

    for (const n of notes) {
      if (results.filter((r) => r.type === "note").length >= LIMIT) break;
      if (!searchMatch(needle, [n.title, n.body, n.folder])) continue;
      results.push({
        type: "note",
        id: n.id,
        title: n.title,
        subtitle: n.folder,
        href: `/notes?id=${encodeURIComponent(n.id)}&q=${encodeURIComponent(q)}`,
      });
    }

    for (const e of events) {
      if (results.filter((r) => r.type === "event").length >= LIMIT) break;
      if (!searchMatch(needle, [e.title, e.location, e.type])) continue;
      results.push({
        type: "event",
        id: e.id,
        title: e.title,
        subtitle: e.type.toLowerCase(),
        href: `/calendar?q=${encodeURIComponent(q)}`,
      });
    }

    for (const g of goals) {
      if (results.filter((r) => r.type === "goal").length >= LIMIT) break;
      if (!searchMatch(needle, [g.title, g.category])) continue;
      results.push({
        type: "goal",
        id: g.id,
        title: g.title,
        subtitle: g.category,
        href: `/goals?q=${encodeURIComponent(q)}`,
      });
    }

    for (const h of habits) {
      if (results.filter((r) => r.type === "habit").length >= LIMIT) break;
      if (!searchMatch(needle, [h.name, h.frequency])) continue;
      results.push({
        type: "habit",
        id: h.id,
        title: h.name,
        subtitle: h.frequency,
        href: `/habits?q=${encodeURIComponent(q)}`,
      });
    }

    return jsonOk({ results: results.slice(0, 12) });
  } catch (err) {
    return handleApiError(err);
  }
}