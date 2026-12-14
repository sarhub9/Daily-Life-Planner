import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Card, Empty, Input, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { C } from '@/theme';

type Result = { type: 'task' | 'note' | 'event' | 'goal' | 'habit'; id: string; title: string; subtitle?: string };

const icon: Record<Result['type'], keyof typeof Feather.glyphMap> = {
  task: 'check-square',
  note: 'book-open',
  event: 'calendar',
  goal: 'target',
  habit: 'zap',
};
const route: Record<Result['type'], Href> = {
  task: '/(tabs)/tasks',
  note: '/notes',
  event: '/(tabs)/calendar',
  goal: '/goals',
  habit: '/habits',
};

export default function Search() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      return;
    }
    let active = true;
    setBusy(true);
    const t = setTimeout(() => {
      api<{ results: Result[] }>(`/api/search?q=${encodeURIComponent(term)}`)
        .then((d) => active && setResults(d.results))
        .catch(() => active && setResults([]))
        .finally(() => active && setBusy(false));
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <Screen title="Search" subtitle="Tasks, notes, events, goals & habits" back={() => router.back()}>
      <Input value={q} onChangeText={setQ} placeholder="Search everything…" autoFocus autoCapitalize="none" />
      {!busy && q.trim() !== '' && results.length === 0 && <Empty text="No matches found." />}
      <View style={{ gap: 10 }}>
        {results.map((r) => (
          <Card key={`${r.type}-${r.id}`} onPress={() => router.push(route[r.type])} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={icon[r.type]} size={17} color={C.amber600} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={13.5} weight="700">
                {r.title}
              </Txt>
              {r.subtitle ? (
                <Txt size={12} color={C.muted}>
                  {r.subtitle}
                </Txt>
              ) : null}
            </View>
            <Feather name="chevron-right" size={18} color={C.muted} />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
