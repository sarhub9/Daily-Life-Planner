"use client";

import { pickIconColor } from "@/lib/color";
import {
  Download,
  Laptop,
  LogOut,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  IconChip,
  Input,
  Modal,
  PageHeader,
  SectionTitle,
  Select,
} from "@/components/ui";
import { currentUser } from "@/lib/mock";

const sessions = [
  { id: "s1", device: "Chrome on Windows", place: "Lahore, PK", last: "Active now", icon: Laptop, current: true },
  { id: "s2", device: "Tanzeel's iPhone 15", place: "Lahore, PK", last: "2 hours ago", icon: Smartphone, current: false },
  { id: "s3", device: "Pixel 8 (Android)", place: "Karachi, PK", last: "Yesterday", icon: Tablet, current: false },
];

export default function SettingsPage() {
  const [list, setList] = useState(sessions);
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <>
      <PageHeader
        eyebrow="User management"
        title="Profile & settings"
        description="Manage your profile, security, devices and data."
      />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="p-7">
            <SectionTitle num="Profile" title="Personal information" />
            <div className="mb-5 flex items-center gap-5">
              <Avatar name={currentUser.name} size={64} />
              <div>
                <p className="text-lg font-extrabold">{currentUser.name}</p>
                <div className="mt-1 flex gap-2">
                  <Badge tone="amber">{currentUser.role}</Badge>
                </div>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name"><Input defaultValue={currentUser.name} /></Field>
              <Field label="Email"><Input type="email" defaultValue={currentUser.email} /></Field>
              <Field label="City (for weather)"><Input defaultValue={currentUser.city} /></Field>
              <Field label="Timezone">
                <Select defaultValue="PKT">
                  <option value="PKT">Asia/Karachi (PKT)</option>
                  <option>UTC</option>
                  <option>America/New_York</option>
                </Select>
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-end gap-4">
              {saved && <span className="text-xs font-semibold text-success">Saved ✓</span>}
              <Button onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2000); }}>Save changes</Button>
            </div>
          </Card>

          <Card className="p-7">
            <SectionTitle num="Security" title="Change password" />
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2"><Field label="Current password"><Input type="password" placeholder="••••••••" /></Field></div>
              <Field label="New password"><Input type="password" placeholder="At least 8 characters" /></Field>
              <Field label="Confirm new password"><Input type="password" /></Field>
            </div>
            <div className="mt-5 flex justify-end"><Button variant="outline">Update password</Button></div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-7">
            <SectionTitle num="Devices" title="Sessions" />
            <ul className="space-y-4">
              {list.map((s, si) => (
                <li key={s.id} className="flex items-center gap-4">
                  <IconChip color={pickIconColor(si + 2)}><s.icon size={20} /></IconChip>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{s.device}</p>
                    <p className="text-xs text-muted">{s.place} · {s.last}</p>
                  </div>
                  {s.current ? (
                    <Badge tone="green">This device</Badge>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setList((l) => l.filter((x) => x.id !== s.id))}>
                      <LogOut size={17} /> Sign out
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-7">
            <SectionTitle num="Data" title="Export & delete" />
            <p className="mb-4 text-sm text-muted">
              Download a copy of all your tasks, notes, habits and goals, or permanently delete your account.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline"><Download size={19} /> Export my data</Button>
              <Button variant="danger" onClick={() => setConfirm(true)}><Trash2 size={19} /> Delete account</Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete your account?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Keep my account</Button>
            <Button variant="danger" onClick={() => setConfirm(false)}>Yes, delete everything</Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          This permanently removes your profile and all data across web, Android and iOS. This action can&apos;t be undone.
        </p>
      </Modal>
    </>
  );
}
