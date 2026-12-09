"use client";

import { Bell, CalendarPlus, ListPlus, NotebookPen } from "lucide-react";
import { useState } from "react";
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
  const [kind, setKind] = useState<(typeof kinds)[number]["id"]>("task");
  const [title, setTitle] = useState("");

  const close = () => {
    setTitle("");
    onClose();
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
          <Button disabled={!title.trim()} onClick={close}>
            Create {kind}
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
              <Input type="date" />
            </Field>
            <Field label="Priority">
              <Select defaultValue="medium">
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
              <Input type="date" />
            </Field>
            <Field label="Start">
              <Input type="time" defaultValue="09:00" />
            </Field>
            <Field label="End">
              <Input type="time" defaultValue="10:00" />
            </Field>
          </div>
        )}
      </div>
    </Modal>
  );
}
