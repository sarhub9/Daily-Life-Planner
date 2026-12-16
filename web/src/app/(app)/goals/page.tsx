"use client";

import { CalendarClock, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { GoalsSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache, mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Badge,
  Button,
  Card,
  Check,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Progress,
  Ring,
  Segmented,
  Select,
  useConfirm,
} from "@/components/ui";
import { goals as seed } from "@/lib/mock";
import type { Goal } from "@/lib/types";

const catTone: Record<string, "amber" | "green" | "blue" | "violet" | "red" | "black" | "gray"> = {
  Career: "black",
  Health: "gray",
  Learning: "black",
  Finance: "gray",
};

export default function GoalsPage() {
  const { dbReady } = useAuth();
  const [fallbackGoals, setFallbackGoals] = useState<Goal[]>(seed);
  const { data, loading } = useCachedQuery<{ goals: Goal[] }>(
    "/api/goals",
    dbReady,
    dbReady ? { goals: [] } : { goals: fallbackGoals },
  );
  const goals = dbReady ? data.goals : fallbackGoals;
  const [term, setTerm] = useState<"all" | "short" | "long">("all");
  const [searchQ, setSearchQ] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQ(q);
  }, []);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    category: "Career",
    term: "short" as Goal["term"],
    target: "",
    deadline: "",
    milestonesText: "",
  });

  const openEdit = (g: Goal) => {
    setEditingId(g.id);
    setDraft({
      title: g.title,
      category: g.category,
      term: g.term,
      target: g.target === "Not set" ? "" : g.target,
      deadline: g.deadline === "No deadline" ? "" : g.deadline,
      milestonesText: g.milestones.map((m) => m.title).join(", "),
    });
    setAdding(true);
  };

  const [confirm, confirmNode] = useConfirm();
  const removeGoal = async (id: string) => {
    const item = goals.find((x) => x.id === id);
    if (!(await confirm({ title: "Delete goal?", message: `“${item?.title ?? "This goal"}” will be deleted permanently.` }))) return;
    if (!dbReady) {
      setFallbackGoals((gs) => gs.filter((g) => g.id !== id));
      return;
    }
    mutateCache<{ goals: Goal[] }>("/api/goals", (prev) => ({
      goals: prev.goals.filter((g) => g.id !== id),
    }));
    mutateCache<{ goals: Goal[] }>("/api/dashboard", (prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
    try {
      await apiFetch(`/api/goals/${id}`, { method: "DELETE" });
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/goals", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  const list = goals.filter(
    (g) =>
      (term === "all" || g.term === term) &&
      (!searchQ || g.title.toLowerCase().includes(searchQ.toLowerCase())),
  );
  const avg = goals.length ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length) : 0;
  const achieved = goals.filter((g) => g.progress >= 100).length;

  const toggleMilestone = async (gid: string, mid: string) => {
    if (!dbReady) {
      setFallbackGoals((gs) =>
        gs.map((g) => {
          if (g.id !== gid) return g;
          const milestones = g.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m));
          const progress = Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100);
          return { ...g, milestones, progress };
        }),
      );
      return;
    }
    mutateCache<{ goals: Goal[] }>("/api/goals", (prev) => ({
      goals: prev.goals.map((g) => {
        if (g.id !== gid) return g;
        const milestones = g.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m));
        const progress = Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100);
        return { ...g, milestones, progress };
      }),
    }));
    try {
      const res = await apiFetch<{ goal: Goal }>(`/api/goals/${gid}/milestones/${mid}/toggle`, {
        method: "POST",
      });
      if (res?.goal) {
        mutateCache<{ goals: Goal[] }>("/api/goals", (prev) => ({
          goals: prev.goals.map((g) => (g.id === gid ? res.goal : g)),
        }));
        mutateCache<{ goals: Goal[] }>("/api/dashboard", (prev) => ({
          ...prev,
          goals: prev.goals.map((g) => (g.id === gid ? res.goal : g)),
        }));
      }
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/goals", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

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
    if (!draft.title.trim()) return;
    const parsedMilestones = draft.milestonesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({ title, done: false }));
    const milestones = parsedMilestones.length ? parsedMilestones : [{ title: "First milestone", done: false }];
    if (editingId) {
      const existingGoal = goals.find((g) => g.id === editingId);
      const mergedMilestones = parsedMilestones.length
        ? parsedMilestones.map((m) => {
            const prev = existingGoal?.milestones.find((em) => em.title === m.title);
            return { title: m.title, done: prev?.done ?? false };
          })
        : [{ title: "First milestone", done: false }];
      if (dbReady) {
        const res = await apiFetch<{ goal: Goal }>(`/api/goals/${editingId}`, {
          method: "PATCH",
          json: {
            title: draft.title,
            category: draft.category,
            term: draft.term,
            target: draft.target || "Not set",
            deadline: draft.deadline || null,
            milestones: mergedMilestones,
          },
        }).catch(() => null);
        if (res?.goal) {
          mutateCache<{ goals: Goal[] }>("/api/goals", (prev) => ({
            goals: prev.goals.map((g) => (g.id === editingId ? res.goal : g)),
          }));
          mutateCache<{ goals: Goal[] }>("/api/dashboard", (prev) => ({
            ...prev,
            goals: prev.goals.map((g) => (g.id === editingId ? res.goal : g)),
          }));
          invalidateCache("/api/analytics");
        }
        setAdding(false);
        setEditingId(null);
        setDraft({ title: "", category: "Career", term: "short", target: "", deadline: "", milestonesText: "" });
        return;
      }
      setFallbackGoals((gs) =>
        gs.map((g) =>
          g.id === editingId
            ? {
                ...g,
                title: draft.title,
                category: draft.category,
                term: draft.term,
                target: draft.target || "Not set",
                deadline: draft.deadline || "No deadline",
                milestones: mergedMilestones.map((m) => ({ id: crypto.randomUUID(), ...m })),
              }
            : g,
        ),
      );
      setAdding(false);
      setEditingId(null);
      setDraft({ title: "", category: "Career", term: "short", target: "", deadline: "", milestonesText: "" });
      return;
    }

    if (dbReady) {
      const res = await apiFetch<{ goal: Goal }>("/api/goals", {
        method: "POST",
        json: {
          title: draft.title,
          category: draft.category,
          term: draft.term,
          target: draft.target || "Not set",
          deadline: draft.deadline || null,
          milestones,
        },
      }).catch(() => null);
      if (res?.goal) {
        mutateCache<{ goals: Goal[] }>("/api/goals", (prev) => ({
          goals: [res.goal, ...prev.goals],
        }));
        mutateCache<{ goals: Goal[] }>("/api/dashboard", (prev) => ({
          ...prev,
          goals: [res.goal, ...prev.goals],
        }));
        invalidateCache("/api/analytics");
        setAdding(false);
        setDraft({ title: "", category: "Career", term: "short", target: "", deadline: "", milestonesText: "" });
        return;
      }
      return;
    }
    setFallbackGoals((gs) => [
      {
        id: crypto.randomUUID(),
        title: draft.title,
        category: draft.category,
        term: draft.term,
        progress: 0,
        target: draft.target || "Not set",
        deadline: draft.deadline || "No deadline",
        milestones: milestones.map((m) => ({ id: crypto.randomUUID(), ...m })),
      },
      ...gs,
    ]);
    setAdding(false);
    setDraft({ title: "", category: "Career", term: "short", target: "", deadline: "", milestonesText: "" });
  };

  return (
    <>
      <PageHeader
        eyebrow="Goals and milestones"
        title="Goals"
        description="Short and long term goals with milestones and visual progress."
        actions={
          <>
            <Segmented
              value={term}
              onChange={setTerm}
              options={[
                { value: "all", label: "All" },
                { value: "short", label: "Short term" },
                { value: "long", label: "Long term" },
              ]}
            />
            <Button onClick={() => setAdding(true)}>
              <Plus size={20} /> New goal
            </Button>
          </>
        }
      />

      {loading ? (
        <GoalsSkeleton />
      ) : (
      <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:grid-cols-3 sm:gap-4">
        <Card className="col-span-2 flex items-center gap-4 p-4 sm:col-span-1 sm:gap-5 sm:p-5">
          <Ring value={avg} size={76} stroke={9}>
            <span className="text-sm font-extrabold">{avg}%</span>
          </Ring>
          <div>
            <p className="text-sm font-bold">Average progress</p>
            <p className="text-xs text-muted">Across {goals.length} {goals.length === 1 ? "goal" : "goals"}</p>
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="flex items-center gap-2 text-sm font-bold"><Target size={17} className="text-ink-2" /> Active goals</p>
          <p className="mt-2 text-3xl font-extrabold">{goals.length - achieved}</p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="flex items-center gap-2 text-sm font-bold"><CalendarClock size={17} className="text-ink-2" /> Milestones hit</p>
          <p className="mt-2 text-3xl font-extrabold">
            {goals.reduce((a, g) => a + g.milestones.filter((m) => m.done).length, 0)}
            <span className="ml-1 text-sm font-semibold text-muted">
              / {goals.reduce((a, g) => a + g.milestones.length, 0)}
            </span>
          </p>
        </Card>
      </div>

      {list.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-base font-bold text-ink">
            {goals.length === 0 ? "No goals yet" : "No matching goals"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {goals.length === 0
              ? "Create your first short-term or long-term goal to start tracking milestones."
              : "Try switching the term filter or create a new goal."}
          </p>
          <Button className="mt-4" onClick={() => { setEditingId(null); setAdding(true); }}>
            <Plus size={18} /> New goal
          </Button>
        </Card>
      ) : (
      <div className="grid min-w-0 gap-4 sm:gap-5 md:grid-cols-2">
        {list.map((g) => (
          <Card key={g.id} className="group min-w-0 p-4 sm:p-7">
            <div className="mb-4 flex items-start justify-between gap-3 sm:gap-4">
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone={catTone[g.category] ?? "amber"}>{g.category}</Badge>
                  <Badge tone="gray">{g.term === "short" ? "Short term" : "Long term"}</Badge>
                  <div className="ml-auto flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <IconButton label={`Edit ${g.title}`} className="size-7" onClick={() => openEdit(g)}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton label={`Delete ${g.title}`} className="size-7 text-danger hover:bg-danger/10" onClick={() => removeGoal(g.id)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </div>
                <h2 className="break-words text-base font-extrabold leading-snug sm:text-lg">{g.title}</h2>
                <p className="mt-1 text-xs text-muted">
                  Target: <b className="text-ink-2">{g.target}</b> · Due {g.deadline}
                </p>
              </div>
              <Ring value={g.progress} size={56} stroke={7}>
                <span className="text-xs font-extrabold">{g.progress}%</span>
              </Ring>
            </div>
            <Progress value={g.progress} className="mb-4" />
            <ul className="space-y-2">
              {g.milestones.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 text-sm">
                  <Check checked={m.done} onChange={() => toggleMilestone(g.id, m.id)} label={m.title} />
                  <span className={m.done ? "text-muted line-through" : "font-medium"}>{m.title}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      )}
      </>
      )}

      {confirmNode}
      <Modal
        open={adding}
        onClose={() => { setAdding(false); setEditingId(null); }}
        title={editingId ? "Edit goal" : "New goal"}
        footer={
          <>
            <Button variant="ghost" onClick={() => { setAdding(false); setEditingId(null); }}>Cancel</Button>
            <Button onClick={add} loading={saving} disabled={!draft.title.trim()}>{editingId ? "Save changes" : "Create goal"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Goal">
            <Input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="What do you want to achieve?" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[1fr_1.15fr_1fr]">
            <Field label="Category">
              <Select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {["Career", "Health", "Learning", "Finance"].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Term">
              <Select value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value as Goal["term"] })}>
                <option value="short">Short term</option>
                <option value="long">Long term</option>
              </Select>
            </Field>
            <Field label="Deadline">
              <Input value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} placeholder="Mar 30" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target">
              <Input value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} placeholder="e.g. 24 books" />
            </Field>
            <Field label="Milestones">
              <Input value={draft.milestonesText} onChange={(e) => setDraft({ ...draft, milestonesText: e.target.value })} placeholder="Outline, Draft, Ship" />
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}
