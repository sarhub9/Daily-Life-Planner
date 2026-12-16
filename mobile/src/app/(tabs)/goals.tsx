import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Blink, useHighlightId } from '@/components/blink';
import { GoalsSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, CheckCircle, IconBtn, Input, Progress, Ring, Screen, Segmented, Select, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { emitRefresh, useFetch } from '@/lib/data';
import type { Goal } from '@/lib/types';
import { C } from '@/theme';

const blank = { title: '', category: 'Career', term: 'short' as Goal['term'], target: '', deadline: '', milestonesText: '' };

export default function Goals() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ goals: Goal[] }>('/api/goals');
  const params = useLocalSearchParams<{ q?: string }>();
  const highlight = useHighlightId();
  const [term, setTerm] = useState<'all' | 'short' | 'long'>('all');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(blank);
  const [saving, setSaving] = useState(false);
  const goals = useMemo(() => data?.goals ?? [], [data]);

  const list = useMemo(() => {
    const words = String(params.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    return goals.filter((g) => (term === 'all' || g.term === term) && (!words.length || words.some((w) => g.title.toLowerCase().includes(w)) || highlight === g.id));
  }, [goals, term, params.q, highlight]);
  const avg = goals.length ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length) : 0;
  const achieved = goals.filter((g) => g.progress >= 100).length;
  const hit = goals.reduce((a, g) => a + g.milestones.filter((m) => m.done).length, 0);
  const totalMiles = goals.reduce((a, g) => a + g.milestones.length, 0);

  const toggle = async (g: Goal, mid: string) => {
    setData((d) => {
      if (!d) return d;
      return {
        goals: d.goals.map((x) => {
          if (x.id !== g.id) return x;
          const milestones = x.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m));
          return { ...x, milestones, progress: Math.round((milestones.filter((m) => m.done).length / (milestones.length || 1)) * 100) };
        }),
      };
    });
    const r = await api<{ goal: Goal }>(`/api/goals/${g.id}/milestones/${mid}/toggle`, { method: 'POST' }).catch(() => null);
    if (r?.goal) setData((d) => d && { goals: d.goals.map((x) => (x.id === g.id ? r.goal : x)) });
    else emitRefresh();
  };

  const remove = (g: Goal) =>
    confirmDelete('goal', g.title, async () => {
      setData((d) => d && { goals: d.goals.filter((x) => x.id !== g.id) });
      await api(`/api/goals/${g.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
    });

  const openNew = () => {
    setEditingId(null);
    setDraft(blank);
    setAdding(true);
  };
  const openEdit = (g: Goal) => {
    setEditingId(g.id);
    setDraft({
      title: g.title,
      category: g.category,
      term: g.term,
      target: g.target === 'Not set' ? '' : g.target,
      deadline: g.deadline === 'No deadline' ? '' : g.deadline,
      milestonesText: g.milestones.map((m) => m.title).join(', '),
    });
    setAdding(true);
  };

  const save = async () => {
    if (!draft.title.trim() || saving) return;
    setSaving(true);
    try {
      const parsed = draft.milestonesText.split(',').map((s) => s.trim()).filter(Boolean).map((title) => ({ title, done: false }));
      const base = { title: draft.title, category: draft.category, term: draft.term, target: draft.target || 'Not set', deadline: draft.deadline || null };
      if (editingId) {
        const existing = goals.find((g) => g.id === editingId);
        const milestones = parsed.length
          ? parsed.map((m) => ({ title: m.title, done: existing?.milestones.find((e) => e.title === m.title)?.done ?? false }))
          : [{ title: 'First milestone', done: false }];
        const r = await api<{ goal: Goal }>(`/api/goals/${editingId}`, { method: 'PATCH', json: { ...base, milestones } });
        if (r?.goal) setData((d) => d && { goals: d.goals.map((x) => (x.id === editingId ? r.goal : x)) });
      } else {
        const milestones = parsed.length ? parsed : [{ title: 'First milestone', done: false }];
        const r = await api<{ goal: Goal }>('/api/goals', { method: 'POST', json: { ...base, milestones } });
        if (r?.goal) setData((d) => d && { goals: [r.goal, ...d.goals] });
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

  return (
    <>
      <Screen
        title="Goals"
        subtitle="Milestones and visual progress"
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="New goal" size="sm" icon="plus" onPress={openNew} />}
      >
        <Segmented
          value={term}
          onChange={setTerm}
          options={[
            { value: 'all', label: 'All' },
            { value: 'short', label: 'Short term' },
            { value: 'long', label: 'Long term' },
          ]}
        />

        {loading ? (
          <GoalsSkeleton />
        ) : (
          <>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14, borderRadius: 18 }}>
              <Ring value={avg} size={68} stroke={8}>
                <Txt size={13} weight="800">
                  {avg}%
                </Txt>
              </Ring>
              <View>
                <Txt size={14} weight="800">
                  Average progress
                </Txt>
                <Txt size={12} color={C.muted}>
                  Across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
                </Txt>
              </View>
            </Card>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={{ flex: 1, padding: 14, borderRadius: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name="target" size={16} color={C.ink2} />
                  <Txt size={12.5} weight="800">
                    Active goals
                  </Txt>
                </View>
                <Txt size={28} weight="800" style={{ marginTop: 4 }}>
                  {goals.length - achieved}
                </Txt>
              </Card>
              <Card style={{ flex: 1, padding: 14, borderRadius: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name="flag" size={16} color={C.ink2} />
                  <Txt size={12.5} weight="800">
                    Milestones hit
                  </Txt>
                </View>
                <Txt size={28} weight="800" style={{ marginTop: 4 }}>
                  {hit}
                  <Txt size={13} weight="600" color={C.muted}>
                    {' '}/ {totalMiles}
                  </Txt>
                </Txt>
              </Card>
            </View>

            {list.length === 0 ? (
              <Card style={{ alignItems: 'center', padding: 28, gap: 6 }}>
                <Txt size={15} weight="800">
                  {goals.length === 0 ? 'No goals yet' : 'No matching goals'}
                </Txt>
                <Txt size={12.5} color={C.muted} style={{ textAlign: 'center' }}>
                  {goals.length === 0 ? 'Create your first short-term or long-term goal to start tracking milestones.' : 'Try switching the term filter or create a new goal.'}
                </Txt>
                <Button title="New goal" icon="plus" size="sm" onPress={openNew} style={{ marginTop: 8 }} />
              </Card>
            ) : (
              <View style={{ gap: 12 }}>
                {list.map((g) => (
                  <Blink key={g.id} on={highlight === g.id} radius={22}>
                    <Card style={{ gap: 12, padding: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                            <Badge label={g.category} bg="#f1eeea" fg={C.ink2} />
                            <Badge label={g.term === 'short' ? 'Short term' : 'Long term'} bg="#f1eeea" fg={C.ink2} />
                          </View>
                          <Txt size={16} weight="800" style={{ lineHeight: 21 }}>
                            {g.title}
                          </Txt>
                          <Txt size={12} color={C.muted}>
                            Target: <Txt size={12} weight="800" color={C.ink2}>{g.target}</Txt> · Due {g.deadline}
                          </Txt>
                        </View>
                        <Ring value={g.progress} size={58} stroke={7}>
                          <Txt size={12} weight="800">
                            {g.progress}%
                          </Txt>
                        </Ring>
                      </View>
                      <Progress value={g.progress} />
                      <View style={{ gap: 10 }}>
                        {g.milestones.map((m) => (
                          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <CheckCircle size={24} done={m.done} onPress={() => toggle(g, m.id)} />
                            <Txt size={13.5} weight={m.done ? '500' : '600'} color={m.done ? C.muted : C.ink} style={[{ flex: 1 }, m.done ? { textDecorationLine: 'line-through' } : null]}>
                              {m.title}
                            </Txt>
                          </View>
                        ))}
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                        <IconBtn icon="edit-2" label={`Edit ${g.title}`} onPress={() => openEdit(g)} />
                        <IconBtn icon="trash-2" danger label={`Delete ${g.title}`} onPress={() => remove(g)} />
                      </View>
                    </Card>
                  </Blink>
                ))}
              </View>
            )}
          </>
        )}
      </Screen>

      <Sheet open={adding} onClose={() => setAdding(false)} title={editingId ? 'Edit goal' : 'New goal'}>
        <Input label="Goal" value={draft.title} onChangeText={(v) => setDraft({ ...draft, title: v })} placeholder="What do you want to achieve?" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Select label="Category" value={draft.category} onChange={(v) => setDraft({ ...draft, category: v })} options={['Career', 'Health', 'Learning', 'Finance'].map((c) => ({ value: c, label: c }))} />
          <Select
            label="Term"
            value={draft.term}
            onChange={(v) => setDraft({ ...draft, term: v })}
            options={[
              { value: 'short' as Goal['term'], label: 'Short term' },
              { value: 'long' as Goal['term'], label: 'Long term' },
            ]}
          />
        </View>
        <Input label="Deadline" value={draft.deadline} onChangeText={(v) => setDraft({ ...draft, deadline: v })} placeholder="Mar 30" />
        <Input label="Target" value={draft.target} onChangeText={(v) => setDraft({ ...draft, target: v })} placeholder="e.g. 24 books" />
        <Input label="Milestones (comma separated)" value={draft.milestonesText} onChangeText={(v) => setDraft({ ...draft, milestonesText: v })} placeholder="Outline, Draft, Ship" />
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
          <Button title="Cancel" variant="ghost" onPress={() => setAdding(false)} disabled={saving} />
          <Button title={editingId ? 'Save changes' : 'Create goal'} onPress={save} loading={saving} disabled={!draft.title.trim()} />
        </View>
      </Sheet>
    </>
  );
}
