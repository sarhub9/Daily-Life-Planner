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
import { grad, pickIconColor } from "@/lib/color";
import { adminUsers, auditLogs, currentUser } from "@/lib/mock";
import type { AdminUser } from "@/lib/types";

const statusTone = { active: "green", suspended: "red", pending: "amber" } as const;
const roleTone = { "Super Admin": "violet", Admin: "blue", User: "gray" } as const;

const dailyActive = [
  { day: "Mon", dau: 3820, signups: 96 },
  { day: "Tue", dau: 4010, signups: 110 },
  { day: "Wed", dau: 3890, signups: 84 },
  { day: "Thu", dau: 4300, signups: 132 },
  { day: "Fri", dau: 4208, signups: 128 },
  { day: "Sat", dau: 3100, signups: 71 },
  { day: "Sun", dau: 3340, signups: 80 },
];

/** Traffic-light thresholds: >= good is green, >= ok is amber, below is red. */
const thresholds = {
  dau: { good: 4000, ok: 3500, unit: "active users" },
  signups: { good: 110, ok: 85, unit: "sign-ups" },
} as const;

function signal(metric: "dau" | "signups", value: number) {
  const t = thresholds[metric];
  if (value >= t.good) return { bar: "#3f9e6a", track: "bg-success/12", text: "text-success", label: "Good" };
  if (value >= t.ok) return { bar: "#f5a623", track: "bg-amber-100/80", text: "text-amber-700", label: "Average" };
  return { bar: "#c4161c", track: "bg-[#c4161c]/10", text: "text-[#c4161c]", label: "Low" };
}

const platforms = [
  { label: "Web", value: 46, icon: Globe },
  { label: "Android", value: 34, icon: Smartphone },
  { label: "iOS", value: 20, icon: Smartphone },
];

const permissionRows = [
  { key: "manageUsers", label: "Manage users" },
  { key: "viewAnalytics", label: "View platform analytics" },
  { key: "editSettings", label: "Edit system settings" },
  { key: "viewAudit", label: "View audit logs" },
  { key: "exportData", label: "Export user data" },
] as const;

type PermKey = (typeof permissionRows)[number]["key"];
type Matrix = Record<"Admin" | "User", Record<PermKey, boolean>>;

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>(adminUsers);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | AdminUser["status"]>("all");
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<AdminUser | null>(null);
  const [draft, setDraft] = useState({ name: "", email: "", role: "User" as AdminUser["role"] });
  const [sys, setSys] = useState({ registration: true, twoFactor: false, maintenance: false });
  const [perms, setPerms] = useState<Matrix>({
    Admin: { manageUsers: true, viewAnalytics: true, editSettings: false, viewAudit: true, exportData: false },
    User: { manageUsers: false, viewAnalytics: false, editSettings: false, viewAudit: false, exportData: false },
  });
  const [range, setRange] = useState<"dau" | "signups">("dau");
  const [log, setLog] = useState(auditLogs);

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

  const record = (action: string, target: string) =>
    setLog((l) => [{ id: crypto.randomUUID(), actor: "Tanzeel Naveed", action, target, time: "Just now" }, ...l].slice(0, 20));

  const patch = (u: AdminUser, p: Partial<AdminUser>, action: string) => {
    setUsers((us) => us.map((x) => (x.id === u.id ? { ...x, ...p } : x)));
    record(action, u.email);
  };

  const add = () => {
    if (!draft.name.trim() || !draft.email.trim()) return;
    setUsers((us) => [
      { id: crypto.randomUUID(), ...draft, status: "pending", joined: "Today", lastActive: "Never", devices: 0 },
      ...us,
    ]);
    record("Created account", draft.email);
    setAdding(false);
    setDraft({ name: "", email: "", role: "User" });
  };

  const maxVal = Math.max(...dailyActive.map((d) => d[range]));

  const stats = [
    { l: "Total users", v: "12,824", d: "+128 this week", i: Users },
    { l: "Active today", v: "4,208", d: "68% of users", i: Activity },
    { l: "Tasks created", v: "52.4k", d: "+9% vs last week", i: CheckCircle2 },
    { l: "Suspended", v: String(count("suspended")), d: `${count("pending")} pending approval`, i: Ban },
  ];

  if (currentUser.role !== "Super Admin") {
    return (
      <Card className="mx-auto mt-10 max-w-md p-8 text-center">
        <ShieldCheck size={32} className="mx-auto text-ink-2" />
        <h1 className="mt-3 text-xl font-extrabold">Super Admins only</h1>
        <p className="mt-1 text-sm text-muted">Ask a Super Admin to give you this role.</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Super admin"
        title="Admin console"
        description="Platform-wide overview, user management, roles and audit logs."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus size={20} /> Create account
          </Button>
        }
      />

      {/* stats */}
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
              const sig = signal(range, d[range]);
              return (
                <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                  <span className={cn("text-[13px] sm:text-[15px] font-extrabold", sig.text)}>
                    {d[range].toLocaleString()}
                  </span>
                  <div
                    className={cn("relative mx-auto w-3 flex-1 overflow-hidden rounded-full", sig.track)}
                    title={`${d.day}: ${d[range].toLocaleString()} ${thresholds[range].unit} · ${sig.label}`}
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
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-soft pt-3 text-xs font-semibold text-ink-2">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-full" style={{ background: grad("#3f9e6a") }} /> Good · {thresholds[range].good.toLocaleString()}+
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-full" style={{ background: grad("#f5a623") }} /> Average · {thresholds[range].ok.toLocaleString()} to {(thresholds[range].good - 1).toLocaleString()}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-full" style={{ background: grad("#c4161c") }} /> Low · below {thresholds[range].ok.toLocaleString()}
            </span>
          </div>
        </Card>

        <Card className="p-7">
          <SectionTitle num="Platforms" title="Where users sign in" />
          <ul className="space-y-5">
            {platforms.map((p) => (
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
              <Search size={19} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                aria-label="Search users"
                placeholder="Search name, email, role…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="rounded-full pl-9"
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
                    {u.role === "Super Admin" ? (
                      <Badge tone={roleTone[u.role]}><ShieldCheck size={15} /> Super Admin</Badge>
                    ) : (
                      <Select
                        aria-label={`Role for ${u.name}`}
                        value={u.role}
                        onChange={(e) => patch(u, { role: e.target.value as AdminUser["role"] }, `Changed role to ${e.target.value}`)}
                        className="w-auto rounded-full py-1 text-xs"
                      >
                        <option>User</option>
                        <option>Admin</option>
                        <option>Super Admin</option>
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
                        u.role !== "Super Admin" && (
                          <IconButton label="Suspend" className="size-8" onClick={() => patch(u, { status: "suspended" }, "Suspended account")}>
                            <Ban size={18} />
                          </IconButton>
                        )
                      )}
                      {u.role !== "Super Admin" && (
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
                  <th className="pb-3 text-center font-bold">Admin</th>
                  <th className="pb-3 text-center font-bold">User</th>
                </tr>
              </thead>
              <tbody>
                {permissionRows.map((r) => (
                  <tr key={r.key} className="border-t border-line-soft">
                    <td className="py-3 font-semibold">{r.label}</td>
                    <td className="py-3 text-center"><Badge tone="green">Always</Badge></td>
                    {(["Admin", "User"] as const).map((role) => (
                      <td key={role} className="py-3">
                        <div className="flex justify-center">
                          <Toggle
                            label={`${r.label} for ${role}`}
                            checked={perms[role][r.key]}
                            onChange={(v) => {
                              setPerms((p) => ({ ...p, [role]: { ...p[role], [r.key]: v } }));
                              record(`${v ? "Granted" : "Revoked"} “${r.label}”`, `Role: ${role}`);
                            }}
                          />
                        </div>
                      </td>
                    ))}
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
                      setSys((p) => ({ ...p, [s.k]: v }));
                      record(`${v ? "Enabled" : "Disabled"} ${s.l}`, "System settings");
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
            <Select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as AdminUser["role"] })}>
              <option>User</option>
              <option>Admin</option>
              <option>Super Admin</option>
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
            <Button
              variant="danger"
              onClick={() => {
                if (!toDelete) return;
                setUsers((us) => us.filter((x) => x.id !== toDelete.id));
                record("Deleted account", toDelete.email);
                setToDelete(null);
              }}
            >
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
