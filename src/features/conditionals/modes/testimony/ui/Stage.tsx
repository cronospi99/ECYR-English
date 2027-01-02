/* The records room on screen: the 3D scene, or the room drawn flat where there is no WebGL. */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Level } from '../../../ui/settings';
import MapButtons from '../../../ui/MapButtons';
import { attachMapView, mapKey } from '../../../ui/mapView';
import { nameOf, type Who } from '../people';
import type { RecordsScene, Room } from '../scene';
import type { Focus } from '../scene/camera';
import Flat from './Flat';
import type { Beat } from './view';

interface Props {
  room: Room; focus: Focus;
  /** Which game this is: each one starts from the beginning, even with the same people. */
  game: string;
  /** Something that happens once; `n` tells one from the next. */
  beat: Beat | null; onBeat: (n: number) => void;
  onPick: (what: string) => void;
  quality: Level; paused: boolean; still: boolean; place: 'all' | 'ending';
}
const PATIENCE = 60_000, FLAT: Record<Beat['k'], number> = { file: 900, jam: 1500, drop: 1000, seal: 900, dud: 1000 };
function first(): '3d' | 'flat' {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return 'flat';
    const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return gl ? '3d' : 'flat';
  } catch { return 'flat'; }
}
const withFps = new URLSearchParams(location.search).has('fps');

export default function Stage(props: Props) {
  const [kind, setKind] = useState(first), [ready, setReady] = useState(false), [moved, setMoved] = useState(false);
  const host = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), fps = useRef<HTMLPreElement>(null), scene = useRef<RecordsScene | null>(null), latest = useRef(props), done = useRef(0);
  const frameOf = (el: HTMLElement) => {
    const w = el.clientWidth, h = el.clientHeight, tall = h > w, low = h < 420;
    if (latest.current.place === 'ending') return { width: w, height: h, safe: tall ? { x: 0, y: 10, width: w, height: h * 0.32 } : { x: 0, y: h * 0.06, width: w * (low ? 0.43 : 0.56), height: h * 0.9 } };
    const top = low ? 44 : 58; return { width: w, height: h, safe: { x: 4, y: top, width: w - 8, height: Math.max(60, h - top - 6) } };
  };
  const shown = useRef<{ game: string; quality?: Level }>({ game: '' });
  const apply = () => {
    const c = scene.current, p = latest.current; if (!c || !host.current) return;
    c.setReducedMotion(p.still); if (shown.current.quality !== p.quality) { c.setQuality(p.quality); shown.current.quality = p.quality; }
    const fresh = shown.current.game !== p.game; shown.current.game = p.game; if (fresh) c.finish(); c.set(p.room, fresh); c.resize(frameOf(host.current)); c.setFocus(p.focus, fresh);
    const b = p.beat; if (b && b.n !== done.current) { done.current = b.n; const end = () => latest.current.onBeat(b.n); if (b.k === 'file') c.file(b.entry, end); else if (b.k === 'jam') c.jam(b.entry, end); else if (b.k === 'drop') { c.drop(b.pair); setTimeout(end, 900); } else c.seal(b.k === 'seal', end); }
  };
  useEffect(() => { latest.current = props; apply(); });
  const beat = props.beat?.n ?? 0;
  // drawn flat, or taken away in the middle: it still ends
  useEffect(() => { if (!props.beat || (kind === '3d' && ready)) return; const n = props.beat.n, late = setTimeout(() => latest.current.onBeat(n), props.still ? 250 : FLAT[props.beat.k]); return () => clearTimeout(late); }, [kind, ready, beat]);

  useEffect(() => {
    if (kind !== '3d') return;
    const el = host.current!, canvas = document.createElement('canvas'); el.appendChild(canvas);
    let gone = false, raf = 0; setReady(false); shown.current = { game: '' };
    const fail = (why?: unknown) => { if (gone) return; console.info('Testimony: the 3D scene is not available.', why ?? ''); setKind('flat'); };
    const late = setTimeout(() => fail('it took too long'), PATIENCE), observer = new ResizeObserver(() => scene.current?.resize(frameOf(el))), lost = () => fail('the context was lost'); canvas.addEventListener('webglcontextlost', lost);
    const at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return scene.current?.pick(e.clientX - r.left, e.clientY - r.top) ?? null; };
    const touch = attachMapView(el.parentElement!, () => scene.current?.hands, (x, y) => !!scene.current?.pick(x, y));
    canvas.addEventListener('click', (e) => { const id = touch.dragged() ? null : at(e); if (id) latest.current.onPick(id); });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = at(e) ? 'pointer' : ''; });
    const stop = feedback.on(({ name }) => { const r = name === 'win' ? 'win' : name === 'jam' || name === 'predictFalse' ? 'error' : null; if (r) scene.current?.react(r); if (name === 'win') scene.current?.react('success'); });
    void import('../scene').then((m) => {
      if (gone) return; const c = m.createRecordsScene(canvas, { quality: latest.current.quality, reducedMotion: latest.current.still }); scene.current = c; if (import.meta.env.DEV) Object.assign(window, { __cndRoom: c }); /* for the browser tests */ shown.current.quality = latest.current.quality; apply();
      return c.loading.then(() => {
        if (gone) return; clearTimeout(late); observer.observe(el); let last = performance.now(), frozen = false, frames = 0, since = last;
        const loop = (now: number) => {
          raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000), p = latest.current; last = now; if (p.paused && frozen) return; if (p.paused !== frozen) c.setPaused(p.paused); frozen = p.paused;
          c.render(p.paused ? 0 : dt); setMoved(c.hands.moved);
          if (tags.current) for (const g of [...tags.current.children] as HTMLElement[]) { const q = c.project(`booth:${g.dataset.booth}`); g.style.visibility = q?.visible ? 'visible' : 'hidden'; if (q) g.style.transform = `translate(${Math.round(q.x - g.offsetWidth / 2)}px,${Math.round(q.y)}px)`; }
          if (!withFps) return; frames++; if (now - since > 1000) { const s = c.stats(); if (fps.current) fps.current.textContent = `${((frames * 1000) / (now - since)).toFixed(0)} fps · ${s.tier} · ${s.size.join('×')} · ${s.calls} calls · ${Math.round(s.triangles / 1000)}k tri`; frames = 0; since = now; }
        };
        raf = requestAnimationFrame(loop); setReady(true);
      });
    }).catch(fail);
    return () => { gone = true; clearTimeout(late); cancelAnimationFrame(raf); observer.disconnect(); stop(); touch.detach(); setMoved(false); canvas.removeEventListener('webglcontextlost', lost); scene.current?.dispose(); scene.current = null; canvas.remove(); };
    // the loop reads the latest props through a ref
  }, [kind]);

  return (
    <div className={`cnd-stage tes-stage ${props.place}`} data-kind={kind} data-ready={kind === 'flat' || ready}>
      {kind === '3d' ? (
        <>
          <div ref={host} className="cnd-canvas" role="application" tabIndex={0} data-testid="scene" aria-label={`${t('The records room: witnesses behind glass, speaking tubes and walls of drawers', 'La sala de archivos: testigos tras un vidrio, tubos para hablar y paredes de cajones')}. ${t('Arrow keys move the view, + and - zoom, 0 goes back.', 'Las flechas mueven la vista, + y - acercan y alejan, 0 la devuelve.')}`} onKeyDown={(e) => { if (mapKey(e, scene.current?.hands)) e.preventDefault(); }} />
          <div className={`tes-curtain${ready ? ' up' : ''}`} aria-hidden={ready}>{!ready && <div className="cnd-loading" role="status"><span>{t('Opening the records room…', 'Abriendo la sala de archivos…')}</span><i aria-hidden /></div>}</div>
          {ready && props.place === 'all' && <div ref={tags} className="tes-tags" aria-hidden>{props.room.who.map((w: Who, i) => <b key={w} data-booth={i} className={props.room.speaking === i ? 'on' : ''}>{nameOf(w)}</b>)}</div>}
        </>
      ) : <Flat room={props.room} beat={props.beat} />}
      {kind === '3d' && ready && props.place === 'all' && <MapButtons hands={() => scene.current?.hands} moved={moved} />}
      {withFps && <pre ref={fps} className="cnd-fps" aria-hidden>… fps</pre>}
    </div>
  );
}
