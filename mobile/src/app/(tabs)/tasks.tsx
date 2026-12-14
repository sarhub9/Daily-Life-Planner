import { Feather } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Button, Card, Chips, CheckCircle, Empty, Input, Loading, PriorityBadge, Screen, Segmented, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import { dueLabel, localTask } from '@/lib/date';
import type { Priority, Task, TaskStatus } from '@/lib/types';
import { C } from '@/theme';

const filters = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To do' },
  { value: 'in-progress', label: 'Doing' },
  { value: 'done', label: 'Done' },
] as const;

export default function Tasks() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ tasks: Task[] }>('/api/tasks');
  const [filter, setFilter] = useState<'all' | TaskStatus>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Task | null>(null);

  const list = useMemo(() => {
    const t = (data?.tasks ?? []).map(localTask).filter(
      (x) => (filter === 'all' || x.status === filter) && x.title.toLowerCase().includes(q.toLowerCase()),
    );
    return t.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.dueOffset - b.dueOffset);
  }, [data, filter, q]);

  const patch = (id: string, body: Partial<Task>) => {
    setData((d) => d && { tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...body } : t)) });
    return api(`/api/tasks/${id}`, { method: 'PATCH', json: body }).catch(() => emitRefresh());
  };

  const remove = (t: Task) =>
    Alert.alert('Delete task', `Delete "${t.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setOpen(null);
          setData((d) => d && { tasks: d.tasks.filter((x) => x.id !== t.id) });
          await api(`/api/tasks/${t.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
        },
      },
    ]);

  const total = data?.tasks.length ?? 0;
  const done = data?.tasks.filter((t) => t.status === 'done').length ?? 0;

  return (
    <>
      <Screen title="Tasks" subtitle={`${done} of ${total} done`} refreshing={refreshing} onRefresh={refresh}>
        <Input value={q} onChangeText={setQ} placeholder="Search tasks…" />
        <Segmented value={filter} onChange={setFilter} options={filters.map((f) => ({ value: f.value as 'all' | TaskStatus, label: f.label }))} />
        {loading && <Loading />}
        {!loading && list.length === 0 && <Empty text="No tasks found." />}
        <View style={{ gap: 10 }}>
          {list.map((t) => (
            <Card key={t.id} onPress={() => setOpen(t)} style={{ padding: 12, borderRadius: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <CheckCircle done={t.status === 'done'} onPress={() => patch(t.id, { status: t.status === 'done' ? 'todo' : 'done' })} />
                <View style={{ flex: 1 }}>
                  <Txt
                    size={13.5}
                    weight="700"
                    numberOfLines={2}
                    style={t.status === 'done' ? { textDecorationLine: 'line-through', color: C.muted } : undefined}
                  >
                    {t.title}
                  </Txt>
                  <Txt size={11.5} color={t.dueOffset < 0 && t.status !== 'done' ? C.danger : C.muted} style={{ marginTop: 2 }}>
                    {t.category} • {dueLabel(t.dueOffset)}
                    {t.subtasks.length ? ` • ${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}` : ''}
                  </Txt>
                </View>
                <PriorityBadge priority={t.priority} />
              </View>
            </Card>
          ))}
        </View>
      </Screen>

      <Sheet open={!!open} onClose={() => setOpen(null)} title="Task">
        {open && (
          <>
            <Txt size={16} weight="800">
              {open.title}
            </Txt>
            {open.description ? <Txt size={13.5} color={C.ink2}>{open.description}</Txt> : null}
            <Chips
              label="Status"
              value={open.status}
              onChange={(v) => {
                patch(open.id, { status: v });
                setOpen({ ...open, status: v });
              }}
              options={[
                { value: 'todo', label: 'To do' },
                { value: 'in-progress', label: 'In progress' },
                { value: 'review', label: 'Review' },
                { value: 'done', label: 'Done' },
              ]}
            />
            <Chips
              label="Priority"
              value={open.priority}
              onChange={(v: Priority) => {
                patch(open.id, { priority: v });
                setOpen({ ...open, priority: v });
              }}
              options={[
                { value: 'urgent', label: 'Urgent' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Normal' },
              ]}
            />
            {open.subtasks.length > 0 && (
              <View style={{ gap: 8 }}>
                <Txt size={12.5} weight="700" color={C.ink2}>
                  Subtasks
                </Txt>
                {open.subtasks.map((s) => (
                  <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <CheckCircle
                      size={20}
                      done={s.done}
                      onPress={() => {
                        const subtasks = open.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x));
                        patch(open.id, { subtasks });
                        setOpen({ ...open, subtasks });
                      }}
                    />
                    <Txt size={13}>{s.title}</Txt>
                  </View>
                ))}
              </View>
            )}
            <Button title="Delete task" variant="danger" icon="trash-2" onPress={() => remove(open)} />
          </>
        )}
      </Sheet>
    </>
  );
}
