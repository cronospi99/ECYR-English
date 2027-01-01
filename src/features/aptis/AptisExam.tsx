/**
 * An APTIS simulator test: the whole exam (Core → Reading → Listening →
 * Writing → Speaking) or one component of it, with the official times, the
 * computer-based runner for the objective parts, the four writing parts on one
 * 50-minute clock and the four speaking parts recorded. Results at the end:
 * each component out of 50 with its CEFR level, the overall level and a
 * review of every answer.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, Headphones, ImageIcon, Loader2, Mic, RotateCcw, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { APTIS_COMPONENTS, aptisBand, aptisCefr, aptisComponent, aptisMock, aptisMockRef, aptisOverall, to50, type AptisBank, type AptisComponent, type AptisWritingSet } from '@/content/aptis';
import { examine, WRITING_APTIS, type CriteriaMark } from '@/lib/examiner';
import { BlockList, type Answer, type Block } from '@/features/examkit/blocks';
import type { ObjectiveResult } from '@/features/examkit/ObjectiveRun';
import { ExamRunner } from '@/features/examkit/ExamRunner';
import { countWords } from '@/features/examkit/WritingTask';
import { SpeakingTask, examineTakes, type Take } from '@/features/examkit/SpeakingTask';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { ScoreRing, asCefr, recordAttempt } from '@/features/examkit/ui';
import { deep, ink, tint } from '@/lib/color';
import { mockSections } from './convert';
import {
  AnswerBox,
  ChatPosts,
  S_COLOR,
  SCALE_NOTE,
  ShortAnswers,
  Situation,
  W_COLOR,
  W_LIMITS,
  aptisHeadline,
  aptisScore,
  aptisSpeakingSpec,
  emptyWriting,
  writingAnswerText,
  writingModel,
  writingTaskText,
  writingWords,
  type WritingAnswers,
} from './Productive';

type Obj = 'core' | 'reading' | 'listening';
const OBJ: Obj[] = ['core', 'reading', 'listening'];
const SKILL: Record<AptisComponent, string> = { core: 'language', reading: 'reading', listening: 'listening', writing: 'writing', speaking: 'speaking' };
const XP_SKILL = { core: 'grammar', reading: 'reading', listening: 'listening', writing: 'writing', speaking: 'speaking' } as const;
const XP: Record<AptisComponent, number> = { core: 15, reading: 18, listening: 18, writing: 22, speaking: 22 };

interface ObjDone {
  blocks: Block[];
  answers: Answer[][];
  r: ObjectiveResult;
}
interface Marks {
  w: CriteriaMark | null;
  s: CriteriaMark | null;
  err?: string;
}

const BACK = { to: '/aptis', label: 'Simulador APTIS' };

export function AptisExam({ bank, n, only }: { bank: Partial<AptisBank>; n: number; only?: AptisComponent }) {
  const m = useMemo(() => aptisMock(bank, n), [bank, n]);
  const sections = useMemo(() => mockSections(m), [m]);
  const stages: AptisComponent[] = only ? [only] : (['core', 'reading', 'listening', 'writing', 'speaking'] as AptisComponent[]).filter((s) => (s === 'writing' ? !!m.writing : s === 'speaking' ? !!m.speaking : true));
  const [phase, setPhase] = useState<'intro' | 'run' | 'between' | 'marking' | 'done'>('intro');
  const [k, setK] = useState(0);
  const [obj, setObj] = useState<Partial<Record<Obj, ObjDone>>>({});
  const [writing, setWriting] = useState<WritingAnswers>(emptyWriting);
  const [marks, setMarks] = useState<Marks>({ w: null, s: null });
  const stage = stages[k]!;
  const title = only ? `${aptisComponent(only).title} · simulacro ${n + 1}` : `Simulacro ${n + 1}`;
  const brand = only ? aptisComponent(only).color : 'var(--pink)';
  const totalMin = stages.reduce((a, s) => a + aptisComponent(s).minutes, 0);
  const productive = stages.includes('writing') || stages.includes('speaking');

  const finish = (o: Partial<Record<Obj, ObjDone>>, mk: Marks) => {
    setMarks(mk);
    setPhase('done');
    const sc = scores(o, mk);
    if (only) {
      const v = sc.map[only];
      if (v === undefined) return;
      recordAttempt({
        entry: { exam: 'aptis', kind: 'section', skill: SKILL[only], title: `APTIS · ${aptisComponent(only).title} · simulacro ${n + 1}`, pct: v * 2, score: `${v}/50`, cefr: aptisCefr(v) },
        xp: XP[only],
        skill: XP_SKILL[only],
        ref: aptisMockRef(n, only),
        level: asCefr(aptisCefr(v)),
      });
      return;
    }
    const vals = Object.values(sc.map);
    const avg = sc.overall?.score ?? (vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0);
    recordAttempt({
      entry: { exam: 'aptis', kind: 'mock', skill: 'overall', title: `APTIS · simulacro ${n + 1}`, pct: avg * 2, score: `${avg}/50`, cefr: sc.overall?.cefr, sections: sc.map },
      xp: 70,
      skill: 'grammar',
      ref: aptisMockRef(n),
      level: asCefr(sc.overall?.cefr),
    });
  };

  const markAll = async (o: Partial<Record<Obj, ObjDone>>, takes: Take[]) => {
    if (!productive) return finish(o, { w: null, s: null });
    setPhase('marking');
    const w = m.writing;
    const jobs: Promise<CriteriaMark>[] = [
      stages.includes('writing') && w && writingWords(writing) > 0
        ? examine({ exam: 'APTIS Writing', skill: 'writing', task: writingTaskText(w), criteria: WRITING_APTIS, scale: 'cefr', text: writingAnswerText(writing), expected: 'Part 1: 1–5 words each; Part 2: 20–30; Part 3: 30–40 each; Part 4: 40–50 and 120–150 words' })
        : Promise.reject(new Error('empty')),
      stages.includes('speaking') && m.speaking && takes.some((t) => t.blob || t.text.trim()) ? examineTakes(aptisSpeakingSpec(m.speaking), takes) : Promise.reject(new Error('empty')),
    ];
    const res = await Promise.allSettled(jobs);
    const val = res.map((r) => (r.status === 'fulfilled' ? r.value : null));
    const fail = res.find((r) => r.status === 'rejected' && (r.reason as Error)?.message !== 'empty') as PromiseRejectedResult | undefined;
    finish(o, { w: val[0] ?? null, s: val[1] ?? null, err: fail ? (fail.reason as Error)?.message || 'No se pudo calificar ahora.' : undefined });
  };

  const next = (o = obj, takes: Take[] = []) => {
    if (k + 1 < stages.length) {
      setK(k + 1);
      setPhase('between');
    } else void markAll(o, takes);
  };

  if (phase === 'intro')
    return (
      <Page eyebrow="Simulador APTIS" title={title} back={BACK}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: brand }} aria-hidden />
          <div className="relative">
            <p className="text-[15.5px] leading-relaxed">
              {stages.length > 1
                ? `${stages.length} componentes seguidos, unos ${totalMin} minutos en total, como en el centro de examen. Cada componente tiene su propio reloj y no puedes volver a uno terminado.`
                : `Un componente con su reloj oficial de ${totalMin} minutos.`}{' '}
              Verás tu puntaje de 0 a 50, tu nivel MCER y todas las explicaciones al final.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {stages.map((s, i) => {
                const c = aptisComponent(s);
                return (
                  <div key={s} className="flex items-center gap-3 rounded-[14px] px-3.5 py-2.5" style={{ background: tint(c.color, 11) }}>
                    <span className="text-[13px] font-bold tabular-nums" style={{ color: ink(c.color) }}>
                      {i + 1}
                    </span>
                    <span className="text-[18px]" aria-hidden>
                      {c.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{c.title}</span>
                      <span className="text-label-2 block text-[12.5px]">
                        {c.items} · {c.minutes} min
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            <ul className="text-label-2 mt-4 space-y-1.5 text-[14px] leading-snug">
              {stages.includes('listening') && (
                <li className="flex gap-2">
                  <Headphones size={15} className="mt-0.5 shrink-0" /> Cada grabación se puede escuchar dos veces. Usa audífonos.
                </li>
              )}
              {stages.includes('speaking') && (
                <li className="flex gap-2">
                  <Mic size={15} className="mt-0.5 shrink-0" /> Speaking necesita micrófono; no hay pausa entre preguntas, como en el examen.
                </li>
              )}
              {stages.includes('speaking') && (
                <li className="flex gap-2">
                  <ImageIcon size={15} className="mt-0.5 shrink-0" /> Las imágenes de Speaking son ilustraciones de la app; el examen real usa fotografías.
                </li>
              )}
              {productive && (
                <li className="flex gap-2">
                  <Sparkles size={15} className="mt-0.5 shrink-0" /> Writing y Speaking los califica el examinador IA al final; necesitas la sesión iniciada.
                </li>
              )}
            </ul>
            {!only && stages.length < 5 && <p className="text-ink-orange mt-3 text-[14px]">Este simulacro todavía no tiene Writing o Speaking; se presentan los componentes disponibles.</p>}
            <Button size="lg" className="mt-5 text-white" style={{ background: `linear-gradient(145deg, ${aptisComponent(stages[0]!).color}, ${deep(aptisComponent(stages[0]!).color, 60)})` }} onClick={() => setPhase('run')}>
              Empezar con {aptisComponent(stages[0]!).title} <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );

  if (phase === 'between') {
    const c = aptisComponent(stage);
    return (
      <Page eyebrow={`Simulador APTIS · ${title}`} title={`Componente ${k + 1} de ${stages.length}`} back={BACK}>
        <Card className="relative overflow-hidden p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full opacity-30 blur-3xl" style={{ background: c.color }} aria-hidden />
          <div className="relative">
            <p className="text-[44px]" aria-hidden>
              {c.icon}
            </p>
            <p className="text-label-2 mt-2 text-[14px]">Componente anterior entregado. Sigue:</p>
            <p className="text-[24px] font-bold">{c.title}</p>
            <p className="text-label-2 text-[15px]">
              {c.items} · {c.minutes} min
            </p>
            <p className="text-label-2 mx-auto mt-3 max-w-[460px] text-[14.5px] leading-relaxed">{c.what_es}</p>
            <Button size="lg" className="mt-5 text-white" style={{ background: `linear-gradient(145deg, ${c.color}, ${deep(c.color, 60)})` }} onClick={() => setPhase('run')}>
              Empezar {c.title} <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );
  }

  if (phase === 'marking')
    return (
      <Page eyebrow={`Simulador APTIS · ${title}`} title="Calificando" back={BACK}>
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 size={30} className="animate-spin" style={{ color: ink(brand) }} />
          <p className="text-[16px] font-semibold">El examinador está leyendo tu escritura y escuchando tus respuestas…</p>
          <p className="text-label-2 text-[14px]">Puede tardar hasta un minuto.</p>
        </Card>
      </Page>
    );

  if (phase === 'done') return <Report n={n} only={only} stages={stages} obj={obj} marks={marks} writing={writing} w={m.writing} />;

  const c = aptisComponent(stage);
  const steps =
    stages.length > 1 ? (
      <div className="mb-3 flex gap-1" aria-label="Avance del examen">
        {stages.map((s, i) => (
          <div key={s} className="h-1.5 flex-1 rounded-full" style={{ background: i <= k ? aptisComponent(s).color : tint(brand, 15) }} />
        ))}
      </div>
    ) : null;

  if (stage === 'writing' && m.writing)
    return <WritingStage w={m.writing} value={writing} onChange={setWriting} steps={steps} title={title} onDone={() => next()} />;
  if (stage === 'speaking' && m.speaking)
    return (
      <Page eyebrow={`Simulador APTIS · ${title}`} title="Speaking" subtitle="Cuatro partes, unos 12 minutos. Las preguntas se leen en voz alta y la grabación empieza sola." back={BACK} wide>
        {steps}
        <SpeakingTask spec={aptisSpeakingSpec(m.speaking)} color={S_COLOR} test headline={aptisHeadline} onDone={(takes) => next(obj, takes)} />
      </Page>
    );

  const st = stage as Obj;
  return (
    <Page eyebrow={`Simulador APTIS · ${title}`} title={c.title} back={BACK} wide>
      {steps}
      <ExamRunner
        key={st}
        exam="APTIS"
        component={c.title}
        color={c.color}
        sections={sections[st]}
        seconds={c.minutes * 60}
        finishLabel={k + 1 < stages.length ? 'Entregar y seguir' : 'Terminar el examen'}
        onDone={(r, answers, blocks) => {
          const o = { ...obj, [st]: { blocks, answers, r } };
          setObj(o);
          next(o);
        }}
      />
    </Page>
  );
}

// ------------------------------------------------------------ writing --

type WTab = '1' | '2' | '3' | '4';

function WritingStage({ w, value, onChange, steps, title, onDone }: { w: AptisWritingSet; value: WritingAnswers; onChange: (v: WritingAnswers) => void; steps: ReactNode; title: string; onDone: () => void }) {
  const total = 50 * 60;
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<WTab>('1');
  const [left] = useCountdown(total, true, onDone);
  const set = (p: Partial<WritingAnswers>) => onChange({ ...value, ...p });
  const p1 = value.p1.filter((x) => x.trim()).length;
  const p3 = value.p3.filter((x) => countWords(x) > 0).length;
  const p4 = [value.informal, value.formal].filter((x) => countWords(x) > 0).length;
  const done: Record<WTab, string> = { '1': `${p1}/5`, '2': `${countWords(value.p2)} pal.`, '3': `${p3}/3`, '4': `${p4}/2` };
  return (
    <Page eyebrow={`Simulador APTIS · ${title}`} title="Writing" subtitle={`Te uniste a ${w.club}. Cuatro partes con un solo reloj de 50 minutos: reparte el tiempo y deja al menos 20 minutos para la Parte 4.`} back={BACK} wide>
      {steps}
      <div className="material sticky top-[calc(3rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 flex flex-wrap items-center gap-2.5 px-4 py-2.5 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <Segmented className="min-w-0 flex-1 sm:max-w-[520px]" value={tab} onChange={setTab} options={(['1', '2', '3', '4'] as WTab[]).map((t) => ({ value: t, label: `P${t} · ${done[t]}` }))} />
        <TimerPill left={left} total={total} color={W_COLOR} />
      </div>
      <motion.div key={tab} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {tab === '1' && (
          <Card className="p-4 sm:p-6">
            <p className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
              Part 1 · Word-level writing
            </p>
            <p className="mt-1 mb-4 text-[15.5px] leading-relaxed">You are joining {w.club}. Answer the questions. Use 1–5 words for each answer.</p>
            <ShortAnswers w={w} values={value.p1} onChange={(p) => set({ p1: p })} />
          </Card>
        )}
        {tab === '2' && <AnswerBox label="Part 2 · Short text · 20–30 palabras" prompt={<p className="whitespace-pre-line">{w.part2.prompt}</p>} value={value.p2} onChange={(t) => set({ p2: t })} min={W_LIMITS.p2.min} max={W_LIMITS.p2.max} />}
        {tab === '3' && (
          <div className="space-y-3">
            <Card className="p-4 sm:p-5">
              <p className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
                Part 3 · Social network
              </p>
              <p className="mt-1 text-[15.5px] leading-relaxed">You are talking to other members of the club in the chat room. Answer their questions. Write 30–40 words for each answer.</p>
            </Card>
            {w.part3.questions.map((q, i) => (
              <AnswerBox key={i} label={`Answer ${i + 1} · 30–40 palabras`} value={value.p3[i] ?? ''} onChange={(t) => set({ p3: value.p3.map((x, j) => (j === i ? t : x)) })} min={W_LIMITS.p3.min} max={W_LIMITS.p3.max} rows={3}>
                <ChatPosts posts={[q]} club={w.club} />
              </AnswerBox>
            ))}
          </div>
        )}
        {tab === '4' && (
          <div className="space-y-3">
            <Card className="p-4 sm:p-5">
              <p className="mb-2 text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
                Part 4 · Emails
              </p>
              <Situation text={w.part4.situation} />
            </Card>
            <AnswerBox label="Informal email · 40–50 palabras" prompt={w.part4.informal.prompt} value={value.informal} onChange={(t) => set({ informal: t })} min={W_LIMITS.informal.min} max={W_LIMITS.informal.max} rows={4} />
            <AnswerBox label="Formal email · 120–150 palabras" prompt={w.part4.formal.prompt} value={value.formal} onChange={(t) => set({ formal: t })} min={W_LIMITS.formal.min} max={W_LIMITS.formal.max} rows={9} />
          </div>
        )}
      </motion.div>
      <div className="material shadow-card sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2.5 rounded-[18px] py-2.5 pr-2.5 pl-3.5 sm:gap-3 sm:px-4 sm:py-3 lg:bottom-4">
        {tab !== '4' ? (
          <Button variant="gray" onClick={() => setTab(String(Number(tab) + 1) as WTab)}>
            Parte {Number(tab) + 1} <ArrowRight size={16} />
          </Button>
        ) : (
          <span className="text-label-2 hidden min-w-0 text-[14px] sm:inline">Revisa las cuatro partes antes de entregar.</span>
        )}
        <Button className="ml-auto shrink-0 text-white" style={{ background: deep(W_COLOR, 70) }} onClick={onDone}>
          Entregar Writing <ArrowRight size={16} />
        </Button>
      </div>
    </Page>
  );
}

// ------------------------------------------------------------ results --

function scores(o: Partial<Record<Obj, ObjDone>>, mk: Marks) {
  const map: Partial<Record<AptisComponent, number>> = {};
  for (const s of OBJ) if (o[s]) map[s] = to50(o[s]!.r.pct);
  if (mk.w) map.writing = aptisScore(mk.w);
  if (mk.s) map.speaking = aptisScore(mk.s);
  const overall = aptisOverall({ reading: map.reading, listening: map.listening, writing: map.writing, speaking: map.speaking }, map.core);
  return { map: map as Record<string, number>, overall };
}

function Report({ n, only, stages, obj, marks, writing, w }: { n: number; only?: AptisComponent; stages: AptisComponent[]; obj: Partial<Record<Obj, ObjDone>>; marks: Marks; writing: WritingAnswers; w?: AptisWritingSet }) {
  const { map, overall } = scores(obj, marks);
  const [open, setOpen] = useState<string | null>(null);
  const [model, setModel] = useState(false);
  const main = only ? map[only] : overall?.score;
  const mainCefr = only ? (main !== undefined ? aptisCefr(main) : undefined) : overall?.cefr;
  const band = main !== undefined ? aptisBand(main) : null;
  const color = band?.color ?? 'var(--gray)';
  const title = only ? `${aptisComponent(only).title} · simulacro ${n + 1}` : `Simulacro ${n + 1}`;
  return (
    <Page eyebrow="Simulador APTIS · resultado" title={title} back={BACK} wide>
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <ScoreRing pct={main !== undefined ? Math.round((main / 50) * 100) : 0} value={main !== undefined ? String(main) : '–'} label="de 50" color={color} size={136} />
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              {only ? aptisComponent(only).title : 'Nivel general'}
            </p>
            <p className="text-[30px] leading-tight font-bold">{mainCefr ? `Nivel ${mainCefr === 'C' ? 'C (C1–C2)' : mainCefr}` : only ? 'Sin calificar' : 'Nivel general pendiente'}</p>
            <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
              {only
                ? 'Cada componente se califica de 0 a 50 y se traduce a un nivel MCER.'
                : overall
                  ? 'El nivel general sale de las cuatro habilidades; cuando quedas cerca de un corte, el Core (gramática y vocabulario) decide si subes o no.'
                  : 'El nivel general necesita las cuatro habilidades calificadas. Abajo tienes el puntaje de cada componente.'}{' '}
              Los cortes MCER son estimaciones: el British Council no publica una tabla fija.
            </p>
          </div>
        </div>
        {!only && (
          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {APTIS_COMPONENTS.filter((c) => stages.includes(c.id)).map((c) => {
              const v = map[c.id];
              return (
                <div key={c.id} className="rounded-[14px] px-3 py-2.5" style={{ background: tint(c.color, 11) }}>
                  <p className="text-[12.5px] font-bold" style={{ color: ink(c.color) }}>
                    {c.icon} {c.title}
                  </p>
                  <p className="text-[24px] font-bold tabular-nums">
                    {v ?? '–'}
                    <span className="text-label-3 text-[14px] font-semibold">/50</span>
                  </p>
                  <p className="text-label-2 text-[12px]">{v !== undefined ? `MCER ${aptisCefr(v)}` : 'Sin calificar'}</p>
                </div>
              );
            })}
          </div>
        )}
        <div className="relative mt-5 flex flex-wrap gap-2">
          <Link to="/aptis">
            <Button variant="tinted" size="sm">
              Volver al simulador
            </Button>
          </Link>
          <Button variant="gray" size="sm" onClick={() => window.location.reload()}>
            <RotateCcw size={14} /> Repetir
          </Button>
        </div>
      </Card>
      {marks.err && <Card className="text-ink-red mb-5 p-4 text-[14.5px]">{marks.err}</Card>}

      <h2 className="mb-3 px-1 text-[21px] font-bold">Revisión</h2>
      <div className="space-y-3">
        {OBJ.map((s) => {
          const d = obj[s];
          if (!d) return null;
          const c = aptisComponent(s);
          return (
            <Card key={s} className="p-0">
              <button type="button" className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={() => setOpen(open === s ? null : s)} aria-expanded={open === s}>
                <span className="text-[20px]" aria-hidden>
                  {c.icon}
                </span>
                <span className="flex-1 text-[16px] font-semibold">{c.title}</span>
                <span className="text-label-2 text-[14px] tabular-nums">
                  {d.r.correct}/{d.r.total} · {to50(d.r.pct)}/50
                </span>
              </button>
              {open === s && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-separator border-t p-3 sm:p-4">
                  <BlockList blocks={d.blocks} answers={d.answers} setAnswer={() => undefined} checked color={c.color} plays={9} />
                </motion.div>
              )}
            </Card>
          );
        })}
        {stages.includes('writing') && (
          <div>
            <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">Writing · cuatro partes</p>
            {marks.w ? (
              <CriteriaReport mark={marks.w} answer={writingAnswerText(writing)} color={W_COLOR} headline={aptisHeadline(marks.w)} scaleNote={SCALE_NOTE}>
                {w && (
                  <div className="mt-4">
                    <Button variant="gray" size="sm" onClick={() => setModel((v) => !v)}>
                      {model ? 'Ocultar respuestas modelo' : 'Ver respuestas modelo'}
                    </Button>
                    {model && <p className="bg-fill/60 mt-3 rounded-[14px] p-4 text-[15px] leading-relaxed whitespace-pre-line">{writingModel(w)}</p>}
                  </div>
                )}
              </CriteriaReport>
            ) : (
              <Card className="p-4 text-[14.5px]">{writingWords(writing) ? 'El Writing no se pudo calificar.' : 'No escribiste nada en Writing.'}</Card>
            )}
          </div>
        )}
        {stages.includes('speaking') && (
          <div>
            <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">Speaking · cuatro partes</p>
            {marks.s ? <CriteriaReport mark={marks.s} answer={marks.s.transcript ?? ''} color={S_COLOR} headline={aptisHeadline(marks.s)} scaleNote={SCALE_NOTE} /> : <Card className="p-4 text-[14.5px]">El Speaking no se pudo calificar.</Card>}
          </div>
        )}
      </div>
    </Page>
  );
}
