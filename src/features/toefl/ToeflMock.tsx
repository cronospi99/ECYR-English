/**
 * A TOEFL iBT full practice test (or one section of it): Reading and
 * Listening in the computer-based runner, Writing as Build a Sentence in the
 * runner plus the email and the academic discussion on their own clocks, and
 * Speaking recorded (Listen and Repeat, Take an Interview). At the end: a band
 * from 1 to 6 per section, the total band, and a review of every answer, with
 * writing and speaking marked by the AI examiner.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Headphones, Loader2, Mic, RotateCcw, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TOEFL_SECTIONS, cefrOfBand, toeflSection, wordsIn } from '@/content/toefl';
import type { DiscussionTask, EmailTask, ToeflBank, ToeflSection } from '@/content/toefl/types';
import { examine, markPct, WRITING_TOEFL, type CriteriaMark } from '@/lib/examiner';
import { BlockList, type Answer, type Block } from '@/features/examkit/blocks';
import type { ObjectiveResult } from '@/features/examkit/ObjectiveRun';
import { ExamRunner } from '@/features/examkit/ExamRunner';
import { SpeakingTask, examineTakes, type Take } from '@/features/examkit/SpeakingTask';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { ScoreRing, asCefr, recordAttempt } from '@/features/examkit/ui';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import { TimerPill, useCountdown } from './parts';
import { MOCK_MINUTES, overallBand, sectionBand, speakingSpec, toeflMock, toeflMockRef } from './mock';

const BRAND = 'var(--indigo)';
const BACK = { to: '/toefl', label: 'Simulador TOEFL' };
const SCALE_NOTE = 'Cada criterio va de 0 a 5. La banda TOEFL (1 a 6) sale del promedio, con la misma tabla que usan las prácticas.';
const bandText = (b: number) => b.toFixed(1).replace('.0', '');
const XP: Record<ToeflSection, number> = { reading: 18, listening: 18, writing: 22, speaking: 20 };

type Stage = 'reading' | 'listening' | 'build' | 'email' | 'discussion' | 'speaking';
const STAGES_OF: Record<ToeflSection, Stage[]> = { reading: ['reading'], listening: ['listening'], writing: ['build', 'email', 'discussion'], speaking: ['speaking'] };
const SECTION_OF: Record<Stage, ToeflSection> = { reading: 'reading', listening: 'listening', build: 'writing', email: 'writing', discussion: 'writing', speaking: 'speaking' };
const STAGE_TITLE: Record<Stage, string> = { reading: 'Reading', listening: 'Listening', build: 'Writing · Build a Sentence', email: 'Writing · Write an Email', discussion: 'Writing · Academic Discussion', speaking: 'Speaking' };

interface ObjDone {
  blocks: Block[];
  answers: Answer[][];
  r: ObjectiveResult;
}
type Obj = 'reading' | 'listening' | 'build';
interface Marks {
  email: CriteriaMark | null;
  discussion: CriteriaMark | null;
  speaking: CriteriaMark | null;
  err?: string;
}

const minutesOf = (s: ToeflSection) => (s === 'writing' ? MOCK_MINUTES.build + MOCK_MINUTES.email + MOCK_MINUTES.discussion : MOCK_MINUTES[s]);

function emailPrompt(d: EmailTask) {
  return `${d.situation} Write an email to ${d.to}. In your email: ${d.bullets.join('; ')}.`;
}
function discussionPrompt(d: DiscussionTask) {
  return `${d.course}. Professor: ${d.professor} ${d.posts.map((p) => `${p.name}: ${p.text}`).join(' ')} Write a response that contributes to the discussion.`;
}

export function ToeflMock({ bank, n, only }: { bank: ToeflBank; n: number; only?: ToeflSection }) {
  const m = useMemo(() => toeflMock(bank, n), [bank, n]);
  const sections: ToeflSection[] = only ? [only] : ['reading', 'listening', 'writing', 'speaking'];
  const stages = sections.flatMap((s) => STAGES_OF[s]);
  const [phase, setPhase] = useState<'intro' | 'run' | 'between' | 'marking' | 'done'>('intro');
  const [k, setK] = useState(0);
  const [obj, setObj] = useState<Partial<Record<Obj, ObjDone>>>({});
  const [texts, setTexts] = useState({ email: '', discussion: '' });
  const [marks, setMarks] = useState<Marks>({ email: null, discussion: null, speaking: null });
  const stage = stages[k]!;
  const title = only ? `${toeflSection(only).title} · simulacro ${n + 1}` : `Simulacro ${n + 1}`;
  const totalMin = sections.reduce((a, s) => a + minutesOf(s), 0);
  const productive = sections.includes('writing') || sections.includes('speaking');
  const eyebrow = `Simulador TOEFL iBT · ${title}`;

  const finish = (o: Partial<Record<Obj, ObjDone>>, mk: Marks) => {
    setMarks(mk);
    setPhase('done');
    const sc = scores(o, mk, texts, sections);
    if (only) {
      const b = sc.bands[only];
      if (b == null) return;
      recordAttempt({
        entry: { exam: 'toefl', kind: 'section', skill: only, title: `TOEFL iBT · ${toeflSection(only).title} · simulacro ${n + 1}`, pct: sc.pcts[only] ?? 0, score: bandText(b), cefr: cefrOfBand(b) },
        xp: XP[only],
        skill: only,
        ref: `${toeflMockRef(n)}:${only}`,
        level: asCefr(cefrOfBand(b)),
      });
      return;
    }
    const pcts = Object.values(sc.pcts).filter((v): v is number => typeof v === 'number');
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    const total = sc.total ?? overallBand(Object.values(sc.bands).filter((v): v is number => typeof v === 'number'));
    recordAttempt({
      entry: { exam: 'toefl', kind: 'mock', skill: 'overall', title: `TOEFL iBT · simulacro ${n + 1}`, pct: avg, score: total != null ? bandText(total) : '–', cefr: total != null ? cefrOfBand(total) : undefined, sections: Object.fromEntries(Object.entries(sc.bands).filter(([, v]) => typeof v === 'number')) as Record<string, number> },
      xp: 70,
      skill: 'reading',
      ref: toeflMockRef(n),
      level: total != null ? asCefr(cefrOfBand(total)) : undefined,
    });
  };

  const markAll = async (o: Partial<Record<Obj, ObjDone>>, takes: Take[]) => {
    if (!productive) return finish(o, { email: null, discussion: null, speaking: null });
    setPhase('marking');
    const writing = sections.includes('writing');
    const jobs: Promise<CriteriaMark>[] = [
      writing && wordsIn(texts.email) > 0
        ? examine({ exam: 'TOEFL iBT Writing · Write an Email', skill: 'writing', criteria: WRITING_TOEFL, scale: 'cefr', text: texts.email, task: emailPrompt(m.email), expected: `an email of about 100–140 words written in ${MOCK_MINUTES.email} minutes that covers: ${m.email.bullets.join('; ')}` })
        : Promise.reject(new Error('empty')),
      writing && wordsIn(texts.discussion) > 0
        ? examine({ exam: 'TOEFL iBT Writing · Academic Discussion', skill: 'writing', criteria: WRITING_TOEFL, scale: 'cefr', text: texts.discussion, task: discussionPrompt(m.discussion), expected: `a discussion post of about 100–150 words written in ${MOCK_MINUTES.discussion} minutes: a clear opinion, a new reason with an example, engagement with a classmate` })
        : Promise.reject(new Error('empty')),
      sections.includes('speaking') && takes.some((t) => t.blob || t.text.trim()) ? examineTakes(speakingSpec(m), takes) : Promise.reject(new Error('empty')),
    ];
    const res = await Promise.allSettled(jobs);
    const val = res.map((r) => (r.status === 'fulfilled' ? r.value : null));
    const fail = res.find((r) => r.status === 'rejected' && (r.reason as Error)?.message !== 'empty') as PromiseRejectedResult | undefined;
    finish(o, { email: val[0] ?? null, discussion: val[1] ?? null, speaking: val[2] ?? null, err: fail ? (fail.reason as Error)?.message || 'No se pudo calificar ahora.' : undefined });
  };

  const next = (o = obj, takes: Take[] = []) => {
    if (k + 1 < stages.length) {
      const cross = SECTION_OF[stages[k + 1]!] !== SECTION_OF[stage];
      setK(k + 1);
      setPhase(cross ? 'between' : 'run');
    } else void markAll(o, takes);
  };

  const steps =
    sections.length > 1 ? (
      <div className="mb-3 flex gap-1" aria-label="Avance del examen">
        {sections.map((s) => (
          <div key={s} className="h-1.5 flex-1 rounded-full" style={{ background: sections.indexOf(s) <= sections.indexOf(SECTION_OF[stage]) ? toeflSection(s).color : tint(BRAND, 15) }} />
        ))}
      </div>
    ) : null;

  if (phase === 'intro')
    return (
      <Page eyebrow="Simulador TOEFL iBT" title={title} back={BACK}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: only ? toeflSection(only).color : 'var(--teal)' }} aria-hidden />
          <div className="relative">
            <p className="text-[15.5px] leading-relaxed">
              {sections.length > 1
                ? `Las cuatro secciones seguidas, unos ${totalMin} minutos, en el orden del examen desde enero de 2026. Cada sección tiene su reloj y no puedes volver a una terminada.`
                : `Una sección con su reloj: unos ${totalMin} minutos.`}{' '}
              Al final verás tu banda de 1 a 6 por sección{sections.length > 1 ? ', la banda total' : ''} y todas las explicaciones.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {sections.map((s, i) => {
                const c = toeflSection(s);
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
                        {SECTION_ITEMS[s]} · {minutesOf(s)} min
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            <ul className="text-label-2 mt-4 space-y-1.5 text-[14px] leading-snug">
              {sections.includes('listening') && (
                <li className="flex gap-2">
                  <Headphones size={15} className="mt-0.5 shrink-0" /> Cada grabación se escucha una sola vez, como en el examen. Usa audífonos.
                </li>
              )}
              {sections.includes('speaking') && (
                <li className="flex gap-2">
                  <Mic size={15} className="mt-0.5 shrink-0" /> Speaking necesita micrófono; la grabación empieza sola después de cada frase o pregunta.
                </li>
              )}
              {productive && (
                <li className="flex gap-2">
                  <Sparkles size={15} className="mt-0.5 shrink-0" /> El correo, la discusión y el Speaking los califica el examinador IA al final; necesitas la sesión iniciada.
                </li>
              )}
            </ul>
            <Button size="lg" className="mt-5 text-white" style={{ background: `linear-gradient(145deg, ${toeflSection(sections[0]!).color}, ${deep(toeflSection(sections[0]!).color, 60)})` }} onClick={() => setPhase('run')}>
              Empezar con {toeflSection(sections[0]!).title} <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );

  if (phase === 'between') {
    const c = toeflSection(SECTION_OF[stage]);
    return (
      <Page eyebrow={eyebrow} title={`Sección ${sections.indexOf(c.id) + 1} de ${sections.length}`} back={BACK}>
        <Card className="relative overflow-hidden p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full opacity-30 blur-3xl" style={{ background: c.color }} aria-hidden />
          <div className="relative">
            <p className="text-[44px]" aria-hidden>
              {c.icon}
            </p>
            <p className="text-label-2 mt-2 text-[14px]">Sección anterior entregada. Sigue:</p>
            <p className="text-[24px] font-bold">{c.title}</p>
            <p className="text-label-2 text-[15px]">
              {SECTION_ITEMS[c.id]} · {minutesOf(c.id)} min
            </p>
            <p className="text-label-2 mx-auto mt-3 max-w-[460px] text-[14.5px] leading-relaxed">{SECTION_WHAT[c.id]}</p>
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
      <Page eyebrow={eyebrow} title="Calificando" back={BACK}>
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 size={30} className="animate-spin" style={{ color: ink(BRAND) }} />
          <p className="text-[16px] font-semibold">El examinador está leyendo tu escritura y escuchando tus respuestas…</p>
          <p className="text-label-2 text-[14px]">Puede tardar hasta un minuto.</p>
        </Card>
      </Page>
    );

  if (phase === 'done') return <Report n={n} only={only} sections={sections} obj={obj} marks={marks} texts={texts} email={m.email} discussion={m.discussion} />;

  const last = k + 1 >= stages.length;
  const finishLabel = last ? 'Terminar el examen' : SECTION_OF[stages[k + 1]!] === SECTION_OF[stage] ? 'Entregar y seguir' : 'Entregar la sección';

  if (stage === 'email' || stage === 'discussion')
    return (
      <Page eyebrow={eyebrow} title={STAGE_TITLE[stage]} back={BACK} wide>
        {steps}
        <TimedWriting
          key={stage}
          kind={stage}
          email={m.email}
          discussion={m.discussion}
          value={texts[stage]}
          onChange={(t) => setTexts((x) => ({ ...x, [stage]: t }))}
          finishLabel={finishLabel}
          onDone={() => next()}
        />
      </Page>
    );

  if (stage === 'speaking')
    return (
      <Page eyebrow={eyebrow} title="Speaking" subtitle="Listen and Repeat (siete frases) y Take an Interview (cuatro preguntas de 45 segundos). La grabación empieza sola." back={BACK} wide>
        {steps}
        <SpeakingTask spec={speakingSpec(m)} color={toeflSection('speaking').color} test headline={(mk) => <p className="text-[22px] font-bold">TOEFL ≈ banda {bandText(sectionBand(markPct(mk))!)}</p>} onDone={(takes) => next(obj, takes)} />
      </Page>
    );

  const st = stage as Obj;
  const sec = toeflSection(SECTION_OF[st]);
  return (
    <Page eyebrow={eyebrow} title={STAGE_TITLE[st]} back={BACK} wide>
      {steps}
      <ExamRunner
        key={st}
        exam="TOEFL iBT"
        component={STAGE_TITLE[st]}
        color={sec.color}
        sections={m[st]}
        seconds={(st === 'build' ? MOCK_MINUTES.build : MOCK_MINUTES[st]) * 60}
        plays={1}
        playsNote="En el TOEFL cada grabación se escucha una sola vez."
        finishLabel={finishLabel}
        onDone={(r, answers, blocks) => {
          const o = { ...obj, [st]: { blocks, answers, r } };
          setObj(o);
          next(o);
        }}
      />
    </Page>
  );
}

const SECTION_ITEMS: Record<ToeflSection, string> = {
  reading: 'Complete the Words, Daily Life y dos pasajes',
  listening: 'Respuestas, conversaciones, anuncios y clases',
  writing: 'Build a Sentence, correo y discusión',
  speaking: 'Listen and Repeat y entrevista',
};
const SECTION_WHAT: Record<ToeflSection, string> = {
  reading: 'Completa las palabras de dos párrafos, lee textos cotidianos y dos pasajes académicos.',
  listening: 'Ocho frases para elegir la mejor respuesta, dos conversaciones, dos anuncios y dos clases. Cada grabación suena una sola vez.',
  writing: 'Diez oraciones para armar en 6 minutos, luego un correo (7 minutos) y un aporte a una discusión de clase (10 minutos).',
  speaking: 'Repite siete frases tal como las oyes y responde cuatro preguntas de una entrevista, 45 segundos cada una.',
};

// ------------------------------------------------------------ writing --

function TimedWriting({ kind, email, discussion, value, onChange, finishLabel, onDone }: { kind: 'email' | 'discussion'; email: EmailTask; discussion: DiscussionTask; value: string; onChange: (t: string) => void; finishLabel: string; onDone: () => void }) {
  const color = toeflSection('writing').color;
  const total = (kind === 'email' ? MOCK_MINUTES.email : MOCK_MINUTES.discussion) * 60;
  const [left] = useCountdown(total, true, onDone);
  const words = wordsIn(value);
  const [min, max] = kind === 'email' ? [80, 160] : [100, 170];
  return (
    <>
      <div className="material sticky top-[calc(3rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 flex items-center gap-2.5 px-4 py-2.5 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <span className="rounded-full px-2.5 py-1 text-[12px] font-bold text-white" style={{ background: deep(BRAND, 70) }}>
          TOEFL iBT
        </span>
        <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{kind === 'email' ? 'Write an Email' : 'Write for an Academic Discussion'}</span>
        <TimerPill left={left} total={total} color={color} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Card className="p-5 sm:p-6">
          {kind === 'email' ? (
            <>
              <h2 className="text-[19px] font-bold">{email.title}</h2>
              <p className="mt-3 text-[16px] leading-relaxed">{email.situation}</p>
              <p className="mt-4 text-[15px] font-semibold">Write an email to {email.to}. In your email, do the following:</p>
              <ul className="mt-2 space-y-1.5">
                {email.bullets.map((x, i) => (
                  <li key={i} className="flex gap-2.5 text-[15.5px]">
                    <span className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: deep(color) }}>
                      {i + 1}
                    </span>
                    {x}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                {discussion.course}
              </p>
              <div className="mt-3 rounded-[16px] p-4" style={{ background: tint(color, 9) }}>
                <p className="mb-1 text-[13px] font-bold">👩‍🏫 Professor</p>
                <p className="text-[15.5px] leading-relaxed">{discussion.professor}</p>
              </div>
              {discussion.posts.map((p, i) => (
                <div key={i} className="bg-fill mt-3 ml-4 rounded-[16px] p-3.5">
                  <p className="mb-1 text-[13px] font-bold">
                    {i ? '🧑' : '👩'} {p.name}
                  </p>
                  <p className="text-[15px] leading-relaxed">{p.text}</p>
                </div>
              ))}
            </>
          )}
        </Card>
        <Card className="p-5 sm:p-6">
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoFocus
            spellCheck={false}
            placeholder={kind === 'email' ? `Dear ${email.to},` : 'I believe…'}
            className="bg-fill/60 min-h-[300px] w-full resize-y rounded-[14px] p-4 text-[16px] leading-relaxed outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]"
            aria-label="Tu respuesta"
          />
          <p className={cn('mt-2 text-[14px] font-semibold tabular-nums', words < min ? 'text-label-2' : words > max ? 'text-ink-orange' : 'text-ink-green')}>
            {words} palabras <span className="text-label-3 font-normal">(sugerido {kind === 'email' ? '100–140' : '100–150'})</span>
          </p>
        </Card>
      </div>
      <div className="material shadow-card sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex items-center gap-3 rounded-[18px] py-2.5 pr-2.5 pl-4 lg:bottom-4">
        <span className="text-label-2 min-w-0 flex-1 text-[14px]">Al terminar el tiempo se entrega lo que lleves.</span>
        <Button className="shrink-0 text-white" style={{ background: deep(color, 70) }} onClick={onDone}>
          {finishLabel} <ArrowRight size={16} />
        </Button>
      </div>
    </>
  );
}

// ------------------------------------------------------------ results --

function scores(o: Partial<Record<Obj, ObjDone>>, mk: Marks, texts: { email: string; discussion: string }, sections: ToeflSection[]) {
  const pcts: Partial<Record<ToeflSection, number | null>> = {};
  if (o.reading) pcts.reading = Math.round(o.reading.r.pct * 100);
  if (o.listening) pcts.listening = Math.round(o.listening.r.pct * 100);
  if (sections.includes('writing')) {
    // A blank task counts 0, as in the test; a task the examiner could not mark is left out.
    const email = wordsIn(texts.email) ? (mk.email ? markPct(mk.email) : null) : 0;
    const disc = wordsIn(texts.discussion) ? (mk.discussion ? markPct(mk.discussion) : null) : 0;
    const parts = [Math.round((o.build?.r.pct ?? 0) * 100), email, disc].filter((v): v is number => v !== null);
    pcts.writing = parts.length >= 2 ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  }
  if (sections.includes('speaking')) pcts.speaking = mk.speaking ? markPct(mk.speaking) : null;
  const bands: Partial<Record<ToeflSection, number | null>> = {};
  for (const s of sections) bands[s] = sectionBand(pcts[s]);
  const all = sections.map((s) => bands[s]).filter((v): v is number => typeof v === 'number');
  const total = sections.length === 4 && all.length === 4 ? overallBand(all) : null;
  return { pcts, bands, total };
}

function Report({ n, only, sections, obj, marks, texts, email, discussion }: { n: number; only?: ToeflSection; sections: ToeflSection[]; obj: Partial<Record<Obj, ObjDone>>; marks: Marks; texts: { email: string; discussion: string }; email: EmailTask; discussion: DiscussionTask }) {
  const { bands, total } = scores(obj, marks, texts, sections);
  const [open, setOpen] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const main = only ? bands[only] : total;
  const color = main == null ? 'var(--gray)' : main >= 5 ? 'var(--green)' : main >= 4 ? 'var(--teal)' : main >= 3 ? 'var(--orange)' : 'var(--red)';
  const title = only ? `${toeflSection(only).title} · simulacro ${n + 1}` : `Simulacro ${n + 1}`;
  const headline = (mk: CriteriaMark) => {
    const b = sectionBand(markPct(mk))!;
    return (
      <p className="text-[22px] font-bold tabular-nums">
        TOEFL ≈ banda {bandText(b)} <span className="text-label-2 text-[16px] font-semibold">de 6 · {cefrOfBand(b)}</span>
      </p>
    );
  };
  const writingReview = (kind: 'email' | 'discussion', label: string, mk: CriteriaMark | null, modelText: string): ReactNode => (
    <div>
      <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">{label}</p>
      {mk ? (
        <CriteriaReport mark={mk} answer={texts[kind]} color={toeflSection('writing').color} headline={headline(mk)} scaleNote={SCALE_NOTE}>
          <div className="mt-4">
            <Button variant="gray" size="sm" onClick={() => setModel(model === kind ? null : kind)}>
              {model === kind ? 'Ocultar la respuesta modelo' : 'Ver una respuesta modelo'}
            </Button>
            {model === kind && <p className="bg-fill/60 mt-3 rounded-[14px] p-4 text-[15px] leading-relaxed whitespace-pre-line">{modelText}</p>}
          </div>
        </CriteriaReport>
      ) : (
        <Card className="p-4 text-[14.5px]">{wordsIn(texts[kind]) ? 'Esta tarea no se pudo calificar.' : 'No escribiste nada en esta tarea; cuenta 0.'}</Card>
      )}
    </div>
  );
  return (
    <Page eyebrow="Simulador TOEFL iBT · resultado" title={title} back={BACK} wide>
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <ScoreRing pct={main != null ? Math.round((main / 6) * 100) : 0} value={main != null ? bandText(main) : '–'} label="de 6" color={color} size={136} />
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              {only ? toeflSection(only).title : 'Banda total'}
            </p>
            <p className="text-[30px] leading-tight font-bold">{main != null ? `Nivel ${cefrOfBand(main)}` : only ? 'Sin calificar' : 'Banda total pendiente'}</p>
            <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
              {only ? 'Cada sección da una banda de 1 a 6 en medios puntos.' : total != null ? 'La banda total es el promedio de las cuatro secciones, redondeado al medio punto más cercano.' : 'La banda total necesita las cuatro secciones calificadas. Abajo tienes la banda de cada una.'} Es una estimación de práctica: el examen real se adapta a tus respuestas.
            </p>
          </div>
        </div>
        {!only && (
          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TOEFL_SECTIONS.map((c) => {
              const v = bands[c.id];
              return (
                <div key={c.id} className="rounded-[14px] px-3 py-2.5" style={{ background: tint(c.color, 11) }}>
                  <p className="text-[12.5px] font-bold" style={{ color: ink(c.color) }}>
                    {c.icon} {c.title}
                  </p>
                  <p className="text-[24px] font-bold tabular-nums">
                    {v != null ? bandText(v) : '–'}
                    <span className="text-label-3 text-[14px] font-semibold">/6</span>
                  </p>
                  <p className="text-label-2 text-[12px]">{v != null ? `MCER ${cefrOfBand(v)}` : 'Sin calificar'}</p>
                </div>
              );
            })}
          </div>
        )}
        <div className="relative mt-5 flex flex-wrap gap-2">
          <Link to="/toefl">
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
        {(['reading', 'listening', 'build'] as Obj[]).map((s) => {
          const d = obj[s];
          if (!d) return null;
          const c = toeflSection(SECTION_OF[s]);
          return (
            <Card key={s} className="p-0">
              <button type="button" className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={() => setOpen(open === s ? null : s)} aria-expanded={open === s}>
                <span className="text-[20px]" aria-hidden>
                  {c.icon}
                </span>
                <span className="flex-1 text-[16px] font-semibold">{STAGE_TITLE[s]}</span>
                <span className="text-label-2 text-[14px] tabular-nums">
                  {d.r.correct}/{d.r.total} · {Math.round(d.r.pct * 100)}%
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
        {sections.includes('writing') && (
          <>
            {writingReview('email', 'Writing · Write an Email', marks.email, email.model)}
            {writingReview('discussion', 'Writing · Academic Discussion', marks.discussion, discussion.model)}
          </>
        )}
        {sections.includes('speaking') && (
          <div>
            <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">Speaking · Listen and Repeat y entrevista</p>
            {marks.speaking ? <CriteriaReport mark={marks.speaking} answer={marks.speaking.transcript ?? ''} color={toeflSection('speaking').color} headline={headline(marks.speaking)} scaleNote={SCALE_NOTE} /> : <Card className="p-4 text-[14.5px]">El Speaking no se pudo calificar.</Card>}
          </div>
        )}
      </div>
    </Page>
  );
}
