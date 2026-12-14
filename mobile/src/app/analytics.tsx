import { useRouter } from 'expo-router';
import { Alert, Share, View } from 'react-native';
import { Button, Card, Loading, Ring, Screen, SectionHead, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useFetch } from '@/lib/data';
import { C } from '@/theme';

type Analytics = {
  weeklyScores: { day: string; score: number; tasks: number }[];
  monthlyTrend: number[];
  timeDistribution: { label: string; value: number; color: string }[];
  habitConsistency: number;
  goalRate: number;
  totalTasksDone: number;
  totalTasks: number;
};

function Bars({ values, labels }: { values: number[]; labels?: string[] }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 110 }}>
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
          <View style={{ width: '100%', height: `${Math.max(4, v) * 0.78}%`, borderRadius: 6, backgroundColor: C.amber400 }} />
          {labels && (
            <Txt size={10} color={C.muted}>
              {labels[i]}
            </Txt>
          )}
        </View>
      ))}
    </View>
  );
}

export default function Analytics() {
  const router = useRouter();
  const { data, loading, refreshing, refresh } = useFetch<Analytics>('/api/analytics');
  const exportReport = async () => {
    try {
      const report = await api<unknown>('/api/analytics/export?range=week');
      await Share.share({ title: 'Analytics report', message: JSON.stringify(report, null, 2) });
    } catch (e) {
      Alert.alert('Could not export', (e as Error).message);
    }
  };
  const completion = data && data.totalTasks ? Math.round((data.totalTasksDone / data.totalTasks) * 100) : 0;
  return (
    <Screen title="Analytics" subtitle="Your productivity at a glance" back={() => router.back()} action={<Button title="Export" size="sm" variant="outline" onPress={exportReport} />} refreshing={refreshing} onRefresh={refresh}>
      {loading || !data ? (
        <Loading />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { label: 'Tasks done', v: completion },
              { label: 'Habits', v: data.habitConsistency },
              { label: 'Goals', v: data.goalRate },
            ].map((r) => (
              <Card key={r.label} style={{ flex: 1, alignItems: 'center', padding: 10, gap: 6, borderRadius: 18 }}>
                <Ring value={r.v} size={64} stroke={7}>
                  <Txt size={13} weight="800">
                    {r.v}%
                  </Txt>
                </Ring>
                <Txt size={11.5} color={C.muted}>
                  {r.label}
                </Txt>
              </Card>
            ))}
          </View>
          <Card>
            <SectionHead icon="bar-chart-2" title="This week" />
            <Bars values={data.weeklyScores.map((d) => d.score)} labels={data.weeklyScores.map((d) => d.day[0])} />
          </Card>
          <Card>
            <SectionHead icon="trending-up" title="12-week trend" />
            <Bars values={data.monthlyTrend} />
          </Card>
          <Card>
            <SectionHead icon="pie-chart" title="Time distribution" />
            <View style={{ gap: 10 }}>
              {data.timeDistribution.map((t) => (
                <View key={t.label} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Txt size={12.5} weight="600">
                      {t.label}
                    </Txt>
                    <Txt size={12.5} weight="700" color={C.ink2}>
                      {t.value}%
                    </Txt>
                  </View>
                  <View style={{ height: 7, borderRadius: 4, backgroundColor: C.track, overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${t.value}%`, backgroundColor: t.color, borderRadius: 4 }} />
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
