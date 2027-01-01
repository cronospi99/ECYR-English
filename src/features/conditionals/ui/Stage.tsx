/* The river on screen. It owns the loop, the brass labels and the fallbacks: the
   final scene, then the plain board, then the flat sketch. What is drawn comes
   from a SceneController (view.ts). */
import { useEffect, useRef, useState } from 'react';
import { t, tx, type Tx } from '@/lib/gameLang';
import type { Impact } from '../audio';
import { feedback } from '../feedback';
import { mapOf, type MapId } from '../maps';
import type { LiftPiece } from '../maps/lift';
import View2D from '../View2D';
import LiftView2D from './LiftView2D';
import type { Quality, Ride, SceneController, SceneFactory, Target, ViewProps } from '../view';
import { FORCE_GREY } from './flags';
import Fps from './Fps';
import MapButtons from './MapButtons';
import { attachMapView, mapKey } from './mapView';
import { useSettings } from './settings';
import Who, { placeWho } from './Who';

export type SceneKind = 'real' | 'grey' | 'flat';
// one final scene per map: sceneAdapter is the river, <map>Adapter the others
const adapters = import.meta.glob<{ createScene: SceneFactory }>('./*Adapter.ts');
const load = (kind: 'real' | 'grey', map: string): Promise<SceneFactory> => {
  const real = adapters[`./${map === 'river' ? 'scene' : map}Adapter.ts`];
  return (kind === 'real' && real ? real() : import('../view3d')).then((m) => m.createScene);
};
/** A download that never answers must not leave an empty screen. */
const PATIENCE = 60_000;
/** How long the celebration lasts before the score, and the longest wait for the last crossing. */
const CHEER = 2300, WAIT = 30_000;
/** The touch that sent them off must not be the one that skips the trip; and a picture without a trip takes this long. */
const GRACE = 600, PLAIN = 1200;

// the brass labels of each map, by the name its scene gives the piece
const LIFT_LABELS: readonly LiftPiece[] = ['cable', 'brake', 'tank', 'generator', 'pump', 'lever', 'door-top', 'door-bottom'];
const LABELS: Record<MapId, readonly (readonly [string, string])[]> = {
  river: ['gate', 'crank', 'planks', 'rope', 'raft', 'net'].map((n) => [n, n] as const),
  lift: LIFT_LABELS.map((n) => [n, mapOf('lift').parts[n].en.replace(/^the | \(.*\)$/g, '')] as const),
};
/** Labels that stay at the edge, with an arrow, when their thing is out of the picture at one side. */
const POINTED: readonly string[] = ['generator'] satisfies readonly LiftPiece[];
const LOADING: Record<MapId, Tx> = { river: ['Opening the sluice…', 'Abriendo la esclusa…'], lift: ['Calling the lift…', 'Llamando al ascensor…'] };
const showFps = new URLSearchParams(location.search).has('fps');

function first(): SceneKind {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return 'flat';
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !gl ? 'flat' : FORCE_GREY ? 'grey' : 'real';
  } catch {
    return 'flat';
  }
}

interface Props extends ViewProps {
  quality: Quality;
  paused: boolean;
  focus: string;
  /** Choosing who crosses: everybody wears a medallion. */
  choosing: boolean;
  /** The level is won: cheer, then call onCelebrated. */
  celebrate: boolean;
  onCelebrated: () => void;
  onImpact: (hit: Impact) => void;
  onRide?: Ride;
  onKind: (kind: SceneKind) => void;
  /** People are crossing (the number of that trip): a tap, Space or Enter skips it. */
  away?: number | null;
  /** They have got there. */
  onLanded?: () => void;
  /** Which map is drawn. */
  map?: MapId;
  /** Something is on screen. */
  onReady?: () => void;
}

/** The plain board (view3d) only draws the river: the other maps fall straight to their flat sketch. */
const plain = (kind: SceneKind, map: MapId = 'river'): SceneKind => (kind === 'grey' && map !== 'river' ? 'flat' : kind);

export default function Stage(props: Props) {
  const [kind, setKind] = useState(() => plain(first(), props.map));
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const who = useRef<HTMLDivElement>(null);
  const pointed = useRef<{ id: string | null; until: number }>({ id: null, until: 0 });
  const scene = useRef<SceneController | null>(null);
  const latest = useRef(props);
  const settings = useSettings();
  const { celebrate, away = null } = props;
  const left = useRef(0);

  const apply = () => {
    const c = scene.current;
    const p = latest.current;
    if (!c) return;
    c.setReducedMotion(p.reducedMotion);
    c.setFocus?.(p.focus);
    c.applyState(p.scene);
    c.setFlow(p.scene.vars.current === 'strong' ? 1 : 0);
    c.setGate(p.scene.vars.current === 'slow' ? 0 : 1);
    c.highlight(p.lights);
    c.setHolo(p.holo);
    c.play(p.event);
  };
  useEffect(() => { latest.current = props; apply(); });
  useEffect(() => { scene.current?.setQuality(props.quality); }, [props.quality]);
  useEffect(() => { latest.current.onKind(kind); }, [kind]);
  useEffect(() => { if (ready || kind === 'flat') latest.current.onReady?.(); }, [ready, kind]);

  // the ending: wait for the last crossing, cheer, hand over to the score; a tap or a key skips
  useEffect(() => {
    if (!celebrate) return;
    const started = performance.now();
    let cheered = 0, over = false;
    const done = () => { if (!over) { over = true; latest.current.onCelebrated(); } };
    const cheer = () => { cheered = performance.now(); scene.current?.celebrate?.(); };
    const tick = setInterval(() => {
      const now = performance.now();
      if (!cheered) { if (!scene.current?.busy?.() || now - started > WAIT) cheer(); }
      else if (now - cheered > (latest.current.reducedMotion ? 300 : CHEER)) done();
    }, 100);
    const skip = () => { scene.current?.finish?.(); if (!cheered) cheer(); done(); };
    const arm = setTimeout(() => { addEventListener('pointerdown', skip); addEventListener('keydown', skip); }, 400);
    return () => { clearInterval(tick); clearTimeout(arm); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); };
  }, [celebrate]);

  // a crossing is there to be watched: the game goes on when the raft (or the cabin) has arrived
  const [canSkip, setCanSkip] = useState(false);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (away === null) return;
    const started = left.current = performance.now();
    let over = false;
    const watch = setInterval(() => {
      const c = scene.current, now = performance.now() - started;
      if (over || (c?.voyage ? c.voyage() : now < (latest.current.reducedMotion ? 0 : PLAIN))) { if (now > GRACE) setCanSkip(!!c?.voyage); return; }
      over = true;
      latest.current.onLanded?.();
    }, 80);
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.repeat || latest.current.paused || performance.now() - started < GRACE || (e.target instanceof Element && e.target.closest('button, a, input, select, dialog'))) return;
      e.preventDefault();
      scene.current?.finish?.();
    };
    addEventListener('keydown', key);
    return () => { clearInterval(watch); removeEventListener('keydown', key); setCanSkip(false); };
  }, [away]);

  useEffect(() => {
    if (kind === 'flat') return;
    const el = host.current!;
    // A canvas of our own per mount: a disposed WebGL context cannot be used again.
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
    let gone = false, raf = 0;
    setReady(false);
    const fail = (why?: unknown) => {
      if (gone) return;
      console.info(`Conditionals: the ${kind} scene is not available.`, why ?? '');
      gone = true;
      setKind(plain(kind === 'real' ? 'grey' : 'flat', latest.current.map));
    };
    const late = setTimeout(() => fail('it took too long'), PATIENCE);
    const observer = new ResizeObserver(() => scene.current?.resize(el.clientWidth, el.clientHeight));
    const at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const touch = attachMapView(canvas, () => scene.current?.hands, (x, y) => !!scene.current?.who?.(x, y));
    const click = (e: MouseEvent) => {
      const c = scene.current;
      if (touch.dragged()) return; // the map was moved: nothing was chosen
      if (!c || (latest.current.away != null && performance.now() - left.current < GRACE)) return;
      const id = c.who?.(...at(e));
      if (id) pointed.current = { id, until: performance.now() + 2500 };
      const hit = c.tap(...at(e));
      if (hit) latest.current.onPick(hit);
    };
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') pointed.current = { id: scene.current?.who?.(...at(e)) ?? null, until: Infinity }; };
    const stop = feedback.on((cue) => scene.current?.react(cue));
    void load(kind, latest.current.map ?? 'river').then((make) => make(canvas, () => fail('the context was lost'), (hit) => latest.current.onImpact(hit), (speed, o) => latest.current.onRide?.(speed, o))).then((c) => {
      if (gone) return c.dispose();
      clearTimeout(late);
      scene.current = c;
      setReady(true);
      c.setQuality(latest.current.quality);
      c.resize(el.clientWidth, el.clientHeight);
      apply();
      observer.observe(el);
      canvas.addEventListener('click', click);
      canvas.addEventListener('pointermove', move);
      let last = performance.now();
      let drawnPaused = false;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        // paused: one more still frame, then nothing
        if (latest.current.paused && drawnPaused) return;
        drawnPaused = latest.current.paused;
        c.frame(latest.current.paused ? 0 : dt);
        if (!tags.current) return; // leaving: the screen is gone before the loop is stopped
        place(c, tags.current);
        setMoved(!!c.hands?.moved);
        const one = pointed.current.until > now ? pointed.current.id : null;
        if (who.current) placeWho(who.current, c, latest.current.choosing && !c.busy?.(), one);
      };
      raf = requestAnimationFrame(loop);
    }).catch(fail);
    return () => {
      gone = true;
      clearTimeout(late);
      cancelAnimationFrame(raf);
      observer.disconnect();
      stop();
      touch.detach();
      setMoved(false);
      canvas.removeEventListener('click', click);
      canvas.removeEventListener('pointermove', move);
      scene.current?.dispose();
      scene.current = null;
      canvas.remove();
    };
    // the loop reads the latest props through a ref
  }, [kind]);

  const fps = (showFps || settings.fps) && <Fps scene={scene} quality={props.quality} kind={kind} />;
  if (kind === 'flat') return <div className="cnd-stage flat">{props.map === 'lift' ? <LiftView2D {...props} /> : <View2D {...props} />}{fps}</div>;
  return (
    <div className="cnd-stage">
      {kind === 'real' && !ready && <div className="cnd-loading" role="status"><span>{tx(LOADING[props.map ?? 'river'])}</span><i aria-hidden /></div>}
      <div ref={host} className="cnd-canvas" role="application" tabIndex={0} data-testid="scene"
        aria-label={`${props.map === 'lift' ? t('The lift', 'El ascensor') : t('The river', 'El río')}. ${t('Arrow keys move the view, + and - zoom, 0 goes back.', 'Las flechas mueven la vista, + y - acercan y alejan, 0 la devuelve.')}`}
        onKeyDown={(e) => { if (mapKey(e, scene.current?.hands)) e.preventDefault(); }} />
      {/* choosing who rides is about the people: the names of the pieces step back and the medallions hang on each head */}
      <div ref={tags} className={`cnd-tags${props.choosing || away !== null ? ' off' : ''}`} aria-hidden>
        {LABELS[props.map ?? 'river'].map(([n, word]) => <div key={n} className="cnd-tag" data-anchor={n}><span lang="en">{word}</span><i /></div>)}
      </div>
      <Who layer={who} />
      {kind === 'real' && ready && !celebrate && <MapButtons hands={() => scene.current?.hands} moved={moved} />}
      {canSkip && <button type="button" className="cnd-skip-trip" data-testid="skip-trip" onClick={() => scene.current?.finish?.()}>{t('Tap to skip', 'Toca para saltar')}<i aria-hidden>»</i></button>}
      {fps}
    </div>
  );
}

/** Hangs each label over its thing, inside the stage and without piling up. */
function place(c: SceneController, layer: HTMLDivElement) {
  const W = layer.clientWidth, H = layer.clientHeight;
  // the gauges and buttons of the HUD are taken too
  const origin = layer.getBoundingClientRect();
  const placed = [...document.querySelectorAll('.cnd-gauge, .cnd-tubes, .cnd-tool, .cnd-where span')].map((e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left - origin.left, t: r.top - origin.top, w: r.width, h: r.height + 4 };
  }).filter((r) => r.w);
  const fixed = placed.length;
  for (const el of layer.children as HTMLCollectionOf<HTMLElement>) {
    const at = c.project(el.dataset.anchor as Target);
    const off = at && !at.visible && POINTED.includes(el.dataset.anchor!) && at.y > 0 && at.y < H ? (at.x < 0 ? 'left' : at.x > W ? 'right' : '') : '';
    if (el.dataset.off !== off) el.dataset.off = off;
    if (!at || (!at.visible && !off)) { el.style.visibility = 'hidden'; continue; }
    const w = el.offsetWidth, h = el.offsetHeight;
    const l = Math.max(2, Math.min(W - w - 2, at.x - w / 2));
    let t = Math.max(2, Math.min(H - h - 2, at.y - h));
    const hits = (o: (typeof placed)[number]) => l < o.l + o.w && l + w > o.l && t < o.t + o.h && t + h - 12 > o.t;
    // under the HUD, then clear of the labels already hung
    for (let i = 0; i < placed.length; i++) if (hits(placed[i])) t = i >= fixed && t + h < placed[i].t + placed[i].h && placed[i].t - h + 12 > 2 ? placed[i].t - h + 12 : placed[i].t + placed[i].h;
    placed.push({ l, t, w, h });
    el.style.visibility = 'visible';
    el.style.transform = `translate(${Math.round(l)}px, ${Math.round(t)}px)`;
  }
}
