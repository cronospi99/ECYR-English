/**
 * Linguaskill Writing and Speaking: practice of each part with the AI
 * examiner (Cambridge criteria), the full 55-minute Writing test and the
 * full Speaking test.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Eye, Loader2, Mail, Sparkles } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useProgress } from '@/store/progress';
import {
  loadLs,
  loadLsMany,
  lsCefr,
  lsModule,
  lsPct,
  lsRef,
  lsShow,
  type LsArgument,
  type LsPresentation,
  type LsRecommendation,
  type LsSummary,
  type LsTask,
  type LsWarmup,
  type LsWriting,
} from '@/content/linguaskill';
import { SPEAKING_LINGUASKILL, WRITING_CAMBRIDGE, bandToCambridge, examine, type CriteriaMark } from '@/lib/examiner';
import { WritingTask, countWords, type WritingSpec } from '@/features/examkit/WritingTask';
import { SpeakingTask, type SpeakStep, type SpeakingSpec } from '@/features/examkit/SpeakingTask';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { Rise, ScoreRing, TileLink, asCefr, recordAttempt, useBest } from '@/features/examkit/ui';
import { deep, ink, tint } from '@/lib/color';
import { HowTo } from './Practice';

const SCALE_NOTE = 'Bandas de 0 a 5 por criterio, como los descriptores de Cambridge. El puntaje en la escala Cambridge es una estimación.';

const headline = (m: CriteriaMark) => {
  const s = bandToCambridge(m.band);
  return (
    <>
      ≈ {lsShow(s)} <span className="text-label-2 text-[15px] font-semibold">en la escala Cambridge · {lsCefr(s)}</span>
    </>
  );
};

function EmailCard({ input, color }: { input: NonNullable<LsWriting['input']>; color: string }) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-separator">
      <div className="flex items-center gap-2.5 px-4 py-2.5" style={{ background: tint(color, 10) }}>
        <Mail size={16} style={{ color: ink(color) }} />
        <div className="min-w-0 text-[13.5px]">
          <p className="break-words">
            <span className="text-label-2">From:</span> <b>{input.from}</b>
          </p>
          <p className="break-words">
            <span className="text-label-2">Subject:</span> {input.subject}
          </p>
        </div>
      </div>
      <p className="px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line">{input.text}</p>
    </div>
  );
}

export function writingSpec(w: LsWriting, color: string, seconds: number): WritingSpec {
  return {
    exam: 'Linguaskill Writing',
    eyebrow: w.part === 1 ? 'Part 1 · Email · 25 %' : 'Part 2 · Essay · 75 %',
    title: w.title,
    input: w.input ? <EmailCard input={w.input} color={color} /> : undefined,
    prompt: w.prompt,
    points: w.points,
    minWords: w.minWords,
    seconds,
    tips: w.tips_es,
    useful: w.useful,
    model: w.model,
    criteria: WRITING_CAMBRIDGE,
    scale: 'cefr',
    taskText: `${w.input ? `Email received from ${w.input.from} (subject: ${w.input.subject}):\n${w.input.text}\n\n` : ''}${w.prompt}\nPoints to cover:\n- ${w.points.join('\n- ')}\nAt least ${w.minWords} words.`,
    workTask: `linguaskill:${w.part === 1 ? 'email' : 'essay'}:${w.id}`,
  };
}

// --------------------------------------------------------------- writing --

export function WritingPractice({ task }: { task: LsTask }) {
  const key = task.id as 'email' | 'essay';
  const color = lsModule('writing').color;
  const [params] = useSearchParams();
  const id = params.get('set');
  const { data: list, error } = useAsync(() => loadLs(key), [key]);
  const best = useBest(`linguaskill:${key}:`);
  const back = { to: '/linguaskill?tab=practica', label: 'Simulador Linguaskill' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!list) return <Page back={back}><PageLoader /></Page>;
  const w = id ? list.find((x) => x.id === id) : null;
  if (w)
    return (
      <Page eyebrow="Simulador Linguaskill · Writing" title={task.title} back={{ to: `/linguaskill/${key}`, label: task.title }} wide>
        <WritingTask
          key={w.id}
          spec={writingSpec(w, color, key === 'email' ? 15 * 60 : 40 * 60)}
          color={color}
          headline={headline}
          scaleNote={SCALE_NOTE}
          onSubmitted={(_, words) =>
            awardXp({ title: `Linguaskill · ${task.title}`, ref: lsRef(key, w.id), xp: words >= w.minWords ? 12 : 8, skill: 'writing' })
          }
          onMarked={(m) => {
            const s = bandToCambridge(m.band);
            recordAttempt({ entry: { exam: 'linguaskill', kind: 'writing', skill: 'writing', title: `${task.title} · ${w.title}`, pct: lsPct(s), score: lsShow(s), cefr: lsCefr(s) }, xp: 0, skill: 'writing', ref: lsRef(key, w.id), level: asCefr(lsCefr(s)) });
          }}
        />
      </Page>
    );
  return (
    <Page eyebrow="Simulador Linguaskill · Writing" title={task.title} subtitle={task.what_es} back={back} wide>
      <HowTo task={task} color={color} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((x, i) => (
          <Rise key={x.id} i={i}>
            <TileLink to={`/linguaskill/${key}?set=${x.id}`} icon={task.icon} eyebrow={`Tarea ${i + 1}`} title={x.title} text={`Mínimo ${x.minWords} palabras`} color={color} done={best.has(lsRef(key, x.id))} />
          </Rise>
        ))}
      </div>
    </Page>
  );
}

/** XP for handing in practice (scored attempts go through recordAttempt). */
export function awardXp(o: { title: string; ref: string; xp: number; skill: 'writing' | 'speaking' }) {
  useProgress.getState().award({ kind: 'exam', title: o.title, skill: o.skill, xp: o.xp, ref: o.ref });
}

/** The full Writing module: both parts, 55 minutes, then the examiner marks both. */
export function WritingTest() {
  const color = lsModule('writing').color;
  const { data, error } = useAsync(() => loadLsMany(['email', 'essay']), []);
  const pick = useMemo(() => (data ? { email: data.email[Math.floor(Math.random() * data.email.length)]!, essay: data.essay[Math.floor(Math.random() * data.essay.length)]! } : null), [data]);
  const back = { to: '/linguaskill', label: 'Simulador Linguaskill' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!pick) return <Page back={back}><PageLoader /></Page>;
  return <WritingTestRun email={pick.email} essay={pick.essay} color={color} />;
}

function WritingTestRun({ email, essay, color }: { email: LsWriting; essay: LsWriting; color: string }) {
  const total = 55 * 60;
  const [phase, setPhase] = useState<'intro' | 'write' | 'marking' | 'done'>('intro');
  const [tab, setTab] = useState<'1' | '2'>('1');
  const [t1, setT1] = useState('');
  const [t2, setT2] = useState('');
  const [marks, setMarks] = useState<[CriteriaMark | null, CriteriaMark | null]>([null, null]);
  const [err, setErr] = useState<string | null>(null);
  const [model, setModel] = useState<'1' | '2' | null>(null);
  const s1 = useMemo(() => writingSpec(email, color, 0), [email, color]);
  const s2 = useMemo(() => writingSpec(essay, color, 0), [essay, color]);

  const submit = async () => {
    setPhase('marking');
    const [a, b] = await Promise.allSettled([
      t1.trim() ? examine({ exam: s1.exam, skill: 'writing', task: s1.taskText, criteria: WRITING_CAMBRIDGE, scale: 'cefr', text: t1, expected: `${email.minWords}+ words` }) : Promise.reject(new Error('empty')),
      t2.trim() ? examine({ exam: s2.exam, skill: 'writing', task: s2.taskText, criteria: WRITING_CAMBRIDGE, scale: 'cefr', text: t2, expected: `${essay.minWords}+ words` }) : Promise.reject(new Error('empty')),
    ]);
    const m1 = a.status === 'fulfilled' ? a.value : null;
    const m2 = b.status === 'fulfilled' ? b.value : null;
    setMarks([m1, m2]);
    const fail = [a, b].find((r) => r.status === 'rejected' && (r.reason as Error)?.message !== 'empty') as PromiseRejectedResult | undefined;
    if (fail) setErr((fail.reason as Error)?.message || 'No se pudo corregir ahora.');
    if (m1 || m2) {
      const band = (m1?.band ?? 0) * 0.25 + (m2?.band ?? 0) * 0.75;
      const s = bandToCambridge(band);
      recordAttempt({ entry: { exam: 'linguaskill', kind: 'mock', skill: 'writing', title: 'Writing test completo', pct: lsPct(s), score: lsShow(s), cefr: lsCefr(s) }, xp: 25, skill: 'writing', ref: `linguaskill:writing-test:${Date.now().toString(36)}`, level: asCefr(lsCefr(s)) });
    }
    setPhase('done');
  };
  const [left] = useCountdown(total, phase === 'write', () => void submit());

  if (phase === 'intro')
    return (
      <Page eyebrow="Simulador Linguaskill · Writing" title="Writing test completo" back={{ to: '/linguaskill', label: 'Simulador Linguaskill' }}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
          <div className="relative space-y-3 text-[15.5px] leading-relaxed">
            <p>Dos partes en <b>55 minutos</b>, con un solo reloj. Puedes pasar de una a otra cuando quieras.</p>
            <p>
              <b>Part 1</b>: responde un email (mínimo 50 palabras, 25 % de la nota). <b>Part 2</b>: un ensayo (mínimo 250 palabras, 75 %). Te sugerimos unos 15 minutos para el email y 40 para el ensayo.
            </p>
            <p className="text-label-2">Al entregar, el examinador IA califica cada parte con los criterios de Cambridge (contenido, logro comunicativo, organización y lenguaje). Necesitas tener la sesión iniciada.</p>
            <Button size="lg" className="mt-2 text-white" style={{ background: `linear-gradient(145deg, ${color}, ${deep(color, 60)})` }} onClick={() => setPhase('write')}>
              Empezar <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );

  if (phase === 'write' || phase === 'marking')
    return (
      <Page eyebrow="Simulador Linguaskill · Writing test" title={tab === '1' ? 'Part 1 · Email' : 'Part 2 · Essay'} back={{ to: '/linguaskill', label: 'Salir' }} wide>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <TimerPill left={left} total={total} color={color} />
          <Segmented value={tab} onChange={setTab} options={[{ value: '1', label: `Email · ${countWords(t1)} pal.` }, { value: '2', label: `Essay · ${countWords(t2)} pal.` }]} />
        </div>
        <div hidden={tab !== '1'}>
          <WritingTask spec={s1} color={color} test value={t1} onChange={setT1} headline={headline} />
        </div>
        <div hidden={tab !== '2'}>
          <WritingTask spec={s2} color={color} test value={t2} onChange={setT2} headline={headline} />
        </div>
        <div className="material sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2.5 rounded-[18px] py-2.5 pr-2.5 pl-3.5 shadow-card sm:gap-3 sm:px-4 sm:py-3 lg:bottom-4">
          <span className="text-label-2 hidden min-w-0 text-[14px] sm:inline">Revisa ambas partes antes de entregar.</span>
          <Button className="ml-auto shrink-0 text-white" disabled={phase === 'marking' || (!t1.trim() && !t2.trim())} style={{ background: deep(color, 70) }} onClick={() => void submit()}>
            {phase === 'marking' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {phase === 'marking' ? 'El examinador está leyendo…' : 'Entregar el test'}
          </Button>
        </div>
      </Page>
    );

  const [m1, m2] = marks;
  const band = (m1?.band ?? 0) * 0.25 + (m2?.band ?? 0) * 0.75;
  const score = bandToCambridge(band);
  return (
    <Page eyebrow="Simulador Linguaskill · resultado" title="Writing test completo" back={{ to: '/linguaskill', label: 'Simulador Linguaskill' }} wide>
      {(m1 || m2) && (
        <Card className="relative mb-5 overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
          <div className="relative flex flex-wrap items-center gap-6">
            <ScoreRing pct={lsPct(score)} value={lsShow(score)} label="Escala Cambridge" color={color} size={136} />
            <div className="min-w-[240px] flex-1">
              <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                Writing · {lsCefr(score)}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <PartScore label="Email · 25 %" mark={m1} color={color} />
                <PartScore label="Essay · 75 %" mark={m2} color={color} />
              </div>
              <p className="text-label-2 mt-3 text-[13.5px]">Estimación de práctica con el peso de cada parte. No es un resultado oficial.</p>
            </div>
          </div>
        </Card>
      )}
      {err && <Card className="text-ink-red mb-5 p-4 text-[14.5px]">{err}</Card>}
      <div className="space-y-6">
        {([['1', email, t1, m1], ['2', essay, t2, m2]] as const).map(([k, w, text, m]) => (
          <section key={k}>
            <h2 className="mb-2.5 px-1 text-[20px] font-bold">{k === '1' ? 'Part 1 · Email' : 'Part 2 · Essay'}</h2>
            {m ? (
              <CriteriaReport mark={m} answer={text} color={color} headline={headline(m)} scaleNote={SCALE_NOTE} />
            ) : (
              <Card className="p-5">
                <p className="text-[15px]">{text.trim() ? 'Esta parte no se pudo corregir.' : 'No escribiste esta parte.'}</p>
                {text.trim() && <p className="text-label-2 mt-2 text-[14px] whitespace-pre-line">{text}</p>}
              </Card>
            )}
            <Button variant="gray" size="sm" className="mt-3" onClick={() => setModel(model === k ? null : k)}>
              <Eye size={15} /> {model === k ? 'Ocultar el modelo' : 'Ver una respuesta modelo'}
            </Button>
            {model === k && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(color, 8) }}>
                {w.model}
              </motion.div>
            )}
          </section>
        ))}
      </div>
    </Page>
  );
}

function PartScore({ label, mark, color }: { label: string; mark: CriteriaMark | null; color: string }) {
  const s = mark ? bandToCambridge(mark.band) : null;
  return (
    <div className="rounded-[14px] px-3 py-2.5" style={{ background: tint(color, 10) }}>
      <p className="text-label-2 text-[12.5px] font-semibold">{label}</p>
      <p className="text-[22px] font-bold tabular-nums" style={{ color: ink(color) }}>
        {s !== null ? lsShow(s) : '–'}
      </p>
      {mark && <p className="text-label-2 text-[12px]">Banda {mark.band.toFixed(1)} de 5</p>}
    </div>
  );
}

// -------------------------------------------------------------- speaking --

function Shown({ children }: { children: ReactNode }) {
  return <div className="space-y-2 text-[15.5px] leading-relaxed">{children}</div>;
}

const presSteps = (p: LsPresentation): SpeakStep[] => [
  {
    id: `pres-${p.id}`,
    label: 'Part 1 · Presentation',
    say: `Now you are going to give a presentation. ${p.topic} You have thirty seconds to prepare, then one minute to speak.`,
    show: (
      <Shown>
        <p className="font-semibold">{p.topic}</p>
        <ul className="list-disc pl-5">
          {p.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </Shown>
    ),
    showText: `${p.topic}\nTalk about: ${p.bullets.join('; ')}`,
    prep: 30,
    talk: 60,
  },
];

const summarySteps = (s: LsSummary): SpeakStep[] => [
  {
    id: `sum-${s.id}`,
    label: 'Part 2 · Summary',
    listen: { context: s.context, lines: s.lines },
    say: 'Now summarise the four key points of the meeting for your colleague. You have twenty seconds to prepare and forty seconds to speak.',
    show: (
      <Shown>
        <p className="font-semibold">{s.title}</p>
        <p className="text-label-2">{s.context}</p>
      </Shown>
    ),
    showText: `${s.title}. ${s.context}\nMeeting transcript:\n${s.lines.map((l) => `${l.speaker}: ${l.text}`).join('\n')}`,
    prep: 20,
    talk: 40,
  },
  ...s.questions.map((q, i) => ({
    id: `sum-${s.id}-q${i}`,
    label: `Part 2 · Discussion ${i + 1}`,
    say: q,
    show: <Shown><p>{q}</p></Shown>,
    showText: q,
    prep: 0,
    talk: 40,
  })),
];

const recSteps = (r: LsRecommendation): SpeakStep[] => [
  {
    id: `rec-${r.id}`,
    label: 'Part 3 · Recommendation',
    say: `${r.task} You have forty seconds to prepare and one minute to speak.`,
    show: (
      <Shown>
        <div className="rounded-[14px] px-4 py-3" style={{ background: 'var(--fill)' }}>
          <p className="text-label-2 text-[13px] font-semibold">{r.message.from}</p>
          <p>{r.message.text}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {r.options.map((o) => (
            <div key={o.name} className="rounded-[12px] border border-separator px-3 py-2">
              <p className="font-semibold">{o.name}</p>
              <ul className="text-label-2 list-disc pl-4 text-[13.5px]">
                {o.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="font-semibold">{r.task}</p>
      </Shown>
    ),
    showText: `Message from ${r.message.from}: ${r.message.text}\nOptions:\n${r.options.map((o) => `- ${o.name}: ${o.details.join('; ')}`).join('\n')}\nTask: ${r.task}`,
    prep: 40,
    talk: 60,
  },
];

const argSteps = (a: LsArgument): SpeakStep[] => [
  {
    id: `arg-${a.id}`,
    label: 'Part 4 · Argument',
    say: `Now you are going to present arguments for and against this statement: ${a.statement} Then give your own conclusion. You have one minute to prepare and one and a half minutes to speak.`,
    show: (
      <Shown>
        <p className="font-semibold">“{a.statement}”</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-[12px] px-3 py-2" style={{ background: tint('var(--green)', 12) }}>
            <p className="text-ink-green text-[13px] font-bold">FOR</p>
            <ul className="list-disc pl-4 text-[14px]">
              {a.for.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[12px] px-3 py-2" style={{ background: tint('var(--red)', 12) }}>
            <p className="text-ink-red text-[13px] font-bold">AGAINST</p>
            <ul className="list-disc pl-4 text-[14px]">
              {a.against.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </Shown>
    ),
    showText: `Statement: ${a.statement}\nFor: ${a.for.join('; ')}\nAgainst: ${a.against.join('; ')}`,
    prep: 60,
    talk: 90,
  },
];

const warmSteps = (w: LsWarmup): SpeakStep[] =>
  w.questions.map((q, i) => ({ id: `warm-${w.id}-${i}`, label: `Warm-up ${i + 1} (sin nota)`, say: q, show: <Shown><p>{q}</p></Shown>, showText: q, prep: 0, talk: 20, unmarked: true }));

type SpeakKey = 'presentation' | 'summary' | 'recommendation' | 'argument';

const sHeadline = (m: CriteriaMark) => headline(m);

export function SpeakingPractice({ task }: { task: LsTask }) {
  const color = lsModule('speaking').color;
  const [params] = useSearchParams();
  const id = params.get('set');
  const full = task.id === 'speaking-test';
  const { data, error } = useAsync(() => loadLsMany(['warmup', 'presentation', 'summary', 'recommendation', 'argument']), []);
  const best = useBest(`linguaskill:${task.id}:`);
  const back = { to: full ? '/linguaskill' : '/linguaskill?tab=practica', label: 'Simulador Linguaskill' };
  const pickFull = useMemo(() => {
    if (!data) return null;
    const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
    return { w: r(data.warmup), p: r(data.presentation), s: r(data.summary), c: r(data.recommendation), a: r(data.argument) };
  }, [data]);
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!data || !pickFull) return <Page back={back}><PageLoader /></Page>;

  let spec: SpeakingSpec | null = null;
  if (full) {
    const { w, p, s, c, a } = pickFull;
    spec = {
      exam: 'Linguaskill Speaking (full test)',
      title: 'Linguaskill · Speaking test',
      steps: [...warmSteps(w), ...presSteps(p), ...summarySteps(s), ...recSteps(c), ...argSteps(a)],
      tips: [...p.tips_es.slice(0, 1), ...s.tips_es.slice(0, 1), ...c.tips_es.slice(0, 1), ...a.tips_es.slice(0, 1)],
      useful: [...p.useful.slice(0, 3), ...s.useful.slice(0, 3), ...c.useful.slice(0, 3), ...a.useful.slice(0, 3)],
      model: `Part 1 · Presentation\n${p.model}\n\nPart 2 · Summary\n${s.model}\n\nPart 3 · Recommendation\n${c.model}\n\nPart 4 · Argument\n${a.model}`,
      criteria: SPEAKING_LINGUASKILL,
      scale: 'cefr',
      workTask: `linguaskill:speaking-test:${p.id}`,
    };
  } else if (id) {
    const k = task.id as SpeakKey;
    const item = (data[k] as { id: string }[]).find((x) => x.id === id);
    if (item) {
      const steps = k === 'presentation' ? presSteps(item as LsPresentation) : k === 'summary' ? summarySteps(item as LsSummary) : k === 'recommendation' ? recSteps(item as LsRecommendation) : argSteps(item as LsArgument);
      const it = item as unknown as { tips_es: string[]; useful: string[]; model: string };
      spec = { exam: `Linguaskill Speaking · ${task.title}`, title: `Linguaskill · ${task.title}`, steps, tips: it.tips_es, useful: it.useful, model: it.model, criteria: SPEAKING_LINGUASKILL, scale: 'cefr', workTask: `linguaskill:${k}:${id}` };
    }
  }

  if (spec) {
    const ref = lsRef(task.id, full ? 'full' : id!);
    return (
      <Page eyebrow="Simulador Linguaskill · Speaking" title={task.title} subtitle={full ? 'Las cinco partes seguidas. El examinador habla, tú preparas y respondes; todo se graba.' : undefined} back={{ to: full ? '/linguaskill' : `/linguaskill/${task.id}`, label: full ? 'Simulador Linguaskill' : task.title }} wide>
        <SpeakingTask
          key={spec.workTask}
          spec={spec}
          color={color}
          headline={sHeadline}
          scaleNote={SCALE_NOTE}
          onFinished={() => awardXp({ title: `Linguaskill · ${task.title}`, ref, xp: full ? 20 : 10, skill: 'speaking' })}
          onMarked={(m) => {
            const s = bandToCambridge(m.band);
            recordAttempt({ entry: { exam: 'linguaskill', kind: full ? 'mock' : 'speaking', skill: 'speaking', title: task.title, pct: lsPct(s), score: lsShow(s), cefr: lsCefr(s) }, xp: 0, skill: 'speaking', ref, level: asCefr(lsCefr(s)) });
          }}
        />
      </Page>
    );
  }

  const k = task.id as SpeakKey;
  const list = data[k] as (LsPresentation | LsSummary | LsRecommendation | LsArgument)[];
  const name = (x: (typeof list)[number]) => ('topic' in x ? x.topic : 'statement' in x ? x.statement : 'title' in x ? x.title : x.task);
  return (
    <Page eyebrow="Simulador Linguaskill · Speaking" title={task.title} subtitle={task.what_es} back={back} wide>
      <HowTo task={task} color={color} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((x, i) => (
          <Rise key={x.id} i={i}>
            <TileLink to={`/linguaskill/${k}?set=${x.id}`} icon={task.icon} eyebrow={`Tarea ${i + 1}`} title={name(x)} color={color} done={best.has(lsRef(k, x.id))} />
          </Rise>
        ))}
      </div>
    </Page>
  );
}

