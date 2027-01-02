/* The ballast room on screen: the 3D scene, or the room drawn flat where there is no WebGL. The pieces can be touched here too. */
import { useEffect, useRef, useState } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Level } from '../../../ui/settings';
import MapButtons from '../../../ui/MapButtons';
import { attachMapView, mapKey } from '../../../ui/mapView';
import { LASTS } from '../physics/motion';
import type { PieceId, PlaceId } from '../room';
import type { BallastScene, Scene0 } from '../scene';
import type { Focus } from '../scene/camera';
import { LOAD_TITLE, plateOf } from '../story';
import Flat from './Flat';
import type { Dive } from './view';

interface Props {
  caseId: string; show: Scene0; focus: Focus;
  /** The sub goes down: the same object while it lasts. */
  dive: Dive | null;
  onDown: () => void;
  onPiece: (p: PieceId) => void;
  onPlace: (p: PlaceId) => void;
  /** Places that can be lit, while loading. */
  places: readonly PlaceId[];
  quality: Level; paused: boolean; still: boolean; room: 'all' | 'ending';
}
const PATIENCE = 60_000;
function first(): '3d' | 'flat' {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return 'flat';
    const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return gl ? '3d' : 'flat';
  } catch { return 'flat'; }
}
const withFps = new URLSearchParams(location.search).has('fps');

export default function Stage(props: Props) {
  const [kind, setKind] = useState(first), [ready, setReady] = useState(false), [landed, setLanded] = useState<Dive | null>(null), [moved, setMoved] = useState(false);
  const host = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), fps = useRef<HTMLPreElement>(null), scene = useRef<BallastScene | null>(null), latest = useRef(props), dived = useRef<string>('');
  const key = props.dive ? `${props.caseId}:${JSON.stringify(props.dive)}` : '';

  const frameOf = (el: HTMLElement) => {
    const w = el.clientWidth, h = el.clientHeight, tall = h > w, low = h < 420;
    if (latest.current.room === 'ending') return { width: w, height: h, safe: tall ? { x: 0, y: 10, width: w, height: h * 0.32 } : { x: 0, y: h * 0.06, width: w * (low ? 0.43 : 0.56), height: h * 0.9 } };
    const top = low ? 46 : 62; return { width: w, height: h, safe: { x: 4, y: top, width: w - 8, height: Math.max(60, h - top - 8) } };
  };
  const shown = useRef<{ caseId: string; quality?: Level }>({ caseId: '' });
  const apply = () => {
    const c = scene.current, p = latest.current; if (!c || !host.current) return;
    c.setReducedMotion(p.still); if (shown.current.quality !== p.quality) { c.setQuality(p.quality); shown.current.quality = p.quality; }
    const fresh = shown.current.caseId !== p.caseId; if (fresh) { c.setCase(p.caseId); shown.current.caseId = p.caseId; }
    const k = p.dive ? `${p.caseId}:${JSON.stringify(p.dive)}` : ''; if (!k && dived.current) { c.hoist(); dived.current = ''; }
    c.set(p.show, fresh); c.resize(frameOf(host.current)); c.setFocus(p.focus, fresh); c.highlight(p.show.lit ? `at-${p.show.lit}` : null);
    if (p.dive && dived.current !== k) { dived.current = k; c.dive(p.dive.fate, { side: p.dive.side, place: p.dive.place, onDone: () => latest.current.onDown() }); }
  };
  useEffect(() => { latest.current = props; apply(); });

  // drawn flat, the dive is a CSS animation that lasts the same
  useEffect(() => { if (kind !== 'flat' || !props.dive) { setLanded(null); return; } const d = props.dive, late = setTimeout(() => { setLanded(d); latest.current.onDown(); }, props.still ? 350 : LASTS[d.fate] * 600); return () => clearTimeout(late); }, [kind, key]);

  useEffect(() => {
    if (kind !== '3d') return;
    const el = host.current!, canvas = document.createElement('canvas'); el.appendChild(canvas);
    let gone = false, raf = 0; setReady(false); shown.current = { caseId: '' }; dived.current = '';
    const fail = (why?: unknown) => { if (gone) return; console.info('Balance: the 3D scene is not available.', why ?? ''); setKind('flat'); };
    const late = setTimeout(() => fail('it took too long'), PATIENCE), observer = new ResizeObserver(() => scene.current?.resize(frameOf(el))), lost = () => fail('the context was lost'); canvas.addEventListener('webglcontextlost', lost);
    const at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return scene.current?.pick(e.clientX - r.left, e.clientY - r.top, e instanceof PointerEvent && e.pointerType === 'mouse' ? 2 : 10) ?? null; };
    // the whole stage holds the gestures: a drag can begin on a plate too
    const touch = attachMapView(el.parentElement!, () => scene.current?.hands, (x, y) => !!scene.current?.pick(x, y));
    canvas.addEventListener('click', (e) => { const id = touch.dragged() ? null : at(e); if (id) latest.current.onPiece(id); });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = at(e) ? 'pointer' : ''; });
    const stop = feedback.on(({ name }) => { const r = name === 'win' ? 'win' : name === 'jam' || name === 'predictFalse' ? 'error' : null; if (r) scene.current?.react(r); if (name === 'win') scene.current?.react('success'); });
    void import('../scene').then((m) => {
      if (gone) return; const c = m.createBallastScene(canvas, { quality: latest.current.quality, reducedMotion: latest.current.still }); scene.current = c; if (import.meta.env.DEV) Object.assign(window, { __cndRoom: c }); /* for the browser tests */ shown.current.quality = latest.current.quality; apply();
      return c.loading.then(() => {
        if (gone) return; clearTimeout(late); observer.observe(el); let last = performance.now(), frozen = false, frames = 0, since = last;
        const loop = (now: number) => {
          raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000), p = latest.current; last = now; if (p.paused && frozen) return; if (p.paused !== frozen) c.setPaused(p.paused); frozen = p.paused;
          c.render(p.paused ? 0 : dt); setMoved(c.hands.moved);
          if (tags.current) { const column = !!tags.current.querySelector('[data-place="top"]'); /* shelves one over another: their plates go beside the hull, not on it */ for (const g of [...tags.current.children] as HTMLElement[]) { const q = c.project(`at-${g.dataset.place}`); g.style.visibility = q?.visible ? 'visible' : 'hidden'; if (q) { const w = g.offsetWidth / 2; if (column) { q.x += w + 84; q.y -= 52; } g.style.transform = `translate(${Math.max(w + 4, Math.min(el.clientWidth - w - 4, q.x)) - w}px, ${Math.min(el.clientHeight - g.offsetHeight - 4, q.y + 30)}px)`; } } }
          if (!withFps) return; frames++; if (now - since > 1000) { const s = c.stats(); if (fps.current) fps.current.textContent = `${((frames * 1000) / (now - since)).toFixed(0)} fps · ${s.tier} · ${s.size.join('×')} · ${s.calls} calls · ${Math.round(s.triangles / 1000)}k tri`; frames = 0; since = now; }
        };
        raf = requestAnimationFrame(loop); setReady(true);
      });
    }).catch(fail);
    return () => { gone = true; clearTimeout(late); cancelAnimationFrame(raf); observer.disconnect(); stop(); touch.detach(); setMoved(false); canvas.removeEventListener('webglcontextlost', lost); scene.current?.dispose(); scene.current = null; canvas.remove(); };
    // the loop reads the latest props through a ref
  }, [kind]);
  // taken away in the middle of a dive: the game goes on
  useEffect(() => { if (kind === '3d' && !ready && props.dive) { const late = setTimeout(() => latest.current.onDown(), 1500); return () => clearTimeout(late); } }, [kind, ready, key]);

  return (
    <div className={`cnd-stage bal-stage ${props.room}`} data-kind={kind} data-ready={kind === 'flat' || ready}>
      {kind === '3d' ? (
        <>
          <div ref={host} className="cnd-canvas" role="application" tabIndex={0} data-testid="scene" aria-label={`${t('The ballast room: a big scale, and a small submarine over a tank', 'La sala de lastre: una gran balanza y un submarino pequeño sobre un tanque')}. ${t('Arrow keys move the view, + and - zoom, 0 goes back.', 'Las flechas mueven la vista, + y - acercan y alejan, 0 la devuelve.')}`} onKeyDown={(e) => { if (mapKey(e, scene.current?.hands)) e.preventDefault(); }} />
          <div className={`bal-curtain${ready ? ' up' : ''}`} aria-hidden={ready}>{!ready && <div className="cnd-loading" role="status"><span>{t('Opening the ballast room…', 'Abriendo la sala de lastre…')}</span><i aria-hidden /></div>}</div>
        </>
      ) : <Flat caseId={props.caseId} show={props.show} dive={props.dive} moved={landed === props.dive} />}
      {/* the same places are in the machine, where the keyboard reaches them */}
      {kind === '3d' && ready && props.places.length > 0 && (
        <div ref={tags} className="bal-tags" aria-hidden>
          {props.places.map((id) => <button key={id} type="button" tabIndex={-1} data-place={id} className={`bal-tag${props.show.lit === id ? ' lit' : ''}`} onClick={() => { feedback.emit('select'); props.onPlace(id); }}><b>{tx([LOAD_TITLE[id].en, LOAD_TITLE[id].es])}</b><span>{tx([plateOf(props.caseId, id).en, plateOf(props.caseId, id).es])}</span></button>)}
        </div>
      )}
      {kind === '3d' && ready && props.room === 'all' && <MapButtons hands={() => scene.current?.hands} moved={moved} />}
      {withFps && <pre ref={fps} className="cnd-fps" aria-hidden>… fps</pre>}
    </div>
  );
}
