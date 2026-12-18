/**
 * Linguaskill (Cambridge) preparation. /linguaskill is the overview: the four
 * modules, the adaptive Reading and Listening tests, the full Writing and
 * Speaking tests, every task type to practise by level, progress and the
 * Cambridge English Scale. Every text and recording is original to ECYR English.
 */
import { useParams } from 'react-router-dom';
import { Clock, Sparkles, TrendingUp } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { useExamHistory } from '@/store/examHistory';
import { LS_MODULES, LS_SCALE, LS_TASKS, lsTask } from '@/content/linguaskill';
import { ExamProgress } from '@/features/examkit/ExamProgress';
import { Rise, SectionHead, Stat, TileLink, useBest } from '@/features/examkit/ui';
import { ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import { AdaptiveTest } from './AdaptiveTest';
import { PracticeTask } from './Practice';
import { SpeakingPractice, WritingPractice, WritingTest } from './Productive';

const BRAND = 'var(--cyan)';

export default function LinguaskillPage() {
  const { task: id } = useParams();
  if (!id) return <Hub />;
  if (id === 'reading-test') return <AdaptiveTest key="r" module="reading" />;
  if (id === 'listening-test') return <AdaptiveTest key="l" module="listening" />;
  if (id === 'writing-test') return <WritingTest />;
  const task = lsTask(id);
  if (!task) return <NotFound />;
  if (task.module === 'writing') return <WritingPractice key={task.id} task={task} />;
  if (task.module === 'speaking') return <SpeakingPractice key={task.id} task={task} />;
  return <PracticeTask key={task.id} task={task} />;
}

function Hub() {
  const entries = useExamHistory((s) => s.entries);
  const best = useBest('linguaskill:');
  const mine = entries.filter((e) => e.exam === 'linguaskill');
  const lastBy = (skill: string) => mine.find((e) => e.skill === skill && (e.kind === 'mock' || e.kind === 'writing' || e.kind === 'speaking'));

  return (
    <Page
      eyebrow="International Exams"
      title="Linguaskill"
      subtitle="Preparación con el formato del examen de Cambridge: Reading y Listening adaptativos, Writing con dos partes y Speaking grabado. Resultados en la escala Cambridge (82 a 180+). Todo el material es original de ECYR English."
      wide
    >
      <Card className="relative mb-6 overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -left-10 h-64 w-64 rounded-full opacity-35 blur-3xl" style={{ background: BRAND }} aria-hidden />
        <div className="pointer-events-none absolute -right-10 -bottom-24 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: 'var(--indigo)' }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(BRAND) }}>
              Cómo es el examen
            </p>
            <p className="mt-1 text-[16px] leading-relaxed">
              Se presenta en computador y por módulos. Reading y Listening son <b>adaptativos</b>: cada respuesta decide qué tan difícil es la siguiente pregunta, así que no todos ven las mismas. Writing y Speaking los califican evaluadores con los criterios de Cambridge. Cada módulo da un puntaje en la escala Cambridge y un nivel MCER.
            </p>
          </div>
          <div className="flex gap-3">
            <Stat label="Prácticas" value={String(best.size)} />
            <Stat label="Intentos" value={String(mine.length)} sub="en tu historial" />
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {LS_MODULES.map((m) => {
            const last = lastBy(m.id);
            return (
              <div key={m.id} className="min-w-0 rounded-[12px] px-3 py-2.5" style={{ background: tint(m.color, 13) }}>
                <p className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: ink(m.color) }}>
                  <span aria-hidden>{m.icon}</span> {m.title}
                </p>
                <p className="text-label-2 text-[12px] tabular-nums">{m.minutes} min</p>
                <p className="mt-1 text-[12.5px] font-semibold">{last ? `Último: ${last.score} · ${last.cefr ?? ''}` : 'Sin intentos'}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <section className="mb-8">
        <SectionHead icon="🏁" title="Tests completos" sub="Como el día del examen, con reloj y resultado en la escala Cambridge" />
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {[
            { to: '/linguaskill/reading-test', m: LS_MODULES[0]!, text: 'Adaptativo · 10 bloques · 50 min', icon: <TrendingUp size={24} /> },
            { to: '/linguaskill/listening-test', m: LS_MODULES[1]!, text: 'Adaptativo · 8 bloques · 45 min', icon: <TrendingUp size={24} /> },
            { to: '/linguaskill/writing-test', m: LS_MODULES[2]!, text: 'Email + ensayo · 55 min · examinador IA', icon: <Sparkles size={24} /> },
            { to: '/linguaskill/speaking-test', m: LS_MODULES[3]!, text: '5 partes grabadas · ≈ 16 min · examinador IA', icon: <Sparkles size={24} /> },
          ].map((t, i) => (
            <Rise key={t.to} i={i}>
              <TileLink big to={t.to} icon={t.icon} eyebrow={t.m.title} title={`${t.m.title} test`} text={t.text} color={t.m.color} foot={<span className="inline-flex items-center gap-1"><Clock size={12} /> {t.m.minutes} min</span>} />
            </Rise>
          ))}
        </div>
      </section>

      <div className="space-y-7">
        {LS_MODULES.map((m, mi) => {
          const tasks = LS_TASKS.filter((t) => t.module === m.id && t.id !== 'speaking-test');
          return (
            <section key={m.id}>
              <SectionHead icon={m.icon} title={`${m.title} · práctica por tarea`} sub={m.what_es} />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {tasks.map((t, i) => {
                  const done = [...best.keys()].filter((r) => r.startsWith(`linguaskill:${t.id}:`)).length;
                  return (
                    <Rise key={t.id} i={mi * 2 + i}>
                      <TileLink to={`/linguaskill/${t.id}`} icon={t.icon} eyebrow={m.title} title={t.title} text={t.what_es} color={m.color} done={done > 0} foot={done > 0 ? <span className="text-ink-green">{done} hecha{done === 1 ? '' : 's'}</span> : m.id === 'reading' || m.id === 'listening' ? 'Por niveles A1–C1' : 'Con examinador IA'} />
                    </Rise>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-9">
        <SectionHead icon="📈" title="Tu progreso" />
        <ExamProgress exam="linguaskill" color={BRAND} note="Puntajes en la escala Cambridge. Las prácticas por nivel muestran una equivalencia aproximada." />
      </section>

      <section className="mt-9">
        <SectionHead icon="📊" title="Escala Cambridge y MCER" />
        <Card className="overflow-hidden p-0">
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-label-2 text-left text-[13px]">
                <th className="px-4 py-2.5 font-semibold">Puntaje</th>
                <th className="px-4 py-2.5 font-semibold">Nivel MCER</th>
              </tr>
            </thead>
            <tbody>
              {LS_SCALE.map((s) => (
                <tr key={s.cefr} className="border-separator border-t">
                  <td className="px-4 py-2.5 font-semibold tabular-nums">{s.min === 180 ? '180 o más' : `${s.min} a ${s.max}`}</td>
                  <td className="px-4 py-2.5">{s.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="text-label-3 mt-3 px-1 text-[12.5px] leading-relaxed">
          Linguaskill es una marca de Cambridge University Press &amp; Assessment. ECYR English no está afiliado a Cambridge; este simulador sigue el formato público del examen y sus puntajes son estimaciones de práctica.
        </p>
      </section>
    </Page>
  );
}
