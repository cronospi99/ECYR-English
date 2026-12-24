import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPE, type PointerEventHandler, type RefObject } from 'react';
import { Move3d, LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import { t, useGameLang } from '@/lib/gameLang';
import { vocabArt } from '@/content/vocabArt';
import type { AnchorDef, ObjectDef, SceneDef } from './engine';
import { coverage } from './relations';
import { can3D, disable3D, getThumb, is3DWarm, isMobile, onThumbs, reducedMotion, set3DWarm } from './gfx/support';
import type { PeopleSpec, ViewHandle, ViewObj, HeldObj } from './gfx/view';

export const ASPECT = 16 / 10;
const zi = (z: number) => Math.round(z * 10) + 100;
type Kind = 'room' | 'street' | 'garden';
const kindOf = (s: SceneDef): Kind => {
  const t = `${s.id} ${s.title}`.toLowerCase();
  if (/street|road|city|town|shop|crossing/.test(t)) return 'street';
  if (/park|garden|yard|playground|beach|farm|zoo|camp|outside|forest/.test(t)) return 'garden';
  return 'room';
};

/** 2D fallback colours per room: wall, wall stripe, skirting, floor, floor line. */
const ROOM2D: [RegExp, [string, string, string, string, string]][] = [
  [/kitchen/, ['#f5f0e3', '#e8f1f4', '#fff', '#efe7d6', '#d8cdb6']],
  [/class|school/, ['#e8f0e2', '#dce8d5', '#fff', '#c7d2c8', '#aebaaf']],
  [/bath/, ['#eaf6f7', '#bfe3e5', '#fff', '#e3eaec', '#c4cfd2']],
  [/bed/, ['#dfe6f6', '#cfd9f0', '#fff', '#c39469', '#a5784f']],
  [/office/, ['#eeeae2', '#e2ddd2', '#fff', '#9aa6b2', '#86929e']],
];
function Backdrop({ kind, scene }: { kind: Kind; scene: string }) {
  const [wall, stripe, skirt, floor, line] = ROOM2D.find(([re]) => re.test(scene))?.[1] ?? ['#ffe7b8', '#ffdca0', '#fff6e2', '#d9a066', '#b9814a'];
  const yard = /yard/.test(scene);
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden>
      {kind === 'room' && (<>
        <rect width="160" height="55" fill={wall} />
        {Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 10} width="5" height="55" fill={stripe} opacity=".5" />)}
        <rect y="52" width="160" height="4" fill={skirt} />
        <rect y="55" width="160" height="45" fill={floor} />
        {Array.from({ length: 6 }, (_, i) => <rect key={i} y={55 + i * 8 + 4} width="160" height=".7" fill={line} />)}
      </>)}
      {kind === 'street' && (<>
        <rect width="160" height="32" fill="#9fdcff" />
        <circle cx="146" cy="10" r="6" fill="#fff3a6" />
        <rect y="32" width="160" height="20" fill="#cfd4d8" />
        <rect y="52" width="160" height="22" fill="#5b6470" />
        <rect y="53.5" width="160" height="1" fill="#fff" opacity=".7" /><rect y="71.5" width="160" height="1" fill="#fff" opacity=".7" />
        <rect y="74" width="160" height="26" fill="#cfd4d8" />
      </>)}
      {kind === 'garden' && !yard && (<>
        <rect width="160" height="62" fill="#a8e1ff" />
        <circle cx="20" cy="14" r="8" fill="#fff3a6" />
        <ellipse cx="110" cy="14" rx="16" ry="5" fill="#fff" opacity=".9" /><ellipse cx="124" cy="11" rx="10" ry="4" fill="#fff" opacity=".9" />
        <path d="M0 48q40-14 80 0t80 0V100H0z" fill="#7ed06a" />
        <rect y="60" width="160" height="40" fill="#6fc35c" />
        <path d="M30 100Q70 70 130 60" stroke="#e6cf98" strokeWidth="9" fill="none" opacity=".8" />
      </>)}
      {kind === 'garden' && yard && (<>
        <rect width="160" height="44" fill="#a8e1ff" />
        <circle cx="140" cy="12" r="7" fill="#fff3a6" />
        {[0, 34, 70, 108, 140].map((x, i) => <g key={x}><rect x={x} y={24} width="26" height="20" fill={['#f4e1c1', '#e8c3a0', '#dfe7ef', '#f6d6d6', '#f4e1c1'][i]} /><path d={`M${x - 2} 24L${x + 13} 14L${x + 28} 24z`} fill={['#a5442f', '#6f4e37', '#4f5d75', '#a5442f', '#6f4e37'][i]} /></g>)}
        <rect y="38" width="160" height="8" fill="#4fa64a" />
        <rect y="44" width="160" height="56" fill="#74bd55" />
        {[78, 70, 63, 57, 52].map((y, i) => <ellipse key={y} cx={78 - i * 6} cy={y + 14} rx={5 - i * 0.6} ry={2.2 - i * 0.25} fill="#c9c3b6" />)}
      </>)}
    </svg>
  );
}

const W = (c: string) => ({ fill: c });
const NS = { vectorEffect: 'non-scaling-stroke' as const };
function Prop({ name }: { name: string }) {
  const g = (children: React.ReactNode) => <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none h-full w-full" aria-hidden>{children}</svg>;
  switch (name) {
    case 'tree': return g(<><rect x="42" y="50" width="16" height="50" rx="3" {...W('#8a5a2b')} /><ellipse cx="50" cy="34" rx="34" ry="32" {...W('#3f9d4a')} /><ellipse cx="26" cy="46" rx="22" ry="20" {...W('#4cb056')} /><ellipse cx="74" cy="46" rx="22" ry="20" {...W('#4cb056')} /><ellipse cx="42" cy="24" rx="14" ry="10" {...W('#63c46a')} /></>);
    case 'bench': return g(<><rect x="4" y="8" width="92" height="30" rx="5" {...W('#b9773a')} /><rect x="4" y="44" width="92" height="22" rx="5" {...W('#d28b47')} /><rect x="10" y="66" width="9" height="34" {...W('#5b4a3a')} /><rect x="81" y="66" width="9" height="34" {...W('#5b4a3a')} /></>);
    case 'bin': return g(<><rect x="6" y="2" width="88" height="14" rx="6" {...W('#6b7a86')} /><path d="M12 16h76l-8 82H20z" {...W('#8fa3b1')} /><path d="M32 24v66M50 24v66M68 24v66" stroke="#6b7a86" strokeWidth="4" {...NS} /></>);
    case 'flower-bed': return g(<><rect x="0" y="45" width="100" height="55" rx="10" {...W('#8a5a2b')} /><rect x="3" y="48" width="94" height="14" rx="6" {...W('#6b4220')} />{[10, 26, 42, 58, 74, 90].map((x, i) => <g key={x}><rect x={x - 1} y="22" width="3" height="30" {...W('#3f9d4a')} /><circle cx={x} cy="18" r="11" {...W(['#ff6b9d', '#ffd23f', '#ff8a3d', '#c77dff', '#ff6b6b', '#ffd23f'][i])} /><circle cx={x} cy="18" r="4" {...W('#fff3a6')} /></g>)}</>);
    case 'swings': return g(<><path d="M6 8L0 100M6 8l10 92M94 8l-10 92M94 8l6 92" stroke="#c0392b" strokeWidth="6" fill="none" strokeLinecap="round" {...NS} /><rect x="2" y="4" width="96" height="8" rx="3" {...W('#e74c3c')} /><path d="M32 12v58M42 12v58M58 12v58M68 12v58" stroke="#555" strokeWidth="1.6" {...NS} /><rect x="28" y="68" width="18" height="7" rx="3" {...W('#ffd23f')} /><rect x="54" y="68" width="18" height="7" rx="3" {...W('#ffd23f')} /></>);
    case 'pond': return g(<><ellipse cx="50" cy="52" rx="49" ry="46" {...W('#c9b38b')} /><ellipse cx="50" cy="52" rx="43" ry="39" {...W('#4aa8e8')} /><ellipse cx="38" cy="40" rx="16" ry="6" fill="#8fd0ff" opacity=".7" /><path d="M58 62q8-4 16 0M30 66q6-3 12 0" stroke="#fff" strokeWidth="2" fill="none" {...NS} /><ellipse cx="78" cy="48" rx="7" ry="4" {...W('#4cb056')} /></>);
    case 'slide': return g(<><path d="M6 100V10h10v90zM22 100V16h6v84z" {...W('#8a8f98')} /><rect x="2" y="6" width="26" height="6" rx="2" {...W('#e74c3c')} /><path d="M28 12L98 82v12H88L24 34z" {...W('#2f7df0')} /><path d="M28 12L98 82" stroke="#fff" strokeWidth="2" opacity=".6" {...NS} /><rect x="84" y="90" width="14" height="6" {...W('#1d4fa0')} /></>);
    case 'kiosk': return g(<><rect x="8" y="34" width="84" height="66" {...W('#f2c14e')} /><rect x="16" y="52" width="68" height="26" rx="2" {...W('#7ad0f5')} /><rect x="12" y="78" width="76" height="8" {...W('#8a5a2b')} />{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${i * 12.5} 12h12.5l-3 24h-12.5z`} {...W(i % 2 ? '#fff' : '#e74c3c')} />)}<rect x="0" y="6" width="100" height="8" rx="3" {...W('#c0392b')} /></>);
    case 'cupboard': return g(<><rect x="1" y="1" width="98" height="98" rx="4" {...W('#c88a4a')} /><rect x="5" y="6" width="42" height="88" rx="3" {...W('#dba062')} /><rect x="53" y="6" width="42" height="88" rx="3" {...W('#dba062')} /><circle cx="42" cy="50" r="3" {...W('#6b4220')} /><circle cx="58" cy="50" r="3" {...W('#6b4220')} /></>);
    case 'counter': return g(<><rect x="0" y="0" width="100" height="18" rx="3" {...W('#e8e4dc')} /><rect x="2" y="18" width="96" height="82" {...W('#c88a4a')} /><rect x="6" y="24" width="28" height="70" rx="3" {...W('#dba062')} /><rect x="36" y="24" width="28" height="70" rx="3" {...W('#dba062')} /><rect x="66" y="24" width="28" height="70" rx="3" {...W('#dba062')} /><circle cx="30" cy="40" r="2.5" {...W('#6b4220')} /><circle cx="60" cy="40" r="2.5" {...W('#6b4220')} /><circle cx="70" cy="40" r="2.5" {...W('#6b4220')} /></>);
    case 'sink': return g(<><rect x="0" y="22" width="100" height="14" rx="3" {...W('#e8e4dc')} /><ellipse cx="50" cy="26" rx="34" ry="8" {...W('#9fb4c4')} /><ellipse cx="50" cy="27" rx="28" ry="5" {...W('#6f8ea6')} /><path d="M50 22V6q0-4 6-4h10v6" stroke="#8a97a3" strokeWidth="6" fill="none" strokeLinecap="round" {...NS} /><rect x="2" y="36" width="96" height="64" {...W('#c88a4a')} /><rect x="6" y="42" width="42" height="52" rx="3" {...W('#dba062')} /><rect x="52" y="42" width="42" height="52" rx="3" {...W('#dba062')} /></>);
    case 'whiteboard': return g(<><rect x="1" y="1" width="98" height="88" rx="3" {...W('#8a97a3')} /><rect x="4" y="4" width="92" height="82" rx="2" {...W('#fff')} /><path d="M14 24h46M14 40h60M14 56h38" stroke="#2f7df0" strokeWidth="3" strokeLinecap="round" {...NS} /><rect x="30" y="92" width="40" height="8" rx="2" {...W('#6b7a86')} /></>);
    case 'streetlight': return g(<><rect x="44" y="20" width="12" height="80" rx="3" {...W('#3d4852')} /><path d="M50 22C50 6 74 4 84 14" stroke="#3d4852" strokeWidth="9" fill="none" strokeLinecap="round" {...NS} /><path d="M70 12h28l-4 18H74z" {...W('#ffd23f')} /><rect x="30" y="92" width="40" height="8" rx="3" {...W('#3d4852')} /></>);
    case 'lamp': return g(<><path d="M22 2h56l14 34H8z" {...W('#ffd23f')} /><rect x="47" y="36" width="6" height="56" {...W('#6b7a86')} /><ellipse cx="50" cy="94" rx="24" ry="6" {...W('#6b7a86')} /></>);
    case 'plant': return g(<><path d="M50 62C20 56 8 34 14 6c26 4 38 24 36 56z" {...W('#3f9d4a')} /><path d="M50 62C80 52 92 30 86 4c-26 6-38 24-36 58z" {...W('#4cb056')} /><path d="M50 62C46 40 50 24 50 12" stroke="#2c7d36" strokeWidth="3" fill="none" {...NS} /><path d="M20 62h60l-8 38H28z" {...W('#c0623a')} /></>);
    case 'fence': return g(<>{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 8.4 + 1} 100V14l3.2-10 3.2 10v86z`} {...W('#f8f4ea')} />)}<rect y="30" width="100" height="9" {...W('#e3dccb')} /><rect y="70" width="100" height="9" {...W('#e3dccb')} /></>);
    case 'shed': return g(<><path d="M0 38L50 2l50 36z" {...W('#8b3a2b')} /><rect x="6" y="36" width="88" height="64" {...W('#7a9a5b')} />{[18, 30, 70, 82].map((x) => <rect key={x} x={x} y="36" width="1.2" height="64" {...W('#5f7d45')} />)}<rect x="30" y="50" width="40" height="50" {...W('#6f8f50')} /><path d="M32 52l17 46M51 52l17 46" stroke="#f3efe4" strokeWidth="3" {...NS} /><rect x="49.4" y="50" width="1.2" height="50" {...W('#3d4a2e')} /><circle cx="50" cy="20" r="6" {...W('#cfe8ff')} /></>);
    case 'kennel': return g(<><path d="M0 46L50 4l50 42z" {...W('#5a3a22')} /><rect x="8" y="42" width="84" height="58" {...W('#c0392b')} /><path d="M32 100V68a18 18 0 0136 0v32z" {...W('#3a1d12')} /><rect x="36" y="48" width="28" height="8" rx="2" {...W('#f3efe4')} /></>);
    case 'pool': return g(<><ellipse cx="50" cy="50" rx="49" ry="46" {...W('#2e86de')} /><ellipse cx="50" cy="50" rx="42" ry="38" {...W('#ffffff')} /><ellipse cx="50" cy="52" rx="38" ry="33" {...W('#45b3e7')} /><path d="M28 50q8-5 16 0t16 0" stroke="#e8f8ff" strokeWidth="2.5" fill="none" {...NS} /></>);
    case 'filing': return g(<><rect x="4" y="1" width="92" height="99" rx="3" {...W('#8d99a6')} />{[4, 36, 68].map((y) => <g key={y}><rect x="9" y={y + 2} width="82" height="28" rx="2" {...W('#9eabb8')} /><rect x="38" y={y + 9} width="24" height="5" rx="2" {...W('#6b7580')} /><rect x="40" y={y + 18} width="20" height="7" {...W('#fdfcf5')} /></g>)}</>);
    case 'printer': return g(<><rect x="4" y="2" width="92" height="44" rx="6" {...W('#e9ecef')} /><rect x="16" y="0" width="68" height="8" rx="2" {...W('#fff')} /><rect x="20" y="30" width="60" height="6" rx="1" {...W('#5b6470')} /><rect x="64" y="10" width="20" height="8" rx="2" {...W('#5dade2')} /><rect x="2" y="48" width="96" height="52" {...W('#7f8c8d')} /><rect x="8" y="54" width="40" height="40" rx="2" {...W('#95a5a6')} /><rect x="52" y="54" width="40" height="40" rx="2" {...W('#95a5a6')} /></>);
    case 'crosswalk': return g(<>{Array.from({ length: 9 }, (_, i) => <rect key={i} x={i * 11.5 + 2} y="4" width="7" height="92" rx="1" {...W('#fff')} />)}</>);
    default: return g(<rect x="2" y="2" width="96" height="96" rx="10" {...W('#8b7cf6')} />);
  }
}

function Pic({ word, art, emoji, prop, crop, pw, ph }: { word: string; art: string | null; emoji?: string; prop?: string; crop?: number[]; pw: number; ph: number }) {
  const src = art && /[/.]/.test(art) ? art : vocabArt(art ?? word) ?? undefined;
  const [bad, setBad] = useState(false);
  if (prop) return <Prop name={prop} />;
  if (src && !bad) {
    if (crop) {
      // the drawing's opaque area fills the box exactly (the source is a padded square)
      const bw = crop[2] - crop[0], bh = crop[3] - crop[1];
      return (
        <span className="pointer-events-none relative block h-full w-full overflow-hidden">
          <img src={src} alt="" draggable={false} onError={() => setBad(true)} className="absolute max-w-none select-none" style={{ width: `${100 / bw}%`, height: `${100 / bh}%`, left: `${(-crop[0] / bw) * 100}%`, top: `${(-crop[1] / bh) * 100}%` }} />
        </span>
      );
    }
    return <img src={src} alt="" draggable={false} onError={() => setBad(true)} className="pointer-events-none h-full w-full object-contain select-none" />;
  }
  if (emoji) return <span aria-hidden className="pointer-events-none block text-center leading-none select-none" style={{ fontSize: Math.max(10, Math.min(pw, ph) * 0.85) }}>{emoji}</span>;
  return <span className="pointer-events-none grid h-full w-full place-items-center rounded-xl border-2 border-white/60 bg-[#8b7cf6] text-[11px] font-black text-white/90 select-none">{word}</span>;
}

export interface DrawObject {
  def: ObjectDef; x: number; y: number; z: number; hidden?: boolean; pulse?: boolean; glide?: boolean;
  onPointerDown?: PointerEventHandler; onPointerMove?: PointerEventHandler; onPointerUp?: PointerEventHandler; selected?: boolean;
  /** mirror the sprite (sprites face left; used for "facing") */ flip?: boolean;
  /** the relation this position shows (Describe, team rounds, the correction): the 3D view draws it unambiguously */
  hint?: { rel: string; anchors: string[] };
  /** placed in an earlier item of the round: stays put and can't be picked up */
  settled?: boolean;
}
/** The object being dragged: its (snapped) drop box and whether the pointer is over the scene. */
export type HeldDraw = HeldObj;

export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 800));
    ro.observe(el); setW(el.clientWidth || 800);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** A loose object that sits inside a container (fridge, box, bin...) is drawn small, in a see-through bubble, so it reads as "inside". */
const insideContainer = (scene: SceneDef, o: DrawObject) =>
  scene.anchors.some((a) => a.container && coverage({ x: o.x, y: o.y, w: o.def.w, h: o.def.h, z: 0 }, { x: a.x, y: a.y, w: a.w, h: a.h, z: 0 }) >= 0.85);

/** Mounts the shared 3D renderer (lazy chunk) behind the DOM layers; `on` turns true once a 3D frame is on screen.
 *  `turned` is true while the pupil has rotated the view away from its resting pose. */
function use3D(host: RefObject<HTMLDivElement | null>, scene: SceneDef, objects: DrawObject[], held: HeldDraw | null | undefined, people?: PeopleSpec | null, onView?: (v: ViewHandle | null) => void) {
  const [on, setOn] = useState(() => can3D() && is3DWarm());
  const [turned, setTurned] = useState(false);
  const handle = useRef<ViewHandle | null>(null);
  const latest = useRef({ scene, objects, held });
  latest.current = { scene, objects, held };
  const toView = (os: DrawObject[]): ViewObj[] => os.map((o) => ({ def: o.def, x: o.x, y: o.y, z: o.z, hidden: o.hidden, pulse: o.pulse, selected: o.selected, glide: o.glide, flip: o.flip, hint: o.hint }));
  useEffect(() => {
    if (!can3D() || !host.current) return;
    let dead = false;
    const el = host.current;
    import('./gfx/view')
      .then((m) => m.mountView(el, () => { set3DWarm(true); if (!dead) setOn(true); }, () => { set3DWarm(false); setOn(false); setTurned(false); handle.current?.release(); handle.current = null; }))
      .then((h) => {
        if (dead) { h.release(); return; }
        handle.current = h;
        h.onOrbit((v) => { if (!dead) setTurned(v); });
        const l = latest.current;
        h.update(l.scene, toView(l.objects), l.held ?? null);
        onView?.(h);
      })
      .catch((e) => { console.warn('[wii3d] 3D no disponible, se usa la escena 2D', e); disable3D(); if (!dead) setOn(false); });
    return () => { dead = true; handle.current?.release(); handle.current = null; onView?.(null); };
  }, [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { handle.current?.update(scene, toView(objects), held ?? null); if (people) handle.current?.people(people); });
  return { on, turned, view: handle };
}

/** Zoom window: z (1 = whole scene, up to ZMAX) and the top-left corner (x, y) of what is visible, as shares of the frame. */
export interface Zoom { z: number; x: number; y: number }
const ZMAX = 3;
const clampZoom = ({ z, x, y }: Zoom): Zoom => {
  const zz = Math.max(1, Math.min(ZMAX, z)), m = 1 - 1 / zz;
  return zz <= 1.001 ? { z: 1, x: 0, y: 0 } : { z: zz, x: Math.max(0, Math.min(m, x)), y: Math.max(0, Math.min(m, y)) };
};
/** Zoom about a point (fx, fy) of the visible frame (0…1): the spot under it stays put. */
const zoomAbout = (q: Zoom, z: number, fx: number, fy: number): Zoom => {
  const px = q.x + fx / q.z, py = q.y + fy / q.z, zz = Math.max(1, Math.min(ZMAX, z));
  return clampZoom({ z: zz, x: px - fx / zz, y: py - fy / zz });
};

/**
 * Where a pointer falls on the scene: `r` is the box of the whole (maybe zoomed) scene, for the 0…1 maths of a drop;
 * `inside` says whether the point is in the visible frame (dropping on the tray under a zoomed scene puts it back).
 */
export function sceneRect(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const f = (el.closest('[data-testid="wii-scene"]') as HTMLElement | null ?? el).getBoundingClientRect();
  return { r, inside: (x: number, y: number) => x >= f.left && x <= f.right && y >= f.top && y <= f.bottom && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom };
}

/**
 * Zoom on the scene: wheel (about the cursor), two-finger pinch (about the fingers, and they pan too) and + / −
 * buttons. It never zooms out past the whole scene nor in past ZMAX, and the window never leaves the picture.
 */
function useZoom(frame: RefObject<HTMLDivElement | null>, view: RefObject<ViewHandle | null>, key: string) {
  const [zoom, setZoomS] = useState<Zoom>({ z: 1, x: 0, y: 0 });
  const cur = useRef(zoom);
  const anim = useRef(0);
  const set = (q: Zoom) => { cur.current = q; setZoomS(q); view.current?.zoom(q.z, q.x, q.y); };
  const glide = (to: Zoom, ms = 180) => {
    cancelAnimationFrame(anim.current);
    if (reducedMotion()) { set(to); return; }
    const from = cur.current, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
      set({ z: from.z + (to.z - from.z) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  // a new scene starts with the whole picture in view
  useEffect(() => { cancelAnimationFrame(anim.current); set({ z: 1, x: 0, y: 0 }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(anim.current), []);
  // wheel: a non-passive listener so the page does not scroll while zooming the scene
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const q = cur.current;
      const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      if ((k < 1 && q.z <= 1.001) || (k > 1 && q.z >= ZMAX - 0.001)) return; // at a limit: let the page scroll
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      const r = el.getBoundingClientRect();
      set(zoomAbout(q, q.z * k, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [frame]); // eslint-disable-line react-hooks/exhaustive-deps
  // pinch with two fingers (not on an object being dragged)
  const pts = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a![0] - b![0], a![1] - b![1]), mx: (a![0] + b![0]) / 2, my: (a![1] + b![1]) / 2 }; };
  return {
    zoom,
    zoomed: zoom.z > 1.001,
    pinching: () => !!pinch.current,
    by(f: number) {
      const q = cur.current;
      glide(f > 1 && q.z * f > ZMAX - 0.05 ? zoomAbout(q, ZMAX, 0.5, 0.5) : zoomAbout(q, q.z * f, 0.5, 0.5));
    },
    reset() { glide({ z: 1, x: 0, y: 0 }); },
    /** glide to a window of the picture (people mode: whoever the answer is about) */
    to(q: Zoom | null) { glide(clampZoom(q ?? { z: 1, x: 0, y: 0 }), 650); },
    /** pan by a drag of (dx, dy) pixels of the frame */
    panBy(dx: number, dy: number) {
      const el = frame.current, q = cur.current;
      if (!el || q.z <= 1.001) return;
      set(clampZoom({ z: q.z, x: q.x - dx / (el.clientWidth * q.z), y: q.y - dy / (el.clientHeight * q.z) }));
    },
    down(e: RPE) {
      if ((e.target as Element).closest('[data-grab],button,a,input')) return;
      pts.current.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.current.size === 2) { cancelAnimationFrame(anim.current); pinch.current = two(); }
    },
    move(e: RPE) {
      if (!pts.current.has(e.pointerId)) return;
      pts.current.set(e.pointerId, [e.clientX, e.clientY]);
      const p = pinch.current, el = frame.current;
      if (!p || pts.current.size < 2 || !el) return;
      const n = two(), r = el.getBoundingClientRect(), q = cur.current;
      let z = zoomAbout(q, q.z * (n.d / Math.max(1, p.d)), (n.mx - r.left) / r.width, (n.my - r.top) / r.height);
      z = clampZoom({ z: z.z, x: z.x - (n.mx - p.mx) / (r.width * z.z), y: z.y - (n.my - p.my) / (r.height * z.z) });
      set(z);
      pinch.current = n;
    },
    up(e: RPE) {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) pinch.current = null;
    },
  };
}

const HINT_KEY = 'wii:orbit-hint:v1';

/**
 * Drag on the scene (not on an object) to turn the 3D room and look behind things; it keeps spinning a little after
 * the finger lifts and springs back from the edges. A tap without moving opens or shuts what is under it (fridge,
 * drawers, doors...) from any angle.
 */
function useOrbit(view: RefObject<ViewHandle | null>, is3D: boolean, zoom: { zoomed: boolean; pinching: () => boolean; panBy: (dx: number, dy: number) => void }, onPerson?: (i: number) => void) {
  const enabled = is3D || zoom.zoomed;
  const g = useRef<{ id: number; x: number; y: number; lx: number; ly: number; moved: boolean; samples: [number, number, number][] } | null>(null);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT_KEY); } catch { return false; } });
  const seen = () => { if (!hint) return; setHint(false); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ } };
  useEffect(() => { if (!hint || !enabled) return; const id = setTimeout(seen, 7000); return () => clearTimeout(id); }); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = (e: RPE) => !enabled || (is3D && !view.current) || e.button > 0 || !!(e.target as Element).closest('[data-grab],button,a,input');
  return {
    hint: hint && is3D,
    onPointerDown(e: RPE<HTMLDivElement>) {
      if (skip(e) || g.current) return;
      g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, samples: [[e.clientX, e.clientY, e.timeStamp]] };
    },
    onPointerMove(e: RPE<HTMLDivElement>) {
      const s = g.current;
      if (!s || s.id !== e.pointerId) return;
      if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 6) {
        s.moved = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        seen();
      }
      if (!s.moved) return;
      // two fingers zoom (useZoom); one finger pans a zoomed-in scene, or turns the room when it shows all of it
      if (zoom.pinching()) { s.lx = e.clientX; s.ly = e.clientY; s.samples = []; return; }
      if (zoom.zoomed) zoom.panBy(e.clientX - s.lx, e.clientY - s.ly);
      else view.current?.orbitBy(e.clientX - s.lx, e.clientY - s.ly);
      s.lx = e.clientX; s.ly = e.clientY;
      s.samples.push([e.clientX, e.clientY, e.timeStamp]);
      if (s.samples.length > 6) s.samples.shift();
    },
    onPointerUp(e: RPE<HTMLDivElement>) {
      const s = g.current;
      if (!s || s.id !== e.pointerId) return;
      g.current = null;
      if (s.moved) {
        if (zoom.zoomed || s.samples.length < 2) { view.current?.orbitRelease(0, 0); return; }
        const a = s.samples[0]!, b = s.samples[s.samples.length - 1]!;
        const dt = (b[2] - a[2]) / 1000;
        const recent = e.timeStamp - b[2] < 80 && dt > 0.01;
        view.current?.orbitRelease(recent ? (b[0] - a[0]) / dt : 0, recent ? (b[1] - a[1]) / dt : 0);
        return;
      }
      if (e.type !== 'pointerup' || !is3D) return;
      const r = e.currentTarget.getBoundingClientRect();
      if (onPerson) {
        const i = view.current?.pickPerson((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        if (i !== null && i !== undefined) onPerson(i);
        return;
      }
      view.current?.tap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
  };
}

/**
 * After layout: no anchor label may sit under the scene's own controls (zoom buttons, "Centre view", the turn hint).
 * It measures the real boxes (so it holds for any font, language, phone width or zoom) and slides each covered label
 * the shortest way out — up, left, right or down — staying inside the frame. The nudge is a CSS `transform` (Tailwind's centring uses the separate `translate` property), divided
 * by the zoom so it is in screen pixels.
 */
function useLabelsClear(frame: RefObject<HTMLDivElement | null>, z: number) {
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const labels = [...f.querySelectorAll<HTMLElement>('[data-wii-label]')];
    labels.forEach((l) => { l.style.transform = ''; });
    const box = f.getBoundingClientRect();
    const avoid = [...f.querySelectorAll<HTMLElement>('[data-wii-avoid]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    if (!avoid.length) return;
    const pad = 3;
    const hits = (r: { left: number; right: number; top: number; bottom: number }) =>
      avoid.some((a) => r.left < a.right + pad && r.right > a.left - pad && r.top < a.bottom + pad && r.bottom > a.top - pad);
    for (const l of labels) {
      const r = l.getBoundingClientRect();
      if (!r.width || !hits(r)) continue;
      const moves: [number, number][] = [];
      for (const a of avoid) {
        moves.push([0, a.top - pad - r.bottom], [a.left - pad - r.right, 0], [a.right + pad - r.left, 0], [0, a.bottom + pad - r.top]);
      }
      const fits = ([dx, dy]: [number, number]) => {
        const m = { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
        return m.left >= box.left + 1 && m.right <= box.right - 1 && m.top >= box.top + 1 && m.bottom <= box.bottom - 1 && !hits(m);
      };
      const best = moves.filter(fits).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0];
      if (best) l.style.transform = `translate(${best[0] / z}px, ${best[1] / z}px)`;
    }
  });
}

/** Things with doors or drawers in 3D: a tap opens / shuts them (they also open by themselves when something goes in). */
/** Zoom window the page asks for (people mode). */
export type Focus = Zoom;
interface Avoid { x0: number; x1: number; y0: number; y1: number }

/**
 * People mode: where each label goes so that it never covers a face, and a body only if there is no other way. Tries
 * the top edge of the piece, its foot and a few places in between and to the sides; labels keep off one another too.
 */
function labelsAround(scene: SceneDef, avoid: Avoid[], W0: number, H: number, k: number) {
  const out = new Map<string, { dx: number; dy: number }>();
  const done: { l: number; r: number; t: number; b: number }[] = [];
  const hit = (a: { l: number; r: number; t: number; b: number }, b: { l: number; r: number; t: number; b: number }) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const bodies = avoid.map((p) => ({ l: p.x0 * W0, r: p.x1 * W0, t: p.y0 * H, b: p.y1 * H }));
  const faces = bodies.map((p) => { const h = (p.b - p.t) * 0.24, m = (p.l + p.r) / 2; return { l: m - h * 0.62, r: m + h * 0.62, t: p.t - 14, b: p.t + h }; });
  const nearer = (a: AnchorDef, q: { l: number; r: number; t: number; b: number }) => scene.anchors.reduce((s, o) => (o.y + o.h > a.y + a.h + 0.02 && o.id !== a.id && hit(q, { l: o.x * W0, r: (o.x + o.w) * W0, t: o.y * H, b: (o.y + o.h) * H }) > 40 ? 15 : s), 0);
  const zoomBtn = { l: W0 - 54, r: W0, t: H - 100, b: H };
  for (const a of scene.anchors) {
    const half = (a.word.length * 3.1 + 8) * k, cx = (a.x + a.w / 2) * W0, top = Math.max(a.y * H, 11), h = a.h * H, w = a.w * W0;
    let best = { cost: Infinity, dx: 0, dy: 0 }, box = done[0];
    for (const fy of [0, 1, 0.25, 0.5, 0.75]) for (const fx of [0, -0.3, 0.3, -0.5, 0.5, -0.8, 0.8]) {
      const x = Math.max(half + 3, Math.min(W0 - half - 3, cx + fx * w)), y = Math.min(H - 11, top + fy * Math.max(0, h - (top - a.y * H)));
      const q = { l: x - half, r: x + half, t: y - 8 * k, b: y + 8 * k };
      const cost = (fy ? 6 + fy * 10 : 0) + Math.abs(fx) * 26 + (Math.abs(fx) > 0.5 ? 150 : 0) + nearer(a, q) + faces.reduce((s, f) => s + (hit(q, f) ? 260 + hit(q, f) : 0), 0) + bodies.reduce((s, f) => s + hit(q, f) * 0.12, 0) + done.reduce((s, f) => s + (hit(q, f) > 12 ? 420 : 0), 0) + (W0 >= 520 && hit(q, zoomBtn) ? 300 : 0);
      if (cost < best.cost) { best = { cost, dx: x - cx, dy: y - a.y * H }; box = q; }
    }
    out.set(a.id, best);
    done.push(box!);
  }
  return out;
}

const OPENS_RE = /fridge|refrigerator|cupboard|cabinet|chest|drawers|nightstand|bedside|filing|wardrobe|washing|washer|shower|shed|tent|toy box/i;

export const SceneView = forwardRef<HTMLDivElement, { scene: SceneDef; objects: DrawObject[]; width: number; labels?: boolean; held?: HeldDraw | null; on3D?: (on: boolean) => void;
  /** people mode: who is in the scene, what they cover, who is tapped, and the window the camera should show */
  people?: PeopleSpec | null; avoid?: Avoid[]; onPerson?: (i: number) => void; focus?: Focus | null; onView?: (v: ViewHandle | null) => void;
}>(function SceneView({ scene, objects, width, labels = true, held, on3D, people, avoid, onPerson, focus, onView }, ref) {
  const H = width / ASPECT;
  const kind = kindOf(scene);
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useGameLang();
  const { on: is3D, turned, view } = use3D(host, scene, objects, held, people, onView);
  const zoom = useZoom(frame, view, scene.id);
  const orbit = useOrbit(view, is3D, zoom, onPerson);
  const inPeople = !!scene.world;
  const fkey = focus ? `${focus.z.toFixed(3)},${focus.x.toFixed(3)},${focus.y.toFixed(3)}` : '';
  const focused = useRef(false);
  useEffect(() => {
    if (focus) { focused.current = true; view.current?.home(); zoom.to(focus); } else if (focused.current) { focused.current = false; zoom.to(null); }
  }, [fkey]); // eslint-disable-line react-hooks/exhaustive-deps
  const { z, x: zx, y: zy } = zoom.zoom;
  useLabelsClear(frame, z);
  useEffect(() => { on3D?.(is3D); }, [is3D, on3D]);
  const pad = isMobile() ? '-inset-3' : '-inset-1';
  const opens = (a: AnchorDef) => is3D && !inPeople && OPENS_RE.test(a.word);
  // 3D labels sit on each piece's top edge; two neighbours at the same height would cover each other, so the later one moves down a line
  // and a label at the frame's left / right edge slides inwards so it is never cut off
  const drop = new Map<string, number>();
  const shift = new Map<string, number>();
  // a little bigger on a big screen (people mode)
  const labelK = Math.max(1, Math.min(1.45, width / 950));
  const around = labels && inPeople ? labelsAround(scene, avoid ?? [], width, H, labelK) : null;
  if (labels && !around) {
    const placed: { cx: number; y: number; half: number }[] = [];
    for (const a of scene.anchors) {
      const half = a.word.length * 3.1 + 8;
      let cx = (a.x + a.w / 2) * width;
      // the zoom buttons cover the bottom-right corner (48 px wide, ~96 px tall): a label there slides left of them
      const right = a.y * H > H - 104 ? width - 56 : width - 3;
      const dx = Math.max(0, half + 3 - cx) - Math.max(0, cx + half - right);
      if (dx) { shift.set(a.id, dx); cx += dx; }
      if (!is3D) continue;
      let y = a.y * H, d = 0;
      while (d < 3 && placed.some((p) => Math.abs(p.cx - cx) < p.half + half + 2 && Math.abs(p.y - y) < 17)) { d++; y += 18; }
      drop.set(a.id, d * 18);
      placed.push({ cx, y, half });
    }
  }
  return (
    <div ref={frame} data-testid="wii-scene" data-3d={is3D ? '1' : '0'} data-turned={turned ? '1' : '0'} data-zoom={z.toFixed(2)}
      onPointerDown={(e) => { zoom.down(e); orbit.onPointerDown(e); }} onPointerMove={(e) => { zoom.move(e); orbit.onPointerMove(e); }}
      onPointerUp={(e) => { zoom.up(e); orbit.onPointerUp(e); }} onPointerCancel={(e) => { zoom.up(e); orbit.onPointerUp(e); }}
      className={`relative w-full touch-none overflow-hidden rounded-[22px] border-4 border-white shadow-card select-none ${is3D || zoom.zoomed ? 'cursor-move' : ''}`} style={{ aspectRatio: `${ASPECT}`, background: is3D ? '#cfd8e3' : undefined }}>
      <div ref={host} className="absolute inset-0" aria-hidden />
      {/* the 2D layers zoom with the same window as the 3D camera (Engine.setZoom), so drops and labels stay on target */}
      <div ref={ref} data-testid="wii-stage" className="absolute inset-0 origin-top-left" style={z > 1.001 ? { transform: `translate(${-zx * z * 100}%, ${-zy * z * 100}%) scale(${z})` } : undefined}>
      {!is3D && <Backdrop kind={kind} scene={scene.id} />}
      {scene.anchors.map((a: AnchorDef) => (
        <div key={a.id} data-anchor={a.id} className={`absolute transition-opacity duration-200 ${opens(a) ? 'cursor-pointer' : ''} ${turned ? 'opacity-0' : ''}`}
          title={opens(a) ? t(`Tap to open / close the ${a.word}`, `Toca para abrir o cerrar: ${a.word}`) : undefined}
          style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, zIndex: zi(a.z) }}>
          {!is3D && <Pic word={a.word} art={a.art} emoji={a.emoji} prop={a.prop} crop={a.crop} pw={a.w * width} ph={a.h * H} />}
          {labels && <span data-wii-label={a.id} style={around ? { marginTop: around.get(a.id)?.dy, marginLeft: around.get(a.id)?.dx, scale: `${labelK / Math.sqrt(z)}` } : drop.get(a.id) || shift.get(a.id) ? { marginTop: drop.get(a.id) || undefined, marginLeft: shift.get(a.id) || undefined } : undefined} className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[10px] leading-4 font-extrabold whitespace-nowrap text-[#10204a] ${is3D ? `${a.y < 0.03 && !around ? 'top-0.5' : 'top-0 -translate-y-1/2'} bg-white/90 shadow-[0_1px_2px_rgb(0_0_0/0.25)]` : 'top-full -mt-0.5 bg-white/80'}`}>{a.word}</span>}
        </div>
      ))}
      {objects.map((o) => (
        <div key={o.def.id} data-obj={o.def.id} data-grab={o.onPointerDown && !o.settled ? '1' : undefined}
          onPointerDown={o.onPointerDown} onPointerMove={o.onPointerMove} onPointerUp={o.onPointerUp} onPointerCancel={o.onPointerUp}
          className={`absolute touch-none ${o.onPointerDown ? 'cursor-grab' : ''} ${o.settled || turned ? 'pointer-events-none' : ''} ${is3D ? '' : `${o.pulse ? 'wii-pulse' : ''} ${o.selected ? 'drop-shadow-[0_0_6px_#2f7df0]' : 'drop-shadow-[0_3px_3px_rgb(0_0_0/0.3)]'}`}`}
          style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.def.w * 100}%`, height: `${o.def.h * 100}%`, zIndex: zi(o.z) + 1, opacity: o.hidden ? 0 : 1, transition: o.glide && !is3D ? 'left .9s ease-in-out, top .9s ease-in-out' : undefined, transform: o.flip && !is3D ? 'scaleX(-1)' : undefined }}>
          {is3D
            ? o.onPointerDown && <span aria-hidden className={`absolute ${pad} rounded-xl`} />
            : insideContainer(scene, o)
              ? <div className="h-full w-full scale-[0.74] rounded-full bg-white/80 p-0.5 ring-2 ring-[#2f7df0]/70 ring-dashed"><Pic word={o.def.word} art={o.def.art} emoji={o.def.emoji} crop={o.def.crop} pw={o.def.w * width * 0.7} ph={o.def.h * H * 0.7} /></div>
              : <Pic word={o.def.word} art={o.def.art} emoji={o.def.emoji} crop={o.def.crop} pw={o.def.w * width} ph={o.def.h * H} />}
        </div>
      ))}
      </div>
      {!(inPeople && width < 520) && <div data-wii-avoid="zoom" className="absolute right-2 bottom-2 z-[400] flex flex-col overflow-hidden rounded-2xl bg-white/95 shadow-[0_2px_6px_rgb(0_0_0/0.25)]">
        <button type="button" data-testid="wii-zoom-in" aria-label={t('Zoom in', 'Acercar')} title={t('Zoom in', 'Acercar')} disabled={z >= ZMAX - 0.01} onClick={() => zoom.by(1.45)}
          className="grid h-10 w-10 place-items-center text-[#10204a] disabled:opacity-35"><ZoomIn size={20} /></button>
        <span className="mx-2 h-px bg-[#10204a]/15" aria-hidden />
        <button type="button" data-testid="wii-zoom-out" aria-label={t('Zoom out', 'Alejar')} title={t('Zoom out', 'Alejar')} disabled={!zoom.zoomed} onClick={() => zoom.by(1 / 1.45)}
          className="grid h-10 w-10 place-items-center text-[#10204a] disabled:opacity-35"><ZoomOut size={20} /></button>
      </div>}
      {((is3D && turned) || zoom.zoomed) && !focus && (
        <button type="button" data-testid="wii-recenter" data-wii-avoid="recenter" onClick={() => { view.current?.home(); zoom.reset(); }}
          className="absolute top-2 right-2 z-[400] inline-flex h-10 items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-[14px] font-black text-[#10204a] shadow-[0_2px_6px_rgb(0_0_0/0.25)]">
          <LocateFixed size={18} />{t('Centre view', 'Centrar vista')}
        </button>
      )}
      {orbit.hint && !turned && !inPeople && (
        <span data-wii-avoid="hint" data-testid="wii-orbit-hint" className="pointer-events-none absolute bottom-2 left-2 z-[400] inline-flex items-center gap-1.5 rounded-full bg-[#10204a]/80 px-3 py-1.5 text-[12px] font-bold text-white">
          <Move3d size={15} />{t('Drag the room to turn it', 'Arrastra la escena para girarla')}
        </span>
      )}
    </div>
  );
});

/** Icon of a loose object: its 3D render once the engine has made it, the 2D picture until then. */
export function ObjIcon({ def, pw, ph }: { def: ObjectDef; pw: number; ph: number }) {
  const [url, setUrl] = useState(() => getThumb(def));
  useEffect(() => { setUrl(getThumb(def)); return onThumbs(() => setUrl(getThumb(def))); }, [def]);
  if (url) return <img src={url} alt="" draggable={false} data-thumb3d="1" className="pointer-events-none h-full w-full object-contain select-none" />;
  return <Pic word={def.word} art={def.art} emoji={def.emoji} crop={def.crop} pw={pw} ph={ph} />;
}

export { Pic };
