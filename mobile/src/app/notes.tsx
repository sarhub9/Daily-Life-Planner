import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Badge, Button, Card, Chips, Empty, FAB, Input, Loading, Screen, Segmented, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import type { Note } from '@/lib/types';
import { C } from '@/theme';

const moods = ['😞', '😕', '😐', '🙂', '😄'];

export default function Notes() {
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<{ notes: Note[] }>('/api/notes');
  const [kind, setKind] = useState<'all' | 'note' | 'journal'>('all');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Partial<Note> | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(
    () =>
      (data?.notes ?? [])
        .filter((n) => (kind === 'all' || n.kind === kind) && (n.title + n.body).toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)),
    [data, kind, q],
  );

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      const body = {
        title: edit.title?.trim() || 'Untitled note',
        body: edit.body ?? '',
        excerpt: (edit.body ?? '').slice(0, 120),
        kind: edit.kind ?? 'note',
        mood: edit.kind === 'journal' ? edit.mood ?? 3 : null,
        pinned: !!edit.pinned,
      };
      if (edit.id) await api(`/api/notes/${edit.id}`, { method: 'PATCH', json: body });
      else await api('/api/notes', { method: 'POST', json: body });
      setEdit(null);
      emitRefresh();
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = (n: Partial<Note>) =>
    Alert.alert('Delete note', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setEdit(null);
          setData((d) => d && { notes: d.notes.filter((x) => x.id !== n.id) });
          await api(`/api/notes/${n.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
        },
      },
    ]);

  return (
    <>
      <Screen title="Notes" subtitle="Notes & journal" back={() => router.back()} refreshing={refreshing} onRefresh={refresh}>
        <Input value={q} onChangeText={setQ} placeholder="Search notes…" />
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'all', label: 'All' },
            { value: 'note', label: 'Notes' },
            { value: 'journal', label: 'Journal' },
          ]}
        />
        {loading && <Loading />}
        {!loading && list.length === 0 && <Empty text="No notes yet." />}
        <View style={{ gap: 10 }}>
          {list.map((n) => (
            <Card key={n.id} onPress={() => setEdit(n)} style={{ padding: 12, borderRadius: 18, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {n.pinned && <Feather name="bookmark" size={14} color={C.amber600} />}
                <Txt size={14} weight="800" numberOfLines={1} style={{ flex: 1 }}>
                  {n.title}
                </Txt>
                {n.kind === 'journal' && <Badge label={n.mood ? moods[n.mood - 1] : 'Journal'} bg="#efe6fb" fg="#6b3fc4" />}
              </View>
              <Txt size={12.5} color={C.ink2} numberOfLines={2}>
                {n.excerpt || n.body}
              </Txt>
              <Txt size={11} color={C.muted}>
                {n.folder} • {n.updated}
              </Txt>
            </Card>
          ))}
        </View>
      </Screen>
      <FAB onPress={() => setEdit({ title: '', body: '', kind: 'note', mood: 3 })} />
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit note' : 'New note'}>
        {edit && (
          <>
            <Chips
              value={edit.kind ?? 'note'}
              onChange={(v) => setEdit({ ...edit, kind: v })}
              options={[
                { value: 'note', label: 'Note' },
                { value: 'journal', label: 'Journal' },
              ]}
            />
            <Input label="Title" value={edit.title} onChangeText={(v) => setEdit({ ...edit, title: v })} placeholder="Title" />
            <Input label="Body" value={edit.body} onChangeText={(v) => setEdit({ ...edit, body: v })} multiline style={{ minHeight: 140 }} placeholder="Write something…" />
            {edit.kind === 'journal' && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {moods.map((m, i) => (
                  <Pressable
                    key={m}
                    onPress={() => setEdit({ ...edit, mood: (i + 1) as Note['mood'] })}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: edit.mood === i + 1 ? '#ffe3b3' : C.rowBg,
                    }}
                  >
                    <Txt size={22}>{m}</Txt>
                  </Pressable>
                ))}
              </View>
            )}
            <Chips
              value={edit.pinned ? 'yes' : 'no'}
              onChange={(v) => setEdit({ ...edit, pinned: v === 'yes' })}
              label="Pinned"
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Pin to top' },
              ]}
            />
            <Button title="Save" size="lg" onPress={save} loading={busy} />
            {edit.id && <Button title="Delete" variant="danger" icon="trash-2" onPress={() => remove(edit)} />}
          </>
        )}
      </Sheet>
    </>
  );
}
