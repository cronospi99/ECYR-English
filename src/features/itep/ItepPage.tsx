/**
 * Simulador iTEP (iTEP Academic): /itep is the hub (full practice tests,
 * practice by part, progress and the 0–6 scale), /itep/:task lists a part's practice sets,
 * /itep/:task?set=<id> plays one and /itep/mock?test=<n> runs a full timed test.
 */
import { useMemo } from 'react';
import { SimulatorHub } from '@/features/examkit/SimulatorHub';
import { SectionHead } from '@/features/examkit/ui';
import { useExamHistory } from '@/store/examHistory';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { CheckCircle2, ChevronRight, Clock, Timer } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useProgress } from '@/store/progress';
import { ITEP_LEVELS, ITEP_MOCKS, ITEP_SECTIONS, ITEP_TASKS, itepCefr, itepScore, itepSection, itepSets, itepTask, loadItep, type ItepSection, type ItepTask } from '@/content/itep';
import { deep, ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import type { ItepRun } from './players';
import { ItepPlayer } from './ItepPlayer';
import { MockTest } from './MockTest';

/** Best score per "itep:<task>:<set>" ref (null = done without a score). */
export function useItepBest() {
  const activity = useProgress((s) => s.activity);
  return useMemo(() => {
    const m = new Map<string, number | null>();
    for (const a of activity) {
      if (!a.ref?.startsWith('itep:')) continue;
      const prev = m.get(a.ref);
      const sc = typeof a.score === 'number' ? a.score : null;
      if (prev === undefined || (sc !== null && (prev === null || sc > prev))) m.set(a.ref, sc);
    }
    return m;
  }, [activity]);
}

const show = (n: number) => n.toFixed(1);

export default function ItepPage() {
  const { task: taskId } = useParams();
  if (!taskId) return <Hub />;
  if (taskId === 'mock') return <MockTest />;
  const task = itepTask(taskId);
  if (!task) return <NotFound />;
  return <TaskScreen key={task.id} task={task} />;
}

// ------------------------------------------------------------------ hub --

function Hub() {
  const best = useItepBest();
  const reduce = useReducedMotion();
  const entries = useExamHistory((s) => s.entries);
  const mine = entries.filter((e) => e.exam === 'itep');
  const practice = [...best.entries()].filter(([r]) => !r.startsWith('itep:mock:'));
  const scored = practice.map(([, v]) => v).filter((v): v is number => v !== null);
  const avg = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  const est = avg !== null ? itepScore(avg) : null;
  const mocksDone = Array.from({ length: ITEP_MOCKS }, (_, i) => best.has(`itep:mock:test-${i + 1}`)).filter(Boolean).length;
  const lastBy = (id: ItepSection) => {
    const e = mine.find((x) => (x.kind === 'mock' && x.sections?.[id] !== undefined) || (x.kind === id && x.skill === id));
    if (!e) return undefined;
    const v = e.kind === 'mock' ? e.sections![id]! : Number(e.score);
    return Number.isFinite(v) ? `Último: ${show(v)} de 6` : undefined;
  };

  const mocks = (
    <section className="mb-8">
      <SectionHead icon="🏁" title="Full practice test" sub="Simulacro completo · 80 min · con reloj por sección" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: ITEP_MOCKS }, (_, i) => {
          const b = best.get(`itep:mock:test-${i + 1}`);
          return (
            <motion.div key={i} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link to={`/itep/mock?test=${i + 1}`} className="block h-full">
                <Card className="relative flex h-full items-center gap-3.5 overflow-hidden p-4 transition-transform active:scale-[0.99]">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[18px] font-bold text-white"
                    style={{
                      background: `linear-gradient(145deg, var(--orange), ${deep('var(--orange)', 55)})`,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">Practice Test {i + 1}</span>
                    <span className="text-label-2 mt-0.5 flex items-center gap-1 text-[13px]">
                      {b === undefined ? (
                        <>
                          <Timer size={12} /> 5 secciones
                        </>
                      ) : b === null ? (
                        'Hecho'
                      ) : (
                        `Mejor: ${show(itepScore(b))} de 6 · ${itepCefr(itepScore(b))}`
                      )}
                    </span>
                  </span>
                  {b !== undefined ? <CheckCircle2 size={20} className="text-ink-green shrink-0" /> : <ChevronRight size={18} className="text-label-3 shrink-0" />}
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );

  const practiceTab = (
    <div className="space-y-7">
      {ITEP_SECTIONS.map((sec, si) => {
        const tasks = ITEP_TASKS.filter((t) => t.section === sec.id);
        return (
          <section key={sec.id}>
            <div className="mb-2.5 flex items-baseline gap-2 px-1">
              <h2 className="text-[21px] font-bold">
                <span aria-hidden>{sec.icon}</span> {sec.title}
              </h2>
              <span className="text-label-2 text-[14px]">
                {sec.es} · {sec.minutes} min · {sec.items}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tasks.map((t, i) => {
                const done = [...best.keys()].filter((r) => r.startsWith(`itep:${t.id}:`)).length;
                return (
                  <motion.div
                    key={t.id}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: Math.min(0.5, si * 0.06 + i * 0.04),
                      duration: 0.3,
                    }}
                  >
                    <Link to={`/itep/${t.id}`} className="block h-full">
                      <Card className="flex h-full items-start gap-3.5 p-4 transition-transform active:scale-[0.99]">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[24px]" style={{ background: tint(sec.color, 15) }} aria-hidden>
                          {t.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(sec.color) }}>
                            {t.part}
                          </span>
                          <span className="block text-[16px] leading-snug font-semibold">{t.title}</span>
                          <span className="text-label-2 mt-0.5 block text-[13.5px] leading-snug">{t.what_es}</span>
                          <span className="mt-1.5 flex items-center gap-3 text-[12.5px] font-semibold" style={{ color: ink(sec.color) }}>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} /> {t.minutes} min
                            </span>
                            {done > 0 && (
                              <span className="text-ink-green inline-flex items-center gap-1">
                                <CheckCircle2 size={12} /> {done} hecha
                                {done === 1 ? '' : 's'}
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
      <SectionHead icon="📊" title="Niveles iTEP y MCER" sub="Cada habilidad va de 0 a 6; el puntaje final es su promedio" />
      <Card className="overflow-hidden">
        <table className="w-full text-left text-[14.5px]">
          <thead>
            <tr className="text-label-2 text-[12.5px] tracking-wide uppercase">
              <th className="px-4 py-2.5 font-semibold">Puntaje</th>
              <th className="px-4 py-2.5 font-semibold">MCER</th>
              <th className="px-4 py-2.5 font-semibold">Nivel</th>
            </tr>
          </thead>
          <tbody>
            {ITEP_LEVELS.map((l, i) => (
              <tr key={l.cefr} className="border-separator border-t">
                <td className="px-4 py-2.5 font-semibold tabular-nums">{l.score}</td>
                <td className="px-4 py-2.5">
                  <span className="rounded-full px-2.5 py-0.5 text-[13px] font-bold text-white" style={{ background: deep('var(--orange)', 40 + i * 6) }}>
                    {l.cefr}
                  </span>
                </td>
                <td className="text-label-2 px-4 py-2.5">{l.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );

  return (
    <SimulatorHub
      exam="itep"
      name="iTEP"
      color="var(--orange)"
      accent="var(--indigo)"
      subtitle="Preparación con el formato del examen: cinco habilidades en unos 80 minutos y un puntaje de 0 a 6 en cada una. Todo el material es original de ECYR English."
      about={
        <p>
          Se presenta en computador, en este orden: Grammar, Listening, Reading, Writing y Speaking. Cada sección tiene su propio reloj y no se puede volver atrás. Gramática, escucha y lectura se califican solas; la escritura y el habla las califican
          evaluadores entrenados con una rúbrica. El puntaje final es el promedio de las habilidades.
        </p>
      }
      stats={
        <>
          <Stat label="Prácticas hechas" value={String(practice.length)} />
          <Stat label="Puntaje estimado" value={est !== null ? show(est) : '–'} sub={est !== null ? `de 6 · ≈ ${itepCefr(est)}` : 'haz una práctica'} />
          <Stat label="Simulacros" value={`${mocksDone}/${ITEP_MOCKS}`} />
        </>
      }
      components={ITEP_SECTIONS.map((x) => ({
        id: x.id,
        icon: x.icon,
        title: x.title,
        color: x.color,
        meta: `${x.minutes} min · ${x.items}`,
        last: lastBy(x.id),
      }))}
      mocks={mocks}
      practice={practiceTab}
      scale={scale}
      progressNote="Puntajes en la escala iTEP de 0 a 6. Las prácticas sueltas son una aproximación con una sola parte."
      legal={
        <>
          iTEP es una marca de iTEP International. Esta sección no está afiliada a iTEP: los textos, audios y preguntas son originales y los puntajes son una estimación para practicar. Formato según el folleto oficial de iTEP Academic.{' '}
          <Link to="/international" className="text-ink-blue font-semibold">
            Compara IELTS, TOEFL, iTEP, Linguaskill y GEP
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

function TaskScreen({ task }: { task: ItepTask }) {
  const [params] = useSearchParams();
  const sec = itepSection(task.section);
  const { data, error } = useAsync(() => loadItep(task.id) as Promise<unknown[]>, [task.id]);
  const best = useItepBest();
  const sets = useMemo(() => (data ? itepSets(task.id, data) : []), [data, task.id]);
  const setId = params.get('set');
  const current = sets.findIndex((s) => s.id === setId);
  const reduce = useReducedMotion();

  if (error) return <LoadError />;
  if (!data) return <PageLoader />;

  if (setId) {
    const ref = sets[current];
    if (!ref) return <NotFound />;
    const nextRef = sets[current + 1];
    const run: ItepRun = {
      color: sec.color,
      practice: {
        task,
        setId: ref.id,
        setTitle: ref.title,
        next: nextRef ? `/itep/${task.id}?set=${nextRef.id}` : undefined,
      },
    };
    return (
      <Page key={ref.id} back={{ to: `/itep/${task.id}`, label: task.title }} eyebrow={`Simulador iTEP · ${sec.title} · ${task.part}`} title={task.title} wide>
        <div className="mb-4 flex items-start gap-3 rounded-[18px] p-3.5" style={{ background: tint(sec.color, 9) }}>
          <span className="text-[26px] leading-none" aria-hidden>
            {task.icon}
          </span>
          <p className="text-label-2 min-w-[200px] flex-1 text-[14.5px] leading-relaxed">{task.how_es}</p>
        </div>
        <ItepPlayer id={task.id} items={data.slice(ref.range[0], ref.range[1])} run={run} />
      </Page>
    );
  }

  return (
    <Page back={{ to: '/itep?tab=practica', label: 'Simulador iTEP' }} eyebrow={`Simulador iTEP · ${sec.title} · ${task.part}`} title={task.title} subtitle={task.what_es} wide>
      <div className="mb-5 flex items-start gap-3 rounded-[18px] p-4" style={{ background: tint(sec.color, 9) }}>
        <span className="text-[28px] leading-none" aria-hidden>
          {task.icon}
        </span>
        <p className="text-label-2 text-[15px] leading-relaxed">{task.how_es}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sets.map((s, i) => {
          const b = best.get(`itep:${task.id}:${s.id}`);
          return (
            <motion.div key={s.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(0.4, i * 0.03) }}>
              <Link to={`/itep/${task.id}?set=${s.id}`} className="block h-full">
                <Card className="flex h-full items-center gap-3.5 p-4 transition-transform active:scale-[0.99]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white" style={{ background: deep(sec.color, 66) }}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[15.5px] leading-snug font-semibold">{s.title}</span>
                    <span className="text-label-2 mt-0.5 block text-[13px]">{b === undefined ? `${task.minutes} min` : b === null ? 'Hecha' : `Mejor: ${b}% · ${show(itepScore(b))} de 6`}</span>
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
