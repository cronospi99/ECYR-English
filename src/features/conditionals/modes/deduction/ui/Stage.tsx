/* The dock on screen: the 3D scene, or its pictures where there is no WebGL, and a marker on each place to touch. */
import { useEffect, useRef, useState } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Lock } from '../../../ui/Deco';
import MapButtons from '../../../ui/MapButtons';
import { attachMapView, mapKey } from '../../../ui/mapView';
import type { Level } from '../../../ui/settings';
import type { DeductionScene } from '../scene';
import { picture } from './picture';
import { SPOTS } from './stills';

export type Kind = '3d' | 'pictures';
export interface Spot { id: string; n: number; name: string; state: 'new' | 'seen' | 'locked'; hint: boolean }
interface Props {
  caseId: string;
  opened: readonly string[];
  ended: boolean;
  /** The clue looked at closely. */
  clue: string | null;
  /** Empty while there is nothing to touch. */
  spots: readonly Spot[];
  onPick: (clue: string) => void;
  quality: Level;
  paused: boolean;
  still: boolean;
  /** Part of the stage that stays in sight: a panel takes the rest. */
  room: 'all' | 'ending';
}
const PATIENCE = 60_000;

function first(): Kind {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return 'pictures';
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl ? '3d' : 'pictures';
  } catch { return 'pictures'; }
}
const withFps = new URLSearchParams(location.search).has('fps');

export default function Stage(props: Props) {
  const [kind, setKind] = useState(first);
  const [ready, setReady] = useState(false), [moved, setMoved] = useState(false);
  const host = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), lines = useRef<SVGSVGElement>(null), fps = useRef<HTMLPreElement>(null);
  const scene = useRef<DeductionScene | null>(null);
  const latest = useRef(props);

  const frameOf = (el: HTMLElement) => {
    const w = el.clientWidth, h = el.clientHeight, tall = h > w, low = h < 420;
    if (latest.current.room === 'ending') return { width: w, height: h, safe: tall ? { x: 0, y: 10, width: w, height: h * 0.32 } : { x: 0, y: h * 0.06, width: w * (low ? 0.43 : 0.56), height: h * 0.9 } };
    const top = low ? 50 : 62;
    return { width: w, height: h, safe: { x: 6, y: top, width: w - 12, height: Math.max(60, h - top - 12) } };
  };
  const apply = () => {
    const c = scene.current, p = latest.current;
    if (!c || !host.current) return;
    c.setReducedMotion(p.still);
    c.set(p.caseId, p.opened, p.ended);
    c.focus(p.clue);
    c.resize(frameOf(host.current));
  };
  useEffect(() => { latest.current = props; apply(); });
  useEffect(() => { scene.current?.setQuality(props.quality); }, [props.quality]);

  useEffect(() => {
    if (kind !== '3d') return;
    const el = host.current!, canvas = document.createElement('canvas');
    el.appendChild(canvas);
    let gone = false, raf = 0;
    setReady(false);
    const fail = (why?: unknown) => {
      if (gone) return;
      console.info('Deduction: the 3D scene is not available.', why ?? '');
      setKind('pictures');
    };
    const late = setTimeout(() => fail('it took too long'), PATIENCE);
    const observer = new ResizeObserver(() => scene.current?.resize(frameOf(el)));
    const stop = feedback.on((cue) => scene.current?.react(cue));
    // the thing itself can be touched too, not only its marker
    const nearest = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best: string | null = null, far = 64;
      for (const s of latest.current.spots) { const at = scene.current?.project(s.id), d = at?.visible ? Math.hypot(at.x - x, at.y - y) : Infinity; if (d < far) { far = d; best = s.id; } }
      return best;
    };
    // the whole stage holds the gestures: a drag can begin on a marker too
    const touch = attachMapView(el.parentElement!, () => scene.current?.hands, (x, y) => !!nearest({ clientX: x + canvas.getBoundingClientRect().left, clientY: y + canvas.getBoundingClientRect().top }));
    canvas.addEventListener('click', (e) => { const id = touch.dragged() ? null : nearest(e); if (id) { feedback.emit('select'); latest.current.onPick(id); } });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = nearest(e) ? 'pointer' : ''; });
    void import('../scene').then((m) => m.createDeductionScene(canvas, () => fail('the context was lost'))).then((c) => {
      if (gone) { c.dispose(); return; }
      clearTimeout(late);
      scene.current = c;
      if (import.meta.env.DEV) Object.assign(window, { __cndRoom: c }); // for the browser tests
      c.setQuality(latest.current.quality);
      apply();
      observer.observe(el);
      let last = performance.now(), frozen = false, frames = 0, since = last;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.1, (now - last) / 1000), p = latest.current.paused;
        last = now;
        if (p && frozen) return; // paused: one more still frame, then nothing
        frozen = p;
        c.frame(p ? 0 : dt);
        setMoved(c.hands.moved);
        if (layer.current && lines.current) hang(layer.current, lines.current, (id) => c.project(id));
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

  // pictures: the markers go over the part of the box that the picture fills
  useEffect(() => {
    if (kind !== 'pictures') return;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const box = layer.current, p = latest.current;
      if (!box || !lines.current) return;
      const W = box.clientWidth, H = box.clientHeight, w = Math.min(W, H * 1.5), h = w / 1.5;
      hang(box, lines.current, (id) => { const at = SPOTS[p.caseId]?.[id]; return at ? { x: (W - w) / 2 + (at[0] * w) / 100, y: (H - h) / 2 + (at[1] * h) / 100, visible: true } : null; });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind]);

  const shot = props.ended ? `${props.caseId}-end` : props.clue ? `${props.caseId}-${props.clue}` : props.caseId;
  return (
    <div className="cnd-stage ded-stage" data-kind={kind} data-ready={kind === 'pictures' || ready}>
      {kind === '3d' ? (
        <>
          <div ref={host} className="cnd-canvas" role="application" tabIndex={0} data-testid="scene" aria-label={`${t('The river dock at night', 'El muelle del río de noche')}. ${t('Arrow keys move the view, + and - zoom, 0 goes back.', 'Las flechas mueven la vista, + y - acercan y alejan, 0 la devuelve.')}`}
            onKeyDown={(e) => { if (mapKey(e, scene.current?.hands)) e.preventDefault(); }} />
          <div className={`ded-curtain${ready ? ' up' : ''}`} aria-hidden={ready}>
            {!ready && <div className="cnd-loading" role="status"><span>{t('Lighting the dock…', 'Encendiendo el muelle…')}</span><i aria-hidden /></div>}
          </div>
        </>
      ) : (
        <div className={`ded-picture ${props.room}`}>
          <img className="back" src={picture(shot)} alt="" aria-hidden />
          <img key={shot} src={picture(shot)} alt={t('The river dock at night', 'El muelle del río de noche')} />
        </div>
      )}
      <svg ref={lines} className="ded-lines" aria-hidden />
      {/* the same places are in the console, where the keyboard reaches them */}
      <div ref={layer} className="ded-spots" aria-hidden>
        {props.spots.map((s) => (
          <button key={s.id} type="button" tabIndex={-1} data-anchor={s.id} className={`ded-spot ${s.state}${s.hint ? ' hint' : ''}`} onClick={() => props.onPick(s.id)}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}>
            <b>{s.state === 'seen' ? '✓' : s.state === 'locked' ? <Lock /> : s.n}</b><span>{s.name}</span>
          </button>
        ))}
      </div>
      {kind === '3d' && ready && !props.ended && <MapButtons hands={() => scene.current?.hands} moved={moved} />}
      {withFps && <pre ref={fps} className="cnd-fps" aria-hidden>… fps</pre>}
      <p className="cnd-sr">{tx(['Touch a place on the dock, or choose it from the list.', 'Toca un lugar del muelle o elígelo en la lista.'])}</p>
    </div>
  );
}

interface Hung { dx: number; dy: number; /** Where it goes: above its thing, or the nearest free place. */ tx: number; ty: number }
let beat = 0;
const kept = new WeakMap<HTMLElement, Hung>();
/** Hangs each marker near its place, where it covers no other, and takes it there softly: all can be read and touched. */
function hang(layer: HTMLDivElement, lines: SVGSVGElement, project: (id: string) => { x: number; y: number; visible: boolean } | null) {
  const W = layer.clientWidth, H = layer.clientHeight, els = [...layer.children] as HTMLElement[];
  if (!els.length) { if (lines.childElementCount) lines.replaceChildren(); return; }
  const origin = layer.getBoundingClientRect();
  const taken = [...document.querySelectorAll('.ded-hud > *, .cnd-map-view')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height }; }).filter((r) => r.w > 0);
  const list = els.map((el) => {
    const at = project(el.dataset.anchor!), w = el.offsetWidth, h = el.offsetHeight;
    let k = kept.get(el);
    if (!k) kept.set(el, (k = { dx: 0, dy: -h / 2 - 20, tx: 0, ty: -h / 2 - 20 }));
    return { el, at, w, h, k, fresh: !el.style.transform };
  }).filter((m) => { if (!m.at?.visible) { m.el.style.visibility = 'hidden'; m.el.style.transform = ''; return false; } return true; });
  const fresh = list.some((m) => m.fresh);
  if (fresh || beat++ % 6 === 0) {
    // things one over another: their plates would rather go left and right in turns, so that none covers a thing
    const column = [...list].sort((a, b) => a.at!.y - b.at!.y), put: typeof taken = [];
    let side = 0;
    for (const m of column) {
      const { x, y } = m.at!, crowd = column.some((o) => o !== m && Math.abs(o.at!.x - x) < (o.w + m.w) / 2 + 20 && Math.abs(o.at!.y - y) < m.h + 46);
      const reach = m.w / 2 + 26, s = x - reach - m.w / 2 < 4 ? 1 : x + reach + m.w / 2 > W - 4 ? -1 : side % 2 ? 1 : -1;
      if (crowd) side++;
      const px = crowd ? s * reach : 0, py = crowd ? -8 : -m.h / 2 - 20;
      const clear = (cx: number, cy: number, air: number) => (r: (typeof taken)[number]) => cx + m.w / 2 + air <= r.x || cx - m.w / 2 - air >= r.x + r.w || cy + m.h / 2 + air <= r.y || cy - m.h / 2 - air >= r.y + r.h;
      // the free place nearest to that one; where it already is counts as a little nearer, so that it stays
      let least = Infinity, tx = px, ty = py;
      for (let i = -24; i <= 24; i++) for (let j = -18; j <= 18; j++) {
        const cx = Math.max(4 + m.w / 2, Math.min(W - 4 - m.w / 2, x + px + i * 12)), cy = Math.max(4 + m.h / 2, Math.min(H - 4 - m.h / 2, y + py + j * 10));
        const dx = cx - x, dy = cy - y;
        let cost = Math.hypot(dx - px, dy - py) + Math.hypot(dx, dy) * 0.3 - (Math.hypot(dx - m.k.tx, dy - m.k.ty) < 9 ? 14 : 0);
        if (cost >= least || ![...taken, ...put].every(clear(cx, cy, 5))) continue;
        for (const o of column) if (!clear(cx, cy, 8)({ x: o.at!.x, y: o.at!.y, w: 0, h: 0 })) cost += o === m ? 30 : 60;
        if (cost < least) { least = cost; tx = dx; ty = dy; }
      }
      m.k.tx = tx; m.k.ty = ty;
      put.push({ x: x + tx - m.w / 2, y: y + ty - m.h / 2, w: m.w, h: m.h });
    }
  }
  for (const m of list) { const go = m.fresh ? 1 : 0.16; m.k.dx += (m.k.tx - m.k.dx) * go; m.k.dy += (m.k.ty - m.k.dy) * go; }
  while (lines.childElementCount > list.length) lines.lastElementChild!.remove();
  list.forEach((m, i) => {
    const x = m.at!.x + m.k.dx, y = m.at!.y + m.k.dy;
    m.el.style.visibility = 'visible';
    m.el.style.transform = `translate(${(x - m.w / 2).toFixed(1)}px, ${(y - m.h / 2).toFixed(1)}px)`;
    let g = lines.children[i] as SVGGElement | undefined;
    if (!g) {
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = '<line/><circle class="o" r="9"/><circle class="i" r="3.5"/>';
      lines.appendChild(g);
    }
    g.setAttribute('class', m.el.className.replace('ded-spot', 'at'));
    const [line, out, dot] = g.children;
    line.setAttribute('x1', String(x)); line.setAttribute('y1', String(y)); line.setAttribute('x2', String(m.at!.x)); line.setAttribute('y2', String(m.at!.y));
    for (const c of [out, dot]) { c.setAttribute('cx', String(m.at!.x)); c.setAttribute('cy', String(m.at!.y)); }
  });
}
