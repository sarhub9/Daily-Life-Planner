import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Empty, Loading, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import { useVisibleNotifications } from '@/lib/notifications';
import type { AppNotification } from '@/lib/types';
import { C } from '@/theme';

const icon: Record<AppNotification['kind'], keyof typeof Feather.glyphMap> = {
  reminder: 'clock',
  task: 'check-square',
  habit: 'zap',
  system: 'info',
};

export default function Notifications() {
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<{ notifications: AppNotification[] }>('/api/notifications');
  const list = useVisibleNotifications(data?.notifications ?? []);

  const read = (n: AppNotification) => {
    if (!n.unread) return;
    setData((d) => d && { ...d, notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, unread: false } : x)) });
    api(`/api/notifications/${n.id}`, { method: 'PATCH', json: { unread: false } }).catch(() => emitRefresh());
  };
  const snooze = (n: AppNotification, minutes: number) => {
    const until = new Date(Date.now() + minutes * 60_000).toISOString();
    setData((d) => d && { ...d, notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, unread: true, snoozedUntil: until } : x)) });
    api(`/api/notifications/${n.id}`, { method: 'PATCH', json: { snoozeMinutes: minutes } }).catch(() => emitRefresh());
  };
  const remove = (n: AppNotification) => {
    setData((d) => d && { ...d, notifications: d.notifications.filter((x) => x.id !== n.id) });
    api(`/api/notifications/${n.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
  };
  const readAll = async () => {
    setData((d) => d && { ...d, notifications: d.notifications.map((x) => ({ ...x, unread: false })) });
    await api('/api/notifications/read-all', { method: 'POST' }).catch(() => emitRefresh());
  };

  return (
    <Screen
      title="Notifications"
      subtitle={`${list.filter((n) => n.unread).length} unread`}
      back={() => router.back()}
      refreshing={refreshing}
      onRefresh={refresh}
      action={list.some((n) => n.unread) ? <Button title="Read all" size="sm" variant="outline" onPress={readAll} /> : undefined}
    >
      {loading && <Loading />}
      {!loading && list.length === 0 && <Empty text="You're all caught up." />}
      <View style={{ gap: 10 }}>
        {list.map((n) => (
          <Card key={n.id} onPress={() => read(n)} style={{ flexDirection: 'row', gap: 12, padding: 12, borderRadius: 18, backgroundColor: n.unread ? '#fffaf0' : '#fff' }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={icon[n.kind] ?? 'bell'} size={17} color={C.amber600} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={13.5} weight={n.unread ? '800' : '600'}>
                {n.title}
              </Txt>
              <Txt size={12.5} color={C.ink2}>
                {n.body}
              </Txt>
              <Txt size={11} color={C.muted} style={{ marginTop: 2 }}>
                {n.time}
              </Txt>
              {n.kind === 'reminder' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <Button title="Snooze 10m" size="sm" variant="outline" onPress={() => snooze(n, 10)} />
                  <Button title="Snooze 1h" size="sm" variant="outline" onPress={() => snooze(n, 60)} />
                  <Button title="Delete" size="sm" variant="ghost" onPress={() => remove(n)} />
                </View>
              )}
            </View>
            {n.unread && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.amber500, marginTop: 4 }} />}
          </Card>
        ))}
      </View>
    </Screen>
  );
}
