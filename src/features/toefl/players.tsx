/**
 * One practice set of each TOEFL task type. Every player ends in a ResultCard
 * (estimated band + XP through progress.award with ref "toefl:<task>:<set>").
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, CheckCircle2, Eye, Loader2, Mic, Send, Sparkles, Square, Undo2, Volume2, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getRecognition, speakAs, stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { bandOf, cefrOfBand, toeflRef } from '@/content/toefl';
import { scoreAttempt, type Attempt } from '@/lib/pronunciation';
import { SPEAKING_TOEFL, WRITING_TOEFL, criteriaMarkdown, examine, markPct, type CriteriaMark } from '@/lib/examiner';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { useExamHistory } from '@/store/examHistory';
import { saveWork } from '@/lib/work';
import { buildCompleteWords, cwRight } from '@/content/toefl/completeWords';
import {
  wordsIn,
  type AcademicPassage,
  type BuildSentenceItem,
  type ChooseResponseItem,
  type CompleteWordsSet,
  type DailyLifeSet,
  type DiscussionTask,
  type EmailTask,
  type InterviewSet,
  type ListenRepeatSet,
  type ListeningSet,
  type ToeflTask,
} from '@/content/toefl';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import { ListenPlayer, Mcq, ResultCard, TaskIntro, TimerPill, mcqScore, useCountdown } from './parts';

export interface PlayerBase {
  task: ToeflTask;
  setId: string;
  setTitle: string;
  color: string;
  next?: string;
}

// ------------------------------------------------------------ AI examiner --

const SCALE_NOTE = 'Cada criterio va de 0 a 5. La banda TOEFL (1 a 6) sale del promedio, con la misma tabla que usan las prácticas.';
const toeflBandText = (b: number) => b.toFixed(1).replace('.0', '');

function ToeflHeadline({ m }: { m: CriteriaMark }) {
  const band = bandOf(markPct(m));
  return (
    <p className="text-[22px] font-bold tabular-nums">
      TOEFL ≈ banda {toeflBandText(band)} <span className="text-label-2 text-[16px] font-semibold">de 6 · {cefrOfBand(band)}</span>
    </p>
  );
}

/** Saves an AI-marked TOEFL answer in the exam history and the teacher's work view. */
function logAiMark(b: PlayerBase, m: CriteriaMark, skill: 'writing' | 'speaking', task: string, prompt: string, content: string) {
  const pct = markPct(m);
  const band = bandOf(pct);
  useExamHistory.getState().add({ exam: 'toefl', kind: skill, skill, title: `${b.task.title} · ${b.setTitle}`, pct, score: toeflBandText(band), cefr: cefrOfBand(band) });
  void saveWork({ module: skill, task, prompt, content, report: { feedback: criteriaMarkdown(m, `TOEFL banda ${toeflBandText(band)} de 6`), score: pct } });
}

function CheckBar({ ready, total, done, onCheck, color, label = 'Revisar respuestas' }: { ready: number; total: number; done: boolean; onCheck: () => void; color: string; label?: string }) {
  if (done) return null;
  return (
    <div className="material sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-10 mt-5 flex items-center gap-3 rounded-[18px] p-2.5 pl-4 shadow-[0_12px_30px_-14px_rgb(0_0_0/0.35)] lg:bottom-4">
      <span className="text-label-2 flex-1 text-[14px] font-medium">
        {ready}/{total} respondidas
      </span>
      <Button onClick={onCheck} disabled={ready === 0} className="text-white" style={{ background: deep(color, 70) }}>
        {label}
      </Button>
    </div>
  );
}

// ------------------------------------------------------------ Complete the Words --

export function CompleteWordsPlayer({ data, ...b }: PlayerBase & { data: CompleteWordsSet }) {
  const tokens = useMemo(() => buildCompleteWords(data.text), [data.text]);
  const gaps = tokens.filter((t) => t.kind === 'gap');
  const [typed, setTyped] = useState<string[]>(() => gaps.map(() => ''));
  const [checked, setChecked] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const right = gaps.filter((g) => g.kind === 'gap' && cwRight(typed[g.index] ?? '', g.missing)).length;
  const reset = () => (setTyped(gaps.map(() => '')), setChecked(false));

  return (
    <>
      <TaskIntro task={b.task} color={b.color} />
      <Card className="p-5 sm:p-7">
        <h2 className="mb-3 text-[19px] font-bold">{data.title}</h2>
        <p className="font-serif text-[18px] leading-[2.15] sm:text-[19px]">
          {tokens.map((t, i) => {
            if (t.kind === 'text') return <span key={i}>{t.text}</span>;
            const v = typed[t.index] ?? '';
            const ok = checked && cwRight(v, t.missing);
            return (
              <span key={i} className="inline-flex items-baseline whitespace-nowrap">
                <span>{t.shown}</span>
                <input
                  ref={(el) => {
                    refs.current[t.index] = el;
                  }}
                  value={v}
                  disabled={checked}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^A-Za-z]/g, '').slice(0, t.missing.length);
                    setTyped((arr) => arr.map((x, k) => (k === t.index ? val : x)));
                    if (val.length === t.missing.length) refs.current[t.index + 1]?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !v) refs.current[t.index - 1]?.focus();
                  }}
                  aria-label={`Letras que faltan en ${t.shown}…`}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className={cn('mx-px rounded-[6px] border-b-2 px-0.5 text-center font-sans text-[16px] font-semibold tracking-[0.12em] outline-none focus:bg-[color-mix(in_srgb,var(--blue)_10%,transparent)]', checked && (ok ? 'text-ink-green' : 'text-ink-red line-through'))}
                  style={{ width: `${t.missing.length * 0.95 + 0.7}em`, borderColor: checked ? (ok ? 'var(--green)' : 'var(--red)') : b.color, background: checked ? tint(ok ? 'var(--green)' : 'var(--red)', 10) : undefined }}
                />
                {checked && !ok && <span className="text-ink-green ml-0.5 font-sans text-[14px] font-bold">{t.missing}</span>}
              </span>
            );
          })}
        </p>
      </Card>
      <CheckBar ready={typed.filter(Boolean).length} total={gaps.length} done={checked} onCheck={() => setChecked(true)} color={b.color} />
      {checked && (
        <div className="mt-5">
          <ResultCard {...b} pct={Math.round((right / gaps.length) * 100)} detail={`${right} de ${gaps.length} palabras`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ Reading sets --

const GENRE_ES: Record<DailyLifeSet['genre'], string> = { email: 'Correo', notice: 'Aviso', ad: 'Anuncio', schedule: 'Horario', menu: 'Menú', message: 'Mensaje', web: 'Página web', form: 'Formulario' };

export function ReadingPlayer({ data, ...b }: PlayerBase & { data: DailyLifeSet | AcademicPassage }) {
  const qs = data.questions;
  const [ans, setAns] = useState<(number | undefined)[]>(() => qs.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const reset = () => (setAns(qs.map(() => undefined)), setChecked(false), window.scrollTo({ top: 0, behavior: 'smooth' }));
  const score = mcqScore(qs, ans);
  const daily = 'genre' in data;

  return (
    <>
      <TaskIntro task={b.task} color={b.color} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <Card className="p-5 sm:p-6 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          {daily ? (
            <>
              <span className="inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-bold tracking-wide uppercase" style={{ background: tint(b.color, 14), color: ink(b.color) }}>
                {GENRE_ES[data.genre]}
              </span>
              <div className="bg-fill/60 mt-3 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line shadow-[inset_0_0_0_0.5px_var(--separator)]">{data.text}</div>
            </>
          ) : (
            <>
              <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(b.color) }}>
                {data.discipline}
              </p>
              <h2 className="mt-1 mb-3 text-[21px] leading-tight font-bold">{data.title}</h2>
              <div className="space-y-3.5 font-serif text-[17px] leading-[1.75]">
                {data.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </>
          )}
        </Card>
        <Card className="space-y-7 p-5 sm:p-6">
          {qs.map((q, i) => (
            <Mcq key={i} q={q} n={i + 1} value={ans[i]} onChange={(v) => setAns((a) => a.map((x, k) => (k === i ? v : x)))} checked={checked} color={b.color} />
          ))}
        </Card>
      </div>
      <CheckBar ready={ans.filter((x) => x !== undefined).length} total={qs.length} done={checked} onCheck={() => setChecked(true)} color={b.color} />
      {checked && (
        <div className="mt-5">
          <ResultCard {...b} pct={Math.round((score / qs.length) * 100)} detail={`${score} de ${qs.length}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ Listening sets --

export function ListeningPlayer({ data, ...b }: PlayerBase & { data: ListeningSet }) {
  const qs = data.questions;
  const [ans, setAns] = useState<(number | undefined)[]>(() => qs.map(() => undefined));
  const [heard, setHeard] = useState(false);
  const [checked, setChecked] = useState(false);
  const [script, setScript] = useState(false);
  const [round, setRound] = useState(0);
  const reset = () => (setAns(qs.map(() => undefined)), setChecked(false), setHeard(false), setScript(false), setRound((r) => r + 1));
  const score = mcqScore(qs, ans);
  const reduce = useReducedMotion();

  return (
    <>
      <TaskIntro task={b.task} color={b.color} />
      <Card className="p-5 sm:p-6">
        <h2 className="text-[19px] font-bold">{data.title}</h2>
        <p className="text-label-2 mt-1 mb-4 text-[14.5px]">{data.context_es}</p>
        <ListenPlayer key={round} lines={data.lines} color={b.color} onPlayed={() => setHeard(true)} />
        {!heard && !checked && <p className="text-label-2 mt-3 text-[13.5px]">Escucha primero; las preguntas aparecen cuando termina el audio (puedes tomar notas).</p>}
        {checked && (
          <button type="button" onClick={() => setScript((s) => !s)} className="text-ink-blue mt-4 inline-flex items-center gap-1.5 text-[14.5px] font-semibold">
            <Eye size={16} /> {script ? 'Ocultar la transcripción' : 'Ver la transcripción'}
          </button>
        )}
        <AnimatePresence>
          {script && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 space-y-2 rounded-[14px] p-4 text-[15px] leading-relaxed" style={{ background: tint(b.color, 7) }}>
                {data.lines.map((l, i) => (
                  <p key={i}>
                    {l.speaker && <b style={{ color: ink(b.color) }}>{l.speaker}: </b>}
                    {l.text}
                  </p>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      {(heard || checked) && (
        <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="mt-5 space-y-7 p-5 sm:p-6">
            {qs.map((q, i) => (
              <Mcq key={i} q={q} n={i + 1} value={ans[i]} onChange={(v) => setAns((a) => a.map((x, k) => (k === i ? v : x)))} checked={checked} color={b.color} />
            ))}
          </Card>
          <CheckBar ready={ans.filter((x) => x !== undefined).length} total={qs.length} done={checked} onCheck={() => setChecked(true)} color={b.color} />
        </motion.div>
      )}
      {checked && (
        <div className="mt-5">
          <ResultCard {...b} pct={Math.round((score / qs.length) * 100)} detail={`${score} de ${qs.length}`} onRetry={reset} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------ Choose a response --

export function ChooseResponsePlayer({ items, ...b }: PlayerBase & { items: ChooseResponseItem[] }) {
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<(number | undefined)[]>(() => items.map(() => undefined));
  const [shown, setShown] = useState(false);
  const [finished, setFinished] = useState(false);
  const item = items[i]!;
  const play = () => speakAs(item.prompt, { voice: item.voice, accent: 'us', name: item.voice === 'female' ? 'Maya' : 'Daniel' });
  useEffect(() => {
    if (finished) return;
    const t = setTimeout(play, 350);
    return () => (clearTimeout(t), stopSpeaking());
  }, [i, finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const reset = () => (setI(0), setAns(items.map(() => undefined)), setShown(false), setFinished(false));
  const score = mcqScore(
    items.map((x) => ({ q: x.prompt, options: x.options, answer: x.answer, explain_es: x.explain_es })),
    ans,
  );

  if (finished)
    return (
      <>
        <ResultCard {...b} pct={Math.round((score / items.length) * 100)} detail={`${score} de ${items.length}`} onRetry={reset}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {items.map((x, k) => (
              <li key={x.id} className="flex items-start gap-2 rounded-[12px] p-2.5 text-[14px]" style={{ background: tint(ans[k] === x.answer ? 'var(--green)' : 'var(--red)', 9) }}>
                {ans[k] === x.answer ? <CheckCircle2 size={17} className="text-ink-green mt-0.5 shrink-0" /> : <XCircle size={17} className="text-ink-red mt-0.5 shrink-0" />}
                <span>
                  <b>“{x.prompt}”</b>
                  <br />
                  <span className="text-label-2">{x.options[x.answer]}</span>
                </span>
              </li>
            ))}
          </ul>
        </ResultCard>
      </>
    );

  return (
    <>
      <TaskIntro task={b.task} color={b.color} right={<span className="text-label-2 text-[14px] font-semibold tabular-nums">{i + 1}/{items.length}</span>} />
      <AnimatePresence mode="wait">
        <motion.div key={item.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <button type="button" onClick={play} className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.45)] active:scale-95" style={{ background: deep(b.color, 70) }} aria-label="Escuchar la frase">
                <Volume2 size={22} />
              </button>
              <div>
                <p className="text-[15px] font-semibold">Escucha y elige la mejor respuesta</p>
                <p className="text-label-2 text-[13px]">{shown ? `“${item.prompt}”` : 'La frase no se muestra escrita, como en el examen.'}</p>
              </div>
            </div>
            <Mcq
              q={{ q: 'Which is the best response?', options: item.options, answer: item.answer, explain_es: item.explain_es }}
              n={i + 1}
              value={ans[i]}
              onChange={(v) => setAns((a) => a.map((x, k) => (k === i ? v : x)))}
              checked={shown}
              color={b.color}
            />
            <div className="mt-5 flex justify-end">
              {!shown ? (
                <Button disabled={ans[i] === undefined} onClick={() => setShown(true)} className="text-white" style={{ background: deep(b.color, 70) }}>
                  Revisar
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setShown(false);
                    if (i + 1 < items.length) setI(i + 1);
                    else setFinished(true);
                  }}
                  className="text-white"
                  style={{ background: deep(b.color, 70) }}
                >
                  {i + 1 < items.length ? 'Siguiente' : 'Ver resultado'} <ArrowRight size={17} />
                </Button>
              )}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

// ------------------------------------------------------------ Build a sentence --

function shuffled<T>(arr: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) | 0;
    const j = Math.abs(h) % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  // Never start in the right order.
  if (a.every((x, k) => x === arr[k]) && a.length > 1) [a[0], a[1]] = [a[1]!, a[0]!];
  return a;
}

export function BuildSentencePlayer({ items, ...b }: PlayerBase & { items: BuildSentenceItem[] }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const item = items[i];
  const bank = useMemo(() => (item ? shuffled([...item.answer, ...(item.extra ? [item.extra] : [])], item.id) : []), [item]);
  const reset = () => (setI(0), setResults([]), setPlaced([]), setShown(false));
  const reduce = useReducedMotion();

  if (!item) {
    const right = results.filter(Boolean).length;
    return <ResultCard {...b} pct={Math.round((right / items.length) * 100)} detail={`${right} de ${items.length} oraciones`} onRetry={reset} />;
  }
  const built = placed.map((k) => bank[k]!);
  const ok = built.join(' ') === item.answer.join(' ');
  const full = placed.length >= item.answer.length;
  const sentence = [item.start, item.answer.join(' ')].filter(Boolean).join(' ') + item.end;

  return (
    <>
      <TaskIntro task={b.task} color={b.color} right={<span className="text-label-2 text-[14px] font-semibold tabular-nums">{i + 1}/{items.length}</span>} />
      <AnimatePresence mode="wait">
        <motion.div key={item.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px]" style={{ background: tint(b.color, 15) }} aria-hidden>
                🙂
              </span>
              <p className="bg-fill rounded-[18px] rounded-tl-[6px] px-4 py-2.5 text-[16px] leading-snug">{item.prompt}</p>
            </div>
            <div className="flex items-start justify-end gap-3">
              <div className="min-h-[64px] flex-1 rounded-[18px] rounded-tr-[6px] p-3 text-[16px]" style={{ background: tint(b.color, 10), boxShadow: shown ? `inset 0 0 0 1.5px ${ok ? 'var(--green)' : 'var(--red)'}` : undefined }}>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.start && <span className="px-1 font-medium">{item.start}</span>}
                  {placed.map((k, n) => (
                    <motion.button
                      layout={!reduce}
                      key={`p${k}`}
                      type="button"
                      disabled={shown}
                      onClick={() => setPlaced((p) => p.filter((_, x) => x !== n))}
                      className="bg-card rounded-[10px] px-2.5 py-1.5 font-medium shadow-[0_1px_2px_rgb(0_0_0/0.12),inset_0_0_0_0.5px_var(--separator)]"
                    >
                      {bank[k]}
                    </motion.button>
                  ))}
                  {Array.from({ length: Math.max(0, item.answer.length - placed.length) }).map((_, n) => (
                    <span key={`e${n}`} className="h-8 w-12 rounded-[10px] border-2 border-dashed" style={{ borderColor: tint(b.color, 40) }} aria-hidden />
                  ))}
                  <span className="font-medium">{item.end}</span>
                </div>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px]" style={{ background: tint('var(--blue)', 15) }} aria-hidden>
                🧑‍🎓
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Bloques disponibles">
              {bank.map((w, k) => {
                const used = placed.includes(k);
                return (
                  <motion.button
                    layout={!reduce}
                    key={k}
                    type="button"
                    disabled={used || shown || full}
                    onClick={() => setPlaced((p) => [...p, k])}
                    className={cn('rounded-[12px] px-3.5 py-2 text-[15.5px] font-semibold transition-opacity', used ? 'opacity-0' : 'bg-fill active:scale-95')}
                  >
                    {w}
                  </motion.button>
                );
              })}
            </div>

            {shown && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-[14px] p-3.5 text-[14.5px] leading-relaxed" style={{ background: tint(ok ? 'var(--green)' : 'var(--orange)', 11) }}>
                <p className="font-semibold">{ok ? '¡Correcto!' : 'La respuesta es:'}</p>
                {!ok && <p className="mt-0.5 text-[16px] font-semibold">{sentence}</p>}
                <p className="text-label-2 mt-1.5">{item.explain_es}</p>
              </motion.div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              {!shown && (
                <Button variant="gray" disabled={!placed.length} onClick={() => setPlaced((p) => p.slice(0, -1))}>
                  <Undo2 size={16} /> Deshacer
                </Button>
              )}
              {!shown ? (
                <Button disabled={!full} onClick={() => (setShown(true), setResults((r) => [...r, ok]))} className="text-white" style={{ background: deep(b.color, 70) }}>
                  Revisar
                </Button>
              ) : (
                <Button onClick={() => (setShown(false), setPlaced([]), setI(i + 1))} className="text-white" style={{ background: deep(b.color, 70) }}>
                  {i + 1 < items.length ? 'Siguiente' : 'Ver resultado'} <ArrowRight size={17} />
                </Button>
              )}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

// ------------------------------------------------------------ Writing --

export function WritingPlayer({ data, kind, ...b }: PlayerBase & ({ kind: 'email'; data: EmailTask } | { kind: 'discussion'; data: DiscussionTask })) {
  const seconds = kind === 'email' ? 7 * 60 : 10 * 60;
  const [started, setStarted] = useState(false);
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [marking, setMarking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const [left, setLeft] = useCountdown(seconds, started && !submitted, () => setSubmitted(true));
  const words = wordsIn(text);
  const [min, max] = kind === 'email' ? [80, 160] : [100, 170];
  const prompt =
    kind === 'email'
      ? `${data.situation} Write an email to ${data.to}. In your email: ${data.bullets.join('; ')}.`
      : `${data.professor} ${data.posts.map((p) => `${p.name}: ${p.text}`).join(' ')} Write a response that contributes to the discussion.`;
  const criteria = kind === 'email' ? [...data.bullets, 'Appropriate tone for the recipient', 'Clear greeting and closing'] : ['States a clear opinion', 'Gives a new reason or example', 'Engages with a classmate', 'Academic, coherent language'];

  useEffect(() => {
    if (!submitted || !text.trim()) return;
    const inRange = words >= min && words <= max;
    useProgress.getState().award({ kind: 'writing', title: `TOEFL · ${b.task.title} · ${b.setTitle}`, skill: 'writing', xp: inRange ? 12 : 8, ref: toeflRef(b.task.id, b.setId) });
    void saveWork({ module: 'writing', task: `toefl:${b.task.id}:${b.setId}`, prompt, content: text });
  }, [submitted]); // eslint-disable-line react-hooks/exhaustive-deps

  const askAi = async () => {
    setErr(null);
    setMarking(true);
    try {
      const m = await examine({
        exam: `TOEFL iBT Writing · ${kind === 'email' ? 'Write an Email' : 'Academic Discussion'}`,
        skill: 'writing',
        criteria: WRITING_TOEFL,
        scale: 'cefr',
        text,
        task: prompt,
        expected: `${kind === 'email' ? 'an email' : 'a discussion post'} of ${min}–${max} words written in ${seconds / 60} minutes; checklist: ${criteria.join('; ')}`,
      });
      setMark(m);
      logAiMark(b, m, 'writing', `toefl:${b.task.id}:${b.setId}`, prompt, text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora. Intenta de nuevo en un momento.');
    } finally {
      setMarking(false);
    }
  };
  const reset = () => (setText(''), setSubmitted(false), setStarted(false), setMark(null), setModel(false), setLeft(seconds));

  const tips = data.tips_es;
  return (
    <>
      <TaskIntro task={b.task} color={b.color} right={started ? <TimerPill left={left} total={seconds} color={b.color} /> : undefined} />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Card className="p-5 sm:p-6">
          {kind === 'email' ? (
            <>
              <h2 className="text-[19px] font-bold">{data.title}</h2>
              <p className="mt-3 text-[16px] leading-relaxed">{data.situation}</p>
              <p className="mt-4 text-[15px] font-semibold">Write an email to {data.to}. In your email, do the following:</p>
              <ul className="mt-2 space-y-1.5">
                {data.bullets.map((x, i) => (
                  <li key={i} className="flex gap-2.5 text-[15.5px]">
                    <span className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: deep(b.color) }}>
                      {i + 1}
                    </span>
                    {x}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(b.color) }}>
                {data.course}
              </p>
              <div className="mt-3 rounded-[16px] p-4" style={{ background: tint(b.color, 9) }}>
                <p className="mb-1 text-[13px] font-bold">👩‍🏫 Professor</p>
                <p className="text-[15.5px] leading-relaxed">{data.professor}</p>
              </div>
              {data.posts.map((p, i) => (
                <div key={i} className="bg-fill mt-3 ml-4 rounded-[16px] p-3.5">
                  <p className="mb-1 text-[13px] font-bold">{i ? '🧑' : '👩'} {p.name}</p>
                  <p className="text-[15px] leading-relaxed">{p.text}</p>
                </div>
              ))}
            </>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          {!started ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-[15.5px] leading-relaxed">
                Tienes <b>{seconds / 60} minutos</b>. El reloj empieza cuando toques el botón; al terminar el tiempo se entrega lo que lleves.
              </p>
              <Button onClick={() => setStarted(true)} className="text-white" style={{ background: deep(b.color, 70) }}>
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
                placeholder={kind === 'email' ? `Dear ${data.to},` : 'I believe…'}
                className="bg-fill/60 min-h-[280px] w-full resize-y rounded-[14px] p-4 text-[16px] leading-relaxed outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]"
                aria-label="Tu respuesta"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className={cn('text-[14px] font-semibold tabular-nums', words < min ? 'text-label-2' : words > max ? 'text-ink-orange' : 'text-ink-green')}>
                  {words} palabras <span className="text-label-3 font-normal">(sugerido {min}–{max})</span>
                </span>
                <span className="flex-1" />
                {!submitted && (
                  <Button onClick={() => setSubmitted(true)} disabled={!words} className="text-white" style={{ background: deep(b.color, 70) }}>
                    <Send size={16} /> Entregar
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
              {criteria.map((c, i) => (
                <li key={i} className="bg-fill flex items-start gap-2 rounded-[12px] p-2.5 text-[14.5px]">
                  <CheckCircle2 size={16} className="text-label-3 mt-0.5 shrink-0" /> {c}
                </li>
              ))}
            </ul>
            <ul className="text-label-2 mt-4 list-disc space-y-1 pl-5 text-[14.5px]">
              {tips.map((t, i) => (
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
                  <div className="mt-4 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(b.color, 8) }}>
                    {data.model}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
          {mark && (
            <>
              <ResultCard {...b} pct={markPct(mark)} detail="según el examinador IA" onRetry={reset} award={false} />
              <CriteriaReport mark={mark} answer={text} color={b.color} headline={<ToeflHeadline m={mark} />} scaleNote={SCALE_NOTE} />
            </>
          )}
        </motion.div>
      )}
    </>
  );
}

// ------------------------------------------------------------ Speaking: recognition --

type Rec = { stop(): void };
export function useRecognizer() {
  const Recognition = getRecognition();
  const rec = useRef<Rec | null>(null);
  useEffect(() => () => rec.current?.stop(), []);
  const start = (onText: (alts: { transcript: string; confidence?: number }[], final: boolean) => void, onEnd: () => void, continuous = false) => {
    if (!Recognition) return false;
    const r = new Recognition();
    r.lang = 'en-US';
    r.interimResults = true;
    r.continuous = continuous;
    r.maxAlternatives = 3;
    r.onresult = (e) => {
      let text = '';
      let final = true;
      for (let k = 0; k < e.results.length; k++) {
        text += e.results[k]![0]!.transcript;
        if (!e.results[k]!.isFinal) final = false;
      }
      const last = e.results[e.results.length - 1]!;
      const alts = continuous ? [{ transcript: text }] : Array.from({ length: last.length }, (_, k) => ({ transcript: last[k]!.transcript, confidence: last[k]!.confidence }));
      onText(alts, final);
    };
    r.onerror = () => undefined;
    r.onend = () => {
      rec.current = null;
      onEnd();
    };
    rec.current = r;
    try {
      r.start();
    } catch {
      return false;
    }
    return true;
  };
  const stop = () => rec.current?.stop();
  return { supported: !!Recognition, start, stop };
}

export function ListenRepeatPlayer({ data, ...b }: PlayerBase & { data: ListenRepeatSet }) {
  const { supported, start, stop } = useRecognizer();
  const [i, setI] = useState(-1);
  const [phase, setPhase] = useState<'listen' | 'speak' | 'rec' | 'done'>('listen');
  const [heard, setHeard] = useState('');
  const [scores, setScores] = useState<(Attempt | null)[]>(() => data.sentences.map(() => null));
  const best = useRef<Attempt | null>(null);
  const s = data.sentences[i];
  const reduce = useReducedMotion();

  const say = (k: number) => {
    setPhase('listen');
    setHeard('');
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      setPhase((p) => (p === 'listen' ? 'speak' : p));
    };
    // If the voice never reports its end (no TTS available), move on anyway.
    const guard = setTimeout(go, data.sentences[k]!.split(/\s+/).length * 600 + 5000);
    speakAs(data.sentences[k]!, { voice: 'female', accent: 'us', name: data.id }, { onEnd: go });
  };
  useEffect(() => () => stopSpeaking(), []);
  const listen = () => {
    if (!s || phase === 'rec') return;
    best.current = null;
    setPhase('rec');
    setHeard('');
    const ok = start(
      (alts) => {
        setHeard(alts[0]?.transcript ?? '');
        best.current = scoreAttempt(s, alts);
      },
      () => {
        const a = best.current;
        setScores((arr) => arr.map((x, k) => (k === i ? (a && (!x || a.score > x.score) ? a : x) : x)));
        setPhase('done');
      },
    );
    if (!ok) setPhase('done');
  };
  const reset = () => (setI(-1), setScores(data.sentences.map(() => null)), setPhase('listen'));
  const total = Math.round(scores.reduce((acc, x) => acc + (x?.score ?? 0), 0) / data.sentences.length);

  if (i >= data.sentences.length)
    return (
      <ResultCard {...b} pct={total} detail="precisión al repetir" onRetry={reset}>
        <ol className="space-y-2">
          {data.sentences.map((t, k) => (
            <li key={k} className="bg-fill flex items-start gap-3 rounded-[12px] p-3 text-[14.5px]">
              <span className="w-10 shrink-0 text-right font-bold tabular-nums" style={{ color: ink((scores[k]?.score ?? 0) >= 75 ? 'var(--green)' : 'var(--orange)') }}>
                {scores[k]?.score ?? 0}
              </span>
              <span>
                {scores[k]
                  ? scores[k]!.words.map((w, n) => (
                      <span key={n} className={cn(w.status === 'miss' && 'text-ink-red underline decoration-wavy', w.status === 'close' && 'text-ink-orange')}>
                        {w.text}{' '}
                      </span>
                    ))
                  : t}
              </span>
            </li>
          ))}
        </ol>
      </ResultCard>
    );

  return (
    <>
      <TaskIntro task={b.task} color={b.color} right={i >= 0 ? <span className="text-label-2 text-[14px] font-semibold tabular-nums">{i + 1}/7</span> : undefined} />
      <Card className="p-5 sm:p-7">
        <h2 className="text-[19px] font-bold">{data.title}</h2>
        <p className="text-label-2 mt-1 text-[15px] leading-relaxed">{data.context}</p>
        {!supported && <p className="text-ink-orange mt-3 text-[14px]">Este navegador no reconoce la voz. Puedes practicar escuchando y repitiendo en voz alta; para la nota usa Chrome o Safari actualizado.</p>}
        {i < 0 ? (
          <Button className="mt-5 text-white" style={{ background: deep(b.color, 70) }} onClick={() => (setI(0), say(0))}>
            Empezar
          </Button>
        ) : (
          <div className="mt-6 flex flex-col items-center text-center">
            <div className="mb-5 flex gap-1.5" aria-hidden>
              {data.sentences.map((_, k) => (
                <span key={k} className="h-1.5 w-8 rounded-full" style={{ background: k < i ? b.color : k === i ? tint(b.color, 55) : 'var(--fill)' }} />
              ))}
            </div>
            <motion.button
              type="button"
              onClick={phase === 'listen' ? undefined : listen}
              disabled={phase === 'listen' || phase === 'rec' || !supported}
              className="relative flex h-24 w-24 items-center justify-center rounded-full text-white shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)]"
              style={{ background: phase === 'listen' ? deep(b.color, 60) : 'var(--red)' }}
              animate={reduce ? undefined : phase === 'speak' || phase === 'rec' ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={{ repeat: phase === 'speak' || phase === 'rec' ? Infinity : 0, duration: 1.4 }}
              aria-label={phase === 'listen' ? 'Escuchando la frase' : 'Grabar mi repetición'}
            >
              {phase === 'listen' ? <Volume2 size={34} /> : <Mic size={34} />}
            </motion.button>
            <p className="mt-4 text-[16px] font-semibold">{phase === 'listen' ? 'Escucha…' : phase === 'speak' ? (supported ? 'Toca el micrófono y repite' : 'Repite en voz alta') : phase === 'rec' ? 'Te escucho…' : 'Listo'}</p>
            {heard && <p className="text-label-2 mt-2 max-w-[520px] text-[15px] italic">“{heard}”</p>}
            {phase === 'done' && scores[i] && (
              <p className="mt-2 text-[15px] font-bold" style={{ color: ink(scores[i]!.score >= 75 ? 'var(--green)' : 'var(--orange)') }}>
                {scores[i]!.score}%
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {phase === 'rec' && (
                <Button variant="gray" onClick={stop}>
                  <Square size={14} /> Parar
                </Button>
              )}
              {(phase === 'speak' || phase === 'done') && (
                <Button variant="gray" onClick={() => say(i)}>
                  <Volume2 size={16} /> Oír de nuevo
                </Button>
              )}
              {(phase === 'done' || (phase === 'speak' && !supported)) && (
                <Button
                  className="text-white"
                  style={{ background: deep(b.color, 70) }}
                  onClick={() => {
                    const n = i + 1;
                    setI(n);
                    if (n < data.sentences.length) say(n);
                  }}
                >
                  {i + 1 < data.sentences.length ? 'Siguiente frase' : 'Ver resultado'} <ArrowRight size={17} />
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

// ------------------------------------------------------------ Speaking: interview --

const ANSWER_SECONDS = 45;

export function InterviewPlayer({ data, ...b }: PlayerBase & { data: InterviewSet }) {
  const { supported, start, stop } = useRecognizer();
  const [i, setI] = useState(-1);
  const [phase, setPhase] = useState<'ask' | 'answer' | 'between'>('ask');
  const [texts, setTexts] = useState<string[]>(() => data.questions.map(() => ''));
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [marking, setMarking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useCountdown(ANSWER_SECONDS, phase === 'answer', () => finishAnswer());
  const iRef = useRef(i);
  iRef.current = i;

  useEffect(() => () => (stopSpeaking(), stop()), []); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = (k: number) => {
    setI(k);
    setPhase('ask');
    const text = k === 0 ? `${data.intro} ${data.questions[0]}` : data.questions[k]!;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      beginAnswer(k);
    };
    const guard = setTimeout(go, text.split(/\s+/).length * 600 + 5000);
    speakAs(text, { voice: 'male', accent: 'us', name: 'Interviewer' }, { onEnd: go });
  };
  const beginAnswer = (k: number) => {
    setLeft(ANSWER_SECONDS);
    setPhase('answer');
    start(
      (alts) => setTexts((arr) => arr.map((x, n) => (n === k ? alts[0]?.transcript ?? x : x))),
      () => undefined,
      true,
    );
  };
  function finishAnswer() {
    stop();
    setPhase('between');
  }
  const next = () => {
    const n = iRef.current + 1;
    if (n < data.questions.length) ask(n);
    else setI(n);
  };
  const reset = () => (setI(-1), setTexts(data.questions.map(() => '')), setMark(null), setPhase('ask'));

  const finished = i >= data.questions.length;
  const said = texts.filter((t) => t.trim()).length;
  useEffect(() => {
    if (!finished || !said) return;
    useProgress.getState().award({ kind: 'speaking', title: `TOEFL · ${b.task.title} · ${b.setTitle}`, skill: 'speaking', xp: 10, ref: toeflRef('interview', data.id) });
    void saveWork({ module: 'speaking', task: `toefl:interview:${data.id}`, prompt: data.questions.join(' | '), content: texts.map((t, k) => `${k + 1}. ${t}`).join('\n') });
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const askAi = async () => {
    setErr(null);
    setMarking(true);
    try {
      const answer = texts.map((t, k) => `Q${k + 1}: ${data.questions[k]}\nA: ${t}`).join('\n');
      const m = await examine({
        exam: 'TOEFL iBT Speaking · Take an Interview',
        skill: 'speaking',
        criteria: SPEAKING_TOEFL,
        scale: 'cefr',
        text: answer,
        task: `${data.intro}\n${data.questions.map((q, k) => `Q${k + 1}: ${q}`).join('\n')}`,
        expected: `four answers of ${ANSWER_SECONDS} seconds each, about 70–110 words per answer`,
      });
      setMark(m);
      logAiMark(b, m, 'speaking', `toefl:interview:${data.id}`, data.questions.join(' | '), answer);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora.');
    } finally {
      setMarking(false);
    }
  };

  if (finished)
    return (
      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <h3 className="text-[17px] font-bold">Lo que dijiste</h3>
          <ol className="mt-3 space-y-3">
            {data.questions.map((q, k) => (
              <li key={k} className="bg-fill rounded-[14px] p-3.5">
                <p className="text-[14px] font-semibold">{q}</p>
                <p className={cn('mt-1 text-[15px]', texts[k]?.trim() ? '' : 'text-label-3 italic')}>{texts[k]?.trim() || (supported ? 'No se captó voz.' : 'Este navegador no transcribe la voz.')}</p>
                <p className="text-label-3 mt-1 text-[12.5px]">{wordsIn(texts[k] ?? '')} palabras (en 45 s se esperan unas 70–110)</p>
              </li>
            ))}
          </ol>
          <ul className="text-label-2 mt-4 list-disc space-y-1 pl-5 text-[14.5px]">
            {data.ideas_es.map((t, k) => (
              <li key={k}>{t}</li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {!mark && said > 0 && (
              <Button variant="tinted" onClick={askAi} disabled={marking}>
                {marking ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Corrección con IA
              </Button>
            )}
            <Button variant="plain" onClick={reset}>
              Repetir la entrevista
            </Button>
          </div>
          {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
        </Card>
        {mark && (
          <>
            <ResultCard {...b} pct={markPct(mark)} detail="según el examinador IA" onRetry={reset} award={false} />
            <CriteriaReport mark={mark} answer={texts.map((t, k) => `${k + 1}. ${t}`).join('\n')} color={b.color} headline={<ToeflHeadline m={mark} />} scaleNote={SCALE_NOTE} />
          </>
        )}
      </div>
    );

  return (
    <>
      <TaskIntro task={b.task} color={b.color} right={phase === 'answer' ? <TimerPill left={left} total={ANSWER_SECONDS} color={b.color} /> : i >= 0 ? <span className="text-label-2 text-[14px] font-semibold tabular-nums">{i + 1}/4</span> : undefined} />
      <Card className="p-5 sm:p-7">
        <h2 className="text-[19px] font-bold">{data.title}</h2>
        {!supported && <p className="text-ink-orange mt-2 text-[14px]">Este navegador no transcribe la voz: puedes responder en voz alta para practicar, pero no habrá texto ni corrección.</p>}
        {i < 0 ? (
          <>
            <p className="text-label-2 mt-2 text-[15px] leading-relaxed">El entrevistador hace cuatro preguntas. Después de cada una tienes {ANSWER_SECONDS} segundos para responder; empieza a hablar en cuanto termine la pregunta.</p>
            <Button className="mt-5 text-white" style={{ background: deep(b.color, 70) }} onClick={() => ask(0)}>
              Empezar la entrevista
            </Button>
          </>
        ) : (
          <div className="mt-5">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[20px]" style={{ background: tint(b.color, 15) }} aria-hidden>
                🧑‍💼
              </span>
              <p className="bg-fill rounded-[18px] rounded-tl-[6px] px-4 py-3 text-[16px] leading-snug">{phase === 'ask' ? <span className="text-label-2 italic">Escucha la pregunta…</span> : data.questions[i]}</p>
            </div>
            {phase !== 'ask' && (
              <div className="mt-5">
                <div className="bg-fill h-2 overflow-hidden rounded-full">
                  <motion.div className="h-full rounded-full" style={{ background: phase === 'answer' ? 'var(--red)' : b.color }} animate={{ width: `${(left / ANSWER_SECONDS) * 100}%` }} transition={{ duration: 0.9, ease: 'linear' }} />
                </div>
                <p className="mt-3 min-h-[48px] text-[15px] italic">{texts[i] || <span className="text-label-3">{phase === 'answer' ? 'Habla ahora…' : 'Sin texto.'}</span>}</p>
                <div className="mt-4 flex justify-end gap-2.5">
                  {phase === 'answer' ? (
                    <Button variant="gray" onClick={finishAnswer}>
                      <Square size={14} /> Terminé
                    </Button>
                  ) : (
                    <Button className="text-white" style={{ background: deep(b.color, 70) }} onClick={next}>
                      {i + 1 < data.questions.length ? 'Siguiente pregunta' : 'Ver mis respuestas'} <ArrowRight size={17} />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </>
  );
}

