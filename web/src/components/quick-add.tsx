"use client";

import { Bell, CalendarPlus, ListPlus, NotebookPen } from "lucide-react";
import { useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache, mutateCache } from "@/lib/data-cache";
import type { AppNotification, CalendarEvent, Note, Task } from "@/lib/types";
import { calendarDateKey, localDateTimeInZoneToUtc, resolveTimeZone } from "@/lib/server/timezone";
import { useAuth } from "./auth-provider";
import { Button, cn, Field, Input, Modal, Select } from "./ui";

const kinds = [
  { id: "task", label: "Task", icon: ListPlus },
  { id: "event", label: "Event", icon: CalendarPlus },
  { id: "note", label: "Note", icon: NotebookPen },
  { id: "reminder", label: "Reminder", icon: Bell },
] as const;

export function QuickAdd({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { dbReady, user } = useAuth();
  const [kind, setKind] = useState<(typeof kinds)[number]["id"]>("task");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("medium");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [saving, setSaving] = useState(false);
  const lockRef = useRef(false);

  const close = () => {
    setTitle("");
    onClose();
  };

  const create = async () => {
    if (!title.trim() || lockRef.current) return;
    if (!dbReady) {
      close();
      return;
    }
    lockRef.current = true;
    setSaving(true);
    try {
      if (kind === "task") {
        const res = await apiFetch<{ task: Task }>("/api/tasks", {
          method: "POST",
          json: {
            title: title.trim(),
            priority,
            ...(dueDate ? { dueDate: new Date(`${dueDate}T17:00:00`).toISOString() } : { dueOffset: 0 }),
          },
        });
        if (res?.task) {
          mutateCache<{ tasks: Task[] }>("/api/tasks", (prev) => ({
            tasks: [res.task, ...prev.tasks],
          }));
          mutateCache<{ tasks: Task[] }>("/api/dashboard", (prev) => ({
            ...prev,
            tasks: [res.task, ...prev.tasks],
          }));
        }
        invalidateCache("/api/analytics", "/api/notes");
      } else if (kind === "event") {
        // Build the instant in the user's profile timezone so the calendar (which renders in that zone) shows the chosen time.
        const tz = resolveTimeZone(user?.timezone);
        const base = eventDate || calendarDateKey(new Date(), tz);
        const toInstant = (hhmm: string) => {
          const [h, m] = hhmm.split(":").map(Number);
          return localDateTimeInZoneToUtc(base, h || 0, m || 0, tz).toISOString();
        };
        const res = await apiFetch<{ event: CalendarEvent }>("/api/events", {
          method: "POST",
          json: {
            title: title.trim(),
            startAt: toInstant(startTime),
            endAt: toInstant(endTime),
            type: "meeting",
          },
        });
        if (res?.event) {
          mutateCache<{ events: CalendarEvent[] }>("/api/events", (prev) => ({
            events: [...prev.events, res.event],
          }));
          mutateCache<{ events: CalendarEvent[] }>("/api/dashboard", (prev) => ({
            ...prev,
            events: [...prev.events, res.event],
          }));
        }
        invalidateCache("/api/analytics");
      } else if (kind === "note") {
        const res = await apiFetch<{ note: Note }>("/api/notes", {
          method: "POST",
          json: {
            title: title.trim(),
            kind: "note",
            folder: "Personal",
          },
        });
        if (res?.note) {
          mutateCache<{ notes: Note[] }>("/api/notes", (prev) => ({
            ...prev,
            notes: [res.note, ...prev.notes],
          }));
        }
      } else if (kind === "reminder") {
        const res = await apiFetch<{ notification: AppNotification }>("/api/notifications", {
          method: "POST",
          json: {
            title: title.trim(),
            body: `Priority: ${priority}${dueDate ? ` · ${dueDate}` : ""}`,
            kind: "reminder",
            ...(dueDate ? { scheduledFor: new Date(`${dueDate}T09:00:00`).toISOString() } : {}),
          },
        });
        if (res?.notification) {
          mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
            ...prev,
            notifications: [res.notification, ...prev.notifications],
          }));
        }
      }
      close();
    } catch {
      close();
    } finally {
      lockRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Quick add"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!title.trim() || saving} onClick={create}>
            {saving ? "Saving..." : `Create ${kind}`}
          </Button>
        </>
      }
    >
      <div className="mb-4 grid grid-cols-4 gap-2">
        {kinds.map((k) => (
          <button
            key={k.id}
            onClick={() => setKind(k.id)}
            aria-pressed={kind === k.id}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-semibold transition",
              kind === k.id
                ? "gradient-amber border-transparent text-ink"
                : "border-line bg-[var(--glass)] backdrop-blur-lg text-ink-2 hover:bg-amber-100",
            )}
          >
            <k.icon size={18} />
            {k.label}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <Field label="Title">
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`What's the ${kind}?`}
          />
        </Field>
        {(kind === "task" || kind === "reminder") && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Due date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </Field>
          </div>
        )}
        {kind === "event" && (
          <div className="grid grid-cols-3 gap-3">
            <Field label="Date">
              <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </Field>
            <Field label="Start">
              <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
            <Field label="End">
              <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </Field>
          </div>
        )}
      </div>
    </Modal>
  );
}
