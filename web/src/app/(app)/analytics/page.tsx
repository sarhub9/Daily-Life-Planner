"use client";

import { ArrowUpRight, Download, Flame, Target } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { AnalyticsSkeleton } from "@/components/skeletons";
import { useCachedQuery } from "@/lib/data-cache";
import {
  Badge,
  Button,
  Card,
  Progress,
  PageHeader,
  Ring,
  SectionTitle,
  Segmented,
} from "@/components/ui";
import { grad, darken, lighten } from "@/lib/color";
import { HabitIcon } from "@/components/habit-icon";
import {
  goals as mockGoals,
  habits as mockHabits,
  monthlyTrend as mockMonthlyTrend,
  timeDistribution as mockTimeDistribution,
  weeklyScores as mockWeeklyScores,
} from "@/lib/mock";
import type { Habit } from "@/lib/types";

function Donut({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const offsets = data.map((_, i) =>
    data.slice(0, i).reduce((a, d) => a + (d.value / total) * c, 0),
  );
  return (
    <svg viewBox="0 0 140 140" className="size-40 -rotate-90" role="img" aria-label="Time distribution">
      <defs>
        {data.map((d, i) => (
          <linearGradient key={d.label} id={`donut${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={lighten(d.color, 0.1)} />
            <stop offset="45%" stopColor={d.color} />
            <stop offset="100%" stopColor={darken(d.color, 0.45)} />
          </linearGradient>
        ))}
      </defs>
      <circle cx="70" cy="70" r={r} fill="none" className="stroke-amber-100" strokeWidth="18" />
      {data.map((d, i) => {
        const len = (d.value / total) * c;
        return (
          <circle
            key={d.label}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={`url(#donut${i})`}
            strokeWidth="18"
            strokeDasharray={`${Math.max(len - 3, 0)} ${c - len + 3}`}
            strokeDashoffset={-offsets[i]}
          />
        );
      })}
    </svg>
  );
}

const GOAL = 75;

function scoreSignal(v: number) {
  if (v >= 80) return { color: "#3f9e6a", label: "Great" };
  if (v >= 65) return { color: "#f5a623", label: "Okay" };
  return { color: "#c4161c", label: "Low" };
}

interface AnalyticsPayload {
  weeklyScores: typeof mockWeeklyScores;
  scoreDelta?: number;
  monthlyTrend: number[];
  timeDistribution: typeof mockTimeDistribution;
  habitConsistency: number;
  goalRate: number;
  habits: Habit[];
}

const mockAnalytics: AnalyticsPayload = {
  weeklyScores: mockWeeklyScores,
  scoreDelta: 6,
  monthlyTrend: mockMonthlyTrend,
  timeDistribution: mockTimeDistribution,
  habitConsistency: Math.round(
    (mockHabits.reduce((a, h) => a + h.history.reduce((x, y) => x + y, 0), 0) /
      (mockHabits.length * 28)) *
      100,
  ),
  goalRate: Math.round(mockGoals.reduce((a, g) => a + g.progress, 0) / mockGoals.length),
  habits: mockHabits,
};

const emptyAnalytics: AnalyticsPayload = {
  weeklyScores: [],
  scoreDelta: 0,
  monthlyTrend: [0, 0],
  timeDistribution: [],
  habitConsistency: 0,
  goalRate: 0,
  habits: [],
};

export default function AnalyticsPage() {
  const { dbReady } = useAuth();
  const [range, setRange] = useState<"week" | "month">("week");
  const [exporting, setExporting] = useState(false);

  const exportReport = async () => {
    if (!dbReady || exporting) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/analytics/export?range=${encodeURIComponent(range)}`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const disp = res.headers.get("Content-Disposition");
      const match = disp?.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? `analytics-${range}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };
  const { data, loading } = useCachedQuery<AnalyticsPayload>(
    "/api/analytics",
    dbReady,
    dbReady ? emptyAnalytics : mockAnalytics,
  );
  const { weeklyScores, scoreDelta, monthlyTrend, timeDistribution, habits, habitConsistency: consistency, goalRate } =
    dbReady ? data : mockAnalytics;

  const avg = weeklyScores.length
    ? Math.round(weeklyScores.reduce((a, d) => a + d.score, 0) / weeklyScores.length)
    : 0;
  const best = weeklyScores.reduce((m, d) => (d.score > m.score ? d : m), weeklyScores[0] ?? { day: "Mon", score: 0, tasks: 0 });
  const totalTasks = weeklyScores.reduce((a, d) => a + d.tasks, 0);

  // trend line (0..100 scale)
  const W = 560, H = 190, PL = 34, PR = 16, PT = 16, PB = 26;
  const trendData = monthlyTrend.length >= 2 ? monthlyTrend : [0, 0];
  const pts = trendData.map((v, i) => [
    PL + (i * (W - PL - PR)) / (trendData.length - 1),
    H - PB - (Math.min(100, Math.max(0, v)) / 100) * (H - PT - PB),
  ]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0]},${H - PB} L${pts[0][0]},${H - PB} Z`;

  return (
    <>
      <PageHeader
        eyebrow="Productivity analytics"
        title="Analytics"
        description="Understand where your time goes and how consistent you've been."
        actions={
          <>
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: "week", label: "Weekly" },
                { value: "month", label: "Monthly" },
              ]}
            />
            <Button
              variant="outline"
              type="button"
              disabled={!dbReady || loading || exporting}
              onClick={() => void exportReport()}
            >
              <Download size={19} /> {exporting ? "Exporting…" : "Export report"}
            </Button>
          </>
        }
      />

      {loading ? (
        <AnalyticsSkeleton />
      ) : (
      <>
      <div className="mb-5 grid grid-cols-2 gap-4 sm:mb-6 sm:gap-4 lg:grid-cols-4">
        <Card className="col-span-2 flex items-center gap-5 p-5 sm:p-5 lg:col-span-1">
          <Ring value={avg} size={72} stroke={8}>
            <span className="text-sm font-extrabold">{avg}</span>
          </Ring>
          <div>
            <p className="text-sm font-bold">Productivity score</p>
            {(() => {
              const delta = scoreDelta ?? 0;
              if (delta > 0) {
                return <Badge tone="green"><ArrowUpRight size={15} /> +{delta} vs last week</Badge>;
              }
              if (delta < 0) {
                return <Badge tone="red">{delta} vs last week</Badge>;
              }
              return <Badge tone="gray">No change vs last week</Badge>;
            })()}
          </div>
        </Card>
        <Card className="p-5 sm:p-5">
          <p className="text-sm font-bold">Tasks completed</p>
          <p className="mt-2 text-3xl font-extrabold">{totalTasks}</p>
          <p className="text-xs text-muted">this week</p>
        </Card>
        <Card className="p-5 sm:p-5">
          <p className="flex items-center gap-2 text-sm font-bold"><Flame size={20} className="text-ink-2" /> Habit consistency</p>
          <p className="mt-2 text-3xl font-extrabold">{consistency}%</p>
          <Progress value={consistency} className="mt-2" />
        </Card>
        <Card className="col-span-2 p-5 sm:p-5 lg:col-span-1">
          <p className="flex items-center gap-2 text-sm font-bold"><Target size={20} className="text-ink-2" /> Goal achievement</p>
          <p className="mt-2 text-3xl font-extrabold">{goalRate}%</p>
          <Progress value={goalRate} className="mt-2" />
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="p-7 lg:col-span-3">
          <SectionTitle
            num="Daily score"
            title={range === "week" ? "This week" : "12-week completion trend"}
          />
          {range === "week" ? (
            <>
              <div className="mb-5 flex flex-wrap gap-4">
                <span className="rounded-full border border-line bg-[var(--glass)] backdrop-blur-lg px-3 py-1 text-xs font-bold">
                  Average <span className="ml-1 text-amber-700">{avg}</span>
                </span>
                <span className="rounded-full border border-line bg-[var(--glass)] backdrop-blur-lg px-3 py-1 text-xs font-bold">
                  Best day{" "}
                  <span className="ml-1 text-amber-700">
                    {best.day} · {best.score}
                  </span>
                </span>
                <span className="rounded-full border border-line bg-[var(--glass)] backdrop-blur-lg px-3 py-1 text-xs font-bold">
                  Goal <span className="ml-1 text-amber-700">{GOAL}</span>
                </span>
              </div>

              <div className="flex gap-4">
                <div className="flex h-60 flex-col justify-between pb-7 text-[13px] sm:text-[15px] font-semibold text-muted">
                  {[100, 75, 50, 25, 0].map((v) => (
                    <span key={v} className="leading-none">{v}</span>
                  ))}
                </div>
                <div className="relative h-60 flex-1">
                  <div className="absolute inset-x-0 bottom-7 top-0">
                    {[0, 25, 50, 75, 100].map((v) => (
                      <div
                        key={v}
                        className={
                          v === GOAL
                            ? "absolute inset-x-0 border-t-2 border-dashed border-amber-500/70"
                            : "absolute inset-x-0 border-t border-line-soft"
                        }
                        style={{ bottom: `${v}%` }}
                      />
                    ))}
                    <div className="absolute inset-0 flex">
                      {weeklyScores.map((d, wi) => {
                        const sg = scoreSignal(d.score);
                        return (
                          <div key={d.day} className="group relative flex-1" title={`${d.day}: ${d.score} · ${sg.label}`}>
                            <div
                              className="ui-signal bar-grow absolute bottom-0 left-1/2 w-2.5 -translate-x-1/2 rounded-full shadow-sm transition-all group-hover:w-3.5"
                              style={{ height: `${d.score}%`, background: grad(sg.color), ["--i" as string]: wi }}
                            >
                              <span
                                className="absolute -top-7 left-1/2 -translate-x-1/2 text-xs font-extrabold"
                                style={{ color: sg.color }}
                              >
                                {d.score}
                              </span>
                              <span
                                className="absolute -top-1.5 left-1/2 size-3.5 -translate-x-1/2 rounded-full border-2 border-white"
                                style={{ background: sg.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex h-7 items-end">
                    {weeklyScores.map((d) => (
                      <span key={d.day} className="flex-1 text-center text-[13px] sm:text-[15px] font-bold text-ink-2">
                        {d.day}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-soft pt-3 text-xs font-semibold text-ink-2">
                <span className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: grad("#3f9e6a") }} /> Great · 80+</span>
                <span className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: grad("#f5a623") }} /> Okay · 65 to 79</span>
                <span className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: grad("#c4161c") }} /> Low · below 65</span>
                <span className="ml-auto flex items-center gap-1.5 text-amber-700"><span className="w-5 border-t-2 border-dashed border-amber-500" /> Daily goal</span>
              </div>
            </>
          ) : (
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Completion trend">
              <defs>
                <linearGradient id="trend" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#ff9f1c" stopOpacity=".5" />
                  <stop offset="100%" stopColor="#ff9f1c" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[100, 50, 0].map((val) => {
                const y = H - PB - (val / 100) * (H - PT - PB);
                return (
                  <g key={val}>
                    <line x1={PL} x2={W - PR} y1={y} y2={y} stroke="#f6ecdb" strokeDasharray="4 4" />
                    <text x={PL - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#8a8174" fontWeight="600">
                      {val}%
                    </text>
                  </g>
                );
              })}
              <path d={area} fill="url(#trend)" />
              <path d={line} fill="none" stroke="#ff9f1c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {pts.map((p, i) => (
                <g key={i}>
                  <circle cx={p[0]} cy={p[1]} r="4" className="fill-surface" stroke="#ff9f1c" strokeWidth="2.5" />
                  {(i === 0 || i === 5 || i === trendData.length - 1) && (
                    <text x={p[0]} y={H - 6} textAnchor="middle" fontSize="11" fill="#8a8174" fontWeight="600">
                      {i === trendData.length - 1 ? "Now" : `W${i + 1}`}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          )}
        </Card>

        <Card className="p-7 lg:col-span-2">
          <SectionTitle num="Time distribution" title="Where your time goes" />
          {timeDistribution.length === 0 ? (
            <p className="text-sm text-muted">No calendar events in your account yet—time split will appear once you add events.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              <Donut data={timeDistribution} />
              <ul className="flex-1 space-y-2.5 text-sm">
                {timeDistribution.map((d) => (
                  <li key={d.label} className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ background: grad(d.color) }} />
                    <span className="font-semibold">{d.label}</span>
                    <span className="ml-auto font-bold text-ink-2">{d.value}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="p-7 lg:col-span-3">
          <SectionTitle num="Habit consistency" title="By habit" />
          <div className="space-y-5">
            {habits.map((h) => {
              const today = new Date();
              const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
              const created = h.createdAt ? new Date(h.createdAt) : today;
              const createdStart = new Date(created.getFullYear(), created.getMonth(), created.getDate()).getTime();
              const activeDays = Math.min(h.history.length || 28, Math.max(1, Math.floor((todayStart - createdStart) / 86_400_000) + 1));
              const slice = h.history.slice(-activeDays);
              const rate = Math.round((slice.reduce((a, b) => a + b, 0) / (slice.length || 1)) * 100);
              return (
                <div key={h.id}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="flex items-center gap-2 font-semibold"><HabitIcon name={h.icon} size={19} className="text-amber-600" />{h.name}</span>
                    <span className="font-bold text-amber-700">{rate}%</span>
                  </div>
                  <Progress value={rate} />
                </div>
              );
            })}
          </div>
        </Card>

        {habits.length > 0 && (
        <Card className="p-7 lg:col-span-2">
          <SectionTitle num="Reports" title="Weekly & monthly summaries" />
          <ul className="space-y-4">
            {[
              {
                title: "This week summary",
                subtitle: `${totalTasks} tasks done · ${consistency}% habit consistency`,
              },
              {
                title: "Monthly trend report",
                subtitle: `${goalRate}% goal achievement · avg score ${avg}`,
              },
              {
                title: "Time & focus summary",
                subtitle: timeDistribution[0]
                  ? `Top focus: ${timeDistribution[0].label} (${timeDistribution[0].value}%)`
                  : "No scheduled time blocks yet",
              },
            ].map((item) => (
              <li key={item.title} className="flex items-center gap-4 rounded-2xl border border-line bg-[var(--glass)] backdrop-blur-lg p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{item.title}</p>
                  <p className="text-xs text-muted">{item.subtitle}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => {
                    const win = window.open("", "_blank", "width=760,height=640");
                    if (win) {
                      win.document.write(`<!doctype html><html><head><title>${item.title}</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#1d1a16}h1{font-size:22px;margin-bottom:8px}p{color:#555;margin:6px 0}ul{margin-top:16px;padding-left:20px}</style></head><body><h1>${item.title}</h1><p>${item.subtitle}</p><ul><li>Productivity score: ${avg}</li><li>Tasks completed this week: ${totalTasks}</li><li>Habit consistency: ${consistency}%</li><li>Goal achievement: ${goalRate}%</li></ul></body></html>`);
                      win.document.close();
                      win.focus();
                      win.print();
                    } else {
                      window.print();
                    }
                  }}
                >
                  <Download size={17} /> PDF
                </Button>
              </li>
            ))}
          </ul>
        </Card>
        )}
      </div>
      </>
      )}
    </>
  );
}
