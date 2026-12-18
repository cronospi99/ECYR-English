/**
 * Linguaskill Reading and Listening practice: /linguaskill/<task> lists the
 * sets by level, ?set=<id> plays one with explanations at the end.
 */
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Headphones, ListChecks } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { LS_LEVELS, loadLs, lsCefr, lsModule, lsPct, lsRef, lsShow, testletScore, type LsLevel, type LsTask } from '@/content/linguaskill';
import { ObjectiveRun } from '@/features/examkit/ObjectiveRun';
import { pointsOf } from '@/features/examkit/blocks';
import { LevelPicker, Rise, ScoreRing, TileLink, asCefr, recordAttempt, useBest } from '@/features/examkit/ui';
import { ink, tint } from '@/lib/color';
import { practiceSets, toBlock, type PracticeKey } from './convert';

export function PracticeTask({ task }: { task: LsTask }) {
  const key = task.id as PracticeKey;
  const mod = lsModule(task.module);
  const [params] = useSearchParams();
  const setId = params.get('set');
  const { data: items, error } = useAsync(() => loadLs(key), [key]);
  const bank = useMemo(() => (items ? { [key]: items } : null), [items, key]);
  const sets = useMemo(() => (bank ? practiceSets(key, bank) : []), [bank, key]);
  const best = useBest(`linguaskill:${key}:`);
  const [level, setLevel] = useState<LsLevel | 'all'>('all');
  const [round, setRound] = useState(0);

  const back = { to: '/linguaskill?tab=practica', label: 'Simulador Linguaskill' };
  if (error) return <Page back={back}><LoadError /></Page>;
  if (!bank) return <Page back={back}><PageLoader /></Page>;

  const set = setId ? sets.find((s) => s.id === setId) : null;
  if (set) {
    const blocks = set.items.map((i) => toBlock(key, bank, i)).filter((b) => !!b);
    const idx = sets.indexOf(set);
    const next = sets[idx + 1];
    return (
      <Page eyebrow={`Simulador Linguaskill · ${mod.title} · ${set.level}`} title={task.title} subtitle={task.what_es} back={{ to: `/linguaskill/${key}`, label: task.title }} wide>
        <HowTo task={task} color={mod.color} />
        <ObjectiveRun
          key={`${set.id}-${round}`}
          blocks={blocks}
          color={mod.color}
          plays={2}
          onDone={(r) => {
            const est = testletScore(set.level, r.pct);
            recordAttempt({
              entry: { exam: 'linguaskill', kind: 'practice', skill: task.module, title: `${task.title} · ${set.level}`, pct: lsPct(est), score: `≈ ${lsShow(est)}`, cefr: lsCefr(est) },
              xp: 4 + Math.round(r.correct * 1.5),
              skill: task.module === 'listening' ? 'listening' : 'reading',
              ref: lsRef(key, set.id),
              level: asCefr(set.level),
            });
          }}
          result={(r) => {
            const pct = Math.round(r.pct * 100);
            const est = testletScore(set.level, r.pct);
            return (
              <Card className="relative overflow-hidden p-5 sm:p-6">
                <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-35 blur-3xl" style={{ background: mod.color }} aria-hidden />
                <div className="relative flex flex-wrap items-center gap-5">
                  <ScoreRing pct={pct} value={`${pct}%`} label={`${r.correct} de ${r.total}`} color={mod.color} />
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[20px] font-bold">{pct >= 70 ? 'Nivel superado' : pct >= 40 ? 'Casi lo tienes' : 'Este nivel todavía cuesta'}</p>
                    <p className="text-label-2 mt-1 text-[15px] leading-relaxed">
                      En preguntas de nivel {set.level}, este resultado equivale a unos <b style={{ color: ink(mod.color) }}>{lsShow(est)}</b> puntos en la escala Cambridge ({lsCefr(est)}). Es una referencia: el examen real mezcla niveles.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="tinted" size="sm" onClick={() => setRound((n) => n + 1)}>
                        Otra vez
                      </Button>
                      {next && (
                        <Link to={`/linguaskill/${key}?set=${next.id}`}>
                          <Button variant="filled" size="sm" className="text-white" style={{ background: mod.color }}>
                            Siguiente set ({next.level})
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          }}
        />
      </Page>
    );
  }

  const shown = sets.filter((s) => level === 'all' || s.level === level);
  return (
    <Page eyebrow={`Simulador Linguaskill · ${mod.title}`} title={task.title} subtitle={task.what_es} back={back} wide>
      <HowTo task={task} color={mod.color} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <LevelPicker levels={LS_LEVELS} value={level} onChange={setLevel} color={mod.color} all />
        <span className="text-label-2 ml-auto text-[14px]">{shown.length} sets</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((s, i) => {
          const b = best.get(lsRef(key, s.id));
          const n = s.items.map((it) => toBlock(key, bank, it)).reduce((a, bl) => a + (bl ? pointsOf(bl) : 0), 0);
          return (
            <Rise key={s.id} i={i}>
              <TileLink
                to={`/linguaskill/${key}?set=${s.id}`}
                icon={<span className="text-[15px] font-bold" style={{ color: ink(mod.color) }}>{s.level}</span>}
                eyebrow={`Nivel ${s.level}`}
                title={`Set ${s.id.split('-')[1]}`}
                text={`${n} pregunta${n === 1 ? '' : 's'}${task.module === 'listening' ? ' · audio dos veces' : ''}`}
                color={mod.color}
                done={b !== undefined}
                foot={
                  b !== undefined ? (
                    <span className="text-ink-green inline-flex items-center gap-1">
                      <CheckCircle2 size={12} /> Mejor: {b ?? '–'}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">{task.module === 'listening' ? <Headphones size={12} /> : <ListChecks size={12} />} Sin hacer</span>
                  )
                }
              />
            </Rise>
          );
        })}
      </div>
    </Page>
  );
}

export function HowTo({ task, color }: { task: LsTask; color: string }) {
  return (
    <Card className="mb-5 flex gap-3.5 p-4 sm:p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] text-[22px]" style={{ background: tint(color, 15) }} aria-hidden>
        {task.icon}
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
          Cómo se responde
        </p>
        <p className="mt-0.5 text-[15px] leading-relaxed">{task.how_es}</p>
      </div>
    </Card>
  );
}
