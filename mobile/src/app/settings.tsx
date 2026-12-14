import { useUser } from '@clerk/expo';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Input, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { clerkMessage } from '@/lib/clerk-error';
import { C } from '@/theme';

export default function Settings() {
  const router = useRouter();
  const { user, refreshUser, logout } = useAuth();
  const { user: clerkUser } = useUser();
  const [name, setName] = useState(user?.name ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState<'p' | 'w' | null>(null);

  const saveProfile = async () => {
    setBusy('p');
    try {
      await api('/api/users/me', { method: 'PATCH', json: { name, city } });
      await refreshUser();
      Alert.alert('Saved', 'Profile updated.');
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const changePassword = async () => {
    if (next.length < 8) return Alert.alert('Password too short', 'Use at least 8 characters.');
    setBusy('w');
    try {
      if (!clerkUser) throw new Error('Not signed in.');
      await clerkUser.updatePassword({ currentPassword: cur, newPassword: next });
      setCur('');
      setNext('');
      Alert.alert('Done', 'Password changed.');
    } catch (e) {
      Alert.alert('Could not change password', clerkMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Settings" back={() => router.back()}>
      <Card style={{ gap: 12 }}>
        <Txt size={15} weight="800">
          Profile
        </Txt>
        <Input label="Name" value={name} onChangeText={setName} />
        <Input label="Email" value={user?.email} editable={false} style={{ color: C.muted }} />
        <Input label="City" value={city} onChangeText={setCity} />
        <Button title="Save profile" onPress={saveProfile} loading={busy === 'p'} />
      </Card>
      <Card style={{ gap: 12 }}>
        <Txt size={15} weight="800">
          Change password
        </Txt>
        <Input label="Current password" value={cur} onChangeText={setCur} secureTextEntry />
        <Input label="New password" value={next} onChangeText={setNext} secureTextEntry />
        <Button title="Update password" variant="outline" onPress={changePassword} loading={busy === 'w'} />
      </Card>
      <Button
        title="Sign out"
        variant="danger"
        icon="log-out"
        size="lg"
        onPress={() => Alert.alert('Sign out', 'Do you want to sign out?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: logout }])}
      />
    </Screen>
  );
}
