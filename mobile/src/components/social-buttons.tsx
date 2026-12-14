import { useSSO } from '@clerk/expo';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { AppleLogo, GoogleLogo, MicrosoftLogo } from '@/components/brand-icons';
import { Txt } from '@/components/ui';
import { clerkMessage } from '@/lib/clerk-error';
import { C } from '@/theme';

WebBrowser.maybeCompleteAuthSession();

const providers = [
  { strategy: 'oauth_google', label: 'Google', Logo: GoogleLogo, color: '#DB4437' },
  { strategy: 'oauth_microsoft', label: 'Microsoft', Logo: MicrosoftLogo, color: '#00A4EF' },
  { strategy: 'oauth_apple', label: 'Apple', Logo: AppleLogo, color: '#111111' },
] as const;

/** Google / Microsoft / Apple sign-in via Clerk (same providers as the web sign-in form). */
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
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {providers.map((p) => (
          <Pressable
            key={p.strategy}
            onPress={() => go(p.strategy)}
            disabled={busy !== null}
            style={{
              flex: 1,
              height: 74,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: C.line,
              backgroundColor: '#fff',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: busy && busy !== p.strategy ? 0.5 : 1,
            }}
          >
            {busy === p.strategy ? <ActivityIndicator color={p.color} /> : <p.Logo size={24} />}
            <Txt size={12} weight="700">
              {p.label}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        <Txt size={12} color={C.muted}>
          or continue with email
        </Txt>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      </View>
    </View>
  );
}
