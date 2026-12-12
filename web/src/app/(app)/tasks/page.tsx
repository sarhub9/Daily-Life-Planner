"use client";

import {
  AlertTriangle,
  CircleCheck,
  ChevronDown,
  Copy,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ClientOnly } from "@/components/client-only";
import { TasksSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache, mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Badge,
  Button,
  Card,
  Check,
  cn,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  PriorityBadge,
  Progress,
  Segmented,
  Select,
  Textarea,
} from "@/components/ui";
import { grad } from "@/lib/color";
import { dueLabel } from "@/lib/date";
import { categories, tasks as seed } from "@/lib/mock";
import type { Priority, Task, TaskStatus } from "@/lib/types";

const columns: { id: TaskStatus; label: string; dot: string }[] = [
  { id: "todo", label: "To do", dot: "#a39b86" },
  { id: "in-progress", label: "In progress", dot: "#b3a06a" },
  { id: "review", label: "Review", dot: "#6b655a" },
  { id: "done", label: "Done", dot: "#3f9e6a" },
];

const blank = (): Task => ({
  id: "",
  title: "",
  description: "",
  priority: "medium",
  status: "todo",
  category: "Work",
  tags: [],
  dueOffset: 0,
  subtasks: [],
  attachments: 0,
});

function taskDueInputValue(t: Task): string {
  if (t.dueDate) {
    const d = new Date(t.dueDate);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
  }
  const d = new Date();
  d.setDate(d.getDate() + (t.dueOffset ?? 0));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function TaskCard({
  t,
  onToggle,
  onEdit,
  onDup,
  onDel,
  compact,
  draggable,
}: {
  t: Task;
  onToggle: () => void;
  onEdit: () => void;
  onDup: () => void;
  onDel: () => void;
  compact?: boolean;
  draggable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const done = t.status === "done";
  const sd = t.subtasks.filter((s) => s.done).length;
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
      onClick={onEdit}
      className={cn(
        "group relative cursor-pointer rounded-2xl border border-line bg-[var(--glass)] p-5 backdrop-blur-lg transition hover:-translate-y-px hover:border-[color:var(--amber-600)] hover:shadow-card",
        draggable && "cursor-grab active:cursor-grabbing",
      )}
    >
      <div className="flex items-start gap-4">
        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
          <Check checked={done} onChange={onToggle} label={`Complete ${t.title}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4">
            <p
              className={cn(
                "text-sm font-bold leading-snug",
                done && "text-muted line-through",
              )}
            >
              {t.title}
            </p>
            {done ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-[linear-gradient(135deg,#1f7a4a,#0f4a2b)] px-2 py-0.5 text-[13px] sm:text-[15px] font-bold !text-white [&_svg]:!text-white">
                <CircleCheck size={15} /> Done
              </span>
            ) : (
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[13px] sm:text-[15px] font-semibold",
                  t.dueOffset < 0
                    ? "bg-danger/10 text-danger"
                    : "gradient-amber-soft text-ink-2",
                )}
              >
                {t.dueOffset < 0 && <AlertTriangle size={15} />}
                {dueLabel(t.dueOffset)}
              </span>
            )}
          </div>
          {!compact && t.description && (
            <p className="mt-0.5 line-clamp-1 text-xs text-muted">{t.description}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={t.priority} />
            <Badge tone="gray">{t.category}</Badge>
            {t.tags.map((g) => (
              <span key={g} className="text-[13px] sm:text-[15px] font-semibold text-amber-700">
                #{g}
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[13px] sm:text-[15px] text-muted">
            {t.recurring && (
              <span className="flex items-center gap-1">
                <Repeat size={15} /> {t.recurring}
              </span>
            )}
            {t.attachments > 0 && (
              <span className="flex items-center gap-1">
                <Paperclip size={15} /> {t.attachments}
              </span>
            )}
            {t.dependsOn && (
              <span className="flex items-center gap-1">
                <Link2 size={15} /> after “{t.dependsOn}”
              </span>
            )}
            {t.subtasks.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((o) => !o);
                }}
                className="flex cursor-pointer items-center gap-1 font-semibold text-ink-2 hover:text-ink"
              >
                <ChevronDown
                  size={16}
                  className={cn("transition", open && "rotate-180")}
                />
                {sd}/{t.subtasks.length} subtasks
              </button>
            )}
          </div>
          {open && (
            <ul className="mt-3 space-y-1.5 border-t border-line-soft pt-3">
              {t.subtasks.map((s) => (
                <li key={s.id} className="flex items-center gap-2 text-xs">
                  <span
                    className={cn(
                      "size-3.5 rounded-full border-2",
                      s.done ? "border-amber-500 bg-amber-500" : "border-amber-300",
                    )}
                  />
                  <span className={s.done ? "text-muted line-through" : ""}>
                    {s.title}
                  </span>
                </li>
              ))}
              <Progress value={(sd / t.subtasks.length) * 100} className="mt-2 h-1.5" />
            </ul>
          )}
        </div>
        <div
          className="absolute bottom-3 right-3 flex gap-1 rounded-full bg-[color:var(--cream)]/80 p-0.5 opacity-0 backdrop-blur-lg transition group-hover:opacity-100 focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <IconButton label="Edit" className="size-7" onClick={onEdit}>
            <Pencil size={16} />
          </IconButton>
          <IconButton label="Duplicate" className="size-7" onClick={onDup}>
            <Copy size={16} />
          </IconButton>
          <IconButton label="Delete" className="size-7" onClick={onDel}>
            <Trash2 size={16} />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

function Tasks() {
  const { dbReady } = useAuth();
  const [fallbackTasks, setFallbackTasks] = useState<Task[]>(seed);
  const { data, loading } = useCachedQuery<{ tasks: Task[] }>(
    "/api/tasks",
    dbReady,
    dbReady ? { tasks: [] } : { tasks: fallbackTasks },
  );
  const tasks = dbReady ? data.tasks : fallbackTasks;
  const [view, setView] = useState<"list" | "board">("list");
  const [q, setQ] = useState("");
  const [prio, setPrio] = useState<"all" | Priority>("all");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<Task | null>(null);
  const [tagsText, setTagsText] = useState("");
  useEffect(() => {
    setTagsText(editing ? editing.tags.join(", ") : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, editing === null]);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);

  useEffect(() => {
    const initialQ = new URLSearchParams(window.location.search).get("q");
    if (initialQ) setQ(initialQ);
  }, []);

  const allCategories = useMemo(() => {
    const set = new Set(categories);
    for (const t of tasks) {
      if (t.category?.trim()) set.add(t.category.trim());
    }
    return Array.from(set);
  }, [tasks]);

  const filtered = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (prio === "all" || t.priority === prio) &&
          (cat === "all" || (t.category ?? "").trim().toLowerCase() === cat.trim().toLowerCase()) &&
          (!q ||
            (t.title + " " + t.category + " " + t.tags.join(" ")).toLowerCase().includes(q.toLowerCase())),
      ),
    [tasks, q, prio, cat],
  );

  const overdue = tasks.filter((t) => t.dueOffset < 0 && t.status !== "done");

  // A repeating task was completed: the server created the next occurrence, show it right away.
  const addNext = (next?: Task) => {
    if (!next) return;
    mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({ tasks: [next, ...prev.tasks] }));
    mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({ ...prev, tasks: [next, ...prev.tasks] }));
  };

  const toggle = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextStatus: TaskStatus = target.status === "done" ? "todo" : "done";
    if (!dbReady) {
      setFallbackTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
      return;
    }
    mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
    }));
    mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)),
    }));
    try {
      const res = await apiFetch<{ nextTask?: Task }>(`/api/tasks/${id}`, { method: "PATCH", json: { status: nextStatus } });
      addNext(res?.nextTask);
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/tasks", true);
      void revalidateKey("/api/dashboard", true);
    }
  };
  const dup = async (t: Task) => {
    if (dbReady) {
      const res = await apiFetch<{ task: Task }>(`/api/tasks/${t.id}/duplicate`, { method: "POST" }).catch(() => null);
      if (res?.task) {
        mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({ tasks: [res.task, ...prev.tasks] }));
        mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
          ...prev,
          tasks: [res.task, ...prev.tasks],
        }));
        invalidateCache("/api/analytics", "/api/notes");
        return;
      }
      return;
    }
    setFallbackTasks((ts) => [
      { ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, status: "todo" },
      ...ts,
    ]);
  };
  const del = async (id: string) => {
    if (!dbReady) {
      setFallbackTasks((ts) => ts.filter((t) => t.id !== id));
      return;
    }
    mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    try {
      await apiFetch(`/api/tasks/${id}`, { method: "DELETE" });
      invalidateCache("/api/analytics", "/api/notes");
    } catch {
      void revalidateKey("/api/tasks", true);
      void revalidateKey("/api/dashboard", true);
    }
  };
  const save = async () => {
    if (!editing || !editing.title.trim()) return;
    if (dbReady) {
      if (editing.id) {
        const res = await apiFetch<{ task: Task; nextTask?: Task }>(`/api/tasks/${editing.id}`, {
          method: "PATCH",
          json: editing,
        }).catch(() => null);
        if (res?.task) {
          addNext(res.nextTask);
          mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
            tasks: prev.tasks.map((t) => (t.id === editing.id ? res.task : t)),
          }));
          mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === editing.id ? res.task : t)),
          }));
          invalidateCache("/api/analytics", "/api/notes");
        }
      } else {
        const res = await apiFetch<{ task: Task }>("/api/tasks", {
          method: "POST",
          json: editing,
        }).catch(() => null);
        if (res?.task) {
          mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
            tasks: [res.task, ...prev.tasks],
          }));
          mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
            ...prev,
            tasks: [res.task, ...prev.tasks],
          }));
          invalidateCache("/api/analytics", "/api/notes");
        }
      }
      setEditing(null);
      return;
    }
    setFallbackTasks((ts) =>
      editing.id
        ? ts.map((t) => (t.id === editing.id ? editing : t))
        : [{ ...editing, id: crypto.randomUUID() }, ...ts],
    );
    setEditing(null);
  };
  const move = async (id: string, status: TaskStatus) => {
    if (!dbReady) {
      setFallbackTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status } : t)));
      return;
    }
    mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
    mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
    try {
      const res = await apiFetch<{ nextTask?: Task }>(`/api/tasks/${id}`, { method: "PATCH", json: { status } });
      addNext(res?.nextTask);
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/tasks", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  const handlers = (t: Task) => ({
    onToggle: () => toggle(t.id),
    onEdit: () => setEditing(t),
    onDup: () => dup(t),
    onDel: () => del(t.id),
  });

  return (
    <>
      <PageHeader
        eyebrow="Advanced task management"
        title="Tasks"
        description="Create, prioritize and drag tasks across your workflow."
        actions={
          <>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: "list", label: "List" },
                { value: "board", label: "Kanban" },
              ]}
            />
            <Button onClick={() => setEditing(blank())}>
              <Plus size={20} /> Create task
            </Button>
          </>
        }
      />

      {overdue.length > 0 && (
        <div className="mb-5 flex items-center gap-4 rounded-2xl border border-danger/25 bg-danger/8 px-4 py-3 text-sm">
          <AlertTriangle size={20} className="text-danger" />
          <span className="font-semibold text-danger">
            {overdue.length} overdue {overdue.length === 1 ? "task" : "tasks"}:
          </span>
          <span className="truncate text-ink-2">
            {overdue.map((t) => t.title).join(", ")}
          </span>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-4">
        <div className="relative min-w-52 flex-1">
          <Search size={19} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-muted" />
          <Input
            aria-label="Search tasks"
            placeholder="Search tasks or tags…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="rounded-full pl-11 sm:pl-11"
          />
        </div>
        <Select
          aria-label="Priority"
          value={prio}
          onChange={(e) => setPrio(e.target.value as "all" | Priority)}
          className="w-auto rounded-full"
        >
          <option value="all">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
        <Select
          aria-label="Category"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="w-auto rounded-full"
        >
          <option value="all">All categories</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>

      {loading ? (
        <TasksSkeleton view={view} />
      ) : view === "list" ? (
        <div className="space-y-6">
          {columns.map((c) => {
            const items = filtered.filter((t) => t.status === c.id);
            if (!items.length) return null;
            return (
              <section key={c.id}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <span className="size-3 rounded-full" style={{ background: grad(c.dot) }} />
                  {c.label}
                  <span className="text-muted">{items.length}</span>
                </h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  {items.map((t) => (
                    <TaskCard key={t.id} t={t} {...handlers(t)} />
                  ))}
                </div>
              </section>
            );
          })}
          {filtered.length === 0 && (
            <Card className="p-10 text-center text-sm text-muted">
              No tasks match your filters.
            </Card>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((c) => {
            const items = filtered.filter((t) => t.status === c.id);
            return (
              <div
                key={c.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(c.id);
                }}
                onDragLeave={() => setDragOver(null)}
                onDrop={(e) => {
                  move(e.dataTransfer.getData("text/plain"), c.id);
                  setDragOver(null);
                }}
                className={cn(
                  "min-h-64 rounded-3xl border border-dashed p-3 transition",
                  dragOver === c.id
                    ? "border-amber-500 bg-amber-100/70"
                    : "border-line bg-surface/50",
                )}
              >
                <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-bold">
                  <span className="size-3 rounded-full" style={{ background: grad(c.dot) }} />
                  {c.label}
                  <span className="ml-auto rounded-full bg-amber-100 px-2 text-xs text-amber-700">
                    {items.length}
                  </span>
                </h2>
                <div className="space-y-4">
                  {items.map((t) => (
                    <TaskCard key={t.id} t={t} compact draggable {...handlers(t)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit task" : "Create task"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!editing?.title.trim()}>
              {editing?.id ? "Save changes" : "Create task"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <Field label="Title">
              <Input
                autoFocus
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="What needs to be done?"
              />
            </Field>
            <Field label="Description">
              <Textarea
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Priority">
                <Select
                  value={editing.priority}
                  onChange={(e) =>
                    setEditing({ ...editing, priority: e.target.value as Priority })
                  }
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
              </Field>
              <Field label="Category">
                <Select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Due date">
                <Input
                  type="date"
                  value={taskDueInputValue(editing)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      setEditing({ ...editing, dueDate: null, dueOffset: 0 });
                      return;
                    }
                    const target = new Date(`${val}T17:00:00`);
                    const now = new Date();
                    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                    const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
                    const offset = Math.round((targetStart - todayStart) / 86_400_000);
                    setEditing({
                      ...editing,
                      dueDate: target.toISOString(),
                      dueOffset: offset,
                    });
                  }}
                />
              </Field>
              <Field label="Status">
                <Select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as TaskStatus })
                  }
                >
                  {columns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Repeat">
                <Select
                  value={editing.recurring ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, recurring: e.target.value || undefined })
                  }
                >
                  <option value="">Does not repeat</option>
                  <option>Every day</option>
                  <option>Every weekday</option>
                  <option>Every week</option>
                  <option>Every month</option>
                </Select>
              </Field>
            </div>
            <Field label="Tags (comma separated)">
              <Input
                value={tagsText}
                onChange={(e) => {
                  setTagsText(e.target.value);
                  setEditing({
                    ...editing,
                    tags: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  });
                }}
                placeholder="design, urgent"
              />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function Page() {
  return (
    <ClientOnly>
      <Tasks />
    </ClientOnly>
  );
}
