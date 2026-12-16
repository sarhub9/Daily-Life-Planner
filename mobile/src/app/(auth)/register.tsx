import { useSignUp } from '@clerk/expo';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthButton, AuthError, AuthFooter, AuthInput, AuthShell } from '@/components/auth-shell';
import { SocialButtons } from '@/components/social-buttons';
import { clerkMessage } from '@/lib/clerk-error';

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
        <AuthInput label="Verification code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />
        {error ? <AuthError>{error}</AuthError> : null}
        <AuthButton title="Verify & continue" onPress={verify} loading={busy} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Welcome! Please fill in the details to get started.">
      <View style={{ gap: 11 }}>
        <AuthInput label="Full name" value={name} onChangeText={setName} placeholder="Enter your name" />
        <AuthInput
          label="Email address"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email address"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <AuthInput label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
        {error ? <AuthError>{error}</AuthError> : null}
        <AuthButton title="Continue" onPress={submit} loading={busy} />
      </View>
      <SocialButtons onError={setError} />
      <AuthFooter
        text="Already have an account?"
        link="Sign in"
        href={
          <Link href="/login">
            <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#f58a07' }}>Sign in</Text>
          </Link>
        }
      />
    </AuthShell>
  );
}
