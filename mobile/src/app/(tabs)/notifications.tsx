import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ListSkeleton } from '@/components/skeleton';
import { Button, Card, Empty, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import { useVisibleNotifications } from '@/lib/notifications';
import type { AppNotification } from '@/lib/types';
import { C } from '@/theme';

type Payload = { notifications: AppNotification[]; preferences?: Record<string, unknown> };

const icon: Record<AppNotification['kind'], keyof typeof Feather.glyphMap> = {
  reminder: 'clock',
  task: 'check-square',
  habit: 'zap',
  system: 'info',
};

const snoozes = [
  { label: '10 min', minutes: 10 },
  { label: '1 hour', minutes: 60 },
  { label: 'Tomorrow', minutes: 1440 },
];

/** Simple inbox: tap to mark read, snooze reminders, dismiss, mark all read. Channels & quiet hours live in Settings. */
export default function Notifications() {
  const { data, loading, refreshing, refresh, setData } = useFetch<Payload>('/api/notifications');
  const list = useVisibleNotifications(data?.notifications ?? []);
  const [snoozed, setSnoozed] = useState<string | null>(null);
  const unread = list.filter((n) => n.unread).length;

  useEffect(() => {
    if (!snoozed) return;
    const t = setTimeout(() => setSnoozed(null), 4000);
    return () => clearTimeout(t);
  }, [snoozed]);

  const patchLocal = (fn: (n: AppNotification[]) => AppNotification[]) => setData((d) => d && { ...d, notifications: fn(d.notifications) });

  const read = (n: AppNotification) => {
    if (!n.unread) return;
    patchLocal((all) => all.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    api(`/api/notifications/${n.id}`, { method: 'PATCH', json: { unread: false } }).catch(() => emitRefresh());
  };
  const snooze = (n: AppNotification, minutes: number, label: string) => {
    const until = new Date(Date.now() + minutes * 60_000).toISOString();
    patchLocal((all) => all.map((x) => (x.id === n.id ? { ...x, unread: true, snoozedUntil: until } : x)));
    setSnoozed(n.id + label);
    api(`/api/notifications/${n.id}`, { method: 'PATCH', json: { snoozeMinutes: minutes } }).catch(() => emitRefresh());
  };
  const dismiss = (n: AppNotification) => {
    patchLocal((all) => all.filter((x) => x.id !== n.id));
    api(`/api/notifications/${n.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
  };
  const readAll = async () => {
    patchLocal((all) => all.map((x) => ({ ...x, unread: false })));
    await api('/api/notifications/read-all', { method: 'POST' }).catch(() => emitRefresh());
  };

  return (
    <Screen
      title="Notifications"
      subtitle={unread ? `${unread} unread` : "You're all caught up"}
      refreshing={refreshing}
      onRefresh={refresh}
      action={unread ? <Button title="Mark all read" size="sm" variant="outline" icon="check" onPress={readAll} /> : undefined}
    >
      {loading ? (
        <ListSkeleton count={4} trail={false} />
      ) : list.length === 0 ? (
        <Empty text="You're all caught up — no notifications right now." />
      ) : (
        <View style={{ gap: 10 }}>
          {list.map((n) => (
            <Card
              key={n.id}
              onPress={() => read(n)}
              style={{
                flexDirection: 'row',
                gap: 12,
                padding: 12,
                borderRadius: 18,
                backgroundColor: n.unread ? '#fff6e3' : '#fff',
                borderColor: n.unread ? C.amber300 : C.line,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
                <Feather name={icon[n.kind] ?? 'bell'} size={17} color={C.amber600} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={13.5} weight={n.unread ? '800' : '600'}>
                  {n.title}
                </Txt>
                <Txt size={12.5} color={C.ink2}>
                  {n.body} · {n.time}
                </Txt>
                {n.kind === 'reminder' && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    {snoozes.map((s) => (
                      <Button
                        key={s.label}
                        title={`Snooze ${s.label}`}
                        size="sm"
                        variant={snoozed === n.id + s.label ? 'primary' : 'outline'}
                        onPress={() => snooze(n, s.minutes, s.label)}
                      />
                    ))}
                  </View>
                )}
              </View>
              <View style={{ alignItems: 'center', gap: 10 }}>
                {n.unread && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.amber500 }} />}
                <Pressable onPress={() => dismiss(n)} hitSlop={10} accessibilityLabel="Dismiss notification">
                  <Feather name="x" size={18} color={C.muted} />
                </Pressable>
              </View>
            </Card>
          ))}
          {snoozed && (
            <View style={{ backgroundColor: 'rgba(31,157,85,.1)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
              <Txt size={12} weight="700" color={C.success}>
                Reminder snoozed. You&apos;ll be notified again soon.
              </Txt>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}
