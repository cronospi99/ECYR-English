/**
 * International Exams: one place for IELTS, TOEFL iBT, iTEP, Linguaskill, GEP
 * and APTIS. Each exam keeps its own simulator (/ielts, /toefl, /itep,
 * /linguaskill, /gep, /aptis);
 * this page compares them, shows the
 * learner's estimate in each and the CEFR equivalences.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowRight, Clock, Layers, Ruler } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { useProgress } from '@/store/progress';
import { readIelts } from '@/lib/ielts';
import { bandOf, cefrOfBand } from '@/content/toefl';
import { itepCefr, itepScore } from '@/content/itep';
import { useExamHistory } from '@/store/examHistory';
import { deep, ink, tint } from '@/lib/color';

interface Exam {
  id: 'ielts' | 'toefl' | 'itep' | 'linguaskill' | 'gep' | 'aptis';
  to: string;
  name: string;
  full: string;
  by: string;
  color: string;
  icon: string;
  pitch: string;
  time: string;
  parts: string;
  scale: string;
  cta: string;
}

const EXAMS: Exam[] = [
  {
    id: 'ielts',
    to: '/ielts',
    name: 'IELTS',
    full: 'IELTS Academic',
    by: 'British Council · IDP · Cambridge',
    color: 'var(--indigo)',
    icon: '🎓',
    pitch: 'Muy pedido para estudiar y migrar a Reino Unido, Australia, Canadá y Nueva Zelanda. El Speaking es una entrevista con un examinador.',
    time: '≈ 2 h 45 min',
    parts: 'Listening, Reading, Writing, Speaking',
    scale: 'Bandas de 0 a 9',
    cta: 'Abrir el simulador IELTS',
  },
  {
    id: 'toefl',
    to: '/toefl',
    name: 'TOEFL iBT',
    full: 'TOEFL iBT (formato 2026)',
    by: 'ETS',
    color: 'var(--teal)',
    icon: '🏅',
    pitch: 'El más común para universidades de Estados Unidos. Desde 2026 es más corto, se adapta a tu nivel y califica de 1 a 6.',
    time: '≈ 1 h 30 min de preguntas',
    parts: 'Reading, Listening, Writing, Speaking',
    scale: 'Bandas de 1 a 6',
    cta: 'Abrir el simulador TOEFL',
  },
  {
    id: 'itep',
    to: '/itep',
    name: 'iTEP',
    full: 'iTEP Academic',
    by: 'iTEP International',
    color: 'var(--orange)',
    icon: '🧭',
    pitch: 'El más corto de los tres y el único con una sección de gramática. Lo aceptan universidades y programas intensivos de inglés; confirma siempre con tu institución.',
    time: '≈ 80 min',
    parts: 'Grammar, Listening, Reading, Writing, Speaking',
    scale: 'De 0 a 6',
    cta: 'Abrir el simulador iTEP',
  },
  {
    id: 'linguaskill',
    to: '/linguaskill',
    name: 'Linguaskill',
    full: 'Linguaskill (Cambridge)',
    by: 'Cambridge University Press & Assessment',
    color: 'var(--cyan)',
    icon: '🧠',
    pitch: 'Lo usan empresas y universidades para certificar el nivel de forma rápida. Reading y Listening se adaptan a ti y se presenta por módulos.',
    time: '≈ 2 h 30 min en total',
    parts: 'Reading, Listening, Writing, Speaking',
    scale: 'Escala Cambridge, 82 a 180+',
    cta: 'Abrir el simulador Linguaskill',
  },
  {
    id: 'gep',
    to: '/gep',
    name: 'GEP',
    full: 'GEP English Exams',
    by: 'Global Language Training',
    color: 'var(--green)',
    icon: '🇨🇴',
    pitch: 'Avalado por el Ministerio de Educación de Colombia. Eliges el nivel (A1 a C1) y el examen dice si lo alcanzas; el resultado no vence.',
    time: '100 min (estándar)',
    parts: 'Listening, Reading, Language Use (+ Writing y Speaking)',
    scale: '0 a 100 por sección; se aprueba con 70',
    cta: 'Abrir el simulador GEP',
  },
  {
    id: 'aptis',
    to: '/aptis',
    name: 'APTIS',
    full: 'APTIS General',
    by: 'British Council',
    color: 'var(--pink)',
    icon: '🧩',
    pitch: 'Lo piden empresas, universidades y programas de becas para certificar el nivel. Es flexible: se presenta completo o por habilidades, siempre con el Core de gramática y vocabulario.',
    time: '≈ 2 h 40 min completo',
    parts: 'Core (Grammar y Vocabulary), Reading, Listening, Writing, Speaking',
    scale: '0 a 50 por habilidad + nivel MCER',
    cta: 'Abrir el simulador APTIS',
  },
];

type Cols = Record<Exam['id'], string>;

const COMPARE: ({ label: string } & Cols)[] = [
  { label: 'Duración', ielts: '≈ 2 h 45 min', toefl: '≈ 1 h 30 min', itep: '≈ 80 min', linguaskill: '≈ 2 h 30 min, por módulos', gep: '100 min; más en la versión extendida', aptis: '≈ 2 h 40 min; o solo las habilidades que pidan' },
  { label: 'Gramática', ielts: 'Dentro de Writing y Speaking', toefl: 'Dentro de Writing (Build a Sentence)', itep: 'Sección propia, 25 preguntas', linguaskill: 'Dentro de Reading (huecos y textos)', gep: 'Sección propia: Language Use', aptis: 'Core obligatorio: 25 de gramática y 25 de vocabulario' },
  { label: 'Writing', ielts: '2 textos: 150 y 250 palabras, 60 min', toefl: '3 tareas: ordenar oraciones, un correo y una discusión', itep: '2 textos: 100 y 250 palabras, 25 min', linguaskill: 'Un email (50+ palabras) y un ensayo (250+), 55 min', gep: 'Versión extendida: 2 textos según el nivel', aptis: '4 partes en 50 min: respuestas cortas, red social y dos emails' },
  { label: 'Speaking', ielts: 'Entrevista con examinador, 11–14 min', toefl: 'Repetir frases y entrevista grabada, ≈ 8 min', itep: '2 respuestas grabadas, 5 min', linguaskill: '5 partes grabadas, ≈ 16 min', gep: 'Versión extendida: entrevista, monólogo y discusión', aptis: '4 partes grabadas con imágenes, ≈ 12 min' },
  { label: 'Se adapta a tu nivel', ielts: 'No', toefl: 'Sí, en Reading y Listening', itep: 'No', linguaskill: 'Sí, en Reading y Listening', gep: 'No: eliges el nivel', aptis: 'No' },
  { label: 'Escala', ielts: '0–9', toefl: '1–6', itep: '0–6', linguaskill: '82–180+', gep: '0–100 por sección', aptis: '0–50 por habilidad' },
];

const CEFR: ({ cefr: string } & Cols)[] = [
  { cefr: 'C2', ielts: '8.5–9', toefl: '6', itep: '5.5–6.0', linguaskill: '—', gep: 'GEP C2*', aptis: 'C (C1–C2)' },
  { cefr: 'C1', ielts: '7–8', toefl: '5–5.5', itep: '4.5–5.4', linguaskill: '180+', gep: 'GEP C1 · 70+', aptis: 'C · ≈ 46–50' },
  { cefr: 'B2', ielts: '5.5–6.5', toefl: '4–4.5', itep: '3.5–4.4', linguaskill: '160–179', gep: 'GEP B2 · 70+', aptis: '≈ 38–45' },
  { cefr: 'B1', ielts: '4–5', toefl: '3–3.5', itep: '2.5–3.4', linguaskill: '140–159', gep: 'GEP B1 · 70+', aptis: '≈ 26–37' },
  { cefr: 'A2', ielts: '—', toefl: '2–2.5', itep: '2.0–2.4', linguaskill: '120–139', gep: 'GEP A2 · 70+', aptis: '≈ 16–25' },
];

/** Average practice score (0–100) of the activity refs that start with `prefix`. */
function useAvg(prefix: string) {
  const activity = useProgress((s) => s.activity);
  return useMemo(() => {
    const best = new Map<string, number>();
    for (const a of activity) {
      if (!a.ref?.startsWith(prefix) || typeof a.score !== 'number') continue;
      best.set(a.ref, Math.max(best.get(a.ref) ?? 0, a.score));
    }
    const v = [...best.values()];
    return v.length ? { avg: v.reduce((x, y) => x + y, 0) / v.length, n: v.length } : null;
  }, [activity, prefix]);
}

export default function InternationalExamsPage() {
  const reduce = useReducedMotion();
  const ielts = useMemo(() => readIelts(), []);
  const toefl = useAvg('toefl:');
  const itep = useAvg('itep:');
  const history = useExamHistory((s) => s.entries);
  const lastLs = history.find((e) => e.exam === 'linguaskill' && e.kind !== 'practice');
  const lastGep = history.find((e) => e.exam === 'gep' && (e.kind === 'mock' || e.kind === 'section'));
  const lastAptis = history.find((e) => e.exam === 'aptis' && (e.kind === 'mock' || e.kind === 'section'));

  const mine: Record<Exam['id'], { value: string; sub: string } | null> = {
    ielts: ielts.overall !== null ? { value: ielts.overall.toFixed(1).replace('.0', ''), sub: 'banda general' } : null,
    toefl: toefl ? { value: bandOf(Math.round(toefl.avg)).toFixed(1).replace('.0', ''), sub: `banda estimada · ≈ ${cefrOfBand(bandOf(Math.round(toefl.avg)))}` } : null,
    itep: itep ? { value: itepScore(itep.avg).toFixed(1), sub: `de 6 · ≈ ${itepCefr(itepScore(itep.avg))}` } : null,
    linguaskill: lastLs ? { value: lastLs.score, sub: `último puntaje en la escala Cambridge${lastLs.cefr ? ` · ${lastLs.cefr}` : ''}` } : null,
    gep: lastGep ? { value: lastGep.score.replace('/100', ''), sub: `último resultado de 0 a 100 · ${lastGep.title.replace('GEP ', 'nivel ').split(' · ')[0]}` } : null,
    aptis: lastAptis ? { value: lastAptis.score.replace('/50', ''), sub: `último resultado de 0 a 50${lastAptis.cefr ? ` · ${lastAptis.cefr}` : ''}` } : null,
  };

  return (
    <Page
      title="International Exams"
      subtitle="Prepárate para IELTS, TOEFL iBT, iTEP, Linguaskill, GEP y APTIS en un solo lugar: un simulador por examen, prácticas por habilidad con el formato de cada uno y equivalencias con el MCER."
      back={null}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {EXAMS.map((e, i) => {
          const m = mine[e.id];
          return (
            <motion.div key={e.id} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.35 }}>
              <Link to={e.to} className="group block h-full" aria-label={e.cta}>
                <Card className="flex h-full flex-col overflow-hidden transition-transform active:scale-[0.99]">
                  <div className="relative overflow-hidden px-5 pt-5 pb-6 text-white" style={{ background: `linear-gradient(140deg, ${e.color}, ${deep(e.color, 52)})` }}>
                    <div className="pointer-events-none absolute -top-10 -right-8 h-36 w-36 rounded-full bg-white/15 blur-2xl" aria-hidden />
                    <div className="relative flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold tracking-wide uppercase opacity-85">{e.by}</p>
                        <h2 className="mt-1 text-[30px] leading-none font-bold tracking-tight">{e.name}</h2>
                        <p className="mt-1 text-[14px] opacity-90">{e.full}</p>
                      </div>
                      <span className="text-[40px] leading-none drop-shadow-sm" aria-hidden>
                        {e.icon}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-label-2 text-[14.5px] leading-relaxed">{e.pitch}</p>
                    <ul className="mt-4 space-y-2 text-[14px]">
                      <li className="flex items-center gap-2.5">
                        <Clock size={15} style={{ color: ink(e.color) }} /> {e.time}
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Layers size={15} style={{ color: ink(e.color) }} /> {e.parts}
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Ruler size={15} style={{ color: ink(e.color) }} /> {e.scale}
                      </li>
                    </ul>
                    <div className="mt-auto pt-5">
                      <div className="flex items-center gap-3 rounded-[14px] p-3" style={{ background: tint(e.color, 10) }}>
                        <span className="min-w-[44px] text-center text-[24px] leading-none font-bold tabular-nums" style={{ color: ink(e.color) }}>
                          {m ? m.value : '–'}
                        </span>
                        <span className="text-label-2 flex-1 text-[13px] leading-snug">{m ? `Tu ${m.sub}` : 'Aún no tienes un puntaje. Haz una práctica para ver tu nivel.'}</span>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: ink(e.color) }}>
                        {e.cta} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>

      <section className="mt-9">
        <h2 className="mb-2.5 px-1 text-[21px] font-bold">⚖️ Cómo se comparan</h2>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[1140px] text-left text-[14px]">
            <thead>
              <tr>
                <th className="w-[150px] px-4 py-3" />
                {EXAMS.map((e) => (
                  <th key={e.id} className="px-4 py-3 text-[15px] font-bold" style={{ color: ink(e.color) }}>
                    {e.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((r) => (
                <tr key={r.label} className="border-separator border-t align-top">
                  <th scope="row" className="text-label-2 px-4 py-3 text-[13px] font-semibold">
                    {r.label}
                  </th>
                  {EXAMS.map((e) => (
                    <td key={e.id} className="px-4 py-3 leading-snug">
                      {r[e.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section className="mt-9">
        <h2 className="mb-2.5 px-1 text-[21px] font-bold">📊 Equivalencias con el MCER</h2>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[14.5px]">
            <thead>
              <tr className="text-[13px]">
                <th className="text-label-2 px-4 py-3 font-semibold">MCER</th>
                {EXAMS.map((e) => (
                  <th key={e.id} className="px-4 py-3 font-bold" style={{ color: ink(e.color) }}>
                    {e.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CEFR.map((r, i) => (
                <tr key={r.cefr} className="border-separator border-t">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex h-7 min-w-[38px] items-center justify-center rounded-full px-2 text-[13px] font-bold text-white" style={{ background: deep('var(--blue)', 38 + i * 7) }}>
                      {r.cefr}
                    </span>
                  </td>
                  {EXAMS.map((e) => (
                    <td key={e.id} className="px-4 py-2.5 font-semibold tabular-nums">
                      {r[e.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="text-label-3 mt-2 px-1 text-[13px] leading-relaxed">Equivalencias aproximadas publicadas por cada organización. *GEP ofrece examen C2 en algunas sedes. Los rangos de APTIS son estimaciones: el British Council da el nivel por habilidad sin una tabla fija. Cada universidad o programa fija su propio puntaje mínimo: revísalo antes de elegir el examen.</p>
      </section>

      <section className="mt-9">
        <h2 className="mb-2.5 px-1 text-[21px] font-bold">🧭 ¿Cuál te conviene?</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { e: EXAMS[0]!, t: 'Si vas a migrar o estudiar en Reino Unido, Australia, Canadá o Nueva Zelanda, o prefieres hablar con una persona en el Speaking.' },
            { e: EXAMS[1]!, t: 'Si apuntas a universidades de Estados Unidos o te sientes cómodo con un examen por computador que se adapta a tu nivel.' },
            { e: EXAMS[2]!, t: 'Si tu programa lo acepta y quieres un examen corto, con gramática evaluada aparte y resultados por habilidad de 0 a 6.' },
            { e: EXAMS[3]!, t: 'Si tu empresa o universidad pide Linguaskill o quieres un certificado de Cambridge rápido, con módulos que puedes presentar por separado.' },
            { e: EXAMS[4]!, t: 'Si necesitas certificar un nivel concreto en Colombia, por ejemplo para un requisito de grado o de trabajo, y quieres un resultado que no vence.' },
            { e: EXAMS[5]!, t: 'Si tu empresa, universidad o beca pide APTIS, o quieres certificar solo algunas habilidades con un examen rápido del British Council.' },
          ].map(({ e, t }) => (
            <Link key={e.id} to={e.to} className="block">
              <Card className="h-full p-4 transition-transform active:scale-[0.99]">
                <p className="text-[16px] font-bold" style={{ color: ink(e.color) }}>
                  {e.icon} {e.name}
                </p>
                <p className="text-label-2 mt-1 text-[14px] leading-relaxed">{t}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <p className="text-label-3 mt-8 px-1 text-[13px] leading-relaxed">
        IELTS, TOEFL iBT, iTEP, Linguaskill, GEP y APTIS son marcas de sus respectivos dueños (British Council, IDP y Cambridge University Press &amp; Assessment; ETS; iTEP International; Cambridge; Global Language Training; British Council). ECYR English no está afiliado a ellos: el material de práctica es original y los puntajes son estimaciones.
      </p>
    </Page>
  );
}
