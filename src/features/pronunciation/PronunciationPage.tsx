import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Check, ChevronRight, Mic, MicOff, RotateCcw, Snail, Square, Trophy, Volume2 } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { PageLoader } from '@/components/ui/Misc';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { SaveWordButton } from '@/components/learning/SaveWordButton';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { levelStudyContent, shuffled } from '@/lib/studyContent';
import { scoreAttempt, scoreLabel, type Attempt, type WordMark } from '@/lib/pronunciation';
import { speak, stopSpeaking } from '@/lib/speech';
import { useRecognizer, MIC_HELP } from '@/hooks/useRecognizer';
import { useSettings } from '@/store/settings';
import { useStudy } from '@/store/study';
import { useWords } from '@/store/words';
import { useProgress } from '@/store/progress';
import { useAsync } from '@/hooks/useAsync';
import { useStudyLevel } from '@/hooks/useStudyLevel';
import { scoreColor, scoreHue } from '@/lib/pronunciation';
import { cn } from '@/lib/cn';

type Mode = 'words' | 'sentences';
interface Item {
  text: string;
  /** Word saved to My words when it goes badly. */
  term: string;
  def?: string;
  level: CefrLevel;
}

const SESSION = 10;
export default function PronunciationPage() {
  const [level, setLevel] = useStudyLevel();
  const [mode, setMode] = useState<Mode>('words');
  const [round, setRound] = useState(0);
  const content = useAsync(() => levelStudyContent(level), [level]);
  const items = useMemo<Item[]>(() => {
    if (!content.data) return [];
    const pool =
      mode === 'words'
        ? content.data.words.map((w) => ({ text: w.term, term: w.term, def: w.def, level }))
        : content.data.sentences.filter((s) => s.text.split(/\s+/).length <= 12).map((s) => ({ text: s.text, term: s.term, def: s.def, level }));
    return shuffled(pool).slice(0, SESSION);
    // round reshuffles a new session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content.data, mode, level, round]);

  return (
    <Page title="Pronunciation" subtitle="Lee en voz alta y recibe un puntaje palabra por palabra." back={{ to: '/practice', label: 'Practice' }}>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="no-scrollbar max-w-full overflow-x-auto">
          <Segmented<CefrLevel> value={level} onChange={setLevel} options={CEFR_LEVELS.map((l) => ({ value: l, label: l }))} />
        </div>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'words', label: 'Words' },
            { value: 'sentences', label: 'Sentences' },
          ]}
        />
      </div>
      {content.loading || !content.data ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <Card className="p-6 text-center text-subhead text-label-2">No hay material para este nivel todavía.</Card>
      ) : (
        <Session key={`${level}-${mode}-${round}`} items={items} level={level} onAgain={() => setRound((r) => r + 1)} />
      )}
    </Page>
  );
}

function Session({ items, level, onAgain }: { items: Item[]; level: CefrLevel; onAgain: () => void }) {
  const { accent, speechRate } = useSettings();
  const mic = useRecognizer(accent);
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [best, setBest] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  const item = items[i]!;

  useEffect(() => () => stopSpeaking(), []);

  const listen = () =>
    mic.start((alts) => {
      const a = scoreAttempt(item.text, alts);
      setAttempt(a);
      setTries((t) => t + 1);
      useStudy.getState().logPron(a.score);
      setBest((b) => {
        const nb = [...b];
        nb[i] = Math.max(nb[i] ?? 0, a.score);
        return nb;
      });
    });

  const next = () => {
    const score = best[i] ?? 0;
    if (score < 55) useWords.getState().add({ term: item.term, def: item.def, level: item.level, from: 'Pronunciation', source: 'missed' });
    setAttempt(null);
    setTries(0);
    mic.clearError();
    if (i + 1 >= items.length) {
      const scored = [...best];
      scored[i] = score;
      const said = scored.filter((s) => s != null).length;
      const avg = said ? Math.round(scored.reduce((a, b) => a + (b ?? 0), 0) / items.length) : 0;
      if (said > 0)
        useProgress.getState().award({ kind: 'speaking', title: `Pronunciation ${level}`, skill: 'speaking', xp: Math.min(25, 5 + said * 2), score: avg, level, ref: `pron:${level}` });
      setDone(true);
    } else setI(i + 1);
  };

  if (done) {
    const avg = Math.round(best.reduce((a, b) => a + (b ?? 0), 0) / items.length);
    const hard = items.filter((_, k) => (best[k] ?? 0) < 55);
    return (
      <Card className="p-6 text-center">
        <ProgressRing value={avg / 100} size={132} stroke={12} color={scoreColor(avg)} className="mx-auto" label={`Average ${avg} out of 100`}>
          <div>
            <div className="text-[34px] font-bold leading-none tabular-nums">{avg}</div>
            <div className="text-caption text-label-2">average</div>
          </div>
        </ProgressRing>
        <h2 className="text-title-3 mt-4 flex items-center justify-center gap-2">
          <Trophy size={20} className="text-ink-orange" /> {scoreLabel(avg)}
        </h2>
        <p className="text-subhead text-label-2 mx-auto mt-1 max-w-md">
          {hard.length
            ? `${hard.length} ${hard.length === 1 ? 'palabra quedó' : 'palabras quedaron'} en tu repaso para practicarlas otra vez.`
            : 'Todo sonó claro. Prueba un nivel más alto o el modo Sentences.'}
        </p>
        <ul className="mx-auto mt-5 max-w-md divide-y divide-[var(--separator)] text-left">
          {items.map((it, k) => (
            <li key={k} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-subhead truncate">{it.text}</span>
              <ScorePill score={best[k]} />
            </li>
          ))}
        </ul>
        <Button variant="brand" size="lg" className="mt-6" onClick={onAgain}>
          <RotateCcw size={18} /> New round
        </Button>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3">
        <ProgressBar value={(i + (attempt ? 1 : 0)) / items.length} color="var(--brand-from)" className="flex-1" height={8} />
        <span className="text-footnote text-label-2 tabular-nums">
          {i + 1}/{items.length}
        </span>
      </div>

      {!mic.supported && (
        <Card className="mb-4 flex items-start gap-3 p-4">
          <MicOff size={20} className="text-ink-red mt-0.5 shrink-0" />
          <p className="text-subhead">{MIC_HELP.unsupported} Igual puedes escuchar cada palabra y repetirla.</p>
        </Card>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -14 }}
          transition={{ duration: 0.25 }}
        >
          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div className="brand-gradient pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-[0.12] blur-2xl" />
            <div className="flex items-start justify-between gap-3">
              <span className="text-caption text-label-3 font-semibold uppercase tracking-wide">Say it out loud</span>
              <SaveWordButton term={item.term} def={item.def} level={item.level} from="Pronunciation" />
            </div>
            <div className="mt-3 text-center">
              {attempt ? (
                <Marked words={attempt.words} big={item.text.split(/\s+/).length <= 3} />
              ) : (
                <p className={cn('font-bold tracking-tight', item.text.split(/\s+/).length <= 3 ? 'text-[40px] leading-tight' : 'text-[26px] leading-snug')}>{item.text}</p>
              )}
              {item.def && item.text === item.term && <p className="text-subhead text-label-2 mx-auto mt-2 max-w-md">{item.def}</p>}
            </div>
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="tinted" size="sm" onClick={() => speak(item.text, { accent, rate: speechRate })}>
                <Volume2 size={16} /> Listen
              </Button>
              <Button variant="gray" size="sm" onClick={() => speak(item.text, { accent, rate: Math.max(0.55, speechRate - 0.3) })}>
                <Snail size={16} /> Slow
              </Button>
            </div>

            <div className="mt-7 flex flex-col items-center">
              <MicButton listening={mic.listening} disabled={!mic.supported} onStart={() => { stopSpeaking(); listen(); }} onStop={mic.stop} />
              <p className="text-footnote text-label-2 mt-3 min-h-[1.25rem] text-center" aria-live="polite">
                {mic.listening ? 'Listening… habla ahora' : mic.error ? MIC_HELP[mic.error] : attempt ? '' : 'Toca el micrófono y lee en voz alta'}
              </p>
            </div>

            {attempt && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-6">
                <ProgressRing value={attempt.score / 100} size={92} stroke={9} color={scoreColor(attempt.score)} label={`Score ${attempt.score} out of 100`}>
                  <span className="text-[26px] font-bold tabular-nums">{attempt.score}</span>
                </ProgressRing>
                <div className="text-center sm:text-left">
                  <div className="text-headline font-semibold">{scoreLabel(attempt.score)}</div>
                  <div className="text-footnote text-label-2 max-w-xs">
                    Heard: <span className="text-label italic">{attempt.heard || '—'}</span>
                  </div>
                  <Legend />
                </div>
              </motion.div>
            )}
          </Card>
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 flex justify-center gap-3">
        {attempt && attempt.score < 90 && tries < 5 && (
          <Button variant="gray" onClick={() => { setAttempt(null); stopSpeaking(); listen(); }} disabled={mic.listening}>
            <RotateCcw size={16} /> Try again
          </Button>
        )}
        <Button variant={attempt ? 'brand' : 'plain'} onClick={next} disabled={mic.listening}>
          {attempt ? 'Next' : 'Skip'} <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}

function MicButton({ listening, disabled, onStart, onStop }: { listening: boolean; disabled: boolean; onStart: () => void; onStop: () => void }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative">
      {listening && !reduce && (
        <>
          <motion.span className="absolute inset-0 rounded-full bg-[var(--red)]" initial={{ opacity: 0.35, scale: 1 }} animate={{ opacity: 0, scale: 1.7 }} transition={{ duration: 1.4, repeat: Infinity }} />
          <motion.span className="absolute inset-0 rounded-full bg-[var(--red)]" initial={{ opacity: 0.25, scale: 1 }} animate={{ opacity: 0, scale: 1.7 }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.7 }} />
        </>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={listening ? onStop : onStart}
        aria-label={listening ? 'Stop listening' : 'Start speaking'}
        aria-pressed={listening}
        className={cn(
          'relative flex h-[76px] w-[76px] items-center justify-center rounded-full text-white transition-transform duration-200 active:scale-95 disabled:opacity-40',
          listening ? 'bg-[var(--red)] shadow-[0_10px_30px_-8px_rgb(255_59_48/0.6)]' : 'brand-gradient shadow-[0_10px_30px_-8px_rgb(47_107_255/0.6)]',
        )}
      >
        {listening ? <Square size={26} fill="currentColor" /> : <Mic size={32} />}
      </button>
    </div>
  );
}

/** Each word coloured AND styled: solid = clear, dotted underline = close, wavy + strike = missed. */
export function Marked({ words, big }: { words: WordMark[]; big?: boolean }) {
  return (
    <p className={cn('font-bold tracking-tight', big ? 'text-[40px] leading-tight' : 'text-[26px] leading-snug')}>
      {words.map((w, k) => (
        <span key={k}>
          <span
            title={w.status === 'ok' ? 'Clear' : w.heard ? `Heard “${w.heard}”` : 'Not heard'}
            className={cn(
              'decoration-[3px] underline-offset-[6px]',
              w.status === 'ok' && 'text-ink-green',
              w.status === 'close' && 'text-ink-orange underline decoration-dotted',
              w.status === 'miss' && 'text-ink-red underline decoration-wavy',
            )}
          >
            {w.text}
          </span>
          <span className="sr-only">{w.status === 'ok' ? ' (clear)' : w.status === 'close' ? ' (almost)' : ' (missed)'}</span>
          {k < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

function Legend() {
  return (
    <div className="text-caption text-label-2 mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-1 sm:justify-start" aria-hidden>
      <span className="text-ink-green inline-flex items-center gap-1"><Check size={12} /> clear</span>
      <span className="text-ink-orange underline decoration-dotted decoration-2 underline-offset-2">almost</span>
      <span className="text-ink-red underline decoration-wavy decoration-2 underline-offset-2">missed</span>
    </div>
  );
}

function ScorePill({ score }: { score?: number }) {
  if (score == null) return <span className="text-caption text-label-3">skipped</span>;
  return (
    <span
      className="text-footnote inline-flex min-w-[3.25rem] items-center justify-center rounded-full px-2 py-0.5 font-semibold tabular-nums"
      style={{ background: `color-mix(in srgb, var(--${scoreHue(score)}) 16%, transparent)`, color: `var(--${scoreHue(score)}-ink)` }}
    >
      {score}
    </span>
  );
}
