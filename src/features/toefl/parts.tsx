/**
 * Shared pieces of the TOEFL practice: multiple-choice blocks, the listening
 * player, timers and the result card that awards XP.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { CheckCircle2, Headphones, Loader2, Pause, RotateCcw, Trophy, Volume2, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { speakSequence, stopSpeaking, getSpeechState, subscribeSpeech, type SequenceLine } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { useExamHistory } from '@/store/examHistory';
import { bandOf, cefrOfBand, toeflRef, type ListeningLine, type ToeflMcq, type ToeflTask } from '@/content/toefl';
import type { CefrLevel } from '@/content/types';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/** One multiple-choice question; after `checked` it shows the key and the explanation. */
export function Mcq({
  q,
  n,
  value,
  onChange,
  checked,
  color,
}: {
  q: ToeflMcq;
  n: number;
  value: number | undefined;
  onChange: (i: number) => void;
  checked: boolean;
  color: string;
}) {
  const right = value === q.answer;
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2 flex gap-2.5 text-[16px] leading-snug font-semibold">
        <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold text-white" style={{ background: deep(color) }}>
          {n}
        </span>
        <span className="whitespace-pre-line">{q.q}</span>
      </legend>
      <div className="grid gap-2">
        {q.options.map((o, i) => {
          const picked = value === i;
          const isKey = checked && i === q.answer;
          const isWrong = checked && picked && !right;
          return (
            <button
              key={i}
              type="button"
              disabled={checked}
              aria-pressed={picked}
              onClick={() => onChange(i)}
              className={cn(
                'flex min-h-[48px] w-full items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-left text-[15px] leading-snug transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.99]',
                !checked && !picked && 'bg-fill hover:bg-[color-mix(in_srgb,var(--fill)_70%,var(--label)_6%)]',
                isKey && 'text-label',
                isWrong && 'text-label',
              )}
              style={{
                background: isKey ? tint('var(--green)', 18) : isWrong ? tint('var(--red)', 16) : picked ? tint(color, 18) : undefined,
                boxShadow: isKey ? 'inset 0 0 0 1.5px var(--green)' : isWrong ? 'inset 0 0 0 1.5px var(--red)' : picked ? `inset 0 0 0 1.5px ${color}` : undefined,
              }}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                style={{ background: picked || isKey ? (isKey ? 'var(--green)' : isWrong ? 'var(--red)' : deep(color)) : 'var(--card)', color: picked || isKey ? '#fff' : 'var(--label-2)' }}
              >
                {isKey ? <CheckCircle2 size={16} /> : isWrong ? <XCircle size={16} /> : LETTERS[i]}
              </span>
              <span className="min-w-0 flex-1">{o}</span>
            </button>
          );
        })}
      </div>
      {checked && (
        <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-[12px] px-3.5 py-2.5 text-[14px] leading-relaxed" style={{ background: tint(right ? 'var(--green)' : 'var(--orange)', 11) }}>
          <b className={right ? 'text-ink-green' : 'text-ink-orange'}>{right ? 'Correcto. ' : value === undefined ? 'Sin responder. ' : 'Revisa: '}</b>
          {q.explain_es}
        </motion.p>
      )}
    </fieldset>
  );
}

export const mcqScore = (qs: ToeflMcq[], answers: (number | undefined)[]) => qs.filter((q, i) => answers[i] === q.answer).length;

/** Lines → speech lines, one stable voice per speaker. */
export function toSequence(lines: ListeningLine[]): SequenceLine[] {
  return lines.map((l) => ({ text: l.text, speaker: { name: l.speaker || 'Narrator', voice: l.voice, accent: 'us' } }));
}

/** Plays a script with a limited number of listens (the real test plays it once). */
export function ListenPlayer({
  lines,
  color,
  maxPlays = 2,
  label = 'Escuchar',
  onPlayed,
  compact = false,
  exhausted = 'En el examen real se escucha una sola vez.',
}: {
  lines: ListeningLine[];
  color: string;
  maxPlays?: number;
  label?: string;
  onPlayed?: () => void;
  compact?: boolean;
  /** Shown when the plays are used up. */
  exhausted?: string;
}) {
  const [plays, setPlays] = useState(0);
  const [line, setLine] = useState(-1);
  const [phase, setPhase] = useState(getSpeechState().phase);
  const mine = useRef<number | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => subscribeSpeech(() => setPhase(getSpeechState().phase)), []);
  useEffect(() => () => stopSpeaking(), []);
  const active = mine.current !== null && getSpeechState().id === mine.current && phase !== 'idle';
  const left = maxPlays - plays;

  const play = () => {
    if (active) {
      stopSpeaking();
      mine.current = null;
      setLine(-1);
      return;
    }
    if (left <= 0) return;
    setPlays((p) => p + 1);
    mine.current = speakSequence(toSequence(lines), {
      gapMs: 380,
      onLine: (i) => setLine(i),
      onEnd: () => {
        mine.current = null;
        setLine(-1);
        onPlayed?.();
      },
    });
  };

  const progress = active && line >= 0 ? (line + 1) / lines.length : plays > 0 && !active ? 1 : 0;
  return (
    <div className={cn('flex items-center gap-3.5', compact ? '' : 'rounded-[18px] p-3.5')} style={compact ? undefined : { background: tint(color, 10) }}>
      <button
        type="button"
        onClick={play}
        disabled={!active && left <= 0}
        className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.45)] transition-transform active:scale-95 disabled:opacity-40"
        style={{ background: deep(color, 70) }}
        aria-label={active ? 'Detener' : label}
      >
        {active && phase === 'loading' ? <Loader2 size={22} className="animate-spin" /> : active ? <Pause size={22} fill="currentColor" /> : <Volume2 size={22} />}
        {active && !reduce && <span className="absolute inset-0 animate-ping rounded-full opacity-25" style={{ background: color }} aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{active ? (phase === 'loading' ? 'Cargando la voz…' : 'Escuchando…') : plays === 0 ? label : left > 0 ? 'Escuchar otra vez' : 'Ya usaste las escuchas'}</p>
        <div className="bg-fill mt-1.5 h-1.5 overflow-hidden rounded-full">
          <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${progress * 100}%` }} transition={{ duration: reduce ? 0 : 0.4 }} />
        </div>
        <p className="text-label-2 mt-1 text-[12.5px]">
          <Headphones size={12} className="mr-1 inline align-[-1px]" />
          {left > 0 ? `${left} ${left === 1 ? 'escucha disponible' : 'escuchas disponibles'}` : exhausted}
        </p>
      </div>
    </div>
  );
}

/** A countdown in seconds; `running` starts and pauses it. */
export function useCountdown(seconds: number, running: boolean, onDone?: () => void) {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => setLeft(seconds), [seconds]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          clearInterval(t);
          done.current?.();
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);
  return [left, setLeft] as const;
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`;

export function TimerPill({ left, total, color }: { left: number; total: number; color: string }) {
  const low = left <= Math.min(30, total * 0.15);
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[14px] font-bold tabular-nums" style={{ background: tint(low ? 'var(--red)' : color, 14), color: ink(low ? 'var(--red)' : color) }} role="timer" aria-live="off">
      ⏱ {mmss(left)}
    </span>
  );
}

/** Awards XP once and shows the estimated band. */
export function ResultCard({
  task,
  setId,
  setTitle,
  pct,
  detail,
  color,
  onRetry,
  next,
  award = true,
  children,
}: {
  task: ToeflTask;
  setId: string;
  setTitle: string;
  pct: number;
  detail: string;
  color: string;
  onRetry: () => void;
  next?: string;
  award?: boolean;
  children?: ReactNode;
}) {
  const band = bandOf(pct);
  const cefr = cefrOfBand(band);
  const xp = 5 + Math.round(pct / 10);
  const given = useRef(false);
  useEffect(() => {
    if (given.current || !award) return;
    given.current = true;
    useProgress.getState().award({ kind: task.skill, title: `TOEFL · ${task.title} · ${setTitle}`, skill: task.skill, xp, score: pct, level: cefr as CefrLevel, ref: toeflRef(task.id, setId) });
    useExamHistory.getState().add({ exam: 'toefl', kind: 'practice', skill: task.skill, title: `${task.title} · ${setTitle}`, pct, score: band.toFixed(1).replace('.0', ''), cefr });
  }, [award, band, cefr, pct, setId, setTitle, task, xp]);
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-40 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-[24px] text-white shadow-[0_14px_30px_-14px_rgb(0_0_0/0.5)]" style={{ background: `linear-gradient(145deg, ${color}, ${deep(color, 55)})` }}>
            <span className="text-[11px] font-semibold tracking-wide uppercase opacity-85">Banda</span>
            <span className="text-[34px] leading-none font-bold tabular-nums">{band.toFixed(1).replace('.0', '')}</span>
            <span className="text-[11px] font-semibold opacity-85">de 6</span>
          </div>
          <div className="min-w-[200px] flex-1">
            <p className="flex items-center gap-2 text-[20px] font-bold">
              <Trophy size={20} style={{ color: ink(color) }} /> {pct}% · {detail}
            </p>
            <p className="text-label-2 mt-1 text-[14.5px] leading-relaxed">
              Banda estimada {band.toFixed(1).replace('.0', '')} (≈ {cefr}). Es una aproximación con esta práctica: el examen real se adapta y combina todas las tareas.
            </p>
            {award && <p className="mt-1.5 text-[14px] font-semibold" style={{ color: ink(color) }}>+{xp} XP</p>}
          </div>
        </div>
        {children && <div className="relative mt-5">{children}</div>}
        <div className="relative mt-5 flex flex-wrap gap-2.5">
          <Button variant="gray" onClick={onRetry}>
            <RotateCcw size={17} /> Repetir
          </Button>
          {next && (
            <ButtonLink to={next} className="text-white" style={{ background: deep(color, 70) }}>
              Siguiente práctica
            </ButtonLink>
          )}
          <ButtonLink to={`/toefl/${task.id}`} variant="plain">
            Ver todas
          </ButtonLink>
        </div>
      </Card>
    </motion.div>
  );
}

/** "Section · Task" eyebrow with the how-to line. */
export function TaskIntro({ task, color, right }: { task: ToeflTask; color: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start gap-3 rounded-[18px] p-3.5" style={{ background: tint(color, 9) }}>
      <span className="text-[26px] leading-none" aria-hidden>
        {task.icon}
      </span>
      <p className="text-label-2 min-w-[200px] flex-1 text-[14.5px] leading-relaxed">{task.how_es}</p>
      {right}
    </div>
  );
}
