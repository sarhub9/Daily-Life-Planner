import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Chips, CheckCircle, Empty, FAB, Input, Loading, Progress, Ring, Screen, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import type { Goal } from '@/lib/types';
import { C } from '@/theme';

export default function Goals() {
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<{ goals: Goal[] }>('/api/goals');
  const [add, setAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [term, setTerm] = useState<'short' | 'long'>('short');
  const [miles, setMiles] = useState('');
  const [busy, setBusy] = useState(false);
  const goals = data?.goals ?? [];

  const toggle = async (g: Goal, mid: string) => {
    setData((d) => d && {
      goals: d.goals.map((x) => (x.id === g.id ? { ...x, milestones: x.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m)) } : x)),
    });
    const r = await api<{ goal: Goal }>(`/api/goals/${g.id}/milestones/${mid}/toggle`, { method: 'POST' }).catch(() => null);
    if (r?.goal) setData((d) => d && { goals: d.goals.map((x) => (x.id === g.id ? r.goal : x)) });
    else emitRefresh();
  };

  const remove = (g: Goal) =>
    Alert.alert('Delete goal', `Delete "${g.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setData((d) => d && { goals: d.goals.filter((x) => x.id !== g.id) });
          await api(`/api/goals/${g.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
        },
      },
    ]);

  const save = async () => {
    if (!title.trim()) return Alert.alert('Title required');
    setBusy(true);
    try {
      await api('/api/goals', {
        method: 'POST',
        json: {
          title,
          term,
          target: target || 'Not set',
          milestones: miles
            .split('\n')
            .map((m) => m.trim())
            .filter(Boolean)
            .map((m) => ({ title: m, done: false })),
        },
      });
      setTitle('');
      setTarget('');
      setMiles('');
      setAdd(false);
      emitRefresh();
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Screen title="Goals" subtitle={`${goals.length} in progress`} back={() => router.back()} refreshing={refreshing} onRefresh={refresh}>
        {loading && <Loading />}
        {!loading && goals.length === 0 && <Empty text="No goals yet. Tap + to add one." />}
        <View style={{ gap: 12 }}>
          {goals.map((g) => (
            <Card key={g.id} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Ring value={g.progress} size={70} stroke={8}>
                  <Txt size={14} weight="800">
                    {g.progress}%
                  </Txt>
                </Ring>
                <View style={{ flex: 1 }}>
                  <Txt size={14.5} weight="800">
                    {g.title}
                  </Txt>
                  <Txt size={11.5} color={C.muted}>
                    {g.category} • {g.term === 'short' ? 'Short term' : 'Long term'} • Due {g.deadline}
                  </Txt>
                  <Txt size={11.5} color={C.ink2}>
                    Target: {g.target}
                  </Txt>
                </View>
              </View>
              <Progress value={g.progress} />
              {g.milestones.map((m) => (
                <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <CheckCircle size={22} done={m.done} onPress={() => toggle(g, m.id)} />
                  <Txt size={13} style={m.done ? { textDecorationLine: 'line-through', color: C.muted } : undefined}>
                    {m.title}
                  </Txt>
                </View>
              ))}
              <Button title="Delete goal" size="sm" variant="danger" icon="trash-2" onPress={() => remove(g)} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </View>
      </Screen>
      <FAB onPress={() => setAdd(true)} />
      <Sheet open={add} onClose={() => setAdd(false)} title="New goal">
        <Input label="Goal" value={title} onChangeText={setTitle} placeholder="e.g. Read 12 books" />
        <Input label="Target" value={target} onChangeText={setTarget} placeholder="e.g. 12 books" />
        <Chips
          label="Term"
          value={term}
          onChange={setTerm}
          options={[
            { value: 'short', label: 'Short term' },
            { value: 'long', label: 'Long term' },
          ]}
        />
        <Input label="Milestones (one per line)" value={miles} onChangeText={setMiles} multiline placeholder={'Pick books\nRead 6 books'} />
        <Button title="Save goal" size="lg" onPress={save} loading={busy} />
      </Sheet>
    </>
  );
}
