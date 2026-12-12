export type SearchResultItem = {
  type: "task" | "note" | "event" | "goal" | "habit";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

export const SEARCH_LIMIT_PER_TYPE = 5;

export function searchMatch(needle: string, parts: (string | null | undefined)[]) {
  return parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(needle.toLowerCase());
}