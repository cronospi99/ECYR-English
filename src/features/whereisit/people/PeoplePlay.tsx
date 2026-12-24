/**
 * "Where Is It?" · Buscar personas — la partida: FIND (tocar a la persona en la escena) y WHERE (elegir la frase).
 * La misma vista 3D vive toda la ronda: solo cambian de sitio las personas (con un fundido corto).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Hand, Volume2 } from 'lucide-react';
import { AppIcon } from '@/components/icons';
import { glass } from '@/components/game/GameStage';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { stopSpeaking } from '@/lib/speech';
import { TIPS } from '../engine';
import { findTip } from '../relations';
import { SceneView, useWidth, type Focus } from '../Scene';
import { Layout, TurnTip, say } from '../StageLayout';
import { project } from '../gfx/layout';
import type { PeopleSpec, ViewHandle } from '../gfx/view';
import type { Plan } from './index';

export interface PeopleFeedback { ok: boolean; msg: string; tip?: string }

export function PeoplePlay({ plan, index, feedback, onFeedback, onFail }: {
  plan: Plan | null; index: number; feedback: ReactNode | null; onFeedback: (f: PeopleFeedback) => void; onFail: (why: string) => void;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const width = useWidth(sceneRef);
  const [view, setView] = useState<ViewHandle | null>(null);
  const [load, setLoad] = useState(0);
  const [ready, setReady] = useState(false);
  const [veil, setVeil] = useState(true);
  const [shown, setShown] = useState(0);
  const [opened, setOpened] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const item = plan?.items[index];
  const done = !!feedback;
  const fail = useRef(onFail);
  fail.current = onFail;

  // the characters of the round (only now: the menu and the other modes never download them)
  useEffect(() => {
    if (!plan || !view) return;
    let dead = false;
    setReady(false); setOpened(false); setLoad(0.05);
    view.loadPeople(plan.cast.ids, (f) => { if (!dead) setLoad(Math.max(0.05, f)); })
      .then(() => { if (!dead) setReady(true); })
      .catch((e) => { console.warn('[wii3d] personas', e); if (!dead) fail.current(String(e)); });
    return () => { dead = true; };
  }, [plan, view]);

  // the curtain opens when they are really drawn (the first time their shaders have to be compiled)
  useEffect(() => { if (!ready || !view) return; let dead = false; view.afterFrame(() => { if (!dead) { setVeil(false); setOpened(true); } }); return () => { dead = true; }; }, [ready, view]);

  // a new question; every few of them the people change places behind a short fade
  useEffect(() => { setChosen(null); }, [index]);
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
  const live = !!plan && !!item && opened && item.arr === shown;
  useEffect(() => { if (!live || !item || item.kind !== 'find') return; const id = window.setTimeout(() => say(item.text), 300); return () => { window.clearTimeout(id); stopSpeaking(); }; }, [live, item]);

  const people = plan?.arrangements[shown] ?? [];
  const labels = plan?.labels[shown] ?? [];
  const spec: PeopleSpec | null = plan && ready ? {
    key: `${plan.seed}-${shown}`, people,
    marks: !live || !item ? [] : !done ? (item.kind === 'where' ? [{ i: item.target, kind: 'ask' }] : [])
      : [{ i: item.target, kind: 'right' }, ...(item.kind === 'find' && chosen !== null && chosen !== item.target ? [{ i: chosen, kind: 'wrong' as const }] : [])],
    mood: { n: count, happy: chosen === null || !item ? undefined : (item.kind === 'find' ? chosen === item.target : chosen === item.answer) ? item.target : undefined, no: chosen !== null && item?.kind === 'find' && chosen !== item.target ? chosen : undefined },
  } : null;

  const boxes = useMemo(() => {
    if (!plan) return [];
    const c = plan.scene.world.cam;
    return people.map((p) => {
      const a = project(c, [p.x, p.y + p.h, p.z]), b = project(c, [p.x, p.y, p.z + (p.seat ? 0.35 : 0)]), half = (0.5 * 0.27) / (a.depth * c.tanH);
      return { x0: Math.min(a.sx, b.sx) - half, x1: Math.max(a.sx, b.sx) + half, y0: a.sy, y1: b.sy };
    });
  }, [plan, people]);
  // the camera moves in on whoever the answer is about
  const focus: Focus | null = useMemo(() => {
    if (!done || !item || !live || !plan) return null;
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
  const opts = item?.kind === 'where' && (
    <div className="grid grid-cols-1 gap-2 @md:grid-cols-2" role="group" aria-label={t('Options', 'Opciones')}>
      {item.options.map((o, i) => (
        <button key={`${item.id}-${i}`} type="button" data-testid={`wii-opt-${i}`} data-correct={i === item.answer ? '1' : '0'} disabled={done || !live} onClick={() => choose(i)}
          className={cn('min-h-13 rounded-2xl px-4 py-2 text-left text-[16px] leading-snug font-extrabold shadow-[0_4px_0_rgb(0_0_0/0.2)] transition-colors',
            !done && 'bg-white text-[#10204a] active:translate-y-0.5',
            done && i === item.answer && 'bg-[#2fd27a] text-[#062a15]',
            done && i === chosen && i !== item.answer && 'bg-[#ff6b6b] text-white',
            done && i !== item.answer && i !== chosen && 'bg-white/30 text-white/70')}>
          {o.text}
        </button>
      ))}
    </div>
  );
  const listen = done && item && (
    <button type="button" data-testid="wii-listen-answer" onClick={() => say(item.full)} className={cn('inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-black', glass)}><Volume2 size={19} />{t('Listen to the answer', 'Escuchar la respuesta')}</button>
  );
  const tip = item?.kind === 'find' && !done && (
    <p data-testid="wii-tap-hint" className={cn('flex items-center gap-2 rounded-2xl px-4 py-3 text-[15px] font-bold', glass)}><Hand size={20} className="shrink-0 text-[#ffd23f]" />{t('Tap the person in the picture.', 'Toca a la persona en la escena.')}</p>
  );
  return (
    <Layout
      item={item?.id ?? 'loading'}
      text={(
        <div>
          <div className={cn('flex items-center gap-3 rounded-2xl p-2.5 pr-3.5', glass)}>
            <button type="button" aria-label={t('Listen', 'Escuchar')} data-testid="wii-listen" disabled={!live} onClick={() => item && say(item.text)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ffd23f] text-[#10204a] shadow-[0_3px_0_#c79a00]"><Volume2 size={22} /></button>
            <p data-testid="wii-question" data-kind={item?.kind} className="text-[17px] leading-snug font-extrabold sm:text-[19px]">{live && item ? item.text : t('Getting the place ready…', 'Preparando el lugar…')}</p>
          </div>
          {sides && <p data-testid="wii-sides" className="mt-1.5 px-2 text-[12.5px] font-semibold text-white/75">{t('Left and right are as you see them on the screen.', 'La izquierda y la derecha son las que ves en la pantalla.')}</p>}
          <TurnTip />
        </div>
      )}
      scene={plan ? (
        <div className="relative" data-testid="wii-people" data-ready={live && !veil ? '1' : '0'} data-arr={shown}>
          <SceneView ref={sceneRef} scene={plan.def} objects={[]} width={width} onView={setView} people={spec} onPerson={pick} avoid={boxes} focus={focus} />
          <div aria-hidden className={cn('pointer-events-none absolute inset-0 rounded-[22px] bg-[#0d1b3f] transition-opacity duration-200', veil ? 'opacity-100' : 'opacity-0')} />
          {!opened && <Loading value={ready ? 1 : load} />}
        </div>
      ) : <div className="relative aspect-[16/10] rounded-[22px] bg-[#0d1b3f]"><Loading value={0} /></div>}
      dock={<div className="space-y-2">{feedback}{listen}{tip}{opts}</div>}
    />
  );
}

function Loading({ value }: { value: number }) {
  return (
    <div className="absolute inset-0 grid place-items-center p-6" data-testid="wii-people-loading">
      <div className="w-full max-w-[300px] text-center">
        <p className="mb-3 flex items-center justify-center gap-2 text-[16px] font-black text-white"><AppIcon name="party" size={22} />{t("Everyone's on the way…", 'Van llegando las personas…')}</p>
        <div className="h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-gradient-to-r from-[#ffd23f] to-[#ff9a3d] transition-[width] duration-200" style={{ width: `${Math.round(Math.max(0.04, value) * 100)}%` }} /></div>
      </div>
    </div>
  );
}
