import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Card, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/theme';

const items: { href: Href; label: string; icon: keyof typeof Feather.glyphMap; hint: string }[] = [
  { href: '/search' as Href, label: 'Search', icon: 'search', hint: 'Find tasks, notes, events & more' },
  { href: '/habits', label: 'Habits', icon: 'zap', hint: 'Streaks & daily routine' },
  { href: '/goals', label: 'Goals', icon: 'target', hint: 'Milestones & progress' },
  { href: '/notes', label: 'Notes & Journal', icon: 'book-open', hint: 'Ideas and daily journal' },
  { href: '/analytics', label: 'Analytics', icon: 'bar-chart-2', hint: 'Your weekly score & trends' },
  { href: '/notifications', label: 'Notifications', icon: 'bell', hint: 'Alerts and snoozed items' },
  { href: '/reminders' as Href, label: 'Reminders', icon: 'clock', hint: 'Upcoming and past reminders' },
  { href: '/settings', label: 'Settings', icon: 'settings', hint: 'Profile, password, sign out' },
];

const adminItem: (typeof items)[number] = { href: '/admin', label: 'Super Admin', icon: 'shield', hint: 'Users, settings & audit log' };

export default function More() {
  const router = useRouter();
  const { user } = useAuth();
  return (
    <Screen title="More">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.amber500, alignItems: 'center', justifyContent: 'center' }}>
          <Txt size={19} weight="800" color="#fff">
            {user?.first?.[0]?.toUpperCase() ?? '?'}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={15} weight="800">
            {user?.name}
          </Txt>
          <Txt size={12} color={C.muted}>
            {user?.email}
          </Txt>
        </View>
      </Card>
      <View style={{ gap: 10 }}>
        {[...items, ...(user?.role === 'Super Admin' ? [adminItem] : [])].map((it) => (
          <Card key={it.label} onPress={() => router.push(it.href)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={it.icon} size={18} color={C.amber600} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={14} weight="700">
                {it.label}
              </Txt>
              <Txt size={11.5} color={C.muted}>
                {it.hint}
              </Txt>
            </View>
            <Feather name="chevron-right" size={18} color={C.muted} />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
