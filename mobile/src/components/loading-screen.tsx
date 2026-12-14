import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

const loop = (v: Animated.Value, duration: number, easing = Easing.out(Easing.quad), delay = 0) =>
  Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));

/** Same loading visual as the web app: logo pops in, glowing rings, spinner, name, progress bar. */
export function LoadingScreen() {
  const pop = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const text1 = useRef(new Animated.Value(0)).current;
  const text2 = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(pop, { toValue: 1, duration: 900, easing: Easing.bezier(0.2, 0.9, 0.3, 1.2), useNativeDriver: true }).start(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(float, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(float, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      ).start();
    });
    loop(ring1, 1800).start();
    loop(ring2, 1800, Easing.out(Easing.quad), 800).start();
    loop(spin, 1200, Easing.linear).start();
    loop(bar, 1200, Easing.inOut(Easing.ease)).start();
    Animated.timing(text1, { toValue: 1, duration: 600, delay: 550, useNativeDriver: true }).start();
    Animated.timing(text2, { toValue: 1, duration: 600, delay: 800, useNativeDriver: true }).start();
  }, [pop, float, ring1, ring2, spin, text1, text2, bar]);

  const ringStyle = (v: Animated.Value, color: string) => ({
    position: "absolute" as const, top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 88,
    backgroundColor: color,
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.25] }) }],
  });
  const textStyle = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
  });

  return (
    <View style={[StyleSheet.absoluteFill, s.root]}>
      <View style={[s.blob, { left: -128, top: -128, width: 320, height: 320, backgroundColor: '#fde8c4' }]} />
      <View style={[s.blob, { right: -128, bottom: -160, width: 384, height: 384, backgroundColor: '#fdeed4' }]} />

      <View style={s.logoWrap}>
        <Animated.View style={ringStyle(ring1, 'rgba(255,177,42,0.30)')} />
        <Animated.View style={ringStyle(ring2, 'rgba(255,177,42,0.25)')} />
        <Animated.View
          style={[
            s.spinner,
            { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
          ]}
        />
        <Animated.View
          style={{
            opacity: pop.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 1, 1] }),
            transform: [
              { scale: pop.interpolate({ inputRange: [0, 0.55, 0.75, 1], outputRange: [0.3, 1.12, 0.96, 1] }) },
              { rotate: pop.interpolate({ inputRange: [0, 0.55, 1], outputRange: ['-12deg', '3deg', '0deg'] }) },
              { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
            ],
          }}
        >
          <Image source={require('../../assets/images/logo-auth.png')} style={{ width: 96, height: 96 }} contentFit="contain" />
        </Animated.View>
      </View>

      <Animated.Text style={[s.title, textStyle(text1)]}>
        Daily Life <Text style={{ color: '#f58a07' }}>Planner</Text>
      </Animated.Text>
      <Animated.Text style={[s.tag, textStyle(text2)]}>Plan smarter. Live better.</Animated.Text>

      <View style={s.track}>
        <Animated.View
          style={[
            s.fill,
            { transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-80, 160] }) }] },
          ]}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#fef7ec', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999 },
  logoWrap: { width: 176, height: 176, alignItems: 'center', justifyContent: 'center' },
  spinner: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: '#ff9f1c',
    borderRightColor: '#ffd27a',
  },
  title: { marginTop: 32, fontSize: 28, fontWeight: '800', color: '#14110c', letterSpacing: -0.5 },
  tag: { marginTop: 12, fontSize: 15, color: '#8a8174' },
  track: { marginTop: 32, height: 6, width: 160, borderRadius: 3, backgroundColor: '#f3e4c8', overflow: 'hidden' },
  fill: { height: '100%', width: 80, borderRadius: 3, backgroundColor: '#ffa31c' },
});
