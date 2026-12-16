import { Feather } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { DateField, TimeField, toIso } from '@/components/date-field';
import { ListSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, IconBtn, Input, Screen, Segmented, Select, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { emitRefresh, useFetch } from '@/lib/data';
import type { AppNotification } from '@/lib/types';
import { C } from '@/theme';

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

type Filter = 'all' | 'upcoming' | 'past' | 'snoozed';
type Draft = { id: string | null; title: string; date: string; time: number; mode: 'date' | 'daily'; days: string };

const blankDraft = (): Draft => {
  const d = new Date(Date.now() + 60 * 60_000);
  return { id: null, title: '', date: toIso(d), time: d.getHours() + (d.getMinutes() >= 30 ? 0.5 : 0), mode: 'date', days: '7' };
};

const at = (date: string, time: number, plusDays = 0) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d + plusDays, Math.floor(time), time % 1 ? 30 : 0, 0);
};

export default function Reminders() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ notifications: AppNotification[] }>('/api/notifications');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const when = (n: AppNotification) => new Date(n.snoozedUntil || n.scheduledFor || 0).getTime();

  const { upcoming, past, total } = useMemo(() => {
    const now = Date.now();
    const needle = q.trim().toLowerCase();
    const all = (data?.notifications ?? []).filter((n) => n.kind === 'reminder');
    const shown = all.filter(
      (n) => (!needle || `${n.title} ${n.body}`.toLowerCase().includes(needle)) && (filter !== 'snoozed' || (n.snoozedUntil && new Date(n.snoozedUntil).getTime() > now)),
    );
    return {
      total: all.length,
      upcoming: filter === 'past' ? [] : shown.filter((n) => when(n) > now).sort((a, b) => when(a) - when(b)),
      past: filter === 'upcoming' || filter === 'snoozed' ? [] : shown.filter((n) => when(n) <= now).sort((a, b) => when(b) - when(a)),
    };
  }, [data, q, filter]);

  const remove = (n: AppNotification) =>
    confirmDelete('reminder', n.title, () => {
      setData((d) => d && { ...d, notifications: d.notifications.filter((x) => x.id !== n.id) });
      api(`/api/notifications/${n.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
    });

  const openEdit = (n: AppNotification) => {
    const d = new Date(n.scheduledFor || n.snoozedUntil || Date.now());
    setDraft({ id: n.id, title: n.title, date: toIso(d), time: d.getHours() + (d.getMinutes() >= 30 ? 0.5 : 0), mode: 'date', days: '1' });
  };

  const save = async () => {
    if (!draft || !draft.title.trim() || !draft.date || saving) return;
    setSaving(true);
    try {
      if (draft.id) {
        const res = await api<{ notification: AppNotification }>(`/api/notifications/${draft.id}`, {
          method: 'PATCH',
          json: { title: draft.title.trim(), scheduledFor: at(draft.date, draft.time).toISOString() },
        });
        if (res?.notification) setData((d) => d && { ...d, notifications: d.notifications.map((x) => (x.id === draft.id ? res.notification : x)) });
      } else {
        const count = draft.mode === 'daily' ? Math.min(60, Math.max(1, Number(draft.days) || 1)) : 1;
        const created: AppNotification[] = [];
        for (let i = 0; i < count; i++) {
          const res = await api<{ notification: AppNotification }>('/api/notifications', {
            method: 'POST',
            json: {
              title: draft.title.trim(),
              body: count > 1 ? `Daily reminder · day ${i + 1} of ${count}` : 'Reminder',
              kind: 'reminder',
              scheduledFor: at(draft.date, draft.time, i).toISOString(),
            },
          });
          if (res?.notification) created.push(res.notification);
        }
        if (created.length) setData((d) => d && { ...d, notifications: [...created, ...d.notifications] });
      }
      setDraft(null);
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
      emitRefresh();
    } finally {
      setSaving(false);
    }
  };

  const row = (n: AppNotification, isUpcoming: boolean) => {
    const when2 = n.snoozedUntil || n.scheduledFor;
    return (
      <Card key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="bell" size={17} color={C.amber600} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={13.5} weight="700">
            {n.title}
          </Txt>
          <Txt size={12} color={C.muted}>
            {when2 ? fmtWhen(when2) : n.time}
            {n.body && n.body !== 'Reminder' ? ` · ${n.body}` : ''}
          </Txt>
          {n.snoozedUntil && isUpcoming ? (
            <View style={{ alignSelf: 'flex-start', marginTop: 3 }}>
              <Badge label="Snoozed" bg="#ffecc2" fg="#b86e00" />
            </View>
          ) : null}
        </View>
        <IconBtn icon="edit-2" label="Edit reminder" onPress={() => openEdit(n)} />
        <IconBtn icon="trash-2" danger label="Delete reminder" onPress={() => remove(n)} />
      </Card>
    );
  };

  return (
    <>
      <Screen
        title="Reminders"
        subtitle="Add, edit and filter your reminders"
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="Add" size="sm" icon="plus" onPress={() => setDraft(blankDraft())} />}
      >
        <Input value={q} onChangeText={setQ} placeholder="Search reminders…" style={{ borderRadius: 99 }} />
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'past', label: 'Past' },
            { value: 'snoozed', label: 'Snoozed' },
          ]}
        />

        {loading ? (
          <ListSkeleton count={4} trail={false} />
        ) : (
          <>
            {filter !== 'past' && (
              <View style={{ gap: 10 }}>
                <Txt size={15} weight="800">
                  Upcoming · {upcoming.length}
                </Txt>
                {upcoming.length === 0 ? (
                  <Card style={{ alignItems: 'center', padding: 22 }}>
                    <Txt size={13} color={C.muted}>
                      {total === 0 ? 'No reminders yet. Tap “Add”.' : 'No upcoming reminders.'}
                    </Txt>
                  </Card>
                ) : (
                  upcoming.map((n) => row(n, true))
                )}
              </View>
            )}
            {filter !== 'upcoming' && filter !== 'snoozed' && (
              <View style={{ gap: 10 }}>
                <Txt size={15} weight="800">
                  Past · {past.length}
                </Txt>
                {past.length === 0 ? (
                  <Card style={{ alignItems: 'center', padding: 22 }}>
                    <Txt size={13} color={C.muted}>
                      Nothing here yet.
                    </Txt>
                  </Card>
                ) : (
                  past.map((n) => row(n, false))
                )}
              </View>
            )}
          </>
        )}
      </Screen>

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit reminder' : 'Add reminder'}>
        {draft && (
          <>
            <Input label="Remind me about" value={draft.title} onChangeText={(v) => setDraft({ ...draft, title: v })} placeholder="e.g. Call the dentist" />
            {!draft.id && (
              <View style={{ flexDirection: 'row' }}>
                <Select
                  label="Repeat"
                  value={draft.mode}
                  onChange={(v) => setDraft({ ...draft, mode: v })}
                  options={[
                    { value: 'date' as Draft['mode'], label: 'Once, on a specific date' },
                    { value: 'daily' as Draft['mode'], label: 'Every day for some days' },
                  ]}
                />
              </View>
            )}
            <View style={{ flexDirection: 'row' }}>
              <DateField label={draft.mode === 'daily' && !draft.id ? 'Starting from' : 'Date'} value={draft.date} onChange={(v) => setDraft({ ...draft, date: v || draft.date })} />
            </View>
            <View style={{ flexDirection: 'row' }}>
              <TimeField label="Time" value={draft.time} onChange={(v) => setDraft({ ...draft, time: v })} />
            </View>
            {!draft.id && draft.mode === 'daily' && (
              <Input label="For how many days? (max 60)" value={draft.days} onChangeText={(v) => setDraft({ ...draft, days: v.replace(/\D/g, '') })} keyboardType="number-pad" />
            )}
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
              <Button title="Cancel" variant="ghost" onPress={() => setDraft(null)} disabled={saving} />
              <Button title={draft.id ? 'Save changes' : 'Add reminder'} onPress={save} loading={saving} disabled={!draft.title.trim() || !draft.date} />
            </View>
          </>
        )}
      </Sheet>
    </>
  );
}
