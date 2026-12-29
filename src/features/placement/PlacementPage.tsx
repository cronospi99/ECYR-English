import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, Check, Clock, Compass, GraduationCap, RotateCcw, Sparkles } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Misc';
import { ProgressBar } from '@/components/ui/Progress';
import { LEVELS } from '@/content/levels';
import type { CefrLevel } from '@/content/types';
import { BLOCK, START, placementBlock, placementNext, type PlacementQuestion } from '@/lib/placement';
import { useStudy } from '@/store/study';
import { useProgress } from '@/store/progress';
import { cn } from '@/lib/cn';

type Phase = 'intro' | 'test' | 'result';
interface Block {
  level: CefrLevel;
  questions: PlacementQuestion[];
  answers: (number | null)[];
}

const meta = (l: CefrLevel) => LEVELS.find((x) => x.id === l)!;

export default function PlacementPage() {
  const saved = useStudy((s) => s.placement);
  const [phase, setPhase] = useState<Phase>(saved ? 'result' : 'intro');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const loadBlock = async (level: CefrLevel) => {
    setLoading(true);
    setError(false);
    try {
      const questions = await placementBlock(level);
      setBlocks((b) => [...b, { level, questions, answers: questions.map(() => null) }]);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const start = () => {
    setBlocks([]);
    setPhase('test');
    void loadBlock(START);
  };

  const finish = (level: CefrLevel, all: Block[]) => {
    const total = all.reduce((n, b) => n + b.questions.length, 0);
    const correct = all.reduce((n, b) => n + b.questions.filter((q, k) => b.answers[k] === q.answer).length, 0);
    const first = !useStudy.getState().placement;
    useStudy.getState().setPlacement({ level, correct, total, at: new Date().toISOString() });
    try {
      localStorage.setItem('ecyr:study-level', level);
    } catch {
      /* private mode */
    }
    if (first) useProgress.getState().award({ kind: 'exam', title: 'Placement test', skill: 'grammar', xp: 15, score: total ? Math.round((correct / total) * 100) : 0, level, ref: 'placement' });
    setPhase('result');
  };

  const onBlockDone = (b: Block) => {
    const correct = b.questions.filter((q, k) => b.answers[k] === q.answer).length;
    const step = placementNext(b.level, correct, b.questions.length);
    if (step.move === 'up') void loadBlock(step.level);
    else finish(step.level, [...blocks.slice(0, -1), b]);
  };

  return (
    <Page title="Placement test" subtitle="Unas preguntas para saber por qué nivel empezar." back={{ to: '/', label: 'Home' }}>
      {phase === 'intro' && <Intro onStart={start} onBeginner={() => finish('A1', [])} />}
      {phase === 'test' &&
        (error ? (
          <Card className="mx-auto max-w-xl p-6 text-center">
            <p className="text-subhead">No se pudieron cargar las preguntas. Revisa tu conexión.</p>
            <Button className="mt-4" onClick={() => void loadBlock(blocks.at(-1)?.level ?? START)}>
              Try again
            </Button>
          </Card>
        ) : loading || !blocks.length ? (
          <PageLoader />
        ) : (
          <Test
            key={blocks.length}
            block={blocks.at(-1)!}
            index={blocks.length}
            asked={blocks.slice(0, -1).reduce((n, b) => n + b.questions.length, 0)}
            onAnswer={(k, a) =>
              setBlocks((all) => all.map((b, bi) => (bi === all.length - 1 ? { ...b, answers: b.answers.map((x, xi) => (xi === k ? a : x)) } : b)))
            }
            onDone={onBlockDone}
          />
        ))}
      {phase === 'result' && saved && <Result onRetake={start} />}
    </Page>
  );
}

function Intro({ onStart, onBeginner }: { onStart: () => void; onBeginner: () => void }) {
  return (
    <Card className="relative mx-auto max-w-2xl overflow-hidden p-6 sm:p-8">
      <div className="brand-gradient pointer-events-none absolute -top-28 -right-28 h-72 w-72 rounded-full opacity-[0.14] blur-3xl" />
      <div className="brand-gradient flex h-14 w-14 items-center justify-center rounded-[18px] text-white shadow-[0_10px_28px_-10px_rgb(47_107_255/0.7)]">
        <Compass size={28} />
      </div>
      <h2 className="text-title-2 mt-4 font-bold">Find your level</h2>
      <p className="text-body text-label-2 mt-2 max-w-lg">
        Empiezas con preguntas de nivel A2. Si te va bien, subes al siguiente nivel; cuando las preguntas se vuelvan difíciles, la prueba termina y te sugiere un nivel del marco CEFR.
      </p>
      <ul className="text-subhead mt-5 space-y-2.5">
        <li className="flex items-center gap-2.5">
          <Clock size={18} className="text-ink-blue shrink-0" /> 5 a 10 minutos, de {BLOCK} a {BLOCK * 5} preguntas
        </li>
        <li className="flex items-center gap-2.5">
          <Sparkles size={18} className="text-ink-purple shrink-0" /> Sin presión: no hay nota, solo una sugerencia
        </li>
        <li className="flex items-center gap-2.5">
          <GraduationCap size={18} className="text-ink-green shrink-0" /> Puedes repetirla cuando quieras
        </li>
      </ul>
      <div className="mt-7 flex flex-wrap gap-3">
        <Button variant="brand" size="lg" onClick={onStart}>
          Start test <ArrowRight size={18} />
        </Button>
        <Button variant="plain" size="lg" onClick={onBeginner}>
          Soy principiante total
        </Button>
      </div>
    </Card>
  );
}

function Test({
  block,
  index,
  asked,
  onAnswer,
  onDone,
}: {
  block: Block;
  index: number;
  asked: number;
  onAnswer: (k: number, a: number) => void;
  onDone: (b: Block) => void;
}) {
  const reduce = useReducedMotion();
  const [k, setK] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const q = block.questions[k]!;

  const choose = (a: number) => {
    if (picked != null) return;
    setPicked(a);
    onAnswer(k, a);
    timer.current = setTimeout(() => {
      setPicked(null);
      if (k + 1 >= block.questions.length) onDone({ ...block, answers: block.answers.map((x, xi) => (xi === k ? a : x)) });
      else setK(k + 1);
    }, reduce ? 150 : 420);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3">
        <span className="text-footnote font-semibold" style={{ color: meta(block.level).color }}>
          Stage {index}
        </span>
        <ProgressBar value={(k + (picked != null ? 1 : 0)) / block.questions.length} color={meta(block.level).color} className="flex-1" height={8} />
        <span className="text-footnote text-label-2 tabular-nums">Q{asked + k + 1}</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={k} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -12 }} transition={{ duration: 0.22 }}>
          <Card className="p-6 sm:p-8">
            <p className="text-[21px] font-semibold leading-snug tracking-tight">{q.q}</p>
            <div className="mt-6 grid gap-2.5" role="group" aria-label="Answers">
              {q.options.map((o, oi) => (
                <button
                  key={oi}
                  type="button"
                  onClick={() => choose(oi)}
                  disabled={picked != null}
                  className={cn(
                    'bg-fill flex min-h-[52px] items-center gap-3 rounded-[14px] px-4 py-3 text-left text-[16px] font-medium transition-[transform,background-color] active:scale-[0.99]',
                    picked === oi && 'bg-[color-mix(in_srgb,var(--blue)_18%,transparent)] text-ink-blue',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold',
                      picked === oi ? 'border-transparent bg-[var(--blue)] text-white' : 'border-[var(--separator)] text-label-2',
                    )}
                  >
                    {picked === oi ? <Check size={15} /> : String.fromCharCode(65 + oi)}
                  </span>
                  {o}
                </button>
              ))}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
      <p className="text-footnote text-label-3 mt-3 text-center">Si no sabes, elige la que te parezca mejor: no se resta.</p>
    </div>
  );
}

function Result({ onRetake }: { onRetake: () => void }) {
  const r = useStudy((s) => s.placement)!;
  const m = meta(r.level);
  const reduce = useReducedMotion();
  return (
    <Card className="relative mx-auto max-w-2xl overflow-hidden p-6 text-center sm:p-10">
      <div className="pointer-events-none absolute inset-x-0 -top-32 mx-auto h-72 w-72 rounded-full opacity-25 blur-3xl" style={{ background: m.color }} />
      <div className="text-subhead text-label-2 relative">Your suggested level</div>
      <motion.div
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="relative mx-auto mt-4 flex h-36 w-36 items-center justify-center rounded-[40px] text-white shadow-[0_18px_40px_-14px_rgb(0_0_0/0.35)]"
        style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${m.color} 80%, white), ${m.color})` }}
      >
        <span className="text-[64px] font-extrabold tracking-[-0.05em]">{r.level}</span>
      </motion.div>
      <h2 className="text-title-2 relative mt-5 font-bold">{m.name}</h2>
      <p className="text-subhead text-label-2 relative mx-auto mt-1 max-w-md">{m.description}</p>
      {r.total > 0 && (
        <p className="text-footnote text-label-3 relative mt-2 tabular-nums">
          {r.correct} de {r.total} respuestas correctas
        </p>
      )}
      <ul className="relative mx-auto mt-6 max-w-sm space-y-2 text-left">
        {m.canDo.map((c) => (
          <li key={c} className="text-subhead flex items-start gap-2">
            <Check size={17} className="text-ink-green mt-0.5 shrink-0" /> {c}
          </li>
        ))}
      </ul>
      <div className="relative mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to={`/learn/${r.level.toLowerCase()}`} variant="brand" size="lg">
          Start at {r.level} <ArrowRight size={18} />
        </ButtonLink>
        <Button variant="gray" size="lg" onClick={onRetake}>
          <RotateCcw size={17} /> Retake
        </Button>
      </div>
      <p className="text-caption text-label-3 relative mx-auto mt-6 max-w-md">Es una sugerencia orientativa basada en las unidades de ECYR English, no un examen oficial CEFR.</p>
    </Card>
  );
}
