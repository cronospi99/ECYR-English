/**
 * A full iTEP Academic practice test: the five sections in order, each with its
 * own clock (10, 20, 20, 25 and 5 minutes). When a section's time is over the
 * current part is handed in and the rest of that section counts as unanswered.
 * The report gives a 0–6 score per skill and overall; writing and speaking can
 * be scored with AI at the end.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronDown, Loader2, Play, RotateCcw, Sparkles } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useProgress } from '@/store/progress';
import { SPEAKING_ITEP, WRITING_ITEP, criteriaMarkdown, examine, markPct, type CriteriaMark } from '@/lib/examiner';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { useExamHistory } from '@/store/examHistory';
import { saveWork } from '@/lib/work';
import { stopSpeaking } from '@/lib/speech';
import { TimerPill } from '@/features/toefl/parts';
import {
  ITEP_MOCKS,
  ITEP_SECTIONS,
  ITEP_TASKS,
  itepCefr,
  itepRef,
  itepScore,
  itepSets,
  loadItep,
  type ItepBank,
  type ItepSection,
  type ItepSpeaking,
  type ItepTaskId,
  type ItepWriting,
} from '@/content/itep';
import type { CefrLevel } from '@/content/types';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import { ItepPlayer } from './ItepPlayer';
import { ScoreBadge, type ItepOutcome } from './players';
import { ExamRunner } from '@/features/examkit/ExamRunner';
import { BlockList, gradeBlock, pointsOf, type Answer, type Block } from '@/features/examkit/blocks';
import { itepRunner } from './runner';

const OBJECTIVE = new Set<ItepSection>(['grammar', 'listening', 'reading']);
type Review = Partial<Record<ItepSection, { blocks: Block[]; answers: Answer[][] }>>;

type Bank = { [K in ItepTaskId]: ItepBank[K] };
const IDS = ITEP_TASKS.map((t) => t.id);

async function loadAll(): Promise<Bank> {
  const all = await Promise.all(IDS.map((id) => loadItep(id)));
  return Object.fromEntries(IDS.map((id, i) => [id, all[i]])) as Bank;
}

export function MockTest() {
  const [params] = useSearchParams();
  const test = Number(params.get('test') ?? '1');
  const { data, error } = useAsync(loadAll, []);
  if (!Number.isInteger(test) || test < 1 || test > ITEP_MOCKS) return <NotFound />;
  if (error) return <LoadError />;
  if (!data) return <PageLoader />;
  return <Runner key={test} test={test} bank={data} />;
}

interface Step {
  task: ItepTaskId;
  items: unknown[];
  /** Objective items in this part (0 for writing and speaking). */
  total: number;
}

function Runner({ test, bank }: { test: number; bank: Bank }) {
  const steps = useMemo(() => {
    const bySection = new Map<ItepSection, Step[]>();
    for (const t of ITEP_TASKS) {
      const set = itepSets(t.id, bank[t.id])[test - 1]!;
      const items = (bank[t.id] as unknown[]).slice(set.range[0], set.range[1]);
      const total = t.section === 'writing' || t.section === 'speaking' ? 0 : items.reduce<number>((n, it) => n + ((it as { questions?: unknown[] }).questions?.length ?? 1), 0);
      bySection.set(t.section, [...(bySection.get(t.section) ?? []), { task: t.id, items, total }]);
    }
    return bySection;
  }, [bank, test]);

  const [sec, setSec] = useState(-1); // -1 intro, 0..4 sections, 5 report
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [endAt, setEndAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState(false);
  const [results, setResults] = useState<Partial<Record<ItepTaskId, ItepOutcome>>>({});
  const handed = useRef(new Set<string>());
  const [review, setReview] = useState<Review>({});

  const section = ITEP_SECTIONS[sec];
  const sectionSteps = section ? steps.get(section.id)! : [];
  const current = sectionSteps[step];
  const left = Math.max(0, Math.round((endAt - now) / 1000));
  // Grammar, Listening and Reading run in the shared exam runner (its own clock and hand-in).
  const runner = useMemo(() => (section && OBJECTIVE.has(section.id) ? itepRunner(section.id, sectionSteps) : null), [section, sectionSteps]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left === 0 && !deadline) setDeadline(true);
  }, [running, left, deadline]);
  useEffect(() => () => stopSpeaking(), []);

  const startSection = () => {
    const t = Date.now();
    setNow(t);
    setEndAt(t + section!.minutes * 60_000);
    setStep(0);
    setDeadline(false);
    setRunning(true);
    window.scrollTo({ top: 0 });
  };

  const onDone = (r: ItepOutcome) => {
    if (!current) return;
    const key = `${sec}:${current.task}`;
    if (handed.current.has(key)) return;
    handed.current.add(key);
    setResults((m) => ({ ...m, [current.task]: r }));
    window.scrollTo({ top: 0 });
    if (deadline || step + 1 >= sectionSteps.length) {
      stopSpeaking();
      setRunning(false);
      setDeadline(false);
      setSec((s) => s + 1);
    } else setStep((s) => s + 1);
  };

  const onSectionDone = (blocks: Block[], answers: Answer[][]) => {
    if (!section || !runner) return;
    const res: Partial<Record<ItepTaskId, { correct: number; total: number }>> = {};
    blocks.forEach((b, k) => {
      const t = runner.owner.get(b.id);
      if (!t) return;
      const prev = res[t] ?? { correct: 0, total: 0 };
      res[t] = { correct: prev.correct + gradeBlock(b, answers[k] ?? []), total: prev.total + pointsOf(b) };
    });
    setResults((m) => ({ ...m, ...res }));
    setReview((m) => ({ ...m, [section.id]: { blocks, answers } }));
    stopSpeaking();
    setRunning(false);
    setDeadline(false);
    setSec((x) => x + 1);
    window.scrollTo({ top: 0 });
  };

  const restart = () => {
    handed.current.clear();
    setReview({});
    setResults({});
    setSec(-1);
    setRunning(false);
    setStep(0);
  };

  if (sec >= ITEP_SECTIONS.length) return <Report test={test} steps={steps} results={results} review={review} onRestart={restart} />;

  return (
    <Page back={{ to: '/itep', label: 'Simulador iTEP' }} eyebrow={`Simulador iTEP · Practice Test ${test}`} title={sec < 0 ? 'Full practice test' : `${section!.icon} ${section!.title}`} wide>
      <SectionRail sec={sec} />
      {sec < 0 ? (
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-24 -right-10 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: 'var(--orange)' }} aria-hidden />
          <div className="relative">
            <h2 className="text-[21px] font-bold">Antes de empezar</h2>
            <ul className="text-label-2 mt-3 space-y-2 text-[15.5px] leading-relaxed">
              <li>• Son cinco secciones seguidas, como en el examen real. Cada una tiene su propio reloj, que empieza cuando tocas “Empezar sección”.</li>
              <li>• Si se acaba el tiempo, se entrega lo que lleves y las partes que falten de esa sección cuentan sin responder.</li>
              <li>• Cada audio se escucha una sola vez y no hay respuestas durante el examen: al final ves tu puntaje de 0 a 6 por habilidad.</li>
              <li>• Para Speaking usa audífonos y un lugar tranquilo; el navegador pedirá permiso para el micrófono.</li>
            </ul>
            <Button className="mt-6 text-white" style={{ background: deep('var(--orange)', 70) }} onClick={() => setSec(0)}>
              Comenzar <ArrowRight size={17} />
            </Button>
          </div>
        </Card>
      ) : !running ? (
        <SectionIntro sec={sec} steps={sectionSteps} onStart={startSection} />
      ) : runner ? (
        <ExamRunner
          key={sec}
          exam="iTEP Academic"
          component={section!.title}
          color={section!.color}
          sections={runner.sections}
          seconds={section!.minutes * 60}
          plays={1}
          playsNote="En el iTEP cada audio se escucha una sola vez."
          finishLabel="Entregar la sección"
          onDone={(_, answers, blocks) => onSectionDone(blocks, answers)}
        />
      ) : (
        <>
          <div className="material sticky top-12 z-20 -mx-4 mb-4 flex items-center gap-3 px-4 py-2.5 sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:rounded-[16px] lg:px-4">
            <span className="text-[14px] font-semibold">
              {ITEP_TASKS.find((t) => t.id === current?.task)?.part} · {ITEP_TASKS.find((t) => t.id === current?.task)?.title}
            </span>
            <span className="text-label-3 text-[13px] tabular-nums">
              {step + 1}/{sectionSteps.length}
            </span>
            <span className="flex-1" />
            <TimerPill left={left} total={section!.minutes * 60} color={section!.color} />
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={`${sec}-${step}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.22 }}>
              {current && <ItepPlayer id={current.task} items={current.items} run={{ color: section!.color, onDone, deadline }} />}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </Page>
  );
}

function SectionRail({ sec }: { sec: number }) {
  return (
    <ol className="mb-5 grid grid-cols-5 gap-1.5" aria-label="Secciones">
      {ITEP_SECTIONS.map((s, i) => {
        const state = i < sec ? 'done' : i === sec ? 'now' : 'next';
        return (
          <li key={s.id} className="min-w-0">
            <div className="bg-fill h-1.5 overflow-hidden rounded-full">
              <motion.div className="h-full rounded-full" style={{ background: s.color }} initial={false} animate={{ width: state === 'next' ? '0%' : '100%' }} transition={{ duration: 0.4 }} />
            </div>
            <p className={cn('mt-1 truncate text-[12px] font-semibold', state === 'next' ? 'text-label-3' : '')} style={state === 'now' ? { color: ink(s.color) } : undefined}>
              {s.title}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function SectionIntro({ sec, steps, onStart }: { sec: number; steps: Step[]; onStart: () => void }) {
  const s = ITEP_SECTIONS[sec]!;
  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div className="pointer-events-none absolute -top-24 -right-10 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: s.color }} aria-hidden />
      <div className="relative">
        <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(s.color) }}>
          Sección {sec + 1} de 5 · {s.minutes} minutos
        </p>
        <h2 className="mt-1 text-[24px] font-bold">
          {s.icon} {s.title} <span className="text-label-2 font-normal">· {s.es}</span>
        </h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {steps.map((st) => {
            const t = ITEP_TASKS.find((x) => x.id === st.task)!;
            return (
              <li key={st.task} className="flex items-start gap-3 rounded-[14px] p-3" style={{ background: tint(s.color, 9) }}>
                <span className="text-[22px] leading-none" aria-hidden>
                  {t.icon}
                </span>
                <span>
                  <span className="block text-[15px] font-semibold">
                    {t.part} · {t.title}
                  </span>
                  <span className="text-label-2 block text-[13.5px] leading-snug">{t.what_es}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <Button className="mt-6 text-white" style={{ background: deep(s.color, 70) }} onClick={onStart}>
          <Play size={16} fill="currentColor" /> Empezar sección
        </Button>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------ report --

type Ai = { writing?: number; speaking?: number };
type Open = 'writing-1' | 'writing-2' | 'speaking-1' | 'speaking-2';
const OPEN_IDS: Open[] = ['writing-1', 'writing-2', 'speaking-1', 'speaking-2'];

function Report({ test, steps, results, review, onRestart }: { test: number; steps: Map<ItepSection, Step[]>; results: Partial<Record<ItepTaskId, ItepOutcome>>; review: Review; onRestart: () => void }) {
  const [shown, setShown] = useState<ItepSection | null>(null);
  const [ai, setAi] = useState<Ai>({});
  const [grading, setGrading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [marks, setMarks] = useState<Partial<Record<Open, CriteriaMark>>>({});
  const [open, setOpen] = useState<Open | null>(null);

  const objective = (id: ItepSection) => {
    const st = steps.get(id)!;
    const total = st.reduce((n, s) => n + s.total, 0);
    const correct = st.reduce((n, s) => {
      const r = results[s.task];
      return n + (r && 'correct' in r ? r.correct : 0);
    }, 0);
    return { correct, total, pct: total ? Math.round((correct / total) * 100) : 0 };
  };
  const g = objective('grammar');
  const l = objective('listening');
  const r = objective('reading');
  const text = (id: ItepTaskId) => {
    const o = results[id];
    return o && 'text' in o ? o.text.trim() : '';
  };
  const item = <K extends ItepTaskId>(id: K) => steps.get(ITEP_TASKS.find((t) => t.id === id)!.section)!.find((s) => s.task === id)!.items[0] as ItepBank[K][number];

  const rows: { id: ItepSection; pct: number | null; detail: string }[] = [
    { id: 'grammar', pct: g.pct, detail: `${g.correct} de ${g.total}` },
    { id: 'listening', pct: l.pct, detail: `${l.correct} de ${l.total}` },
    { id: 'reading', pct: r.pct, detail: `${r.correct} de ${r.total}` },
    { id: 'writing', pct: ai.writing ?? null, detail: ai.writing !== undefined ? 'según la IA' : 'sin calificar' },
    { id: 'speaking', pct: ai.speaking ?? null, detail: ai.speaking !== undefined ? 'según la IA' : 'sin calificar' },
  ];
  const graded = rows.filter((x): x is typeof x & { pct: number } => x.pct !== null);
  const overallPct = graded.reduce((a, b) => a + b.pct, 0) / graded.length;
  const overall = Math.round((graded.reduce((a, b) => a + itepScore(b.pct), 0) / graded.length) * 10) / 10;

  const given = useRef(false);
  useEffect(() => {
    if (given.current) return;
    given.current = true;
    const pct = Math.round(overallPct);
    useProgress.getState().award({ kind: 'exam', title: `iTEP · Practice Test ${test}`, skill: 'reading', xp: 30, score: pct, level: itepCefr(itepScore(pct)) as CefrLevel, ref: itepRef('mock', `test-${test}`) });
    useExamHistory.getState().add({
      exam: 'itep',
      kind: 'mock',
      skill: 'overall',
      title: `Practice Test ${test}`,
      pct,
      score: overall.toFixed(1),
      cefr: itepCefr(overall),
      sections: { grammar: itepScore(g.pct), listening: itepScore(l.pct), reading: itepScore(r.pct) },
    });
    for (const id of ['writing-1', 'writing-2'] as const) if (text(id)) void saveWork({ module: 'writing', task: `itep:mock:test-${test}:${id}`, prompt: item(id).prompt, content: text(id) });
    for (const id of ['speaking-1', 'speaking-2'] as const) if (text(id)) void saveWork({ module: 'speaking', task: `itep:mock:test-${test}:${id}`, prompt: item(id).prompt, content: text(id) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const grade = async () => {
    setErr(null);
    setGrading(true);
    try {
      const w = async (id: 'writing-1' | 'writing-2', n: 1 | 2): Promise<[Open, CriteriaMark] | null> => {
        const t = text(id);
        if (!t) return null;
        const p: ItepWriting = item(id);
        const exp = n === 1 ? 'a short, direct answer of about 100 words (target B1), 5 minutes' : 'a structured opinion essay of about 250 words (target C1), 20 minutes';
        return [id, await examine({ exam: `iTEP Academic Writing Task ${n}`, skill: 'writing', criteria: WRITING_ITEP, scale: 'cefr', text: t, task: p.prompt, expected: exp })];
      };
      const s = async (id: 'speaking-1' | 'speaking-2', n: 1 | 2): Promise<[Open, CriteriaMark] | null> => {
        const t = text(id);
        if (!t) return null;
        const p: ItepSpeaking = item(id);
        const exp = n === 1 ? 'a 45-second answer of about 60–110 words (target B1)' : 'a 60-second answer of about 90–150 words (target C1)';
        return [id, await examine({ exam: `iTEP Academic Speaking Part ${n}`, skill: 'speaking', criteria: SPEAKING_ITEP, scale: 'cefr', text: t, task: p.prompt, expected: exp })];
      };
      const got = (await Promise.all([w('writing-1', 1), w('writing-2', 2), s('speaking-1', 1), s('speaking-2', 2)])).filter((x): x is [Open, CriteriaMark] => !!x);
      const m: Partial<Record<Open, CriteriaMark>> = Object.fromEntries(got);
      const pc = (id: Open) => (m[id] ? markPct(m[id]!) : 0);
      const next = { writing: Math.round((pc('writing-1') + 2 * pc('writing-2')) / 3), speaking: Math.round((pc('speaking-1') + pc('speaking-2')) / 2) };
      setMarks(m);
      setAi(next);
      setOpen(got[0]?.[0] ?? null);
      for (const [id, mk] of got) {
        const sk = id.startsWith('writing') ? 'writing' : 'speaking';
        void saveWork({ module: sk, task: `itep:mock:test-${test}:${id}`, prompt: item(id).prompt, content: text(id), report: { feedback: criteriaMarkdown(mk, `iTEP ${itepScore(markPct(mk)).toFixed(1)} de 6`), score: markPct(mk) } });
      }
      for (const sk of ['writing', 'speaking'] as const) {
        const sc = itepScore(next[sk]);
        useExamHistory.getState().add({ exam: 'itep', kind: sk, skill: sk, title: `Practice Test ${test} · ${sk === 'writing' ? 'Writing' : 'Speaking'}`, pct: next[sk], score: sc.toFixed(1), cefr: itepCefr(sc) });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo calificar ahora. Intenta de nuevo en un momento.');
    } finally {
      setGrading(false);
    }
  };

  const weakest = [...graded].sort((a, b) => a.pct - b.pct)[0];
  const weakTask = weakest ? ITEP_TASKS.find((t) => t.section === weakest.id) : undefined;
  const anyText = ['writing-1', 'writing-2', 'speaking-1', 'speaking-2'].some((id) => text(id as ItepTaskId));

  return (
    <Page back={{ to: '/itep', label: 'Simulador iTEP' }} eyebrow={`Simulador iTEP · Practice Test ${test}`} title="Your score report" wide>
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-24 -left-12 h-72 w-72 rounded-full opacity-30 blur-3xl" style={{ background: 'var(--orange)' }} aria-hidden />
          <div className="pointer-events-none absolute -right-12 -bottom-24 h-72 w-72 rounded-full opacity-25 blur-3xl" style={{ background: 'var(--indigo)' }} aria-hidden />
          <div className="relative flex flex-wrap items-center gap-6">
            <ScoreBadge score={overall} color="var(--orange)" label="Overall" size={124} />
            <div className="min-w-[220px] flex-1">
              <p className="text-[22px] font-bold">
                Nivel estimado {itepCefr(overall)} · {overall.toFixed(1)} de 6
              </p>
              <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
                {graded.length < 5
                  ? 'Por ahora el promedio incluye gramática, escucha y lectura. Califica la escritura y el habla con IA para completar las cinco habilidades.'
                  : 'Promedio de las cinco habilidades, como en el examen real. Es una estimación para practicar.'}
              </p>
              <p className="text-ink-orange mt-1.5 text-[14px] font-semibold">+30 XP</p>
            </div>
          </div>

          <ul className="relative mt-6 space-y-3">
            {rows.map((row) => {
              const s = ITEP_SECTIONS.find((x) => x.id === row.id)!;
              const score = row.pct !== null ? itepScore(row.pct) : null;
              return (
                <li key={row.id} className="grid grid-cols-[28px_96px_1fr_auto] items-center gap-3">
                  <span className="text-[20px]" aria-hidden>
                    {s.icon}
                  </span>
                  <span className="text-[15px] font-semibold">{s.title}</span>
                  <span className="bg-fill h-2.5 overflow-hidden rounded-full">
                    <motion.span className="block h-full rounded-full" style={{ background: s.color }} initial={{ width: 0 }} animate={{ width: `${((score ?? 0) / 6) * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
                  </span>
                  <span className="min-w-[118px] text-right text-[14px] tabular-nums">
                    {score !== null ? (
                      <>
                        <b>{score.toFixed(1)}</b> · {itepCefr(score)} <span className="text-label-3">· {row.detail}</span>
                      </>
                    ) : (
                      <span className="text-label-3">{row.detail}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          {ai.writing === undefined && (
            <div className="relative mt-5 flex flex-wrap items-center gap-3">
              <Button variant="tinted" onClick={grade} disabled={grading || !anyText}>
                {grading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Calificar escritura y habla con IA
              </Button>
              {!anyText && <span className="text-label-2 text-[13.5px]">No hay texto ni voz para calificar.</span>}
            </div>
          )}
          {err && <p className="text-ink-red relative mt-3 text-[14px]">{err}</p>}
        </Card>
      </motion.div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {(['writing-1', 'writing-2', 'speaking-1', 'speaking-2'] as const).map((id) => {
          const t = ITEP_TASKS.find((x) => x.id === id)!;
          const s = ITEP_SECTIONS.find((x) => x.id === t.section)!;
          return (
            <Card key={id} className="p-4 sm:p-5">
              <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(s.color) }}>
                {s.title} · {t.part}
              </p>
              <p className="text-label-2 mt-1 text-[13.5px] leading-snug">{item(id).prompt}</p>
              <p className={cn('mt-2 line-clamp-6 text-[14.5px] leading-relaxed whitespace-pre-line', !text(id) && 'text-label-3 italic')}>{text(id) || 'Sin respuesta.'}</p>
            </Card>
          );
        })}
      </div>

      {Object.keys(marks).length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-[19px] font-bold">Informes del examinador IA</h2>
          {OPEN_IDS.filter((id) => marks[id]).map((id) => {
            const t = ITEP_TASKS.find((x) => x.id === id)!;
            const sec = ITEP_SECTIONS.find((x) => x.id === t.section)!;
            const mk = marks[id]!;
            const sc = itepScore(markPct(mk));
            const isOpen = open === id;
            return (
              <div key={id}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : id)}
                  aria-expanded={isOpen}
                  className="shadow-card bg-card flex w-full items-center gap-3 rounded-[18px] px-4 py-3.5 text-left"
                >
                  <span className="h-9 w-1.5 rounded-full" style={{ background: sec.color }} aria-hidden />
                  <span className="flex-1">
                    <span className="block text-[15.5px] font-semibold">
                      {sec.title} · {t.part}
                    </span>
                    <span className="text-label-2 text-[13.5px] tabular-nums">
                      {sc.toFixed(1)} de 6 · {itepCefr(sc)} · banda {mk.band.toFixed(1)} de 5
                    </span>
                  </span>
                  <ChevronDown size={18} className={cn('text-label-3 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="mt-3">
                    <CriteriaReport
                      mark={mk}
                      answer={text(id)}
                      color={sec.color}
                      headline={
                        <p className="text-[22px] font-bold tabular-nums">
                          iTEP ≈ {sc.toFixed(1)} <span className="text-label-2 text-[16px] font-semibold">de 6 · {itepCefr(sc)}</span>
                        </p>
                      }
                      scaleNote="Cada criterio va de 0 a 5. El puntaje iTEP sale del promedio: 5 de 5 equivale a 6.0 en la escala iTEP."
                    />
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {Object.keys(review).length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-[19px] font-bold">Revisión de respuestas</h2>
          {ITEP_SECTIONS.filter((x) => review[x.id]).map((x) => {
            const d = review[x.id]!;
            const isOpen = shown === x.id;
            const o = rows.find((row) => row.id === x.id)!;
            return (
              <Card key={x.id} className="p-0">
                <button type="button" className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={() => setShown(isOpen ? null : x.id)} aria-expanded={isOpen}>
                  <span className="text-[20px]" aria-hidden>
                    {x.icon}
                  </span>
                  <span className="flex-1 text-[16px] font-semibold">{x.title}</span>
                  <span className="text-label-2 text-[14px] tabular-nums">{o.detail}</span>
                  <ChevronDown size={18} className={cn('text-label-3 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-separator border-t p-3 sm:p-4">
                    <BlockList blocks={d.blocks} answers={d.answers} setAnswer={() => undefined} checked color={x.color} plays={9} />
                  </motion.div>
                )}
              </Card>
            );
          })}
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-2.5">
        <Button variant="gray" onClick={onRestart}>
          <RotateCcw size={17} /> Repetir este simulacro
        </Button>
        {weakTask && (
          <ButtonLink to={`/itep/${weakTask.id}`} className="text-white" style={{ background: deep('var(--orange)', 70) }}>
            Practicar {ITEP_SECTIONS.find((x) => x.id === weakTask.section)!.title}
          </ButtonLink>
        )}
        <ButtonLink to="/itep" variant="plain">
          Volver al Simulador iTEP
        </ButtonLink>
      </div>
      <p className="text-label-3 mt-6 text-[13px]">
        ¿Quieres ver las respuestas? Cada parte tiene su práctica con la clave y las explicaciones en <Link to="/itep?tab=practica" className="text-ink-blue font-semibold">el Simulador iTEP</Link>.
      </p>
    </Page>
  );
}
