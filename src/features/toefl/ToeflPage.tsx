/**
 * Simulador TOEFL iBT (format since January 2026): /toefl is the hub (full
 * mock tests, practice by task type, progress and the band scale),
 * /toefl/mock-<n>[?only=<section>] runs a practice test, /toefl/:task lists
 * its practice sets and /toefl/:task?set=<id> plays one. All content is original.
 */
import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useProgress } from '@/store/progress';
import { useExamHistory } from '@/store/examHistory';
import { SimulatorHub } from '@/features/examkit/SimulatorHub';
import { Rise, SectionHead, TileLink, useBest } from '@/features/examkit/ui';
import type { ToeflSection } from '@/content/toefl/types';
import { ToeflMock } from './ToeflMock';
import { TOEFL_MOCKS, loadToeflBank, mockReady, toeflMockRef } from './mock';
import {
  TOEFL_SECTIONS,
  TOEFL_TASKS,
  bandOf,
  cefrOfBand,
  loadToefl,
  setsOf,
  toeflSection,
  toeflTask,
  type ToeflBank,
  type ToeflTask,
  type ToeflTaskId,
} from '@/content/toefl';
import { deep, ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import {
  BuildSentencePlayer,
  ChooseResponsePlayer,
  CompleteWordsPlayer,
  InterviewPlayer,
  ListenRepeatPlayer,
  ListeningPlayer,
  ReadingPlayer,
  WritingPlayer,
  type PlayerBase,
} from './players';

/** Best score per "toefl:<task>:<set>" ref (undefined score = done without a score). */
function useToeflBest() {
  const activity = useProgress((s) => s.activity);
  return useMemo(() => {
    const m = new Map<string, number | null>();
    for (const a of activity) {
      if (!a.ref?.startsWith('toefl:')) continue;
      const prev = m.get(a.ref);
      const sc = typeof a.score === 'number' ? a.score : null;
      if (prev === undefined || (sc !== null && (prev === null || sc > prev))) m.set(a.ref, sc);
    }
    return m;
  }, [activity]);
}

export default function ToeflPage() {
  const { task: taskId } = useParams();
  if (!taskId) return <Hub />;
  const mock = /^mock-(\d)$/.exec(taskId);
  if (mock) {
    const n = Number(mock[1]) - 1;
    if (n < 0 || n >= TOEFL_MOCKS) return <NotFound />;
    return <MockRoute n={n} />;
  }
  const task = toeflTask(taskId);
  if (!task) return <NotFound />;
  return <TaskScreen key={task.id} task={task} />;
}

// ------------------------------------------------------------------ hub --

const BRAND = 'var(--indigo)';
const BANDS = [6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1];

function MockRoute({ n }: { n: number }) {
  const [params] = useSearchParams();
  const raw = params.get('only');
  const only = TOEFL_SECTIONS.some((s) => s.id === raw) ? (raw as ToeflSection) : undefined;
  const { data, error } = useAsync(loadToeflBank, []);
  const back = { to: '/toefl', label: 'Simulador TOEFL' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!data) return <Page back={back}><PageLoader /></Page>;
  if (!mockReady(data, n)) return <NotFound />;
  return <ToeflMock key={`${n}-${only ?? 'full'}`} bank={data} n={n} only={only} />;
}

function Hub() {
  const best = useToeflBest();
  const mockBest = useBest('toefl-mock:');
  const entries = useExamHistory((s) => s.entries);
  const mine = entries.filter((e) => e.exam === 'toefl');
  const reduce = useReducedMotion();
  const scored = [...best.values()].filter((v): v is number => v !== null);
  const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
  const band = avg !== null ? bandOf(avg) : null;
  const mocksDone = Array.from({ length: TOEFL_MOCKS }, (_, i) => mockBest.has(toeflMockRef(i))).filter(Boolean).length;
  const lastBy = (s: ToeflSection) => {
    const e = mine.find((x) => (x.kind === 'mock' && x.sections?.[s] !== undefined) || (x.kind === 'section' && x.skill === s));
    if (!e) return undefined;
    const v = e.kind === 'mock' ? e.sections![s]! : Number(e.score);
    return Number.isFinite(v) ? `Último: banda ${String(v).replace('.0', '')}` : undefined;
  };

  const mocks = (
    <>
      <section className="mb-8">
        <SectionHead icon="🏁" title="Simulacros completos" sub="Reading, Listening, Writing y Speaking seguidos, con reloj por sección: unos 91 minutos" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: TOEFL_MOCKS }, (_, i) => {
            const ref = toeflMockRef(i);
            const done = mockBest.has(ref);
            const b = mockBest.get(ref);
            return (
              <Rise key={i} i={i}>
                <TileLink
                  big
                  to={`/toefl/mock-${i + 1}`}
                  icon={<span className="text-[22px] font-black">{i + 1}</span>}
                  eyebrow="Examen completo"
                  title={`Simulacro ${i + 1}`}
                  text="Las cuatro secciones del formato de 2026 · banda de 1 a 6 por sección y banda total"
                  color={BRAND}
                  done={done}
                  foot={
                    done && typeof b === 'number' ? (
                      <span className="text-ink-green">Hecho · mejor {b}%</span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> 91 min
                      </span>
                    )
                  }
                />
              </Rise>
            );
          })}
        </div>
      </section>
      <section>
        <SectionHead icon="⏱️" title="Una sección con reloj" sub="Presenta solo una sección con su tiempo; se toma del siguiente simulacro que no hayas hecho" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {TOEFL_SECTIONS.map((sec, i) => {
            const k = Array.from({ length: TOEFL_MOCKS }, (_, j) => j).find((j) => !mockBest.has(`${toeflMockRef(j)}:${sec.id}`)) ?? 0;
            return (
              <Rise key={sec.id} i={i}>
                <TileLink to={`/toefl/mock-${k + 1}?only=${sec.id}`} icon={sec.icon} eyebrow={sec.es} title={sec.title} text={`${sec.time} · ${sec.items}`} color={sec.color} foot={`Simulacro ${k + 1}`} />
              </Rise>
            );
          })}
        </div>
      </section>
    </>
  );

  const practice = (
    <div className="space-y-7">
      {TOEFL_SECTIONS.map((sec, si) => {
        const tasks = TOEFL_TASKS.filter((t) => t.section === sec.id);
        return (
          <section key={sec.id}>
            <div className="mb-2.5 flex items-baseline gap-2 px-1">
              <h2 className="text-[21px] font-bold">
                <span aria-hidden>{sec.icon}</span> {sec.title}
              </h2>
              <span className="text-label-2 text-[14px]">
                {sec.es} · {sec.time} · {sec.items}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tasks.map((t, i) => {
                const done = [...best.keys()].filter((r) => r.startsWith(`toefl:${t.id}:`)).length;
                return (
                  <motion.div key={t.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(0.5, si * 0.06 + i * 0.04), duration: 0.3 }}>
                    <Link to={`/toefl/${t.id}`} className="block h-full">
                      <Card className="flex h-full items-start gap-3.5 p-4 transition-transform active:scale-[0.99]">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[24px]" style={{ background: tint(sec.color, 15) }} aria-hidden>
                          {t.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] leading-snug font-semibold">{t.title}</span>
                          <span className="text-label-2 mt-0.5 block text-[13.5px] leading-snug">{t.what_es}</span>
                          <span className="mt-1.5 flex items-center gap-3 text-[12.5px] font-semibold" style={{ color: ink(sec.color) }}>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} /> {t.minutes} min
                            </span>
                            {done > 0 && (
                              <span className="text-ink-green inline-flex items-center gap-1">
                                <CheckCircle2 size={12} /> {done} hecha{done === 1 ? '' : 's'}
                              </span>
                            )}
                          </span>
                        </span>
                        <ChevronRight size={18} className="text-label-3 mt-3 shrink-0" />
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );

  const scale = (
    <>
      <SectionHead icon="📊" title="Bandas TOEFL y MCER" sub="Cada sección da una banda de 1 a 6 en medios puntos; la nota final es su promedio" />
      <Card className="overflow-hidden p-0">
        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-label-2 text-left text-[13px]">
              <th className="px-4 py-2.5 font-semibold">Banda</th>
              <th className="px-4 py-2.5 font-semibold">Nivel MCER</th>
            </tr>
          </thead>
          <tbody>
            {BANDS.map((b) => (
              <tr key={b} className="border-separator border-t">
                <td className="px-4 py-2.5 font-semibold tabular-nums">{b.toFixed(1).replace('.0', '')}</td>
                <td className="px-4 py-2.5">{cefrOfBand(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="mt-4 p-4 sm:p-5">
        <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(BRAND) }}>
          Cómo se calcula aquí
        </p>
        <p className="mt-1 text-[15px] leading-relaxed">Reading y Listening salen del porcentaje de aciertos. Writing combina Build a Sentence con el correo y la discusión calificados por el examinador IA, y Speaking sale de la calificación IA. Son estimaciones de práctica: el examen real se adapta a tus respuestas.</p>
      </Card>
    </>
  );

  return (
    <SimulatorHub
      exam="toefl"
      name="TOEFL iBT"
      color="var(--teal)"
      accent={BRAND}
      subtitle="Preparación con el formato vigente desde enero de 2026: cuatro secciones, doce tipos de tarea y bandas de 1 a 6. Todo el material es original de ECYR English."
      about={<p>Unas dos horas. Lectura y escucha se adaptan a tu nivel: la segunda parte de cada sección sale más fácil o más difícil según cómo te vaya en la primera. Cada sección da una banda de 1 a 6 y la nota final es su promedio (6 ≈ C2, 5 ≈ C1, 4 ≈ B2, 3 ≈ B1).</p>}
      stats={
        <>
          <Stat label="Prácticas hechas" value={String(best.size)} />
          <Stat label="Banda estimada" value={band !== null ? band.toFixed(1).replace('.0', '') : '–'} sub={band !== null ? `≈ ${cefrOfBand(band)}` : 'haz una práctica'} />
          <Stat label="Simulacros" value={`${mocksDone}/${TOEFL_MOCKS}`} />
        </>
      }
      components={TOEFL_SECTIONS.map((sec) => ({ id: sec.id, icon: sec.icon, title: sec.title, color: sec.color, meta: `${sec.time} · ${sec.items}`, last: lastBy(sec.id) }))}
      mocks={mocks}
      practice={practice}
      scale={scale}
      progressNote="Bandas de 1 a 6 como en el formato de 2026. Escritura y habla se califican con el examinador IA."
      legal={
        <>
          TOEFL e iBT son marcas de ETS. Esta sección no está afiliada a ETS: los textos, audios y preguntas son originales y las bandas son una estimación para practicar. ¿Buscas IELTS?{' '}
          <Link to="/ielts" className="text-ink-blue font-semibold">
            Abre el simulador IELTS
          </Link>
          .
        </>
      }
    />
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card/70 min-w-[120px] rounded-[18px] p-3.5 text-center shadow-[inset_0_0_0_0.5px_var(--separator)]">
      <p className="text-[28px] leading-none font-bold tabular-nums">{value}</p>
      <p className="text-label-2 mt-1 text-[12.5px] font-semibold">{label}</p>
      {sub && <p className="text-label-3 text-[12px]">{sub}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ task --

function TaskScreen({ task }: { task: ToeflTask }) {
  const [params] = useSearchParams();
  const sec = toeflSection(task.section);
  const { data, error } = useAsync(() => loadToefl(task.id) as Promise<unknown[]>, [task.id]);
  const best = useToeflBest();
  const sets = useMemo(() => (data ? setsOf(task.id, data) : []), [data, task.id]);
  const setId = params.get('set');
  const current = sets.findIndex((s) => s.id === setId);
  const reduce = useReducedMotion();

  if (error) return <LoadError />;
  if (!data) return <PageLoader />;

  if (setId) {
    const ref = sets[current];
    if (!ref) return <NotFound />;
    const nextRef = sets[current + 1];
    const base: PlayerBase = { task, setId: ref.id, setTitle: ref.title, color: sec.color, next: nextRef ? `/toefl/${task.id}?set=${nextRef.id}` : undefined };
    return (
      <Page key={ref.id} back={{ to: `/toefl/${task.id}`, label: task.title }} eyebrow={`Simulador TOEFL iBT · ${sec.title}`} title={task.title} wide>
        <Player id={task.id} data={data} index={current} range={ref.range} base={base} />
      </Page>
    );
  }

  return (
    <Page back={{ to: '/toefl?tab=practica', label: 'Simulador TOEFL' }} eyebrow={`Simulador TOEFL iBT · ${sec.title}`} title={task.title} subtitle={task.what_es} wide>
      <div className="mb-5 flex items-start gap-3 rounded-[18px] p-4" style={{ background: tint(sec.color, 9) }}>
        <span className="text-[28px] leading-none" aria-hidden>
          {task.icon}
        </span>
        <p className="text-label-2 text-[15px] leading-relaxed">{task.how_es}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sets.map((s, i) => {
          const b = best.get(`toefl:${task.id}:${s.id}`);
          return (
            <motion.div key={s.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(0.4, i * 0.03) }}>
              <Link to={`/toefl/${task.id}?set=${s.id}`} className="block h-full">
                <Card className="flex h-full items-center gap-3.5 p-4 transition-transform active:scale-[0.99]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white" style={{ background: deep(sec.color, 66) }}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[15.5px] leading-snug font-semibold">{s.title}</span>
                    <span className="text-label-2 mt-0.5 block text-[13px]">
                      {b === undefined ? `${task.minutes} min` : b === null ? 'Hecha' : `Mejor: ${b}% · banda ${bandOf(b).toFixed(1).replace('.0', '')}`}
                    </span>
                  </span>
                  {b !== undefined ? <CheckCircle2 size={20} className="text-ink-green shrink-0" /> : <ChevronRight size={18} className="text-label-3 shrink-0" />}
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </Page>
  );
}

function Player({ id, data, index, range, base }: { id: ToeflTaskId; data: unknown[]; index: number; range?: [number, number]; base: PlayerBase }) {
  const one = <K extends ToeflTaskId>() => data[index] as ToeflBank[K][number];
  const slice = <K extends ToeflTaskId>() => (range ? data.slice(range[0], range[1]) : data) as ToeflBank[K];
  switch (id) {
    case 'complete-words':
      return <CompleteWordsPlayer {...base} data={one<'complete-words'>()} />;
    case 'daily-life':
      return <ReadingPlayer {...base} data={one<'daily-life'>()} />;
    case 'academic-passage':
      return <ReadingPlayer {...base} data={one<'academic-passage'>()} />;
    case 'conversation':
    case 'announcement':
    case 'academic-talk':
      return <ListeningPlayer {...base} data={one<'conversation'>()} />;
    case 'choose-response':
      return <ChooseResponsePlayer {...base} items={slice<'choose-response'>()} />;
    case 'build-sentence':
      return <BuildSentencePlayer {...base} items={slice<'build-sentence'>()} />;
    case 'email':
      return <WritingPlayer {...base} kind="email" data={one<'email'>()} />;
    case 'discussion':
      return <WritingPlayer {...base} kind="discussion" data={one<'discussion'>()} />;
    case 'listen-repeat':
      return <ListenRepeatPlayer {...base} data={one<'listen-repeat'>()} />;
    case 'interview':
      return <InterviewPlayer {...base} data={one<'interview'>()} />;
  }
}
