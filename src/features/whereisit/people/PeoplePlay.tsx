/**
 * "Where Is It?" · Buscar personas — la partida: FIND (tocar a la persona en la escena) y WHERE (elegir la frase).
 * La misma vista 3D vive toda la ronda: solo cambian de sitio las personas (con un fundido corto).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Hand, Volume2 } from 'lucide-react';
import { ResultNote, SayCard, ToyButton } from '@/components/game/toy';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { stopSpeaking } from '@/lib/speech';
import { TIPS } from '../engine';
import { findTip } from '../relations';
import { SceneView, type Focus } from '../Scene';
import { Layout, NextButton, noteSize, say } from '../StageLayout';
import type { PlayProps } from '../WhereIsItPage';
import { project } from '../gfx/layout';
import type { PeopleSpec, ViewHandle } from '../gfx/view';
import type { Plan } from './index';

interface PeopleFeedback { ok: boolean; msg: string; tip?: string }

export function PeoplePlay({ plan, round, title, hush, onLoad, onSeen, onFail, onResult, onNext, onQuit }: PlayProps & { plan: Plan; /** 0…1 */ onLoad: (f: number) => void; onFail: (why: 'people' | 'scene') => void }) {
  const index = round.index;
  const [view, setView] = useState<ViewHandle | null>(null);
  const [load, setLoad] = useState(0);
  const [ready, setReady] = useState(false);
  const [veil, setVeil] = useState(true);
  const [shown, setShown] = useState(0);
  const [opened, setOpened] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [feedback, setFeedback] = useState<PeopleFeedback | null>(null);
  const [at, setAt] = useState(index);
  if (at !== index) { setAt(index); setChosen(null); setFeedback(null); }
  const item = plan.items[index];
  const done = !!feedback;
  const onFeedback = (f: PeopleFeedback) => { setFeedback(f); onResult(f.ok); };
  const fail = useRef(onFail);
  fail.current = onFail;

  // the characters of the round (only now: the menu and the other modes never download them)
  useEffect(() => {
    if (!view) return;
    let dead = false;
    setReady(false); setOpened(false); setVeil(true); setLoad(0.05);
    view.loadPeople(plan.cast.ids, (f) => { if (!dead) setLoad(Math.max(0.05, f)); })
      .then(() => { if (!dead) setReady(true); })
      .catch((e) => { console.warn('[wii3d] personas', e); if (!dead && !/vista cerrada|contexto perdido/.test(String(e))) fail.current('people'); });
    return () => { dead = true; };
  }, [plan, view]);

  // the curtain opens when they are really drawn (the first time their shaders have to be compiled)
  useEffect(() => { if (!ready || !view) return; let dead = false; view.afterFrame(() => { if (!dead) { setVeil(false); setOpened(true); } }); return () => { dead = true; }; }, [ready, view]);

  // a new question; every few of them the people change places behind a short fade
  useEffect(() => {
    if (!item || !ready || item.arr === shown) return;
    setVeil(true);
    const a = window.setTimeout(() => setShown(item.arr), 260);
    return () => window.clearTimeout(a);
  }, [item, ready, shown]);
  // …and it lifts once they are drawn in their new places
  useEffect(() => {
    if (!opened || !view) return;
    let dead = false;
    view.afterFrame(() => { if (!dead) setVeil(false); });
    return () => { dead = true; };
  }, [shown, opened, view]);
  const live = !!item && opened && item.arr === shown;
  useEffect(() => { onLoad(ready ? 1 : load); }, [ready, load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onSeen(opened && !!view); }, [opened, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!live || hush || !item || item.kind !== 'find') return; const id = window.setTimeout(() => say(item.text), 300); return () => { window.clearTimeout(id); stopSpeaking(); }; }, [live, item, hush]);

  const people = plan.arrangements[shown] ?? [];
  const labels = plan.labels[shown] ?? [];
  const spec: PeopleSpec | null = ready ? {
    key: `${plan.seed}-${shown}`, people,
    marks: !live || !item ? [] : !done ? (item.kind === 'where' ? [{ i: item.target, kind: 'ask' }] : [])
      : [{ i: item.target, kind: 'right' }, ...(item.kind === 'find' && chosen !== null && chosen !== item.target ? [{ i: chosen, kind: 'wrong' as const }] : [])],
    mood: { n: count, happy: chosen === null || !item ? undefined : (item.kind === 'find' ? chosen === item.target : chosen === item.answer) ? item.target : undefined, no: chosen !== null && item?.kind === 'find' && chosen !== item.target ? chosen : undefined },
  } : null;

  const boxes = useMemo(() => {
    const c = plan.scene.world.cam;
    return people.map((p) => {
      const a = project(c, [p.x, p.y + p.h, p.z]), b = project(c, [p.x, p.y, p.z + (p.seat ? 0.35 : 0)]), half = (0.5 * 0.27) / (a.depth * c.tanH);
      return { x0: Math.min(a.sx, b.sx) - half, x1: Math.max(a.sx, b.sx) + half, y0: a.sy, y1: b.sy };
    });
  }, [plan, people]);
  // names keep off the arrow over somebody's head too
  const marked = (spec?.marks ?? []).map((m) => m.i).join();
  const clear = useMemo(() => boxes.map((b, i) => (marked.split(',').includes(String(i)) ? { ...b, top: project(plan.scene.world.cam, [people[i]!.x, people[i]!.y + people[i]!.h + 0.52, people[i]!.z]).sy } : b)), [boxes, marked, plan, people]);
  // the camera moves in on whoever the answer is about
  const focus: Focus | null = useMemo(() => {
    if (!done || !item || !live) return null;
    const c = plan.scene.world.cam;
    const who = [item.target, ...(item.kind === 'find' && chosen !== null && chosen !== item.target ? [chosen] : [])].map((i) => {
      // from the arrow over the head to the tips of the shoes, which are nearer than the body
      const p = people[i]!, b = boxes[i]!;
      return { x0: b.x0, x1: b.x1, y0: project(c, [p.x, p.y + p.h + 0.52, p.z]).sy, y1: project(c, [p.x, p.ground, p.z + (p.seat ? 0.62 : 0.3)]).sy };
    });
    const x0 = Math.min(...who.map((b) => b.x0)), x1 = Math.max(...who.map((b) => b.x1)), y0 = Math.max(0, Math.min(...who.map((b) => b.y0)) - 0.01), y1 = Math.min(1, Math.max(...who.map((b) => b.y1)) + 0.02);
    const z = Math.min(who.length > 1 ? 1.6 : 1.75, 1 / Math.max(0.01, x1 - x0 + 0.08), 1 / Math.max(0.01, y1 - y0));
    return z < 1.08 ? null : { z, x: (x0 + x1) / 2 - 0.5 / z, y: (y0 + y1) / 2 - 0.5 / z };
  }, [done, item, live, chosen, boxes, plan, people]);

  // tests only: who has to be tapped (nothing on the page tells)
  useEffect(() => { (window as unknown as { __wiiPeople?: unknown }).__wiiPeople = live && item ? { target: item.target, kind: item.kind } : null; }, [live, item]);

  const pick = (i: number) => {
    if (!live || done || veil || !item || item.kind !== 'find') return;
    setChosen(i); setCount((n) => n + 1);
    const who = labels[i]!;
    if (i === item.target) { onFeedback({ ok: true, msg: item.full }); say(item.full); return; }
    onFeedback({ ok: false, msg: `${t(`That's ${who.en}.`, `Esa persona es: ${who.en}.`)} ${item.full}` });
    say(item.full);
  };
  const choose = (i: number) => {
    if (!live || done || !item) return;
    setChosen(i); setCount((n) => n + 1);
    const ok = i === item.answer;
    const wrong = item.options[i]!.clauses.find((c) => !item.clues.some((q) => q.rel === c.rel && q.a.join() === c.a.join()));
    onFeedback({ ok, msg: ok ? item.full : `${t('Look again:', 'Mira otra vez:')} ${item.full}`, tip: !ok && wrong ? findTip(TIPS, item.clues[0]!.rel, wrong.rel) : undefined });
    say(item.full);
  };

  const sides = !!item && /(to|on) the (left|right)\b/.test([item.text, ...item.options.map((o) => o.text)].join(' '));
  const wrong = item?.kind === 'where' && done && chosen !== null && chosen !== item.answer ? item.options[chosen] : null;
  const wordy = (wrong?.text.length ?? 0) + (feedback?.msg.length ?? 0) + (feedback?.tip?.length ?? 0) > 150;
  const side = done && item ? (
    <>
      {wrong && <ToyButton disabled className={cn('wp-opt bad', wordy && 'longs')} icon={<span className="n" aria-hidden>{'ABCD'[chosen!]}</span>}>{wrong.text}</ToyButton>}
      <ResultNote className={cn('col', wordy && 'longs')} testId="wii-feedback" ok={feedback.ok} message={feedback.msg} tip={feedback.tip} />
      <div className="wp-row">
        <button type="button" className="ty-btn ty-ear" data-testid="wii-listen-answer" aria-label={t('Listen to the answer', 'Escuchar la respuesta')} title={t('Listen to the answer', 'Escuchar la respuesta')} onClick={() => say(item.full)}><span className="ty-face"><Volume2 size={26} strokeWidth={2.75} aria-hidden /></span></button>
        <NextButton key={index} last={index + 1 >= round.items.length} onNext={onNext} />
      </div>
    </>
  ) : item?.kind === 'where' ? (
    <div className={cn('wp-opts', item.options.reduce((n, o) => n + o.text.length, 0) > 220 && 'longs')} role="group" aria-label={t('Options', 'Opciones')}>
      {item.options.map((o, i) => (
        <ToyButton key={`${item.id}-${i}`} testId={`wii-opt-${i}`} disabled={!live} onClick={() => choose(i)} className="wp-opt" data={{ correct: i === item.answer ? '1' : '0' }} icon={<span className="n" aria-hidden>{'ABCD'[i]}</span>}>{o.text}</ToyButton>
      ))}
    </div>
  ) : (
    <p data-testid="wii-tap-hint" className="wp-chip wp-tap"><Hand size={24} aria-hidden />{t('Tap the person in the picture.', 'Toca a la persona en la escena.')}</p>
  );
  const text = live && item ? item.text : t('Getting the place ready…', 'Preparando el lugar…');
  return (
    <Layout people item={item?.id ?? 'loading'} title={title} round={round} onQuit={onQuit} done={done} side={side}
      note={(
        <SayCard key={live ? item.id : 'wait'} className={cn(noteSize(text), sides && 'sub')} disabled={!live} onListen={() => item && say(item.text)} listenTestId="wii-listen"
          text={<span data-testid="wii-question" data-kind={item?.kind}>{text}</span>} sub={sides ? <span data-testid="wii-sides">{t('Left and right are as you see them', 'La izquierda y la derecha son las que ves')}<span className="wp-far">{t(' on the screen', ' en la pantalla')}</span>.</span> : undefined} />
      )}
      scene={(frame, cam, tip) => (
        <div className="absolute inset-0" data-testid="wii-people" data-ready={live && !veil ? '1' : '0'} data-arr={shown}>
          <SceneView scene={plan.def} objects={[]} frame={frame} cam={cam} tip={tip} onView={setView} people={spec} onPerson={pick} avoid={clear} focus={focus} onFail={() => onFail('scene')} />
          <div aria-hidden className={cn('wp-veil', veil ? 'opacity-100' : 'opacity-0')} />
        </div>
      )} />
  );
}
