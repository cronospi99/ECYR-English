/**
 * APTIS practice by part, untimed, from the whole bank: objective parts in
 * sets with every explanation after handing in; Writing and Speaking parts
 * with the AI examiner. ?set=<n> picks the set and "Otro set" moves on.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { aptisCefr, aptisComponent, aptisRef, to50, type AptisBank, type AptisPart, type AptisWritingSet } from '@/content/aptis';
import { examine, WRITING_APTIS, type CriteriaMark } from '@/lib/examiner';
import { ObjectiveRun } from '@/features/examkit/ObjectiveRun';
import { WritingTask } from '@/features/examkit/WritingTask';
import { SpeakingTask } from '@/features/examkit/SpeakingTask';
import { CriteriaReport } from '@/features/examkit/CriteriaReport';
import { ScoreRing, asCefr, recordAttempt, useBest } from '@/features/examkit/ui';
import { useProgress } from '@/store/progress';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';
import { bankSize, partBlocks } from './convert';
import { S_COLOR, SCALE_NOTE, ShortAnswers, W_COLOR, aptisHeadline, aptisScore, aptisSpeakingSpec, aptisWritingSpec } from './Productive';

const BACK = { to: '/aptis?tab=practica', label: 'Simulador APTIS' };

function useSet(count: number) {
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('set') ?? '1');
  const set = Number.isFinite(raw) && raw >= 1 && raw <= Math.max(1, count) ? raw - 1 : 0;
  const go = (i: number) => setParams(i ? { set: String(i + 1) } : {}, { replace: true });
  return [set, go] as const;
}

export function HowTo({ part, color }: { part: AptisPart; color: string }) {
  return (
    <Card className="mb-5 flex gap-3.5 p-4 sm:p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] text-[22px]" style={{ background: tint(color, 15) }} aria-hidden>
        {part.icon}
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
          Cómo se responde
        </p>
        <p className="mt-0.5 text-[15px] leading-relaxed">{part.how_es}</p>
      </div>
    </Card>
  );
}

/** Chips to jump between sets, with a check on the done ones. */
function SetPicker({ count, cur, onGo, color, doneRef, label = 'Set' }: { count: number; cur: number; onGo: (i: number) => void; color: string; doneRef: (i: number) => boolean; label?: string }) {
  if (count <= 1) return null;
  return (
    <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Sets">
      <div className="flex w-max gap-1.5 pb-1">
        {Array.from({ length: count }, (_, i) => {
          const on = i === cur;
          const done = doneRef(i);
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onGo(i)}
              className={cn('flex h-9 items-center gap-1 rounded-full px-3.5 text-[13.5px] font-semibold tabular-nums transition-colors', !on && 'bg-fill text-label-2')}
              style={on ? { background: deep(color, 70), color: '#fff' } : undefined}
            >
              {done && <CheckCircle2 size={13} className={on ? '' : 'text-ink-green'} />}
              {label} {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Empty = () => (
  <Card className="p-6 text-center">
    <p className="text-[30px]" aria-hidden>
      🛠️
    </p>
    <p className="mt-1 text-[16px] font-semibold">Estamos preparando las preguntas de esta parte.</p>
    <p className="text-label-2 mt-1 text-[14px]">Vuelve pronto: el banco de APTIS se está ampliando.</p>
  </Card>
);

// ------------------------------------------------------------ objective --

export function ObjectivePractice({ part, bank }: { part: AptisPart; bank: Partial<AptisBank> }) {
  const comp = aptisComponent(part.component);
  const per = part.perSet ?? 1;
  const size = bankSize(part.id, bank);
  const count = Math.ceil(size / per);
  const [set, go] = useSet(count);
  const [round, setRound] = useState(0);
  const blocks = useMemo(() => partBlocks(part.id, bank, set * per, per), [part.id, bank, set, per]);
  const best = useBest(`aptis:${part.id}:`);
  const ref = (i: number) => aptisRef(part.id, `set-${i + 1}`);
  const isListening = part.component === 'listening';

  return (
    <Page eyebrow={`Simulador APTIS · ${comp.title} · ${part.label}`} title={part.title} subtitle={part.what_es} back={BACK} wide>
      <HowTo part={part} color={comp.color} />
      {!count ? (
        <Empty />
      ) : (
        <>
          <SetPicker count={count} cur={set} onGo={go} color={comp.color} doneRef={(i) => best.has(ref(i))} />
          <ObjectiveRun
            key={`${part.id}-${set}-${round}`}
            blocks={blocks}
            color={comp.color}
            plays={isListening ? 2 : 9}
            onDone={(r) => {
              const s = to50(r.pct);
              recordAttempt({
                entry: { exam: 'aptis', kind: 'practice', skill: part.component === 'core' ? 'language' : part.component, title: `APTIS · ${comp.title} ${part.label} · set ${set + 1}`, pct: Math.round(r.pct * 100), score: `${r.correct}/${r.total}` },
                xp: 3 + Math.round(r.correct * 1.2),
                skill: part.component === 'core' ? (part.id === 'core-vocab' ? 'vocabulary' : 'grammar') : isListening ? 'listening' : 'reading',
                ref: ref(set),
                level: asCefr(aptisCefr(s)),
              });
            }}
            result={(r) => {
              const pct = Math.round(r.pct * 100);
              return (
                <Card className="relative overflow-hidden p-5 sm:p-6">
                  <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-35 blur-3xl" style={{ background: comp.color }} aria-hidden />
                  <div className="relative flex flex-wrap items-center gap-5">
                    <ScoreRing pct={pct} value={`${r.correct}/${r.total}`} label={`${pct}%`} color={comp.color} />
                    <div className="min-w-[220px] flex-1">
                      <p className="text-[20px] font-bold">{pct >= 80 ? 'Muy bien' : pct >= 50 ? 'Vas por buen camino' : 'Repasa las explicaciones'}</p>
                      <p className="text-label-2 mt-1 text-[15px] leading-relaxed">Abajo tienes cada respuesta con su explicación en español. Sin reloj: en el examen esta parte entra en los {comp.minutes} minutos de {comp.title}.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="tinted" size="sm" onClick={() => setRound((x) => x + 1)}>
                          <RotateCcw size={14} /> Otra vez
                        </Button>
                        {count > 1 && (
                          <Button size="sm" className="text-white" style={{ background: deep(comp.color, 70) }} onClick={() => go((set + 1) % count)}>
                            <Shuffle size={14} /> Otro set
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            }}
          />
        </>
      )}
    </Page>
  );
}

// ------------------------------------------------------------ writing --

export function WritingPractice({ part, sets }: { part: AptisPart; sets: AptisWritingSet[] }) {
  const [set, go] = useSet(sets.length);
  const best = useBest(`aptis:${part.id}`);
  const w = sets[set];
  const num = part.id.split('-')[1] as '1' | '2' | '3' | '4';
  const [email, setEmail] = useState<'informal' | 'formal'>('informal');
  const ref = (i: number, x = '') => aptisRef(`${part.id}${x}`, sets[i]?.id ?? String(i));
  return (
    <Page eyebrow={`Simulador APTIS · Writing · ${part.label}`} title={part.title} subtitle={part.what_es} back={BACK} wide>
      <HowTo part={part} color={W_COLOR} />
      {!w ? (
        <Empty />
      ) : (
        <>
          <SetPicker count={sets.length} cur={set} onGo={go} color={W_COLOR} label="Club" doneRef={(i) => [...best.keys()].some((r) => r.endsWith(`:${sets[i]?.id}`))} />
          {num === '1' ? (
            <Part1Practice key={w.id} w={w} onMarked={(m) => record(part, w, m, ref(set))} />
          ) : num === '4' ? (
            <>
              <Segmented
                className="mb-4 w-full max-w-[420px]"
                value={email}
                onChange={setEmail}
                options={[
                  { value: 'informal', label: 'Email informal · 40–50' },
                  { value: 'formal', label: 'Email formal · 120–150' },
                ]}
              />
              <WritingTask key={`${w.id}-${email}`} spec={aptisWritingSpec(w, email)} color={W_COLOR} headline={aptisHeadline} scaleNote={SCALE_NOTE} onSubmitted={(_, words) => award(part, w, words, ref(set, `-${email}`))} onMarked={(m) => record(part, w, m, ref(set, `-${email}`), email)} />
            </>
          ) : (
            <WritingTask key={w.id} spec={aptisWritingSpec(w, num)} color={W_COLOR} headline={aptisHeadline} scaleNote={SCALE_NOTE} onSubmitted={(_, words) => award(part, w, words, ref(set))} onMarked={(m) => record(part, w, m, ref(set))} />
          )}
        </>
      )}
    </Page>
  );
}

const award = (part: AptisPart, w: AptisWritingSet, words: number, ref: string) => useProgress.getState().award({ kind: 'exam', title: `APTIS · Writing ${part.label} · ${w.club}`, skill: 'writing', xp: Math.min(12, 4 + Math.round(words / 15)), ref });

function record(part: AptisPart, w: AptisWritingSet, m: CriteriaMark, ref: string, email?: string) {
  const s = aptisScore(m);
  recordAttempt({
    entry: { exam: 'aptis', kind: 'writing', skill: 'writing', title: `APTIS · Writing ${part.label}${email ? ` · ${email}` : ''} · ${w.club}`, pct: s * 2, score: `${s}/50`, cefr: aptisCefr(s) },
    xp: 0,
    skill: 'writing',
    ref,
    level: asCefr(aptisCefr(s)),
  });
}

function Part1Practice({ w, onMarked }: { w: AptisWritingSet; onMarked: (m: CriteriaMark) => void }) {
  const [vals, setVals] = useState(['', '', '', '', '']);
  const [checked, setChecked] = useState(false);
  const [mark, setMark] = useState<CriteriaMark | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const filled = vals.filter((v) => v.trim()).length;
  const ask = async () => {
    setErr(null);
    setBusy(true);
    try {
      const m = await examine({
        exam: 'APTIS Writing',
        skill: 'writing',
        task: `APTIS Writing Part 1 (word-level writing). The candidate has joined ${w.club}. Answer each question with 1–5 words; full sentences are not needed, but spelling and meaning count.\n${w.part1.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`,
        criteria: WRITING_APTIS,
        scale: 'cefr',
        text: vals.map((v, i) => `${i + 1}. ${v.trim() || '(no answer)'}`).join('\n'),
        expected: '1–5 words per answer',
      });
      setMark(m);
      onMarked(m);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo corregir ahora.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-6">
        <p className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
          Part 1 · {w.club}
        </p>
        <p className="mt-1 mb-4 text-[15.5px] leading-relaxed">You are joining {w.club}. Answer the questions. Use 1–5 words for each answer.</p>
        <ShortAnswers w={w} values={vals} onChange={setVals} checked={checked} />
        <div className="mt-4 flex flex-wrap gap-2">
          {!checked ? (
            <Button className="text-white" style={{ background: deep(W_COLOR, 70) }} disabled={!filled} onClick={() => setChecked(true)}>
              Ver ejemplos <ArrowRight size={16} />
            </Button>
          ) : (
            <>
              {!mark && (
                <Button className="text-white" style={{ background: deep(W_COLOR, 70) }} disabled={busy} onClick={() => void ask()}>
                  <Sparkles size={16} /> {busy ? 'Corrigiendo…' : 'Corregir con el examinador IA'}
                </Button>
              )}
              <Button variant="gray" onClick={() => (setVals(['', '', '', '', '']), setChecked(false), setMark(null))}>
                <RotateCcw size={15} /> Otra vez
              </Button>
            </>
          )}
        </div>
        {err && <p className="text-ink-red mt-3 text-[14px]">{err}</p>}
      </Card>
      {mark && <CriteriaReport mark={mark} answer={vals.map((v, i) => `${i + 1}. ${v}`).join('\n')} color={W_COLOR} headline={aptisHeadline(mark)} scaleNote={SCALE_NOTE} />}
    </div>
  );
}

// ------------------------------------------------------------ speaking --

export function SpeakingPractice({ part, sets }: { part: AptisPart; sets: AptisBank['speaking'] }) {
  const [set, go] = useSet(sets.length);
  const best = useBest(`aptis:${part.id}:`);
  const s = sets[set];
  const num = Number(part.id.split('-')[1]) as 1 | 2 | 3 | 4;
  const ref = (i: number) => aptisRef(part.id, sets[i]?.id ?? String(i));
  return (
    <Page eyebrow={`Simulador APTIS · Speaking · ${part.label}`} title={part.title} subtitle={part.what_es} back={BACK} wide>
      <HowTo part={part} color={S_COLOR} />
      {!s ? (
        <Empty />
      ) : (
        <>
          <SetPicker count={sets.length} cur={set} onGo={go} color={S_COLOR} label="Tema" doneRef={(i) => best.has(ref(i))} />
          <p className="text-label-2 mb-3 px-1 text-[13.5px]">
            Tema: <span className="text-label font-semibold">{s.theme}</span>
            {num > 1 && ' · Las imágenes son ilustraciones de la app; en el examen real verás fotografías.'}
          </p>
          <SpeakingTask
            key={`${s.id}-${num}`}
            spec={aptisSpeakingSpec(s, [num])}
            color={S_COLOR}
            headline={aptisHeadline}
            scaleNote={SCALE_NOTE}
            onFinished={() => useProgress.getState().award({ kind: 'exam', title: `APTIS · Speaking ${part.label} · ${s.theme}`, skill: 'speaking', xp: num === 4 ? 10 : 8, ref: ref(set) })}
            onMarked={(m) => {
              const sc = aptisScore(m);
              recordAttempt({
                entry: { exam: 'aptis', kind: 'speaking', skill: 'speaking', title: `APTIS · Speaking ${part.label} · ${s.theme}`, pct: sc * 2, score: `${sc}/50`, cefr: aptisCefr(sc) },
                xp: 0,
                skill: 'speaking',
                ref: ref(set),
                level: asCefr(aptisCefr(sc)),
              });
            }}
          />
        </>
      )}
    </Page>
  );
}
