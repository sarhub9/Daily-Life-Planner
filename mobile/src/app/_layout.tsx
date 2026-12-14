import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingScreen } from '@/components/loading-screen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { C } from '@/theme';

SplashScreen.preventAutoHideAsync();

const MIN_SHOW_MS = 1900;

function Routes() {
  const { user, loading } = useAuth();
  const [minDone, setMinDone] = useState(false);
  const [gone, setGone] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // our own loading screen takes over from the native splash immediately
    SplashScreen.hideAsync();
    const t = setTimeout(() => setMinDone(true), MIN_SHOW_MS);
    return () => clearTimeout(t);
  }, []);

  const ready = !loading && minDone;
  useEffect(() => {
    if (ready) Animated.timing(fade, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setGone(true));
  }, [ready, fade]);

  return (
    <>
      {!loading && (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.pageBg } }}>
          <Stack.Protected guard={!user}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={!!user}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="habits" />
            <Stack.Screen name="goals" />
            <Stack.Screen name="notes" />
            <Stack.Screen name="analytics" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="reminders" />
            <Stack.Screen name="search" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="admin" />
          </Stack.Protected>
        </Stack>
      )}
      {!gone && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents={ready ? 'none' : 'auto'}>
          <LoadingScreen />
        </Animated.View>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <Routes />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
