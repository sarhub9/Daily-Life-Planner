import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import type { AppNotification } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNEL = 'reminders';
/** Local notifications are only scheduled for things due within this window (OS limits pending count). */
const MAX_LOCAL = 40;

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#f58a07',
  });
}

export type PushStatus = 'granted' | 'denied' | 'undetermined';

export async function getPermissionStatus(): Promise<PushStatus> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

/** Asks the OS for permission (no-op when already decided). */
export async function requestPermission(): Promise<PushStatus> {
  await ensureChannel();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return 'granted';
  if (!cur.canAskAgain) return 'denied';
  const next = await Notifications.requestPermissionsAsync();
  return next.granted ? 'granted' : 'denied';
}

/** Registers this device's Expo push token with the API so the server can reach it. */
export async function registerPushToken(): Promise<boolean> {
  try {
    if (!Device.isDevice) return false;
    if ((await requestPermission()) !== 'granted') return false;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api('/api/notifications/push-token', {
      method: 'POST',
      json: { token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID', deviceId: Device.modelName ?? undefined },
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestNotification() {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Test notification', body: 'Alerts are working on this device.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL },
  });
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
function inQuiet(d: Date, from: string, to: string) {
  const t = d.getHours() * 60 + d.getMinutes();
  const a = toMin(from);
  const b = toMin(to);
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

export interface LocalPrefs {
  local: boolean;
  quiet: boolean;
  quietFrom: string;
  quietTo: string;
}

/** Cancels everything and re-schedules on-device alerts for upcoming reminders (works offline / app closed). */
export async function syncLocalReminders(items: AppNotification[], prefs: LocalPrefs) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!prefs.local) return;
    if ((await getPermissionStatus()) !== 'granted') return;
    await ensureChannel();
    const now = Date.now();
    const upcoming = items
      .map((n) => {
        const at = n.snoozedUntil && new Date(n.snoozedUntil).getTime() > now ? n.snoozedUntil : n.scheduledFor;
        return { n, at: at ? new Date(at) : null };
      })
      .filter((x): x is { n: AppNotification; at: Date } => !!x.at && x.at.getTime() > now + 2000)
      .filter((x) => !(prefs.quiet && inQuiet(x.at, prefs.quietFrom, prefs.quietTo)))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, MAX_LOCAL);
    for (const { n, at } of upcoming) {
      await Notifications.scheduleNotificationAsync({
        content: { title: n.title, body: n.body, data: { id: n.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  } catch {
    /* scheduling is best-effort */
  }
}
