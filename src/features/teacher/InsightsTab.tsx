import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ChevronRight, Clock3, Gauge, Target, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Segmented';
import { IconTile } from '@/components/ui/IconTile';
import { EmptyState, LevelChip, Spinner } from '@/components/ui/Misc';
import { Avatar } from '@/components/layout/Avatar';
import { ProgressBar } from '@/components/ui/Progress';
import { SKILL_INFO } from '@/lib/planner';
import { relativeTime } from '@/lib/date';
import { cn } from '@/lib/cn';
import { loadClassUsage, type StudentData } from '@/lib/teacher';
import { classSummary, PASS, spotLabel, studentInsight, type StudentInsight, type UsageRow } from '@/lib/classInsights';
import { ExportGrades } from './ExportGrades';

type Sort = 'attention' | 'score' | 'time' | 'name';

/** Score colour + label: colour is never the only cue (the number is always shown). */
const tone = (v: number | null) => (v == null ? 'var(--label-3)' : v >= 80 ? 'var(--green)' : v >= PASS ? 'var(--blue)' : v >= 50 ? 'var(--orange)' : 'var(--red)');

function Pct({ v }: { v: number | null }) {
  return (
    <span className="font-semibold tabular-nums" style={{ color: tone(v) }}>
      {v == null ? '—' : `${v}%`}
    </span>
  );
}

function Kpi({ icon, color, label, value, hint }: { icon: typeof Users; color: string; label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <IconTile icon={icon} color={color} size={26} />
        <span className="text-label-2 text-[13px] font-medium">{label}</span>
      </div>
      <div className="mt-1.5 text-[26px] font-bold tabular-nums">{value}</div>
      {hint && <div className="text-label-3 text-[11px]">{hint}</div>}
    </Card>
  );
}

const timeOf = (i: StudentInsight) => (i.usage ? `${Math.round(i.usage.minutes7)} min` : `${i.activeDays14} d`);

/** Class panel: progress, weak points and time of use for every student, plus the Excel export. */
export function InsightsTab({ students, loading }: { students: StudentData[] | null; loading: boolean }) {
  const [usage, setUsage] = useState<Map<string, UsageRow> | null | undefined>(undefined);
  const [sort, setSort] = useState<Sort>('attention');
  useEffect(() => {
    let live = true;
    void loadClassUsage(30).then((u) => live && setUsage(u));
    return () => {
      live = false;
    };
  }, []);

  const insights = useMemo(() => (students ?? []).map((s) => studentInsight(s, usage?.get(s.profile.id) ?? null)), [students, usage]);
  const sum = useMemo(() => classSummary(insights), [insights]);
  const avatars = useMemo(() => new Map((students ?? []).map((s) => [s.profile.id, s.avatar])), [students]);
  const rows = useMemo(() => {
    const r = [...insights];
    if (sort === 'name') return r.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'score') return r.sort((a, b) => (a.avgScore ?? 101) - (b.avgScore ?? 101));
    if (sort === 'time') return r.sort((a, b) => (a.usage?.minutes7 ?? a.activeDays14) - (b.usage?.minutes7 ?? b.activeDays14));
    return r.sort((a, b) => b.reasons.length - a.reasons.length || (b.daysIdle ?? 999) - (a.daysIdle ?? 999));
  }, [insights, sort]);

  if (!students)
    return (
      <div className="text-label-2 flex items-center justify-center gap-2 py-16">
        {loading && <Spinner className="h-5 w-5" />} Loading your class…
      </div>
    );
  if (!students.length) return <EmptyState icon={<Users size={44} />} title="No students yet" body="Share your class code. When they join, their progress, weak points and time of use show up here." />;

  const hasUsage = !!usage;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Users} color="var(--blue)" label="Active this week" value={`${sum.active7} / ${sum.students}`} />
        <Kpi icon={Gauge} color="var(--green)" label="Class average" value={sum.avgScore == null ? '—' : `${sum.avgScore}%`} hint="Scored activities, last 60 days" />
        <Kpi
          icon={Clock3}
          color="var(--purple)"
          label="Time this week"
          value={sum.minutes7 == null ? '—' : `${sum.minutes7} min`}
          hint={usage === undefined ? 'Loading…' : hasUsage ? `${sum.students ? Math.round((sum.minutes7 ?? 0) / sum.students) : 0} min per student` : 'Install 25_class_usage.sql to see minutes'}
        />
        <Kpi icon={AlertTriangle} color="var(--orange)" label="Need attention" value={String(sum.attention.length)} hint="Inactive, low scores or many items below 70%" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-4">
          <CardHeader title="Skills of the class" subtitle="Average score by skill (students with data)" />
          <ul className="mt-3 space-y-3">
            {sum.skills.map((k) => (
              <li key={k.skill}>
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-medium">{SKILL_INFO[k.skill].label}</span>
                  <span className="text-label-2 text-[12px]">
                    <Pct v={k.avg} /> · {k.n} student{k.n === 1 ? '' : 's'}
                  </span>
                </div>
                <ProgressBar value={(k.avg ?? 0) / 100} color={SKILL_INFO[k.skill].color} height={8} className="mt-1" />
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <CardHeader title="Hardest items" subtitle={`Units and lessons where most students scored below ${PASS}%`} />
          {sum.hardest.length ? (
            <ul className="divide-separator mt-2 divide-y">
              {sum.hardest.map((h) => (
                <li key={`${h.kind}:${h.key}`} className="flex items-center justify-between gap-3 py-2 text-[14px]">
                  <span className="min-w-0 truncate">{spotLabel(h.kind, h.key)}</span>
                  <span className="text-label-2 shrink-0 text-[12px]">
                    {h.students} student{h.students === 1 ? '' : 's'} · avg <Pct v={h.avg} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-label-2 mt-3 text-[14px]">Nothing below {PASS}% yet.</p>
          )}
        </Card>
      </div>

      {sum.attention.length > 0 && (
        <Card className="p-4">
          <CardHeader title="Who needs a hand" subtitle="Tap a student to see their work and assign a task" />
          <ul className="mt-2 flex flex-wrap gap-2">
            {sum.attention.slice(0, 12).map((i) => (
              <li key={i.id}>
                <Link to={`/teacher/student/${i.id}`} className="bg-fill-2 hover:bg-fill flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[13px] transition-colors">
                  <Avatar name={i.name} config={avatars.get(i.id)} size={26} />
                  <span className="font-semibold">{i.name}</span>
                  <span className="text-ink-orange">{i.reasons[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="flex items-center gap-2 pl-1">
            <Target size={17} className="text-ink-blue" />
            <span className="text-[16px] font-semibold">Student by student</span>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Segmented<Sort>
              size="sm"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'attention', label: 'Attention' },
                { value: 'score', label: 'Score' },
                { value: 'time', label: 'Time' },
                { value: 'name', label: 'Name' },
              ]}
            />
            <ExportGrades students={students} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="text-label-2 border-separator border-y text-[12px] font-medium">
              <tr>
                <th className="px-4 py-2">Student</th>
                <th className="px-2 py-2">{hasUsage ? 'Time (7 d)' : 'Active days (14 d)'}</th>
                <th className="px-2 py-2">Activities (7 d)</th>
                <th className="px-2 py-2">Average</th>
                <th className="px-2 py-2">Weakest skill</th>
                <th className="px-2 py-2">Below {PASS}%</th>
                <th className="px-2 py-2">Last use</th>
                <th className="w-6" />
              </tr>
            </thead>
            <tbody className="divide-separator divide-y">
              {rows.map((i) => (
                <tr key={i.id} className="hover:bg-fill-2 transition-colors">
                  <td className="px-4 py-2.5">
                    <Link to={`/teacher/student/${i.id}`} className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={i.name} config={avatars.get(i.id)} size={32} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-semibold">{i.name}</span>
                          <LevelChip level={i.level} />
                        </span>
                        {i.reasons.length > 0 && <span className="text-ink-orange block truncate text-[12px]">{i.reasons.join(' · ')}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 tabular-nums">{timeOf(i)}</td>
                  <td className="px-2 py-2.5 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Activity size={13} className="text-label-3" /> {i.acts7}
                    </span>
                  </td>
                  <td className="px-2 py-2.5">
                    <Pct v={i.avgScore} />
                  </td>
                  <td className="px-2 py-2.5">
                    {i.weakestSkill ? (
                      <span>
                        {SKILL_INFO[i.weakestSkill].label} <Pct v={i.skillAvg[i.weakestSkill]} />
                      </span>
                    ) : (
                      <span className="text-label-3">—</span>
                    )}
                  </td>
                  <td className="px-2 py-2.5" title={i.weakSpots.slice(0, 6).map((w) => `${spotLabel(w.kind, w.key)}: ${w.score}%`).join('\n')}>
                    <span className={cn('tabular-nums', i.weakSpots.length ? 'text-ink-orange font-semibold' : 'text-label-3')}>{i.weakSpots.length}</span>
                    {i.weakSpots[0] && <span className="text-label-2 ml-1.5 text-[12px]">{spotLabel(i.weakSpots[0].kind, i.weakSpots[0].key)}</span>}
                  </td>
                  <td className="text-label-2 px-2 py-2.5 text-[13px]">{i.last ? relativeTime(i.last) : 'never'}</td>
                  <td className="pr-3">
                    <Link to={`/teacher/student/${i.id}`} aria-label={`Open ${i.name}`}>
                      <ChevronRight size={17} className="text-label-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-label-3 border-separator border-t px-4 py-2 text-[11px]">
          Averages use scored activities from the last 60 days. The Excel file has a summary, every unit and lesson score (also on a 1.0–5.0 scale), skills and task status.
        </p>
      </Card>
    </div>
  );
}
