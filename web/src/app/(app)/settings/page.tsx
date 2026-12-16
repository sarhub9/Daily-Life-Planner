"use client";

import { ArrowUpRight, Download } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { NotificationPreferences } from "@/components/notification-preferences";
import { apiFetch } from "@/lib/api-client";
import { invalidateCache } from "@/lib/data-cache";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  PageHeader,
  SectionTitle,
  Select,
} from "@/components/ui";

export default function SettingsPage() {
  const { user, dbReady, refreshUser } = useAuth();
  const [form, setForm] = useState<{ timezone?: string }>({});
  const timezone = form.timezone ?? (user.timezone || "Asia/Karachi");
  const timezones = useMemo(() => {
    const all =
      typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    const list = new Set(["UTC", ...all]);
    list.add(timezone);
    return [...list].sort((a, b) => a.localeCompare(b));
  }, [timezone]);
  const [saved, setSaved] = useState(false);

  const savePreferences = async () => {
    if (dbReady) {
      await apiFetch("/api/users/me", {
        method: "PATCH",
        json: { timezone },
      }).catch(() => undefined);
      await refreshUser();
      invalidateCache("/api/admin/overview");
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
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

  return (
    <>
      <PageHeader
        eyebrow="Preferences"
        title="App settings"
        description="Planner-specific options. Sign-in, password, devices, and account deletion are managed in your account."
      />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="p-5 sm:p-7 lg:col-span-3">
          <SectionTitle num="Account" title="Your profile" />
          <p className="mb-5 text-sm text-muted">
            Name, email, password, active sessions, and deleting your sign-in are handled by Clerk on the account page.
          </p>
          <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-line bg-surface-2/80 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size={56} />
              <div>
                <p className="text-lg font-extrabold text-ink">{user.name}</p>
                <p className="text-sm text-muted">{user.email}</p>
                <div className="mt-2">
                  <Badge tone="amber">{user.role}</Badge>
                </div>
              </div>
            </div>
            <Link href="/account">
              <Button variant="outline">
                Manage account
                <ArrowUpRight size={18} />
              </Button>
            </Link>
          </div>

          <SectionTitle num="Planner" title="Regional preferences" />
          <p className="mb-5 text-sm text-muted">This only affects how the app shows dates, events, and reminders.</p>
          <div className="grid gap-5 sm:max-w-sm">
            <Field label="Timezone">
              <Select value={timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}>
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace(/_/g, " ")}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-5 flex items-center justify-end gap-4">
            {saved && <span className="text-xs font-semibold text-success">Saved ✓</span>}
            <Button onClick={savePreferences}>Save preferences</Button>
          </div>
        </Card>

        <Card className="p-5 sm:p-7 lg:col-span-2">
          <SectionTitle num="Data" title="Export planner data" />
          <p className="mb-4 text-sm text-muted">
            Download your tasks, notes, habits, goals, and related app data as JSON. This does not include Clerk sign-in
            settings.
          </p>
          <Button variant="outline" onClick={exportData}>
            <Download size={19} /> Export my data
          </Button>
        </Card>
      </div>

      <div className="mt-8">
        <SectionTitle num="Reminders" title="Notifications & reminders" />
        <p className="-mt-2 mb-4 text-sm text-muted">
          Choose how and when reminders reach you: device alerts, channels, what to be reminded about, and quiet hours.
        </p>
        <div className="max-w-3xl">
          <NotificationPreferences />
        </div>
      </div>
    </>
  );
}