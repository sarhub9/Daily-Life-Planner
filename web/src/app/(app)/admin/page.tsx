"use client";

import {
  Activity,
  Ban,
  CheckCircle2,
  Globe,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { AdminSkeleton } from "@/components/skeletons";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import {
  Avatar,
  Badge,
  Button,
  Card,
  cn,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Progress,
  SectionTitle,
  Segmented,
  Select,
  Toggle,
} from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { grad, pickIconColor } from "@/lib/color";
import { adminUsers, auditLogs } from "@/lib/mock";
import type { AdminUser, AuditLog } from "@/lib/types";

const statusTone = { active: "green", suspended: "red", pending: "amber" } as const;
const roleTone = { "Super Admin": "violet", User: "gray" } as const;

const fallbackDailyActive = [
  { day: "Mon", dau: 3820, signups: 96 },
  { day: "Tue", dau: 4010, signups: 110 },
  { day: "Wed", dau: 3890, signups: 84 },
  { day: "Thu", dau: 4300, signups: 132 },
  { day: "Fri", dau: 4208, signups: 128 },
  { day: "Sat", dau: 3100, signups: 71 },
  { day: "Sun", dau: 3340, signups: 80 },
];

/** Dynamic traffic-light thresholds scaled to real user count. */
function getThresholds(metric: "dau" | "signups", totalUsers: number) {
  const scale = Math.max(totalUsers, 1);
  if (metric === "dau") {
    const good = totalUsers > 100 ? 4000 : Math.max(2, Math.ceil(scale * 0.6));
    const ok = totalUsers > 100 ? 3500 : Math.max(1, Math.ceil(scale * 0.3));
    return { good, ok, unit: "active users" };
  }
  const good = totalUsers > 100 ? 110 : Math.max(2, Math.ceil(scale * 0.4));
  const ok = totalUsers > 100 ? 85 : 1;
  return { good, ok, unit: "sign-ups" };
}

function signal(metric: "dau" | "signups", value: number, totalUsers: number) {
  const t = getThresholds(metric, totalUsers);
  if (value >= t.good) return { bar: "#3f9e6a", track: "bg-success/12", text: "text-success", label: "Good" };
  if (value >= t.ok) return { bar: "#f5a623", track: "bg-amber-100/80", text: "text-amber-700", label: "Average" };
  return { bar: "#c4161c", track: "bg-[#c4161c]/10", text: "text-[#c4161c]", label: "Low" };
}

const permissionRows = [
  { key: "manageUsers", label: "Manage users" },
  { key: "viewAnalytics", label: "View platform analytics" },
  { key: "editSettings", label: "Edit system settings" },
  { key: "viewAudit", label: "View audit logs" },
  { key: "exportData", label: "Export user data" },
] as const;

type PermKey = (typeof permissionRows)[number]["key"];
type Matrix = { USER: Record<PermKey, boolean> };

interface AdminOverviewPayload {
  canAssignRoles: boolean;
  stats: {
    totalUsers: number;
    activeToday: number;
    tasksCreated: number;
    signupsThisWeek: number;
  };
  dailyActive: typeof fallbackDailyActive;
  platforms: Array<{ label: string; value: number }>;
  users: AdminUser[];
  settings: { registration: boolean; twoFactor: boolean; maintenance: boolean };
  permissions: Matrix;
  auditLogs: AuditLog[];
}

const emptyOverview: AdminOverviewPayload = {
  canAssignRoles: false,
  stats: { totalUsers: 0, activeToday: 0, tasksCreated: 0, signupsThisWeek: 0 },
  dailyActive: [],
  platforms: [
    { label: "Web", value: 0 },
    { label: "Android", value: 0 },
    { label: "iOS", value: 0 },
  ],
  users: [],
  settings: { registration: true, twoFactor: false, maintenance: false },
  permissions: { USER: { manageUsers: false, viewAnalytics: false, editSettings: false, viewAudit: false, exportData: false } },
  auditLogs: [],
};

const mockOverview: AdminOverviewPayload = {
  canAssignRoles: true,
  stats: { totalUsers: adminUsers.length, activeToday: 5, tasksCreated: 52, signupsThisWeek: 2 },
  dailyActive: fallbackDailyActive,
  platforms: [
    { label: "Web", value: 46 },
    { label: "Android", value: 34 },
    { label: "iOS", value: 20 },
  ],
  users: adminUsers,
  settings: { registration: true, twoFactor: false, maintenance: false },
  permissions: { USER: { manageUsers: false, viewAnalytics: false, editSettings: false, viewAudit: false, exportData: false } },
  auditLogs,
};

export default function AdminPage() {
  const { user, dbReady } = useAuth();
  const [fallbackState, setFallbackState] = useState<AdminOverviewPayload>(mockOverview);
  const { data, loading } = useCachedQuery<AdminOverviewPayload>(
    "/api/admin/overview",
    dbReady && user.role === "Super Admin",
    dbReady ? { ...emptyOverview, canAssignRoles: user.isPrimarySuperAdmin } : fallbackState,
  );
  const current = dbReady ? data : fallbackState;
  const users = current.users;
  const canAssignRoles = dbReady ? current.canAssignRoles : user.isPrimarySuperAdmin;
  const dailyActive = current.dailyActive;
  const platformSplit = current.platforms.map((p) => ({
    ...p,
    icon: p.label === "Web" ? Globe : Smartphone,
  }));
  const overviewStats = current.stats;
  const sys = current.settings;
  const perms = current.permissions?.USER ? current.permissions : emptyOverview.permissions;
  const log = current.auditLogs;

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | AdminUser["status"]>("all");
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<AdminUser | null>(null);
  const [draft, setDraft] = useState({ name: "", email: "", role: "User" as AdminUser["role"] });
  const [range, setRange] = useState<"dau" | "signups">("dau");
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      users.filter(
        (u) =>
          (status === "all" || u.status === status) &&
          (u.name + u.email + u.role).toLowerCase().includes(q.toLowerCase()),
      ),
    [users, q, status],
  );

  const count = (s: AdminUser["status"]) => users.filter((u) => u.status === s).length;

  const record = (action: string, target: string) => {
    const entry = { id: crypto.randomUUID(), actor: user.name, action, target, time: "Just now" };
    if (!dbReady) {
      setFallbackState((s) => ({ ...s, auditLogs: [entry, ...s.auditLogs].slice(0, 20) }));
      return;
    }
    mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
      ...prev,
      auditLogs: [entry, ...prev.auditLogs].slice(0, 20),
    }));
  };

  const patch = async (u: AdminUser, p: Partial<AdminUser>, action: string) => {
    setActionError(null);
    if (dbReady) {
      try {
        const res = await apiFetch<{ user: AdminUser }>(`/api/admin/users/${u.id}`, {
          method: "PATCH",
          json: {
            ...(p.role !== undefined ? { role: p.role } : {}),
            ...(p.status !== undefined ? { status: p.status } : {}),
          },
        });
        mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
          ...prev,
          users: prev.users.map((x) => (x.id === u.id ? res.user : x)),
        }));
        record(action, u.email);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Action failed");
        void revalidateKey("/api/admin/overview", true);
      }
      return;
    }
    setFallbackState((s) => ({
      ...s,
      users: s.users.map((x) => (x.id === u.id ? { ...x, ...p } : x)),
    }));
    record(action, u.email);
  };

  const add = async () => {
    if (!draft.name.trim() || !draft.email.trim()) return;
    setActionError(null);
    if (dbReady) {
      try {
        const res = await apiFetch<{ user: AdminUser }>("/api/admin/users", {
          method: "POST",
          json: draft,
        });
        mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
          ...prev,
          users: [res.user, ...prev.users],
          stats: { ...prev.stats, totalUsers: prev.stats.totalUsers + 1 },
        }));
        record("Created account", draft.email);
        setAdding(false);
        setDraft({ name: "", email: "", role: "User" });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to create account");
      }
      return;
    }
    setFallbackState((s) => ({
      ...s,
      users: [
        { id: crypto.randomUUID(), ...draft, status: "pending", joined: "Today", lastActive: "Never", devices: 0 },
        ...s.users,
      ],
    }));
    record("Created account", draft.email);
    setAdding(false);
    setDraft({ name: "", email: "", role: "User" });
  };

  const deleteUser = async () => {
    if (!toDelete) return;
    setActionError(null);
    if (dbReady) {
      try {
        await apiFetch(`/api/admin/users/${toDelete.id}`, { method: "DELETE" });
        mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
          ...prev,
          users: prev.users.filter((x) => x.id !== toDelete.id),
          stats: { ...prev.stats, totalUsers: Math.max(0, prev.stats.totalUsers - 1) },
        }));
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to delete account");
        setToDelete(null);
        return;
      }
    } else {
      setFallbackState((s) => ({ ...s, users: s.users.filter((x) => x.id !== toDelete.id) }));
    }
    record("Deleted account", toDelete.email);
    setToDelete(null);
  };

  const maxVal = Math.max(1, ...dailyActive.map((d) => d[range]));

  const stats = [
    { l: "Total users", v: loading ? "—" : overviewStats.totalUsers.toLocaleString(), d: loading ? "Loading..." : `+${overviewStats.signupsThisWeek} this week`, i: Users },
    { l: "Active today", v: loading ? "—" : overviewStats.activeToday.toLocaleString(), d: loading ? "Loading..." : `${overviewStats.totalUsers ? Math.round((overviewStats.activeToday / overviewStats.totalUsers) * 100) : 0}% of users`, i: Activity },
    { l: "Tasks created", v: loading ? "—" : overviewStats.tasksCreated.toLocaleString(), d: "Across platform", i: CheckCircle2 },
    { l: "Suspended", v: loading ? "—" : String(count("suspended")), d: loading ? "Loading..." : `${count("pending")} pending approval`, i: Ban },
  ];

  if (user.role !== "Super Admin") {
    return (
      <Card className="mx-auto mt-10 max-w-md p-8 text-center">
        <ShieldCheck size={32} className="mx-auto text-ink-2" />
        <h1 className="mt-3 text-xl font-extrabold">Super Admins only</h1>
        <p className="mt-1 text-sm text-muted">Ask the primary Super Admin to give you this role.</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Super admin"
        title="Admin console"
        description={
          canAssignRoles
            ? "Primary Super Admin: full platform overview, role assignment, users, and audit logs."
            : "Super Admin view: platform overview, user status, system settings, and audit logs."
        }
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus size={20} /> Create account
          </Button>
        }
      />

      {actionError && (
        <div className="mb-5 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          {actionError}
        </div>
      )}

      {/* stats */}
      {loading ? (
        <AdminSkeleton />
      ) : (
      <>
      <div className="mb-6 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {stats.map((s, si) => (
          <Card key={s.l} className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{s.l}</p>
              <span className="flex size-8 items-center justify-center" style={{ color: pickIconColor(si + 1) }}>
                <s.i size={20} />
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold">{s.v}</p>
            <p className="text-xs text-muted">{s.d}</p>
          </Card>
        ))}
      </div>

      {/* usage overview */}
      <div className="mb-6 grid items-start gap-6 lg:grid-cols-3">
        <Card className="p-7 lg:col-span-2">
          <SectionTitle
            num="Platform usage"
            title="Activity this week"
            action={
              <Segmented
                value={range}
                onChange={setRange}
                options={[
                  { value: "dau", label: "Daily active" },
                  { value: "signups", label: "Sign-ups" },
                ]}
              />
            }
          />
          <div className="flex h-48 items-stretch gap-4">
            {dailyActive.map((d, di) => {
              const t = getThresholds(range, overviewStats.totalUsers);
              const sig = signal(range, d[range], overviewStats.totalUsers);
              return (
                <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                  <span className={cn("text-[13px] sm:text-[15px] font-extrabold", sig.text)}>
                    {d[range].toLocaleString()}
                  </span>
                  <div
                    className={cn("relative mx-auto w-3 flex-1 overflow-hidden rounded-full", sig.track)}
                    title={`${d.day}: ${d[range].toLocaleString()} ${t.unit} · ${sig.label}`}
                  >
                    <div
                      className="ui-signal bar-grow absolute inset-x-0 bottom-0 rounded-full transition-all"
                      style={{ height: `${(d[range] / maxVal) * 100}%`, background: grad(sig.bar), ["--i" as string]: di }}
                    />
                  </div>
                  <span className="text-[13px] sm:text-[15px] font-bold text-muted">{d.day}</span>
                </div>
              );
            })}
          </div>
          {(() => {
            const t = getThresholds(range, overviewStats.totalUsers);
            return (
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-soft pt-3 text-xs font-semibold text-ink-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-3 rounded-full" style={{ background: grad("#3f9e6a") }} /> Good · {t.good.toLocaleString()}+
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-3 rounded-full" style={{ background: grad("#f5a623") }} /> Average ·{" "}
                  {t.ok >= t.good - 1
                    ? t.ok.toLocaleString()
                    : `${t.ok.toLocaleString()} to ${(t.good - 1).toLocaleString()}`}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-3 rounded-full" style={{ background: grad("#c4161c") }} /> Low · below {t.ok.toLocaleString()}
                </span>
              </div>
            );
          })()}
        </Card>

        <Card className="p-7">
          <SectionTitle num="Platforms" title="Where users sign in" />
          <ul className="space-y-5">
            {platformSplit.map((p) => (
              <li key={p.label}>
                <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
                  <p.icon size={19} className="text-ink-2" /> {p.label}
                  <span className="ml-auto font-bold text-amber-700">{p.value}%</span>
                </div>
                <Progress value={p.value} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* users */}
      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-line p-6">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-bold">Users</h2>
            <Badge tone="gray">{filtered.length} shown</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Segmented
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: `All ${users.length}` },
                { value: "active", label: `Active ${count("active")}` },
                { value: "pending", label: `Pending ${count("pending")}` },
                { value: "suspended", label: `Suspended ${count("suspended")}` },
              ]}
            />
            <div className="relative w-full sm:w-64">
              <Search size={19} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-muted" />
              <Input
                aria-label="Search users"
                placeholder="Search name, email, role…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="rounded-full pl-11 sm:pl-11"
              />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm md:min-w-[760px]">
            <thead>
              <tr className="border-b border-line-soft bg-amber-100/40 text-[13px] sm:text-[15px] uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-bold">User</th>
                <th className="px-3 py-3 font-bold">Role</th>
                <th className="px-3 py-3 font-bold">Status</th>
                <th className="hidden px-3 py-3 font-bold md:table-cell">Devices</th>
                <th className="hidden px-3 py-3 font-bold md:table-cell">Joined</th>
                <th className="hidden px-3 py-3 font-bold md:table-cell">Last active</th>
                <th className="px-5 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-line-soft last:border-0 hover:bg-amber-100/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-4">
                      <Avatar name={u.name} size={36} />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{u.name}</p>
                        <p className="truncate text-xs text-muted">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {u.isPrimarySuperAdmin || !canAssignRoles ? (
                      <Badge tone={roleTone[u.role]}>
                        {u.role === "Super Admin" && <ShieldCheck size={15} />}
                        {u.role}
                        {u.isPrimarySuperAdmin ? " (Primary)" : ""}
                      </Badge>
                    ) : (
                      <Select
                        aria-label={`Role for ${u.name}`}
                        value={u.role}
                        onChange={(e) => patch(u, { role: e.target.value as AdminUser["role"] }, `Changed role to ${e.target.value}`)}
                        className="w-auto rounded-full py-1 text-xs"
                      >
                        <option value="User">User</option>
                        <option value="Super Admin">Super Admin</option>
                      </Select>
                    )}
                  </td>
                  <td className="px-3 py-3"><Badge tone={statusTone[u.status]} className="capitalize">{u.status}</Badge></td>
                  <td className="hidden px-3 py-3 text-xs font-semibold text-ink-2 md:table-cell">{u.devices}</td>
                  <td className="hidden px-3 py-3 text-xs text-muted md:table-cell">{u.joined}</td>
                  <td className="hidden px-3 py-3 text-xs text-muted md:table-cell">{u.lastActive}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1.5">
                      {u.status === "pending" && (
                        <IconButton label="Approve" className="size-8" onClick={() => patch(u, { status: "active" }, "Approved account")}>
                          <CheckCircle2 size={18} />
                        </IconButton>
                      )}
                      {u.status === "suspended" ? (
                        <IconButton label="Reactivate" className="size-8" onClick={() => patch(u, { status: "active" }, "Reactivated account")}>
                          <UserCheck size={18} />
                        </IconButton>
                      ) : (
                        !u.isPrimarySuperAdmin &&
                        (u.role !== "Super Admin" || canAssignRoles) && (
                          <IconButton label="Suspend" className="size-8" onClick={() => patch(u, { status: "suspended" }, "Suspended account")}>
                            <Ban size={18} />
                          </IconButton>
                        )
                      )}
                      {!u.isPrimarySuperAdmin && (u.role !== "Super Admin" || canAssignRoles) && (
                        <IconButton label="Delete" className="size-8 hover:!bg-danger/10 hover:!text-danger" onClick={() => setToDelete(u)}>
                          <Trash2 size={18} />
                        </IconButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="p-10 text-center text-sm text-muted">No users match your filters.</p>}
        </div>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        {/* roles & permissions */}
        <Card className="p-7 lg:col-span-3">
          <SectionTitle num="Role based access control" title="Roles & permissions" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm sm:min-w-[420px]">
              <thead>
                <tr className="text-left text-[13px] sm:text-[15px] uppercase tracking-wider text-muted">
                  <th className="pb-3 font-bold">Permission</th>
                  <th className="pb-3 text-center font-bold">Super<span className="hidden sm:inline"> Admin</span></th>
                  <th className="pb-3 text-center font-bold">User</th>
                </tr>
              </thead>
              <tbody>
                {permissionRows.map((r) => (
                  <tr key={r.key} className="border-t border-line-soft">
                    <td className="py-3 font-semibold">{r.label}</td>
                    <td className="py-3 text-center"><Badge tone="green">Always</Badge></td>
                    <td className="py-3">
                      <div className="flex justify-center">
                        <Toggle
                          label={`${r.label} for User`}
                          checked={perms.USER[r.key]}
                          onChange={(v) => {
                            const nextPerms: Matrix = { USER: { ...perms.USER, [r.key]: v } };
                            const action = `${v ? "Granted" : "Revoked"} “${r.label}”`;
                            if (!dbReady) {
                              setFallbackState((s) => ({ ...s, permissions: nextPerms }));
                              record(action, "Role: User");
                              return;
                            }
                            mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
                              ...prev,
                              permissions: nextPerms,
                            }));
                            record(action, "Role: User");
                            void apiFetch("/api/admin/settings", {
                              method: "PATCH",
                              json: { permissions: nextPerms, auditAction: action, auditTarget: "Role: User" },
                            }).catch(() => {
                              void revalidateKey("/api/admin/overview", true);
                            });
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-7">
            <SectionTitle title="System settings" />
            <ul className="space-y-5">
              {[
                { k: "registration", l: "Open registration", d: "Anyone can sign up" },
                { k: "twoFactor", l: "Force 2-step login for admins", d: "Extra security" },
                { k: "maintenance", l: "Maintenance mode", d: "Blocks all non-admin access" },
              ].map((s) => (
                <li key={s.k} className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">{s.l}</p>
                    <p className="text-xs text-muted">{s.d}</p>
                  </div>
                  <Toggle
                    label={s.l}
                    checked={sys[s.k as keyof typeof sys]}
                    onChange={(v) => {
                      const action = `${v ? "Enabled" : "Disabled"} ${s.l}`;
                      if (!dbReady) {
                        setFallbackState((st) => ({
                          ...st,
                          settings: { ...st.settings, [s.k]: v },
                        }));
                        record(action, "System settings");
                        return;
                      }
                      mutateCache<AdminOverviewPayload>("/api/admin/overview", (prev) => ({
                        ...prev,
                        settings: { ...prev.settings, [s.k]: v },
                      }));
                      record(action, "System settings");
                      void apiFetch("/api/admin/settings", {
                        method: "PATCH",
                        json: { [s.k]: v, auditAction: action, auditTarget: "System settings" },
                      }).catch(() => {
                        void revalidateKey("/api/admin/overview", true);
                      });
                    }}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {/* audit log */}
      <Card className="mt-6 p-7">
        <SectionTitle num="Audit log" title="Recent admin activity" />
        <ol className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          {log.slice(0, 8).map((l) => (
            <li key={l.id} className="flex items-start gap-4">
              <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", l.time === "Just now" ? "bg-success" : "bg-amber-400")} />
              <div className="min-w-0">
                <p className="text-sm font-bold">{l.action}</p>
                <p className="truncate text-xs text-muted">{l.actor} · {l.target}</p>
              </div>
              <span className="ml-auto shrink-0 text-[13px] sm:text-[15px] text-muted">{l.time}</span>
            </li>
          ))}
        </ol>
      </Card>
      </>
      )}

      {/* create */}
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Create account"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            <Button onClick={add} disabled={!draft.name.trim() || !draft.email.trim()}>
              <Plus size={19} /> Create account
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name"><Input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
          <Field label="Role">
            <Select
              value={draft.role}
              disabled={!canAssignRoles}
              onChange={(e) => setDraft({ ...draft, role: e.target.value as AdminUser["role"] })}
            >
              <option value="User">User</option>
              {canAssignRoles && <option value="Super Admin">Super Admin</option>}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* delete confirm */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this account?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={deleteUser}>
              <Trash2 size={19} /> Delete permanently
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          <b>{toDelete?.name}</b> ({toDelete?.email}) and all of their tasks, notes, habits and goals will be removed from every device. This can&apos;t be undone.
        </p>
      </Modal>
    </>
  );
}
