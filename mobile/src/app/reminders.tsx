import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Button, Card, Empty, Loading, Screen, SectionHead, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import type { AppNotification } from '@/lib/types';
import { C } from '@/theme';

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function Reminders() {
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<{ notifications: AppNotification[] }>('/api/notifications');

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const all = (data?.notifications ?? []).filter((n) => n.kind === 'reminder');
    const when = (n: AppNotification) => new Date(n.snoozedUntil || n.scheduledFor || 0).getTime();
    return {
      upcoming: all.filter((n) => when(n) > now).sort((a, b) => when(a) - when(b)),
      past: all.filter((n) => when(n) <= now).sort((a, b) => when(b) - when(a)),
    };
  }, [data]);

  const remove = (id: string) => {
    setData((d) => d && { ...d, notifications: d.notifications.filter((n) => n.id !== id) });
    api(`/api/notifications/${id}`, { method: 'DELETE' }).catch(() => emitRefresh());
  };

  const row = (n: AppNotification, isUpcoming: boolean) => {
    const at = n.snoozedUntil || n.scheduledFor;
    return (
      <Card key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="bell" size={17} color={C.amber600} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={13.5} weight="700">
            {n.title}
          </Txt>
          <Txt size={12} color={C.muted}>
            {at ? fmtWhen(at) : n.time}
            {n.body && n.body !== 'Reminder' ? ` · ${n.body}` : ''}
            {n.snoozedUntil && isUpcoming ? ' · Snoozed' : ''}
          </Txt>
        </View>
        <Button title="Delete" size="sm" variant="ghost" onPress={() => remove(n.id)} />
      </Card>
    );
  };

  return (
    <Screen title="Reminders" subtitle="Add new ones from Quick Add" back={() => router.back()} refreshing={refreshing} onRefresh={refresh}>
      {loading && <Loading />}
      {!loading && upcoming.length === 0 && past.length === 0 && <Empty text="No reminders yet." />}
      {upcoming.length > 0 && (
        <View style={{ gap: 10 }}>
          <SectionHead icon="clock" title="Upcoming" />
          {upcoming.map((n) => row(n, true))}
        </View>
      )}
      {past.length > 0 && (
        <View style={{ gap: 10 }}>
          <SectionHead icon="check-circle" title="Past" />
          {past.map((n) => row(n, false))}
        </View>
      )}
    </Screen>
  );
}
