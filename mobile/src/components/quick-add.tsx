import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Input, Select, Sheet, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh } from '@/lib/data';
import { addDays, fmtHour, fmtLong, startOfDay } from '@/lib/date';
import { useAuth } from '@/lib/auth';
import { calendarDateKey, localDateTimeInZoneToUtc, resolveTimeZone } from '@/lib/timezone';
import { C } from '@/theme';

const kinds: { id: 'task' | 'event' | 'note' | 'reminder'; label: string; icon: IconName }[] = [
  { id: 'task', label: 'Task', icon: 'list' },
  { id: 'event', label: 'Event', icon: 'calendar' },
  { id: 'note', label: 'Note', icon: 'edit-3' },
  { id: 'reminder', label: 'Reminder', icon: 'bell' },
];

const categories = ['Work', 'Personal', 'Health', 'Learning', 'Finance', 'Home'];
const folders = ['Personal', 'Work', 'Journal'];
const eventTypes = [
  { value: 'meeting', label: 'Meeting' },
  { value: 'focus', label: 'Focus' },
  { value: 'personal', label: 'Personal' },
  { value: 'appointment', label: 'Appointment' },
  { value: 'block', label: 'Time block' },
];
const dayCounts = [1, 2, 3, 5, 7, 14, 30, 60];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const times = Array.from({ length: 48 }, (_, i) => i / 2);
const hhmm = (h: number) => `${pad(Math.floor(h))}:${h % 1 ? '30' : '00'}`;

export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<(typeof kinds)[number]['id']>('task');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState('medium');
  const [eventDate, setEventDate] = useState(ymd(new Date()));
  const [start, setStart] = useState(9);
  const [end, setEnd] = useState(10);
  const [category, setCategory] = useState('Work');
  const [folder, setFolder] = useState('Personal');
  const [eventType, setEventType] = useState('meeting');
  const [remMode, setRemMode] = useState<'date' | 'daily'>('date');
  const [remDate, setRemDate] = useState(ymd(new Date()));
  const [remTime, setRemTime] = useState(9);
  const [remDays, setRemDays] = useState(7);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const { user } = useAuth();

  const dateOptions = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const d = addDays(startOfDay(new Date()), i);
        return { value: ymd(d), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtLong(d) };
      }),
    [],
  );

  const close = () => {
    setTitle('');
    setDue('');
    setPriority('medium');
    setCategory('Work');
    setFolder('Personal');
    setEventType('meeting');
    setRemMode('date');
    setRemDate(ymd(new Date()));
    setRemTime(9);
    setRemDays(7);
    onClose();
  };

  const create = async () => {
    if (!title.trim() || lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      const t = title.trim();
      if (kind === 'task') {
        await api('/api/tasks', {
          method: 'POST',
          json: { title: t, priority, category, ...(due ? { dueDate: new Date(`${due}T17:00:00`).toISOString() } : { dueOffset: 0 }) },
        });
      } else if (kind === 'event') {
        // Build instants in the user's profile timezone so the calendar shows the chosen time.
        const tz = resolveTimeZone(user?.timezone);
        const base = eventDate || calendarDateKey(new Date(), tz);
        const toInstant = (h: number) => localDateTimeInZoneToUtc(base, Math.floor(h), h % 1 ? 30 : 0, tz).toISOString();
        await api('/api/events', {
          method: 'POST',
          json: { title: t, startAt: toInstant(start), endAt: toInstant(Math.max(end, start + 0.5)), type: eventType },
        });
      } else if (kind === 'note') {
        await api('/api/notes', { method: 'POST', json: { title: t, kind: 'note', folder } });
      } else {
        const total = remMode === 'daily' ? dayCounts.includes(remDays) ? remDays : 7 : 1;
        const [y, mo, d] = remDate.split('-').map(Number);
        for (let i = 0; i < total; i++) {
          const at = new Date(y, mo - 1, d + i, Math.floor(remTime), remTime % 1 ? 30 : 0, 0);
          await api('/api/notifications', {
            method: 'POST',
            json: {
              title: t,
              body: total > 1 ? `Daily reminder · day ${i + 1} of ${total}` : 'Reminder',
              kind: 'reminder',
              scheduledFor: at.toISOString(),
            },
          });
        }
      }
      emitRefresh();
    } catch {
      // keep UX same as web: close either way
    } finally {
      lock.current = false;
      setSaving(false);
      close();
    }
  };

  const dueOptions = [{ value: '', label: 'No date' }, ...dateOptions];
  const timeOptions = times.map((h) => ({ value: h, label: fmtHour(h) }));

  return (
    <Sheet open={open} onClose={close} title="Quick add">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {kinds.map((k) => {
          const on = kind === k.id;
          const inner = (
            <>
              <Feather name={k.icon} size={18} color={on ? C.ink : C.ink2} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: on ? C.ink : C.ink2 }}>{k.label}</Text>
            </>
          );
          return (
            <Pressable key={k.id} onPress={() => setKind(k.id)} style={{ flex: 1 }}>
              {on ? (
                <LinearGradient colors={['#ffd98a', '#ffb84d']} style={tile}>
                  {inner}
                </LinearGradient>
              ) : (
                <View style={[tile, { borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' }]}>{inner}</View>
              )}
            </Pressable>
          );
        })}
      </View>

      <Input label="Title" value={title} onChangeText={setTitle} placeholder={`What's the ${kind}?`} />

      {kind === 'task' && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Select label="Due date" value={due} onChange={setDue} options={dueOptions} />
            <Select
              label="Priority"
              value={priority}
              onChange={setPriority}
              options={[
                { value: 'urgent', label: 'Urgent' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
            />
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Select label="Category" value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: c }))} />
          </View>
        </>
      )}

      {kind === 'note' && (
        <View style={{ flexDirection: 'row' }}>
          <Select label="Folder" value={folder} onChange={setFolder} options={folders.map((f) => ({ value: f, label: f }))} />
        </View>
      )}

      {kind === 'reminder' && (
        <>
          <View style={{ flexDirection: 'row' }}>
            <Select
              label="Remind me"
              value={remMode}
              onChange={(v) => setRemMode(v as 'date' | 'daily')}
              options={[
                { value: 'date', label: 'Once, on a specific date' },
                { value: 'daily', label: 'Every day for some days' },
              ]}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Select label={remMode === 'daily' ? 'Starting from' : 'Date'} value={remDate} onChange={setRemDate} options={dateOptions} />
            <Select label="Time" value={remTime} onChange={setRemTime} options={timeOptions} />
          </View>
          {remMode === 'daily' && (
            <View style={{ flexDirection: 'row' }}>
              <Select label="For how many days?" value={remDays} onChange={setRemDays} options={dayCounts.map((n) => ({ value: n, label: `${n} day${n > 1 ? 's' : ''}` }))} />
            </View>
          )}
        </>
      )}

      {kind === 'event' && (
        <>
          <View style={{ flexDirection: 'row' }}>
            <Select label="Category" value={eventType} onChange={setEventType} options={eventTypes} />
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Select label="Date" value={eventDate} onChange={setEventDate} options={dateOptions} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Select label="Start" value={start} onChange={setStart} options={timeOptions} />
            <Select label="End" value={end} onChange={setEnd} options={timeOptions} />
          </View>
        </>
      )}

      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Button title="Cancel" variant="ghost" onPress={close} />
        <Button title={saving ? 'Saving...' : `Create ${kind}`} onPress={create} disabled={!title.trim() || saving} />
      </View>
    </Sheet>
  );
}

const tile = { alignItems: 'center', gap: 5, paddingVertical: 11, borderRadius: 16 } as const;
