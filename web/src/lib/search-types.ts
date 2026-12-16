export type SearchResultItem = {
  type: "task" | "note" | "event" | "goal" | "habit";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

export const SEARCH_LIMIT_PER_TYPE = 5;

/**
 * Forgiving match: the whole phrase, or ANY single word of the query, found anywhere in the text.
 * e.g. "buy milk" also finds "Milk run" because "milk" alone matches.
 */
export function searchMatch(needle: string, parts: (string | null | undefined)[]) {
  const hay = parts.filter(Boolean).join(" ").toLowerCase();
  const q = needle.trim().toLowerCase();
  if (!q) return false;
  if (hay.includes(q)) return true;
  return q.split(/\s+/).some((w) => w.length > 0 && hay.includes(w));
}
