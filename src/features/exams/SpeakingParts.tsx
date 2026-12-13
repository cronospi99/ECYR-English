/**
 * The speaking section of a checkpoint / final: one guided part at a time.
 * Each part has a silent preparation countdown, then ONE recording for the whole
 * part. The examiner is the app's voice (interview questions, role-play lines and
 * replies are read with TTS); the student answers inside a time bar.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, RotateCcw, SkipForward, Square } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';
import { KeyPic } from '@/components/learning/QuestionSet';
import type { SpeakingPart } from '@/content/exams';
import { getRecognition, speak, stopSpeaking } from '@/lib/speech';
import { cn } from '@/lib/cn';
import { AppIcon } from '@/components/icons';

export interface Take {
  blob?: Blob;
  url?: string;
}

type Step = { kind: 'say'; text: string } | { kind: 'listen'; seconds: number; label?: string; cue?: string };

export function stepsOf(p: SpeakingPart): Step[] {
  if (p.type === 'interview') return (p.questions ?? []).flatMap((q): Step[] => [{ kind: 'say', text: q.text }, { kind: 'listen', seconds: q.seconds, label: q.text }]);
  if (p.type === 'roleplay')
    return (p.turns ?? []).flatMap((t): Step[] =>
      t.kind === 'ask'
        ? [{ kind: 'listen', seconds: t.seconds, cue: t.cue, label: 'Ask a question' }, ...(t.reply ? [{ kind: 'say', text: t.reply } as Step] : [])]
        : [...(t.say ? [{ kind: 'say', text: t.say } as Step] : []), { kind: 'listen', seconds: t.seconds, label: t.say }],
    );
  return [{ kind: 'listen', seconds: p.seconds }];
}

const TYPE_LABEL: Record<SpeakingPart['type'], string> = { interview: 'Interview', readAloud: 'Read aloud', picture: 'Pictures', longTurn: 'Long turn', roleplay: 'Role play' };

export function SpeakingSection({
  parts,
  takes,
  spoken,
  onTake,
  onTranscript,
}: {
  parts: SpeakingPart[];
  takes: Take[];
  spoken: string[];
  onTake: (i: number, t: Take) => void;
  onTranscript: (i: number, text: string) => void;
}) {
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const part = parts[active];
  if (!part) return <Card className="p-5 text-[15px]">There are no speaking parts in this exam.</Card>;
  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {parts.map((p, i) => {
          const done = !!(takes[i]?.blob || spoken[i]?.trim());
          return (
            <button
              key={p.id}
              type="button"
              disabled={busy}
              onClick={() => setActive(i)}
              className={cn('shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-50', i === active ? 'text-white' : 'bg-fill-2')}
              style={i === active ? { background: 'var(--pink)' } : undefined}
            >
              {done ? '✓ ' : ''}Part {i + 1} <span className="opacity-80">· {TYPE_LABEL[p.type]}</span>
            </button>
          );
        })}
      </div>
      <PartRunner key={part.id} part={part} take={takes[active] ?? {}} transcript={spoken[active] ?? ''} onBusy={setBusy} onTake={(t) => onTake(active, t)} onTranscript={(t) => onTranscript(active, t)} />
    </div>
  );
}

function PartRunner({ part, take, transcript, onTake, onTranscript, onBusy }: { part: SpeakingPart; take: Take; transcript: string; onTake: (t: Take) => void; onTranscript: (t: string) => void; onBusy: (b: boolean) => void }) {
  const steps = useMemo(() => stepsOf(part), [part]);
  const [phase, setPhase] = useState<'idle' | 'prep' | 'run'>('idle');
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState(-1);
  const stream = useRef<MediaStream | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const recog = useRef<{ stop(): void } | null>(null);
  const Recognition = getRecognition();
  const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  const has = !!(take.blob || transcript);

  const release = () => {
    recog.current?.stop();
    recog.current = null;
    if (media.current?.state === 'recording') media.current.stop();
    else stream.current?.getTracks().forEach((t) => t.stop());
    media.current = null;
    stream.current = null;
  };
  useEffect(() => () => (stopSpeaking(), release()), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onBusy(phase !== 'idle'), [phase, onBusy]);
  useEffect(() => () => onBusy(false), [onBusy]);

  const finish = () => {
    stopSpeaking();
    release();
    setPhase('idle');
  };

  const beginRun = () => {
    onTranscript('');
    if (stream.current && canRecord) {
      const mr = new MediaRecorder(stream.current);
      const chunks: Blob[] = [];
      const s = stream.current;
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        if (!chunks.length) return;
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        onTake({ blob, url: URL.createObjectURL(blob) });
      };
      media.current = mr;
      mr.start();
    }
    if (Recognition) {
      const r = new Recognition();
      r.lang = 'en-US';
      r.interimResults = true;
      r.continuous = true;
      r.onresult = (e) => {
        let text = '';
        for (let k = 0; k < e.results.length; k++) text += e.results[k]![0]!.transcript;
        onTranscript(text);
      };
      recog.current = r;
      try {
        r.start();
      } catch {
        /* already started */
      }
    }
    setI(0);
    setPhase('run');
  };
  const beginRef = useRef(beginRun);
  beginRef.current = beginRun;

  const start = async () => {
    setError(null);
    if (!canRecord && !Recognition) return setError('This browser can’t record audio. Try an up-to-date Chrome or Safari.');
    if (canRecord) {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        return setError('Allow microphone access to answer.');
      }
    }
    onTake({});
    if (part.prepSeconds > 0) {
      setLeft(part.prepSeconds);
      setPhase('prep');
    } else beginRef.current();
  };

  // Silent preparation countdown.
  useEffect(() => {
    if (phase !== 'prep') return;
    let n = part.prepSeconds;
    const t = setInterval(() => {
      n -= 1;
      setLeft(n);
      if (n <= 0) {
        clearInterval(t);
        beginRef.current();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [phase, part.prepSeconds]);

  // The steps: the examiner speaks, then the student's time bar runs.
  useEffect(() => {
    if (phase !== 'run') return;
    const step = steps[i];
    if (!step) return finish();
    if (step.kind === 'say') {
      let done = false;
      const next = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        setI((x) => x + 1);
      };
      // If the voice never reports its end (no TTS available), move on anyway.
      const guard = setTimeout(next, Math.max(4, step.text.split(/\s+/).length * 0.6) * 1000 + 5000);
      speak(step.text, { onEnd: next });
      return () => {
        done = true;
        clearTimeout(guard);
      };
    }
    let n = step.seconds;
    setLeft(n);
    const t = setInterval(() => {
      n -= 1;
      setLeft(n);
      if (n <= 0) {
        clearInterval(t);
        setI((x) => x + 1);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [phase, i, steps]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = steps[i];
  const listenSteps = steps.filter((s) => s.kind === 'listen');
  const nListen = listenSteps.length;
  const idxListen = steps.slice(0, i + 1).filter((s) => s.kind === 'listen').length;
  const total = step?.kind === 'listen' ? step.seconds : 1;

  return (
    <Card className="p-5" >
      <div data-testid="speaking-part" className="space-y-3">
        <div>
          <div className="text-headline">{part.title}</div>
          <p className="mt-1 text-[15px] leading-snug">{part.instructions}</p>
          {part.instructions_es && <p className="text-label-2 mt-0.5 text-[13.5px]">{part.instructions_es}</p>}
          <p className="text-label-2 mt-1 text-[12.5px]">
            {part.prepSeconds > 0 ? `Preparation ${part.prepSeconds}s · ` : ''}
            {part.type === 'interview' || part.type === 'roleplay' ? `${nListen} answers` : `Speak for up to ${part.seconds}s`}
          </p>
        </div>

        <PartContent part={part} choice={choice} onChoice={phase === 'idle' ? setChoice : undefined} />
        {part.tips && part.tips.length > 0 && <p className="text-label-2 text-[13px]"><AppIcon name="bulb" className="text-ink-yellow" /> {part.tips.join(' · ')}</p>}

        {phase === 'prep' && (
          <div className="bg-fill-2 rounded-[14px] p-3">
            <div className="flex items-center justify-between text-[14px] font-semibold">
              <span>Get ready… recording starts in</span>
              <span className="tabular-nums">{left}s</span>
            </div>
            <ProgressBar value={left / Math.max(1, part.prepSeconds)} color="var(--orange)" className="mt-2" height={7} />
            <Button className="mt-2" variant="gray" onClick={() => beginRun()}>
              <SkipForward size={15} /> Start now
            </Button>
          </div>
        )}

        {phase === 'run' && (
          <div className="rounded-[14px] p-3" style={{ background: 'color-mix(in srgb, var(--pink) 10%, transparent)' }}>
            {step?.kind === 'say' ? (
              <p className="text-[15px] font-semibold"><AppIcon name="mic" className="text-ink-pink" /> The examiner is speaking… “{step.text}”</p>
            ) : step ? (
              <>
                {step.label && part.type !== 'longTurn' && part.type !== 'readAloud' && part.type !== 'picture' && (
                  <p className="text-[16px] font-bold">
                    {part.type === 'interview' ? `Question ${idxListen}/${nListen}: ` : ''}
                    {step.label}
                    {step.cue ? ` — ${step.cue}` : ''}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between text-[14px] font-semibold">
                  <span className="text-ink-red">● Recording</span>
                  <span className="tabular-nums">{left}s</span>
                </div>
                <ProgressBar value={left / Math.max(1, total)} color="var(--pink)" className="mt-1.5" height={7} />
              </>
            ) : null}
            <div className="mt-3 flex gap-2">
              {nListen > 1 && step?.kind === 'listen' && (
                <Button variant="gray" onClick={() => setI((x) => x + 1)}>
                  <SkipForward size={15} /> Next
                </Button>
              )}
              <Button variant="destructive" onClick={finish}>
                <Square size={14} fill="currentColor" /> Finish part
              </Button>
            </div>
          </div>
        )}

        {phase === 'idle' && (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={start} variant={has ? 'gray' : 'filled'}>
              {has ? <RotateCcw size={15} /> : <Mic size={16} />} {has ? 'Record this part again' : 'Start this part'}
            </Button>
            {take.url && <audio src={take.url} controls className="h-9 max-w-full" />}
          </div>
        )}
        {phase === 'idle' && transcript && <p className="bg-fill-2 rounded-[12px] px-3 py-2 text-[14px] italic">“{transcript}”</p>}
        {error && <p className="text-ink-red text-[13px]">{error}</p>}
      </div>
    </Card>
  );
}

function PartContent({ part, choice, onChoice }: { part: SpeakingPart; choice: number; onChoice?: (i: number) => void }) {
  const pics = part.images?.length ? (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {part.images.map((k) => (
        <KeyPic key={k} k={part.scope && !k.includes(':') ? `${part.scope}:${k}` : k} className="aspect-square w-full" />
      ))}
    </div>
  ) : null;
  switch (part.type) {
    case 'readAloud':
      return <p className="bg-fill-2 rounded-[14px] p-4 text-[18px] leading-[1.7]">{part.text}</p>;
    case 'picture':
      return (
        <>
          {pics}
          {part.prompts && (
            <ul className="list-disc space-y-1 pl-5 text-[15px]">
              {part.prompts.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </>
      );
    case 'longTurn': {
      if (part.choices?.length) {
        const c = part.choices[choice];
        return (
          <>
            <div className="flex flex-wrap gap-2">
              {part.choices.map((o, k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!onChoice}
                  onClick={() => onChoice?.(k)}
                  className={cn('rounded-[12px] px-3 py-2 text-left text-[14.5px] font-semibold', k === choice ? 'text-white' : 'bg-fill-2')}
                  style={k === choice ? { background: 'var(--pink)' } : undefined}
                >
                  {'AB'[k] ?? k + 1}) {o.topic}
                </button>
              ))}
            </div>
            {!c && <p className="text-label-2 text-[13px]">Choose one topic.</p>}
            {c && (
              <ul className="list-disc space-y-1 pl-5 text-[15px]">
                {c.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </>
        );
      }
      return (
        <>
          {part.topic && <p className="text-[17px] font-bold">{part.topic}</p>}
          {pics}
          {part.bullets && (
            <ul className="list-disc space-y-1 pl-5 text-[15px]">
              {part.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
        </>
      );
    }
    case 'roleplay':
      return (
        <div className="border-separator rounded-[14px] border-2 border-dashed p-3 text-[14.5px]">
          <div className="text-label-2 text-[12px] font-bold tracking-wide uppercase">Role card</div>
          {part.situation && <p className="mt-1 font-semibold">{part.situation}</p>}
          {(part.turns ?? []).some((t) => t.kind === 'ask') && (
            <ul className="mt-1.5 space-y-0.5">
              {(part.turns ?? []).filter((t) => t.kind === 'ask').map((t, k) => (
                <li key={k}>
                  <AppIcon name="question" className="text-ink-orange" /> <b>You ask:</b> {t.cue}
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    default:
      return null;
  }
}
