/**
 * The "exam day" runner shared by the simulators: one screen at a time like a
 * computer-based test, a sticky bar with the exam, the part, the clock and
 * the question count, a question navigator (answered, flagged, current), a
 * flag for review, a review screen before handing in, and an automatic hand-in
 * when time runs out. Every screen stays mounted, so a recording keeps its
 * count of plays when the learner moves around.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { stopSpeaking } from '@/lib/speech';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import { BlockView, pointsOf, type Answer, type Block } from './blocks';
import { grade, type ObjectiveResult } from './ObjectiveRun';

export interface RunnerSection {
  /** "Part 2 · Text cohesion", "Grammar"… */
  label: string;
  blocks: Block[];
}

interface Screen {
  block: Block;
  section: string;
  /** Index of the block in the flat list. */
  k: number;
  /** First question number. */
  n0: number;
  points: number;
}

const filled = (a: Answer) => a !== undefined && a !== '';

export function ExamRunner({
  exam,
  component,
  color,
  sections,
  seconds,
  plays = 2,
  playsNote = 'Ya usaste las dos escuchas de esta grabación.',
  finishLabel = 'Entregar',
  hideLevel = true,
  onDone,
}: {
  /** "APTIS", "TOEFL iBT"… */
  exam: string;
  /** "Reading", "Core"… */
  component: string;
  color: string;
  sections: RunnerSection[];
  /** Clock for the whole component; 0 = no clock. */
  seconds: number;
  plays?: number;
  playsNote?: string;
  finishLabel?: string;
  /** Hide each block's CEFR badge while the clock runs, as the real exams do (the corrected review shows it again). */
  hideLevel?: boolean;
  onDone: (r: ObjectiveResult, answers: Answer[][], blocks: Block[]) => void;
}) {
  const reduce = useReducedMotion();
  const screens = useMemo(() => {
    const out: Screen[] = [];
    let n = 1;
    for (const s of sections)
      for (const b of s.blocks) {
        const points = pointsOf(b);
        out.push({ block: b, section: s.label, k: out.length, n0: n, points });
        n += points;
      }
    return out;
  }, [sections]);
  const blocks = useMemo(() => screens.map((s) => s.block), [screens]);
  const total = screens.reduce((a, s) => a + s.points, 0);

  const [answers, setAnswers] = useState<Answer[][]>(() => screens.map(() => []));
  const [cur, setCur] = useState(0);
  const [flags, setFlags] = useState<Set<number>>(() => new Set());
  const [nav, setNav] = useState(false);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  const submit = () => {
    if (done) return;
    setDone(true);
    stopSpeaking();
    onDone(grade(blocks, answers), answers, blocks);
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const [left] = useCountdown(seconds || 1, !!seconds && !done, () => submitRef.current());

  useEffect(() => () => stopSpeaking(), []);

  const go = (i: number) => {
    stopSpeaking();
    setReview(false);
    setNav(false);
    setCur(Math.max(0, Math.min(screens.length - 1, i)));
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
  };
  const openReview = () => {
    stopSpeaking();
    setNav(false);
    setReview(true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
  };
  const setAnswer = (k: number, i: number, a: Answer) => setAnswers((prev) => prev.map((row, j) => (j === k ? Object.assign([...row], { [i]: a }) : row)));
  const toggleFlag = (k: number) =>
    setFlags((f) => {
      const n = new Set(f);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const answeredPts = screens.reduce((a, s) => a + Array.from({ length: s.points }, (_, i) => filled(answers[s.k]?.[i])).filter(Boolean).length, 0);
  const screen = screens[cur];

  if (!screens.length)
    return (
      <Card className="p-6 text-center">
        <p className="text-[16px] font-semibold">Esta sección todavía no tiene preguntas.</p>
      </Card>
    );

  const navigator = (
    <Navigator screens={screens} answers={answers} flags={flags} cur={review ? -1 : cur} color={color} onGo={go} />
  );

  return (
    <div ref={top} className="scroll-mt-28">
      {/* Exam bar */}
      <div className="material sticky top-[calc(3rem+env(safe-area-inset-top))] z-30 -mx-4 mb-4 px-4 py-2.5 shadow-[0_1px_0_var(--separator)] sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="hidden shrink-0 rounded-[8px] px-2 py-1 text-[11.5px] font-black tracking-[0.08em] text-white uppercase sm:inline" style={{ background: deep(color, 70) }}>
            {exam}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] leading-tight font-bold">{component}</p>
            <p className="text-label-2 truncate text-[12.5px] leading-tight">{review ? 'Revisión antes de entregar' : screen?.section}</p>
          </div>
          <span className="text-label-2 hidden text-[13px] tabular-nums md:inline">
            {answeredPts}/{total} respondidas
          </span>
          {seconds > 0 && <TimerPill left={left} total={seconds} color={color} />}
          <button type="button" onClick={() => setNav((v) => !v)} className="bg-fill flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold lg:hidden" aria-expanded={nav} aria-label="Ver todas las preguntas">
            <LayoutGrid size={15} />
            <span className="tabular-nums">
              {screen ? (screen.points > 1 ? `${screen.n0}–${screen.n0 + screen.points - 1}` : screen.n0) : ''}
              <span className="text-label-2">/{total}</span>
            </span>
          </button>
        </div>
        <div className="bg-fill mt-2 h-1 overflow-hidden rounded-full" aria-hidden>
          <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${(answeredPts / Math.max(1, total)) * 100}%` }} transition={{ duration: reduce ? 0 : 0.35 }} />
        </div>
        <AnimatePresence>
          {nav && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden lg:hidden">
              <div className="max-h-[55dvh] overflow-y-auto pt-3 pb-1">{navigator}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
        <div className="min-w-0">
          {review ? (
            <ReviewScreen screens={screens} answers={answers} flags={flags} color={color} total={total} answered={answeredPts} onGo={go} onSubmit={submit} onBack={() => go(cur)} finishLabel={finishLabel} />
          ) : (
            screens.map((s) => (
              <div key={s.block.id + s.k} hidden={s.k !== cur}>
                <Card className="p-4 sm:p-6">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                      {s.section}
                    </span>
                    <span className="text-label-3 text-[12px] tabular-nums">
                      · {s.points > 1 ? `preguntas ${s.n0}–${s.n0 + s.points - 1}` : `pregunta ${s.n0}`}
                    </span>
                    <button type="button" onClick={() => toggleFlag(s.k)} aria-pressed={flags.has(s.k)} className={cn('ml-auto flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors', flags.has(s.k) ? 'text-white' : 'bg-fill text-label-2')} style={flags.has(s.k) ? { background: 'var(--orange)' } : undefined}>
                      <Flag size={14} fill={flags.has(s.k) ? 'currentColor' : 'none'} /> {flags.has(s.k) ? 'Marcada' : 'Marcar'}
                    </button>
                  </div>
                  <BlockView block={hideLevel && s.block.level ? { ...s.block, level: undefined } : s.block} answers={answers[s.k] ?? []} onChange={(i, a) => setAnswer(s.k, i, a)} checked={false} color={color} plays={plays} n0={s.n0} playsNote={playsNote} bare />
                </Card>
              </div>
            ))
          )}
        </div>
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <Card className="p-4">
            <p className="mb-2.5 text-[13px] font-bold">Preguntas</p>
            {navigator}
            <Button variant="tinted" size="sm" className="mt-4 w-full" onClick={openReview}>
              Revisar y entregar
            </Button>
          </Card>
        </aside>
      </div>

      {!review && (
        <div className="material shadow-card sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2 rounded-[18px] p-2 sm:gap-3 sm:p-2.5 lg:bottom-4">
          <Button variant="gray" onClick={() => go(cur - 1)} disabled={cur === 0} aria-label="Anterior">
            <ArrowLeft size={17} />
            <span className="hidden sm:inline">Anterior</span>
          </Button>
          <span className="text-label-2 min-w-0 flex-1 truncate text-center text-[13.5px] tabular-nums">
            Pantalla {cur + 1} de {screens.length}
          </span>
          {cur < screens.length - 1 ? (
            <Button className="shrink-0 text-white" style={{ background: deep(color, 70) }} onClick={() => go(cur + 1)}>
              Siguiente <ArrowRight size={17} />
            </Button>
          ) : (
            <Button className="shrink-0 text-white" style={{ background: deep(color, 70) }} onClick={openReview}>
              Revisar <ArrowRight size={17} />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Navigator({ screens, answers, flags, cur, color, onGo }: { screens: Screen[]; answers: Answer[][]; flags: Set<number>; cur: number; color: string; onGo: (k: number) => void }) {
  const groups: { label: string; items: Screen[] }[] = [];
  for (const s of screens) {
    const g = groups[groups.length - 1];
    if (g && g.label === s.section) g.items.push(s);
    else groups.push({ label: s.section, items: [s] });
  }
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="text-label-2 mb-1.5 truncate text-[11.5px] font-semibold tracking-wide uppercase">{g.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.items.flatMap((s) =>
              Array.from({ length: s.points }, (_, i) => {
                const n = s.n0 + i;
                const on = filled(answers[s.k]?.[i]);
                const here = s.k === cur;
                const flag = flags.has(s.k);
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onGo(s.k)}
                    aria-label={`Pregunta ${n}${on ? ', respondida' : ', sin responder'}${flag ? ', marcada' : ''}`}
                    aria-current={here ? 'step' : undefined}
                    className={cn('relative flex h-8 w-8 items-center justify-center rounded-[9px] text-[12.5px] font-bold tabular-nums transition-transform active:scale-95', !on && 'bg-fill text-label-2')}
                    style={{ background: on ? tint(color, 24) : undefined, color: on ? ink(color) : undefined, boxShadow: here ? `0 0 0 2px var(--card), 0 0 0 3.5px ${color}` : undefined }}
                  >
                    {n}
                    {flag && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--card)]" style={{ background: 'var(--orange)' }} aria-hidden />}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      ))}
      <div className="text-label-2 flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11.5px]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: tint(color, 40) }} /> Respondida
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="bg-fill h-2.5 w-2.5 rounded-[3px] ring-1 ring-[var(--separator)]" /> Pendiente
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--orange)' }} /> Marcada
        </span>
      </div>
    </div>
  );
}

function ReviewScreen({ screens, answers, flags, color, total, answered, onGo, onSubmit, onBack, finishLabel }: { screens: Screen[]; answers: Answer[][]; flags: Set<number>; color: string; total: number; answered: number; onGo: (k: number) => void; onSubmit: () => void; onBack: () => void; finishLabel: string }) {
  const pending = total - answered;
  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-25 blur-3xl" style={{ background: color }} aria-hidden />
      <div className="relative">
        <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
          Antes de entregar
        </p>
        <p className="mt-1 text-[22px] leading-tight font-bold">{pending ? `Te faltan ${pending} de ${total} preguntas` : 'Respondiste todas las preguntas'}</p>
        <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
          {flags.size ? `Marcaste ${flags.size} ${flags.size === 1 ? 'pantalla' : 'pantallas'} para revisar. ` : ''}Toca un número para volver a esa pregunta. Una vez entregues no podrás cambiar respuestas.
        </p>
        <div className="mt-5">
          <Navigator screens={screens} answers={answers} flags={flags} cur={-1} color={color} onGo={onGo} />
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button variant="gray" onClick={onBack}>
            <X size={16} /> Seguir respondiendo
          </Button>
          <Button className="text-white" style={{ background: `linear-gradient(145deg, ${color}, ${deep(color, 60)})` }} onClick={onSubmit}>
            <Send size={16} /> {finishLabel}
          </Button>
        </div>
      </div>
    </Card>
  );
}
