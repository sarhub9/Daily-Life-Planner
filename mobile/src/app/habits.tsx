import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Chips, CheckCircle, Empty, FAB, Input, Loading, Progress, Screen, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import type { Habit, HabitIconKey } from '@/lib/types';
import { C } from '@/theme';

const icons: Record<HabitIconKey, keyof typeof Feather.glyphMap> = {
  fitness: 'activity',
  read: 'book',
  mind: 'sun',
  water: 'droplet',
  plan: 'clipboard',
  sleep: 'moon',
  other: 'star',
};

export default function Habits() {
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<{ habits: Habit[] }>('/api/habits');
  const [add, setAdd] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<HabitIconKey>('other');
  const [routine, setRoutine] = useState<'morning' | 'evening' | 'anytime'>('anytime');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return Alert.alert('Name required');
    setBusy(true);
    try {
      await api('/api/habits', { method: 'POST', json: { name, icon, routine } });
      setName('');
      setAdd(false);
      emitRefresh();
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const habits = data?.habits ?? [];
  const done = habits.filter((h) => h.doneToday).length;

  const toggle = async (h: Habit) => {
    setData((d) => d && { habits: d.habits.map((x) => (x.id === h.id ? { ...x, doneToday: !x.doneToday } : x)) });
    const r = await api<{ habit: Habit }>(`/api/habits/${h.id}/toggle`, { method: 'POST' }).catch(() => null);
    if (r?.habit) setData((d) => d && { habits: d.habits.map((x) => (x.id === h.id ? r.habit : x)) });
  };

  const remove = (h: Habit) =>
    Alert.alert('Delete habit', `Delete "${h.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setData((d) => d && { habits: d.habits.filter((x) => x.id !== h.id) });
          await api(`/api/habits/${h.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
        },
      },
    ]);

  return (
    <>
      <Screen title="Habits" subtitle={`${done} of ${habits.length} done today`} back={() => router.back()} refreshing={refreshing} onRefresh={refresh}>
        <Progress value={habits.length ? (done / habits.length) * 100 : 0} height={8} />
        {loading && <Loading />}
        {!loading && habits.length === 0 && <Empty text="No habits yet. Tap + to add one." />}
        <View style={{ gap: 10 }}>
          {habits.map((h) => (
            <Card key={h.id} onPress={() => remove(h)} style={{ padding: 12, borderRadius: 18, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name={icons[h.icon] ?? 'star'} size={18} color={C.amber600} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt size={14} weight="800" numberOfLines={1}>
                    {h.name}
                  </Txt>
                  <Txt size={11.5} color={C.muted}>
                    {h.frequency} • {h.routine} • 🔥 {h.streak} day streak
                  </Txt>
                </View>
                <CheckCircle done={h.doneToday} onPress={() => toggle(h)} size={30} />
              </View>
              <View style={{ flexDirection: 'row', gap: 3 }}>
                {h.history.slice(-14).map((v, i) => (
                  <View key={i} style={{ flex: 1, height: 8, borderRadius: 3, backgroundColor: v ? C.amber500 : C.track }} />
                ))}
              </View>
            </Card>
          ))}
        </View>
        {habits.length > 0 && (
          <Txt size={11} color={C.muted} style={{ textAlign: 'center' }}>
            Tap a habit card to delete it
          </Txt>
        )}
      </Screen>
      <FAB onPress={() => setAdd(true)} />
      <Sheet open={add} onClose={() => setAdd(false)} title="New habit">
        <Input label="Habit name" value={name} onChangeText={setName} placeholder="e.g. Drink water" />
        <Chips
          label="Icon"
          value={icon}
          onChange={setIcon}
          options={(['fitness', 'read', 'mind', 'water', 'plan', 'sleep', 'other'] as HabitIconKey[]).map((v) => ({ value: v, label: v }))}
        />
        <Chips
          label="Routine"
          value={routine}
          onChange={setRoutine}
          options={[
            { value: 'morning', label: 'Morning' },
            { value: 'evening', label: 'Evening' },
            { value: 'anytime', label: 'Anytime' },
          ]}
        />
        <Button title="Save habit" size="lg" onPress={save} loading={busy} />
      </Sheet>
    </>
  );
}
