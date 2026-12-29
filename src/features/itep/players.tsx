/**
 * iTEP Academic practice players. Each one works on its own (practice: shows
 * the key, the explanations and the score, and gives XP) or inside the full
 * practice test (mock: no feedback, the parent collects the result and moves on;
 * `deadline` makes it hand in whatever is done when the section time runs out).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, CheckCircle2, Eye, Loader2, Mic, RotateCcw, Send, Sparkles, Square, Trophy, Volume2, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { speakAs, stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { SPEAKING_ITEP, WRITING_ITEP, criteriaMarkdown, examine, markPct, type CriteriaMark } from '@/lib/examiner';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { useExamHistory } from '@/store/examHistory';
import { saveWork } from '@/lib/work';
import { ListenPlayer, Mcq, TimerPill, mcqScore, useCountdown } from '@/features/toefl/parts';
import { useRecognizer } from '@/features/toefl/players';
import { wordsIn } from '@/content/toefl';
import {
  itepCefr,
  itepRef,
  itepScore,
  splitErrorSentence,
  type ErrorIdItem,
  type FillBlankItem,
  type ItepListening,
  type ItepReading,
  type ItepSpeaking,
  type ItepTask,
  type ItepWriting,
  type ShortTalk,
} from '@/content/itep';
import type { CefrLevel } from '@/content/types';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';

export type ItepOutcome = { correct: number; total: number } | { text: string };

export interface ItepRun {
  color: string;
  /** Practice mode: which set this is, for XP and "next". */
  practice?: { task: ItepTask; setId: string; setTitle: string; next?: string };
  /** Full test mode: no feedback; the result goes to `onDone`. */
  onDone?: (r: ItepOutcome) => void;
  /** Full test: the section time is over, hand in now. */
  deadline?: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const fmt = (s: number) => s.toFixed(1);

// ------------------------------------------------------------ result card --

export function ItepResult({
  run,
  pct,
  detail,
  onRetry,
  award = true,
  children,
}: {
  run: ItepRun;
  pct: number;
  detail: string;
  onRetry: () => void;
  award?: boolean;
  children?: ReactNode;
}) {
  const p = run.practice!;
  const score = itepScore(pct);
  const cefr = itepCefr(score);
  const xp = 5 + Math.round(pct / 10);
  const given = useRef(false);
  useEffect(() => {
    if (given.current || !award) return;
    given.current = true;
    useProgress.getState().award({ kind: p.task.skill, title: `iTEP · ${p.task.title} · ${p.setTitle}`, skill: p.task.skill, xp, score: pct, level: cefr as CefrLevel, ref: itepRef(p.task.id, p.setId) });
    useExamHistory.getState().add({ exam: 'itep', kind: 'practice', skill: p.task.skill, title: `${p.task.title} · ${p.setTitle}`, pct, score: fmt(score), cefr });
  }, [award, cefr, pct, p, xp, score]);
  const c = run.color;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-40 blur-3xl" style={{ background: c }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <ScoreBadge score={score} color={c} />
          <div className="min-w-[200px] flex-1">
            <p className="flex items-center gap-2 text-[20px] font-bold">
              <Trophy size={20} style={{ color: ink(c) }} /> {pct}% · {detail}
            </p>
            <p className="text-label-2 mt-1 text-[14.5px] leading-relaxed">
              Puntaje estimado {fmt(score)} de 6 (≈ {cefr}). Es una aproximación con esta parte; en el examen real cada habilidad combina todas sus partes.
            </p>
            {award && (
              <p className="mt-1.5 text-[14px] font-semibold" style={{ color: ink(c) }}>
                +{xp} XP
              </p>
            )}
          </div>
        </div>
        {children && <div className="relative mt-5">{children}</div>}
        <div className="relative mt-5 flex flex-wrap gap-2.5">
          <Button variant="gray" onClick={onRetry}>
            <RotateCcw size={17} /> Repetir
          </Button>
          {p.next && (
            <ButtonLink to={p.next} className="text-white" style={{ background: deep(c, 70) }}>
              Siguiente práctica
            </ButtonLink>
          )}
          <ButtonLink to={`/itep/${p.task.id}`} variant="plain">
            Ver todas
          </ButtonLink>
        </div>
      </Card>
    </motion.div>
  );
}

export function ScoreBadge({ score, color, label = 'iTEP', size = 96 }: { score: number; color: string; label?: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 flex-col items-center justify-center rounded-[24px] text-white shadow-[0_14px_30px_-14px_rgb(0_0_0/0.5)]"
      style={{ width: size, height: size, background: `linear-gradient(145deg, ${color}, ${deep(color, 55)})` }}
    >
      <span className="text-[11px] font-semibold tracking-wide uppercase opacity-85">{label}</span>
      <span className="text-[34px] leading-none font-bold tabular-nums">{fmt(score)}</span>
      <span className="text-[11px] font-semibold opacity-85">de 6</span>
    </div>
  );
}

/** "Revisar" in practice, "Continuar" in the full test. */
function Submit({ run, ready, total, done, onCheck }: { run: ItepRun; ready: number; total: number; done: boolean; onCheck: () => void }) {
  if (done) return null;
  return (
    <div className="material sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-10 mt-5 flex items-center gap-3 rounded-[18px] p-3 lg:bottom-4">
      <span className="text-label-2 flex-1 text-[14px] font-semibold tabular-nums">
        {ready}/{total} respondidas
      </span>
      <Button onClick={onCheck} disabled={!run.onDone && ready === 0} className="text-white" style={{ background: deep(run.color, 70) }}>
        {run.onDone ? (
          <>
            Continuar <ArrowRight size={17} />
          </>
        ) : (
          'Revisar respuestas'
        )}
      </Button>
    </div>
  );
}

/** Hands in when the full test's section time is over. */
function useDeadline(run: ItepRun, done: boolean, finish: () => void) {
  const f = useRef(finish);
  f.current = finish;
  useEffect(() => {
    if (run.deadline && !done) f.current();
  }, [run.deadline, done]);
}

// ------------------------------------------------------------ grammar --

export function FillBlankPlayer({ items, run }: { items: FillBlankItem[]; run: ItepRun }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => items.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const correct = items.filter((q, i) => answers[i] === q.answer).length;
  const finish = () => (run.onDone ? run.onDone({ correct, total: items.length }) : setChecked(true));
  useDeadline(run, checked, finish);
  const reset = () => (setAnswers(items.map(() => undefined)), setChecked(false));
  const c = run.color;

  return (
    <>
      <ol className="space-y-3.5">
        {items.map((q, i) => {
          const [before, after] = q.sentence.split('___');
          const v = answers[i];
          const right = v === q.answer;
          return (
            <li key={q.id}>
              <Card className="p-4 sm:p-5">
                <p className="flex gap-2.5 text-[16.5px] leading-relaxed">
                  <span className="mt-[3px] flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold text-white" style={{ background: deep(c) }}>
                    {i + 1}
                  </span>
                  <span>
                    {before}
                    <span
                      className="mx-0.5 inline-block min-w-[72px] rounded-[8px] px-2 text-center font-semibold transition-colors"
                      style={{
                        background: checked ? tint(right ? 'var(--green)' : 'var(--red)', 16) : v === undefined ? 'var(--fill)' : tint(c, 16),
                        boxShadow: `inset 0 -2px 0 ${checked ? (right ? 'var(--green)' : 'var(--red)') : c}`,
                      }}
                    >
                      {v === undefined ? ' ' : q.options[v]}
                    </span>
                    {after}
                  </span>
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {q.options.map((o, k) => {
                    const picked = v === k;
                    const isKey = checked && k === q.answer;
                    const isWrong = checked && picked && !right;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={checked}
                        aria-pressed={picked}
                        onClick={() => setAnswers((a) => a.map((x, n) => (n === i ? k : x)))}
                        className={cn('flex min-h-[44px] items-center gap-2 rounded-[12px] px-3 py-2 text-left text-[14.5px] leading-snug transition-[background-color,transform] active:scale-[0.98]', !picked && !isKey && 'bg-fill')}
                        style={{
                          background: isKey ? tint('var(--green)', 18) : isWrong ? tint('var(--red)', 16) : picked ? tint(c, 18) : undefined,
                          boxShadow: isKey ? 'inset 0 0 0 1.5px var(--green)' : isWrong ? 'inset 0 0 0 1.5px var(--red)' : picked ? `inset 0 0 0 1.5px ${c}` : undefined,
                        }}
                      >
                        <span className="text-label-3 text-[12px] font-bold">{LETTERS[k]}</span>
                        <span className="min-w-0 flex-1">{o}</span>
                        {isKey && <CheckCircle2 size={15} className="text-ink-green shrink-0" />}
                        {isWrong && <XCircle size={15} className="text-ink-red shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {checked && <Explain right={right} unanswered={v === undefined} text={q.explain_es} level={q.level} />}
              </Card>
            </li>
          );
        })}
      </ol>
      <Submit run={run} ready={answers.filter((a) => a !== undefined).length} total={items.length} done={checked} onCheck={finish} />
      {checked && (
        <div className="mt-5">
          <ItepResult run={run} pct={Math.round((correct / items.length) * 100)} detail={`${correct} de ${items.length}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

function Explain({ right, unanswered, text, level, extra }: { right: boolean; unanswered: boolean; text: string; level?: string; extra?: ReactNode }) {
  return (
    <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-[12px] px-3.5 py-2.5 text-[14px] leading-relaxed" style={{ background: tint(right ? 'var(--green)' : 'var(--orange)', 11) }}>
      <b className={right ? 'text-ink-green' : 'text-ink-orange'}>{right ? 'Correcto. ' : unanswered ? 'Sin responder. ' : 'Revisa: '}</b>
      {extra}
      {text}
      {level && <span className="text-label-3 ml-1.5 text-[12px] font-semibold">· {level}</span>}
    </motion.p>
  );
}

export function ErrorIdPlayer({ items, run }: { items: ErrorIdItem[]; run: ItepRun }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => items.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const correct = items.filter((q, i) => answers[i] === q.answer).length;
  const finish = () => (run.onDone ? run.onDone({ correct, total: items.length }) : setChecked(true));
  useDeadline(run, checked, finish);
  const reset = () => (setAnswers(items.map(() => undefined)), setChecked(false));
  const c = run.color;

  return (
    <>
      <ol className="space-y-3.5">
        {items.map((q, i) => {
          const v = answers[i];
          const right = v === q.answer;
          return (
            <li key={q.id}>
              <Card className="p-4 sm:p-5">
                <div className="flex gap-2.5">
                  <span className="mt-[5px] flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold text-white" style={{ background: deep(c) }}>
                    {i + 1}
                  </span>
                  <p className="text-[16.5px] leading-[2.6]">
                    {splitErrorSentence(q.sentence).map((piece, k) => {
                      if (piece.part === null) return <span key={k}>{piece.text}</span>;
                      const n = piece.part;
                      const picked = v === n;
                      const isKey = checked && n === q.answer;
                      const isWrong = checked && picked && !right;
                      const tone = isKey ? 'var(--red)' : isWrong ? 'var(--orange)' : picked ? c : 'var(--label-3)';
                      return (
                        <button
                          key={k}
                          type="button"
                          disabled={checked}
                          aria-pressed={picked}
                          aria-label={`Parte ${LETTERS[n]}: ${piece.text}`}
                          onClick={() => setAnswers((a) => a.map((x, m) => (m === i ? n : x)))}
                          className="relative mx-0.5 inline rounded-[6px] px-1 align-baseline transition-colors"
                          style={{ background: picked || isKey ? tint(tone, 16) : undefined, textDecoration: 'underline', textDecorationColor: tone, textDecorationThickness: picked || isKey ? 3 : 2, textUnderlineOffset: 5 }}
                        >
                          {isKey && checked ? <span className="line-through decoration-2">{piece.text}</span> : piece.text}
                          <span className="absolute -bottom-[17px] left-1/2 -translate-x-1/2 text-[10.5px] leading-none font-bold" style={{ color: ink(tone) }}>
                            {LETTERS[n]}
                          </span>
                        </button>
                      );
                    })}
                  </p>
                </div>
                {checked && (
                  <Explain
                    right={right}
                    unanswered={v === undefined}
                    text={q.explain_es}
                    level={q.level}
                    extra={
                      <span className="mr-1">
                        La parte {LETTERS[q.answer]} debe ser <b className="text-ink-green">“{q.fix}”</b>.{' '}
                      </span>
                    }
                  />
                )}
              </Card>
            </li>
          );
        })}
      </ol>
      <Submit run={run} ready={answers.filter((a) => a !== undefined).length} total={items.length} done={checked} onCheck={finish} />
      {checked && (
        <div className="mt-5">
          <ItepResult run={run} pct={Math.round((correct / items.length) * 100)} detail={`${correct} de ${items.length}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ listening --

function Transcript({ lines, color }: { lines: ItepListening['lines']; color: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <Button variant="plain" size="sm" onClick={() => setOpen((o) => !o)}>
        <Eye size={15} /> {open ? 'Ocultar la transcripción' : 'Ver la transcripción'}
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-2 rounded-[14px] p-3.5 text-[14.5px] leading-relaxed" style={{ background: tint(color, 8) }}>
              {lines.map((l, i) => (
                <p key={i}>
                  {l.speaker && <b>{l.speaker}: </b>}
                  {l.text}
                </p>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ShortTalksPlayer({ items, run }: { items: ShortTalk[]; run: ItepRun }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => items.map(() => undefined));
  const [heard, setHeard] = useState<boolean[]>(() => items.map(() => false));
  const [checked, setChecked] = useState(false);
  const [round, setRound] = useState(0);
  const correct = items.filter((t, i) => answers[i] === t.q.answer).length;
  const finish = () => (stopSpeaking(), run.onDone ? run.onDone({ correct, total: items.length }) : setChecked(true));
  useDeadline(run, checked, finish);
  const reset = () => (setAnswers(items.map(() => undefined)), setHeard(items.map(() => false)), setChecked(false), setRound((r) => r + 1));
  const c = run.color;

  return (
    <>
      <div className="grid gap-3.5 lg:grid-cols-2">
        {items.map((t, i) => (
          <Card key={`${t.id}-${round}`} className="p-4 sm:p-5">
            <p className="mb-2.5 text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(c) }}>
              Conversation {i + 1}
            </p>
            <ListenPlayer lines={t.lines} color={c} maxPlays={run.onDone ? 1 : 2} onPlayed={() => setHeard((h) => h.map((x, n) => (n === i ? true : x)))} />
            <AnimatePresence>
              {(heard[i] || checked) && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                  <Mcq q={t.q} n={i + 1} value={answers[i]} onChange={(k) => setAnswers((a) => a.map((x, n) => (n === i ? k : x)))} checked={checked} color={c} />
                  {checked && <Transcript lines={t.lines} color={c} />}
                </motion.div>
              )}
            </AnimatePresence>
            {!heard[i] && !checked && <p className="text-label-3 mt-3 text-[13.5px]">La pregunta aparece cuando termina el audio.</p>}
          </Card>
        ))}
      </div>
      <Submit run={run} ready={answers.filter((a) => a !== undefined).length} total={items.length} done={checked} onCheck={finish} />
      {checked && (
        <div className="mt-5">
          <ItepResult run={run} pct={Math.round((correct / items.length) * 100)} detail={`${correct} de ${items.length}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

export function ListeningSetPlayer({ data, run, kind }: { data: ItepListening; run: ItepRun; kind: 'conversation' | 'lecture' }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => data.questions.map(() => undefined));
  const [heard, setHeard] = useState(false);
  const [checked, setChecked] = useState(false);
  const [round, setRound] = useState(0);
  const correct = mcqScore(data.questions, answers);
  const total = data.questions.length;
  const finish = () => (stopSpeaking(), run.onDone ? run.onDone({ correct, total }) : setChecked(true));
  useDeadline(run, checked, finish);
  const reset = () => (setAnswers(data.questions.map(() => undefined)), setHeard(false), setChecked(false), setRound((r) => r + 1));
  const c = run.color;
  const speakers = [...new Set(data.lines.map((l) => l.speaker).filter(Boolean))];

  return (
    <>
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-12 h-48 w-48 rounded-full opacity-25 blur-3xl" style={{ background: c }} aria-hidden />
        <div className="relative">
          <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(c) }}>
            {kind === 'lecture' ? data.discipline ?? 'Lecture' : 'Conversation'}
          </p>
          <h2 className="mt-1 text-[21px] font-bold">{data.title}</h2>
          <p className="text-label-2 mt-1 text-[15px] leading-relaxed">{data.context_es}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {speakers.map((s) => (
              <span key={s} className="bg-fill rounded-full px-3 py-1 text-[13px] font-semibold">
                {kind === 'lecture' && s === 'Professor' ? '👩‍🏫' : '🧑'} {s}
              </span>
            ))}
          </div>
          <div className="mt-4">
            <ListenPlayer key={round} lines={data.lines} color={c} maxPlays={run.onDone ? 1 : 2} label={kind === 'lecture' ? 'Escuchar la clase' : 'Escuchar la conversación'} onPlayed={() => setHeard(true)} />
          </div>
          {!heard && !checked && <p className="text-label-3 mt-3 text-[13.5px]">Las preguntas aparecen cuando termina el audio. Puedes tomar notas mientras escuchas.</p>}
          {checked && <Transcript lines={data.lines} color={c} />}
        </div>
      </Card>
      <AnimatePresence>
        {(heard || checked) && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="mt-4 space-y-6 p-5 sm:p-6">
              {data.questions.map((q, i) => (
                <Mcq key={i} q={q} n={i + 1} value={answers[i]} onChange={(k) => setAnswers((a) => a.map((x, n) => (n === i ? k : x)))} checked={checked} color={c} />
              ))}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
      {(heard || run.onDone) && <Submit run={run} ready={answers.filter((a) => a !== undefined).length} total={total} done={checked} onCheck={finish} />}
      {checked && (
        <div className="mt-5">
          <ItepResult run={run} pct={Math.round((correct / total) * 100)} detail={`${correct} de ${total}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ reading --

export function ReadingPlayer({ data, run }: { data: ItepReading; run: ItepRun }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => data.questions.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const correct = mcqScore(data.questions, answers);
  const total = data.questions.length;
  const finish = () => (run.onDone ? run.onDone({ correct, total }) : setChecked(true));
  useDeadline(run, checked, finish);
  const reset = () => (setAnswers(data.questions.map(() => undefined)), setChecked(false));
  const c = run.color;
  const words = data.paragraphs.join(' ').split(/\s+/).length;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <Card className="p-5 sm:p-7 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(c) }}>
            {data.topic} · {words} words
          </p>
          <h2 className="mt-1 font-serif text-[24px] leading-tight font-bold">{data.title}</h2>
          <div className="mt-4 space-y-4">
            {data.paragraphs.map((p, i) => (
              <p key={i} className="flex gap-3 text-[16.5px] leading-[1.75]">
                <span className="text-label-3 mt-1 w-4 shrink-0 text-right text-[12px] font-bold tabular-nums">{i + 1}</span>
                <span>{p}</span>
              </p>
            ))}
          </div>
        </Card>
        <Card className="space-y-6 p-5 sm:p-6">
          {data.questions.map((q, i) => (
            <Mcq key={i} q={q} n={i + 1} value={answers[i]} onChange={(k) => setAnswers((a) => a.map((x, n) => (n === i ? k : x)))} checked={checked} color={c} />
          ))}
        </Card>
      </div>
      <Submit run={run} ready={answers.filter((a) => a !== undefined).length} total={total} done={checked} onCheck={finish} />
      {checked && (
        <div className="mt-5">
          <ItepResult run={run} pct={Math.round((correct / total) * 100)} detail={`${correct} de ${total}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ AI examiner --

const SCALE_NOTE = 'Cada criterio va de 0 a 5. El puntaje iTEP sale del promedio: 5 de 5 equivale a 6.0 en la escala iTEP.';

function ItepHeadline({ m }: { m: CriteriaMark }) {
  const score = itepScore(markPct(m));
  return (
    <p className="text-[22px] font-bold tabular-nums">
      iTEP ≈ {fmt(score)} <span className="text-label-2 text-[16px] font-semibold">de 6 · {itepCefr(score)}</span>
    </p>
  );
}

/** Saves an AI-marked iTEP answer in the exam history and the teacher's work view. */
function logAiMark(run: ItepRun, m: CriteriaMark, skill: 'writing' | 'speaking', prompt: string, content: string) {
  const p = run.practice;
  if (!p) return;
  const pct = markPct(m);
  const score = itepScore(pct);
  useExamHistory.getState().add({ exam: 'itep', kind: skill, skill, title: `${p.task.title} · ${p.setTitle}`, pct, score: fmt(score), cefr: itepCefr(score) });
  void saveWork({ module: skill, task: `itep:${p.task.id}:${p.setId}`, prompt, content, report: { feedback: criteriaMarkdown(m, `iTEP ${fmt(score)} de 6`), score: pct } });
}

// ------------------------------------------------------------ writing --

const WRITING = {
  1: { seconds: 5 * 60, min: 80, max: 140, target: 100, level: 'B1' },
  2: { seconds: 20 * 60, min: 220, max: 330, target: 250, level: 'C1' },
} as const;

export function WritingPlayer({ data, task, run }: { data: ItepWriting; task: 1 | 2; run: ItepRun }) {
  const cfg = WRITING[task];
  const [started, setStarted] = useState(!!run.onDone);
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [marking, setMarking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const textRef = useRef(text);
  textRef.current = text;
  const submit = () => {
    if (run.onDone) run.onDone({ text: textRef.current });
    else setSubmitted(true);
  };
  const [left, setLeft] = useCountdown(cfg.seconds, started && !submitted, submit);
  useDeadline(run, submitted, submit);
  const words = wordsIn(text);
  const c = run.color;
  const criteria =
    task === 1
      ? ['Answers the question directly', 'Gives two concrete details', 'Clear, simple sentences', 'About 100 words']
      : ['Clear position in the introduction', 'Two reasons with specific examples', 'Acknowledges the other view', 'Paragraphs and linking words', 'About 250 words'];

  useEffect(() => {
    if (!submitted || !text.trim() || !run.practice) return;
    const p = run.practice;
    useProgress.getState().award({ kind: 'writing', title: `iTEP · ${p.task.title} · ${p.setTitle}`, skill: 'writing', xp: words >= cfg.min ? 12 : 8, ref: itepRef(p.task.id, p.setId) });
    void saveWork({ module: 'writing', task: `itep:${p.task.id}:${p.setId}`, prompt: data.prompt, content: text });
  }, [submitted]); // eslint-disable-line react-hooks/exhaustive-deps

  const askAi = async () => {
    setErr(null);
    setMarking(true);
    try {
      const m = await examine({
        exam: `iTEP Academic Writing Task ${task}`,
        skill: 'writing',
        criteria: WRITING_ITEP,
        scale: 'cefr',
        text,
        task: `${data.title}\n${data.prompt}\n(${cfg.seconds / 60} minutes, about ${cfg.target} words; ${cfg.min}–${cfg.max} expected)`,
        expected: `a ${task === 1 ? 'short, direct answer of about 100 words (iTEP Writing Task 1, target B1)' : 'structured opinion essay of about 250 words (iTEP Writing Task 2, target C1)'}; checklist: ${criteria.join('; ')}`,
      });
      setMark(m);
      logAiMark(run, m, 'writing', data.prompt, text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora. Intenta de nuevo en un momento.');
    } finally {
      setMarking(false);
    }
  };
  const reset = () => (setText(''), setSubmitted(false), setStarted(false), setMark(null), setModel(false), setLeft(cfg.seconds));

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(c) }}>
              {task === 1 ? 'Writing · Task 1 · 5 minutes' : 'Writing · Task 2 · 20 minutes'}
            </p>
            {started && !submitted && !run.onDone && <TimerPill left={left} total={cfg.seconds} color={c} />}
          </div>
          <h2 className="mt-1 text-[20px] font-bold">{data.title}</h2>
          <p className="mt-3 text-[17px] leading-relaxed">{data.prompt}</p>
          {!run.onDone && data.plan_es && (
            <ol className="mt-4 space-y-1.5">
              {data.plan_es.map((x, i) => (
                <li key={i} className="flex gap-2.5 text-[14.5px] leading-snug">
                  <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: deep(c) }}>
                    {i + 1}
                  </span>
                  <span className="text-label-2">{x}</span>
                </li>
              ))}
            </ol>
          )}
          {!run.onDone && data.useful && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {data.useful.map((u) => (
                <span key={u} className="rounded-full px-2.5 py-1 text-[13px] font-medium" style={{ background: tint(c, 12), color: ink(c) }}>
                  {u}
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          {!started ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-[15.5px] leading-relaxed">
                Tienes <b>{cfg.seconds / 60} minutos</b> para unas <b>{cfg.target} palabras</b>. El reloj empieza cuando toques el botón; al terminar el tiempo se entrega lo que lleves.
              </p>
              <Button onClick={() => setStarted(true)} className="text-white" style={{ background: deep(c, 70) }}>
                Empezar a escribir
              </Button>
            </div>
          ) : (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={submitted}
                autoFocus
                spellCheck={false}
                placeholder={task === 1 ? 'Start writing here…' : 'In my opinion…'}
                className={cn('bg-fill/60 w-full resize-y rounded-[14px] p-4 text-[16px] leading-relaxed outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]', task === 1 ? 'min-h-[220px]' : 'min-h-[360px]')}
                aria-label="Tu respuesta"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <WordMeter words={words} min={cfg.min} max={cfg.max} target={cfg.target} color={c} />
                <span className="flex-1" />
                {run.onDone && <TimerPill left={left} total={cfg.seconds} color={c} />}
                {!submitted && (
                  <Button onClick={submit} disabled={!run.onDone && !words} className="text-white" style={{ background: deep(c, 70) }}>
                    <Send size={16} /> {run.onDone ? 'Entregar y seguir' : 'Entregar'}
                  </Button>
                )}
              </div>
            </>
          )}
        </Card>
      </div>

      {submitted && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-5">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[17px] font-bold">Revisa tu texto</h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {criteria.map((x, i) => (
                <li key={i} className="bg-fill flex items-start gap-2 rounded-[12px] p-2.5 text-[14.5px]">
                  <CheckCircle2 size={16} className="text-label-3 mt-0.5 shrink-0" /> {x}
                </li>
              ))}
            </ul>
            <ul className="text-label-2 mt-4 list-disc space-y-1 pl-5 text-[14.5px]">
              {data.tips_es.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button variant="gray" onClick={() => setModel((m) => !m)}>
                <Eye size={16} /> {model ? 'Ocultar el modelo' : 'Ver una respuesta modelo'}
              </Button>
              {!mark && words > 0 && (
                <Button onClick={askAi} disabled={marking} variant="tinted">
                  {marking ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Corrección con IA
                </Button>
              )}
              <Button variant="plain" onClick={reset}>
                Intentar de nuevo
              </Button>
            </div>
            {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
            <AnimatePresence>
              {model && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-4 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(c, 8) }}>
                    {data.model}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
          {mark && (
            <>
              <ItepResult run={run} pct={markPct(mark)} detail="según el examinador IA" onRetry={reset} award={false} />
              <CriteriaReport mark={mark} answer={text} color={c} headline={<ItepHeadline m={mark} />} scaleNote={SCALE_NOTE} />
            </>
          )}
        </motion.div>
      )}
    </>
  );
}

function WordMeter({ words, min, max, target, color }: { words: number; min: number; max: number; target: number; color: string }) {
  const pct = Math.min(100, (words / target) * 100);
  const tone = words < min ? color : words > max ? 'var(--orange)' : 'var(--green)';
  return (
    <span className="flex min-w-[170px] items-center gap-2.5">
      <span className="bg-fill h-1.5 w-24 overflow-hidden rounded-full">
        <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: tone }} />
      </span>
      <span className="text-[14px] font-semibold tabular-nums" style={{ color: words < min ? undefined : ink(tone) }}>
        {words} <span className="text-label-3 font-normal">/ ~{target} palabras</span>
      </span>
    </span>
  );
}

// ------------------------------------------------------------ speaking --

const SPEAKING = {
  1: { prep: 15, talk: 45, level: 'B1', expect: '60–110' },
  2: { prep: 30, talk: 60, level: 'C1', expect: '90–150' },
} as const;

type SpeakPhase = 'intro' | 'listen' | 'prep' | 'talk' | 'done';

export function SpeakingPlayer({ data, part, run }: { data: ItepSpeaking; part: 1 | 2; run: ItepRun }) {
  const cfg = SPEAKING[part];
  const { supported, start, stop } = useRecognizer();
  const [phase, setPhase] = useState<SpeakPhase>('intro');
  const [said, setSaid] = useState('');
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [marking, setMarking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const saidRef = useRef('');
  saidRef.current = said;
  const reduce = useReducedMotion();
  const c = run.color;

  const finishTalk = () => {
    stop();
    setPhase('done');
    if (run.onDone) run.onDone({ text: saidRef.current });
  };
  const [prepLeft, setPrepLeft] = useCountdown(cfg.prep, phase === 'prep', () => beginTalk());
  const [talkLeft, setTalkLeft] = useCountdown(cfg.talk, phase === 'talk', finishTalk);
  useDeadline(run, phase === 'done', () => {
    stopSpeaking();
    finishTalk();
  });
  useEffect(() => () => (stopSpeaking(), stop()), []); // eslint-disable-line react-hooks/exhaustive-deps

  function beginTalk() {
    setTalkLeft(cfg.talk);
    setPhase('talk');
    start((alts) => setSaid(alts[0]?.transcript ?? ''), () => undefined, true);
  }
  const begin = () => {
    setSaid('');
    setPhase('listen');
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      setPrepLeft(cfg.prep);
      setPhase('prep');
    };
    const guard = setTimeout(go, data.prompt.split(/\s+/).length * 600 + 5000);
    speakAs(data.prompt, { voice: 'female', accent: 'us', name: 'Examiner' }, { onEnd: go });
  };

  useEffect(() => {
    if (phase !== 'done' || !run.practice || !said.trim()) return;
    const p = run.practice;
    useProgress.getState().award({ kind: 'speaking', title: `iTEP · ${p.task.title}`, skill: 'speaking', xp: 10, ref: itepRef(p.task.id, p.setId) });
    void saveWork({ module: 'speaking', task: `itep:${p.task.id}:${p.setId}`, prompt: data.prompt, content: said });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const askAi = async () => {
    setErr(null);
    setMarking(true);
    try {
      const m = await examine({
        exam: `iTEP Academic Speaking Part ${part}`,
        skill: 'speaking',
        criteria: SPEAKING_ITEP,
        scale: 'cefr',
        text: said,
        task: `${data.prompt}\n(${cfg.prep} s to prepare, ${cfg.talk} s to speak)`,
        expected: `about ${cfg.expect} words in ${cfg.talk} seconds (iTEP Speaking Part ${part}, target ${cfg.level})`,
      });
      setMark(m);
      logAiMark(run, m, 'speaking', data.prompt, said);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora.');
    } finally {
      setMarking(false);
    }
  };
  const reset = () => (setPhase('intro'), setSaid(''), setMark(null), setModel(false));

  const total = phase === 'prep' ? cfg.prep : cfg.talk;
  const left = phase === 'prep' ? prepLeft : talkLeft;
  const ring = phase === 'prep' || phase === 'talk' ? left / total : phase === 'done' ? 0 : 1;
  const R = 54;
  const C = 2 * Math.PI * R;
  const tone = phase === 'talk' ? 'var(--red)' : c;

  return (
    <>
      <Card className="relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full opacity-25 blur-3xl" style={{ background: c }} aria-hidden />
        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(c) }}>
              Speaking · Part {part} · {cfg.prep} s para preparar · {cfg.talk} s para hablar
            </p>
            <p className={cn('mt-2 leading-relaxed font-semibold', part === 2 ? 'text-[18px]' : 'text-[20px]')}>{phase === 'intro' ? <span className="text-label-2 font-normal">La pregunta se lee en voz alta y aparece aquí.</span> : data.prompt}</p>
            {!supported && <p className="text-ink-orange mt-3 text-[14px]">Este navegador no transcribe la voz: puedes responder en voz alta para practicar, pero no habrá texto ni corrección.</p>}
            {phase === 'intro' && (
              <Button className="mt-5 text-white" style={{ background: deep(c, 70) }} onClick={begin}>
                <Volume2 size={17} /> Empezar
              </Button>
            )}
            {phase === 'talk' && (
              <Button variant="gray" className="mt-5" onClick={finishTalk}>
                <Square size={14} /> Terminé
              </Button>
            )}
            {phase === 'prep' && (
              <Button variant="gray" className="mt-5" onClick={beginTalk}>
                <Mic size={15} /> Hablar ya
              </Button>
            )}
          </div>
          <div className="relative mx-auto flex h-[136px] w-[136px] items-center justify-center" aria-live="polite">
            <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="64" cy="64" r={R} fill="none" stroke="var(--fill)" strokeWidth="8" />
              <motion.circle cx="64" cy="64" r={R} fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - ring) }} transition={{ duration: reduce ? 0 : 0.9, ease: 'linear' }} />
            </svg>
            <div className="text-center">
              {phase === 'talk' && !reduce && <span className="absolute inset-6 animate-ping rounded-full opacity-15" style={{ background: 'var(--red)' }} aria-hidden />}
              <p className="text-[30px] leading-none font-bold tabular-nums">{phase === 'prep' || phase === 'talk' ? left : phase === 'done' ? '✓' : phase === 'listen' ? '…' : cfg.talk}</p>
              <p className="text-label-2 mt-1 text-[12px] font-semibold">{phase === 'prep' ? 'Prepara' : phase === 'talk' ? 'Habla' : phase === 'listen' ? 'Escucha' : phase === 'done' ? 'Listo' : 'segundos'}</p>
            </div>
          </div>
        </div>
        {(phase === 'talk' || (phase === 'done' && !run.onDone)) && (
          <div className="bg-fill/70 relative mt-5 rounded-[14px] p-4">
            <p className="text-label-3 mb-1 text-[12px] font-bold tracking-wide uppercase">Lo que se está captando</p>
            <p className="min-h-[48px] text-[15.5px] leading-relaxed italic">{said || <span className="text-label-3">{phase === 'talk' ? 'Habla ahora…' : 'No se captó voz.'}</span>}</p>
            <p className="text-label-3 mt-1 text-[12.5px]">
              {wordsIn(said)} palabras (en {cfg.talk} s se esperan unas {cfg.expect})
            </p>
          </div>
        )}
      </Card>

      {phase === 'done' && !run.onDone && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-5">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[17px] font-bold">Para mejorar</h3>
            <ul className="text-label-2 mt-2 list-disc space-y-1 pl-5 text-[14.5px]">
              {data.tips_es.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            {data.useful && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {data.useful.map((u) => (
                  <span key={u} className="rounded-full px-2.5 py-1 text-[13px] font-medium" style={{ background: tint(c, 12), color: ink(c) }}>
                    {u}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button variant="gray" onClick={() => setModel((m) => !m)}>
                <Eye size={16} /> {model ? 'Ocultar el modelo' : 'Ver una respuesta modelo'}
              </Button>
              {!mark && said.trim() && (
                <Button variant="tinted" onClick={askAi} disabled={marking}>
                  {marking ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Corrección con IA
                </Button>
              )}
              <Button variant="plain" onClick={reset}>
                Intentar de nuevo
              </Button>
            </div>
            {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
            <AnimatePresence>
              {model && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-4 rounded-[14px] p-4 text-[15.5px] leading-relaxed" style={{ background: tint(c, 8) }}>
                    <button type="button" className="text-ink-blue mb-2 inline-flex items-center gap-1.5 text-[14px] font-semibold" onClick={() => speakAs(data.model, { voice: 'male', accent: 'us', name: 'Model' })}>
                      <Volume2 size={15} /> Escuchar el modelo
                    </button>
                    <p>{data.model}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
          {mark && (
            <>
              <ItepResult run={run} pct={markPct(mark)} detail="según el examinador IA" onRetry={reset} award={false} />
              <CriteriaReport mark={mark} answer={said} color={c} headline={<ItepHeadline m={mark} />} scaleNote={SCALE_NOTE} />
            </>
          )}
        </motion.div>
      )}
    </>
  );
}
