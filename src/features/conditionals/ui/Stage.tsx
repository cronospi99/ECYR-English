/* The river on screen. It owns the loop, the brass labels and the fallback; what
   is drawn comes from a SceneController (view.ts). To plug the final scene in,
   change `loadScene`. */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../feedback';
import View2D from '../View2D';
import { REAL_SCENE } from './flags';
import type { Impact } from '../audio';
import type { Quality, SceneController, SceneFactory, Target, ViewProps } from '../view';

const loadScene = (): Promise<SceneFactory> => (REAL_SCENE ? import('./sceneAdapter') : import('../view3d')).then((m) => m.createScene);

const LABELS: Target[] = ['gate', 'crank', 'planks', 'rope', 'raft', 'net'];

function hasWebGL() {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return false;
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export default function Stage(props: ViewProps & { quality: Quality; paused: boolean; focus: string; onImpact: (hit: Impact) => void }) {
  const [webgl, setWebgl] = useState(hasWebGL);
  const [loading, setLoading] = useState(REAL_SCENE);
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneController | null>(null);
  const latest = useRef(props);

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

  useEffect(() => {
    if (!webgl) return;
    const el = host.current!;
    // A canvas of our own per mount: a disposed WebGL context cannot be used again.
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
    let gone = false, raf = 0;
    const fail = () => setWebgl(false);
    const observer = new ResizeObserver(() => scene.current?.resize(el.clientWidth, el.clientHeight));
    const click = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      const hit = scene.current?.tap(e.clientX - r.left, e.clientY - r.top);
      if (hit) latest.current.onPick(hit);
    };
    const stop = feedback.on((cue) => scene.current?.react(cue));
    void loadScene().then((make) => make(canvas, fail, (hit) => latest.current.onImpact(hit))).then((c) => {
      if (gone) return c.dispose();
      scene.current = c;
      setLoading(false);
      c.setQuality(latest.current.quality);
      c.resize(el.clientWidth, el.clientHeight);
      apply();
      observer.observe(el);
      canvas.addEventListener('click', click);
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
        place(c, tags.current!);
      };
      raf = requestAnimationFrame(loop);
    }).catch(fail);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      stop();
      canvas.removeEventListener('click', click);
      scene.current?.dispose();
      scene.current = null;
      canvas.remove();
    };
    // the loop reads the latest props through a ref
  }, [webgl]);

  if (!webgl) return <div className="cnd-stage flat"><View2D {...props} /></div>;
  return (
    <div className="cnd-stage">
      {loading && <div className="cnd-loading" role="status"><span>{t('Opening the sluice…', 'Abriendo la esclusa…')}</span><i aria-hidden /></div>}
      <div ref={host} className="cnd-canvas" role="img" aria-label="River scene" />
      <div ref={tags} className="cnd-tags" aria-hidden>
        {LABELS.map((n) => <div key={n} className="cnd-tag" data-anchor={n}><span lang="en">{n}</span><i /></div>)}
      </div>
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
    return { l: r.left - origin.left, t: r.top - origin.top, w: r.width, h: r.height };
  }).filter((r) => r.w);
  const fixed = placed.length;
  for (const el of layer.children as HTMLCollectionOf<HTMLElement>) {
    const at = c.project(el.dataset.anchor as Target);
    if (!at?.visible) { el.style.visibility = 'hidden'; continue; }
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
