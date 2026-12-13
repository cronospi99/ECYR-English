import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, ClipboardCheck, Copy, House, Lightbulb, MessagesSquare, Printer, School, Sigma, Sparkles, Users } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { LevelChip, PageLoader } from '@/components/ui/Misc';
import { LEVELS, loadLevel } from '@/content/levels';
import type { CefrLevel } from '@/content/types';
import { useAsync } from '@/hooks/useAsync';
import { DURATIONS, buildPlan, planText, sessionsOf, type StageKind } from '@/lib/lessonPlans';
import { unitTitleCase } from '@/features/vocabbank/util';
import { cn } from '@/lib/cn';
import { useClass } from './useClass';

const KIND: Record<StageKind, { icon: typeof BookOpen; color: string; label: string }> = {
  warmup: { icon: Sparkles, color: 'var(--orange)', label: 'Warm-up' },
  vocab: { icon: BookOpen, color: 'var(--blue)', label: 'Vocabulary' },
  grammar: { icon: Sigma, color: 'var(--purple)', label: 'Grammar' },
  practice: { icon: Users, color: 'var(--green)', label: 'Practice' },
  produce: { icon: MessagesSquare, color: 'var(--pink)', label: 'Production' },
  check: { icon: ClipboardCheck, color: 'var(--teal)', label: 'Check' },
  homework: { icon: House, color: 'var(--indigo)', label: 'Homework' },
};
const isLevel = (v: string | null): v is CefrLevel => !!v && LEVELS.some((l) => l.id === v);

/** Ready lesson plans (teachers): pick a level and a unit, get the whole class with times, built from the unit as it is. */
export default function LessonPlansPage() {
  const { isTeacher } = useClass();
  const [sp, setSp] = useSearchParams();
  const level: CefrLevel = isLevel(sp.get('level')) ? (sp.get('level') as CefrLevel) : 'A1';
  const unitN = Number(sp.get('unit')) || 0;
  const [minutes, setMinutes] = useState<number>(60);
  const [session, setSession] = useState(1);
  const [copied, setCopied] = useState(false);
  const { data: book, loading } = useAsync(() => loadLevel(level), [level]);
  const unit = book?.units.find((u) => u.n === unitN);
  const plan = useMemo(() => (unit ? buildPlan(level, unit, session, minutes) : null), [level, unit, session, minutes]);
  const go = (p: Record<string, string>) => { setSession(1); setSp(p, { replace: false }); };

  if (!isTeacher)
    return (
      <Page title="Lesson plans">
        <Card className="mx-auto max-w-md p-6 text-center">
          <School size={40} className="text-ink-orange mx-auto" />
          <h2 className="text-title-3 mt-3">Only for teachers</h2>
          <ButtonLink to="/profile" className="mt-4">Go to my profile</ButtonLink>
        </Card>
      </Page>
    );

  const copy = async () => {
    if (!plan) return;
    try { await navigator.clipboard.writeText(planText(plan)); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  let clock = 0;
  return (
    <Page
      wide
      back={unit ? { to: `/teacher/plans?level=${level}`, label: level } : { to: '/teacher?tab=material', label: 'Teacher' }}
      eyebrow={unit ? <span className="inline-flex items-center gap-2"><LevelChip level={level} /> Unit {unit.n}</span> : undefined}
      title={unit ? unitTitleCase(unit.title) : 'Lesson plans'}
      subtitle={unit ? unit.theme : 'A complete class for every unit, with times, built from the unit as it is in the course.'}
      actions={plan ? (
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={copy} className="bg-fill-2 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold active:scale-95">
            {copied ? <Check size={17} /> : <Copy size={17} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={() => window.print()} className="bg-fill-2 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold active:scale-95">
            <Printer size={17} /> Print
          </button>
        </div>
      ) : undefined}
    >
      <div className="mb-4 flex flex-wrap gap-2 print:hidden" role="tablist" aria-label="Level">
        {LEVELS.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={l.id === level} onClick={() => go({ level: l.id })}
            className={cn('h-10 rounded-full px-4 text-[15px] font-bold transition-colors', l.id === level ? 'text-white' : 'bg-fill-2')}
            style={l.id === level ? { background: l.color } : undefined}>
            {l.id}
          </button>
        ))}
      </div>

      {loading || !book ? <PageLoader /> : !unit ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="plans-units">
          {book.units.map((u) => {
            const n = sessionsOf(u);
            return (
              <li key={u.n}>
                <Link to={`/teacher/plans?level=${level}&unit=${u.n}`} className="rounded-card bg-card shadow-card flex h-full gap-3 p-4 transition-transform active:scale-[.99]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] text-[17px] font-black text-white" style={{ background: u.color }}>{u.n}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[17px] font-semibold">{unitTitleCase(u.title)}</span>
                    <span className="text-label-2 line-clamp-2 text-[14px]">{u.theme}</span>
                    <span className="text-label-3 mt-1 block text-[13px] font-semibold">{n === 1 ? '1 class' : `${n} classes`}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : plan && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
              <Segmented size="sm" value={String(minutes)} onChange={(v) => setMinutes(Number(v))} options={DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))} />
              {plan.sessions > 1 && (
                <Segmented size="sm" value={String(plan.session)} onChange={(v) => setSession(Number(v))} options={Array.from({ length: plan.sessions }, (_, i) => ({ value: String(i + 1), label: `Class ${i + 1}` }))} />
              )}
            </div>
            <p className="text-label-2 mb-3 text-[14px] font-semibold">Class {plan.session} of {plan.sessions} · {plan.minutes} minutes · {plan.stages.length} stages</p>
            <ol className="relative space-y-3" data-testid="plan-stages">
              {plan.stages.map((s, i) => {
                const k = KIND[s.kind];
                const from = clock;
                clock += s.minutes;
                return (
                  <li key={i} className="rounded-card bg-card shadow-card flex gap-3 p-4 break-inside-avoid">
                    <div className="flex w-14 shrink-0 flex-col items-center gap-1.5">
                      <span className="grid h-10 w-10 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${k.color} 16%, transparent)`, color: k.color }}><k.icon size={20} /></span>
                      <span className="text-[13px] font-bold tabular-nums">{s.minutes}′</span>
                      <span className="text-label-3 text-[11px] tabular-nums">{from}–{clock}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: k.color }}>{k.label}</p>
                      <h3 className="text-[17px] font-semibold">{s.title}</h3>
                      <p className="text-label-2 mt-0.5 text-[15px]">{s.lead}</p>
                      {s.items.length > 0 && (
                        <ul className={cn('mt-2 text-[15px]', s.kind === 'vocab' ? 'flex flex-wrap gap-1.5' : 'space-y-1')}>
                          {s.items.map((it, j) => s.kind === 'vocab'
                            ? <li key={j} className="bg-fill-2 rounded-full px-2.5 py-0.5 text-[14px] font-semibold">{it}</li>
                            : <li key={j} className="flex gap-2"><span aria-hidden className="text-label-3">•</span><span>{it}</span></li>)}
                        </ul>
                      )}
                      {s.detail && <p className="text-label-2 mt-2 flex gap-1.5 text-[14px]"><Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--yellow)]" />{s.detail}</p>}
                      {s.links.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2 print:hidden">
                          {s.links.map((l) => <Link key={l.to} to={l.to} className="inline-flex h-9 items-center rounded-full px-3.5 text-[14px] font-semibold" style={{ background: `color-mix(in srgb, ${k.color} 14%, transparent)`, color: `color-mix(in srgb, ${k.color} 75%, var(--label))` }}>{l.label}</Link>)}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
          <aside className="space-y-3 print:hidden">
            <Card className="p-4">
              <h3 className="text-[15px] font-semibold">By the end of the unit</h3>
              <ul className="text-label-2 mt-2 space-y-1.5 text-[14px]">{unit.overview.goals.map((g) => <li key={g} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--green)]" />{g}</li>)}</ul>
            </Card>
            {unit.board?.length ? (
              <Card className="p-4">
                <h3 className="text-[15px] font-semibold">Board layout</h3>
                <ul className="text-label-2 mt-2 space-y-1.5 text-[14px]">{unit.board.map((b) => <li key={b}>{b}</li>)}</ul>
              </Card>
            ) : null}
            <p className="text-label-3 px-1 text-[13px]">Everything here comes from the unit as it is in the course. For a plan built around your own topic, use Class thread.</p>
          </aside>
        </div>
      )}
    </Page>
  );
}
