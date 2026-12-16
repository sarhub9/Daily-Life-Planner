import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Blink, useHighlightId } from '@/components/blink';
import { DateField, fromIso, toIso } from '@/components/date-field';
import { TasksSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, CheckCircle, IconBtn, Input, PriorityBadge, Progress, Screen, Segmented, Select, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { emitRefresh, useFetch } from '@/lib/data';
import { dueLabel, localTask } from '@/lib/date';
import type { Priority, Task, TaskStatus } from '@/lib/types';
import { C } from '@/theme';

const columns: { id: TaskStatus; label: string; dot: string }[] = [
  { id: 'todo', label: 'To do', dot: '#a39b86' },
  { id: 'in-progress', label: 'In progress', dot: '#b3a06a' },
  { id: 'review', label: 'Review', dot: '#6b655a' },
  { id: 'done', label: 'Done', dot: '#3f9e6a' },
];

const baseCategories = ['Work', 'Personal', 'Health', 'Learning', 'Finance', 'Home'];
const NEW = '__new__';

const prios: { value: 'all' | Priority; label: string }[] = [
  { value: 'all', label: 'All priorities' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const blank = (): Task => ({
  id: '',
  title: '',
  description: '',
  priority: 'medium',
  status: 'todo',
  category: 'Work',
  tags: [],
  dueOffset: 0,
  subtasks: [],
  attachments: 0,
});

function dueInput(t: Task): string {
  if (t.dueDate) {
    const d = new Date(t.dueDate);
    if (!Number.isNaN(d.getTime())) return toIso(d);
  }
  const d = new Date();
  d.setDate(d.getDate() + (t.dueOffset ?? 0));
  return toIso(d);
}

function TaskCard({
  t,
  compact,
  flash,
  onToggle,
  onEdit,
  onDup,
  onDel,
  duping,
}: {
  t: Task;
  compact?: boolean;
  flash: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDup: () => void;
  onDel: () => void;
  duping: boolean;
}) {
  const [open, setOpen] = useState(false);
  const done = t.status === 'done';
  const sd = t.subtasks.filter((x) => x.done).length;
  const overdue = t.dueOffset < 0 && !done;
  return (
    <Blink on={flash}>
      <Card onPress={onEdit} style={{ padding: 14, borderRadius: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ paddingTop: 1 }}>
            <CheckCircle done={done} onPress={onToggle} size={26} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <Txt
                size={14}
                weight="800"
                style={[{ flex: 1, lineHeight: 19 }, done ? { textDecorationLine: 'line-through', color: C.muted } : null]}
              >
                {t.title}
              </Txt>
              {done ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1f7a4a', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 }}>
                  <Feather name="check-circle" size={12} color="#fff" />
                  <Txt size={11.5} weight="800" color="#fff">
                    Done
                  </Txt>
                </View>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    borderRadius: 99,
                    backgroundColor: overdue ? 'rgba(239,68,68,.1)' : '#ffecc2',
                  }}
                >
                  {overdue && <Feather name="alert-triangle" size={12} color={C.danger} />}
                  <Txt size={11.5} weight="700" color={overdue ? C.danger : C.ink2}>
                    {dueLabel(t.dueOffset)}
                  </Txt>
                </View>
              )}
            </View>
            {!compact && !!t.description && (
              <Txt size={12} color={C.muted} numberOfLines={1}>
                {t.description}
              </Txt>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <PriorityBadge priority={t.priority} />
              <Badge label={t.category} bg="#f1eeea" fg={C.ink2} />
              {t.tags.map((g) => (
                <Txt key={g} size={12} weight="700" color={C.amber700}>
                  #{g}
                </Txt>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
              {t.attachments > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Feather name="paperclip" size={13} color={C.muted} />
                  <Txt size={12} color={C.muted}>
                    {t.attachments}
                  </Txt>
                </View>
              )}
              {!!t.dependsOn && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Feather name="link" size={13} color={C.muted} />
                  <Txt size={12} color={C.muted}>
                    after “{t.dependsOn}”
                  </Txt>
                </View>
              )}
              {t.subtasks.length > 0 && (
                <Pressable onPress={() => setOpen((o) => !o)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Feather name={open ? 'chevron-up' : 'chevron-down'} size={15} color={C.ink2} />
                  <Txt size={12} weight="700" color={C.ink2}>
                    {sd}/{t.subtasks.length} subtasks
                  </Txt>
                </Pressable>
              )}
            </View>
            {open && (
              <View style={{ gap: 7, borderTopWidth: 1, borderTopColor: C.lineSoft, paddingTop: 10 }}>
                {t.subtasks.map((x) => (
                  <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: x.done ? C.amber500 : C.amber300, backgroundColor: x.done ? C.amber500 : 'transparent' }} />
                    <Txt size={12.5} color={x.done ? C.muted : C.ink} style={x.done ? { textDecorationLine: 'line-through' } : undefined}>
                      {x.title}
                    </Txt>
                  </View>
                ))}
                <Progress value={(sd / t.subtasks.length) * 100} height={5} />
              </View>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
              <IconBtn icon="edit-2" label="Edit" onPress={onEdit} />
              <IconBtn icon={duping ? 'loader' : 'copy'} label="Duplicate" onPress={onDup} />
              <IconBtn icon="trash-2" label="Delete" danger onPress={onDel} />
            </View>
          </View>
        </View>
      </Card>
    </Blink>
  );
}

export default function Tasks() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ tasks: Task[] }>('/api/tasks');
  const params = useLocalSearchParams<{ q?: string; ht?: string }>();
  const highlight = useHighlightId();
  const [view, setView] = useState<'list' | 'board'>('list');
  const [q, setQ] = useState('');
  const [prio, setPrio] = useState<'all' | Priority>('all');
  const [cat, setCat] = useState('all');
  const [editing, setEditing] = useState<Task | null>(null);
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [dupId, setDupId] = useState<string | null>(null);

  // arriving from the top search box: show the matching tasks
  useEffect(() => {
    if (params.q) setQ(String(params.q));
  }, [params.q, params.ht]);

  const tasks = useMemo(() => (data?.tasks ?? []).map(localTask), [data]);

  const allCategories = useMemo(() => {
    const set = new Set(baseCategories);
    for (const t of tasks) if (t.category?.trim()) set.add(t.category.trim());
    return Array.from(set);
  }, [tasks]);

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return tasks.filter((t) => {
      if (prio !== 'all' && t.priority !== prio) return false;
      if (cat !== 'all' && (t.category ?? '').trim().toLowerCase() !== cat.trim().toLowerCase()) return false;
      if (!words.length) return true;
      const hay = `${t.title} ${t.category} ${t.tags.join(' ')}`.toLowerCase();
      return hay.includes(q.toLowerCase()) || words.some((w) => hay.includes(w));
    });
  }, [tasks, q, prio, cat]);

  const overdue = tasks.filter((t) => t.dueOffset < 0 && t.status !== 'done');

  const patchLocal = (id: string, body: Partial<Task>) => setData((d) => d && { tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...body } : t)) });

  const toggle = (t: Task) => {
    const status: TaskStatus = t.status === 'done' ? 'todo' : 'done';
    patchLocal(t.id, { status });
    api(`/api/tasks/${t.id}`, { method: 'PATCH', json: { status } }).catch(() => emitRefresh());
  };

  const dup = async (t: Task) => {
    if (dupId) return;
    setDupId(t.id);
    try {
      const res = await api<{ task: Task }>(`/api/tasks/${t.id}/duplicate`, { method: 'POST' });
      if (res?.task) setData((d) => d && { tasks: [res.task, ...d.tasks] });
    } catch (e) {
      Alert.alert('Could not duplicate', (e as Error).message);
    } finally {
      setDupId(null);
    }
  };

  const del = (t: Task) =>
    confirmDelete('task', t.title, async () => {
      setData((d) => d && { tasks: d.tasks.filter((x) => x.id !== t.id) });
      await api(`/api/tasks/${t.id}`, { method: 'DELETE' }).catch(() => emitRefresh());
    });

  const openEditor = (t: Task) => {
    setEditing({ ...t, dueDate: t.dueDate ?? undefined });
    setTagsText(t.tags.join(', '));
  };

  const save = async () => {
    if (!editing || !editing.title.trim() || saving) return;
    setSaving(true);
    try {
      const body = { ...editing, category: editing.category.trim() || 'Work' };
      if (editing.id) {
        const res = await api<{ task: Task }>(`/api/tasks/${editing.id}`, { method: 'PATCH', json: body });
        if (res?.task) setData((d) => d && { tasks: d.tasks.map((t) => (t.id === editing.id ? res.task : t)) });
      } else {
        const res = await api<{ task: Task }>('/api/tasks', { method: 'POST', json: body });
        if (res?.task) setData((d) => d && { tasks: [res.task, ...d.tasks] });
      }
      setEditing(null);
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setDue = (iso: string) => {
    if (!editing) return;
    if (!iso) return setEditing({ ...editing, dueDate: null, dueOffset: 0 });
    const target = fromIso(iso);
    target.setHours(17, 0, 0, 0);
    const now = new Date();
    const offset = Math.round((new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
    setEditing({ ...editing, dueDate: target.toISOString(), dueOffset: offset });
  };

  const card = (t: Task, compact?: boolean) => (
    <TaskCard
      key={t.id}
      t={t}
      compact={compact}
      flash={highlight === t.id}
      onToggle={() => toggle(t)}
      onEdit={() => openEditor(t)}
      onDup={() => dup(t)}
      onDel={() => del(t)}
      duping={dupId === t.id}
    />
  );

  return (
    <>
      <Screen
        title="Tasks"
        subtitle="Create, prioritize and track your work"
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="Create task" size="sm" icon="plus" onPress={() => openEditor(blank())} />}
      >
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: 'List' },
            { value: 'board', label: 'Kanban' },
          ]}
        />

        {overdue.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,.25)', backgroundColor: 'rgba(239,68,68,.07)' }}>
            <Feather name="alert-triangle" size={18} color={C.danger} style={{ marginTop: 1 }} />
            <Txt size={13} style={{ flex: 1 }}>
              <Txt size={13} weight="800" color={C.danger}>
                {overdue.length} overdue {overdue.length === 1 ? 'task' : 'tasks'}:{' '}
              </Txt>
              <Txt size={13} color={C.ink2}>
                {overdue.map((t) => t.title).join(', ')}
              </Txt>
            </Txt>
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Input value={q} onChangeText={setQ} placeholder="Search tasks or tags…" style={{ borderRadius: 99 }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Select value={prio} onChange={setPrio} options={prios} />
            <Select value={cat} onChange={setCat} options={[{ value: 'all', label: 'All categories' }, ...allCategories.map((c) => ({ value: c, label: c }))]} />
          </View>
        </View>

        {loading ? (
          <TasksSkeleton />
        ) : view === 'list' ? (
          <View style={{ gap: 18 }}>
            {columns.map((c) => {
              const items = filtered.filter((t) => t.status === c.id);
              if (!items.length) return null;
              return (
                <View key={c.id} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: c.dot }} />
                    <Txt size={14} weight="800">
                      {c.label}
                    </Txt>
                    <Txt size={13} color={C.muted}>
                      {items.length}
                    </Txt>
                  </View>
                  {items.map((t) => card(t))}
                </View>
              );
            })}
            {filtered.length === 0 && (
              <Card style={{ alignItems: 'center', padding: 28 }}>
                <Txt size={13.5} color={C.muted}>
                  No tasks match your filters.
                </Txt>
              </Card>
            )}
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 8 }} style={{ marginHorizontal: -16 }} nestedScrollEnabled>
            <View style={{ width: 4 }} />
            {columns.map((c) => {
              const items = filtered.filter((t) => t.status === c.id);
              return (
                <View key={c.id} style={{ width: 300, minHeight: 200, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, backgroundColor: 'rgba(255,255,255,.5)', padding: 10, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
                    <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: c.dot }} />
                    <Txt size={14} weight="800" style={{ flex: 1 }}>
                      {c.label}
                    </Txt>
                    <View style={{ backgroundColor: '#fff3de', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 1 }}>
                      <Txt size={12} weight="700" color={C.amber700}>
                        {items.length}
                      </Txt>
                    </View>
                  </View>
                  {items.map((t) => card(t, true))}
                </View>
              );
            })}
            <View style={{ width: 4 }} />
          </ScrollView>
        )}
      </Screen>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit task' : 'Create task'}>
        {editing && (
          <>
            <Input label="Title" value={editing.title} onChangeText={(v) => setEditing({ ...editing, title: v })} placeholder="What needs to be done?" autoFocus={!editing.id} />
            <Input label="Description" value={editing.description ?? ''} onChangeText={(v) => setEditing({ ...editing, description: v })} multiline />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Select
                label="Priority"
                value={editing.priority}
                onChange={(v) => setEditing({ ...editing, priority: v })}
                options={[
                  { value: 'urgent' as Priority, label: 'Urgent' },
                  { value: 'high' as Priority, label: 'High' },
                  { value: 'medium' as Priority, label: 'Medium' },
                  { value: 'low' as Priority, label: 'Low' },
                ]}
              />
              <Select
                label="Status"
                value={editing.status}
                onChange={(v) => setEditing({ ...editing, status: v })}
                options={columns.map((c) => ({ value: c.id, label: c.label }))}
              />
            </View>
            <View style={{ flexDirection: 'row' }}>
              <Select
                label="Category"
                value={allCategories.includes(editing.category) ? editing.category : NEW}
                onChange={(v) => setEditing({ ...editing, category: v === NEW ? '' : v })}
                options={[...allCategories.map((c) => ({ value: c, label: c })), { value: NEW, label: '+ New category' }]}
              />
            </View>
            {!allCategories.includes(editing.category) && (
              <Input value={editing.category} onChangeText={(v) => setEditing({ ...editing, category: v })} placeholder="New category" />
            )}
            <View style={{ flexDirection: 'row' }}>
              <DateField label="Due date" value={dueInput(editing)} onChange={setDue} />
            </View>
            <Input
              label="Tags (comma separated)"
              value={tagsText}
              onChangeText={(v) => {
                setTagsText(v);
                setEditing({ ...editing, tags: v.split(',').map((x) => x.trim()).filter(Boolean) });
              }}
              placeholder="design, urgent"
              autoCapitalize="none"
            />
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
              <Button title="Cancel" variant="ghost" onPress={() => setEditing(null)} disabled={saving} />
              <Button title={editing.id ? 'Save changes' : 'Create task'} onPress={save} loading={saving} disabled={!editing.title.trim()} />
            </View>
          </>
        )}
      </Sheet>
    </>
  );
}
