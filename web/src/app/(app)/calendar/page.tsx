"use client";

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Repeat,
  Timer,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ClientOnly } from "@/components/client-only";
import { CalendarSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache, mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Badge,
  Button,
  Card,
  cn,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
} from "@/components/ui";
import {
  addDays,
  fmtDay,
  fmtHour,
  fmtLong,
  fmtShort,
  startOfDay,
  startOfWeek,
} from "@/lib/date";
import { grad } from "@/lib/color";
import { events as seed } from "@/lib/mock";
import type { CalendarEvent } from "@/lib/types";

type View = "day" | "week" | "month" | "agenda";

const typeStyle: Record<CalendarEvent["type"], { bg: string; bar: string; label: string }> = {
  meeting: { bg: "bg-[linear-gradient(135deg,#e3eeff,#c9dcfb)] text-[#1d1a16] [&_p]:text-[#2f2a23]", bar: "#4b8df8", label: "Meeting" },
  focus: { bg: "bg-[linear-gradient(135deg,#fff0d2,#ffdc9c)] text-[#1d1a16] [&_p]:text-[#2f2a23]", bar: "#ff9f1c", label: "Focus" },
  personal: { bg: "bg-[linear-gradient(135deg,#dff5e6,#bfe8cd)] text-[#1d1a16] [&_p]:text-[#2f2a23]", bar: "#2fb560", label: "Personal" },
  appointment: { bg: "bg-[linear-gradient(135deg,#ffe6e3,#ffc9c3)] text-[#1d1a16] [&_p]:text-[#2f2a23]", bar: "#ef6a5b", label: "Appointment" },
  block: { bg: "bg-[linear-gradient(135deg,#f1eeea,#e0dad1)] text-[#1d1a16] [&_p]:text-[#2f2a23]", bar: "#8a8174", label: "Time block" },
};

const HOURS = Array.from({ length: 24 }, (_, i) => i); // 12 AM → 11 PM
const ROW = 56;

function conflicts(list: CalendarEvent[]) {
  const ids = new Set<string>();
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i],
        b = list[j];
      if (a.dayOffset === b.dayOffset && a.start < b.end && b.start < a.end) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  return ids;
}

/** Place overlapping events of one day side by side. */
function layoutLanes(list: CalendarEvent[]) {
  const sorted = [...list].sort((a, b) => a.start - b.start || a.end - b.end);
  const laneOf = new Map<string, number>();
  const laneEnds: number[] = [];
  for (const e of sorted) {
    let lane = laneEnds.findIndex((end) => end <= e.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(e.end);
    } else laneEnds[lane] = e.end;
    laneOf.set(e.id, lane);
  }
  const result = new Map<string, { lane: number; lanes: number }>();
  for (const e of sorted) {
    const overlapping = sorted.filter((o) => o.start < e.end && e.start < o.end);
    const lanes = Math.max(...overlapping.map((o) => laneOf.get(o.id)! + 1));
    result.set(e.id, { lane: laneOf.get(e.id)!, lanes });
  }
  return result;
}

function EventBlock({
  e,
  clash,
  lane,
  lanes,
  onDragStart,
  onClick,
}: {
  e: CalendarEvent;
  clash: boolean;
  lane: number;
  lanes: number;
  onDragStart: (ev: React.DragEvent) => void;
  onClick: () => void;
}) {
  const s = typeStyle[e.type];
  const clampedStart = Math.max(e.start, 0);
  const clampedEnd = Math.min(e.end, 24);
  const compact = (clampedEnd - clampedStart) * ROW < 45;
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className={cn(
        "ui-event absolute cursor-pointer overflow-hidden rounded-xl border-l-4 px-2 py-1 text-[13px] sm:text-[15px] shadow-sm transition hover:z-20 hover:-translate-y-px hover:shadow-card active:cursor-grabbing",
        s.bg,
        clash && "ring-2 ring-danger/60",
      )}
      style={{
        top: clampedStart * ROW + 2,
        height: Math.max((clampedEnd - clampedStart) * ROW - 4, 22),
        left: `calc(${(lane / lanes) * 100}% + 3px)`,
        width: `calc(${100 / lanes}% - 6px)`,
        borderColor: s.bar,
      }}
    >
      {compact ? (
        <p className="truncate text-xs font-bold leading-snug">
          {e.title}
          <span className="font-medium opacity-70"> · {fmtHour(e.start)}</span>
        </p>
      ) : (
        <>
          <p className="truncate text-xs font-bold leading-tight sm:text-sm">{e.title}</p>
          <p className="truncate text-[11px] text-ink-2 sm:text-xs">
            {fmtHour(e.start)} to {fmtHour(e.end)}
          </p>
        </>
      )}
    </div>
  );
}

function Calendar() {
  const { dbReady } = useAuth();
  const [fallbackEvents, setFallbackEvents] = useState<CalendarEvent[]>(seed);
  const { data, loading } = useCachedQuery<{ events: CalendarEvent[] }>(
    "/api/events",
    dbReady,
    dbReady ? { events: [] } : { events: fallbackEvents },
  );
  const allEvents = dbReady ? data.events : fallbackEvents;
  const [searchQ, setSearchQ] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQ(q);
  }, []);
  const events = useMemo(
    () =>
      !searchQ
        ? allEvents
        : allEvents.filter((e) => e.title.toLowerCase().includes(searchQ.toLowerCase())),
    [allEvents, searchQ],
  );
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(0); // day offset from today
  const [dialog, setDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", day: 0, start: 9, end: 10, type: "meeting" as CalendarEvent["type"] });

  const openNew = () => {
    setEditingId(null);
    setDraft({ title: "", day: 0, start: 9, end: 10, type: "meeting" });
    setDialog(true);
  };

  const openEdit = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    const startH = Math.max(0, Math.min(23, Math.floor(ev.start)));
    const endH = Math.max(startH + 1, Math.min(24, Math.ceil(ev.end)));
    setDraft({
      title: ev.title,
      day: ev.dayOffset,
      start: startH,
      end: endH,
      type: ev.type,
    });
    setDialog(true);
  };

  const today = startOfDay(new Date());
  const focusDate = addDays(today, cursor);
  const weekStart = addDays(startOfWeek(focusDate), 0);
  const weekOffset0 = Math.round((weekStart.getTime() - today.getTime()) / 86400000);
  const clash = conflicts(events);
  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;

  const step = view === "month" ? 28 : view === "week" || view === "agenda" ? 7 : 1;

  const days =
    view === "day"
      ? [cursor]
      : Array.from({ length: 7 }, (_, i) => weekOffset0 + i);

  const onDrop = async (ev: React.DragEvent, dayOffset: number, hour?: number) => {
    ev.preventDefault();
    const id = ev.dataTransfer.getData("text/plain");
    const target = events.find((e) => e.id === id);
    if (!target) return;
    const dur = target.end - target.start;
    const start = hour ?? target.start;
    const end = start + dur;
    if (!dbReady) {
      setFallbackEvents((es) => es.map((e) => (e.id === id ? { ...e, dayOffset, start, end } : e)));
      return;
    }
    mutateCache<{ events: CalendarEvent[] }>("/api/events", (prev) => ({
      events: prev.events.map((e) => (e.id === id ? { ...e, dayOffset, start, end } : e)),
    }));
    mutateCache<{ events: CalendarEvent[] }>("/api/dashboard", (prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, dayOffset, start, end } : e)),
    }));
    try {
      await apiFetch(`/api/events/${id}`, {
        method: "PATCH",
        json: { dayOffset, start, end },
      });
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/events", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  const nextEvent = events
    .filter((e) => e.dayOffset > 0 || (e.dayOffset === 0 && e.end > nowHour))
    .sort((a, b) => a.dayOffset - b.dayOffset || a.start - b.start)[0];

  const countdown = (() => {
    if (!nextEvent) return null;
    const mins = Math.round(
      nextEvent.dayOffset * 1440 + (nextEvent.start - nowHour) * 60,
    );
    if (mins < 60) return `in ${Math.max(mins, 0)} min`;
    if (mins < 1440) return `in ${Math.round(mins / 60)} hr`;
    return `in ${Math.round(mins / 1440)} days`;
  })();

  const saveEvent = async () => {
    if (!draft.title.trim() || draft.end <= draft.start) return;
    if (editingId) {
      if (dbReady) {
        const res = await apiFetch<{ event: CalendarEvent }>(`/api/events/${editingId}`, {
          method: "PATCH",
          json: {
            title: draft.title,
            dayOffset: draft.day,
            start: draft.start,
            end: draft.end,
            type: draft.type,
          },
        }).catch(() => null);
        if (res?.event) {
          mutateCache<{ events: CalendarEvent[] }>("/api/events", (prev) => ({
            events: prev.events.map((e) => (e.id === editingId ? res.event : e)),
          }));
          mutateCache<{ events: CalendarEvent[] }>("/api/dashboard", (prev) => ({
            ...prev,
            events: prev.events.map((e) => (e.id === editingId ? res.event : e)),
          }));
          invalidateCache("/api/analytics");
        }
        setDialog(false);
        setEditingId(null);
        return;
      }
      setFallbackEvents((es) =>
        es.map((e) =>
          e.id === editingId
            ? { ...e, title: draft.title, dayOffset: draft.day, start: draft.start, end: draft.end, type: draft.type }
            : e,
        ),
      );
      setDialog(false);
      setEditingId(null);
      return;
    }

    if (dbReady) {
      const res = await apiFetch<{ event: CalendarEvent }>("/api/events", {
        method: "POST",
        json: {
          title: draft.title,
          dayOffset: draft.day,
          start: draft.start,
          end: draft.end,
          type: draft.type,
        },
      }).catch(() => null);
      if (res?.event) {
        mutateCache<{ events: CalendarEvent[] }>("/api/events", (prev) => ({
          events: [...prev.events, res.event],
        }));
        mutateCache<{ events: CalendarEvent[] }>("/api/dashboard", (prev) => ({
          ...prev,
          events: [...prev.events, res.event],
        }));
        invalidateCache("/api/analytics");
        setDialog(false);
        setDraft({ title: "", day: 0, start: 9, end: 10, type: "meeting" });
        return;
      }
      return;
    }
    setFallbackEvents((es) => [
      ...es,
      { id: crypto.randomUUID(), title: draft.title, dayOffset: draft.day, start: draft.start, end: draft.end, type: draft.type },
    ]);
    setDialog(false);
    setDraft({ title: "", day: 0, start: 9, end: 10, type: "meeting" });
  };

  const deleteEvent = async () => {
    if (!editingId) return;
    const id = editingId;
    setDialog(false);
    setEditingId(null);
    if (!dbReady) {
      setFallbackEvents((es) => es.filter((e) => e.id !== id));
      return;
    }
    mutateCache<{ events: CalendarEvent[] }>("/api/events", (prev) => ({
      events: prev.events.filter((e) => e.id !== id),
    }));
    mutateCache<{ events: CalendarEvent[] }>("/api/dashboard", (prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      invalidateCache("/api/analytics");
    } catch {
      void revalidateKey("/api/events", true);
      void revalidateKey("/api/dashboard", true);
    }
  };

  // month grid
  const monthStart = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
  const gridStart = startOfWeek(monthStart);
  const monthCells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const title =
    view === "day"
      ? fmtLong(focusDate)
      : view === "month"
        ? focusDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })
        : `${fmtShort(weekStart)} to ${fmtShort(addDays(weekStart, 6))}`;

  return (
    <>
      <PageHeader
        eyebrow="Smart calendar and scheduling"
        title="Calendar"
        description="Drag events to reschedule. Overlapping events are flagged automatically."
        actions={
          <Button onClick={openNew}>
            <Plus size={20} /> New event
          </Button>
        }
      />

      {loading ? (
        <CalendarSkeleton />
      ) : (
      <>
      <div className="mb-6 grid gap-5 md:grid-cols-3">
        {nextEvent && (
          <Card className="gradient-amber border-0 p-6">
            <p className="flex items-center gap-1.5 text-[13px] sm:text-[15px] font-bold uppercase tracking-[0.14em] text-ink/60">
              <Timer size={17} /> Next event
            </p>
            <p className="mt-2 text-lg font-extrabold leading-snug">{nextEvent.title}</p>
            <p className="mt-1 text-sm font-semibold text-ink/70">
              {fmtHour(nextEvent.start)} · {countdown}
            </p>
          </Card>
        )}
        <Card className={cn("p-6", clash.size > 0 ? "border-danger/30 bg-danger/5" : "")}>
          <p className={cn("flex items-center gap-2 text-sm font-bold", clash.size > 0 && "text-danger")}>
            <AlertTriangle size={20} /> {clash.size > 0 ? "Scheduling conflicts" : "No conflicts"}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-ink-2">
            {events
              .filter((e) => clash.has(e.id))
              .map((e) => (
                <li key={e.id}>
                  <b>{e.title}</b> · {fmtHour(e.start)} to {fmtHour(e.end)}
                </li>
              ))}
          </ul>
        </Card>
        <Card className="p-6">
          <p className="eyebrow mb-3">Legend</p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs font-semibold">
            {Object.values(typeStyle).map((t) => (
              <li key={t.label} className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: grad(t.bar) }} />
                {t.label}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5">
            <div className="flex items-center gap-2">
              <IconButton label="Previous" onClick={() => setCursor((c) => c - step)}>
                <ChevronLeft size={20} />
              </IconButton>
              <IconButton label="Next" onClick={() => setCursor((c) => c + step)}>
                <ChevronRight size={20} />
              </IconButton>
              <Button variant="outline" size="sm" onClick={() => setCursor(0)}>
                Today
              </Button>
              <h2 className="ml-2 text-base font-extrabold">{title}</h2>
            </div>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: "day", label: "Day" },
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
                { value: "agenda", label: "Agenda" },
              ]}
            />
          </div>

          {(view === "day" || view === "week") && (
            <div className="overflow-x-auto">
              <div style={{ minWidth: view === "week" ? 760 : 320 }}>
                <div
                  className="grid border-b border-line"
                  style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}
                >
                  <div />
                  {days.map((d) => {
                    const date = addDays(today, d);
                    const isToday = d === 0;
                    return (
                      <div key={d} className="py-3 text-center">
                        <p className="text-[13px] sm:text-[15px] font-bold uppercase tracking-wider text-muted">
                          {fmtDay(date)}
                        </p>
                        <p
                          className={cn(
                            "mx-auto mt-1 flex size-8 items-center justify-center rounded-full text-sm font-extrabold",
                            isToday && "gradient-amber",
                          )}
                        >
                          {date.getDate()}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <div
                  className="relative grid"
                  style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}
                >
                  <div>
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="pr-2 text-right text-[13px] sm:text-[15px] font-semibold text-muted"
                        style={{ height: ROW }}
                      >
                        <span className="relative top-0.5">{fmtHour(h)}</span>
                      </div>
                    ))}
                  </div>
                  {days.map((d) => (
                    <div
                      key={d}
                      className={cn("relative border-l border-line-soft", d === 0 && "bg-amber-100/30")}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const hour = Math.round(((e.clientY - rect.top) / ROW) * 2) / 2;
                        onDrop(e, d, Math.min(Math.max(hour, 0), 23));
                      }}
                    >
                      {HOURS.map((h) => (
                        <div key={h} className="border-t border-line-soft" style={{ height: ROW }} />
                      ))}
                      {(() => {
                        const dayEvents = events.filter((e) => e.dayOffset === d);
                        const lanes = layoutLanes(dayEvents);
                        return dayEvents.map((e) => (
                          <EventBlock
                            key={e.id}
                            e={e}
                            lane={lanes.get(e.id)!.lane}
                            lanes={lanes.get(e.id)!.lanes}
                            clash={clash.has(e.id)}
                            onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e.id)}
                            onClick={() => openEdit(e)}
                          />
                        ));
                      })()}
                      {d === 0 && nowHour >= 0 && nowHour <= 24 && (
                        <div
                          className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                          style={{ top: nowHour * ROW }}
                        >
                          <span className="-ml-1 size-2.5 rounded-full bg-danger" />
                          <span className="h-px flex-1 bg-danger" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === "month" && (
            <div className="p-3">
              <div className="grid grid-cols-7 pb-2 text-center text-[13px] sm:text-[15px] font-bold uppercase tracking-wider text-muted">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((date) => {
                  const off = Math.round((date.getTime() - today.getTime()) / 86400000);
                  const dayEvents = events.filter((e) => e.dayOffset === off);
                  const inMonth = date.getMonth() === focusDate.getMonth();
                  return (
                    <div
                      key={date.toISOString()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => onDrop(e, off)}
                      className={cn(
                        "min-h-24 rounded-2xl border p-1.5 text-xs",
                        off === 0 ? "border-amber-400 bg-amber-100/60" : "border-line-soft bg-[var(--glass)] backdrop-blur-lg",
                        !inMonth && "opacity-40",
                      )}
                    >
                      <p className="mb-1 font-bold">{date.getDate()}</p>
                      <div className="space-y-0.5">
                        {dayEvents.slice(0, 2).map((e) => (
                          <div
                            key={e.id}
                            draggable
                            onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e.id)}
                            onClick={() => openEdit(e)}
                            className={cn("cursor-pointer truncate rounded-md px-1.5 py-0.5 text-[13px] sm:text-[15px] font-semibold", typeStyle[e.type].bg)}
                          >
                            {e.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <p className="px-1 text-[13px] sm:text-[15px] font-semibold text-muted">
                            +{dayEvents.length - 2} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "agenda" && (
            <div className="divide-y divide-line-soft">
              {days.map((d) => {
                const list = events
                  .filter((e) => e.dayOffset === d)
                  .sort((a, b) => a.start - b.start);
                const date = addDays(today, d);
                return (
                  <div key={d} className="flex gap-5 p-5">
                    <div className="w-16 shrink-0 text-center">
                      <p className="text-[13px] sm:text-[15px] font-bold uppercase text-muted">{fmtDay(date)}</p>
                      <p className={cn("mx-auto mt-1 flex size-9 items-center justify-center rounded-full text-base font-extrabold", d === 0 && "gradient-amber")}>
                        {date.getDate()}
                      </p>
                    </div>
                    <div className="flex-1 space-y-2">
                      {list.length === 0 && <p className="py-2 text-sm text-muted">No events</p>}
                      {list.map((e) => (
                        <div
                          key={e.id}
                          onClick={() => openEdit(e)}
                          className={cn("flex cursor-pointer items-center gap-4 rounded-2xl border-l-4 p-3 transition hover:shadow-card", typeStyle[e.type].bg)}
                          style={{ borderColor: typeStyle[e.type].bar }}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold">{e.title}</p>
                            <p className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
                              {fmtHour(e.start)} to {fmtHour(e.end)}
                              {e.location && (
                                <span className="flex items-center gap-1"><MapPin size={15} />{e.location}</span>
                              )}
                              {e.recurring && (
                                <span className="flex items-center gap-1"><Repeat size={15} />{e.recurring}</span>
                              )}
                            </p>
                          </div>
                          {clash.has(e.id) && <Badge tone="red">Conflict</Badge>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
      </>
      )}

      <Modal
        open={dialog}
        onClose={() => setDialog(false)}
        title={editingId ? "Edit event" : "New event"}
        footer={
          <>
            {editingId && (
              <Button variant="danger" onClick={deleteEvent} className="mr-auto">
                <Trash2 size={16} /> Delete
              </Button>
            )}
            <Button variant="ghost" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={saveEvent} disabled={!draft.title.trim() || draft.end <= draft.start}>
              {editingId ? "Save changes" : "Add event"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Title">
            <Input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Meeting, appointment, focus block…" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Day">
              <Select value={draft.day} onChange={(e) => setDraft({ ...draft, day: Number(e.target.value) })}>
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? "Today" : fmtLong(addDays(today, i))}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type">
              <Select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as CalendarEvent["type"] })}>
                {Object.entries(typeStyle).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Start">
              <Select
                value={draft.start}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setDraft({
                    ...draft,
                    start: nextStart,
                    end: draft.end <= nextStart ? Math.min(24, nextStart + 1) : draft.end,
                  });
                }}
              >
                {HOURS.map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}
              </Select>
            </Field>
            <Field label="End">
              <Select value={draft.end} onChange={(e) => setDraft({ ...draft, end: Number(e.target.value) })}>
                {HOURS.filter((h) => h + 1 > draft.start).map((h) => (
                  <option key={h} value={h + 1}>{fmtHour(h + 1)}</option>
                ))}
              </Select>
            </Field>
          </div>
          {draft.end <= draft.start && (
            <p className="text-xs font-semibold text-danger">End time must be after start time.</p>
          )}
        </div>
      </Modal>
    </>
  );
}

export default function Page() {
  return (
    <ClientOnly>
      <Calendar />
    </ClientOnly>
  );
}
