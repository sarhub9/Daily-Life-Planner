import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '@/components/ui';
import { C, shadow } from '@/theme';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.pageBg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, paddingHorizontal: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#ffe9c4', '#fdf8f1']}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 340 }}
        />
        <View style={{ alignItems: 'center', marginBottom: 18 }}>
          <Image source={require('../../assets/images/logo-auth.png')} style={{ width: 72, height: 72 }} contentFit="contain" />
          <Txt size={22} weight="800" style={{ marginTop: 8 }}>
            Daily Life Planner
          </Txt>
          <Txt size={13} color={C.muted}>
            Plan smarter. Live better.
          </Txt>
        </View>
        <View
          style={{
            backgroundColor: '#fff',
            borderRadius: 28,
            borderWidth: 1,
            borderColor: C.line,
            padding: 20,
            gap: 14,
            ...shadow,
          }}
        >
          <View>
            <Txt size={22} weight="800">
              {title}
            </Txt>
            <Txt size={13} color={C.muted} style={{ marginTop: 2 }}>
              {subtitle}
            </Txt>
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
