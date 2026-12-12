"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { apiFetch } from "@/lib/api-client";
import { searchFromClientCache } from "@/lib/search-local";
import type { SearchResultItem } from "@/lib/search-types";
import { cn } from "@/components/ui";

const typeLabel: Record<SearchResultItem["type"], string> = {
  task: "Task",
  note: "Note",
  event: "Event",
  goal: "Goal",
  habit: "Habit",
};

export type GlobalSearchHandle = {
  focus: () => void;
};

interface GlobalSearchProps {
  compact?: boolean;
  className?: string;
}

export const GlobalSearch = forwardRef<GlobalSearchHandle, GlobalSearchProps>(function GlobalSearch(
  { compact, className },
  ref,
) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [active, setActive] = useState(0);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }));

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      setResults([]);
      router.push(href);
    },
    [router],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setResults([]);
      setLoading(false);
      setFetchError(false);
      return;
    }

    const t = setTimeout(() => {
      setLoading(true);
      setFetchError(false);
      apiFetch<{ results: SearchResultItem[] }>(`/api/search?q=${encodeURIComponent(q)}`)
        .then((data) => {
          setResults(data.results ?? []);
          setActive(0);
        })
        .catch(() => {
          const cached = searchFromClientCache(q);
          setResults(cached);
          setFetchError(cached.length === 0);
          setActive(0);
        })
        .finally(() => setLoading(false));
    }, 280);

    return () => clearTimeout(t);
  }, [query]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
      return;
    }
    if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (results.length && open) {
        go(results[active]?.href ?? `/tasks?q=${encodeURIComponent(query.trim())}`);
      } else if (query.trim()) {
        go(`/tasks?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  const showPanel = open && query.trim().length > 0;

  return (
    <div ref={rootRef} className={cn("relative min-w-0 flex-1", className)}>
      <Search
        size={compact ? 19 : 18}
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-2",
          compact ? "left-4" : "left-4",
        )}
      />
      <input
        ref={inputRef}
        type="search"
        aria-label="Search"
        aria-expanded={showPanel}
        aria-autocomplete="list"
        role="combobox"
        placeholder={compact ? "Search tasks, notes..." : "Search tasks, notes, events..."}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={cn(
          "h-12 w-full rounded-full border border-line bg-white text-[13px] shadow-card placeholder:text-muted focus:border-amber-500 focus:outline-2 focus:outline-amber-300 sm:text-[15px]",
          compact ? "pl-11 pr-4" : "pl-12 pr-10",
        )}
      />
      {showPanel ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-80 overflow-auto rounded-2xl border border-line bg-white py-2 shadow-pop"
        >
          {loading && results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">Searching…</p>
          ) : null}
          {!loading && results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">
              {fetchError
                ? "Search could not load. Check your connection and try again."
                : `No matches. Press Enter to search tasks for “${query.trim()}”.`}
            </p>
          ) : null}
          {results.map((r, i) => (
            <button
              key={`${r.type}-${r.id}`}
              type="button"
              role="option"
              aria-selected={i === active}
              className={cn(
                "flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-amber-50",
                i === active && "bg-amber-50",
              )}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r.href)}
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                {typeLabel[r.type]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{r.title}</span>
                {r.subtitle ? (
                  <span className="block truncate text-xs text-muted">{r.subtitle}</span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
});