import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgGrad, Path, Stop, Text as SvgText } from 'react-native-svg';
import { AnalyticsSkeleton } from '@/components/skeleton';
import { Badge, Button, Card, Progress, Ring, Screen, Segmented, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useFetch } from '@/lib/data';
import type { Habit } from '@/lib/types';
import { C } from '@/theme';

type Analytics = {
  weeklyScores: { day: string; score: number; tasks: number }[];
  scoreDelta?: number;
  monthlyTrend: number[];
  timeDistribution: { label: string; value: number; color: string }[];
  habitConsistency: number;
  goalRate: number;
  habits?: Habit[];
  totalTasksDone: number;
  totalTasks: number;
};

const GOAL = 75;

function signal(v: number) {
  if (v >= 80) return { color: '#3f9e6a', label: 'Great' };
  if (v >= 65) return { color: '#f5a623', label: 'Okay' };
  return { color: '#c4161c', label: 'Low' };
}

function Donut({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <Svg width={140} height={140} viewBox="0 0 140 140" style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={70} cy={70} r={r} fill="none" stroke="#fdeccb" strokeWidth={18} />
      {data.map((d) => {
        const len = (d.value / total) * c;
        const el = (
          <Circle
            key={d.label}
            cx={70}
            cy={70}
            r={r}
            fill="none"
            stroke={d.color}
            strokeWidth={18}
            strokeDasharray={`${Math.max(len - 3, 0)} ${c - len + 3}`}
            strokeDashoffset={-acc}
          />
        );
        acc += len;
        return el;
      })}
    </Svg>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 4, backgroundColor: '#fff' }}>{children}</View>
  );
}

function Title({ num, title }: { num: string; title: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Txt size={11} weight="800" color={C.muted} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>
        {num}
      </Txt>
      <Txt size={16} weight="800">
        {title}
      </Txt>
    </View>
  );
}

export default function Analytics() {
  const { data, loading, refreshing, refresh } = useFetch<Analytics>('/api/analytics');
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [chartW, setChartW] = useState(300);

  const exportReport = async (kind: 'week' | 'month') => {
    try {
      const report = await api<unknown>(`/api/analytics/export?range=${kind}`);
      await Share.share({ title: 'Analytics report', message: JSON.stringify(report, null, 2) });
    } catch (e) {
      Alert.alert('Could not export', (e as Error).message);
    }
  };

  const d = data;
  const weeklyScores = d?.weeklyScores ?? [];
  const avg = weeklyScores.length ? Math.round(weeklyScores.reduce((a, x) => a + x.score, 0) / weeklyScores.length) : 0;
  const best = weeklyScores.reduce((m, x) => (x.score > m.score ? x : m), weeklyScores[0] ?? { day: 'Mon', score: 0, tasks: 0 });
  const totalTasks = weeklyScores.reduce((a, x) => a + x.tasks, 0);
  const delta = d?.scoreDelta ?? 0;
  const habits = d?.habits ?? [];
  const consistency = d?.habitConsistency ?? 0;
  const goalRate = d?.goalRate ?? 0;
  const timeDist = d?.timeDistribution ?? [];

  // trend line (0..100)
  const W = 320, H = 180, PL = 34, PR = 12, PT = 14, PB = 24;
  const trend = (d?.monthlyTrend?.length ?? 0) >= 2 ? d!.monthlyTrend : [0, 0];
  const pts = trend.map((v, i) => [PL + (i * (W - PL - PR)) / (trend.length - 1), H - PB - (Math.min(100, Math.max(0, v)) / 100) * (H - PT - PB)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]},${H - PB} L${pts[0][0]},${H - PB} Z`;

  const BAR_H = 170;

  return (
    <Screen
      title="Analytics"
      subtitle="Where your time goes and how consistent you are"
      refreshing={refreshing}
      onRefresh={refresh}
      action={<Button title="Export" size="sm" variant="outline" icon="download" onPress={() => exportReport(range)} />}
    >
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'week', label: 'Weekly' },
          { value: 'month', label: 'Monthly' },
        ]}
      />

      {loading || !d ? (
        <AnalyticsSkeleton />
      ) : (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14 }}>
            <Ring value={avg} size={68} stroke={8}>
              <Txt size={14} weight="800">
                {avg}
              </Txt>
            </Ring>
            <View style={{ gap: 6, flex: 1 }}>
              <Txt size={14} weight="800">
                Productivity score
              </Txt>
              {delta > 0 ? (
                <Badge label={`+${delta} vs last week`} icon="arrow-up-right" bg="#d9f3df" fg="#1b8a46" />
              ) : delta < 0 ? (
                <Badge label={`${delta} vs last week`} bg="#ffe3e1" fg="#e5392f" />
              ) : (
                <Badge label="No change vs last week" bg="#f1eeea" fg={C.ink2} />
              )}
            </View>
          </Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card style={{ flex: 1, padding: 14, borderRadius: 18 }}>
              <Txt size={12.5} weight="800">
                Tasks completed
              </Txt>
              <Txt size={28} weight="800" style={{ marginTop: 4 }}>
                {totalTasks}
              </Txt>
              <Txt size={11.5} color={C.muted}>
                this week
              </Txt>
            </Card>
            <Card style={{ flex: 1, padding: 14, borderRadius: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Feather name="zap" size={14} color={C.ink2} />
                <Txt size={12.5} weight="800">
                  Habit consistency
                </Txt>
              </View>
              <Txt size={28} weight="800" style={{ marginTop: 4 }}>
                {consistency}%
              </Txt>
              <Progress value={consistency} height={5} />
            </Card>
          </View>
          <Card style={{ padding: 14, borderRadius: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="target" size={16} color={C.ink2} />
              <Txt size={12.5} weight="800">
                Goal achievement
              </Txt>
            </View>
            <Txt size={28} weight="800" style={{ marginTop: 4 }}>
              {goalRate}%
            </Txt>
            <Progress value={goalRate} height={6} />
          </Card>

          <Card style={{ padding: 14 }}>
            <Title num="Daily score" title={range === 'week' ? 'This week' : '12-week completion trend'} />
            {range === 'week' ? (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  <Pill>
                    <Txt size={12} weight="800">
                      Average <Txt size={12} weight="800" color={C.amber700}>{avg}</Txt>
                    </Txt>
                  </Pill>
                  <Pill>
                    <Txt size={12} weight="800">
                      Best day{' '}
                      <Txt size={12} weight="800" color={C.amber700}>
                        {best.day} · {best.score}
                      </Txt>
                    </Txt>
                  </Pill>
                  <Pill>
                    <Txt size={12} weight="800">
                      Goal <Txt size={12} weight="800" color={C.amber700}>{GOAL}</Txt>
                    </Txt>
                  </Pill>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }} onLayout={(e) => setChartW(e.nativeEvent.layout.width)}>
                  <View style={{ height: BAR_H, justifyContent: 'space-between' }}>
                    {[100, 75, 50, 25, 0].map((v) => (
                      <Txt key={v} size={10.5} weight="600" color={C.muted} style={{ lineHeight: 12 }}>
                        {v}
                      </Txt>
                    ))}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ height: BAR_H }}>
                      {[0, 25, 50, 75, 100].map((v) => (
                        <View
                          key={v}
                          style={[
                            { position: 'absolute', left: 0, right: 0, bottom: `${v}%` },
                            v === GOAL ? { borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,159,28,.75)' } : { borderTopWidth: 1, borderColor: C.lineSoft },
                          ]}
                        />
                      ))}
                      <View style={{ flexDirection: 'row', height: BAR_H }}>
                        {weeklyScores.map((x) => {
                          const sg = signal(x.score);
                          return (
                            <View key={x.day} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                              <Txt size={11} weight="800" color={sg.color} style={{ marginBottom: 2 }}>
                                {x.score}
                              </Txt>
                              <View style={{ width: 11, height: Math.max(4, (x.score / 100) * (BAR_H - 20)), borderRadius: 6, backgroundColor: sg.color }} />
                            </View>
                          );
                        })}
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', marginTop: 6 }}>
                      {weeklyScores.map((x) => (
                        <Txt key={x.day} size={11} weight="800" color={C.ink2} style={{ flex: 1, textAlign: 'center' }}>
                          {x.day}
                        </Txt>
                      ))}
                    </View>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.lineSoft }}>
                  {[
                    ['#3f9e6a', 'Great · 80+'],
                    ['#f5a623', 'Okay · 65 to 79'],
                    ['#c4161c', 'Low · below 65'],
                  ].map(([color, label]) => (
                    <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color }} />
                      <Txt size={11.5} weight="700" color={C.ink2}>
                        {label}
                      </Txt>
                    </View>
                  ))}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 18, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.amber500 }} />
                    <Txt size={11.5} weight="700" color={C.amber700}>
                      Daily goal
                    </Txt>
                  </View>
                </View>
              </>
            ) : (
              <View onLayout={(e) => setChartW(e.nativeEvent.layout.width)}>
                <Svg width="100%" height={(chartW * H) / W || H} viewBox={`0 0 ${W} ${H}`}>
                  <Defs>
                    <SvgGrad id="trend" x1="0" x2="0" y1="0" y2="1">
                      <Stop offset="0" stopColor="#ff9f1c" stopOpacity={0.5} />
                      <Stop offset="1" stopColor="#ff9f1c" stopOpacity={0} />
                    </SvgGrad>
                  </Defs>
                  {[100, 50, 0].map((val) => {
                    const y = H - PB - (val / 100) * (H - PT - PB);
                    return (
                      <G key={val}>
                        <Line x1={PL} x2={W - PR} y1={y} y2={y} stroke="#f2e6d0" strokeDasharray="4 4" />
                        <SvgText x={PL - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#8a8174" fontWeight="600">
                          {val}%
                        </SvgText>
                      </G>
                    );
                  })}
                  <Path d={area} fill="url(#trend)" />
                  <Path d={line} fill="none" stroke="#ff9f1c" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  {pts.map((p, i) => (
                    <G key={i}>
                      <Circle cx={p[0]} cy={p[1]} r={4} fill="#fff" stroke="#ff9f1c" strokeWidth={2.5} />
                      {(i === 0 || i === 5 || i === trend.length - 1) && (
                        <SvgText x={p[0]} y={H - 6} textAnchor="middle" fontSize={10} fill="#8a8174" fontWeight="600">
                          {i === trend.length - 1 ? 'Now' : `W${i + 1}`}
                        </SvgText>
                      )}
                    </G>
                  ))}
                </Svg>
              </View>
            )}
          </Card>

          <Card style={{ padding: 14 }}>
            <Title num="Time distribution" title="Where your time goes" />
            {timeDist.length === 0 ? (
              <Txt size={13} color={C.muted}>
                No calendar events in your account yet—time split will appear once you add events.
              </Txt>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
                <Donut data={timeDist} />
                <View style={{ flex: 1, minWidth: 150, gap: 10 }}>
                  {timeDist.map((t) => (
                    <View key={t.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: t.color }} />
                      <Txt size={13} weight="700" style={{ flex: 1 }}>
                        {t.label}
                      </Txt>
                      <Txt size={13} weight="800" color={C.ink2}>
                        {t.value}%
                      </Txt>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </Card>

          <Card style={{ padding: 14 }}>
            <Title num="Habit consistency" title="By habit" />
            {habits.length === 0 && (
              <Txt size={13} color={C.muted}>
                No habits yet.
              </Txt>
            )}
            <View style={{ gap: 14 }}>
              {habits.map((h) => {
                const today = new Date();
                const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
                const created = h.createdAt ? new Date(h.createdAt) : today;
                const createdStart = new Date(created.getFullYear(), created.getMonth(), created.getDate()).getTime();
                const active = Math.min(h.history.length || 28, Math.max(1, Math.floor((todayStart - createdStart) / 86_400_000) + 1));
                const slice = h.history.slice(-active);
                const rate = Math.round((slice.reduce((a, b) => a + b, 0) / (slice.length || 1)) * 100);
                return (
                  <View key={h.id} style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Txt size={13.5} weight="700" numberOfLines={1} style={{ flex: 1 }}>
                        {h.name}
                      </Txt>
                      <Txt size={13} weight="800" color={C.amber700}>
                        {rate}%
                      </Txt>
                    </View>
                    <Progress value={rate} />
                  </View>
                );
              })}
            </View>
          </Card>

          {habits.length > 0 && (
            <Card style={{ padding: 14 }}>
              <Title num="Reports" title="Weekly & monthly summaries" />
              <View style={{ gap: 10 }}>
                {[
                  { kind: 'week' as const, title: 'This week summary', subtitle: `${totalTasks} tasks done · ${consistency}% habit consistency` },
                  { kind: 'month' as const, title: 'Monthly trend report', subtitle: `${goalRate}% goal achievement · avg score ${avg}` },
                  {
                    kind: 'week' as const,
                    title: 'Time & focus summary',
                    subtitle: timeDist[0] ? `Top focus: ${timeDist[0].label} (${timeDist[0].value}%)` : 'No scheduled time blocks yet',
                  },
                ].map((item) => (
                  <View key={item.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Txt size={13.5} weight="800">
                        {item.title}
                      </Txt>
                      <Txt size={11.5} color={C.muted}>
                        {item.subtitle}
                      </Txt>
                    </View>
                    <Button title="Share" size="sm" variant="ghost" icon="share-2" onPress={() => exportReport(item.kind)} />
                  </View>
                ))}
              </View>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
