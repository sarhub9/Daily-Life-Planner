import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuickAdd } from '@/components/quick-add';
import { C, GRAD, shadow } from '@/theme';

const META: Record<string, { label: string; icon: React.ComponentProps<typeof Feather>['name'] }> = {
  index: { label: 'Home', icon: 'home' },
  tasks: { label: 'Tasks', icon: 'check-square' },
  calendar: { label: 'Calendar', icon: 'calendar' },
  more: { label: 'More', icon: 'menu' },
};

function TabBar({ state, navigateToTab, onAdd }: BottomTabBarProps & { onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const render = (idx: number) => {
    const route = routes[idx];
    const meta = META[route.name];
    if (!meta) return null;
    const active = state.index === idx;
    return (
      <Pressable
        key={route.key}
        style={s.item}
        onPress={() => {
          if (!active) navigateToTab(route.key);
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
    <View style={[s.wrap, { bottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={s.bar}>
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
    </View>
  );
}

export default function TabsLayout() {
  const [quick, setQuick] = useState(false);
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: C.pageBg },
          tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0, shadowOpacity: 0 },
        }}
        tabBar={(p) => <TabBar {...p} onAdd={() => setQuick(true)} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tasks" />
        <Tabs.Screen name="calendar" />
        <Tabs.Screen name="more" />
      </Tabs>
      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 6,
    paddingVertical: 8,
    ...shadow,
    shadowOpacity: 0.3,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 50, height: 30, borderRadius: 15, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  iconOn: { backgroundColor: '#ffeccb' },
  iconPress: { backgroundColor: '#fff1d9' },
  plusRing: { marginTop: -26, borderRadius: 36, padding: 5, backgroundColor: '#fff' },
  plus: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
});
