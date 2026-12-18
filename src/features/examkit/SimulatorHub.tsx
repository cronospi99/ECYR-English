/**
 * The front page shared by the exam simulators, built like the IELTS
 * Simulator: a hero with the exam at a glance, then tabs for the full mock
 * tests, practice by part, progress and the scale. The tab lives in the URL
 * (?tab=), so the back button and shared links keep it.
 */
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Segmented';
import type { HistoryExam } from '@/store/examHistory';
import { ink, tint } from '@/lib/color';
import { ExamProgress } from './ExamProgress';
import { SectionHead } from './ui';

export type SimTab = 'inicio' | 'practica' | 'progreso' | 'escala';

export interface SimComponent {
  id: string;
  icon: string;
  title: string;
  color: string;
  /** "35 min · 4 partes" */
  meta: string;
  /** Last result, e.g. "Último: 38/50 · B2". */
  last?: string;
}

export function SimulatorHub({
  exam,
  name,
  color,
  accent = 'var(--indigo)',
  subtitle,
  about,
  stats,
  components,
  mocks,
  practice,
  scale,
  progressNote,
  legal,
  back,
}: {
  exam: HistoryExam;
  /** "APTIS", "TOEFL iBT"… The page title is "Simulador {name}". */
  name: string;
  color: string;
  accent?: string;
  subtitle: string;
  /** "Cómo es el examen" text. */
  about: ReactNode;
  stats?: ReactNode;
  components: SimComponent[];
  /** Full tests (and section tests) tab. */
  mocks: ReactNode;
  practice: ReactNode;
  scale: ReactNode;
  progressNote?: string;
  legal: ReactNode;
  back?: { to: string; label: string };
}) {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: SimTab = raw === 'practica' || raw === 'progreso' || raw === 'escala' ? raw : 'inicio';
  const setTab = (t: SimTab) => setParams(t === 'inicio' ? {} : { tab: t }, { replace: true });

  return (
    <Page eyebrow="International Exams" title={`Simulador ${name}`} subtitle={subtitle} back={back} wide>
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -left-10 h-64 w-64 rounded-full opacity-35 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="pointer-events-none absolute -right-10 -bottom-24 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: accent }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              Cómo es el examen
            </p>
            <div className="mt-1 text-[16px] leading-relaxed">{about}</div>
          </div>
          {stats && <div className="flex flex-wrap gap-3">{stats}</div>}
        </div>
        <div className={`relative mt-5 grid grid-cols-2 gap-1.5 ${components.length === 5 ? 'sm:grid-cols-5' : components.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
          {components.map((m) => (
            <div key={m.id} className="min-w-0 rounded-[12px] px-3 py-2.5" style={{ background: tint(m.color, 13) }}>
              <p className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: ink(m.color) }}>
                <span aria-hidden>{m.icon}</span> {m.title}
              </p>
              <p className="text-label-2 text-[12px] tabular-nums">{m.meta}</p>
              <p className="mt-1 truncate text-[12.5px] font-semibold">{m.last ?? 'Sin intentos'}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="material sticky top-[calc(3rem+env(safe-area-inset-top))] z-20 -mx-4 mb-5 px-4 py-2 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <Segmented
          className="w-full max-w-[560px]"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'inicio', label: 'Simulacros' },
            { value: 'practica', label: 'Práctica' },
            { value: 'progreso', label: 'Progreso' },
            { value: 'escala', label: 'Escala' },
          ]}
        />
      </div>

      {tab === 'inicio' && mocks}
      {tab === 'practica' && practice}
      {tab === 'progreso' && (
        <section>
          <SectionHead icon="📈" title="Tu progreso" sub="Cada simulacro, sección y práctica queda en tu historial" />
          <ExamProgress exam={exam} color={color} note={progressNote} />
        </section>
      )}
      {tab === 'escala' && <section>{scale}</section>}

      <div className="text-label-3 mt-9 px-1 text-[12.5px] leading-relaxed">{legal}</div>
    </Page>
  );
}
