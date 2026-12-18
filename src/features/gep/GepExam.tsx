/**
 * A full GEP exam at one level: Listening, Reading and Language Use with a
 * clock each (standard), plus Writing and Speaking (extended). No feedback
 * until the end; then each section's score out of 100, its band and a review.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { GEP_SECTIONS, gepBand, gepName, gepPath, gepRef, gepSection, type GepTest, type GepTestNo } from '@/content/gep';
import { examine, type CriteriaMark } from '@/lib/examiner';
import { BlockList, type Answer, type Block } from '@/features/examkit/blocks';
import { type ObjectiveResult } from '@/features/examkit/ObjectiveRun';
import { ExamRunner } from '@/features/examkit/ExamRunner';
import { WritingTask, countWords } from '@/features/examkit/WritingTask';
import { SpeakingTask, examineTakes, type Take } from '@/features/examkit/SpeakingTask';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { TimerPill, useCountdown } from '@/features/toefl/parts';
import { ScoreRing, asCefr, recordAttempt } from '@/features/examkit/ui';
import { deep, ink, tint } from '@/lib/color';
import { sectionBlocks } from './convert';
import { SCALE_NOTE, gepHeadline, gepScore, gepSpeakingSpec, gepWritingSpec } from './Productive';

type Obj = 'listening' | 'reading' | 'language';
type Stage = Obj | 'writing' | 'speaking';

interface ObjDone {
  blocks: Block[];
  answers: Answer[][];
  r: ObjectiveResult;
}

export function GepExam({ test, extended, n = 1 }: { test: GepTest; extended: boolean; n?: GepTestNo }) {
  const l = test.level;
  const stages: Stage[] = extended ? ['listening', 'reading', 'language', 'writing', 'speaking'] : ['listening', 'reading', 'language'];
  const [phase, setPhase] = useState<'intro' | 'run' | 'between' | 'marking' | 'done'>('intro');
  const [k, setK] = useState(0);
  const [obj, setObj] = useState<Partial<Record<Obj, ObjDone>>>({});
  const [texts, setTexts] = useState<[string, string]>(['', '']);
  const [marks, setMarks] = useState<{ w: (CriteriaMark | null)[]; s: CriteriaMark | null; err?: string }>({ w: [], s: null });
  const blocks = useMemo(() => ({ listening: sectionBlocks(test, 'listening'), reading: sectionBlocks(test, 'reading'), language: sectionBlocks(test, 'language') }), [test]);
  const stage = stages[k]!;
  const color = 'var(--green)';
  const back = { to: gepPath(l, n), label: gepName(l, n) };
  const totalMin = stages.reduce((a, s) => a + (s === 'writing' ? test.writing.reduce((x, w) => x + w.minutes, 0) : (gepSection(s)?.minutes ?? 0)), 0);

  const next = () => {
    if (k + 1 < stages.length) {
      setK(k + 1);
      setPhase('between');
    } else if (extended) void markAll([]);
    else finish(obj, { w: [], s: null });
  };

  const finish = (o: Partial<Record<Obj, ObjDone>>, m: { w: (CriteriaMark | null)[]; s: CriteriaMark | null; err?: string }) => {
    setMarks(m);
    setPhase('done');
    const sc = scores(o, m);
    recordAttempt({
      entry: { exam: 'gep', kind: 'mock', skill: 'overall', title: `${gepName(l, n)} · versión ${extended ? 'extendida' : 'estándar'}`, pct: sc.overall, score: `${sc.overall}/100`, cefr: sc.overall >= 70 ? l : undefined, sections: sc.map },
      xp: extended ? 60 : 40,
      skill: 'grammar',
      ref: gepRef(l, extended ? 'extended' : 'exam', n),
      level: asCefr(l),
    });
  };

  const markAll = async (takes: Take[]) => {
    setPhase('marking');
    const wSpecs = test.writing.map((w) => gepWritingSpec(test, w, true, n));
    const sSpec = gepSpeakingSpec(test, n);
    const jobs = [
      ...wSpecs.map((s, i) => (texts[i]!.trim() ? examine({ exam: s.exam, skill: 'writing', task: s.taskText, criteria: s.criteria, scale: s.scale, text: texts[i], expected: `${s.minWords}–${s.maxWords} words` }) : Promise.reject(new Error('empty')))),
      takes.some((t) => t.blob || t.text.trim()) ? examineTakes(sSpec, takes) : Promise.reject(new Error('empty')),
    ];
    const res = await Promise.allSettled(jobs);
    const val = res.map((r) => (r.status === 'fulfilled' ? r.value : null));
    const fail = res.find((r) => r.status === 'rejected' && (r.reason as Error)?.message !== 'empty') as PromiseRejectedResult | undefined;
    finish(obj, { w: val.slice(0, wSpecs.length), s: val[wSpecs.length] ?? null, err: fail ? (fail.reason as Error)?.message || 'No se pudo corregir ahora.' : undefined });
  };

  if (phase === 'intro')
    return (
      <Page eyebrow={`Simulador GEP ${l} · Examen ${n}`} title={`Examen ${extended ? 'extendido' : 'estándar'}`} back={back}>
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: color }} aria-hidden />
          <div className="relative">
            <p className="text-[15.5px] leading-relaxed">
              {stages.length} secciones seguidas, unos {totalMin} minutos en total. Cada sección tiene su propio reloj y no puedes volver a una sección terminada. Verás tus resultados y todas las explicaciones al final.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {stages.map((s, i) => {
                const sec = gepSection(s)!;
                return (
                  <div key={s} className="flex items-center gap-3 rounded-[14px] px-3.5 py-2.5" style={{ background: tint(sec.color, 11) }}>
                    <span className="text-[13px] font-bold tabular-nums" style={{ color: ink(sec.color) }}>
                      {i + 1}
                    </span>
                    <span className="text-[18px]" aria-hidden>
                      {sec.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{sec.title}</span>
                      <span className="text-label-2 block text-[12.5px]">
                        {sec.items} · {s === 'writing' ? test.writing.reduce((x, w) => x + w.minutes, 0) : sec.minutes} min
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            {extended && <p className="text-label-2 mt-4 text-[14px]">Para Speaking necesitas micrófono. Writing y Speaking los califica el examinador IA al final; necesitas la sesión iniciada.</p>}
            <Button size="lg" className="mt-5 text-white" style={{ background: `linear-gradient(145deg, ${color}, ${deep(color, 60)})` }} onClick={() => setPhase('run')}>
              Empezar con {gepSection(stages[0]!)!.title} <ArrowRight size={18} />
            </Button>
          </div>
        </Card>
      </Page>
    );

  if (phase === 'between') {
    const sec = gepSection(stage)!;
    return (
      <Page eyebrow={`Simulador GEP ${l} · Examen ${n}`} title={`Sección ${k + 1} de ${stages.length}`} back={back}>
        <Card className="p-6 text-center sm:p-8">
          <p className="text-[40px]" aria-hidden>
            {sec.icon}
          </p>
          <p className="text-label-2 mt-2 text-[14px]">Sección anterior entregada. Sigue:</p>
          <p className="text-[24px] font-bold">{sec.title}</p>
          <p className="text-label-2 text-[15px]">
            {sec.items} · {stage === 'writing' ? test.writing.reduce((x, w) => x + w.minutes, 0) : sec.minutes} min
          </p>
          <Button size="lg" className="mt-5 text-white" style={{ background: `linear-gradient(145deg, ${sec.color}, ${deep(sec.color, 60)})` }} onClick={() => setPhase('run')}>
            Empezar {sec.title} <ArrowRight size={18} />
          </Button>
        </Card>
      </Page>
    );
  }

  if (phase === 'marking')
    return (
      <Page eyebrow={`Simulador GEP ${l} · Examen ${n}`} title="Calificando" back={back}>
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 size={30} className="animate-spin" style={{ color: ink(color) }} />
          <p className="text-[16px] font-semibold">El examinador está leyendo tu escritura y escuchando tus respuestas…</p>
          <p className="text-label-2 text-[14px]">Puede tardar hasta un minuto.</p>
        </Card>
      </Page>
    );

  if (phase === 'done') return <Report test={test} n={n} extended={extended} obj={obj} marks={marks} texts={texts} />;

  const sec = gepSection(stage)!;
  const steps = (
    <div className="mb-4 flex gap-1" aria-label="Avance del examen">
      {stages.map((s, i) => (
        <div key={s} className="h-1.5 flex-1 rounded-full" style={{ background: i <= k ? gepSection(s)!.color : tint(color, 15) }} />
      ))}
    </div>
  );

  if (stage === 'writing') return <WritingStage test={test} n={n} texts={texts} setTexts={setTexts} steps={steps} onDone={next} back={back} />;
  if (stage === 'speaking')
    return (
      <Page eyebrow={`Simulador GEP ${l} · Examen ${n}`} title="Speaking" back={back} wide>
        {steps}
        <SpeakingTask spec={gepSpeakingSpec(test, n)} color={sec.color} test headline={gepHeadline} onDone={(takes) => void markAll(takes)} />
      </Page>
    );

  return (
    <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · ${sec.es}`} title={sec.title} back={back} wide>
      {steps}
      <ExamRunner
        key={stage}
        exam={gepName(l, n)}
        component={sec.title}
        color={sec.color}
        sections={[{ label: `${sec.title} · ${sec.es}`, blocks: blocks[stage] }]}
        seconds={sec.minutes * 60}
        plays={2}
        finishLabel={k + 1 < stages.length ? 'Entregar y seguir' : 'Terminar el examen'}
        onDone={(r, answers) => {
          const o = { ...obj, [stage]: { blocks: blocks[stage], answers, r } };
          setObj(o);
          if (k + 1 < stages.length) {
            setK(k + 1);
            setPhase('between');
          } else finish(o, { w: [], s: null });
        }}
      />
    </Page>
  );
}

function WritingStage({ test, n, texts, setTexts, steps, onDone, back }: { test: GepTest; n: GepTestNo; texts: [string, string]; setTexts: (t: [string, string]) => void; steps: ReactNode; onDone: () => void; back: { to: string; label: string } }) {
  const total = test.writing.reduce((a, w) => a + w.minutes, 0) * 60;
  const [tab, setTab] = useState<'0' | '1'>('0');
  const [left] = useCountdown(total, true, onDone);
  const color = 'var(--orange)';
  return (
    <Page eyebrow={`Simulador GEP ${test.level} · Examen ${n}`} title="Writing" back={back} wide>
      {steps}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <TimerPill left={left} total={total} color={color} />
        <Segmented value={tab} onChange={setTab} options={test.writing.map((_, i) => ({ value: String(i) as '0' | '1', label: `Tarea ${i + 1} · ${countWords(texts[i]!)} pal.` }))} />
      </div>
      {test.writing.map((w, i) => (
        <div key={w.id} hidden={tab !== String(i)}>
          <WritingTask spec={gepWritingSpec(test, w, true, n)} color={color} test value={texts[i]} onChange={(t) => setTexts(i === 0 ? [t, texts[1]] : [texts[0], t])} headline={gepHeadline} />
        </div>
      ))}
      <div className="material sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 mt-5 flex min-w-0 items-center gap-2.5 rounded-[18px] py-2.5 pr-2.5 pl-3.5 shadow-card sm:gap-3 sm:px-4 sm:py-3 lg:bottom-4">
        <span className="text-label-2 hidden min-w-0 text-[14px] sm:inline">Revisa las dos tareas antes de seguir.</span>
        <Button className="ml-auto shrink-0 text-white" style={{ background: deep(color, 70) }} onClick={onDone}>
          Entregar y seguir <ArrowRight size={16} />
        </Button>
      </div>
    </Page>
  );
}

function scores(obj: Partial<Record<Obj, ObjDone>>, m: { w: (CriteriaMark | null)[]; s: CriteriaMark | null }) {
  const map: Record<string, number> = {};
  for (const s of ['listening', 'reading', 'language'] as Obj[]) if (obj[s]) map[s] = Math.round(obj[s]!.r.pct * 100);
  const ws = m.w.filter((x): x is CriteriaMark => !!x).map(gepScore);
  if (ws.length) map.writing = Math.round(ws.reduce((a, b) => a + b, 0) / ws.length);
  if (m.s) map.speaking = gepScore(m.s);
  const vals = Object.values(map);
  const overall = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  return { map, overall };
}

function Report({ test, n, extended, obj, marks, texts }: { test: GepTest; n: GepTestNo; extended: boolean; obj: Partial<Record<Obj, ObjDone>>; marks: { w: (CriteriaMark | null)[]; s: CriteriaMark | null; err?: string }; texts: [string, string] }) {
  const l = test.level;
  const { map, overall } = scores(obj, marks);
  const band = gepBand(overall);
  const [open, setOpen] = useState<string | null>(null);
  const shown = GEP_SECTIONS.filter((s) => extended || s.standard);
  return (
    <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · resultado`} title={`Examen ${extended ? 'extendido' : 'estándar'}`} back={{ to: gepPath(l, n), label: gepName(l, n) }} wide>
      <Card className="relative mb-5 overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full opacity-30 blur-3xl" style={{ background: band.color }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <ScoreRing pct={overall} value={String(overall)} label="promedio" color={band.color} size={136} />
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-bold tracking-wide uppercase" style={{ color: ink(band.color) }}>
              {band.label}
            </p>
            <p className="text-[30px] leading-tight font-bold">
              {overall >= 70 ? `Alcanzas el nivel ${l}` : `Todavía no alcanzas ${l}`}
            </p>
            <p className="text-label-2 mt-1 text-[15px] leading-relaxed">Cada sección se califica de 0 a 100. Con 70 apruebas, con 80 obtienes mérito y con 90 distinción. Es una estimación de práctica, no un resultado oficial.</p>
          </div>
        </div>
        <div className={`relative mt-5 grid gap-2 ${extended ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-3'}`}>
          {shown.map((s) => {
            const v = map[s.id];
            const b = v !== undefined ? gepBand(v) : null;
            return (
              <div key={s.id} className="rounded-[14px] px-3 py-2.5" style={{ background: tint(s.color, 11) }}>
                <p className="text-[12.5px] font-bold" style={{ color: ink(s.color) }}>
                  {s.icon} {s.title}
                </p>
                <p className="text-[24px] font-bold tabular-nums">{v ?? '–'}</p>
                <p className="text-label-2 text-[12px]">{b ? b.es : 'Sin calificar'}</p>
              </div>
            );
          })}
        </div>
      </Card>
      {marks.err && <Card className="text-ink-red mb-5 p-4 text-[14.5px]">{marks.err}</Card>}

      <h2 className="mb-3 px-1 text-[21px] font-bold">Revisión</h2>
      <div className="space-y-3">
        {(['listening', 'reading', 'language'] as Obj[]).map((s) => {
          const d = obj[s];
          const sec = gepSection(s)!;
          if (!d) return null;
          return (
            <Card key={s} className="p-0">
              <button type="button" className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={() => setOpen(open === s ? null : s)} aria-expanded={open === s}>
                <span className="text-[20px]" aria-hidden>
                  {sec.icon}
                </span>
                <span className="flex-1 text-[16px] font-semibold">{sec.title}</span>
                <span className="text-label-2 text-[14px] tabular-nums">
                  {d.r.correct}/{d.r.total}
                </span>
              </button>
              {open === s && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-separator border-t p-3 sm:p-4">
                  <BlockList blocks={d.blocks} answers={d.answers} setAnswer={() => undefined} checked color={sec.color} plays={9} />
                </motion.div>
              )}
            </Card>
          );
        })}
        {extended &&
          test.writing.map((w, i) => {
            const m = marks.w[i];
            return (
              <div key={w.id}>
                <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">
                  Writing · tarea {i + 1} · {w.title}
                </p>
                {m ? (
                  <CriteriaReport mark={m} answer={texts[i]!} color="var(--orange)" headline={gepHeadline(m)} scaleNote={SCALE_NOTE} />
                ) : (
                  <Card className="p-4 text-[14.5px]">{texts[i]!.trim() ? 'Esta tarea no se pudo calificar.' : 'No escribiste esta tarea.'}</Card>
                )}
              </div>
            );
          })}
        {extended && (
          <div>
            <p className="text-label-2 mt-4 mb-2 px-1 text-[14px] font-semibold">Speaking</p>
            {marks.s ? <CriteriaReport mark={marks.s} answer={marks.s.transcript ?? ''} color="var(--pink)" headline={gepHeadline(marks.s)} scaleNote={SCALE_NOTE} /> : <Card className="p-4 text-[14.5px]">El Speaking no se pudo calificar.</Card>}
          </div>
        )}
      </div>
    </Page>
  );
}
