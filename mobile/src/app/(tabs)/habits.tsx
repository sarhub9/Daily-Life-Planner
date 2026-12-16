import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Blink, useHighlightId } from '@/components/blink';
import { HabitsSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, CheckCircle, IconBtn, Input, Ring, Screen, Segmented, Select, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { emitRefresh, useFetch } from '@/lib/data';
import { addDays } from '@/lib/date';
import type { Habit, HabitIconKey } from '@/lib/types';
import { C } from '@/theme';

type IconName = keyof typeof Feather.glyphMap;

const icons: Record<HabitIconKey, { icon: IconName; label: string }> = {
  fitness: { icon: 'activity', label: 'Fitness' },
  read: { icon: 'book-open', label: 'Reading' },
  mind: { icon: 'sun', label: 'Mindfulness' },
  water: { icon: 'droplet', label: 'Water' },
  plan: { icon: 'clipboard', label: 'Planning' },
  sleep: { icon: 'moon', label: 'Sleep' },
  other: { icon: 'star', label: 'Other' },
};

const routines = {
  morning: { label: 'Morning routine', icon: 'sun' as IconName },
  evening: { label: 'Evening routine', icon: 'moon' as IconName },
  anytime: { label: 'Anytime', icon: 'zap' as IconName },
} as const;

const blank = { name: '', icon: 'other' as HabitIconKey, frequency: 'Daily', routine: 'anytime' as Habit['routine'] };
const DAY = 86_400_000;

export default function Habits() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ habits: Habit[] }>('/api/habits');
  const params = useLocalSearchParams<{ q?: string }>();
  const highlight = useHighlightId();
  const [range, setRange] = useState<'week' | 'month'>('month');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(blank);
  const [saving, setSaving] = useState(false);

  const all = data?.habits;
  const habits = useMemo(() => {
    const list = all ?? [];
    const words = String(params.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return list;
    const hit = list.filter((h) => words.some((w) => h.name.toLowerCase().includes(w)));
    return hit.length ? hit : list;
  }, [all, params.q]);

  const days = range === 'week' ? 7 : 28;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const activeDayCount = (h: Habit) => {
    if (!h.createdAt) return days;
    const c = new Date(h.createdAt);
    const createdStart = new Date(c.getFullYear(), c.getMonth(), c.getDate()).getTime();
    return Math.min(days, Math.max(1, Math.floor((todayStart - createdStart) / DAY) + 1));
  };
  const rate = (h: Habit) => {
    const slice = h.history.slice(-activeDayCount(h));
    const hits = slice.reduce((a, b, i) => a + (i === slice.length - 1 ? (h.doneToday ? 1 : 0) : b), 0);
    return Math.round((hits / (slice.length || 1)) * 100);
  };
  const overall = habits.length ? Math.round(habits.reduce((a, h) => a + rate(h), 0) / habits.length) : 0;
  const doneToday = habits.filter((h) => h.doneToday).length;
  const best = habits.length ? Math.max(...habits.map((h) => h.best)) : 0;
  const missed = habits.filter((h) => activeDayCount(h) >= 4 && h.history.slice(-4, -1).every((v) => v === 0) && !h.doneToday);

  const toggle = async (h: Habit) => {
    setData((d) => d && { habits: d.habits.map((x) => (x.id === h.id ? { ...x, doneToday: !x.doneToday } : x)) });
    const r = await api<{ habit: Habit }>(`/api/habits/${h.id}/toggle`, { method: 'POST' }).catch(() => null);
    if (r?.habit) setData((d) => d && { habits: d.habits.map((x) => (x.id === h.id ? r.habit : x)) });
    else emitRefresh();
  };

  const remove = (h: Habit) =>
    confirmDelete('habit', h.name, async () => {
      setData((d) => d && { habits: d.habits.filter((x) => x.id !== h.id) });
      await api(`/api/habits/${h.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
    });

  const openNew = () => {
    setEditingId(null);
    setDraft(blank);
    setAdding(true);
  };
  const openEdit = (h: Habit) => {
    setEditingId(h.id);
    setDraft({ name: h.name, icon: h.icon, frequency: h.frequency, routine: h.routine });
    setAdding(true);
  };

  const save = async () => {
    if (!draft.name.trim() || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        const r = await api<{ habit: Habit }>(`/api/habits/${editingId}`, { method: 'PATCH', json: draft });
        if (r?.habit) setData((d) => d && { habits: d.habits.map((x) => (x.id === editingId ? r.habit : x)) });
      } else {
        const r = await api<{ habit: Habit }>('/api/habits', { method: 'POST', json: { ...draft, target: '1x' } });
        if (r?.habit) setData((d) => d && { habits: [...d.habits, r.habit] });
      }
      setAdding(false);
      setEditingId(null);
      setDraft(blank);
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const WD = 'SMTWTFS';

  return (
    <>
      <Screen
        title="Habits"
        subtitle="Build streaks and keep your routines"
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="New habit" size="sm" icon="plus" onPress={openNew} />}
      >
        <Segmented
          value={range}
          onChange={setRange}
          options={[
            { value: 'week', label: 'Weekly' },
            { value: 'month', label: 'Monthly' },
          ]}
        />

        {loading ? (
          <HabitsSkeleton />
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={{ flex: 1, alignItems: 'center', gap: 8, padding: 12, borderRadius: 18 }}>
                <Ring value={habits.length ? Math.round((doneToday / habits.length) * 100) : 0} size={68} stroke={8}>
                  <Txt size={13} weight="800">
                    {doneToday}/{habits.length}
                  </Txt>
                </Ring>
                <View style={{ alignItems: 'center' }}>
                  <Txt size={12.5} weight="800">
                    Done today
                  </Txt>
                  <Txt size={11} color={C.muted}>
                    Keep the chain going
                  </Txt>
                </View>
              </Card>
              <Card style={{ flex: 1, alignItems: 'center', gap: 8, padding: 12, borderRadius: 18 }}>
                <Ring value={overall} size={68} stroke={8}>
                  <Txt size={13} weight="800">
                    {overall}%
                  </Txt>
                </Ring>
                <View style={{ alignItems: 'center' }}>
                  <Txt size={12.5} weight="800">
                    Consistency
                  </Txt>
                  <Txt size={11} color={C.muted}>
                    Last {days} days
                  </Txt>
                </View>
              </Card>
            </View>
            <Card style={{ padding: 14, borderRadius: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Feather name="award" size={17} color={C.ink2} />
                <Txt size={13} weight="800">
                  Longest streak
                </Txt>
              </View>
              <Txt size={28} weight="800" style={{ marginTop: 6 }}>
                {best}{' '}
                <Txt size={13} weight="600" color={C.muted}>
                  {best === 1 ? 'day' : 'days'}
                </Txt>
              </Txt>
            </Card>

            {missed.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,.25)', backgroundColor: 'rgba(239,68,68,.07)' }}>
                <Feather name="x-circle" size={18} color={C.danger} style={{ marginTop: 1 }} />
                <Txt size={13} style={{ flex: 1 }}>
                  <Txt size={13} weight="800" color={C.danger}>
                    Missed 3 days in a row:{' '}
                  </Txt>
                  <Txt size={13} color={C.ink2}>
                    {missed.map((m) => m.name).join(', ')}
                  </Txt>
                </Txt>
              </View>
            )}

            {habits.length === 0 && (
              <Card style={{ alignItems: 'center', padding: 28 }}>
                <Txt size={13.5} color={C.muted}>
                  No habits yet. Tap “New habit” to add one.
                </Txt>
              </Card>
            )}

            {(Object.keys(routines) as (keyof typeof routines)[]).map((k) => {
              const list = habits.filter((h) => h.routine === k);
              if (!list.length) return null;
              const R = routines[k];
              return (
                <View key={k} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Feather name={R.icon} size={18} color={C.ink2} />
                    <Txt size={14} weight="800">
                      {R.label}
                    </Txt>
                  </View>
                  {list.map((h) => (
                    <Blink key={h.id} on={highlight === h.id}>
                      <Card style={{ padding: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Pressable onPress={() => openEdit(h)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
                            <Feather name={icons[h.icon]?.icon ?? 'star'} size={20} color={C.ink2} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Txt size={14} weight="800" numberOfLines={1}>
                              {h.name}
                            </Txt>
                            <Txt size={11.5} color={C.muted} numberOfLines={1}>
                              {h.frequency} · {h.target}
                            </Txt>
                          </View>
                        </Pressable>
                        <Badge label={String(h.streak)} icon="zap" bg="#ffecc2" fg="#b86e00" />
                        <CheckCircle done={h.doneToday} onPress={() => toggle(h)} size={30} />
                      </Card>
                    </Blink>
                  ))}
                </View>
              );
            })}

            {habits.length > 0 && (
              <Card style={{ padding: 14, gap: 12 }}>
                <View>
                  <Txt size={11} weight="800" color={C.muted} style={{ letterSpacing: 1.2 }}>
                    COMPLETION CALENDAR
                  </Txt>
                  <Txt size={16} weight="800">
                    {range === 'week' ? 'Last 7 days' : 'Last 28 days'}
                  </Txt>
                  <Txt size={12} color={C.muted}>
                    {overall}% consistency across {habits.length} habits
                  </Txt>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <Legend color={C.amber500} label="Done" />
                  <Legend color="#e3dccd" label="Missed" />
                  <Legend border label="Today (pending)" />
                </View>
                {habits.map((h, hi) => {
                  const slice = h.history.slice(-days);
                  const active = activeDayCount(h);
                  return (
                    <View key={h.id} style={{ borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 10, gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                          <Feather name={icons[h.icon]?.icon ?? 'star'} size={16} color={C.ink2} />
                          <Txt size={13} weight="800" numberOfLines={1} style={{ flex: 1 }}>
                            {h.name}
                          </Txt>
                        </View>
                        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 }}>
                          <Txt size={12} weight="800" color={C.amber700}>
                            {rate(h)}%
                          </Txt>
                        </View>
                      </View>
                      {hi === 0 && (
                        <View style={{ flexDirection: 'row', gap: 2 }}>
                          {slice.map((_, i) => (
                            <Txt key={i} size={range === 'week' ? 11 : 7.5} weight="700" color={C.muted} style={{ flex: 1, textAlign: 'center' }}>
                              {WD[addDays(today, -(slice.length - 1 - i)).getDay()]}
                            </Txt>
                          ))}
                        </View>
                      )}
                      <View style={{ flexDirection: 'row', gap: 2 }}>
                        {slice.map((v, i) => {
                          const isLast = i === slice.length - 1;
                          const before = i < slice.length - active;
                          const val = isLast ? (h.doneToday ? 1 : 0) : v;
                          return (
                            <View
                              key={i}
                              style={[
                                { flex: 1, aspectRatio: 1, borderRadius: 4 },
                                before
                                  ? { borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, opacity: 0.4 }
                                  : val
                                    ? { backgroundColor: C.amber500 }
                                    : isLast
                                      ? { borderWidth: 2, borderColor: C.amber600, backgroundColor: '#fff' }
                                      : { backgroundColor: '#e3dccd' },
                              ]}
                            />
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}
          </>
        )}
      </Screen>

      <Sheet open={adding} onClose={() => setAdding(false)} title={editingId ? 'Edit habit' : 'New habit'}>
        <Input label="Name" value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} placeholder="e.g. Stretch for 10 minutes" />
        <View style={{ gap: 5 }}>
          <Txt size={12.5} weight="700" color={C.ink2}>
            Icon
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(icons) as HabitIconKey[]).map((k) => {
              const on = draft.icon === k;
              return (
                <Pressable
                  key={k}
                  accessibilityLabel={icons[k].label}
                  onPress={() => setDraft({ ...draft, icon: k })}
                  style={{ width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? C.amber400 : C.line, backgroundColor: on ? '#ffe3b3' : '#fff' }}
                >
                  <Feather name={icons[k].icon} size={18} color={C.ink2} />
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Select
            label="Frequency"
            value={draft.frequency}
            onChange={(v) => setDraft({ ...draft, frequency: v })}
            options={['Daily', 'Weekdays', 'Weekly', 'Custom'].map((f) => ({ value: f, label: f }))}
          />
          <Select
            label="Routine"
            value={draft.routine}
            onChange={(v) => setDraft({ ...draft, routine: v })}
            options={[
              { value: 'morning' as Habit['routine'], label: 'Morning' },
              { value: 'evening' as Habit['routine'], label: 'Evening' },
              { value: 'anytime' as Habit['routine'], label: 'Anytime' },
            ]}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          {editingId && (
            <IconBtn
              icon="trash-2"
              danger
              size={40}
              label="Delete habit"
              onPress={() => {
                const h = (all ?? []).find((x) => x.id === editingId);
                setAdding(false);
                if (h) setTimeout(() => remove(h), 250);
              }}
            />
          )}
          <View style={{ flex: 1, flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
            <Button title="Cancel" variant="ghost" onPress={() => setAdding(false)} disabled={saving} />
            <Button title={editingId ? 'Save changes' : 'Create habit'} onPress={save} loading={saving} disabled={!draft.name.trim()} />
          </View>
        </View>
      </Sheet>
    </>
  );
}

function Legend({ color, label, border }: { color?: string; label: string; border?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[{ width: 13, height: 13, borderRadius: 4 }, border ? { borderWidth: 2, borderColor: C.amber600, backgroundColor: '#fff' } : { backgroundColor: color }]} />
      <Txt size={11.5} weight="700" color={C.ink2}>
        {label}
      </Txt>
    </View>
  );
}
