/**
 * Simulador GEP (GEP English Exams by Global Language Training, accredited by
 * Colombia's Ministry of Education). /gep is the hub, /gep/<level> a
 * level's practice test by section, /gep/<level>/<section> plays a section,
 * /gep/<level>/exam the standard exam and /gep/<level>/extended the extended
 * one. Each level has two practice tests: Examen 1 (the default, routes as
 * they always were) and Examen 2 (?test=2 on any of those routes). Every text
 * and recording is original to ECYR English.
 */
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Award, CheckCircle2, Clock } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { GEP_BANDS, GEP_LEVELS, GEP_SECTIONS, GEP_TESTS, gepBand, gepName, gepPath, gepRef, gepSection, isGepLevel, loadGep, parseGepTest, type GepLevel, type GepTest, type GepTestNo } from '@/content/gep';
import { useExamHistory } from '@/store/examHistory';
import { SimulatorHub } from '@/features/examkit/SimulatorHub';
import { ObjectiveRun } from '@/features/examkit/ObjectiveRun';
import { LevelPicker, Rise, ScoreRing, SectionHead, Stat, TileLink, asCefr, recordAttempt, useBest } from '@/features/examkit/ui';
import { deep, ink, tint } from '@/lib/color';
import NotFound from '../NotFound';
import { sectionBlocks } from './convert';
import { GepSpeaking, GepWritingPart } from './Productive';
import { GepExam } from './GepExam';

export const BRAND = 'var(--green)';

export default function GepPage() {
  const { level: lv, part } = useParams();
  const [params] = useSearchParams();
  const n = parseGepTest(params.get('test'));
  if (!lv) return <Hub />;
  if (!isGepLevel(lv)) return <NotFound />;
  const level = lv.toUpperCase() as GepLevel;
  return <LevelLoader key={`${level}-${n}`} level={level} n={n} part={part} />;
}

function LevelLoader({ level, n, part }: { level: GepLevel; n: GepTestNo; part?: string }) {
  const { data: test, error } = useAsync(() => loadGep(level, n), [level, n]);
  const back = { to: '/gep', label: 'Simulador GEP' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!test) return <Page back={back}><PageLoader /></Page>;
  if (!part) return <LevelHub test={test} n={n} />;
  if (part === 'exam' || part === 'extended') return <GepExam key={part} test={test} n={n} extended={part === 'extended'} />;
  if (part === 'writing-1' || part === 'writing-2') return <GepWritingPart key={part} test={test} n={n} task={part === 'writing-1' ? 0 : 1} />;
  if (part === 'speaking') return <GepSpeaking test={test} n={n} />;
  const sec = gepSection(part);
  if (!sec || !sec.standard) return <NotFound />;
  return <SectionRun key={part} test={test} n={n} section={sec.id as 'listening' | 'reading' | 'language'} />;
}

/** Refs of one practice test at one level (Examen 1's refs have no "t1:", so Examen 2's are left out by hand). */
const refsOf = (keys: Iterable<string>, l: GepLevel, n: GepTestNo) => {
  const pre = gepRef(l, '', n);
  const t2 = gepRef(l, '', 2);
  return [...keys].filter((r) => r.startsWith(pre) && (n !== 1 || !r.startsWith(t2)));
};

/** Examen 1 and Examen 2 of one level: the standard and extended full tests, each with its best score. */
function MockTiles({ level, n, best, i0 = 0 }: { level: GepLevel; n: GepTestNo; best: Map<string, number | null>; i0?: number }) {
  const b = (part: string) => best.get(gepRef(level, part, n));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Rise i={i0}>
        <TileLink
          big
          to={gepPath(level, n, 'exam')}
          icon={<Award size={26} />}
          eyebrow={`Examen ${n} · versión estándar`}
          title={`GEP ${level} · Listening, Reading y Language Use`}
          text="100 preguntas · 100 minutos · puntaje de 0 a 100 por sección"
          color={BRAND}
          done={b('exam') !== undefined}
          foot={
            b('exam') != null ? (
              <span className="text-ink-green">Mejor: {b('exam')}/100 · {gepBand(b('exam')!).es}</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> 100 min
              </span>
            )
          }
        />
      </Rise>
      <Rise i={i0 + 1}>
        <TileLink
          big
          to={gepPath(level, n, 'extended')}
          icon={<Award size={26} />}
          eyebrow={`Examen ${n} · versión extendida`}
          title={`GEP ${level} · las cinco habilidades`}
          text="Lo anterior más Writing (2 tareas) y Speaking (3 partes) con examinador IA"
          color="var(--teal)"
          done={b('extended') !== undefined}
          foot={
            b('extended') != null ? (
              <span className="text-ink-green">Mejor: {b('extended')}/100 · {gepBand(b('extended')!).es}</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> ≈ 150 min
              </span>
            )
          }
        />
      </Rise>
    </div>
  );
}

/** "Examen 2" header over its tiles, with how far the learner has got in it. */
function TestHead({ level, n, best }: { level: GepLevel; n: GepTestNo; best: Map<string, number | null> }) {
  const done = refsOf(best.keys(), level, n).length;
  return (
    <div className="mb-2 flex items-center gap-2 px-1">
      <span className="flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[13px] font-bold text-white" style={{ background: `linear-gradient(145deg, ${BRAND}, ${deep(BRAND, 55)})` }}>
        {n}
      </span>
      <p className="text-[16px] font-semibold">Examen {n}</p>
      <p className="text-label-2 text-[13px]">{done ? `${done} actividad${done === 1 ? '' : 'es'} hecha${done === 1 ? '' : 's'}` : 'Sin intentos'}</p>
    </div>
  );
}

// ------------------------------------------------------------------ hub --

function Hub() {
  const entries = useExamHistory((s) => s.entries);
  const mine = entries.filter((e) => e.exam === 'gep');
  const nav = useNavigate();
  const best = useBest('gep:');
  const lastMock = mine.find((e) => e.kind === 'mock');
  const [pick, setPick] = useState<GepLevel>(() => GEP_LEVELS.find((l) => lastMock?.title.startsWith(`GEP ${l} `)) ?? 'B1');
  const lastBy = (id: string) => {
    const e = mine.find((x) => x.sections?.[id] !== undefined);
    return e ? `Último: ${e.sections![id]}/100` : undefined;
  };

  const mocks = (
    <section className="mb-8">
      <SectionHead icon="🏁" title="Examen completo" sub="Dos exámenes de práctica por nivel, con reloj por sección y resultado al final" />
      <div className="mb-4">
        <LevelPicker levels={GEP_LEVELS} value={pick} onChange={(v) => v !== 'all' && setPick(v)} color={BRAND} />
      </div>
      <div className="space-y-5">
        {GEP_TESTS.map((n, k) => (
          <div key={n}>
            <TestHead level={pick} n={n} best={best} />
            <MockTiles level={pick} n={n} best={best} i0={k * 2} />
          </div>
        ))}
      </div>
    </section>
  );

  const practice = (
    <section className="mb-8">
      <SectionHead icon="🎯" title="Elige tu nivel" sub="Cada nivel tiene dos exámenes de práctica completos" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {GEP_LEVELS.map((l, i) => {
          const last = mine.find((e) => e.title.startsWith(`GEP ${l} `) && e.kind === 'mock');
          const done = GEP_TESTS.map((n) => refsOf(best.keys(), l, n).length);
          return (
            <Rise key={l} i={i}>
              <button type="button" onClick={() => nav(`/gep/${l.toLowerCase()}`)} className="block h-full w-full text-left">
                <Card className="relative h-full overflow-hidden p-4 transition-transform active:scale-[0.98]">
                  <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-25 blur-2xl" style={{ background: BRAND }} aria-hidden />
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-[14px] text-[18px] font-bold text-white" style={{ background: `linear-gradient(145deg, ${BRAND}, ${deep(BRAND, 55)})` }}>
                    {l}
                  </span>
                  <p className="relative mt-2.5 text-[16px] font-semibold">GEP {l}</p>
                  <p className="text-label-2 relative text-[13px]">{last ? `Último: ${last.score} · ${gepBand(last.pct).es}` : 'Sin intentos'}</p>
                  <div className="relative mt-2 flex gap-1.5">
                    {GEP_TESTS.map((n, k) => (
                      <span key={n} className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums" style={{ background: done[k] ? tint(BRAND, 16) : tint('var(--gray)', 14), color: done[k] ? ink(BRAND) : undefined }}>
                        Ex. {n}{done[k] ? ` · ${done[k]}` : ''}
                      </span>
                    ))}
                  </div>
                </Card>
              </button>
            </Rise>
          );
        })}
      </div>
    </section>
  );

  return (
    <SimulatorHub
      exam="gep"
      name="GEP"
      color={BRAND}
      accent="var(--blue)"
      subtitle="Preparación para los exámenes por nivel de Global Language Training, avalados por el Ministerio de Educación de Colombia: 100 preguntas en 100 minutos y, en la versión extendida, Writing y Speaking. Todo el material es original de ECYR English."
      about={
        <p>
          A diferencia de otros exámenes, en GEP <b>eliges el nivel</b> que vas a presentar (A1 a C1) y el examen te dice si lo alcanzas. La versión estándar evalúa Listening, Reading y Language Use, cada uno de 0 a 100. La extendida suma Writing y Speaking. Con 70 o más apruebas; con 80, mérito; con 90, distinción.
        </p>
      }
      stats={
        <>
          <Stat label="Secciones" value={String(best.size)} sub="practicadas" />
          <Stat label="Intentos" value={String(mine.length)} sub="en tu historial" />
        </>
      }
      components={GEP_SECTIONS.map((s) => ({ id: s.id, icon: s.icon, title: s.title, color: s.color, meta: s.standard ? `${s.items} · ${s.minutes} min` : 'Extendido', last: lastBy(s.id) }))}
      mocks={mocks}
      practice={practice}
      scale={<Bands />}
      progressNote="Puntajes de 0 a 100 por sección, como en GEP."
      legal="El reparto de preguntas por sección no es público. Este simulador usa 25 de Listening, 25 de Reading y 50 de Language Use (100 en total, en 100 minutos), y califica Writing y Speaking con descriptores del MCER para el nivel elegido. GEP English Exams es una marca de Global Language Training; ECYR English no está afiliado y los puntajes son estimaciones de práctica."
    />
  );
}

function Bands() {
  return (
    <section>
      <SectionHead icon="🏅" title="Resultados" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {GEP_BANDS.map((b) => (
          <Card key={b.label} className="p-4">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(b.color) }}>
              {b.label}
            </p>
            <p className="text-[22px] font-bold tabular-nums">{b.min === 0 ? '69 o menos' : b.min === 90 ? '90 a 100' : `${b.min} a ${b.min + 9}`}</p>
            <p className="text-label-2 text-[13.5px]">{b.es}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------- level hub --

function LevelHub({ test, n }: { test: GepTest; n: GepTestNo }) {
  const l = test.level;
  const nav = useNavigate();
  const best = useBest(`gep:${l.toLowerCase()}:`);
  const b = (part: string) => best.get(gepRef(l, part, n));
  return (
    <Page eyebrow="Simulador GEP" title={`GEP ${l}`} subtitle={`${test.title}. Practica cada sección por separado o haz el examen completo con reloj.`} back={{ to: '/gep', label: 'Simulador GEP' }} wide>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <LevelPicker levels={GEP_LEVELS} value={l} onChange={(v) => v !== 'all' && nav(gepPath(v, n))} color={BRAND} />
        <Segmented
          className="w-full max-w-[280px] sm:ml-auto"
          value={String(n) as '1' | '2'}
          onChange={(v) => nav(gepPath(l, parseGepTest(v)), { replace: true })}
          options={GEP_TESTS.map((t) => ({ value: String(t) as '1' | '2', label: `Examen ${t}${refsOf(best.keys(), l, t).length ? ' ✓' : ''}` }))}
        />
      </div>
      <section className="mb-8">
        <SectionHead icon="🏁" title="Examen completo" sub={`Examen ${n} de ${GEP_TESTS.length} · con reloj por sección y resultado al final`} />
        <MockTiles level={l} n={n} best={best} />
      </section>

      <section>
        <SectionHead icon="🧭" title="Práctica por sección" sub={`Examen ${n} · cada sección con su reloj y explicaciones al final`} />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {GEP_SECTIONS.filter((s) => s.standard).map((s, i) => {
            const v = b(s.id);
            return (
              <Rise key={s.id} i={i + 2}>
                <TileLink to={gepPath(l, n, s.id)} icon={s.icon} eyebrow={s.es} title={s.title} text={`${s.items} · ${s.minutes} min`} color={s.color} done={v !== undefined} foot={v != null ? <span className="text-ink-green inline-flex items-center gap-1"><CheckCircle2 size={12} /> Mejor: {v}/100 · {gepBand(v).es}</span> : 'Sin hacer'} />
              </Rise>
            );
          })}
          {test.writing.map((w, i) => (
            <Rise key={w.id} i={i + 5}>
              <TileLink to={gepPath(l, n, `writing-${i + 1}`)} icon="✍️" eyebrow={`Writing · tarea ${i + 1}`} title={w.title} text={`${w.genre} · ${w.minWords}–${w.maxWords} palabras · ${w.minutes} min`} color="var(--orange)" done={b(`writing-${i + 1}`) !== undefined} foot="Con examinador IA" />
            </Rise>
          ))}
          <Rise i={7}>
            <TileLink to={gepPath(l, n, 'speaking')} icon="🎙️" eyebrow="Speaking" title="Las tres partes" text={test.speaking.map((p) => p.title).join(' · ')} color="var(--pink)" done={b('speaking') !== undefined} foot="Grabado · con examinador IA" />
          </Rise>
        </div>
      </section>
    </Page>
  );
}

// ------------------------------------------------------------- section --

function SectionRun({ test, n, section }: { test: GepTest; n: GepTestNo; section: 'listening' | 'reading' | 'language' }) {
  const sec = gepSection(section)!;
  const blocks = useMemo(() => sectionBlocks(test, section), [test, section]);
  const [round, setRound] = useState(0);
  const [timed, setTimed] = useState(true);
  const [started, setStarted] = useState(false);
  const l = test.level;
  const back = { to: gepPath(l, n), label: gepName(l, n) };

  if (!started)
    return (
      <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · ${sec.es}`} title={sec.title} back={back}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: sec.color }} aria-hidden />
          <div className="relative space-y-3 text-[15.5px] leading-relaxed">
            <p>
              <b>{sec.items}</b> de nivel {l}. {section === 'listening' ? 'Cada grabación se escucha dos veces; lee las preguntas antes de reproducirla.' : section === 'reading' ? 'Primero textos cortos, luego textos para leer en detalle y al final un texto extenso.' : 'Gramática en oraciones, vocabulario y textos para completar.'}
            </p>
            <label className="flex items-center gap-3">
              <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="h-5 w-5 accent-[var(--green)]" />
              <span>Con reloj de {sec.minutes} minutos, como en el examen</span>
            </label>
            <Button size="lg" className="mt-1 text-white" style={{ background: `linear-gradient(145deg, ${sec.color}, ${deep(sec.color, 60)})` }} onClick={() => setStarted(true)}>
              Empezar
            </Button>
          </div>
        </Card>
      </Page>
    );

  return (
    <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · ${sec.es}`} title={sec.title} back={back} wide>
      <ObjectiveRun
        key={round}
        blocks={blocks}
        color={sec.color}
        seconds={timed ? sec.minutes * 60 : undefined}
        submitLabel="Terminar la sección"
        onDone={(r) => {
          const score = Math.round(r.pct * 100);
          recordAttempt({
            entry: { exam: 'gep', kind: 'section', skill: section, title: `${gepName(l, n)} · ${sec.title}`, pct: score, score: `${score}/100`, cefr: score >= 70 ? l : undefined, sections: { [section]: score } },
            xp: 10 + Math.round(r.correct / 2),
            skill: section === 'listening' ? 'listening' : section === 'reading' ? 'reading' : 'grammar',
            ref: gepRef(l, section, n),
            level: asCefr(l),
          });
        }}
        result={(r) => <SectionResult score={Math.round(r.pct * 100)} correct={r.correct} total={r.total} color={sec.color} level={l} title={sec.title} onRetry={() => setRound((n) => n + 1)} />}
      />
    </Page>
  );
}

export function SectionResult({ score, correct, total, color, level, title, onRetry }: { score: number; correct: number; total: number; color: string; level: GepLevel; title: string; onRetry?: () => void }) {
  const band = gepBand(score);
  return (
    <Card className="relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-35 blur-3xl" style={{ background: color }} aria-hidden />
      <div className="relative flex flex-wrap items-center gap-5">
        <ScoreRing pct={score} value={String(score)} label="de 100" color={color} />
        <div className="min-w-[220px] flex-1">
          <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(band.color) }}>
            {band.label} · {band.es}
          </p>
          <p className="text-[20px] font-bold">
            {title} {level}
          </p>
          <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
            {correct} de {total} correctas. {score >= 70 ? `Con este resultado alcanzas el nivel ${level} en esta sección.` : `Para aprobar ${level} necesitas 70. Revisa las explicaciones de abajo.`}
          </p>
          {onRetry && (
            <Button variant="tinted" size="sm" className="mt-3" onClick={onRetry}>
              Otra vez
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
