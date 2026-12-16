import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { getCached, useFetch } from '@/lib/data';
import { useVisibleNotifications } from '@/lib/notifications';
import { searchMatch, type SearchResult } from '@/lib/search';
import type { AppNotification, CalendarEvent, Goal, Habit, Note, Task } from '@/lib/types';
import { C, shadow } from '@/theme';

const BAR = 44;

const typeLabel: Record<SearchResult['type'], string> = { task: 'Task', note: 'Note', event: 'Event', goal: 'Goal', habit: 'Habit' };

function localSearch(q: string): SearchResult[] {
  const out: SearchResult[] = [];
  const push = (r: SearchResult) => out.filter((x) => x.type === r.type).length < 5 && out.push(r);
  for (const t of getCached<{ tasks: Task[] }>('/api/tasks')?.tasks ?? [])
    if (searchMatch(q, [t.title, t.description, t.category, ...t.tags])) push({ type: 'task', id: t.id, title: t.title, subtitle: `${t.category} · ${t.status}` });
  for (const n of getCached<{ notes: Note[] }>('/api/notes')?.notes ?? [])
    if (searchMatch(q, [n.title, n.body, n.folder, ...n.tags])) push({ type: 'note', id: n.id, title: n.title, subtitle: n.folder });
  for (const e of getCached<{ events: CalendarEvent[] }>('/api/events')?.events ?? [])
    if (searchMatch(q, [e.title, e.description, e.location, e.type])) push({ type: 'event', id: e.id, title: e.title, subtitle: e.type });
  for (const g of getCached<{ goals: Goal[] }>('/api/goals')?.goals ?? [])
    if (searchMatch(q, [g.title, g.category])) push({ type: 'goal', id: g.id, title: g.title, subtitle: g.category });
  for (const h of getCached<{ habits: Habit[] }>('/api/habits')?.habits ?? [])
    if (searchMatch(q, [h.name, h.frequency])) push({ type: 'habit', id: h.id, title: h.name, subtitle: h.frequency });
  return out.slice(0, 12);
}

export function routeFor(r: SearchResult, q: string): Href {
  const params = { highlight: r.id, ht: String(Date.now()), q };
  switch (r.type) {
    case 'task':
      return { pathname: '/tasks', params };
    case 'note':
      return { pathname: '/notes', params };
    case 'event':
      return { pathname: '/calendar', params };
    case 'goal':
      return { pathname: '/goals', params };
    default:
      return { pathname: '/habits', params };
  }
}

/** Search box + notification bell pinned to the top of every screen (same as the web app's mobile header). */
export function TopBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { data } = useFetch<{ notifications: AppNotification[] }>('/api/notifications');
  const unread = useVisibleNotifications(data?.notifications ?? []).filter((n) => n.unread).length;
  const term = q.trim();
  const searching = focused || term.length > 0;
  const top = insets.top + 8;

  useEffect(() => {
    if (!term) {
      setResults([]);
      setBusy(false);
      return;
    }
    setResults(localSearch(term)); // instant, from what's already loaded
    let active = true;
    setBusy(true);
    const t = setTimeout(() => {
      api<{ results: SearchResult[] }>(`/api/search?q=${encodeURIComponent(term)}`)
        .then((d) => active && setResults(d.results))
        .catch(() => undefined)
        .finally(() => active && setBusy(false));
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [term]);

  const close = () => {
    setQ('');
    setFocused(false);
    input.current?.blur();
    Keyboard.dismiss();
  };
  const open = (r: SearchResult) => {
    const href = routeFor(r, term);
    close();
    router.navigate(href);
  };

  return (
    <>
      {/* reserves the bar's height in the normal flow */}
      <View style={{ height: top + BAR + 8 }} />
      <View
        style={[
          { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 50, backgroundColor: C.pageBg },
          searching ? { bottom: 0 } : null,
        ]}
      >
        <View style={{ paddingTop: top, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[s.search, shadow, { shadowOpacity: 0.1 }]}>
            <Feather name="search" size={18} color={C.ink2} />
            <TextInput
              ref={input}
              value={q}
              onChangeText={setQ}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Search tasks, notes..."
              placeholderTextColor={C.muted}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              style={s.input}
            />
            {busy ? <ActivityIndicator size="small" color={C.amber500} /> : null}
            {searching && (
              <Pressable onPress={close} hitSlop={8}>
                <Feather name="x" size={18} color={C.muted} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => router.navigate('/notifications' as Href)} style={[s.bell, shadow, { shadowOpacity: 0.1 }]} accessibilityLabel="Notifications">
            <Feather name="bell" size={21} color={C.ink2} />
            {unread > 0 && <View style={s.dot} />}
          </Pressable>
        </View>
        {searching && (
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 8 }}>
            {term === '' && <Text style={s.hint}>Type to search tasks, notes, events, goals and habits.</Text>}
            {term !== '' && !busy && results.length === 0 && <Text style={s.hint}>No matches found.</Text>}
            {results.map((r) => (
              <Pressable key={`${r.type}-${r.id}`} onPress={() => open(r)} style={s.row}>
                <View style={s.tag}>
                  <Text style={s.tagText}>{typeLabel[r.type]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: C.ink }}>
                    {r.title}
                  </Text>
                  {r.subtitle ? (
                    <Text numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>
                      {r.subtitle}
                    </Text>
                  ) : null}
                </View>
                <Feather name="chevron-right" size={16} color={C.muted} />
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  search: {
    flex: 1,
    height: BAR,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
  },
  input: { flex: 1, fontSize: 14, color: C.ink, paddingVertical: 0 },
  bell: {
    width: BAR,
    height: BAR,
    borderRadius: BAR / 2,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { position: 'absolute', top: 10, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: '#ef4444', borderWidth: 2, borderColor: '#fff' },
  hint: { textAlign: 'center', color: C.muted, fontSize: 13.5, paddingVertical: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
  },
  tag: { backgroundColor: '#fde4b8', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontSize: 10, fontWeight: '800', color: '#8a4b00', textTransform: 'uppercase', letterSpacing: 0.5 },
});
