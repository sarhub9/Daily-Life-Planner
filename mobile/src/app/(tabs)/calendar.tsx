import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { BlinkOverlay, useHighlightId } from '@/components/blink';
import { DateField, toIso } from '@/components/date-field';
import { CalendarSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, Input, Screen, Segmented, Select, Sheet, Txt } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { api } from '@/lib/api';
import { emitRefresh, useFetch } from '@/lib/data';
import { addDays, localEvent, fmtDay, fmtHour, fmtLong, fmtShort, startOfDay, startOfWeek } from '@/lib/date';
import type { CalendarEvent } from '@/lib/types';
import { C } from '@/theme';

type View_ = 'day' | 'week' | 'month' | 'agenda';

const typeStyle: Record<CalendarEvent['type'], { bg: string; bar: string; label: string }> = {
  meeting: { bg: '#d9e7fd', bar: '#4b8df8', label: 'Meeting' },
  focus: { bg: '#ffe6b8', bar: '#ff9f1c', label: 'Focus' },
  personal: { bg: '#cdeed8', bar: '#2fb560', label: 'Personal' },
  appointment: { bg: '#ffd8d3', bar: '#ef6a5b', label: 'Appointment' },
  block: { bg: '#ebe6df', bar: '#8a8174', label: 'Time block' },
};

const HOURS = Array.from({ length: 24 }, (_, i) => i); // 12 AM -> 11 PM, same as the web calendar
const ROW = 56;
const LABEL_W = 52;

function conflicts(list: CalendarEvent[]) {
  const ids = new Set<string>();
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.dayOffset === b.dayOffset && a.start < b.end && b.start < a.end) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  return ids;
}

function layoutLanes(list: CalendarEvent[]) {
  const sorted = [...list].sort((a, b) => a.start - b.start || a.end - b.end);
  const laneOf = new Map<string, number>();
  const laneEnds: number[] = [];
  for (const e of sorted) {
    let lane = laneEnds.findIndex((end) => end <= e.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(e.end);
    } else laneEnds[lane] = e.end;
    laneOf.set(e.id, lane);
  }
  const result = new Map<string, { lane: number; lanes: number }>();
  for (const e of sorted) {
    const overlapping = sorted.filter((o) => o.start < e.end && e.start < o.end);
    result.set(e.id, { lane: laneOf.get(e.id)!, lanes: Math.max(...overlapping.map((o) => laneOf.get(o.id)! + 1)) });
  }
  return result;
}

export default function CalendarScreen() {
  const { data, loading, refreshing, refresh, setData } = useFetch<{ events: CalendarEvent[] }>('/api/events');
  const events = useMemo(() => (data?.events ?? []).map(localEvent), [data]);
  const [view, setView] = useState<View_>('week');
  const [cursor, setCursor] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const highlight = useHighlightId();
  const [draft, setDraft] = useState({ title: '', day: 0, start: 9, end: 10, type: 'meeting' as CalendarEvent['type'] });
  const [width, setWidth] = useState(340);

  const today = startOfDay(new Date());
  const focusDate = addDays(today, cursor);
  const weekStart = startOfWeek(focusDate);
  const weekOffset0 = Math.round((weekStart.getTime() - today.getTime()) / 86400000);
  const clash = useMemo(() => conflicts(events), [events]);
  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const step = view === 'month' ? 28 : view === 'week' || view === 'agenda' ? 7 : 1;
  const days = view === 'day' ? [cursor] : Array.from({ length: 7 }, (_, i) => weekOffset0 + i);

  const nextEvent = events
    .filter((e) => e.dayOffset > 0 || (e.dayOffset === 0 && e.end > nowHour))
    .sort((a, b) => a.dayOffset - b.dayOffset || a.start - b.start)[0];
  const countdown = (() => {
    if (!nextEvent) return null;
    const mins = Math.round(nextEvent.dayOffset * 1440 + (nextEvent.start - nowHour) * 60);
    if (mins < 60) return `in ${Math.max(mins, 0)} min`;
    if (mins < 1440) return `in ${Math.round(mins / 60)} hr`;
    return `in ${Math.round(mins / 1440)} days`;
  })();

  const monthStart = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
  const gridStart = startOfWeek(monthStart);
  const monthCells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const title =
    view === 'day'
      ? fmtLong(focusDate)
      : view === 'month'
        ? focusDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : `${fmtShort(weekStart)} to ${fmtShort(addDays(weekStart, 6))}`;

  const dayIso = (offset: number) => toIso(addDays(today, offset));

  const openNew = () => {
    setEditingId(null);
    setDraft({ title: '', day: 0, start: 9, end: 10, type: 'meeting' });
    setDialog(true);
  };

  const openEdit = (e: CalendarEvent) => {
    setEditingId(e.id);
    const startH = Math.max(0, Math.min(23, Math.floor(e.start)));
    const endH = Math.max(startH + 1, Math.min(24, Math.ceil(e.end)));
    setDraft({ title: e.title, day: e.dayOffset, start: startH, end: endH, type: e.type });
    setDialog(true);
  };

  // arriving from search: jump to that event's day and flash it
  useEffect(() => {
    if (!highlight) return;
    const ev = events.find((x) => x.id === highlight);
    if (ev) {
      setView('day');
      setCursor(ev.dayOffset);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight, data]);

  const save = async () => {
    if (!draft.title.trim() || draft.end <= draft.start || busy) return;
    setBusy(true);
    try {
      const json = { title: draft.title, dayOffset: draft.day, start: draft.start, end: draft.end, type: draft.type };
      if (editingId) await api(`/api/events/${editingId}`, { method: 'PATCH', json });
      else await api('/api/events', { method: 'POST', json });
      setDialog(false);
      setEditingId(null);
      setDraft({ title: '', day: 0, start: 9, end: 10, type: 'meeting' });
      emitRefresh();
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!editingId) return;
    const id = editingId;
    const name = draft.title || 'This event';
    setDialog(false);
    setEditingId(null);
    setTimeout(
      () =>
        confirmDelete('event', name, async () => {
          setData((d) => d && { events: d.events.filter((x) => x.id !== id) });
          await api(`/api/events/${id}`, { method: 'DELETE' }).catch(() => emitRefresh());
        }),
      250,
    );
  };

  const gridW = view === 'week' ? 720 : Math.max(width - 32 - LABEL_W, 200);
  const colW = gridW / days.length;

  const header = (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ width: LABEL_W }} />
      {days.map((d) => {
        const date = addDays(today, d);
        return (
          <View key={d} style={{ width: colW, alignItems: 'center', paddingVertical: 8 }}>
            <Txt size={11} weight="700" color={C.muted} style={{ textTransform: 'uppercase' }}>
              {fmtDay(date)}
            </Txt>
            {d === 0 ? (
              <LinearGradient colors={['#ffd98a', '#ffb84d']} style={dayDot}>
                <Txt size={13.5} weight="800">
                  {date.getDate()}
                </Txt>
              </LinearGradient>
            ) : (
              <View style={dayDot}>
                <Txt size={13.5} weight="800">
                  {date.getDate()}
                </Txt>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );

  const body = (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: LABEL_W }}>
        {HOURS.map((h) => (
          <View key={h} style={{ height: ROW, paddingRight: 6, alignItems: 'flex-end' }}>
            <Txt size={10.5} weight="600" color={C.muted}>
              {fmtHour(h)}
            </Txt>
          </View>
        ))}
      </View>
      {days.map((d) => {
        const dayEvents = events.filter((e) => e.dayOffset === d);
        const lanes = layoutLanes(dayEvents);
        return (
          <View
            key={d}
            style={{
              width: colW,
              height: HOURS.length * ROW,
              borderLeftWidth: 1,
              borderLeftColor: C.lineSoft,
              backgroundColor: d === 0 ? 'rgba(255,243,222,.4)' : undefined,
            }}
          >
            {HOURS.map((h) => (
              <View key={h} style={{ height: ROW, borderTopWidth: 1, borderTopColor: C.lineSoft }} />
            ))}
            {dayEvents.map((e) => {
              const { lane, lanes: n } = lanes.get(e.id)!;
              const st = typeStyle[e.type];
              const h = Math.max((Math.min(e.end, 24) - Math.max(e.start, 0)) * ROW - 4, 22);
              return (
                <Pressable
                  key={e.id}
                  onPress={() => openEdit(e)}
                  style={{
                    position: 'absolute',
                    top: Math.max(e.start, 0) * ROW + 2,
                    height: h,
                    left: (lane / n) * colW + 2,
                    width: colW / n - 4,
                    backgroundColor: st.bg,
                    borderLeftWidth: 4,
                    borderLeftColor: st.bar,
                    borderRadius: 10,
                    paddingHorizontal: 5,
                    paddingVertical: 2,
                    overflow: 'hidden',
                    borderWidth: clash.has(e.id) ? 1.5 : 0,
                    borderColor: 'rgba(239,68,68,.6)',
                  }}
                >
                  <BlinkOverlay on={highlight === e.id} radius={10} />
                  <Txt size={11} weight="800" numberOfLines={h < 40 ? 1 : 2}>
                    {e.title}
                  </Txt>
                  {h >= 40 && (
                    <Txt size={9.5} color={C.ink2} numberOfLines={1}>
                      {fmtHour(e.start)} to {fmtHour(e.end)}
                    </Txt>
                  )}
                </Pressable>
              );
            })}
            {d === 0 && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: nowHour * ROW, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.danger, marginLeft: -4 }} />
                <View style={{ flex: 1, height: 1, backgroundColor: C.danger }} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );

  const conflictCard = (
    <Card style={clash.size > 0 ? { borderColor: 'rgba(239,68,68,.3)', backgroundColor: '#fff5f4' } : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name="alert-triangle" size={18} color={clash.size > 0 ? C.danger : C.ink} />
        <Txt size={14} weight="800" color={clash.size > 0 ? C.danger : C.ink}>
          {clash.size > 0 ? 'Scheduling conflicts' : 'No conflicts'}
        </Txt>
      </View>
      {clash.size === 0 && (
        <Txt size={12.5} color={C.ink2} style={{ marginTop: 6 }}>
          Your schedule is clear. None of your events overlap.
        </Txt>
      )}
      {events
        .filter((e) => clash.has(e.id))
        .map((e) => (
          <Txt key={e.id} size={12} color={C.ink2} style={{ marginTop: 5 }}>
            <Txt size={12} weight="800">
              {e.title}
            </Txt>{' '}
            · {fmtHour(e.start)} to {fmtHour(e.end)}
          </Txt>
        ))}
    </Card>
  );

  return (
    <>
      <Screen
        title="Calendar"
        subtitle="Smart calendar and scheduling"
        refreshing={refreshing}
        onRefresh={refresh}
        action={<Button title="New event" size="sm" icon="plus" onPress={openNew} />}
      >
        <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width + 32)} />
        {loading && <CalendarSkeleton />}
        {!loading && clash.size > 0 && conflictCard}
        {!loading && nextEvent && (
          <LinearGradient colors={['#ffd98a', '#ffb84d']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="clock" size={14} color="rgba(29,26,22,.6)" />
              <Txt size={11.5} weight="800" color="rgba(29,26,22,.6)" style={{ letterSpacing: 1.4 }}>
                NEXT EVENT
              </Txt>
            </View>
            <Txt size={17} weight="800" style={{ marginTop: 6 }}>
              {nextEvent.title}
            </Txt>
            <Txt size={13} weight="700" color="rgba(29,26,22,.7)" style={{ marginTop: 2 }}>
              {fmtHour(nextEvent.start)} · {countdown}
            </Txt>
          </LinearGradient>
        )}

        {!loading && clash.size === 0 && conflictCard}
        {!loading && (
        <Card>
          <Txt size={11.5} weight="800" color={C.muted} style={{ letterSpacing: 1.4, marginBottom: 10 }}>
            LEGEND
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
            {Object.values(typeStyle).map((t) => (
              <View key={t.label} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.bar }} />
                <Txt size={12} weight="600">
                  {t.label}
                </Txt>
              </View>
            ))}
          </View>
        </Card>

        )}

        {!loading && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <View style={{ padding: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable onPress={() => setCursor((c) => c - step)} style={navBtn}>
                <Feather name="chevron-left" size={18} color={C.ink2} />
              </Pressable>
              <Pressable onPress={() => setCursor((c) => c + step)} style={navBtn}>
                <Feather name="chevron-right" size={18} color={C.ink2} />
              </Pressable>
              <Button title="Today" size="sm" variant="outline" onPress={() => setCursor(0)} />
              <Txt size={13} weight="800" numberOfLines={1} style={{ flex: 1, marginLeft: 2 }}>
                {title}
              </Txt>
            </View>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: 'day', label: 'Day' },
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
                { value: 'agenda', label: 'Agenda' },
              ]}
            />
          </View>


          {!loading && (view === 'day' || view === 'week') && (
            <ScrollView horizontal={view === 'week'} showsHorizontalScrollIndicator={false} nestedScrollEnabled>
              <View>
                {header}
                {body}
              </View>
            </ScrollView>
          )}

          {!loading && view === 'month' && (
            <View style={{ padding: 8 }}>
              <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <Txt key={d} size={10.5} weight="800" color={C.muted} style={{ flex: 1, textAlign: 'center', textTransform: 'uppercase' }}>
                    {d}
                  </Txt>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {monthCells.map((date) => {
                  const off = Math.round((date.getTime() - today.getTime()) / 86400000);
                  const list = events.filter((e) => e.dayOffset === off);
                  const inMonth = date.getMonth() === focusDate.getMonth();
                  return (
                    <View key={date.toISOString()} style={{ width: `${100 / 7}%`, padding: 2 }}>
                      <Pressable
                        onPress={() => {
                          setCursor(off);
                          setView('day');
                        }}
                        style={{
                          minHeight: 66,
                          borderRadius: 12,
                          borderWidth: 1,
                          padding: 3,
                          borderColor: off === 0 ? C.amber400 : C.lineSoft,
                          backgroundColor: off === 0 ? 'rgba(255,243,222,.8)' : '#fff',
                          opacity: inMonth ? 1 : 0.4,
                        }}
                      >
                        <Txt size={11} weight="800">
                          {date.getDate()}
                        </Txt>
                        {list.slice(0, 2).map((e) => (
                          <View key={e.id} style={{ marginTop: 2, borderRadius: 4, paddingHorizontal: 2, backgroundColor: typeStyle[e.type].bg }}>
                            <Txt size={8.5} weight="700" numberOfLines={1}>
                              {e.title}
                            </Txt>
                          </View>
                        ))}
                        {list.length > 2 && (
                          <Txt size={8.5} weight="700" color={C.muted}>
                            +{list.length - 2} more
                          </Txt>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {!loading && view === 'agenda' &&
            days.map((d, idx) => {
              const list = events.filter((e) => e.dayOffset === d).sort((a, b) => a.start - b.start);
              const date = addDays(today, d);
              return (
                <View key={d} style={{ flexDirection: 'row', gap: 12, padding: 12, borderTopWidth: idx ? 1 : 0, borderTopColor: C.lineSoft }}>
                  <View style={{ width: 44, alignItems: 'center' }}>
                    <Txt size={11} weight="800" color={C.muted} style={{ textTransform: 'uppercase' }}>
                      {fmtDay(date)}
                    </Txt>
                    {d === 0 ? (
                      <LinearGradient colors={['#ffd98a', '#ffb84d']} style={dayDot}>
                        <Txt size={14} weight="800">
                          {date.getDate()}
                        </Txt>
                      </LinearGradient>
                    ) : (
                      <View style={dayDot}>
                        <Txt size={14} weight="800">
                          {date.getDate()}
                        </Txt>
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 8 }}>
                    {list.length === 0 && (
                      <Txt size={13} color={C.muted} style={{ paddingVertical: 4 }}>
                        No events
                      </Txt>
                    )}
                    {list.map((e) => (
                      <Pressable
                        key={e.id}
                        onPress={() => openEdit(e)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          padding: 10,
                          borderRadius: 14,
                          backgroundColor: typeStyle[e.type].bg,
                          borderLeftWidth: 4,
                          borderLeftColor: typeStyle[e.type].bar,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Txt size={13} weight="800">
                            {e.title}
                          </Txt>
                          <Txt size={11.5} color={C.ink2}>
                            {fmtHour(e.start)} to {fmtHour(e.end)}
                            {e.location ? ` · ${e.location}` : ''}
                            {e.recurring ? ` · ${e.recurring}` : ''}
                          </Txt>
                        </View>
                        {clash.has(e.id) && <Badge label="Conflict" bg="#ffe9c7" fg="#e07a00" />}
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}
        </Card>
        )}
      </Screen>

      <Sheet open={dialog} onClose={() => setDialog(false)} title={editingId ? 'Edit event' : 'New event'}>
        <Input label="Title" value={draft.title} onChangeText={(v) => setDraft({ ...draft, title: v })} placeholder="Meeting, appointment, focus block…" />
        <View style={{ flexDirection: 'row' }}>
          <DateField
            label="Date"
            value={dayIso(draft.day)}
            onChange={(iso) => {
              if (!iso) return;
              const [y, m, d] = iso.split('-').map(Number);
              setDraft({ ...draft, day: Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400000) });
            }}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Select
            label="Type"
            value={draft.type}
            onChange={(v) => setDraft({ ...draft, type: v })}
            options={Object.entries(typeStyle).map(([k, v]) => ({ value: k as CalendarEvent['type'], label: v.label }))}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Select
            label="Start"
            value={draft.start}
            onChange={(v) => setDraft({ ...draft, start: v, end: draft.end <= v ? Math.min(24, v + 1) : draft.end })}
            options={HOURS.map((h) => ({ value: h, label: fmtHour(h) }))}
          />
          <Select label="End" value={draft.end} onChange={(v) => setDraft({ ...draft, end: v })} options={HOURS.filter((h) => h + 1 > draft.start).map((h) => ({ value: h + 1, label: fmtHour(h + 1) }))} />
        </View>
        {draft.end <= draft.start && (
          <Txt size={12} weight="700" color={C.danger}>
            End time must be after start time.
          </Txt>
        )}
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
          {editingId && <Button title="Delete" variant="danger" icon="trash-2" onPress={remove} style={{ marginRight: 'auto' }} />}
          <Button title="Cancel" variant="ghost" onPress={() => setDialog(false)} />
          <Button title={editingId ? 'Save changes' : 'Add event'} onPress={save} loading={busy} disabled={!draft.title.trim() || draft.end <= draft.start} />
        </View>
      </Sheet>
    </>
  );
}

const dayDot = { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 3 } as const;
const navBtn = {
  width: 36,
  height: 36,
  borderRadius: 18,
  backgroundColor: '#fff',
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 1,
  borderColor: C.line,
} as const;
