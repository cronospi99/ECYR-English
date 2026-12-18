/**
 * Simulador Linguaskill (Cambridge). /linguaskill is the hub: the full module
 * tests (adaptive Reading and Listening, Writing and Speaking), every task
 * type to practise by level, progress and the Cambridge English Scale. Every text and recording is original to ECYR English.
 */
import { useParams } from 'react-router-dom';
import { Clock, Sparkles, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useExamHistory } from '@/store/examHistory';
import { LS_MODULES, LS_SCALE, LS_TASKS, lsTask } from '@/content/linguaskill';
import { SimulatorHub } from '@/features/examkit/SimulatorHub';
import { Rise, SectionHead, Stat, TileLink, useBest } from '@/features/examkit/ui';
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

  const mocks = (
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
            <TileLink
              big
              to={t.to}
              icon={t.icon}
              eyebrow={t.m.title}
              title={`${t.m.title} test`}
              text={t.text}
              color={t.m.color}
              foot={
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> {t.m.minutes} min
                </span>
              }
            />
          </Rise>
        ))}
      </div>
    </section>
  );

  const practice = (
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
                    <TileLink
                      to={`/linguaskill/${t.id}`}
                      icon={t.icon}
                      eyebrow={m.title}
                      title={t.title}
                      text={t.what_es}
                      color={m.color}
                      done={done > 0}
                      foot={done > 0 ? <span className="text-ink-green">{done} hecha{done === 1 ? '' : 's'}</span> : m.id === 'reading' || m.id === 'listening' ? 'Por niveles A1–C1' : 'Con examinador IA'}
                    />
                  </Rise>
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
    </>
  );

  return (
    <SimulatorHub
      exam="linguaskill"
      name="Linguaskill"
      color={BRAND}
      accent="var(--indigo)"
      subtitle="Preparación con el formato del examen de Cambridge: Reading y Listening adaptativos, Writing con dos partes y Speaking grabado. Resultados en la escala Cambridge (82 a 180+). Todo el material es original de ECYR English."
      about={
        <p>
          Se presenta en computador y por módulos. Reading y Listening son <b>adaptativos</b>: cada respuesta decide qué tan difícil es la siguiente pregunta, así que no todos ven las mismas. Writing y Speaking los califican evaluadores con los criterios de Cambridge. Cada módulo da un puntaje en la escala Cambridge y un nivel MCER.
        </p>
      }
      stats={
        <>
          <Stat label="Prácticas" value={String(best.size)} />
          <Stat label="Intentos" value={String(mine.length)} sub="en tu historial" />
        </>
      }
      components={LS_MODULES.map((m) => {
        const last = lastBy(m.id);
        return { id: m.id, icon: m.icon, title: m.title, color: m.color, meta: `${m.minutes} min`, last: last ? `Último: ${last.score} · ${last.cefr ?? ''}` : 'Sin intentos' };
      })}
      mocks={mocks}
      practice={practice}
      scale={scale}
      progressNote="Puntajes en la escala Cambridge. Las prácticas por nivel muestran una equivalencia aproximada."
      legal="Linguaskill es una marca de Cambridge University Press & Assessment. ECYR English no está afiliado a Cambridge; este simulador sigue el formato público del examen y sus puntajes son estimaciones de práctica."
    />
  );
}
