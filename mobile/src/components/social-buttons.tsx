import { useSSO } from '@clerk/expo';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AppleLogo, GoogleLogo, MicrosoftLogo } from '@/components/brand-icons';
import { clerkMessage } from '@/lib/clerk-error';

WebBrowser.maybeCompleteAuthSession();

const providers = [
  { strategy: 'oauth_google', label: 'Google', Logo: GoogleLogo, color: '#DB4437' },
  { strategy: 'oauth_microsoft', label: 'Microsoft', Logo: MicrosoftLogo, color: '#00A4EF' },
  { strategy: 'oauth_apple', label: 'Apple', Logo: AppleLogo, color: '#111111' },
] as const;

/** "or" divider + Google / Microsoft / Apple icon buttons, placed under the form like the web's Clerk card. */
export function SocialButtons({ onError }: { onError: (msg: string) => void }) {
  const { startSSOFlow } = useSSO();
  const [busy, setBusy] = useState<string | null>(null);

  const go = async (strategy: (typeof providers)[number]['strategy']) => {
    setBusy(strategy);
    onError('');
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy,
        redirectUrl: AuthSession.makeRedirectUri({ scheme: 'dailylifeplanner', path: 'sso-callback' }),
      });
      if (createdSessionId && setActive) await setActive({ session: createdSessionId });
    } catch (e) {
      onError(clerkMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: '#e3dfe8' }} />
        <Text style={{ fontSize: 12.5, color: '#55546a' }}>or</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: '#e3dfe8' }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {providers.map((p) => (
          <Pressable
            key={p.strategy}
            accessibilityLabel={`Continue with ${p.label}`}
            onPress={() => go(p.strategy)}
            disabled={busy !== null}
            style={({ pressed }) => ({
              flex: 1,
              height: 44,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: '#e9e6ef',
              backgroundColor: pressed ? '#fff4de' : '#fff',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: busy && busy !== p.strategy ? 0.5 : 1,
            })}
          >
            {busy === p.strategy ? <ActivityIndicator color={p.color} /> : <p.Logo size={22} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
