/**
 * TOEFL iBT preparation (format since January 2026): /toefl is the overview of
 * the four sections and twelve task types, /toefl/:task lists its practice sets
 * and /toefl/:task?set=<id> plays one. All content is original.
 */
import { useMemo } from 'react';
import { ExamProgress } from '@/features/examkit/ExamProgress';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useProgress } from '@/store/progress';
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
  const task = toeflTask(taskId);
  if (!task) return <NotFound />;
  return <TaskScreen key={task.id} task={task} />;
}

// ------------------------------------------------------------------ hub --

function Hub() {
  const best = useToeflBest();
  const reduce = useReducedMotion();
  const scored = [...best.values()].filter((v): v is number => v !== null);
  const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
  const band = avg !== null ? bandOf(avg) : null;

  return (
    <Page title="TOEFL iBT" subtitle="Preparación con el formato vigente desde enero de 2026: cuatro secciones, doce tipos de tarea y bandas de 1 a 6. Todo el material es original de ECYR English." eyebrow="International Exams" wide>
      <Card className="relative mb-6 overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -left-10 h-64 w-64 rounded-full opacity-35 blur-3xl" style={{ background: 'var(--teal)' }} aria-hidden />
        <div className="pointer-events-none absolute -right-10 -bottom-24 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: 'var(--indigo)' }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink('var(--teal)') }}>
              Cómo es el examen
            </p>
            <p className="mt-1 text-[16px] leading-relaxed">
              Unas dos horas. Lectura y escucha se adaptan a tu nivel: la segunda parte de cada sección sale más fácil o más difícil según cómo te vaya en la primera. Cada sección da una banda de 1 a 6 y la nota final es su promedio (6 ≈ C2, 5 ≈ C1, 4 ≈ B2, 3 ≈ B1).
            </p>
          </div>
          <div className="flex gap-3">
            <Stat label="Prácticas hechas" value={String(best.size)} />
            <Stat label="Banda estimada" value={band !== null ? band.toFixed(1).replace('.0', '') : '–'} sub={band !== null ? `≈ ${cefrOfBand(band)}` : 'haz una práctica'} />
          </div>
        </div>
      </Card>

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
      <section className="mt-9">
        <ExamProgress exam="toefl" color="var(--indigo)" note="Bandas de 1 a 6 como en el formato de 2026. Escritura y habla se califican con el examinador IA." />
      </section>
      <p className="text-label-3 mt-8 px-1 text-[13px] leading-relaxed">
        TOEFL e iBT son marcas de ETS. Esta sección no está afiliada a ETS: los textos, audios y preguntas son originales y las bandas son una estimación para practicar. ¿Buscas IELTS?{' '}
        <Link to="/ielts" className="text-ink-blue font-semibold">
          Abre el simulador IELTS
        </Link>
        .
      </p>
    </Page>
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
      <Page key={ref.id} back={{ to: `/toefl/${task.id}`, label: task.title }} eyebrow={`TOEFL · ${sec.title}`} title={task.title} wide>
        <Player id={task.id} data={data} index={current} range={ref.range} base={base} />
      </Page>
    );
  }

  return (
    <Page back={{ to: '/toefl', label: 'TOEFL' }} eyebrow={`TOEFL · ${sec.title}`} title={task.title} subtitle={task.what_es} wide>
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
