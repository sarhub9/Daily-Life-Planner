"use client";

import {
  ArrowLeft,
  Bold,
  BookHeart,
  FileText,
  Folder,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pin,
  Plus,
  Search,
  Tag as TagIcon,
  Trash2,
  Underline,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotesSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Badge,
  Button,
  Card,
  cn,
  IconButton,
  Input,
  PageHeader,
  Modal,
  Select,
  useConfirm,
} from "@/components/ui";
import { noteFolders, notes as seed, tasks as seedTasks } from "@/lib/mock";
import type { Note } from "@/lib/types";

const moods = ["😞", "😕", "😐", "🙂", "😄"];

function toHtml(body: string) {
  return body
    .split("\n")
    .map((l) => (l.trim() ? `<div>${l}</div>` : "<div><br></div>"))
    .join("");
}

/** Uncontrolled rich-text area: HTML is set once per note so the caret never jumps. */
function Editor({
  initial,
  onChange,
  editorRef,
}: {
  initial: string;
  onChange: (text: string) => void;
  editorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [html] = useState(() => toHtml(initial));
  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Note body"
      onInput={(e) => onChange(e.currentTarget.innerText)}
      className="mt-4 min-h-32 flex-1 text-sm leading-relaxed focus:outline-none [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface NotesPayload {
  notes: Note[];
  taskOptions?: Array<{ id: string; title: string }>;
}

export default function NotesPage() {
  const { dbReady } = useAuth();
  const [fallbackNotes, setFallbackNotes] = useState<Note[]>(seed);
  const { data, loading } = useCachedQuery<NotesPayload>(
    "/api/notes",
    dbReady,
    dbReady ? { notes: [], taskOptions: [] } : { notes: fallbackNotes, taskOptions: seedTasks.map((t) => ({ id: t.id, title: t.title })) },
  );
  const notes = dbReady ? data.notes : fallbackNotes;
  const tasks = dbReady
    ? data.taskOptions ?? []
    : seedTasks.map((t) => ({ id: t.id, title: t.title }));
  const [folder, setFolder] = useState("All notes");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>(() => (dbReady ? "" : seed[0].id));
  // phones show either the list or the editor, never both stacked
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get("q");
    if (initialQ) setQ(initialQ);
    const noteId = params.get("id");
    if (noteId) setActiveId(noteId);
  }, []);

  const allTags = useMemo(
    () => Array.from(new Set(notes.flatMap((n) => n.tags))).sort(),
    [notes],
  );

  const filtered = notes
    .filter(
      (n) =>
        (folder === "All notes" || n.folder === folder) &&
        (!tag || n.tags.includes(tag)) &&
        (!q || (n.title + n.body + n.tags.join(" ")).toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));

  const active = notes.find((n) => n.id === activeId) ?? filtered[0];

  const update = (patch: Partial<Note>) => {
    if (!active || creating) return;
    const id = active.id;
    if (!dbReady) {
      setFallbackNotes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)));
      return;
    }
    mutateCache<NotesPayload>("/api/notes", (prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void apiFetch(`/api/notes/${id}`, { method: "PATCH", json: patch }).catch(() => {
        void revalidateKey("/api/notes", true);
      });
    }, 350);
  };

  const create = async (kind: Note["kind"]) => {
    if (creating) return;
    setCreating(true);
    setActiveId("");
    const payload = {
      title: kind === "journal" ? "Today's reflection" : "Untitled note",
      body: "",
      folder: kind === "journal" ? "Journal" : folder === "All notes" ? "Personal" : folder,
      tags: [] as string[],
      kind,
      mood: kind === "journal" ? (3 as const) : undefined,
    };
    if (dbReady) {
      try {
        const res = await apiFetch<{ note: Note }>("/api/notes", {
          method: "POST",
          json: payload,
        }).catch(() => null);
        if (res?.note) {
          mutateCache<NotesPayload>("/api/notes", (prev) => ({
            ...prev,
            notes: [res.note, ...prev.notes],
          }));
          setActiveId(res.note.id);
          setEditing(true);
        }
      } finally {
        setCreating(false);
      }
      return;
    }
    const n: Note = {
      id: crypto.randomUUID(),
      ...payload,
      excerpt: "",
      updated: "Just now",
    };
    setFallbackNotes((ns) => [n, ...ns]);
    setActiveId(n.id);
    setEditing(true);
    setCreating(false);
  };

  const [confirm, confirmNode] = useConfirm();
  const removeNote = async (id: string) => {
    const n = notes.find((x) => x.id === id);
    if (!(await confirm({ title: "Delete note?", message: `“${n?.title || "This note"}” will be deleted permanently.` }))) return;
    if (!dbReady) {
      setFallbackNotes((ns) => ns.filter((n) => n.id !== id));
      if (activeId === id) {
        setActiveId("");
        setEditing(false);
      }
      return;
    }
    mutateCache<NotesPayload>("/api/notes", (prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
    if (activeId === id) {
      setActiveId("");
      setEditing(false);
    }
    try {
      await apiFetch(`/api/notes/${id}`, { method: "DELETE" });
    } catch {
      void revalidateKey("/api/notes", true);
    }
  };

  const cmd = (c: string) => {
    document.execCommand(c);
    editorRef.current?.focus();
  };

  return (
    <>
      <PageHeader
        eyebrow="Notes and personal journal"
        title="Notes & Journal"
        description="Quick notes, daily reflections and mood tracking in one searchable place."
        actions={
          <>
            <Button variant="outline" onClick={() => create("journal")}>
              <BookHeart size={20} /> New journal entry
            </Button>
            <Button onClick={() => create("note")}>
              <Plus size={20} /> New note
            </Button>
          </>
        }
      />

      {loading ? (
        <NotesSkeleton />
      ) : (
      <>
      <div className={cn("-mx-4 mb-4 space-y-2.5 px-4 lg:hidden", editing && "hidden")}>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {noteFolders.map((f) => (
            <button
              key={f}
              onClick={() => setFolder(f)}
              aria-pressed={folder === f}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition",
                folder === f ? "gradient-amber border-transparent" : "border-line bg-[var(--glass)] text-ink-2",
              )}
            >
              {f}
              <span className="text-xs opacity-60">
                {f === "All notes" ? notes.length : notes.filter((n) => n.folder === f).length}
              </span>
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {allTags.map((t) => (
            <button
              key={t}
              onClick={() => setTag(tag === t ? null : t)}
              aria-pressed={tag === t}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition",
                tag === t ? "bg-ink text-[color:var(--cream)]" : "border border-line bg-[var(--glass)] text-ink-2",
              )}
            >
              #{t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[15rem_20rem_1fr]">
        {/* folders & tags (desktop) */}
        <Card className="hidden p-5 lg:block lg:self-start">
          <p className="eyebrow mb-2 px-2">Folders</p>
          <ul className="space-y-1">
            {noteFolders.map((f) => (
              <li key={f}>
                <button
                  onClick={() => setFolder(f)}
                  aria-pressed={folder === f}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                    folder === f ? "gradient-amber" : "text-ink-2 hover:bg-amber-100",
                  )}
                >
                  <Folder size={19} /> {f}
                  <span className="ml-auto text-xs opacity-60">
                    {f === "All notes" ? notes.length : notes.filter((n) => n.folder === f).length}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="eyebrow mb-2 mt-5 px-2">Tags</p>
          <div className="flex flex-wrap gap-1.5 px-1">
            {allTags.map((t) => (
              <button
                key={t}
                onClick={() => setTag(tag === t ? null : t)}
                aria-pressed={tag === t}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold transition",
                  tag === t ? "bg-ink text-[color:var(--cream)]" : "border border-line bg-[var(--glass)] text-ink-2 hover:border-[color:var(--amber-600)]",
                )}
              >
                #{t}
              </button>
            ))}
          </div>
        </Card>

        {/* list */}
        <div className={cn("space-y-4", editing && "hidden lg:block")}>
          <div className="relative">
            <Search size={19} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-muted" />
            <Input
              aria-label="Search notes"
              placeholder="Search notes…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="rounded-full bg-[var(--glass)] backdrop-blur-lg pl-11 sm:pl-11"
            />
          </div>
          <div className="space-y-2.5 lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1">
            {filtered.map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  setActiveId(n.id);
                  setEditing(true);
                }}
                className={cn(
                  "w-full rounded-2xl border p-5 text-left transition",
                  active?.id === n.id
                    ? "gradient-amber border-transparent"
                    : "border-line bg-[var(--glass)] backdrop-blur-lg hover:border-amber-300",
                )}
              >
                <div className="flex items-start gap-2">
                  <p className="flex-1 truncate text-sm font-bold">{n.title}</p>
                  {n.pinned && <Pin size={17} className="mt-0.5 text-ink-2" />}
                  {n.mood && <span className="text-base leading-none">{moods[n.mood - 1]}</span>}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{n.excerpt || "Empty note"}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <Badge tone="gray">
                    {n.kind === "journal" ? <BookHeart size={14} /> : <FileText size={14} />}
                    {n.kind === "journal" ? "Journal" : n.folder}
                  </Badge>
                  <span className="ml-auto text-[13px] sm:text-[15px] text-muted">{n.updated}</span>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <Card className="p-8 text-center text-sm text-muted">No notes found.</Card>
            )}
          </div>
        </div>

        {/* editor */}
        {active ? (
          <Card className={cn("min-h-[24rem] flex-col p-5 sm:p-6 lg:min-h-0 lg:self-start", editing ? "flex" : "hidden lg:flex")} key={active.id}>
            <button
              onClick={() => setEditing(false)}
              className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-line bg-[var(--glass)] px-3 py-1.5 text-sm font-semibold text-ink-2 lg:hidden"
            >
              <ArrowLeft size={19} /> Notes
            </button>
            <div className="flex items-start justify-between gap-4">
              <input
                aria-label="Title"
                value={active.title}
                onChange={(e) => update({ title: e.target.value })}
                className="w-full bg-transparent text-2xl font-extrabold tracking-tight focus:outline-none"
              />
              <IconButton
                label={active.pinned ? "Unpin" : "Pin"}
                onClick={() => update({ pinned: !active.pinned })}
                className={active.pinned ? "border-[color:var(--amber-600)] text-[color:var(--amber-600)]" : ""}
              >
                <Pin size={19} />
              </IconButton>
              <IconButton
                label="Delete note"
                onClick={() => removeNote(active.id)}
                className="text-danger hover:bg-danger/10"
              >
                <Trash2 size={19} />
              </IconButton>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>Edited {active.updated}</span>
              <span>·</span>
              <Select
                aria-label="Folder"
                value={active.folder}
                onChange={(e) => update({ folder: e.target.value })}
                className="w-auto rounded-full py-1 text-xs"
              >
                {noteFolders.slice(1).map((f) => <option key={f}>{f}</option>)}
              </Select>
              <Select
                aria-label="Link to task"
                value={active.linkedTask ?? ""}
                onChange={(e) => update({ linkedTask: e.target.value || undefined })}
                className="w-auto max-w-64 truncate rounded-full py-1 text-xs"
              >
                <option value="">Link to task…</option>
                {tasks.map((t) => <option key={t.id}>{t.title}</option>)}
              </Select>
              {active.linkedTask && (
                <Badge tone="gray"><Link2 size={14} /> {active.linkedTask}</Badge>
              )}
            </div>

            {active.kind === "journal" && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-amber-100/60 p-3">
                <span className="mr-1 text-xs font-bold text-ink-2">How are you feeling?</span>
                {moods.map((m, i) => (
                  <button
                    key={m}
                    aria-label={`Mood ${i + 1} of 5`}
                    aria-pressed={active.mood === i + 1}
                    onClick={() => update({ mood: (i + 1) as Note["mood"] })}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full text-xl transition",
                      active.mood === i + 1 ? "gradient-amber scale-110 shadow" : "hover:bg-surface/60",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-1 border-y border-line py-2">
              {[
                { c: "bold", i: Bold, l: "Bold" },
                { c: "italic", i: Italic, l: "Italic" },
                { c: "underline", i: Underline, l: "Underline" },
                { c: "insertUnorderedList", i: List, l: "Bulleted list" },
                { c: "insertOrderedList", i: ListOrdered, l: "Numbered list" },
              ].map((b) => (
                <IconButton
                  key={b.c}
                  label={b.l}
                  className="size-8 border-transparent"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    cmd(b.c);
                  }}
                >
                  <b.i size={18} />
                </IconButton>
              ))}
            </div>

            <Editor
              key={active.id}
              editorRef={editorRef}
              initial={active.body}
              onChange={(text) =>
                update({ body: text, excerpt: text.slice(0, 120), updated: "Just now" })
              }
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {active.tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-label={`Remove tag ${t}`}
                  title="Tap to remove"
                  onClick={() => update({ tags: active.tags.filter((x) => x !== t) })}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-[var(--glass)] px-2.5 py-1 text-xs font-semibold text-ink-2 transition hover:border-danger hover:text-danger"
                >
                  #{t} <span aria-hidden>×</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setTagDraft("");
                  setTagOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-[color:var(--amber-600)] px-3 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
              >
                <TagIcon size={14} /> {active.tags.length ? "Tags" : "Add tags"}
              </button>
            </div>
          </Card>
        ) : (
          <Card className="p-10 text-center text-sm text-muted">Select a note to start writing.</Card>
        )}
      </div>
      {confirmNode}
      <Modal
        open={tagOpen && !!active}
        onClose={() => setTagOpen(false)}
        title="Tags"
        footer={<Button onClick={() => setTagOpen(false)}>Done</Button>}
      >
        {active && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-ink-2">New tag</p>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = tagDraft.trim().replace(/^#/, "").toLowerCase();
                  if (!t) return;
                  if (!active.tags.includes(t)) update({ tags: [...active.tags, t] });
                  setTagDraft("");
                }}
              >
                <Input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  placeholder="Type a tag"
                  enterKeyHint="done"
                  className="flex-1"
                />
                <Button type="submit" disabled={!tagDraft.trim()}>
                  <Plus size={18} /> Add
                </Button>
              </form>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-ink-2">
                Your tags — tap to add or remove
              </p>
              {Array.from(new Set([...allTags, ...active.tags])).sort().length === 0 ? (
                <p className="text-sm text-muted">No tags yet. Create your first one above.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...allTags, ...active.tags])).sort().map((t) => {
                    const on = active.tags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          update({ tags: on ? active.tags.filter((x) => x !== t) : [...active.tags, t] })
                        }
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition",
                          on
                            ? "border-transparent bg-ink text-[color:var(--cream)]"
                            : "border-line bg-[var(--glass)] text-ink-2 hover:border-[color:var(--amber-600)]",
                        )}
                      >
                        #{t}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
      </>
      )}
    </>
  );
}
