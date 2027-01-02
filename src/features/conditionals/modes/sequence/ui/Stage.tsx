/* The lock on screen: the 3D scene, or the drawing (Schematic.tsx) where there is no WebGL, with a marker on each job.
   The moment to show is read every frame from `moment`, so a reel never redraws React. */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Level } from '../../../ui/settings';
import MapButtons from '../../../ui/MapButtons';
import { attachMapView, mapKey } from '../../../ui/mapView';
import type { LockImpact, LockScene } from '../../../scene-lock';
import type { Plant, StepId } from '../machine';
import type { Moment } from '../reel';
import { callouts } from './callouts';
import Schematic, { type Drawing } from './Schematic';
import { PIECE } from './words';

export type Kind = '3d' | 'drawing';
export interface Spot { step: StepId; n: number; name: string; hint: boolean }
interface Props {
  plant: Plant;
  moment: () => Moment;
  /** Markers to touch; empty while the machine works. */
  spots: readonly Spot[];
  onPick: (step: StepId) => void;
  /** The job under the pointer, being talked about, or being done. */
  lit: StepId | null;
  /** A closer look at the lit piece. */
  close: boolean;
  quality: Level;
  paused: boolean;
  still: boolean;
  /** Part of the stage that stays in sight: a panel takes the rest. */
  room: 'all' | 'ending';
  onKind: (kind: Kind) => void;
  /** Blows and splashes of the scene, for the ear. */
  onImpact: (hit: LockImpact) => void;
}
const PATIENCE = 60_000;

function first(): Kind {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return 'drawing';
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl ? '3d' : 'drawing';
  } catch { return 'drawing'; }
}
const withFps = new URLSearchParams(location.search).has('fps');

export default function Stage(props: Props) {
  const [kind, setKind] = useState(first);
  const [ready, setReady] = useState(false), [moved, setMoved] = useState(false);
  const host = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), lines = useRef<SVGSVGElement>(null), fps = useRef<HTMLPreElement>(null);
  const scene = useRef<LockScene | null>(null), drawing = useRef<Drawing>(null);
  const latest = useRef(props), shown = useRef<{ plant: Plant | null; lit: StepId | null; still: boolean | null; works: boolean }>({ plant: null, lit: null, still: null, works: true });

  const frameOf = (el: HTMLElement) => {
    const w = el.clientWidth, h = el.clientHeight, tall = h > w, low = h < 420;
    if (latest.current.room === 'ending') return { width: w, height: h, safe: tall ? { x: 0, y: 10, width: w, height: h * 0.32 } : { x: 0, y: h * 0.06, width: w * (low ? 0.43 : 0.56), height: h * 0.9 } };
    return { width: w, height: h, safe: { x: 0, y: low ? 4 : 10, width: w, height: h - (low ? 6 : 14) } };
  };
  const apply = () => {
    const c = scene.current, p = latest.current, was = shown.current;
    if (!c || !host.current) return;
    if (was.still !== p.still) { c.setReducedMotion(p.still); was.still = p.still; }
    if (was.plant !== p.plant) { c.setPlant(p.plant); c.setMoment(p.moment()); was.plant = p.plant; }
    if (was.lit !== p.lit) { c.highlight(p.lit ? PIECE[p.lit] : null); was.lit = p.lit; }
    // the plan is over: a job is talked about, or the machine starts, and it has to be seen
    const works = !p.spots.length;
    if (works && !was.works) c.hands.release();
    was.works = works;
    c.setPaused(p.paused);
    c.setFocus(p.close && p.lit ? PIECE[p.lit] : 'all');
  };
  useEffect(() => { latest.current = props; apply(); });
  const { onKind } = props;
  useEffect(() => { onKind(kind); }, [kind, onKind]);
  useEffect(() => { scene.current?.setQuality(props.quality); }, [props.quality]);
  useEffect(() => { if (scene.current && host.current) scene.current.resize(frameOf(host.current)); }, [props.room]);

  useEffect(() => {
    if (kind !== '3d') return;
    const el = host.current!, canvas = document.createElement('canvas');
    el.appendChild(canvas);
    let gone = false, raf = 0;
    setReady(false);
    shown.current = { plant: null, lit: null, still: null, works: true };
    const fail = (why?: unknown) => {
      if (gone) return;
      console.info('Sequence: the 3D scene is not available.', why ?? '');
      setKind('drawing');
    };
    const late = setTimeout(() => fail('it took too long'), PATIENCE);
    const observer = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) scene.current?.resize(frameOf(el)); });
    const stop = feedback.on(({ name }) => {
      const c = scene.current;
      if (name === 'actionOk') c?.react('success'); else if (name === 'jam' || name === 'conflict') c?.react('error');
    });
    canvas.addEventListener('webglcontextlost', () => fail('the context was lost'));
    // the piece itself can be touched too, not only its marker
    const nearest = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const spots = latest.current.spots, hit = scene.current?.pick(x, y).map((name) => spots.find((s) => PIECE[s.step] === name)).find(Boolean);
      if (hit) return hit.step;
      let best: StepId | null = null, far = 60;
      for (const s of spots) { const at = scene.current?.project(PIECE[s.step]), d = at?.visible ? Math.hypot(at.x - x, at.y - y) : Infinity; if (d < far) { far = d; best = s.step; } }
      return best;
    };
    // the whole stage holds the gestures: a drag can begin on a marker too
    const touch = attachMapView(el.parentElement!, () => scene.current?.hands, (x, y) => !!nearest({ clientX: x + canvas.getBoundingClientRect().left, clientY: y + canvas.getBoundingClientRect().top }));
    canvas.addEventListener('click', (e) => { const step = touch.dragged() ? null : nearest(e); if (step) { feedback.emit('select'); latest.current.onPick(step); } });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = nearest(e) ? 'pointer' : ''; });
    void import('../../../scene-lock').then(async (m) => {
      const c = m.createLockScene(canvas, { quality: latest.current.quality, reducedMotion: latest.current.still, onImpact: (hit) => latest.current.onImpact(hit) });
      if (!gone) { scene.current = c; c.resize(frameOf(el)); apply(); }
      await c.loading;
      if (gone) { c.dispose(); return; }
      if (import.meta.env.DEV) Object.assign(window, { __cndRoom: c }); // for the browser tests
      clearTimeout(late);
      observer.observe(el);
      let last = performance.now(), frames = 0, since = last;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.1, (now - last) / 1000), p = latest.current;
        last = now;
        if (!p.paused) c.setMoment(p.moment());
        c.render(dt);
        setMoved(c.hands.moved);
        if (layer.current && lines.current) callouts(layer.current, lines.current, (id) => c.project(PIECE[id as StepId]));
        if (!withFps) return;
        frames++;
        if (now - since > 1000) {
          const s = c.stats();
          if (fps.current) fps.current.textContent = `${((frames * 1000) / (now - since)).toFixed(0)} fps · ${s.tier} · ${s.size.join('×')} · ${s.calls} calls · ${Math.round(s.triangles / 1000)}k tri`;
          frames = 0; since = now;
        }
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
    }).catch(fail);
    return () => {
      gone = true;
      clearTimeout(late);
      cancelAnimationFrame(raf);
      observer.disconnect();
      stop();
      touch.detach();
      setMoved(false);
      scene.current?.dispose();
      scene.current = null;
      canvas.remove();
    };
    // the loop reads the latest props through a ref
  }, [kind]);

  useEffect(() => {
    if (kind !== 'drawing') return;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const d = drawing.current;
      if (!d || !layer.current || !lines.current) return;
      if (!latest.current.paused) d.draw(latest.current.moment());
      callouts(layer.current, lines.current, (id) => d.project(PIECE[id as StepId], layer.current!));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind]);

  return (
    <div className={`cnd-stage ded-stage seq-stage ${props.room}`} data-kind={kind} data-ready={kind === 'drawing' || ready}>
      {kind === '3d' ? (
        <>
          <div ref={host} className="cnd-canvas" role="application" tabIndex={0} data-testid="scene" aria-label={`${t('The lock between the city and the sea', 'La esclusa entre la ciudad y el mar')}. ${t('Arrow keys move the view, + and - zoom, 0 goes back.', 'Las flechas mueven la vista, + y - acercan y alejan, 0 la devuelve.')}`}
            onKeyDown={(e) => { if (mapKey(e, scene.current?.hands)) e.preventDefault(); }} />
          <div className={`ded-curtain${ready ? ' up' : ''}`} aria-hidden={ready}>
            {!ready && <div className="cnd-loading" role="status"><span>{t('Opening the lock…', 'Abriendo la esclusa…')}</span><i aria-hidden /></div>}
          </div>
        </>
      ) : <Schematic ref={drawing} plant={props.plant} lit={props.lit ? PIECE[props.lit] : null} />}
      <svg ref={lines} className="ded-lines" aria-hidden />
      {/* the same jobs are in the console, where the keyboard reaches them */}
      <div ref={layer} className="ded-spots" aria-hidden>
        {props.spots.map((s) => (
          <button key={s.step} type="button" tabIndex={-1} data-anchor={s.step} className={`ded-spot${s.hint ? ' hint' : ''}`} onClick={() => { feedback.emit('select'); props.onPick(s.step); }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}>
            <b>{s.n}</b><span lang="en">{s.name}</span>
          </button>
        ))}
      </div>
      {kind === '3d' && ready && props.room === 'all' && <MapButtons hands={() => scene.current?.hands} moved={moved} />}
      {withFps && <pre ref={fps} className="cnd-fps" aria-hidden>… fps</pre>}
    </div>
  );
}
