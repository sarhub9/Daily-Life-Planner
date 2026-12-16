"use client";

import { AlarmClock, Clock, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotificationsSkeleton } from "@/components/skeletons";
import {
  Badge,
  Button,
  Card,
  DateField,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  SectionTitle,
  useConfirm,
} from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import type { AppNotification } from "@/lib/types";

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

type Filter = "all" | "upcoming" | "past" | "snoozed";
type Draft = { id: string | null; title: string; date: string; time: string; mode: "date" | "daily"; days: string };

const blankDraft = (): Draft => {
  const d = new Date(Date.now() + 60 * 60_000);
  return { id: null, title: "", date: isoDate(d), time: isoTime(d), mode: "date", days: "7" };
};

export default function RemindersPage() {
  const { dbReady } = useAuth();
  const { data, loading } = useCachedQuery<{ notifications: AppNotification[] }>(
    "/api/notifications",
    dbReady,
    { notifications: [] },
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, confirmNode] = useConfirm();

  const when = (n: AppNotification) => new Date(n.snoozedUntil || n.scheduledFor || 0).getTime();

  const { upcoming, past, total } = useMemo(() => {
    const now = Date.now();
    const needle = q.trim().toLowerCase();
    const all = (dbReady ? data.notifications : []).filter((n) => n.kind === "reminder");
    const shown = all.filter(
      (n) =>
        (!needle || `${n.title} ${n.body}`.toLowerCase().includes(needle)) &&
        (filter !== "snoozed" || (n.snoozedUntil && new Date(n.snoozedUntil).getTime() > now)),
    );
    return {
      total: all.length,
      upcoming: filter === "past" ? [] : shown.filter((n) => when(n) > now).sort((a, b) => when(a) - when(b)),
      past: filter === "upcoming" || filter === "snoozed" ? [] : shown.filter((n) => when(n) <= now).sort((a, b) => when(b) - when(a)),
    };
  }, [data, dbReady, q, filter]);

  const remove = async (n: AppNotification) => {
    if (!(await confirm({ title: "Delete reminder?", message: `“${n.title}” will be deleted.` }))) return;
    mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.filter((x) => x.id !== n.id),
    }));
    await apiFetch(`/api/notifications/${n.id}`, { method: "DELETE" }).catch(() => {
      void revalidateKey("/api/notifications", true);
    });
  };

  const openEdit = (n: AppNotification) => {
    const d = new Date(n.scheduledFor || n.snoozedUntil || Date.now());
    setDraft({ id: n.id, title: n.title, date: isoDate(d), time: isoTime(d), mode: "date", days: "1" });
  };

  const at = (date: string, time: string, offsetDays = 0) => {
    const [y, mo, d] = date.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    return new Date(y, mo - 1, d + offsetDays, hh || 0, mm || 0, 0);
  };

  const save = async () => {
    if (!draft || !draft.title.trim() || !draft.date || saving) return;
    setSaving(true);
    try {
      if (draft.id) {
        const res = await apiFetch<{ notification: AppNotification }>(`/api/notifications/${draft.id}`, {
          method: "PATCH",
          json: { title: draft.title.trim(), scheduledFor: at(draft.date, draft.time).toISOString() },
        });
        if (res?.notification) {
          mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
            ...prev,
            notifications: prev.notifications.map((x) => (x.id === draft.id ? res.notification : x)),
          }));
        }
      } else {
        const count = draft.mode === "daily" ? Math.min(60, Math.max(1, Number(draft.days) || 1)) : 1;
        const created: AppNotification[] = [];
        for (let i = 0; i < count; i++) {
          const res = await apiFetch<{ notification: AppNotification }>("/api/notifications", {
            method: "POST",
            json: {
              title: draft.title.trim(),
              body: count > 1 ? `Daily reminder · day ${i + 1} of ${count}` : "Reminder",
              kind: "reminder",
              scheduledFor: at(draft.date, draft.time, i).toISOString(),
            },
          });
          if (res?.notification) created.push(res.notification);
        }
        if (created.length) {
          mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
            ...prev,
            notifications: [...created, ...prev.notifications],
          }));
        }
      }
      setDraft(null);
    } catch {
      void revalidateKey("/api/notifications", true);
    } finally {
      setSaving(false);
    }
  };

  const row = (n: AppNotification, isUpcoming: boolean) => (
    <li
      key={n.id}
      className="flex items-center gap-2.5 rounded-2xl border border-line bg-[var(--glass)] p-3 backdrop-blur-lg sm:gap-4 sm:p-4"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 sm:size-10">
        <AlarmClock size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-bold">{n.title}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <Clock size={13} className="shrink-0" />
          {n.snoozedUntil || n.scheduledFor ? fmtWhen((n.snoozedUntil || n.scheduledFor)!) : n.time}
          {n.body && n.body !== "Reminder" ? ` · ${n.body}` : ""}
        </p>
      </div>
      {n.snoozedUntil && isUpcoming && <Badge tone="amber">Snoozed</Badge>}
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton label="Edit reminder" className="size-8" onClick={() => openEdit(n)}>
          <Pencil size={16} />
        </IconButton>
        <IconButton label="Delete reminder" className="size-8 text-danger hover:bg-danger/10" onClick={() => void remove(n)}>
          <Trash2 size={16} />
        </IconButton>
      </div>
    </li>
  );

  return (
    <>
      <PageHeader
        eyebrow="Never miss a thing"
        title="Reminders"
        description="Everything you've asked to be reminded about. Add, edit and filter them here."
        actions={
          <Button onClick={() => setDraft(blankDraft())}>
            <Plus size={20} /> Add reminder
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-48 flex-1">
          <Search size={19} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-muted" />
          <Input
            aria-label="Search reminders"
            placeholder="Search reminders…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="rounded-full pl-11 sm:pl-11"
          />
        </div>
        <div className="max-w-full overflow-x-auto">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "upcoming", label: "Upcoming" },
              { value: "past", label: "Past" },
              { value: "snoozed", label: "Snoozed" },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <NotificationsSkeleton />
      ) : (
        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
          {filter !== "past" && (
            <Card className="p-4 sm:p-7">
              <SectionTitle title={`Upcoming · ${upcoming.length}`} />
              {upcoming.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">
                  {total === 0 ? "No reminders yet. Tap “Add reminder”." : "No upcoming reminders."}
                </p>
              ) : (
                <ul className="space-y-2.5">{upcoming.map((n) => row(n, true))}</ul>
              )}
            </Card>
          )}
          {filter !== "upcoming" && filter !== "snoozed" && (
            <Card className="p-4 sm:p-7">
              <SectionTitle title={`Past · ${past.length}`} />
              {past.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">Nothing here yet.</p>
              ) : (
                <ul className="space-y-2.5">{past.map((n) => row(n, false))}</ul>
              )}
            </Card>
          )}
        </div>
      )}

      {confirmNode}
      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Edit reminder" : "Add reminder"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving} disabled={!draft?.title.trim() || !draft?.date}>
              {draft?.id ? "Save changes" : "Add reminder"}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-3 sm:space-y-4">
            <Field label="Remind me about">
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Call the dentist" />
            </Field>
            {!draft.id && (
              <Field label="Repeat">
                <Select value={draft.mode} onChange={(e) => setDraft({ ...draft, mode: e.target.value as Draft["mode"] })}>
                  <option value="date">Once, on a specific date</option>
                  <option value="daily">Every day for some days</option>
                </Select>
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label={draft.mode === "daily" && !draft.id ? "Starting from" : "Date"}>
                <DateField aria-label="Reminder date" value={draft.date} onChange={(v) => setDraft({ ...draft, date: v })} />
              </Field>
              <Field label="Time">
                <Input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
              </Field>
            </div>
            {!draft.id && draft.mode === "daily" && (
              <Field label="For how many days? (max 60)">
                <Input type="number" inputMode="numeric" min={1} max={60} value={draft.days} onChange={(e) => setDraft({ ...draft, days: e.target.value })} />
              </Field>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
