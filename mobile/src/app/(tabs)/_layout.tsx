import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuickAdd } from '@/components/quick-add';
import { C, GRAD } from '@/theme';

const META: Record<string, { label: string; icon: React.ComponentProps<typeof Feather>['name'] }> = {
  index: { label: 'Home', icon: 'home' },
  tasks: { label: 'Tasks', icon: 'check-square' },
  calendar: { label: 'Calendar', icon: 'calendar' },
  more: { label: 'More', icon: 'menu' },
};

/** Screens reachable from "More"; they keep the tab bar visible and light up the More tab.
 *  Not `href: null` — in this Expo Router a hidden tab redirects back to Home. Our custom bar simply doesn't render them. */
const HIDDEN = ['habits', 'goals', 'notes', 'analytics', 'notifications', 'reminders', 'settings', 'admin'];

function TabBar({ state, navigateToTab, onAdd }: BottomTabBarProps & { onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const current = routes[state.index]?.name;
  const render = (idx: number) => {
    const route = routes[idx];
    const meta = META[route.name];
    if (!meta) return null;
    const active = current === route.name || (route.name === 'more' && HIDDEN.includes(current));
    return (
      <Pressable
        key={route.key}
        style={s.item}
        onPress={() => {
          if (current !== route.name) navigateToTab(route.key);
        }}
      >
        {({ pressed }) => (
          <>
            <View style={[s.iconWrap, active ? s.iconOn : pressed ? s.iconPress : null]}>
              <Feather name={meta.icon} size={20} color={active ? C.amber600 : C.muted} />
            </View>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: active ? C.amber600 : C.muted }}>{meta.label}</Text>
          </>
        )}
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {render(0)}
      {render(1)}
      <View style={s.item}>
        <Pressable onPress={onAdd} style={s.plusRing}>
          <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.plus, { backgroundColor: C.btnB }]}>
            <Feather name="plus" size={30} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>
      {render(2)}
      {render(3)}
    </View>
  );
}

export default function TabsLayout() {
  const [quick, setQuick] = useState(false);
  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: C.pageBg },
        }}
        tabBar={(p) => <TabBar {...p} onAdd={() => setQuick(true)} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tasks" />
        <Tabs.Screen name="calendar" />
        <Tabs.Screen name="more" />
        {HIDDEN.map((n) => (
          <Tabs.Screen key={n} name={n} />
        ))}
      </Tabs>
      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </>
  );
}

const s = StyleSheet.create({
  // flush with the bottom edge: no blank gap underneath the tabs
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 8,
    paddingTop: 8,
    shadowColor: '#b46e14',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 50, height: 30, borderRadius: 15, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  iconOn: { backgroundColor: '#ffeccb' },
  iconPress: { backgroundColor: '#fff1d9' },
  plusRing: { marginTop: -34, borderRadius: 36, padding: 5, backgroundColor: '#fff' },
  plus: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
});
