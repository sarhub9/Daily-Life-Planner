import { useUser } from '@clerk/expo';
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { TimeField } from '@/components/date-field';
import { Button, Card, Input, Screen, Select, Toggle, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { clerkMessage } from '@/lib/clerk-error';
import { emitRefresh, useFetch } from '@/lib/data';
import { getPermissionStatus, registerPushToken, requestPermission, sendTestNotification, syncLocalReminders, type PushStatus } from '@/lib/push';
import type { AppNotification } from '@/lib/types';
import { C } from '@/theme';

type Prefs = {
  push: boolean;
  email: boolean;
  local: boolean;
  tasks: boolean;
  habits: boolean;
  events: boolean;
  digest: boolean;
  quiet: boolean;
  quietFrom: string;
  quietTo: string;
  defaultSnoozeMinutes: number;
};
type Payload = { notifications: AppNotification[]; preferences: Prefs };
type BoolKey = 'push' | 'email' | 'local' | 'tasks' | 'habits' | 'events' | 'digest' | 'quiet';

const defaults: Prefs = {
  push: true,
  email: true,
  local: true,
  tasks: true,
  habits: true,
  events: true,
  digest: false,
  quiet: true,
  quietFrom: '22:00',
  quietTo: '07:00',
  defaultSnoozeMinutes: 10,
};

const toHours = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) + ((m || 0) >= 30 ? 0.5 : 0);
};
const toHHMM = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;

function Row({ title, hint, value, onChange, test }: { title: string; hint?: string; value: boolean; onChange: (v: boolean) => void; test?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="700">
          {title}
        </Txt>
        {hint ? (
          <Txt size={12} color={C.muted}>
            {hint}
          </Txt>
        ) : null}
      </View>
      {test ? <Button title="Test" size="sm" variant="outline" onPress={test} /> : <Toggle value={value} onChange={onChange} label={title} />}
    </View>
  );
}

export default function Settings() {
  const { user, refreshUser, logout } = useAuth();
  const { user: clerkUser } = useUser();
  const [name, setName] = useState(user?.name ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState<'p' | 'w' | null>(null);
  const { data, setData } = useFetch<Payload>('/api/notifications');
  const prefs = data?.preferences ?? defaults;

  const patch = (change: Partial<Prefs>) => {
    setData((d) => d && { ...d, preferences: { ...d.preferences, ...change } });
    api('/api/notifications/preferences', { method: 'PATCH', json: change }).catch(() => emitRefresh());
  };
  const [perm, setPerm] = useState<PushStatus>('undetermined');
  useEffect(() => {
    getPermissionStatus().then(setPerm).catch(() => undefined);
  }, []);

  // keep on-device alerts in step with the reminders list and preferences
  const items = data?.notifications;
  useEffect(() => {
    if (items) void syncLocalReminders(items, prefs);
  }, [items, prefs.local, prefs.quiet, prefs.quietFrom, prefs.quietTo]); // eslint-disable-line react-hooks/exhaustive-deps

  const turnOn = async (key: 'push' | 'local') => {
    const status = await requestPermission();
    setPerm(status);
    if (status !== 'granted') {
      Alert.alert('Notifications are blocked', 'Allow notifications for this app in your phone settings, then try again.');
      return false;
    }
    if (key === 'push') await registerPushToken();
    return true;
  };
  const channel = (key: 'push' | 'local') => async (v: boolean) => {
    if (v && !(await turnOn(key))) return;
    patch({ [key]: v });
  };
  const bool = (k: BoolKey) => (v: boolean) => patch({ [k]: v });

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
    <Screen title="Settings" subtitle="Profile, reminders and notifications">
      <Card style={{ gap: 12 }}>
        <Txt size={15} weight="800">
          Profile
        </Txt>
        <Input label="Name" value={name} onChangeText={setName} />
        <Input label="Email" value={user?.email} editable={false} style={{ color: C.muted }} />
        <Input label="City" value={city} onChangeText={setCity} />
        <Button title="Save profile" onPress={saveProfile} loading={busy === 'p'} />
      </Card>

      <Card style={{ gap: 16 }}>
        <View>
          <Txt size={15} weight="800">
            Channels
          </Txt>
          <Txt size={12} color={C.muted}>
            How reminders reach you
          </Txt>
        </View>
        <Row title="Push notifications" hint="Alerts from the server on this phone" value={prefs.push} onChange={channel('push')} />
        <Row title="Email" hint="Daily summaries and alerts" value={prefs.email} onChange={bool('email')} />
        <Row title="Local reminders" hint="Works offline on mobile" value={prefs.local} onChange={channel('local')} />
        <Row title={perm === 'granted' ? 'Phone permission: allowed' : 'Phone permission: not allowed'} hint="Send a test alert to check it works" value={false} onChange={() => undefined} test={() => sendTestNotification().catch(() => Alert.alert('Could not send', 'Allow notifications first.'))} />
      </Card>

      <Card style={{ gap: 16 }}>
        <Txt size={15} weight="800">
          Remind me about
        </Txt>
        <Row title="Task deadlines" value={prefs.tasks} onChange={bool('tasks')} />
        <Row title="Habit reminders" value={prefs.habits} onChange={bool('habits')} />
        <Row title="Upcoming events" value={prefs.events} onChange={bool('events')} />
        <Row title="Weekly digest" value={prefs.digest} onChange={bool('digest')} />
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Feather name="moon" size={18} color="#7c5cd6" />
            <Txt size={15} weight="800">
              Quiet hours
            </Txt>
          </View>
          <Toggle value={prefs.quiet} onChange={bool('quiet')} label="Quiet hours" />
        </View>
        <View style={{ opacity: prefs.quiet ? 1 : 0.4 }} pointerEvents={prefs.quiet ? 'auto' : 'none'}>
          <View style={{ gap: 10 }}>
            <TimeField label="From" value={toHours(prefs.quietFrom)} onChange={(h) => patch({ quietFrom: toHHMM(h) })} />
            <TimeField label="To" value={toHours(prefs.quietTo)} onChange={(h) => patch({ quietTo: toHHMM(h) })} />
          </View>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Select
            label="Default snooze"
            value={prefs.defaultSnoozeMinutes}
            onChange={(v) => patch({ defaultSnoozeMinutes: v })}
            options={[
              { value: 5, label: '5 minutes' },
              { value: 10, label: '10 minutes' },
              { value: 30, label: '30 minutes' },
              { value: 60, label: '1 hour' },
            ]}
          />
        </View>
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
