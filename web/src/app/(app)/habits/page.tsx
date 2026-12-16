"use client";

import { Bell, Flame, Moon, Pencil, Plus, Sun, Trash2, Trophy, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ClientOnly } from "@/components/client-only";
import { HabitsSkeleton } from "@/components/skeletons";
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
  Ring,
  Segmented,
  Select,
  SectionTitle,
  useConfirm,
} from "@/components/ui";
import { addDays, fmtShort } from "@/lib/date";
import { habits as seed } from "@/lib/mock";
import type { Habit, HabitIconKey } from "@/lib/types";
import { HabitIcon, habitIcons } from "@/components/habit-icon";

const routines = {
  morning: { label: "Morning routine", icon: Sun },
  evening: { label: "Evening routine", icon: Moon },
  anytime: { label: "Anytime", icon: Flame },
} as const;

function HabitRow({
  h,
  onToggle,
  onEdit,
  onDelete,
}: {
  h: Habit;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group flex items-center gap-2.5 rounded-2xl border border-line bg-[var(--glass)] p-3 backdrop-blur-lg sm:gap-4 sm:p-5">
      <span className="flex size-8 shrink-0 items-center justify-center text-ink-2 sm:size-10">
        <HabitIcon name={h.icon} size={22} />
      </span>
      <div className="min-w-0 flex-1 max-sm:cursor-pointer" onClick={onEdit}>
        <p className="truncate text-sm font-bold">{h.name}</p>
        <p className="text-xs text-muted">
          {h.frequency} · {h.target}
          {h.reminder && (
            <span className="ml-2 inline-flex items-center gap-1 text-amber-700">
              <Bell size={14} /> {h.reminder}
            </span>
          )}
        </p>
      </div>
      <div className="hidden items-center gap-1 opacity-100 transition sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        <IconButton label={`Edit ${h.name}`} className="size-7" onClick={onEdit}>
          <Pencil size={15} />
        </IconButton>
        <IconButton label={`Delete ${h.name}`} className="size-7 text-danger hover:bg-danger/10" onClick={onDelete}>
          <Trash2 size={15} />
        </IconButton>
      </div>
      <Badge tone="amber">
        <Flame size={15} style={{ color: "#eab308" }} /> {h.streak}
      </Badge>
      <Check checked={h.doneToday} onChange={onToggle} label={`Mark ${h.name} done`} />
    </div>
  );
}

function Habits() {
  const { dbReady } = useAuth();
  const [fallbackHabits, setFallbackHabits] = useState<Habit[]>(seed);
  const { data, loading } = useCachedQuery<{ habits: Habit[] }>(
    "/api/habits",
    dbReady,
    dbReady ? { habits: [] } : { habits: fallbackHabits },
  );
  const allHabits = dbReady ? data.habits : fallbackHabits;
  const [searchQ, setSearchQ] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQ(q);
  }, []);
  const habits = useMemo(
    () =>
      !searchQ
        ? allHabits
        : allHabits.filter((h) => h.name.toLowerCase().includes(searchQ.toLowerCase())),
    [allHabits, searchQ],
  );
  const [range, setRange] = useState<"week" | "month">("month");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", icon: "other" as HabitIconKey, frequency: "Daily", routine: "anytime" as Habit["routine"] });

  const openEdit = (h: Habit) => {
    setEditingId(h.id);
    setDraft({ name: h.name, icon: h.icon, frequency: h.frequency, routine: h.routine });
    setAdding(true);
  };

  const [confirm, confirmNode] = useConfirm();
  const removeHabit = async (id: string) => {
    const item = habits.find((x) => x.id === id);
    if (!(await confirm({ title: "Delete habit?", message: `“${item?.name ?? "This habit"}” will be deleted permanently.` }))) return;
    if (!dbReady) {
      setFallbackHabits((hs) => hs.filter((h) => h.id !== id));
      return;
    }
    mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
      habits: prev.habits.filter((h) => h.id !== id),
    }));
    mutateCache<{ habits: Habit[] }>("/api/dashboard", (prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
    try {
      await apiFetch(`/api/habits/${id}`, { method: "DELETE" });
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/habits", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  const toggle = async (id: string) => {
    if (!dbReady) {
      setFallbackHabits((hs) => hs.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)));
      return;
    }
    mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
      habits: prev.habits.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)),
    }));
    mutateCache<{ habits: Habit[] }>("/api/dashboard", (prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, doneToday: !h.doneToday } : h)),
    }));
    try {
      const res = await apiFetch<{ habit: Habit }>(`/api/habits/${id}/toggle`, { method: "POST" });
      if (res?.habit) {
        mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
          habits: prev.habits.map((h) => (h.id === id ? res.habit : h)),
        }));
        mutateCache<{ habits: Habit[] }>("/api/dashboard", (prev) => ({
          ...prev,
          habits: prev.habits.map((h) => (h.id === id ? res.habit : h)),
        }));
      }
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/habits", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  const days = range === "week" ? 7 : 28;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const activeDayCount = (h: Habit) => {
    if (!h.createdAt) return days;
    const c = new Date(h.createdAt);
    const createdStart = new Date(c.getFullYear(), c.getMonth(), c.getDate()).getTime();
    const ageDays = Math.floor((todayStart - createdStart) / 86_400_000) + 1;
    return Math.min(days, Math.max(1, ageDays));
  };
  const rate = (h: Habit) => {
    const active = activeDayCount(h);
    const slice = h.history.slice(-active);
    const hits = slice.reduce((a, b, i) => {
      const isLast = i === slice.length - 1;
      return a + (isLast ? (h.doneToday ? 1 : 0) : b);
    }, 0);
    return Math.round((hits / (slice.length || 1)) * 100);
  };
  const overall = habits.length ? Math.round(habits.reduce((a, h) => a + rate(h), 0) / habits.length) : 0;
  const doneToday = habits.filter((h) => h.doneToday).length;
  const missed = habits.filter(
    (h) => activeDayCount(h) >= 4 && h.history.slice(-4, -1).every((v) => v === 0) && !h.doneToday,
  );

  const [saving, setSaving] = useState(false);
  const add = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await addInner();
    } finally {
      setSaving(false);
    }
  };
  const addInner = async () => {
    if (!draft.name.trim()) return;
    if (editingId) {
      if (dbReady) {
        const res = await apiFetch<{ habit: Habit }>(`/api/habits/${editingId}`, {
          method: "PATCH",
          json: draft,
        }).catch(() => null);
        if (res?.habit) {
          mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
            habits: prev.habits.map((h) => (h.id === editingId ? res.habit : h)),
          }));
          mutateCache<{ habits: Habit[] }>("/api/dashboard", (prev) => ({
            ...prev,
            habits: prev.habits.map((h) => (h.id === editingId ? res.habit : h)),
          }));
          invalidateCache("/api/analytics");
        }
        setAdding(false);
        setEditingId(null);
        setDraft({ name: "", icon: "other" as HabitIconKey, frequency: "Daily", routine: "anytime" });
        return;
      }
      setFallbackHabits((hs) =>
        hs.map((h) => (h.id === editingId ? { ...h, ...draft } : h)),
      );
      setAdding(false);
      setEditingId(null);
      setDraft({ name: "", icon: "other" as HabitIconKey, frequency: "Daily", routine: "anytime" });
      return;
    }

    if (dbReady) {
      const res = await apiFetch<{ habit: Habit }>("/api/habits", {
        method: "POST",
        json: { ...draft, target: "1x" },
      }).catch(() => null);
      if (res?.habit) {
        mutateCache<{ habits: Habit[] }>("/api/habits", (prev) => ({
          habits: [...prev.habits, res.habit],
        }));
        mutateCache<{ habits: Habit[] }>("/api/dashboard", (prev) => ({
          ...prev,
          habits: [...prev.habits, res.habit],
        }));
        invalidateCache("/api/analytics");
        setAdding(false);
        setDraft({ name: "", icon: "other" as HabitIconKey, frequency: "Daily", routine: "anytime" });
        return;
      }
      return;
    }
    setFallbackHabits((hs) => [
      ...hs,
      {
        id: crypto.randomUUID(),
        name: draft.name,
        icon: draft.icon,
        frequency: draft.frequency,
        routine: draft.routine,
        streak: 0,
        best: 0,
        target: "1x",
        history: Array(28).fill(0),
        doneToday: false,
      },
    ]);
    setAdding(false);
    setDraft({ name: "", icon: "other" as HabitIconKey, frequency: "Daily", routine: "anytime" });
  };

  return (
    <>
      <PageHeader
        eyebrow="Habit and routine tracker"
        title="Habits"
        description="Build streaks, keep routines and spot the habits that slipped."
        actions={
          <>
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: "week", label: "Weekly" },
                { value: "month", label: "Monthly" },
              ]}
            />
            <Button onClick={() => setAdding(true)}>
              <Plus size={20} /> New habit
            </Button>
          </>
        }
      />

      {loading ? (
        <HabitsSkeleton />
      ) : (
      <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:grid-cols-3 sm:gap-4">
        <Card className="flex flex-col items-center gap-2 p-4 text-center sm:flex-row sm:gap-4 sm:p-5 sm:text-left">
          <Ring value={habits.length ? Math.round((doneToday / habits.length) * 100) : 0} size={76} stroke={9}>
            <span className="text-sm font-extrabold">{doneToday}/{habits.length}</span>
          </Ring>
          <div>
            <p className="text-sm font-bold">Done today</p>
            <p className="text-xs text-muted">Keep the chain going</p>
          </div>
        </Card>
        <Card className="flex flex-col items-center gap-2 p-4 text-center sm:flex-row sm:gap-4 sm:p-5 sm:text-left">
          <Ring value={overall} size={76} stroke={9}>
            <span className="text-sm font-extrabold">{overall}%</span>
          </Ring>
          <div>
            <p className="text-sm font-bold">Consistency</p>
            <p className="text-xs text-muted">Last {days} days</p>
          </div>
        </Card>
        <Card className="col-span-2 p-4 sm:col-span-1 sm:p-5">
          <p className="flex items-center gap-2 text-sm font-bold">
            <Trophy size={17} className="text-ink-2" /> Longest streak
          </p>
          <p className="mt-2 text-3xl font-extrabold">
            {(() => {
              const best = habits.length ? Math.max(...habits.map((h) => h.best)) : 0;
              return (
                <>
                  {best}{" "}
                  <span className="text-sm font-semibold text-muted">{best === 1 ? "day" : "days"}</span>
                </>
              );
            })()}
          </p>
        </Card>
      </div>

      {missed.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-danger/25 bg-danger/8 px-4 py-3 text-sm">
          <XCircle size={20} className="shrink-0 text-danger" />
          <span className="font-semibold text-danger">Missed 3 days in a row:</span>
          <span className="text-ink-2">{missed.map((m) => m.name).join(", ")}</span>
        </div>
      )}

      <div className="grid min-w-0 items-start gap-5 sm:gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          {(Object.keys(routines) as (keyof typeof routines)[]).map((k) => {
            const list = habits.filter((h) => h.routine === k);
            if (!list.length) return null;
            const R = routines[k];
            return (
              <section key={k}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <R.icon size={20} className="text-ink-2" /> {R.label}
                </h2>
                <div className="space-y-2.5">
                  {list.map((h) => (
                    <HabitRow
                      key={h.id}
                      h={h}
                      onToggle={() => toggle(h.id)}
                      onEdit={() => openEdit(h)}
                      onDelete={() => removeHabit(h.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <Card className="p-4 sm:p-7 lg:col-span-3">
          <SectionTitle
            num="Completion calendar"
            title={range === "week" ? "Last 7 days" : "Last 28 days"}
            subtitle={`${overall}% consistency across ${habits.length} habits`}
          />
          <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ink-2">
            <span className="flex items-center gap-1.5"><span className="gradient-yellow size-3.5 rounded-md" /> Done</span>
            <span className="flex items-center gap-1.5"><span className="size-3.5 rounded-md border border-line bg-[color:var(--ink)]/15" /> Missed</span>
            <span className="flex items-center gap-1.5"><span className="size-3.5 rounded-md border-2 border-[color:var(--amber-600)] bg-[var(--glass)]" /> Today (pending)</span>
          </div>
          <div className="space-y-4">
            {habits.map((h, hi) => {
              const slice = h.history.slice(-days);
              const active = activeDayCount(h);
              const cols = { gridTemplateColumns: `repeat(${slice.length}, minmax(0, 1fr))` };
              return (
                <div
                  key={h.id}
                  className="rounded-2xl border border-line bg-[var(--glass)] p-2.5 backdrop-blur-lg sm:p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-4">
                    <span className="flex min-w-0 items-center gap-2.5 text-sm font-bold">
                      <HabitIcon name={h.icon} size={18} className="text-ink-2" />
                      <span className="truncate">{h.name}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-bold text-amber-700">
                      {rate(h)}%
                    </span>
                  </div>
                  {hi === 0 && (
                    <div className="mb-1.5 grid gap-0.5 sm:gap-1" style={cols} aria-hidden>
                      {slice.map((_, i) => {
                        const date = addDays(today, -(slice.length - 1 - i));
                        return (
                          <span key={i} className="overflow-hidden text-center text-[8px] font-semibold text-muted sm:text-[15px]">
                            {"SMTWTFS"[date.getDay()]}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid gap-0.5 sm:gap-1" style={cols}>
                    {slice.map((v, i) => {
                      const isLast = i === slice.length - 1;
                      const isBeforeCreated = i < slice.length - active;
                      const val = isLast ? (h.doneToday ? 1 : 0) : v;
                      const date = addDays(today, -(slice.length - 1 - i));
                      return (
                        <span
                          key={i}
                          title={`${fmtShort(date)} · ${isBeforeCreated ? "Not started" : val ? "Done" : isLast ? "Pending" : "Missed"}`}
                          className={cn(
                            "aspect-square min-w-0 rounded-[3px] transition hover:scale-125 sm:rounded-md",
                            isBeforeCreated
                              ? "border border-dashed border-line/60 bg-transparent opacity-40"
                              : val
                                ? "gradient-yellow"
                                : isLast
                                  ? "border-2 border-[color:var(--amber-600)] bg-[var(--glass)]"
                                  : "border border-line bg-[color:var(--ink)]/15",
                            isLast && !!val && "ring-2 ring-inset ring-[color:var(--ink)]/40",
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
      </>
      )}

      {confirmNode}
      <Modal
        open={adding}
        onClose={() => {
          setAdding(false);
          setEditingId(null);
        }}
        title={editingId ? "Edit habit" : "New habit"}
        footer={
          <>
            {editingId && (
              <Button
                variant="danger"
                className="mr-auto"
                onClick={() => {
                  const id = editingId;
                  setAdding(false);
                  setEditingId(null);
                  void removeHabit(id);
                }}
              >
                <Trash2 size={16} /> Delete
              </Button>
            )}
            <Button variant="ghost" onClick={() => { setAdding(false); setEditingId(null); }}>Cancel</Button>
            <Button onClick={add} loading={saving} disabled={!draft.name.trim()}>{editingId ? "Save changes" : "Create habit"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name">
            <Input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Stretch for 10 minutes" />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">Icon</span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(habitIcons) as HabitIconKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-label={habitIcons[k].label}
                  aria-pressed={draft.icon === k}
                  onClick={() => setDraft({ ...draft, icon: k })}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl border transition",
                    draft.icon === k ? "gradient-amber border-transparent" : "border-line bg-[var(--glass)] backdrop-blur-lg text-ink-2 hover:bg-amber-100",
                  )}
                >
                  <HabitIcon name={k} size={18} />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Frequency">
              <Select value={draft.frequency} onChange={(e) => setDraft({ ...draft, frequency: e.target.value })}>
                <option>Daily</option>
                <option>Weekdays</option>
                <option>Weekly</option>
                <option>Custom</option>
              </Select>
            </Field>
            <Field label="Routine">
              <Select value={draft.routine} onChange={(e) => setDraft({ ...draft, routine: e.target.value as Habit["routine"] })}>
                <option value="morning">Morning</option>
                <option value="evening">Evening</option>
                <option value="anytime">Anytime</option>
              </Select>
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default function Page() {
  return (
    <ClientOnly>
      <Habits />
    </ClientOnly>
  );
}
