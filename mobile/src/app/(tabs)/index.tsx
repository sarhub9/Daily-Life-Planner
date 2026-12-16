import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { DashboardSkeleton } from '@/components/skeleton';
import { Badge, Card, CheckCircle, Empty, Progress, Ring, Screen, SectionHead, Txt, PriorityBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFetch } from '@/lib/data';
import { dueLabel, fmtHour, greeting, localEvent, localTask } from '@/lib/date';
import type { CalendarEvent, Goal, Habit, Task } from '@/lib/types';
import { C } from '@/theme';

type Dash = { tasks: Task[]; events: CalendarEvent[]; habits: Habit[]; goals: Goal[]; unreadNotifications: number };

function Moon() {
  return (
    <Svg viewBox="0 0 396 139" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Defs>
        <RadialGradient id="sunPatch">
          <Stop offset="0" stopColor="rgb(254,235,203)" />
          <Stop offset="0.78" stopColor="rgb(254,235,203)" />
          <Stop offset="1" stopColor="rgb(254,235,203)" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="moonGlow">
          <Stop offset="0" stopColor="#ffe9a8" stopOpacity=".7" />
          <Stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </RadialGradient>
        <Mask id="crescent">
          <Rect width="396" height="139" fill="black" />
          <Circle cx="91" cy="51" r="30" fill="white" />
          <Circle cx="104" cy="44" r="26" fill="black" />
        </Mask>
      </Defs>
      <Circle cx="91" cy="51" r="50" fill="url(#sunPatch)" />
      <Circle cx="91" cy="51" r="46" fill="url(#moonGlow)" />
      <Circle cx="91" cy="51" r="30" fill="#ffc94d" mask="url(#crescent)" />
      <G fill="#ffb21f">
        <Path d="M140 24l2.2 5.3 5.3 2.2-5.3 2.2-2.2 5.3-2.2-5.3-5.3-2.2 5.3-2.2z" />
        <Path d="M52 20l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z" />
        <Circle cx="132" cy="78" r="2" />
        <Circle cx="60" cy="86" r="1.8" />
      </G>
    </Svg>
  );
}

function Hero({ name }: { name: string }) {
  const h = new Date().getHours();
  const night = h >= 18 || h < 5;
  return (
    <LinearGradient
      colors={['#fff0d6', '#ffe3b8']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(230,208,170,.5)' }}
    >
      <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <Txt size={24} weight="800">
          {greeting()}, {name}!
        </Txt>
        <Txt size={14} weight="500" style={{ marginTop: 2 }}>
          You&apos;re on track. Keep going!
        </Txt>
      </View>
      <View style={{ width: '100%', aspectRatio: 396 / 139, marginTop: 8 }}>
        <Image source={require('../../../assets/images/hero-art.png')} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        {night && <Moon />}
      </View>
    </LinearGradient>
  );
}

function Stat({ icon, value, label, bar }: { icon: keyof typeof Feather.glyphMap; value: string; label: string; bar?: number }) {
  return (
    <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 18 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff0d2', alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={16} color={C.amber500} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="800" numberOfLines={1}>
          {value}
        </Txt>
        <Txt size={11} color={C.muted}>
          {label}
        </Txt>
        {bar !== undefined && (
          <View style={{ marginTop: 5 }}>
            <Progress value={bar} height={4} />
          </View>
        )}
      </View>
    </Card>
  );
}

const eventIcon = (t: string): keyof typeof Feather.glyphMap => {
  const x = t.toLowerCase();
  if (/standup|meet|sync/.test(x)) return 'video';
  if (/deep work|focus/.test(x)) return 'play-circle';
  if (/lunch|dinner|coffee/.test(x)) return 'coffee';
  if (/call/.test(x)) return 'phone';
  if (/gym|workout/.test(x)) return 'activity';
  return 'calendar';
};

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const { data, loading, refreshing, refresh, setData } = useFetch<Dash>('/api/dashboard');

  const view = useMemo(() => {
    const tasks = (data?.tasks ?? []).map(localTask);
    const habits = data?.habits ?? [];
    const todayTasks = tasks.filter((t) => t.dueOffset <= 0);
    return {
      tasks,
      habits,
      todayTasks,
      done: todayTasks.filter((t) => t.status === 'done').length,
      habitsDone: habits.filter((h) => h.doneToday).length,
      streak: habits.length ? Math.max(...habits.map((h) => h.streak)) : 0,
      events: (data?.events ?? []).map(localEvent).filter((e) => e.dayOffset === 0).sort((a, b) => a.start - b.start),
      priority: tasks
        .filter((t) => t.status !== 'done' && t.dueOffset <= 3)
        .sort((a, b) => a.dueOffset - b.dueOffset)
        .slice(0, 5),
      goal: data?.goals?.[0],
    };
  }, [data]);

  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;

  const toggleTask = async (t: Task) => {
    const next = t.status === 'done' ? 'todo' : 'done';
    setData((d) => d && { ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, status: next } : x)) });
    api(`/api/tasks/${t.id}`, { method: 'PATCH', json: { status: next } }).catch(() => undefined);
  };
  const toggleHabit = async (h: Habit) => {
    setData((d) => d && { ...d, habits: d.habits.map((x) => (x.id === h.id ? { ...x, doneToday: !x.doneToday } : x)) });
    const r = await api<{ habit: Habit }>(`/api/habits/${h.id}/toggle`, { method: 'POST' }).catch(() => null);
    if (r?.habit) setData((d) => d && { ...d, habits: d.habits.map((x) => (x.id === h.id ? r.habit : x)) });
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Hero name={user?.first ?? ''} />
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat
                icon="check"
                value={`${view.done} of ${view.todayTasks.length}`}
                label={view.todayTasks.length > 0 && view.done === view.todayTasks.length ? 'Completed today' : 'Due today'}
                bar={view.todayTasks.length ? (view.done / view.todayTasks.length) * 100 : 0}
              />
              <Stat icon="zap" value={`${view.streak} days`} label="Best streak" />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat icon="bar-chart-2" value={`${view.habitsDone} / ${view.habits.length}`} label="Habits today" />
              <Stat icon="star" value="On track" label="Daily goal" />
            </View>
          </View>

          <Card>
            <SectionHead icon="calendar" title="Today's Schedule" action="Calendar" onAction={() => router.navigate('/calendar')} />
            {view.events.length === 0 && <Empty text="Nothing scheduled today." />}
            <View style={{ gap: 8 }}>
              {view.events.map((e) => {
                const past = e.end <= nowHour;
                const current = e.start <= nowHour && nowHour < e.end;
                return (
                  <View
                    key={e.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: 16,
                      minHeight: 54,
                      backgroundColor: current ? '#fff1d6' : C.rowBg,
                      borderWidth: current ? 1 : 0,
                      borderColor: '#fbd593',
                    }}
                  >
                    <Feather name={eventIcon(e.title)} size={20} color={C.amber500} />
                    <View style={{ flex: 1 }}>
                      <Txt size={11.5} color={C.ink2}>
                        {fmtHour(e.start).replace(':00', '')} – {fmtHour(e.end).replace(':00', '')}
                      </Txt>
                      <Txt size={13} weight="700" numberOfLines={1}>
                        {e.title}
                      </Txt>
                      {e.location ? (
                        <Txt size={11} color={C.muted}>
                          {e.location}
                        </Txt>
                      ) : null}
                    </View>
                    {past && <Badge label="Done" bg="#d9f3df" fg="#1b8a46" />}
                    {current && <Badge label="Now" bg="#ffdf8f" fg="#b36b00" />}
                  </View>
                );
              })}
            </View>
          </Card>

          <Card>
            <SectionHead icon="check-circle" title="Priority Tasks" action="View All" onAction={() => router.navigate('/tasks')} />
            {view.priority.length === 0 && <Empty text="All caught up" />}
            {view.priority.map((t, i) => (
              <View
                key={t.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 10,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: C.lineSoft,
                }}
              >
                <CheckCircle done={t.status === 'done'} onPress={() => toggleTask(t)} />
                <View style={{ flex: 1 }}>
                  <Txt size={13} weight="600" numberOfLines={1}>
                    {t.title}
                  </Txt>
                  <Txt size={11.5} color={t.dueOffset < 0 ? C.danger : C.muted} numberOfLines={1}>
                    {t.category} • {dueLabel(t.dueOffset)}
                  </Txt>
                </View>
                <PriorityBadge priority={t.priority} />
              </View>
            ))}
          </Card>

          <Card>
            <SectionHead icon="zap" title="Habits Today" action="View All" onAction={() => router.push('/habits')} />
            <Txt size={12} color={C.ink2} style={{ marginTop: -6, marginBottom: 8 }}>
              {view.habitsDone} of {view.habits.length} done
            </Txt>
            <Progress value={view.habits.length ? (view.habitsDone / view.habits.length) * 100 : 0} height={7} />
            <View style={{ marginTop: 12, gap: 8 }}>
              {view.habits.slice(0, 4).map((h) => (
                <Pressable
                  key={h.id}
                  onPress={() => toggleHabit(h)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 10,
                    borderRadius: 16,
                    backgroundColor: h.doneToday ? '#fff0d2' : C.rowBg,
                  }}
                >
                  <CheckCircle done={h.doneToday} onPress={() => toggleHabit(h)} size={26} />
                  <Txt size={13} weight="600" numberOfLines={1} style={{ flex: 1 }}>
                    {h.name}
                  </Txt>
                </Pressable>
              ))}
              {view.habits.length === 0 && <Empty text="No habits yet." />}
            </View>
          </Card>

          <Card>
            <SectionHead icon="target" title="Goals in Progress" action="View All" onAction={() => router.push('/goals')} />
            {view.goal ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Ring value={view.goal.progress} size={84}>
                  <Txt size={17} weight="800">
                    {view.goal.progress}%
                  </Txt>
                </Ring>
                <View style={{ flex: 1 }}>
                  <Txt size={14} weight="800">
                    {view.goal.title}
                  </Txt>
                  <Txt size={12} color={C.ink2} style={{ marginTop: 2 }}>
                    Due {view.goal.deadline}
                  </Txt>
                  <View style={{ marginTop: 10 }}>
                    <Progress value={view.goal.progress} />
                  </View>
                </View>
              </View>
            ) : (
              <Empty text="No goals yet." />
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
