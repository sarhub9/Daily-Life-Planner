export type SearchResult = {
  type: 'task' | 'note' | 'event' | 'goal' | 'habit';
  id: string;
  title: string;
  subtitle?: string;
};

/** Whole phrase OR any single word of the query found anywhere in the text. */
export function searchMatch(needle: string, parts: (string | null | undefined)[]) {
  const hay = parts.filter(Boolean).join(' ').toLowerCase();
  const q = needle.trim().toLowerCase();
  if (!q) return false;
  if (hay.includes(q)) return true;
  return q.split(/\s+/).some((w) => w.length > 0 && hay.includes(w));
}
