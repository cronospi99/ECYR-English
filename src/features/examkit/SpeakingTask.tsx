/**
 * A speaking test or part, step by step like the real computer-based test: a
 * recording to listen to (optional), the examiner's question read aloud, a
 * preparation countdown and a talk countdown while the answer is RECORDED
 * (MediaRecorder) and transcribed live. At the end the learner can play back
 * each answer, see the model and get the criteria examiner's report, which
 * hears the audio to judge pronunciation (without audio it reads the transcript).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Eye, Loader2, Mic, Sparkles, Square, Volume2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getRecognition, speakAs, speakSequence, stopSpeaking } from '@/lib/speech';
import { toSequence } from '@/features/toefl/parts';
import type { ListeningLine } from '@/content/toefl/types';
import { MAX_ANSWER_AUDIO } from '@/lib/speakingAi';
import { examine, type CriteriaMark, type Criterion } from '@/lib/examiner';
import { saveWork } from '@/lib/work';
import { deep, ink, tint } from '@/lib/color';
import { CriteriaReport } from './CriteriaReport';

export interface SpeakStep {
  id: string;
  /** "Part 1 · Presentation", "Question 2"… */
  label: string;
  /** Shown on screen while preparing and talking. */
  show?: ReactNode;
  /** Plain text of what is shown, for the examiner. */
  showText?: string;
  /** Read aloud by the examiner voice before preparing. */
  say?: string;
  /** A recording played once before (a meeting to summarise…). */
  listen?: { context?: string; lines: ListeningLine[] };
  prep: number;
  talk: number;
  /** Not marked (warm-up). */
  unmarked?: boolean;
}

export interface SpeakingSpec {
  exam: string;
  title: string;
  steps: SpeakStep[];
  tips: string[];
  useful: string[];
  /** Model answer(s) for the review. */
  model: string;
  criteria: Criterion[];
  scale: 'cefr' | { level: string };
  workTask: string;
  /** Overrides the "{n} partes" count on the intro ("4 partes · 10 preguntas"). */
  stepsLabel?: string;
}

export interface Take {
  blob?: Blob;
  url?: string;
  text: string;
}

type Phase = 'intro' | 'listen' | 'say' | 'prep' | 'talk' | 'done';

export function SpeakingTask({
  spec,
  color,
  test,
  onDone,
  deadline,
  onMarked,
  onFinished,
  headline,
  scaleNote,
}: {
  spec: SpeakingSpec;
  color: string;
  /** Test mode: no review; the takes go to onDone. */
  test?: boolean;
  onDone?: (takes: Take[]) => void;
  deadline?: boolean;
  onMarked?: (m: CriteriaMark) => void;
  /** Practice: the recording ended (for XP). */
  onFinished?: (takes: Take[]) => void;
  headline: (m: CriteriaMark) => ReactNode;
  scaleNote?: string;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('intro');
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const [live, setLive] = useState('');
  const [takes, setTakes] = useState<Take[]>([]);
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const [micOk, setMicOk] = useState<boolean | null>(null);

  const stream = useRef<MediaStream | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recog = useRef<{ stop(): void } | null>(null);
  const liveRef = useRef('');
  const takesRef = useRef<Take[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepRef = useRef(0);
  const ended = useRef(false);
  const forceEnd = useRef(false);

  const Recognition = getRecognition();
  const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  const cur = spec.steps[step];

  const clearTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  const countdown = (s: number, then: () => void) => {
    clearTimer();
    setLeft(s);
    let l = s;
    timer.current = setInterval(() => {
      l -= 1;
      setLeft(l);
      if (l <= 0) {
        clearTimer();
        then();
      }
    }, 1000);
  };
  const releaseAll = () => {
    clearTimer();
    stopSpeaking();
    recog.current?.stop();
    recog.current = null;
    if (media.current?.state === 'recording') media.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => () => releaseAll(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const finishAll = (list: Take[]) => {
    if (ended.current) return;
    ended.current = true;
    releaseAll();
    setPhase('done');
    if (test) onDone?.(list);
    else {
      const text = list.map((t, i) => `${spec.steps[i]?.label}: ${t.text}`).join('\n');
      if (list.some((t) => t.text.trim())) void saveWork({ module: 'speaking', task: spec.workTask, prompt: spec.title, content: text });
      onFinished?.(list);
    }
  };

  const stopTalk = () => {
    clearTimer();
    recog.current?.stop();
    recog.current = null;
    const i = stepRef.current;
    const push = (blob?: Blob) => {
      const t: Take = { blob, url: blob ? URL.createObjectURL(blob) : undefined, text: liveRef.current };
      const list = [...takesRef.current];
      list[i] = t;
      takesRef.current = list;
      setTakes(list);
      if (i + 1 < spec.steps.length && !forceEnd.current) runStep(i + 1);
      else finishAll(list);
    };
    const mr = media.current;
    if (mr && mr.state === 'recording') {
      mr.onstop = () => push(chunks.current.length ? new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' }) : undefined);
      mr.stop();
      media.current = null;
    } else push();
  };

  const beginTalk = () => {
    clearTimer();
    stopSpeaking();
    liveRef.current = '';
    setLive('');
    setPhase('talk');
    if (stream.current) {
      try {
        const mr = new MediaRecorder(stream.current);
        chunks.current = [];
        mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
        media.current = mr;
        mr.start();
      } catch {
        media.current = null;
      }
    }
    if (Recognition) {
      const r = new Recognition();
      r.lang = 'en-US';
      r.interimResults = true;
      r.continuous = true;
      r.onresult = (e) => {
        let text = '';
        for (let k = 0; k < e.results.length; k++) text += e.results[k]![0]!.transcript;
        liveRef.current = text;
        setLive(text);
      };
      r.onerror = () => undefined;
      recog.current = r;
      try {
        r.start();
      } catch {
        /* already running */
      }
    }
    countdown(spec.steps[stepRef.current]!.talk, stopTalk);
  };

  const prepare = () => {
    const s = spec.steps[stepRef.current]!;
    if (s.prep > 0) {
      setPhase('prep');
      countdown(s.prep, beginTalk);
    } else beginTalk();
  };

  const say = () => {
    const s = spec.steps[stepRef.current]!;
    if (!s.say) return prepare();
    setPhase('say');
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      prepare();
    };
    const guard = setTimeout(go, s.say.split(/\s+/).length * 550 + 4000);
    speakAs(s.say, { voice: 'female', accent: 'uk', name: 'Examiner' }, { onEnd: go });
  };

  function runStep(i: number) {
    stepRef.current = i;
    setStep(i);
    const s = spec.steps[i]!;
    if (s.listen) {
      setPhase('listen');
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        say();
      };
      const words = s.listen.lines.reduce((a, l) => a + l.text.split(/\s+/).length, 0);
      const guard = setTimeout(go, words * 520 + 8000);
      speakSequence(toSequence(s.listen.lines), { gapMs: 380, onEnd: go });
    } else say();
  }

  const begin = async () => {
    ended.current = false;
    forceEnd.current = false;
    takesRef.current = [];
    setTakes([]);
    setMark(null);
    if (canRecord && !stream.current) {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
        setMicOk(true);
      } catch {
        setMicOk(false);
      }
    }
    runStep(0);
  };

  // Section time is over in the full test: hand in what there is.
  useEffect(() => {
    if (!deadline || phase === 'done' || phase === 'intro') return;
    forceEnd.current = true;
    if (phase === 'talk') stopTalk();
    else finishAll(takesRef.current);
  }, [deadline]); // eslint-disable-line react-hooks/exhaustive-deps

  const askAi = async () => {
    setErr(null);
    setBusy(true);
    try {
      const m = await examineTakes(spec, takes);
      setMark(m);
      onMarked?.(m);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora.');
    } finally {
      setBusy(false);
    }
  };

  const total = phase === 'prep' ? (cur?.prep ?? 1) : (cur?.talk ?? 1);
  const ring = phase === 'prep' || phase === 'talk' ? left / total : phase === 'done' ? 0 : 1;
  const R = 54;
  const C = 2 * Math.PI * R;
  const tone = phase === 'talk' ? 'var(--red)' : color;
  const anyText = takes.some((t) => t?.text?.trim() || t?.blob);

  return (
    <>
      <Card className="relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full opacity-25 blur-3xl" style={{ background: color }} aria-hidden />
        {phase !== 'intro' && phase !== 'done' && (
          <div className="relative mb-4 flex gap-1" aria-hidden>
            {spec.steps.map((s, i) => (
              <span key={s.id} className="h-1.5 flex-1 rounded-full" style={{ background: i < step ? color : i === step ? tint(color, 55) : 'var(--fill)' }} />
            ))}
          </div>
        )}
        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            {phase === 'intro' ? (
              <>
                <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                  {spec.title} · {spec.stepsLabel ?? `${spec.steps.length} ${spec.steps.length === 1 ? 'parte' : 'partes'}`}
                </p>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Como en el examen en computador: el examinador lee cada pregunta, tienes un tiempo para preparar y luego hablas mientras se graba. Usa audífonos y un lugar silencioso.
                </p>
                {!canRecord && <p className="text-ink-orange mt-2 text-[14px]">Este navegador no graba audio: se usará solo la transcripción en vivo.</p>}
                {!Recognition && <p className="text-ink-orange mt-2 text-[14px]">Este navegador no transcribe la voz en vivo; la grabación sí se guarda para la corrección.</p>}
                <Button className="mt-5 text-white" style={{ background: deep(color, 70) }} onClick={begin}>
                  <Mic size={17} /> Empezar
                </Button>
              </>
            ) : phase === 'done' ? (
              <>
                <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                  {spec.title}
                </p>
                <p className="mt-2 text-[18px] font-semibold">{test ? 'Respuestas guardadas.' : 'Terminaste. Escucha tus respuestas y pide la corrección.'}</p>
              </>
            ) : (
              <>
                <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                  {cur?.label}
                </p>
                {phase === 'listen' && cur?.listen?.context && <p className="text-label-2 mt-2 text-[15px] italic">{cur.listen.context}</p>}
                <div className="mt-2 text-[17px] leading-relaxed">{phase === 'listen' ? <p className="text-label-2">Escucha con atención. Se reproduce una sola vez.</p> : (cur?.show ?? <p className="font-semibold">{cur?.say}</p>)}</div>
                {micOk === false && <p className="text-ink-orange mt-2 text-[13.5px]">Sin permiso de micrófono: solo se usará la transcripción.</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {phase === 'prep' && (
                    <Button variant="gray" onClick={beginTalk}>
                      <Mic size={15} /> Hablar ya
                    </Button>
                  )}
                  {phase === 'talk' && (
                    <Button variant="gray" onClick={stopTalk}>
                      <Square size={14} /> Terminé
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
          {phase !== 'intro' && phase !== 'done' && (
            <div className="relative mx-auto flex h-[136px] w-[136px] items-center justify-center" aria-live="polite">
              <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="64" cy="64" r={R} fill="none" stroke="var(--fill)" strokeWidth="8" />
                <motion.circle cx="64" cy="64" r={R} fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - ring) }} transition={{ duration: reduce ? 0 : 0.9, ease: 'linear' }} />
              </svg>
              <div className="text-center">
                {phase === 'talk' && !reduce && <span className="absolute inset-6 animate-ping rounded-full opacity-15" style={{ background: 'var(--red)' }} aria-hidden />}
                <p className="text-[30px] leading-none font-bold tabular-nums">{phase === 'prep' || phase === 'talk' ? left : '…'}</p>
                <p className="text-label-2 mt-1 text-[12px] font-semibold">{phase === 'prep' ? 'Prepara' : phase === 'talk' ? 'Graba · habla' : phase === 'listen' ? 'Escucha' : 'Pregunta'}</p>
              </div>
            </div>
          )}
        </div>
        {phase === 'talk' && Recognition && (
          <div className="bg-fill/70 relative mt-5 rounded-[14px] p-4">
            <p className="text-label-3 mb-1 text-[12px] font-bold tracking-wide uppercase">Transcripción en vivo</p>
            <p className="min-h-[44px] text-[15.5px] leading-relaxed italic">{live || <span className="text-label-3">Habla ahora…</span>}</p>
          </div>
        )}
      </Card>

      {phase === 'done' && !test && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-5">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[17px] font-bold">Tus respuestas</h3>
            <ol className="mt-3 space-y-3">
              {spec.steps.map((s, i) => (
                <li key={s.id} className="bg-fill/60 rounded-[14px] p-3.5">
                  <p className="text-[13px] font-bold" style={{ color: ink(color) }}>
                    {s.label}
                    {s.unmarked ? ' · sin nota' : ''}
                  </p>
                  {takes[i]?.url && <audio controls src={takes[i]!.url} className="mt-2 h-10 w-full" />}
                  <p className="text-label-2 mt-1.5 text-[14.5px] leading-relaxed italic">{takes[i]?.text || 'Sin transcripción.'}</p>
                </li>
              ))}
            </ol>
            <ul className="text-label-2 mt-4 list-disc space-y-1 pl-5 text-[14.5px] leading-relaxed">
              {spec.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            {spec.useful.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {spec.useful.map((u) => (
                  <span key={u} className="rounded-full px-2.5 py-1 text-[13px] font-medium" style={{ background: tint(color, 12), color: ink(color) }}>
                    {u}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!mark && anyText && (
                <Button onClick={askAi} disabled={busy} className="text-white" style={{ background: deep(color, 70) }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {busy ? 'El examinador está escuchando…' : 'Corregir con el examinador IA'}
                </Button>
              )}
              <Button variant="gray" onClick={() => setModel((m) => !m)}>
                <Eye size={16} /> {model ? 'Ocultar el modelo' : 'Ver respuesta modelo'}
              </Button>
              <Button variant="plain" onClick={() => (setPhase('intro'), setTakes([]), setMark(null))}>
                Intentar de nuevo
              </Button>
            </div>
            {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
            <AnimatePresence>
              {model && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-4 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(color, 8) }}>
                    <button type="button" className="text-ink-blue mb-2 inline-flex items-center gap-1.5 text-[14px] font-semibold" onClick={() => speakAs(spec.model, { voice: 'male', accent: 'us', name: 'Model' })}>
                      <Volume2 size={15} /> Escuchar el modelo
                    </button>
                    <p>{spec.model}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
          {mark && <CriteriaReport mark={mark} answer={takes.map((t) => t?.text ?? '').join('\n')} color={color} headline={headline(mark)} scaleNote={scaleNote} />}
        </motion.div>
      )}
    </>
  );
}

/** Sends the marked takes of a speaking task to the examiner (audio when it fits, else the transcripts). */
export function examineTakes(spec: SpeakingSpec, takes: Take[]) {
  const marked = spec.steps.map((s, i) => ({ s, t: takes[i] })).filter((x) => !x.s.unmarked && x.t);
  const size = marked.reduce((a, x) => a + (x.t!.blob?.size ?? 0), 0);
  const withAudio = marked.every((x) => x.t!.blob) && size > 0 && size < MAX_ANSWER_AUDIO;
  const task = marked.map(({ s }) => `${s.label}: ${s.showText ?? s.say ?? ''}${s.listen ? ` [after listening to: ${s.listen.lines.map((l) => l.text).join(' ')}]` : ''} (${s.talk} s to answer)`).join('\n');
  return examine({
    exam: spec.exam,
    skill: 'speaking',
    task,
    criteria: spec.criteria,
    scale: spec.scale,
    audio: withAudio ? marked.map(({ s, t }) => ({ label: s.label, blob: t!.blob! })) : undefined,
    text: withAudio ? undefined : marked.map(({ s, t }) => `${s.label}: ${t!.text}`).join('\n'),
  });
}
