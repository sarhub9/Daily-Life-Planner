import { useEffect, useRef } from 'react';
import { Animated, Easing, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { C, shadow } from '@/theme';

/** Warm parchment pulse used while data loads (mirrors the web app's shimmer skeletons). */
export function Skeleton({ w = '100%', h = 14, r = 10, style }: { w?: DimensionValue; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: '#f1e7d4', opacity }, style]} />;
}

const box: ViewStyle = {
  backgroundColor: C.surface,
  borderRadius: 22,
  borderWidth: 1,
  borderColor: C.line,
  padding: 14,
  ...shadow,
};

export function SkeletonCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[box, style]}>{children}</View>;
}

function Row({ lines = 2, lead = 24, trail }: { lines?: number; lead?: number; trail?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <Skeleton w={lead} h={lead} r={lead / 2} />
      <View style={{ flex: 1, gap: 7 }}>
        <Skeleton h={13} w="75%" />
        {lines > 1 && <Skeleton h={10} w="45%" />}
      </View>
      {trail && <Skeleton w={54} h={22} r={11} />}
    </View>
  );
}

function StatSkel() {
  return (
    <SkeletonCard style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 18 }}>
      <Skeleton w={32} h={32} r={16} />
      <View style={{ flex: 1, gap: 6 }}>
        <Skeleton h={13} w="70%" />
        <Skeleton h={10} w="50%" />
      </View>
    </SkeletonCard>
  );
}

export function DashboardSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatSkel />
          <StatSkel />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatSkel />
          <StatSkel />
        </View>
      </View>
      <SkeletonCard>
        <Skeleton h={18} w="45%" style={{ marginBottom: 10 }} />
        {[0, 1, 2].map((i) => (
          <Row key={i} trail />
        ))}
      </SkeletonCard>
      <SkeletonCard>
        <Skeleton h={18} w="40%" style={{ marginBottom: 10 }} />
        {[0, 1, 2, 3].map((i) => (
          <Row key={i} trail />
        ))}
      </SkeletonCard>
    </View>
  );
}

export function ListSkeleton({ count = 5, trail = true }: { count?: number; trail?: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} style={{ padding: 12, borderRadius: 18 }}>
          <Row trail={trail} />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function TasksSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <Skeleton h={14} w={90} />
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} style={{ padding: 14, borderRadius: 18, gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Skeleton w={26} h={26} r={13} />
              <View style={{ flex: 1, gap: 7 }}>
                <Skeleton h={14} w="80%" />
                <Skeleton h={10} w="55%" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Skeleton w={62} h={22} r={11} />
              <Skeleton w={54} h={22} r={11} />
            </View>
          </SkeletonCard>
        ))}
      </View>
    </View>
  );
}

export function StatsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} style={{ flex: 1, alignItems: 'center', gap: 8, padding: 12, borderRadius: 18 }}>
          <Skeleton w={56} h={56} r={28} />
          <Skeleton h={11} w="70%" />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function HabitsSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <StatsSkeleton />
      <ListSkeleton count={4} />
    </View>
  );
}

export function GoalsSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <StatsSkeleton />
      {[0, 1].map((i) => (
        <SkeletonCard key={i} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <Skeleton w={56} h={56} r={28} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton h={15} w="70%" />
              <Skeleton h={10} w="50%" />
            </View>
          </View>
          <Skeleton h={8} r={4} />
          <Row />
          <Row />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function CalendarSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <SkeletonCard style={{ gap: 8 }}>
        <Skeleton h={11} w={90} />
        <Skeleton h={18} w="60%" />
        <Skeleton h={12} w="40%" />
      </SkeletonCard>
      <SkeletonCard style={{ gap: 8 }}>
        <Skeleton h={14} w="45%" />
        <Skeleton h={11} w="80%" />
      </SkeletonCard>
      <SkeletonCard style={{ gap: 10, height: 260 }}>
        <Skeleton h={34} r={17} />
        <Skeleton h={180} r={14} />
      </SkeletonCard>
    </View>
  );
}

export function NotesSkeleton() {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Skeleton w={84} h={34} r={17} />
        <Skeleton w={70} h={34} r={17} />
        <Skeleton w={70} h={34} r={17} />
      </View>
      {[0, 1, 2, 3].map((i) => (
        <SkeletonCard key={i} style={{ padding: 14, borderRadius: 18, gap: 8 }}>
          <Skeleton h={14} w="60%" />
          <Skeleton h={11} w="90%" />
          <Skeleton h={10} w="35%" />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function AnalyticsSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <StatsSkeleton count={3} />
      <SkeletonCard style={{ gap: 12 }}>
        <Skeleton h={16} w="40%" />
        <Skeleton h={150} r={14} />
      </SkeletonCard>
      <SkeletonCard style={{ gap: 12 }}>
        <Skeleton h={16} w="50%" />
        <Skeleton h={110} r={14} />
      </SkeletonCard>
    </View>
  );
}
