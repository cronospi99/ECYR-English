/**
 * A writing task of an exam simulator. Practice: clock, live word count, then
 * the checklist, the model answer and the criteria examiner's annotated report.
 * Test: no help; "Entregar y seguir" (or the section deadline) hands the text in.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Loader2, Send, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { examine, type CriteriaMark, type Criterion } from '@/lib/examiner';
import { saveWork } from '@/lib/work';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import { CriteriaReport } from './CriteriaReport';

export const countWords = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export interface WritingSpec {
  exam: string;
  eyebrow: string;
  title: string;
  /** What the candidate received (an email…), shown above the prompt. */
  input?: ReactNode;
  prompt: string;
  points?: string[];
  minWords: number;
  maxWords?: number;
  /** Practice clock; 0 = none. */
  seconds: number;
  tips: string[];
  useful: string[];
  model: string;
  criteria: Criterion[];
  scale: 'cefr' | { level: string };
  /** Plain-text version of the whole task for the examiner. */
  taskText: string;
  /** For the teacher's view of student work. */
  workTask: string;
}

export function WritingTask({
  spec,
  color,
  test,
  value,
  onChange,
  onMarked,
  onSubmitted,
  headline,
  scaleNote,
}: {
  spec: WritingSpec;
  color: string;
  /** Test mode: the parent owns the text and the clock. */
  test?: boolean;
  value?: string;
  onChange?: (t: string) => void;
  onMarked?: (m: CriteriaMark, text: string) => void;
  /** Practice: the text was handed in (for XP). */
  onSubmitted?: (text: string, words: number) => void;
  headline: (m: CriteriaMark) => ReactNode;
  scaleNote?: string;
}) {
  const [own, setOwn] = useState('');
  const text = test ? (value ?? '') : own;
  const setText = test ? (onChange ?? (() => undefined)) : setOwn;
  const [started, setStarted] = useState(!!test || !spec.seconds);
  const [submitted, setSubmitted] = useState(false);
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const words = countWords(text);
  const submitRef = useRef<() => void>(() => undefined);
  const [left] = useCountdown(spec.seconds || 1, started && !submitted && !test && !!spec.seconds, () => submitRef.current());

  const submit = () => {
    setSubmitted(true);
    if (words) void saveWork({ module: 'writing', task: spec.workTask, prompt: spec.taskText, content: text });
    if (words) onSubmitted?.(text, words);
  };
  submitRef.current = submit;

  const askAi = async () => {
    setErr(null);
    setBusy(true);
    try {
      const m = await examine({ exam: spec.exam, skill: 'writing', task: spec.taskText, criteria: spec.criteria, scale: spec.scale, text, expected: `${spec.minWords}${spec.maxWords ? `–${spec.maxWords}` : '+'} words` });
      setMark(m);
      onMarked?.(m, text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora.');
    } finally {
      setBusy(false);
    }
  };
  const reset = () => (setOwn(''), setSubmitted(false), setMark(null), setModel(false), setStarted(!spec.seconds));
  useEffect(() => setErr(null), [text]);

  const target = spec.maxWords ? Math.round((spec.minWords + spec.maxWords) / 2) : Math.round(spec.minWords * 1.15);
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              {spec.eyebrow}
            </p>
            {started && !submitted && !test && !!spec.seconds && <TimerPill left={left} total={spec.seconds} color={color} />}
          </div>
          <h2 className="mt-1 text-[20px] font-bold">{spec.title}</h2>
          {spec.input && <div className="mt-4">{spec.input}</div>}
          <p className="mt-4 text-[16.5px] leading-relaxed whitespace-pre-line">{spec.prompt}</p>
          {spec.points && spec.points.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {spec.points.map((x, i) => (
                <li key={i} className="flex gap-2.5 text-[15px] leading-snug">
                  <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: deep(color) }}>
                    {i + 1}
                  </span>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-label-2 mt-4 text-[14px]">
            Escribe {spec.maxWords ? `entre ${spec.minWords} y ${spec.maxWords}` : `al menos ${spec.minWords}`} palabras.
          </p>
          {!test && spec.useful.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {spec.useful.map((u) => (
                <span key={u} className="rounded-full px-2.5 py-1 text-[13px] font-medium" style={{ background: tint(color, 12), color: ink(color) }}>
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
                Tienes <b>{Math.round(spec.seconds / 60)} minutos</b>. El reloj empieza cuando toques el botón; al terminar el tiempo se entrega lo que lleves.
              </p>
              <Button onClick={() => setStarted(true)} className="text-white" style={{ background: deep(color, 70) }}>
                Empezar a escribir
              </Button>
            </div>
          ) : (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={submitted}
                spellCheck={false}
                autoCorrect="off"
                placeholder="Start writing here…"
                className={cn('bg-fill/60 w-full resize-y rounded-[14px] p-4 text-[16px] leading-relaxed outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]', spec.minWords >= 200 ? 'min-h-[400px]' : 'min-h-[240px]')}
                aria-label="Tu respuesta"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <WordMeter words={words} min={spec.minWords} max={spec.maxWords} target={target} color={color} />
                <span className="flex-1" />
                {!test && !submitted && (
                  <Button onClick={submit} disabled={!words} className="text-white" style={{ background: deep(color, 70) }}>
                    <Send size={16} /> Entregar
                  </Button>
                )}
              </div>
            </>
          )}
        </Card>
      </div>

      {submitted && !test && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-5">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[17px] font-bold">Antes de la corrección</h3>
            <ul className="text-label-2 mt-2 list-disc space-y-1 pl-5 text-[14.5px] leading-relaxed">
              {spec.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!mark && words > 0 && (
                <Button onClick={askAi} disabled={busy} className="text-white" style={{ background: deep(color, 70) }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {busy ? 'El examinador está leyendo…' : 'Corregir con el examinador IA'}
                </Button>
              )}
              <Button variant="gray" onClick={() => setModel((m) => !m)}>
                <Eye size={16} /> {model ? 'Ocultar el modelo' : 'Ver una respuesta modelo'}
              </Button>
              <Button variant="plain" onClick={reset}>
                Intentar de nuevo
              </Button>
            </div>
            {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
            <AnimatePresence>
              {model && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-4 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(color, 8) }}>
                    {spec.model}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
          {mark && <CriteriaReport mark={mark} answer={text} color={color} headline={headline(mark)} scaleNote={scaleNote} />}
        </motion.div>
      )}
    </>
  );
}

export function WordMeter({ words, min, max, target, color }: { words: number; min: number; max?: number; target: number; color: string }) {
  const pct = Math.min(100, (words / target) * 100);
  const tone = words < min ? color : max && words > max ? 'var(--orange)' : 'var(--green)';
  return (
    <span className="flex min-w-[170px] items-center gap-2.5" aria-live="polite">
      <span className="bg-fill h-1.5 w-24 overflow-hidden rounded-full">
        <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: tone }} />
      </span>
      <span className="text-[14px] font-semibold tabular-nums" style={{ color: words < min ? undefined : ink(tone) }}>
        {words} <span className="text-label-3 font-normal">palabras · mín. {min}</span>
      </span>
    </span>
  );
}
