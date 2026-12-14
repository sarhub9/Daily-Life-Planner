import { useSignUp } from '@clerk/expo';
import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthShell } from '@/components/auth-shell';
import { SocialButtons } from '@/components/social-buttons';
import { Button, Input, Txt } from '@/components/ui';
import { clerkMessage } from '@/lib/clerk-error';
import { C } from '@/theme';

export default function Register() {
  const { signUp } = useSignUp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    const { error: e } = await signUp.finalize();
    if (e) throw e;
  };

  const submit = async () => {
    if (name.trim().length < 2) return setError('Enter your name.');
    if (!email.trim()) return setError('Enter your email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    setError('');
    try {
      const [firstName, ...rest] = name.trim().split(/\s+/);
      const { error: e } = await signUp.password({
        emailAddress: email.trim(),
        password,
        firstName,
        lastName: rest.join(' ') || undefined,
      });
      if (e) throw e;
      const { error: s } = await signUp.verifications.sendEmailCode();
      if (s) throw s;
      setNeedCode(true);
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
      const { error: e } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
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
      <AuthShell title="Verify your email" subtitle={`Enter the code we sent to ${email.trim()}.`}>
        <Input label="Verification code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />
        {error ? <Txt size={12.5} color={C.danger}>{error}</Txt> : null}
        <Button title="Verify & continue" size="lg" onPress={verify} loading={busy} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create account" subtitle="Start planning your best days.">
      <SocialButtons onError={setError} />
      <Input label="Full name" value={name} onChangeText={setName} placeholder="Your name" />
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <Input label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
      {error ? <Txt size={12.5} color={C.danger}>{error}</Txt> : null}
      <Button title="Create account" size="lg" onPress={submit} loading={busy} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
        <Txt size={13} color={C.muted}>
          Already have an account?
        </Txt>
        <Link href="/login">
          <Txt size={13} weight="800" color={C.amber600}>
            Sign in
          </Txt>
        </Link>
      </View>
    </AuthShell>
  );
}
