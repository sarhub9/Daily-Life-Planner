import { useSignIn } from '@clerk/expo';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthButton, AuthError, AuthFooter, AuthInput, AuthShell } from '@/components/auth-shell';
import { SocialButtons } from '@/components/social-buttons';
import { useAuth } from '@/lib/auth';
import { clerkMessage } from '@/lib/clerk-error';

export default function Login() {
  const { signIn } = useSignIn();
  const { notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [factor, setFactor] = useState<'email_code' | 'phone_code' | 'totp' | 'backup_code'>('email_code');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    if (signIn.status === 'complete') {
      const { error: e } = await signIn.finalize();
      if (e) throw e;
      return;
    }
    if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
      // New device / second factor: use whichever second factor this account actually has.
      const kinds = signIn.supportedSecondFactors.map((f) => f.strategy);
      if (kinds.includes('email_code')) {
        const { error: e } = await signIn.mfa.sendEmailCode();
        if (e) throw e;
        setFactor('email_code');
      } else if (kinds.includes('phone_code')) {
        const { error: e } = await signIn.mfa.sendPhoneCode();
        if (e) throw e;
        setFactor('phone_code');
      } else if (kinds.includes('totp')) {
        setFactor('totp');
      } else if (kinds.includes('backup_code')) {
        setFactor('backup_code');
      } else {
        throw new Error('This account needs a sign-in step the app does not support yet. Please sign in on the web first.');
      }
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
      const c = code.trim();
      const { error: e } =
        factor === 'email_code'
          ? await signIn.mfa.verifyEmailCode({ code: c })
          : factor === 'phone_code'
            ? await signIn.mfa.verifyPhoneCode({ code: c })
            : factor === 'totp'
              ? await signIn.mfa.verifyTOTP({ code: c })
              : await signIn.mfa.verifyBackupCode({ code: c });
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
      <AuthShell title="Check your email" subtitle={factor === 'email_code' ? `We sent a verification code to ${email.trim()}.` : factor === 'phone_code' ? 'We texted you a verification code.' : factor === 'totp' ? 'Enter the code from your authenticator app.' : 'Enter one of your backup codes.'}>
        <AuthInput label="Verification code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />
        {error ? <AuthError>{error}</AuthError> : null}
        <AuthButton title="Verify" onPress={verify} loading={busy} />
      </AuthShell>
    );
  }

  return (
    <AuthShell subtitle="Welcome back! Please sign in to continue">
      <View style={{ gap: 11 }}>
        <AuthInput
          label="Email address"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email address"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <AuthInput label="Password" value={password} onChangeText={setPassword} placeholder="Enter your password" secureTextEntry />
        <Link href="/forgot" style={{ alignSelf: 'flex-end' }}>
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#f58a07' }}>Forgot password?</Text>
        </Link>
        {notice ? <AuthError>{notice}</AuthError> : null}
        {error ? <AuthError>{error}</AuthError> : null}
        <AuthButton title="Continue" onPress={submit} loading={busy} />
      </View>
      <SocialButtons onError={setError} />
      <AuthFooter
        text="Don't have an account?"
        link="Sign up"
        href={
          <Link href="/register">
            <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#f58a07' }}>Sign up</Text>
          </Link>
        }
      />
    </AuthShell>
  );
}
