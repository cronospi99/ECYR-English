import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Check, ChevronRight, Ear, Headphones, Keyboard, RotateCcw, Snail, Trophy, X } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { PageLoader } from '@/components/ui/Misc';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { levelStudyContent } from '@/lib/studyContent';
import { canSpeak, speak, stopSpeaking } from '@/lib/speech';
import { useSettings } from '@/store/settings';
import { useStudy } from '@/store/study';
import { useWords } from '@/store/words';
import { useProgress } from '@/store/progress';
import { useAsync } from '@/hooks/useAsync';
import { useStudyLevel } from '@/hooks/useStudyLevel';
import { scoreColor } from '@/lib/pronunciation';
import { buildListeningSprint, dictationMatches, type ListenQuestion } from '@/lib/listening';
import { cn } from '@/lib/cn';

export default function QuickListeningPage() {
  const [level, setLevel] = useStudyLevel();
  const [round, setRound] = useState(0);
  const content = useAsync(() => levelStudyContent(level), [level]);
  const questions = useMemo(
    () => (content.data ? buildListeningSprint(content.data.words, content.data.sentences, level) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content.data, level, round],
  );
  return (
    <Page title="Quick listening" subtitle="Audios cortos con preguntas: escucha, elige o escribe lo que oíste." back={{ to: '/practice', label: 'Practice' }}>
      <div className="no-scrollbar mb-5 max-w-full overflow-x-auto">
        <Segmented<CefrLevel> value={level} onChange={setLevel} options={CEFR_LEVELS.map((l) => ({ value: l, label: l }))} />
      </div>
      {!canSpeak() ? (
        <Card className="p-6 text-center text-subhead text-label-2">Este navegador no puede reproducir voz. Prueba con Chrome, Edge o Safari.</Card>
      ) : content.loading || !content.data ? (
        <PageLoader />
      ) : questions.length < 3 ? (
        <Card className="p-6 text-center text-subhead text-label-2">No hay suficiente material para este nivel todavía.</Card>
      ) : (
        <Sprint key={`${level}-${round}`} questions={questions} level={level} onAgain={() => setRound((r) => r + 1)} />
      )}
    </Page>
  );
}

function Sprint({ questions, level, onAgain }: { questions: ListenQuestion[]; level: CefrLevel; onAgain: () => void }) {
  const { accent, speechRate } = useSettings();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);
  const [plays, setPlays] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const q = questions[i]!;
  const correct = answer != null && (q.type === 'choice' ? answer === q.answer : dictationMatches(answer, q.answer));

  const play = (slow = false) => {
    stopSpeaking();
    setPlays((p) => p + 1);
    speak(q.audio, { accent, rate: slow ? Math.max(0.55, speechRate - 0.3) : speechRate });
  };

  // Plays each new question once on its own (after the learner's first tap started the sprint).
  useEffect(() => {
    if (i === 0) return;
    const t = setTimeout(() => play(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (q.type === 'dictation' && plays > 0 && answer == null) input.current?.focus({ preventScroll: true });
  }, [q.type, plays, answer]);

  const submit = (value: string) => {
    if (answer != null) return;
    setAnswer(value);
    const ok = q.type === 'choice' ? value === q.answer : dictationMatches(value, q.answer);
    setResults((r) => [...r, ok]);
    if (!ok) useWords.getState().add({ term: q.term, def: q.def, level, from: 'Quick listening', source: 'missed' });
  };

  const next = () => {
    if (i + 1 >= questions.length) {
      const right = results.filter(Boolean).length;
      const score = Math.round((right / questions.length) * 100);
      useStudy.getState().logListen(score);
      useProgress.getState().award({ kind: 'listening', title: `Quick listening ${level}`, skill: 'listening', xp: Math.min(20, 4 + right * 2), score, level, ref: `listen:${level}` });
      setDone(true);
      return;
    }
    setAnswer(null);
    setTyped('');
    setI(i + 1);
  };

  if (done) {
    const right = results.filter(Boolean).length;
    const score = Math.round((right / questions.length) * 100);
    return (
      <Card className="mx-auto max-w-xl p-6 text-center">
        <ProgressRing value={score / 100} size={132} stroke={12} color={scoreColor(score)} className="mx-auto" label={`${right} of ${questions.length} correct`}>
          <div>
            <div className="text-[34px] font-bold leading-none tabular-nums">
              {right}/{questions.length}
            </div>
            <div className="text-caption text-label-2">correct</div>
          </div>
        </ProgressRing>
        <h2 className="text-title-3 mt-4 flex items-center justify-center gap-2">
          <Trophy size={20} className="text-ink-orange" /> {score === 100 ? 'Perfect ears!' : score >= 75 ? 'Great listening' : score >= 50 ? 'Good work' : 'Keep listening'}
        </h2>
        <p className="text-subhead text-label-2 mt-1">
          {right < questions.length ? 'Las palabras que fallaste quedaron en tu repaso.' : 'Sube de nivel para un reto mayor.'}
        </p>
        <Button variant="brand" size="lg" className="mt-6" onClick={onAgain}>
          <RotateCcw size={18} /> New sprint
        </Button>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3">
        <ProgressBar value={(i + (answer != null ? 1 : 0)) / questions.length} color="var(--teal)" className="flex-1" height={8} />
        <span className="text-footnote text-label-2 tabular-nums">
          {i + 1}/{questions.length}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={reduce ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div className="pointer-events-none absolute -top-20 -left-20 h-52 w-52 rounded-full bg-[var(--teal)] opacity-[0.12] blur-2xl" />
            <div className="text-caption text-label-3 flex items-center gap-1.5 font-semibold uppercase tracking-wide">
              {q.type === 'choice' ? <Ear size={14} /> : <Keyboard size={14} />}
              {q.type === 'choice' ? 'Which word did you hear?' : 'Type what you hear'}
            </div>

            <div className="mt-6 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => play()}
                aria-label="Play audio"
                className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-[var(--teal)] text-white shadow-[0_12px_32px_-10px_rgb(48_176_199/0.75)] transition-transform active:scale-95"
              >
                <Headphones size={36} />
              </button>
              <Button variant="gray" size="sm" onClick={() => play(true)} aria-label="Play slowly">
                <Snail size={16} /> Slow
              </Button>
            </div>
            <p className="text-footnote text-label-2 mt-3 text-center">{plays === 0 && i === 0 ? 'Toca para escuchar' : 'Puedes repetirlo las veces que quieras'}</p>

            {q.type === 'choice' ? (
              <div className="mt-6 grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Options">
                {q.options.map((o) => {
                  const picked = answer === o;
                  const isRight = answer != null && o === q.answer;
                  return (
                    <button
                      key={o}
                      type="button"
                      disabled={answer != null || plays === 0}
                      onClick={() => submit(o)}
                      className={cn(
                        'bg-fill flex min-h-[52px] items-center justify-between gap-2 rounded-[14px] px-4 text-left text-[17px] font-semibold transition-[transform,background-color] active:scale-[0.98] disabled:cursor-default',
                        plays === 0 && 'opacity-50',
                        isRight && 'bg-[color-mix(in_srgb,var(--green)_18%,transparent)] text-ink-green',
                        picked && !isRight && 'bg-[color-mix(in_srgb,var(--red)_16%,transparent)] text-ink-red',
                      )}
                    >
                      {o}
                      {isRight && <Check size={18} aria-label="correct" />}
                      {picked && !isRight && <X size={18} aria-label="wrong" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                className="mt-6 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) submit(typed);
                }}
              >
                <input
                  ref={input}
                  value={answer ?? typed}
                  onChange={(e) => setTyped(e.target.value)}
                  readOnly={answer != null}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Your answer"
                  placeholder="Escribe aquí…"
                  className={cn(
                    'bg-fill h-[52px] min-w-0 flex-1 rounded-[14px] px-4 text-[17px] font-semibold outline-none focus:ring-2 focus:ring-[var(--teal)]',
                    answer != null && (correct ? 'text-ink-green' : 'text-ink-red line-through'),
                  )}
                />
                {answer == null && (
                  <Button type="submit" disabled={!typed.trim()} size="lg">
                    Check
                  </Button>
                )}
              </form>
            )}

            {answer != null && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="bg-fill mt-5 rounded-[14px] p-4" aria-live="polite">
                <div className={cn('text-headline flex items-center gap-1.5 font-semibold', correct ? 'text-ink-green' : 'text-ink-red')}>
                  {correct ? <Check size={18} /> : <X size={18} />} {correct ? 'Correct' : `Answer: ${q.answer}`}
                </div>
                <p className="text-subhead mt-1">“{q.audio}”</p>
                {q.def && <p className="text-footnote text-label-2 mt-1">{q.term}: {q.def}</p>}
              </motion.div>
            )}
          </Card>
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex justify-center">
        {answer != null && (
          <Button variant="brand" onClick={next}>
            {i + 1 >= questions.length ? 'See results' : 'Next'} <ChevronRight size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}

