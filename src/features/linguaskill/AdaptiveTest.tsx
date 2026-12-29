/**
 * Adaptive Reading or Listening test, like Linguaskill's: it starts at B1 and
 * after each testlet moves up (≥ 70 %), down (≤ 40 %) or stays. No feedback
 * until the end; then the Cambridge English Scale estimate, the path the test
 * took and a full review with explanations.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, Clock, RotateCcw, TrendingUp } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { LS_LEVELS, LS_SCALE, adaptiveScore, loadLsMany, lsCefr, lsModule, lsPct, lsShow, type LsBank, type LsLevel } from '@/content/linguaskill';
import { BlockList, answeredIn, pointsOf, type Answer, type Block } from '@/features/examkit/blocks';
import { grade } from '@/features/examkit/ObjectiveRun';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { ScoreRing, asCefr, recordAttempt } from '@/features/examkit/ui';
import { deep, ink, tint } from '@/lib/color';
import { LISTENING_PLAN, READING_PLAN, nextLevel, pickTestlet, type PracticeKey } from './convert';

interface Done {
  key: PracticeKey;
  level: LsLevel;
  blocks: Block[];
  answers: Answer[][];
  correct: number;
  total: number;
}

const TYPE_ES: Record<PracticeKey, string> = {
  notice: 'Avisos y mensajes',
  gap: 'Oraciones con hueco',
  cloze: 'Texto con opciones',
  'open-cloze': 'Texto con huecos abiertos',
  short: 'Textos cortos',
  long: 'Lectura extensa',
  gapped: 'Oraciones o párrafos que faltan',
  matching: 'Varios textos',
  one: 'Audios cortos',
  two: 'Audios con 2 preguntas',
  five: 'Escucha extensa',
  sentence: 'Completar oraciones',
  'match-one': 'Cinco personas',
  'match-two': 'Dos tareas',
};

export function AdaptiveTest({ module }: { module: 'reading' | 'listening' }) {
  const plan = module === 'reading' ? READING_PLAN : LISTENING_PLAN;
  const keys = useMemo(() => [...new Set(plan)], [plan]);
  const { data: bank, error } = useAsync(() => loadLsMany(keys as (keyof LsBank)[]), [keys]);
  const mod = lsModule(module);
  const back = { to: '/linguaskill', label: 'Simulador Linguaskill' };
  const [run, setRun] = useState(0);
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!bank) return <Page back={back}><PageLoader /></Page>;
  return <Runner key={run} module={module} plan={plan} bank={bank} color={mod.color} title={mod.title} onRestart={() => setRun((n) => n + 1)} />;
}

function Runner({ module, plan, bank, color, title, onRestart }: { module: 'reading' | 'listening'; plan: PracticeKey[]; bank: Partial<LsBank>; color: string; title: string; onRestart: () => void }) {
  const seconds = module === 'reading' ? 50 * 60 : 45 * 60;
  const [phase, setPhase] = useState<'intro' | 'run' | 'done'>('intro');
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<LsLevel>('B1');
  const used = useRef(new Set<string>());
  const [current, setCurrent] = useState<{ key: PracticeKey; level: LsLevel; blocks: Block[] } | null>(null);
  const [answers, setAnswers] = useState<Answer[][]>([]);
  const [done, setDone] = useState<Done[]>([]);
  const top = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const load = (k: number, lv: LsLevel) => {
    for (let s = k; s < plan.length; s++) {
      const t = pickTestlet(plan[s]!, bank, lv, used.current);
      if (t) {
        setStep(s);
        setCurrent({ key: plan[s]!, ...t });
        setAnswers(t.blocks.map(() => []));
        requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
        return true;
      }
    }
    return false;
  };

  const finish = (list: Done[]) => {
    setDone(list);
    setPhase('done');
    const score = adaptiveScore(list.map((d) => ({ level: d.level, pct: d.total ? d.correct / d.total : 0 })));
    recordAttempt({
      entry: { exam: 'linguaskill', kind: 'mock', skill: module, title: `${title} · test adaptativo`, pct: lsPct(score), score: lsShow(score), cefr: lsCefr(score) },
      xp: 30,
      skill: module,
      ref: `linguaskill:${module}-test:${Date.now().toString(36)}`,
      level: asCefr(lsCefr(score)),
    });
  };

  const advance = (timeUp = false) => {
    if (!current) return;
    const r = grade(current.blocks, answers);
    const list = [...done, { key: current.key, level: current.level, blocks: current.blocks, answers, correct: r.correct, total: r.total }];
    setDone(list);
    if (timeUp) return finish(list);
    const lv = nextLevel(current.level, r.pct);
    setLevel(lv);
    if (!load(step + 1, lv)) finish(list);
  };
  const advRef = useRef(advance);
  advRef.current = advance;
  const [left] = useCountdown(seconds, phase === 'run', () => advRef.current(true));

  useEffect(() => {
    if (phase === 'run' && !current) load(0, 'B1');
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'intro')
    return (
      <Page eyebrow="Simulador Linguaskill · test adaptativo" title={`${title} test`} back={{ to: '/linguaskill', label: 'Simulador Linguaskill' }}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
          <div className="relative">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              Así funciona
            </p>
            <ul className="mt-3 space-y-3 text-[15.5px] leading-relaxed">
              <li className="flex gap-3">
                <TrendingUp size={20} className="mt-0.5 shrink-0" style={{ color: ink(color) }} />
                <span>Empiezas en B1. Si respondes bien un bloque, el siguiente es más difícil; si fallas, baja. Así el test encuentra tu nivel con menos preguntas.</span>
              </li>
              <li className="flex gap-3">
                <Clock size={20} className="mt-0.5 shrink-0" style={{ color: ink(color) }} />
                <span>
                  {plan.length} bloques y {seconds / 60} minutos de reloj. No puedes volver a un bloque anterior y no verás si acertaste hasta el final.
                  {module === 'listening' && ' Cada audio se puede escuchar dos veces.'}
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 shrink-0 text-[18px]" aria-hidden>
                  🎯
                </span>
                <span>Al final verás tu puntaje estimado en la escala Cambridge (82 a 180+), el nivel MCER y la explicación de cada pregunta.</span>
              </li>
            </ul>
            <Button className="mt-6 text-white" size="lg" style={{ background: `linear-gradient(145deg, ${color}, ${deep(color, 60)})` }} onClick={() => setPhase('run')}>
              Empezar el test <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );

  if (phase === 'done') return <Report module={module} title={title} color={color} done={done} onRestart={onRestart} />;

  const total = current ? current.blocks.reduce((a, b) => a + pointsOf(b), 0) : 0;
  const answered = answers.reduce((a, b) => a + answeredIn(b), 0);
  return (
    <Page eyebrow={`Simulador Linguaskill · ${title}`} title={`Bloque ${done.length + 1} de ${plan.length}`} back={{ to: '/linguaskill', label: 'Salir' }} wide>
      <div ref={top} className="scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <TimerPill left={left} total={seconds} color={color} />
          <div className="flex h-2 min-w-[140px] flex-1 overflow-hidden rounded-full" style={{ background: tint(color, 15) }} role="progressbar" aria-valuenow={done.length} aria-valuemin={0} aria-valuemax={plan.length} aria-label="Avance del test">
            <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${(done.length / plan.length) * 100}%` }} />
          </div>
          <span className="text-label-2 text-[13px]">{current ? TYPE_ES[current.key] : ''}</span>
        </div>
        {current && (
          <motion.div key={`${step}-${current.blocks[0]?.id}`} initial={reduce ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
            <BlockList blocks={current.blocks.map((b) => ({ ...b, level: undefined }))} answers={answers} setAnswer={(b, i, a) => setAnswers((p) => p.map((row, k) => (k === b ? Object.assign([...row], { [i]: a }) : row)))} checked={false} color={color} plays={2} />
          </motion.div>
        )}
        <div className="material sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2.5 rounded-[18px] py-2.5 pr-2.5 pl-3.5 shadow-card sm:gap-3 sm:px-4 sm:py-3 lg:bottom-4">
          <span className="text-label-2 min-w-0 text-[14px] tabular-nums">
            {answered}/{total}
            <span className="hidden sm:inline"> respondidas</span>
          </span>
          <Button className="ml-auto shrink-0 text-white" style={{ background: deep(color, 70) }} onClick={() => advance()}>
            {done.length + 1 >= plan.length ? 'Terminar' : 'Siguiente bloque'} <ArrowRight size={16} />
          </Button>
        </div>
        <p className="text-label-3 mt-3 text-center text-[12.5px]">Nivel actual del test: {level}. Se ajusta después de cada bloque.</p>
      </div>
    </Page>
  );
}

function Report({ module, title, color, done, onRestart }: { module: 'reading' | 'listening'; title: string; color: string; done: Done[]; onRestart: () => void }) {
  const score = adaptiveScore(done.map((d) => ({ level: d.level, pct: d.total ? d.correct / d.total : 0 })));
  const cefr = lsCefr(score);
  const correct = done.reduce((a, d) => a + d.correct, 0);
  const total = done.reduce((a, d) => a + d.total, 0);
  const byType = useMemo(() => {
    const m = new Map<PracticeKey, { c: number; t: number }>();
    for (const d of done) {
      const p = m.get(d.key) ?? { c: 0, t: 0 };
      m.set(d.key, { c: p.c + d.correct, t: p.t + d.total });
    }
    return [...m.entries()];
  }, [done]);
  const reduce = useReducedMotion();

  return (
    <Page eyebrow="Simulador Linguaskill · resultado" title={`${title} test`} back={{ to: '/linguaskill', label: 'Simulador Linguaskill' }} wide>
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <ScoreRing pct={lsPct(score)} value={lsShow(score)} label="Escala Cambridge" color={color} size={136} />
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              Nivel estimado
            </p>
            <p className="text-[34px] leading-tight font-bold">{LS_SCALE.find((s) => s.cefr === cefr)?.label ?? cefr}</p>
            <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
              {correct} de {total} respuestas correctas en {done.length} bloques. El puntaje pesa más los últimos bloques, cuando el test ya se acercó a tu nivel. Es una estimación de práctica, no un resultado oficial.
            </p>
            <Button variant="tinted" size="sm" className="mt-3" onClick={onRestart}>
              <RotateCcw size={15} /> Hacer otro test
            </Button>
          </div>
        </div>
      </Card>

      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-[16px] font-bold">El camino del test</p>
          <p className="text-label-2 text-[13.5px]">El nivel de cada bloque y cómo te fue.</p>
          <svg viewBox={`0 0 ${Math.max(1, done.length - 1) * 60 + 60} 150`} className="mt-3 w-full" role="img" aria-label="Nivel de cada bloque">
            {LS_LEVELS.map((l, i) => (
              <g key={l}>
                <line x1="24" x2="100%" y1={130 - i * 28} y2={130 - i * 28} stroke="var(--separator)" strokeWidth="1" />
                <text x="0" y={134 - i * 28} fontSize="11" fill="var(--label-2)">
                  {l}
                </text>
              </g>
            ))}
            <motion.polyline
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={done.map((d, i) => `${40 + i * 60},${130 - LS_LEVELS.indexOf(d.level) * 28}`).join(' ')}
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2 }}
            />
            {done.map((d, i) => {
              const ok = d.total ? d.correct / d.total : 0;
              const c = ok >= 0.7 ? 'var(--green)' : ok <= 0.4 ? 'var(--red)' : 'var(--orange)';
              return (
                <g key={i}>
                  <circle cx={40 + i * 60} cy={130 - LS_LEVELS.indexOf(d.level) * 28} r="7" fill={c} stroke="var(--card)" strokeWidth="2.5" />
                  <title>{`Bloque ${i + 1}: ${d.level}, ${d.correct}/${d.total}`}</title>
                </g>
              );
            })}
          </svg>
          <p className="text-label-2 mt-2 flex flex-wrap gap-3 text-[12.5px]">
            <span><span className="text-ink-green">●</span> 70 % o más, sube</span>
            <span><span className="text-ink-orange">●</span> se mantiene</span>
            <span><span className="text-ink-red">●</span> 40 % o menos, baja</span>
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[16px] font-bold">Por tipo de tarea</p>
          <div className="mt-3 space-y-2.5">
            {byType.map(([k, v]) => {
              const p = v.t ? v.c / v.t : 0;
              return (
                <div key={k}>
                  <div className="flex justify-between text-[14px]">
                    <span>{TYPE_ES[k]}</span>
                    <span className="text-label-2 tabular-nums">
                      {v.c}/{v.t}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full" style={{ background: tint(color, 14) }}>
                    <motion.div className="h-full rounded-full" style={{ background: p >= 0.7 ? 'var(--green)' : p <= 0.4 ? 'var(--red)' : color }} initial={reduce ? false : { width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ duration: 0.8 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <h2 className="mb-3 px-1 text-[21px] font-bold">Revisión con explicaciones</h2>
      <div className="space-y-6">
        {done.map((d, i) => (
          <div key={i}>
            <p className="text-label-2 mb-2 px-1 text-[13px] font-semibold">
              Bloque {i + 1} · {TYPE_ES[d.key]} · {d.level} · {d.correct}/{d.total}
            </p>
            <BlockList blocks={d.blocks} answers={d.answers} setAnswer={() => undefined} checked color={color} plays={module === 'listening' ? 9 : 2} />
          </div>
        ))}
      </div>
    </Page>
  );
}
