import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Blink, useHighlightId } from '@/components/blink';
import { NotesSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, IconBtn, Input, Screen, Select, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { emitRefresh, useFetch } from '@/lib/data';
import type { Note } from '@/lib/types';
import { C } from '@/theme';

const moods = ['😞', '😕', '😐', '🙂', '😄'];
const folders = ['All notes', 'Work', 'Personal', 'Journal'];

interface Payload {
  notes: Note[];
  taskOptions?: Array<{ id: string; title: string }>;
}

function Chip({ label, on, onPress, count, dark }: { label: string; on: boolean; onPress: () => void; count?: number; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: dark ? 12 : 14,
        paddingVertical: dark ? 6 : 8,
        borderRadius: 99,
        borderWidth: 1,
        borderColor: on ? (dark ? C.ink : C.amber400) : C.line,
        backgroundColor: on ? (dark ? C.ink : '#ffd98a') : '#fff',
      }}
    >
      <Txt size={dark ? 12 : 13} weight="700" color={on && dark ? '#fff' : C.ink2}>
        {label}
      </Txt>
      {count !== undefined && (
        <Txt size={11} color={C.muted}>
          {count}
        </Txt>
      )}
    </Pressable>
  );
}

/** Body editor keeps its own text state so the caret never jumps while auto-saving. */
function Body({ note, onChange }: { note: Note; onChange: (text: string) => void }) {
  const [text, setText] = useState(note.body);
  const sel = useRef({ start: note.body.length, end: note.body.length });
  const insert = (prefix: string) => {
    const at = sel.current.start;
    const before = text.slice(0, at);
    const lineStart = before.lastIndexOf('\n') + 1;
    const next = text.slice(0, lineStart) + prefix + text.slice(lineStart);
    setText(next);
    onChange(next);
  };
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 8 }}>
        <IconBtn icon="list" size={34} label="Bulleted list" onPress={() => insert('• ')} />
        <IconBtn icon="hash" size={34} label="Numbered list" onPress={() => insert('1. ')} />
        <IconBtn icon="check-square" size={34} label="Checklist item" onPress={() => insert('☐ ')} />
      </View>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(v);
          onChange(v);
        }}
        onSelectionChange={(e) => (sel.current = e.nativeEvent.selection)}
        multiline
        placeholder="Write something…"
        placeholderTextColor="#b3a998"
        textAlignVertical="top"
        style={{ minHeight: 220, fontSize: 14.5, lineHeight: 22, color: C.ink, paddingVertical: 4 }}
      />
    </>
  );
}

export default function Notes() {
  const { data, loading, refreshing, refresh, setData } = useFetch<Payload>('/api/notes');
  const params = useLocalSearchParams<{ q?: string }>();
  const highlight = useHighlightId();
  const [folder, setFolder] = useState('All notes');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [activeId, setActiveId] = useState('');
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (params.q) setQ(String(params.q));
  }, [params.q]);

  const notes = useMemo(() => data?.notes ?? [], [data]);
  const tasks = data?.taskOptions ?? [];
  const allTags = useMemo(() => Array.from(new Set(notes.flatMap((n) => n.tags))).sort(), [notes]);

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return notes
      .filter((n) => {
        if (folder !== 'All notes' && n.folder !== folder) return false;
        if (tag && !n.tags.includes(tag)) return false;
        if (!words.length) return true;
        const hay = (n.title + ' ' + n.body + ' ' + n.tags.join(' ')).toLowerCase();
        return hay.includes(q.toLowerCase()) || words.some((w) => hay.includes(w));
      })
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  }, [notes, folder, tag, q]);

  const active = notes.find((n) => n.id === activeId);

  const update = (patch: Partial<Note>) => {
    if (!active || creating) return;
    const id = active.id;
    setData((d) => d && { ...d, notes: d.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      api(`/api/notes/${id}`, { method: 'PATCH', json: patch }).catch(() => emitRefresh());
    }, 350);
  };

  const create = async (kind: Note['kind']) => {
    if (creating) return;
    setCreating(true);
    try {
      const payload = {
        title: kind === 'journal' ? "Today's reflection" : 'Untitled note',
        body: '',
        folder: kind === 'journal' ? 'Journal' : folder === 'All notes' ? 'Personal' : folder,
        tags: [] as string[],
        kind,
        mood: kind === 'journal' ? 3 : undefined,
      };
      const res = await api<{ note: Note }>('/api/notes', { method: 'POST', json: payload });
      if (res?.note) {
        setData((d) => d && { ...d, notes: [res.note, ...d.notes] });
        setActiveId(res.note.id);
        setEditing(true);
      }
    } catch (e) {
      Alert.alert('Could not create', (e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const remove = (n: Note) =>
    confirmDelete('note', n.title || 'This note', async () => {
      setData((d) => d && { ...d, notes: d.notes.filter((x) => x.id !== n.id) });
      setActiveId('');
      setEditing(false);
      await api(`/api/notes/${n.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
    });

  // ---------- editor ----------
  if (editing && active) {
    const tagPool = Array.from(new Set([...allTags, ...active.tags])).sort();
    return (
      <>
        <Screen
          title={active.kind === 'journal' ? 'Journal entry' : 'Note'}
          subtitle={`Edited ${active.updated}`}
          back={() => {
            setEditing(false);
          }}
          refreshing={refreshing}
          onRefresh={refresh}
          action={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <IconBtn icon="bookmark" active={!!active.pinned} label={active.pinned ? 'Unpin' : 'Pin'} onPress={() => update({ pinned: !active.pinned })} />
              <IconBtn icon="trash-2" danger label="Delete note" onPress={() => remove(active)} />
            </View>
          }
        >
          <Card style={{ gap: 12, padding: 16 }} key={active.id}>
            <TextInput
              value={active.title}
              onChangeText={(v) => update({ title: v })}
              placeholder="Title"
              placeholderTextColor="#b3a998"
              style={{ fontSize: 22, fontWeight: '800', color: C.ink, padding: 0 }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Select label="Folder" value={active.folder} onChange={(v) => update({ folder: v })} options={folders.slice(1).map((f) => ({ value: f, label: f }))} />
              <Select
                label="Link to task"
                value={active.linkedTask ?? ''}
                onChange={(v) => update({ linkedTask: v || undefined })}
                options={[{ value: '', label: 'None' }, ...tasks.map((t) => ({ value: t.title, label: t.title }))]}
              />
            </View>
            {!!active.linkedTask && <Badge label={active.linkedTask} icon="link" bg="#f1eeea" fg={C.ink2} />}

            {active.kind === 'journal' && (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, backgroundColor: 'rgba(255,236,194,.6)', borderRadius: 16, padding: 10 }}>
                <Txt size={12} weight="800" color={C.ink2} style={{ marginRight: 4 }}>
                  How are you feeling?
                </Txt>
                {moods.map((m, i) => (
                  <Pressable
                    key={m}
                    accessibilityLabel={`Mood ${i + 1} of 5`}
                    onPress={() => update({ mood: (i + 1) as Note['mood'] })}
                    style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: active.mood === i + 1 ? '#ffd98a' : 'transparent' }}
                  >
                    <Txt size={20}>{m}</Txt>
                  </Pressable>
                ))}
              </View>
            )}

            <Body key={active.id} note={active} onChange={(text) => update({ body: text, excerpt: text.slice(0, 120), updated: 'Just now' })} />

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {active.tags.map((t) => (
                <Pressable
                  key={t}
                  onPress={() => update({ tags: active.tags.filter((x) => x !== t) })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#fff' }}
                >
                  <Txt size={12} weight="700" color={C.ink2}>
                    #{t}
                  </Txt>
                  <Feather name="x" size={12} color={C.muted} />
                </Pressable>
              ))}
              <Pressable
                onPress={() => {
                  setTagDraft('');
                  setTagOpen(true);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderStyle: 'dashed', borderColor: C.amber600, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 }}
              >
                <Feather name="tag" size={13} color={C.amber700} />
                <Txt size={12} weight="700" color={C.amber700}>
                  {active.tags.length ? 'Tags' : 'Add tags'}
                </Txt>
              </Pressable>
            </View>
          </Card>
        </Screen>

        <Sheet open={tagOpen} onClose={() => setTagOpen(false)} title="Tags">
          <View style={{ gap: 6 }}>
            <Txt size={12.5} weight="700" color={C.ink2}>
              New tag
            </Txt>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Input
                  value={tagDraft}
                  onChangeText={setTagDraft}
                  placeholder="Type a tag"
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    const t = tagDraft.trim().replace(/^#/, '').toLowerCase();
                    if (!t) return;
                    if (!active.tags.includes(t)) update({ tags: [...active.tags, t] });
                    setTagDraft('');
                  }}
                />
              </View>
              <Button
                title="Add"
                icon="plus"
                size="sm"
                disabled={!tagDraft.trim()}
                onPress={() => {
                  const t = tagDraft.trim().replace(/^#/, '').toLowerCase();
                  if (!t) return;
                  if (!active.tags.includes(t)) update({ tags: [...active.tags, t] });
                  setTagDraft('');
                }}
              />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Txt size={12.5} weight="700" color={C.ink2}>
              Your tags — tap to add or remove
            </Txt>
            {tagPool.length === 0 ? (
              <Txt size={13} color={C.muted}>
                No tags yet. Create your first one above.
              </Txt>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {tagPool.map((t) => {
                  const on = active.tags.includes(t);
                  return <Chip key={t} dark label={`#${t}`} on={on} onPress={() => update({ tags: on ? active.tags.filter((x) => x !== t) : [...active.tags, t] })} />;
                })}
              </View>
            )}
          </View>
          <Button title="Done" onPress={() => setTagOpen(false)} />
        </Sheet>
      </>
    );
  }

  // ---------- list ----------
  return (
    <Screen
      title="Notes & Journal"
      subtitle="Quick notes, reflections and mood tracking"
      refreshing={refreshing}
      onRefresh={refresh}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="New journal entry" variant="outline" icon="book-open" size="sm" onPress={() => create('journal')} loading={creating} style={{ flex: 1 }} />
        <Button title="New note" icon="plus" size="sm" onPress={() => create('note')} loading={creating} style={{ flex: 1 }} />
      </View>

      {loading ? (
        <NotesSkeleton />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16 }}>
            <View style={{ width: 8 }} />
            {folders.map((f) => (
              <Chip key={f} label={f} on={folder === f} onPress={() => setFolder(f)} count={f === 'All notes' ? notes.length : notes.filter((n) => n.folder === f).length} />
            ))}
            <View style={{ width: 8 }} />
          </ScrollView>
          {allTags.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginHorizontal: -16 }}>
              <View style={{ width: 10 }} />
              {allTags.map((t) => (
                <Chip key={t} dark label={`#${t}`} on={tag === t} onPress={() => setTag(tag === t ? null : t)} />
              ))}
              <View style={{ width: 10 }} />
            </ScrollView>
          )}
          <Input value={q} onChangeText={setQ} placeholder="Search notes…" style={{ borderRadius: 99 }} />

          <View style={{ gap: 10 }}>
            {filtered.map((n) => (
              <Blink key={n.id} on={highlight === n.id}>
                <Card
                  onPress={() => {
                    setActiveId(n.id);
                    setEditing(true);
                  }}
                  style={{ padding: 14, borderRadius: 18, gap: 4 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Txt size={14} weight="800" numberOfLines={1} style={{ flex: 1 }}>
                      {n.title}
                    </Txt>
                    {n.pinned && <Feather name="bookmark" size={15} color={C.amber600} />}
                    {n.mood ? <Txt size={17}>{moods[n.mood - 1]}</Txt> : null}
                  </View>
                  <Txt size={12.5} color={C.muted} numberOfLines={2}>
                    {n.excerpt || 'Empty note'}
                  </Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                    <Badge label={n.kind === 'journal' ? 'Journal' : n.folder} icon={n.kind === 'journal' ? 'book-open' : 'file-text'} bg="#f1eeea" fg={C.ink2} />
                    <Txt size={11.5} color={C.muted}>
                      {n.updated}
                    </Txt>
                  </View>
                </Card>
              </Blink>
            ))}
            {filtered.length === 0 && (
              <Card style={{ alignItems: 'center', padding: 28 }}>
                <Txt size={13.5} color={C.muted}>
                  No notes found.
                </Txt>
              </Card>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
