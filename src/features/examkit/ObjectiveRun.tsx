/**
 * Runs a set of objective blocks: answer, hand in (or let the clock do it),
 * then see the score and every explanation in place. Used for practice sets
 * and timed sections of the exam simulators.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { BlockList, answeredIn, gradeBlock, pointsOf, type Answer, type Block } from './blocks';
import { ScoreRing } from './ui';

export interface ObjectiveResult {
  correct: number;
  total: number;
  pct: number;
  /** Per block: right answers and points. */
  perBlock: { id: string; level?: string; correct: number; total: number }[];
}

export function grade(blocks: Block[], answers: Answer[][]): ObjectiveResult {
  const perBlock = blocks.map((b, k) => ({ id: b.id, level: b.level, correct: gradeBlock(b, answers[k] ?? []), total: pointsOf(b) }));
  const correct = perBlock.reduce((a, b) => a + b.correct, 0);
  const total = perBlock.reduce((a, b) => a + b.total, 0);
  return { correct, total, pct: total ? correct / total : 0, perBlock };
}

export function ObjectiveRun({
  blocks,
  color,
  seconds,
  plays = 2,
  submitLabel = 'Revisar respuestas',
  onDone,
  result,
  onRetry,
}: {
  blocks: Block[];
  color: string;
  /** Clock for the whole set; the set is handed in when it runs out. */
  seconds?: number;
  plays?: number;
  submitLabel?: string;
  onDone?: (r: ObjectiveResult, answers: Answer[][]) => void;
  /** Shown above the corrected set; gets the result. */
  result?: (r: ObjectiveResult) => ReactNode;
  onRetry?: () => void;
}) {
  const [answers, setAnswers] = useState<Answer[][]>(() => blocks.map(() => []));
  const [checked, setChecked] = useState(false);
  const [res, setRes] = useState<ObjectiveResult | null>(null);
  const total = useMemo(() => blocks.reduce((a, b) => a + pointsOf(b), 0), [blocks]);
  const answered = answers.reduce((a, b) => a + answeredIn(b), 0);
  const top = useRef<HTMLDivElement>(null);

  const submit = () => {
    if (checked) return;
    const r = grade(blocks, answers);
    setChecked(true);
    setRes(r);
    onDone?.(r, answers);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const [left] = useCountdown(seconds ?? 1, !!seconds && !checked, () => submitRef.current());

  const setAnswer = (b: number, i: number, a: Answer) => {
    if (checked) return;
    setAnswers((prev) => prev.map((row, k) => (k === b ? Object.assign([...row], { [i]: a }) : row)));
  };

  return (
    <div ref={top} className="scroll-mt-24">
      {res && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-5">
          {result ? result(res) : <DefaultResult r={res} color={color} onRetry={onRetry} />}
        </motion.div>
      )}
      <BlockList blocks={blocks} answers={answers} setAnswer={setAnswer} checked={checked} color={color} plays={plays} />
      {!checked && (
        <div className="material sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2.5 rounded-[18px] py-2.5 pr-2.5 pl-3.5 shadow-card sm:gap-3 sm:px-4 sm:py-3 lg:bottom-4">
          {seconds ? <TimerPill left={left} total={seconds} color={color} /> : null}
          <span className="text-label-2 min-w-0 text-[14px] tabular-nums">
            {answered}/{total}
            <span className="hidden sm:inline"> respondidas</span>
          </span>
          <Button className="ml-auto shrink-0" variant="filled" onClick={submit} style={{ background: color }}>
            {submitLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

function DefaultResult({ r, color, onRetry }: { r: ObjectiveResult; color: string; onRetry?: () => void }) {
  const pct = Math.round(r.pct * 100);
  const msg = pct >= 85 ? 'Excelente. Este nivel está dominado.' : pct >= 70 ? 'Muy bien. Revisa las que fallaste para afinar.' : pct >= 50 ? 'Vas bien. Lee las explicaciones y vuelve a intentarlo.' : 'Este nivel todavía cuesta. Las explicaciones de abajo te muestran dónde está la clave.';
  return (
    <Card className="relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-35 blur-3xl" style={{ background: color }} aria-hidden />
      <div className="relative flex flex-wrap items-center gap-5">
        <ScoreRing pct={pct} value={`${pct}%`} label={`${r.correct} de ${r.total}`} color={color} />
        <div className="min-w-[200px] flex-1">
          <p className="text-[20px] font-bold">Resultado</p>
          <p className="text-label-2 mt-1 text-[15px] leading-relaxed">{msg}</p>
          {onRetry && (
            <Button variant="tinted" size="sm" className="mt-3" onClick={onRetry}>
              <RotateCcw size={15} /> Otra vez
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
