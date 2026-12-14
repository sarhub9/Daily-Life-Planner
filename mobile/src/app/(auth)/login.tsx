import { useSignIn } from '@clerk/expo';
import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthShell } from '@/components/auth-shell';
import { SocialButtons } from '@/components/social-buttons';
import { Button, Input, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { clerkMessage } from '@/lib/clerk-error';
import { C } from '@/theme';

export default function Login() {
  const { signIn } = useSignIn();
  const { notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    if (signIn.status === 'complete') {
      const { error: e } = await signIn.finalize();
      if (e) throw e;
      return;
    }
    if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
      // New device / second factor by email code.
      const { error: e } = await signIn.emailCode.sendCode();
      if (e) throw e;
      setNeedCode(true);
      return;
    }
    throw new Error(`Additional sign-in step required (${signIn.status}). Please sign in on the web first.`);
  };

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    clearNotice();
    try {
      const { error: e } = await signIn.password({ emailAddress: email.trim(), password });
      if (e) throw e;
      await finish();
    } catch (e) {
      setError(clerkMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!code.trim()) return setError('Enter the code we emailed you.');
    setBusy(true);
    setError('');
    try {
      const { error: e } = await signIn.emailCode.verifyCode({ code: code.trim() });
      if (e) throw e;
      await finish();
    } catch (e) {
      setError(clerkMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (needCode) {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a verification code to ${email.trim()}.`}>
        <Input label="Verification code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />
        {error ? <Txt size={12.5} color={C.danger}>{error}</Txt> : null}
        <Button title="Verify" size="lg" onPress={verify} loading={busy} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue your day.">
      <SocialButtons onError={setError} />
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <Input label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
      <Link href="/forgot" style={{ alignSelf: 'flex-end' }}>
        <Txt size={12.5} weight="700" color={C.amber600}>
          Forgot password?
        </Txt>
      </Link>
      {notice ? <Txt size={12.5} color={C.danger}>{notice}</Txt> : null}
      {error ? <Txt size={12.5} color={C.danger}>{error}</Txt> : null}
      <Button title="Sign in" size="lg" onPress={submit} loading={busy} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
        <Txt size={13} color={C.muted}>
          New here?
        </Txt>
        <Link href="/register">
          <Txt size={13} weight="800" color={C.amber600}>
            Create account
          </Txt>
        </Link>
      </View>
    </AuthShell>
  );
}
