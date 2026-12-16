import { useSignIn } from '@clerk/expo';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { AuthButton, AuthError, AuthInput, AuthShell } from '@/components/auth-shell';
import { clerkMessage } from '@/lib/clerk-error';

type Step = 'email' | 'code' | 'password';

export default function Forgot() {
  const { signIn } = useSignIn();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(clerkMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      if (!email.trim()) throw new Error('Enter your email.');
      const { error: e1 } = await signIn.create({ identifier: email.trim() });
      if (e1) throw e1;
      const { error: e2 } = await signIn.resetPasswordEmailCode.sendCode();
      if (e2) throw e2;
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      if (!code.trim()) throw new Error('Enter the code we emailed you.');
      const { error: e } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (e) throw e;
      setStep('password');
    });

  const submitPassword = () =>
    run(async () => {
      if (password.length < 8) throw new Error('Password must be at least 8 characters.');
      const { error: e1 } = await signIn.resetPasswordEmailCode.submitPassword({ password });
      if (e1) throw e1;
      if (signIn.status === 'complete') {
        const { error: e2 } = await signIn.finalize();
        if (e2) throw e2;
      }
    });

  return (
    <AuthShell
      title="Reset your password"
      subtitle={step === 'email' ? "We'll email you a reset code." : step === 'code' ? `Enter the code sent to ${email.trim()}.` : 'Choose a new password.'}
    >
      {step === 'email' && (
        <AuthInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
        />
      )}
      {step === 'code' && <AuthInput label="Reset code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />}
      {step === 'password' && (
        <AuthInput label="New password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
      )}
      {error ? <AuthError>{error}</AuthError> : null}
      <AuthButton
        title={step === 'email' ? 'Send reset code' : step === 'code' ? 'Verify code' : 'Set new password'}
        onPress={step === 'email' ? sendCode : step === 'code' ? verify : submitPassword}
        loading={busy}
      />
      <Link href="/login" style={{ alignSelf: 'center' }}>
        <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#f58a07' }}>Back to sign in</Text>
      </Link>
    </AuthShell>
  );
}
