import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Sign-in / sign-up look that mirrors the web app's Clerk form (clerk-appearance.ts):
 * orange-on-cream, white card, 52px rounded fields and a big primary button.
 */
const A = {
  orange: '#f58a07',
  ink: '#14110c',
  sub: '#55546a',
  label: '#3d3c52',
  border: '#e9e6ef',
  field: '#fdfcfd',
  bg: '#fef7ec',
};

export function AuthShell({ title, subtitle, children }: { title?: string; subtitle: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: A.bg }}>
      {/* soft background circles like the web auth stage */}
      <View style={{ position: 'absolute', left: -96, top: -96, width: 256, height: 256, borderRadius: 128, backgroundColor: '#fde8c4' }} />
      <View style={{ position: 'absolute', right: -112, top: 160, width: 240, height: 240, borderRadius: 120, backgroundColor: '#fdeed4' }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingHorizontal: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ alignItems: 'center', marginBottom: 12 }}>
          <Image source={require('../../assets/images/logo-auth.png')} style={{ width: 48, height: 48 }} contentFit="contain" />
          <Text style={{ marginTop: 6, fontSize: 20, fontWeight: '800', color: A.ink }}>
            Daily Life <Text style={{ color: A.orange }}>Planner</Text>
          </Text>
          <Text style={{ marginTop: 2, fontSize: 12.5, color: A.sub }}>Plan smarter. Live better.</Text>
        </View>
        <View
          style={{
            backgroundColor: '#fff',
            borderRadius: 26,
            paddingHorizontal: 18,
            paddingTop: 20,
            paddingBottom: 18,
            gap: 14,
            shadowColor: '#b46e14',
            shadowOpacity: 0.18,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 14 },
            elevation: 6,
          }}
        >
          <View style={{ gap: 3 }}>
            {title ? <Text style={{ fontSize: 21, lineHeight: 26, fontWeight: '800', color: A.ink, textAlign: 'center', letterSpacing: -0.5 }}>{title}</Text> : null}
            <Text style={{ fontSize: 13, lineHeight: 18, color: A.sub, textAlign: 'center' }}>{subtitle}</Text>
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthInput({ label, style, ...rest }: TextInputProps & { label?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      {label ? <Text style={{ fontSize: 12.5, fontWeight: '600', color: A.label }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="#a9a6b6"
        {...rest}
        onFocus={(e) => {
          setFocus(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            height: 44,
            borderRadius: 14,
            borderWidth: 2,
            borderColor: focus ? A.orange : A.border,
            backgroundColor: focus ? '#fff' : A.field,
            paddingHorizontal: 14,
            fontSize: 14.5,
            color: A.ink,
          },
          style,
        ]}
      />
    </View>
  );
}

export function AuthButton({ title, onPress, loading, disabled }: { title: string; onPress?: () => void; loading?: boolean; disabled?: boolean; size?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => ({ borderRadius: 14, overflow: 'hidden', opacity: disabled ? 0.5 : pressed ? 0.88 : 1 })}>
      <LinearGradient colors={['#ffb12a', '#f68a05']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 46, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>{title}  ▸</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  return <Text style={{ fontSize: 12.5, color: '#d92d20', textAlign: 'center' }}>{children}</Text>;
}

export function AuthFooter({ text, link, onPress, href }: { text: string; link: string; onPress?: () => void; href?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
      <Text style={{ fontSize: 13.5, color: A.label }}>{text}</Text>
      {href ?? (
        <Text onPress={onPress} style={{ fontSize: 13.5, fontWeight: '600', color: A.orange }}>
          {link}
        </Text>
      )}
    </View>
  );
}
