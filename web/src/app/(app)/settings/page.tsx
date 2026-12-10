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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { SessionsSkeleton } from "@/components/skeletons";
import { apiFetch } from "@/lib/api-client";
import { clearDataCache, invalidateCache, mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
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

interface SessionItem {
  id: string;
  device: string;
  platform: string;
  place: string;
  last: string;
  current: boolean;
}

const fallbackSessions: SessionItem[] = [
  { id: "s1", device: "Chrome on Windows", platform: "web", place: "Lahore, PK", last: "Active now", current: true },
  { id: "s2", device: "Tanzeel's iPhone 15", platform: "ios", place: "Lahore, PK", last: "2 hours ago", current: false },
  { id: "s3", device: "Pixel 8 (Android)", platform: "android", place: "Karachi, PK", last: "Yesterday", current: false },
];

export default function SettingsPage() {
  const router = useRouter();
  const { user, dbReady, refreshUser } = useAuth();
  const [form, setForm] = useState<{
    name?: string;
    email?: string;
    city?: string;
    timezone?: string;
  }>({});
  const name = form.name ?? user.name;
  const email = form.email ?? user.email;
  const city = form.city ?? user.city;
  const timezone = form.timezone ?? (user.timezone || "Asia/Karachi");
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [fallbackList, setFallbackList] = useState<SessionItem[]>(fallbackSessions);
  const { data: sessionData, loading: sessionsLoading } = useCachedQuery<{ sessions: SessionItem[] }>(
    "/api/users/me/sessions",
    dbReady,
    { sessions: dbReady ? [] : fallbackList },
  );
  const list = (dbReady ? sessionData.sessions : fallbackList).map((s) => ({
    ...s,
    icon: s.platform === "ios" ? Smartphone : s.platform === "android" ? Tablet : Laptop,
  }));
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);

  const saveProfile = async () => {
    if (dbReady) {
      await apiFetch("/api/users/me", {
        method: "PATCH",
        json: { name, email, city, timezone },
      }).catch(() => undefined);
      await refreshUser();
      invalidateCache("/api/admin/overview");
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const updatePassword = async () => {
    setPwMsg(null);
    if (!pw.newPassword || pw.newPassword !== pw.confirm) {
      setPwMsg("New passwords do not match");
      return;
    }
    if (dbReady) {
      try {
        await apiFetch("/api/users/me/password", {
          method: "PATCH",
          json: { currentPassword: pw.currentPassword, newPassword: pw.newPassword },
        });
        setPw({ currentPassword: "", newPassword: "", confirm: "" });
        setPwMsg("Password updated");
      } catch (err) {
        setPwMsg(err instanceof Error ? err.message : "Failed to update password");
      }
    }
  };

  const exportData = async () => {
    if (!dbReady) return;
    const data = await apiFetch<Record<string, unknown>>("/api/users/me/export").catch(() => null);
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "daily-life-planner-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const revokeSession = async (id: string) => {
    if (!dbReady) {
      setFallbackList((l) => l.filter((x) => x.id !== id));
      return;
    }
    mutateCache<{ sessions: SessionItem[] }>("/api/users/me/sessions", (prev) => ({
      sessions: prev.sessions.filter((x) => x.id !== id),
    }));
    try {
      await apiFetch(`/api/users/me/sessions/${id}`, { method: "DELETE" });
    } catch {
      void revalidateKey("/api/users/me/sessions", true);
    }
  };

  const deleteAccount = async () => {
    if (dbReady) {
      await apiFetch("/api/users/me", { method: "DELETE" }).catch(() => undefined);
      clearDataCache();
      router.push("/login");
    }
    setConfirm(false);
  };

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
              <Avatar name={user.name} size={64} />
              <div>
                <p className="text-lg font-extrabold">{user.name}</p>
                <div className="mt-1 flex gap-2">
                  <Badge tone="amber">{user.role}</Badge>
                </div>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name"><Input value={name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
              <Field label="City (for weather)"><Input value={city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></Field>
              <Field label="Timezone">
                <Select value={timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}>
                  <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                </Select>
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-end gap-4">
              {saved && <span className="text-xs font-semibold text-success">Saved ✓</span>}
              <Button onClick={saveProfile}>Save changes</Button>
            </div>
          </Card>

          <Card className="p-7">
            <SectionTitle num="Security" title="Change password" />
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Current password">
                  <Input type="password" placeholder="••••••••" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
                </Field>
              </div>
              <Field label="New password">
                <Input type="password" placeholder="At least 8 characters" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
              </Field>
              <Field label="Confirm new password">
                <Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-end gap-4">
              {pwMsg && <span className="text-xs font-semibold text-ink-2">{pwMsg}</span>}
              <Button variant="outline" onClick={updatePassword}>Update password</Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-7">
            <SectionTitle num="Devices" title="Sessions" />
            {sessionsLoading ? (
              <SessionsSkeleton />
            ) : (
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
                    <Button variant="ghost" size="sm" onClick={() => revokeSession(s.id)}>
                      <LogOut size={17} /> Sign out
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            )}
          </Card>

          <Card className="p-7">
            <SectionTitle num="Data" title="Export & delete" />
            <p className="mb-4 text-sm text-muted">
              Download a copy of all your tasks, notes, habits and goals, or permanently delete your account.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={exportData}><Download size={19} /> Export my data</Button>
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
            <Button variant="danger" onClick={deleteAccount}>Yes, delete everything</Button>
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
