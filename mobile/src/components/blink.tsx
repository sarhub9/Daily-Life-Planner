import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Id of the item the user arrived from search (`?highlight=<id>&ht=<timestamp>`).
 * It clears itself after the blink so it can be triggered again by searching again.
 */
export function useHighlightId(): string | null {
  const params = useLocalSearchParams<{ highlight?: string; ht?: string }>();
  const [id, setId] = useState<string | null>(null);
  const ht = params.ht;
  const highlight = params.highlight;
  useEffect(() => {
    if (!highlight) return;
    setId(highlight);
    const t = setTimeout(() => setId(null), 3200);
    return () => clearTimeout(t);
  }, [highlight, ht]);
  return id;
}

/** Absolute overlay that flashes an amber glow three times when `on` flips true. */
export function BlinkOverlay({ on, radius = 18 }: { on: boolean; radius?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      v.setValue(0);
      return;
    }
    const pulse = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.12, duration: 260, useNativeDriver: true }),
    ]);
    Animated.sequence([pulse, pulse, pulse, Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: true })]).start();
  }, [on, v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: 'rgba(255,184,77,0.38)', borderWidth: 2, borderColor: '#ff9f1c', opacity: v }]}
    />
  );
}

/** Wraps a card; when `on` flips true it blinks. */
export function Blink({ on, children, radius = 18, style }: { on: boolean; children: ReactNode; radius?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      {children}
      <BlinkOverlay on={on} radius={radius} />
    </View>
  );
}
