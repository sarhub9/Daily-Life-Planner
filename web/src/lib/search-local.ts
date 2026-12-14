import { getCached } from "@/lib/data-cache";
import {
  SEARCH_LIMIT_PER_TYPE,
  searchMatch,
  type SearchResultItem,
} from "@/lib/search-types";
import type { CalendarEvent, Goal, Habit, Note, Task } from "@/lib/types";

export function searchFromClientCache(q: string): SearchResultItem[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];

  const tasks = getCached<{ tasks: Task[] }>("/api/tasks")?.tasks ?? [];
  const notes = getCached<{ notes: Note[] }>("/api/notes")?.notes ?? [];
  const events = getCached<{ events: CalendarEvent[] }>("/api/events")?.events ?? [];
  const goals = getCached<{ goals: Goal[] }>("/api/goals")?.goals ?? [];
  const habits = getCached<{ habits: Habit[] }>("/api/habits")?.habits ?? [];

  const results: SearchResultItem[] = [];
  const enc = encodeURIComponent(q.trim());

  for (const t of tasks) {
    if (results.filter((r) => r.type === "task").length >= SEARCH_LIMIT_PER_TYPE) break;
    if (!searchMatch(needle, [t.title, t.description, t.category, ...t.tags])) continue;
    results.push({
      type: "task",
      id: t.id,
      title: t.title,
      subtitle: `${t.category} · ${t.status.replace("_", " ").toLowerCase()}`,
      href: `/tasks?q=${enc}`,
    });
  }

  for (const n of notes) {
    if (results.filter((r) => r.type === "note").length >= SEARCH_LIMIT_PER_TYPE) break;
    if (!searchMatch(needle, [n.title, n.body, n.folder, ...n.tags])) continue;
    results.push({
      type: "note",
      id: n.id,
      title: n.title,
      subtitle: n.folder,
      href: `/notes?id=${encodeURIComponent(n.id)}&q=${enc}`,
    });
  }

  for (const e of events) {
    if (results.filter((r) => r.type === "event").length >= SEARCH_LIMIT_PER_TYPE) break;
    if (!searchMatch(needle, [e.title, e.description, e.location, e.type])) continue;
    results.push({
      type: "event",
      id: e.id,
      title: e.title,
      subtitle: e.type,
      href: `/calendar?q=${enc}`,
    });
  }

  for (const g of goals) {
    if (results.filter((r) => r.type === "goal").length >= SEARCH_LIMIT_PER_TYPE) break;
    if (!searchMatch(needle, [g.title, g.category])) continue;
    results.push({
      type: "goal",
      id: g.id,
      title: g.title,
      subtitle: g.category,
      href: `/goals?q=${enc}`,
    });
  }

  for (const h of habits) {
    if (results.filter((r) => r.type === "habit").length >= SEARCH_LIMIT_PER_TYPE) break;
    if (!searchMatch(needle, [h.name, h.frequency])) continue;
    results.push({
      type: "habit",
      id: h.id,
      title: h.name,
      subtitle: h.frequency,
      href: `/habits?q=${enc}`,
    });
  }

  return results.slice(0, 12);
}