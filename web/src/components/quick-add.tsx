"use client";

import { Bell, CalendarPlus, ListPlus, NotebookPen } from "lucide-react";
import { useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache, mutateCache } from "@/lib/data-cache";
import type { AppNotification, CalendarEvent, Note, Task } from "@/lib/types";
import { calendarDateKey, localDateTimeInZoneToUtc, resolveTimeZone } from "@/lib/server/timezone";
import { useAuth } from "./auth-provider";
import { categories as taskCategories } from "@/lib/mock";
import { Button, cn, DateField, Field, Input, Modal, Select } from "./ui";

const NEW = "__new__";
const noteFolderOptions = ["Personal", "Work", "Journal"];

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Pick an existing value or create a new one in place. */
function ChoiceField({
  label,
  options,
  value,
  onChange,
  newLabel,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  newLabel: string;
}) {
  const isNew = value !== "" && !options.includes(value);
  const [creating, setCreating] = useState(false);
  const showInput = creating || isNew;
  return (
    <Field label={label}>
      <Select
        value={showInput ? NEW : value}
        onChange={(e) => {
          if (e.target.value === NEW) {
            setCreating(true);
            onChange("");
          } else {
            setCreating(false);
            onChange(e.target.value);
          }
        }}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={NEW}>+ {newLabel}</option>
      </Select>
      {showInput && (
        <Input
          className="mt-2"
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={newLabel}
        />
      )}
    </Field>
  );
}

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
  const [eventDate, setEventDate] = useState(todayIso);
  const [category, setCategory] = useState("Work");
  const [folder, setFolder] = useState("Personal");
  const [remMode, setRemMode] = useState<"date" | "daily">("date");
  const [remDate, setRemDate] = useState(todayIso);
  const [remTime, setRemTime] = useState("09:00");
  const [remDays, setRemDays] = useState("7");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [eventType, setEventType] = useState<CalendarEvent["type"]>("meeting");
  const [saving, setSaving] = useState(false);
  const lockRef = useRef(false);

  const close = () => {
    setTitle("");
    setDueDate("");
    setPriority("medium");
    setEventDate(todayIso());
    setStartTime("09:00");
    setEndTime("10:00");
    setEventType("meeting");
    setCategory("Work");
    setFolder("Personal");
    setRemMode("date");
    setRemDate(todayIso());
    setRemTime("09:00");
    setRemDays("7");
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
            category: category.trim() || "Work",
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
            type: eventType,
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
            folder: folder.trim() || "Personal",
          },
        });
        if (res?.note) {
          mutateCache<{ notes: Note[] }>("/api/notes", (prev) => ({
            ...prev,
            notes: [res.note, ...prev.notes],
          }));
        }
      } else if (kind === "reminder") {
        const total = remMode === "daily" ? Math.min(60, Math.max(1, Number(remDays) || 1)) : 1;
        const [hh, mm] = remTime.split(":").map(Number);
        const start = remDate || todayIso();
        const created: AppNotification[] = [];
        for (let i = 0; i < total; i++) {
          const [y, mo, d] = start.split("-").map(Number);
          const at = new Date(y, mo - 1, d + i, hh || 0, mm || 0, 0);
          const res = await apiFetch<{ notification: AppNotification }>("/api/notifications", {
            method: "POST",
            json: {
              title: title.trim(),
              body: total > 1 ? `Daily reminder · day ${i + 1} of ${total}` : "Reminder",
              kind: "reminder",
              scheduledFor: at.toISOString(),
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
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button disabled={!title.trim()} loading={saving} onClick={create}>
            {saving ? "Saving…" : `Create ${kind}`}
          </Button>
        </>
      }
    >
      <div className="mb-3 grid grid-cols-4 gap-1.5 sm:mb-4 sm:gap-2">
        {kinds.map((k) => (
          <button
            key={k.id}
            onClick={() => setKind(k.id)}
            aria-pressed={kind === k.id}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl border px-1 py-2 text-[11px] font-semibold transition sm:gap-1.5 sm:p-3 sm:text-xs",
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
      <div className="space-y-2.5 sm:space-y-3">
        <Field label="Title">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`What's the ${kind}?`}
          />
        </Field>
        {kind === "task" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Due date">
                <DateField aria-label="Due date" value={dueDate} onChange={setDueDate} />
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
            <ChoiceField
              label="Category"
              options={taskCategories}
              value={category}
              onChange={setCategory}
              newLabel="New category"
            />
          </>
        )}
        {kind === "note" && (
          <ChoiceField
            label="Folder"
            options={noteFolderOptions}
            value={folder}
            onChange={setFolder}
            newLabel="New folder"
          />
        )}
        {kind === "reminder" && (
          <>
            <Field label="Remind me">
              <Select value={remMode} onChange={(e) => setRemMode(e.target.value as "date" | "daily")}>
                <option value="date">Once, on a specific date</option>
                <option value="daily">Every day for some days</option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={remMode === "daily" ? "Starting from" : "Date"}>
                <DateField aria-label="Reminder date" value={remDate} onChange={setRemDate} />
              </Field>
              <Field label="Time">
                <Input type="time" value={remTime} onChange={(e) => setRemTime(e.target.value)} />
              </Field>
            </div>
            {remMode === "daily" && (
              <Field label="For how many days? (max 60)">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  value={remDays}
                  onChange={(e) => setRemDays(e.target.value)}
                />
              </Field>
            )}
            <p className="text-xs text-muted">
              You&apos;ll get a notification at {remTime} {remMode === "daily" ? "every day" : "on that date"}.
            </p>
          </>
        )}
        {kind === "event" && (
          <>
            <Field label="Category">
              <Select value={eventType} onChange={(e) => setEventType(e.target.value as CalendarEvent["type"])}>
                <option value="meeting">Meeting</option>
                <option value="focus">Focus</option>
                <option value="personal">Personal</option>
                <option value="appointment">Appointment</option>
                <option value="block">Time block</option>
              </Select>
            </Field>
            <Field label="Date">
              <DateField aria-label="Event date" value={eventDate} onChange={setEventDate} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start">
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <Field label="End">
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </Field>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
