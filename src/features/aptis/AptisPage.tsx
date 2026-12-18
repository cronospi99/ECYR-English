/**
 * Simulador APTIS (British Council, APTIS General). /aptis is the hub: the
 * five components, six full mock tests, one-component tests with the official
 * clock, untimed practice by part, progress and the 0–50 scale with its
 * estimated CEFR levels. /aptis/mock-<n>[?only=<component>] runs a test and
 * /aptis/<part> opens the practice of one part. Every text, recording and
 * illustration is original to ECYR English.
 */
import { useParams, useSearchParams } from 'react-router-dom';
import { Clock, Layers, Lock, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Page } from '@/components/ui/Page';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useExamHistory } from '@/store/examHistory';
import {
  APTIS_COMPONENTS,
  APTIS_MOCKS,
  APTIS_PARTS,
  APTIS_SCALE,
  aptisPart,
  loadAptis,
  loadAptisMany,
  mocksAvailable,
  type AptisBank,
  type AptisComponent,
  type AptisFile,
} from '@/content/aptis';
import { SimulatorHub } from '@/features/examkit/SimulatorHub';
import { Rise, SectionHead, Stat, TileLink, useBest } from '@/features/examkit/ui';
import { ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import { AptisExam } from './AptisExam';
import { bankSize } from './convert';
import { ObjectivePractice, SpeakingPractice, WritingPractice } from './Practice';

const BRAND = 'var(--pink)';
const ALL: AptisFile[] = ['grammar', 'vocab', 'reading-sentences', 'reading-order', 'reading-opinions', 'reading-long', 'listening-info', 'listening-speakers', 'listening-opinions', 'listening-monologues', 'writing', 'speaking'];
const COMPS: AptisComponent[] = ['core', 'reading', 'listening', 'writing', 'speaking'];

export default function AptisPage() {
  const { part } = useParams();
  if (!part) return <Hub />;
  const mock = /^mock-(\d)$/.exec(part);
  if (mock) {
    const n = Number(mock[1]) - 1;
    if (n < 0 || n >= APTIS_MOCKS) return <NotFound />;
    return <ExamRoute n={n} />;
  }
  const p = aptisPart(part);
  if (!p) return <NotFound />;
  return <PracticeRoute key={p.id} id={p.id} />;
}

function useBank(files: AptisFile[]) {
  return useAsync(() => loadAptisMany(files) as Promise<Partial<AptisBank>>, [files.join()]);
}

function ExamRoute({ n }: { n: number }) {
  const [params] = useSearchParams();
  const raw = params.get('only');
  const only = COMPS.includes(raw as AptisComponent) ? (raw as AptisComponent) : undefined;
  const { data, error } = useBank(ALL);
  const back = { to: '/aptis', label: 'Simulador APTIS' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!data) return <Page back={back}><PageLoader /></Page>;
  if (n >= Math.max(1, mocksAvailable(data)) && !(only === 'writing' && data.writing?.[n]) && !(only === 'speaking' && data.speaking?.[n]))
    return (
      <Page eyebrow="Simulador APTIS" title={`Simulacro ${n + 1}`} back={back}>
        <Card className="p-6 text-center">
          <p className="text-[30px]" aria-hidden>
            🛠️
          </p>
          <p className="mt-1 text-[16px] font-semibold">Este simulacro todavía no está listo.</p>
          <p className="text-label-2 mt-1 text-[14px]">Estamos terminando sus preguntas. Mientras tanto, practica por partes.</p>
        </Card>
      </Page>
    );
  return <AptisExam key={`${n}-${only ?? 'full'}`} bank={data} n={n} only={only} />;
}

function PracticeRoute({ id }: { id: string }) {
  const p = aptisPart(id)!;
  const { data, error } = useAsync(() => loadAptis(p.file).then((d) => ({ [p.file]: d }) as Partial<AptisBank>), [p.file]);
  const back = { to: '/aptis?tab=practica', label: 'Simulador APTIS' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!data) return <Page back={back}><PageLoader /></Page>;
  if (p.component === 'writing') return <WritingPractice part={p} sets={data.writing ?? []} />;
  if (p.component === 'speaking') return <SpeakingPractice part={p} sets={data.speaking ?? []} />;
  return <ObjectivePractice part={p} bank={data} />;
}

// ------------------------------------------------------------ hub --

function Hub() {
  const { data, error } = useBank(ALL);
  const entries = useExamHistory((s) => s.entries);
  const mine = entries.filter((e) => e.exam === 'aptis');
  const best = useBest('aptis:');
  const avail = data ? mocksAvailable(data) : 0;
  const mocksDone = new Set([...best.keys()].filter((r) => /^aptis:mock:\d+:full$/.test(r))).size;
  const lastBy = (c: AptisComponent) => {
    const skill = c === 'core' ? 'language' : c;
    const e = mine.find((x) => x.kind !== 'practice' && (x.skill === skill || x.sections?.[c] !== undefined));
    if (!e) return undefined;
    const v = e.skill === skill ? e.score : `${e.sections![c]}/50`;
    return `Último: ${v}`;
  };

  const mocks = error ? (
    <LoadError />
  ) : !data ? (
    <PageLoader />
  ) : (
    <>
      <section className="mb-8">
        <SectionHead icon="🏁" title="Simulacros completos" sub="Los cinco componentes seguidos, con los tiempos oficiales: unas 2 horas y 40 minutos" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: APTIS_MOCKS }, (_, i) => {
            const ready = i < Math.max(avail, 0);
            const done = best.has(`aptis:mock:${i + 1}:full`);
            return (
              <Rise key={i} i={i}>
                <TileLink
                  big
                  to={`/aptis/mock-${i + 1}`}
                  icon={ready ? <span className="text-[22px] font-black">{i + 1}</span> : <Lock size={22} />}
                  eyebrow={ready ? 'Examen completo' : 'En preparación'}
                  title={`Simulacro ${i + 1}`}
                  text={ready ? 'Core, Reading, Listening, Writing y Speaking · resultado de 0 a 50 por componente y nivel MCER' : 'Sus preguntas se están terminando. Practica por partes mientras tanto.'}
                  color={ready ? BRAND : 'var(--gray)'}
                  done={done}
                  foot={
                    done ? (
                      <span className="text-ink-green">Hecho · mejor {Math.round((best.get(`aptis:mock:${i + 1}:full`) ?? 0) / 2)}/50</span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> 162 min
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
        <SectionHead icon="⏱️" title="Un componente con reloj" sub="Presenta solo una parte del examen con su tiempo oficial; se toma del siguiente simulacro que no hayas hecho" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {APTIS_COMPONENTS.map((c, i) => {
            const pool = c.id === 'writing' ? (data.writing?.length ?? 0) : c.id === 'speaking' ? (data.speaking?.length ?? 0) : avail;
            const max = Math.min(APTIS_MOCKS, pool);
            const k = max ? (Array.from({ length: max }, (_, j) => j).find((j) => !best.has(`aptis:mock:${j + 1}:${c.id}`)) ?? 0) : 0;
            return (
              <Rise key={c.id} i={i}>
                <TileLink
                  to={`/aptis/mock-${k + 1}?only=${c.id}`}
                  icon={c.icon}
                  eyebrow={c.es}
                  title={`${c.title} · ${c.minutes} min`}
                  text={c.items}
                  color={max ? c.color : 'var(--gray)'}
                  foot={max ? `Simulacro ${k + 1}` : 'En preparación'}
                />
              </Rise>
            );
          })}
        </div>
      </section>
    </>
  );

  const practice = error ? (
    <LoadError />
  ) : !data ? (
    <PageLoader />
  ) : (
    <div className="space-y-7">
      {APTIS_COMPONENTS.map((c, ci) => {
        const parts = APTIS_PARTS.filter((p) => p.component === c.id);
        return (
          <section key={c.id}>
            <SectionHead icon={c.icon} title={`${c.title} · práctica por partes`} sub={c.what_es} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {parts.map((p, i) => {
                const objective = c.id !== 'writing' && c.id !== 'speaking';
                const sets = objective ? Math.ceil(bankSize(p.id, data) / (p.perSet ?? 1)) : c.id === 'writing' ? (data.writing?.length ?? 0) : (data.speaking?.length ?? 0);
                const done = [...best.keys()].filter((r) => r.startsWith(`aptis:${p.id}`)).length;
                return (
                  <Rise key={p.id} i={ci * 2 + i}>
                    <TileLink
                      to={`/aptis/${p.id}`}
                      icon={p.icon}
                      eyebrow={p.label}
                      title={p.title}
                      text={p.what_es}
                      color={c.color}
                      done={done > 0}
                      foot={
                        <span className="inline-flex items-center gap-1">
                          {objective ? <Layers size={12} /> : <Sparkles size={12} />}
                          {sets ? `${sets} ${objective ? 'sets' : c.id === 'writing' ? 'clubes' : 'temas'}` : 'En preparación'}
                          {done > 0 && <span className="text-ink-green ml-1">· {done} hecho{done === 1 ? '' : 's'}</span>}
                        </span>
                      }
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
      <SectionHead icon="📊" title="Escala APTIS y MCER" sub="Cada componente da un puntaje de 0 a 50 y un nivel" />
      <Card className="overflow-hidden p-0">
        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-label-2 text-left text-[13px]">
              <th className="px-4 py-2.5 font-semibold">Puntaje de la habilidad</th>
              <th className="px-4 py-2.5 font-semibold">Nivel MCER estimado</th>
            </tr>
          </thead>
          <tbody>
            {APTIS_SCALE.map((s, i) => {
              const max = i === 0 ? 50 : APTIS_SCALE[i - 1]!.min - 1;
              return (
                <tr key={s.cefr} className="border-separator border-t">
                  <td className="px-4 py-2.5 font-semibold tabular-nums">
                    {s.min} a {max}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
                      {s.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(BRAND) }}>
            El papel del Core
          </p>
          <p className="mt-1 text-[15px] leading-relaxed">El Core (gramática y vocabulario) no da un nivel propio, pero cuenta: cuando tu promedio queda a uno o dos puntos de un corte, un Core alto te sube de nivel y uno bajo puede dejarte abajo.</p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(BRAND) }}>
            Nivel general
          </p>
          <p className="mt-1 text-[15px] leading-relaxed">Solo aparece si presentas las cuatro habilidades. El British Council no publica cortes fijos: los de esta tabla son estimaciones de práctica, no resultados oficiales.</p>
        </Card>
      </div>
    </>
  );

  return (
    <SimulatorHub
      exam="aptis"
      name="APTIS"
      color={BRAND}
      accent="var(--indigo)"
      subtitle="APTIS General del British Council, en computador: Core, Reading, Listening, Writing y Speaking con los tiempos oficiales. Cada componente da un puntaje de 0 a 50 y un nivel MCER. Todo el material es original de ECYR English."
      about={
        <p>
          Se presenta por componentes y se puede hacer completo o por partes. El <b>Core</b> de gramática y vocabulario es obligatorio; luego vienen las cuatro habilidades. Listening se escucha máximo dos veces, Writing tiene cuatro partes con un solo reloj y Speaking se graba con preguntas en pantalla e imágenes.
        </p>
      }
      stats={
        <>
          <Stat label="Simulacros" value={`${mocksDone}/${APTIS_MOCKS}`} />
          <Stat label="Intentos" value={String(mine.length)} sub="en tu historial" />
        </>
      }
      components={APTIS_COMPONENTS.map((c) => ({ id: c.id, icon: c.icon, title: c.title, color: c.color, meta: `${c.minutes} min`, last: lastBy(c.id) }))}
      mocks={mocks}
      practice={
        <>
          <Card className="mb-6 flex items-start gap-3 p-4 sm:p-5" style={{ background: tint(BRAND, 7) }}>
            <span className="text-[22px]" aria-hidden>
              🎯
            </span>
            <p className="text-[15px] leading-relaxed">Sin reloj y con explicaciones en español después de cada set. Writing y Speaking los corrige el examinador IA con los criterios de APTIS. Las imágenes de Speaking son ilustraciones de la app; en el examen real verás fotografías.</p>
          </Card>
          {practice}
        </>
      }
      scale={scale}
      progressNote="Puntajes de 0 a 50 por componente. El nivel MCER es una estimación."
      legal="APTIS es una marca del British Council. ECYR English no está afiliado al British Council; este simulador sigue el formato público del examen, sus puntajes y niveles son estimaciones de práctica, y todos los textos, audios e ilustraciones son originales."
    />
  );
}
