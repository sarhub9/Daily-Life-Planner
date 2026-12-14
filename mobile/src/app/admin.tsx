import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { Badge, Button, Card, Chips, Empty, Input, Loading, Progress, Screen, SectionHead, Segmented, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { emitRefresh, useFetch } from '@/lib/data';
import type { AdminUser, AuditLog } from '@/lib/types';
import { C } from '@/theme';

type Overview = {
  canAssignRoles: boolean;
  stats: { totalUsers: number; activeToday: number; tasksCreated: number; suspended: number; pending: number; signupsThisWeek: number };
  dailyActive: { day: string; dau: number; signups: number }[];
  platforms: { label: string; value: number }[];
  users: AdminUser[];
  settings: { registration: boolean; twoFactor: boolean; maintenance: boolean };
  permissions?: { USER: Record<string, boolean> };
  auditLogs: AuditLog[];
};

const statusColor = {
  active: { bg: '#d9f3df', fg: '#1b8a46' },
  suspended: { bg: '#ffe3e1', fg: '#e5392f' },
  pending: { bg: '#ffecc2', fg: '#b86e00' },
} as const;

const permissionRows = [
  { key: 'manageUsers', label: 'Manage users' },
  { key: 'viewAnalytics', label: 'View platform analytics' },
  { key: 'editSettings', label: 'Edit system settings' },
  { key: 'viewAudit', label: 'View audit logs' },
  { key: 'exportData', label: 'Export user data' },
];

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Txt size={13.5} weight="600" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.amber400, false: '#e2dcd3' }} thumbColor="#fff" />
    </View>
  );
}

export default function Admin() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Super Admin';
  const { data, loading, refreshing, refresh, setData } = useFetch<Overview>(isAdmin ? '/api/admin/overview' : null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | AdminUser['status']>('all');
  const [range, setRange] = useState<'dau' | 'signups'>('dau');
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', email: '', role: 'User' as AdminUser['role'] });
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<AdminUser | null>(null);

  const users = useMemo(
    () =>
      (data?.users ?? []).filter(
        (u) => (status === 'all' || u.status === status) && (u.name + u.email + u.role).toLowerCase().includes(q.toLowerCase()),
      ),
    [data, q, status],
  );

  if (!isAdmin) {
    return (
      <Screen title="Super Admin" back={() => router.back()}>
        <Card style={{ alignItems: 'center', gap: 8, padding: 24 }}>
          <Feather name="shield" size={30} color={C.ink2} />
          <Txt size={17} weight="800">
            Super Admins only
          </Txt>
          <Txt size={13} color={C.muted} style={{ textAlign: 'center' }}>
            Ask the primary Super Admin to give you this role.
          </Txt>
        </Card>
      </Screen>
    );
  }

  const patchUser = async (u: AdminUser, body: Partial<Pick<AdminUser, 'role' | 'status'>>) => {
    try {
      const r = await api<{ user: AdminUser }>(`/api/admin/users/${u.id}`, { method: 'PATCH', json: body });
      setData((d) => d && { ...d, users: d.users.map((x) => (x.id === u.id ? { ...x, ...r.user } : x)) });
      setSel((s) => (s && s.id === u.id ? { ...s, ...r.user } : s));
      emitRefresh();
    } catch (e) {
      Alert.alert('Action failed', (e as Error).message);
    }
  };

  const removeUser = (u: AdminUser) =>
    Alert.alert('Delete account', `Permanently delete ${u.email}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/api/admin/users/${u.id}`, { method: 'DELETE' });
            setSel(null);
            setData((d) => d && { ...d, users: d.users.filter((x) => x.id !== u.id) });
          } catch (e) {
            Alert.alert('Action failed', (e as Error).message);
          }
        },
      },
    ]);

  const addUser = async () => {
    if (!draft.name.trim() || !draft.email.trim()) return Alert.alert('Name and email required');
    setBusy(true);
    try {
      const r = await api<{ user: AdminUser }>('/api/admin/users', { method: 'POST', json: draft });
      setData((d) => d && { ...d, users: [r.user, ...d.users] });
      setAdding(false);
      setDraft({ name: '', email: '', role: 'User' });
    } catch (e) {
      Alert.alert('Failed to create account', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const setting = (key: 'registration' | 'twoFactor' | 'maintenance', v: boolean) => {
    setData((d) => d && { ...d, settings: { ...d.settings, [key]: v } });
    api('/api/admin/settings', { method: 'PATCH', json: { [key]: v } }).catch(() => emitRefresh());
  };

  const perm = (key: string, v: boolean) => {
    const next = { USER: { ...(data?.permissions?.USER ?? {}), [key]: v } };
    setData((d) => d && { ...d, permissions: next });
    api('/api/admin/settings', { method: 'PATCH', json: { permissions: next } }).catch(() => emitRefresh());
  };

  const st = data?.stats;
  const max = Math.max(1, ...(data?.dailyActive ?? []).map((d) => d[range]));

  const stats = st
    ? [
        { l: 'Total users', v: st.totalUsers, d: `+${st.signupsThisWeek} this week`, i: 'users' as const },
        { l: 'Active today', v: st.activeToday, d: `${st.totalUsers ? Math.round((st.activeToday / st.totalUsers) * 100) : 0}% of users`, i: 'activity' as const },
        { l: 'Tasks created', v: st.tasksCreated, d: 'Across platform', i: 'check-circle' as const },
        { l: 'Suspended', v: st.suspended, d: `${st.pending} pending approval`, i: 'slash' as const },
      ]
    : [];

  return (
    <>
      <Screen
        title="Admin console"
        subtitle="Super admin"
        back={() => router.back()}
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="Add user" size="sm" icon="user-plus" onPress={() => setAdding(true)} />}
      >
        {loading || !data ? (
          <Loading />
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {stats.map((s) => (
                <Card key={s.l} style={{ width: '48%', flexGrow: 1, padding: 12, borderRadius: 18, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Txt size={11.5} color={C.muted}>
                      {s.l}
                    </Txt>
                    <Feather name={s.i} size={15} color={C.amber500} />
                  </View>
                  <Txt size={22} weight="800">
                    {s.v.toLocaleString()}
                  </Txt>
                  <Txt size={11} color={C.muted}>
                    {s.d}
                  </Txt>
                </Card>
              ))}
            </View>

            <Card>
              <SectionHead icon="bar-chart-2" title="Last 7 days" />
              <View style={{ marginBottom: 12 }}>
                <Segmented
                  value={range}
                  onChange={setRange}
                  options={[
                    { value: 'dau', label: 'Active users' },
                    { value: 'signups', label: 'Sign-ups' },
                  ]}
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 110 }}>
                {data.dailyActive.map((d) => (
                  <View key={d.day} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                    <Txt size={9.5} weight="700" color={C.ink2}>
                      {d[range]}
                    </Txt>
                    <View style={{ width: '100%', height: `${Math.max(4, (d[range] / max) * 70)}%`, borderRadius: 6, backgroundColor: C.amber400 }} />
                    <Txt size={10} color={C.muted}>
                      {d.day}
                    </Txt>
                  </View>
                ))}
              </View>
            </Card>

            <Card>
              <SectionHead icon="smartphone" title="Platforms" />
              <View style={{ gap: 10 }}>
                {data.platforms.map((p) => (
                  <View key={p.label} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Txt size={12.5} weight="600">
                        {p.label}
                      </Txt>
                      <Txt size={12.5} weight="700" color={C.ink2}>
                        {Number.isFinite(p.value) ? p.value : 0}%
                      </Txt>
                    </View>
                    <Progress value={Number.isFinite(p.value) ? p.value : 0} />
                  </View>
                ))}
              </View>
            </Card>

            <Card>
              <SectionHead icon="users" title="User management" />
              <Input value={q} onChangeText={setQ} placeholder="Search users…" />
              <View style={{ marginVertical: 10 }}>
                <Segmented
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'suspended', label: 'Suspended' },
                  ]}
                />
              </View>
              {users.length === 0 && <Empty text="No users found." />}
              {users.map((u, i) => (
                <Pressable
                  key={u.id}
                  onPress={() => setSel(u)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}
                >
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#ffe3b3', alignItems: 'center', justifyContent: 'center' }}>
                    <Txt size={15} weight="800" color={C.amber700}>
                      {u.name[0]?.toUpperCase()}
                    </Txt>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt size={13.5} weight="700" numberOfLines={1}>
                      {u.name}
                    </Txt>
                    <Txt size={11.5} color={C.muted} numberOfLines={1}>
                      {u.email} · {u.role}
                    </Txt>
                  </View>
                  <Badge label={u.status} bg={statusColor[u.status].bg} fg={statusColor[u.status].fg} />
                </Pressable>
              ))}
            </Card>

            <Card>
              <SectionHead icon="settings" title="System settings" />
              <Row label="Open registration" value={data.settings.registration} onChange={(v) => setting('registration', v)} />
              <Row label="Require 2FA for admins" value={data.settings.twoFactor} onChange={(v) => setting('twoFactor', v)} />
              <Row label="Maintenance mode" value={data.settings.maintenance} onChange={(v) => setting('maintenance', v)} />
            </Card>

            <Card>
              <SectionHead icon="lock" title="User permissions" />
              {permissionRows.map((p) => (
                <Row key={p.key} label={p.label} value={!!data.permissions?.USER?.[p.key]} onChange={(v) => perm(p.key, v)} />
              ))}
            </Card>

            <Card>
              <SectionHead icon="list" title="Audit log" />
              {data.auditLogs.length === 0 && <Empty text="No activity yet." />}
              {data.auditLogs.slice(0, 15).map((l, i) => (
                <View key={l.id} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
                  <Txt size={12.5} weight="700">
                    {l.action}
                  </Txt>
                  <Txt size={11.5} color={C.muted}>
                    {l.actor} · {l.target} · {l.time}
                  </Txt>
                </View>
              ))}
            </Card>
          </>
        )}
      </Screen>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add user">
        <Input label="Name" value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} />
        <Input label="Email" value={draft.email} onChangeText={(v) => setDraft({ ...draft, email: v })} autoCapitalize="none" keyboardType="email-address" />
        <Chips
          label="Role"
          value={draft.role}
          onChange={(v) => setDraft({ ...draft, role: v })}
          options={[
            { value: 'User', label: 'User' },
            { value: 'Super Admin', label: 'Super Admin' },
          ]}
        />
        <Button title="Create account" size="lg" onPress={addUser} loading={busy} />
      </Sheet>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel?.name ?? ''}>
        {sel && (
          <>
            <Txt size={13} color={C.muted}>
              {sel.email} · {sel.role} · joined {sel.joined} · active {sel.lastActive}
            </Txt>
            <Badge label={sel.status} bg={statusColor[sel.status].bg} fg={statusColor[sel.status].fg} />
            {sel.status !== 'active' && <Button title={sel.status === 'pending' ? 'Approve' : 'Reactivate'} icon="user-check" onPress={() => patchUser(sel, { status: 'active' })} />}
            {sel.status !== 'suspended' && !sel.isPrimarySuperAdmin && <Button title="Suspend" variant="outline" icon="slash" onPress={() => patchUser(sel, { status: 'suspended' })} />}
            {data?.canAssignRoles && !sel.isPrimarySuperAdmin && (
              <Button
                title={sel.role === 'Super Admin' ? 'Make regular user' : 'Make Super Admin'}
                variant="outline"
                icon="shield"
                onPress={() => patchUser(sel, { role: sel.role === 'Super Admin' ? 'User' : 'Super Admin' })}
              />
            )}
            {!sel.isPrimarySuperAdmin && sel.id !== user?.id && <Button title="Delete account" variant="danger" icon="trash-2" onPress={() => removeUser(sel)} />}
          </>
        )}
      </Sheet>
    </>
  );
}
