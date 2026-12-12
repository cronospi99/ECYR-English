import { forwardRef, useEffect, useRef, useState, type PointerEventHandler, type RefObject } from 'react';
import { vocabArt } from '@/content/vocabArt';
import type { AnchorDef, ObjectDef, SceneDef } from './engine';
import { coverage } from './relations';
import { can3D, disable3D, getThumb, is3DWarm, isMobile, onThumbs, set3DWarm } from './gfx/support';
import type { ViewHandle, ViewObj, HeldObj } from './gfx/view';

export const ASPECT = 16 / 10;
const zi = (z: number) => Math.round(z * 10) + 100;
type Kind = 'room' | 'street' | 'garden';
const kindOf = (s: SceneDef): Kind => {
  const t = `${s.id} ${s.title}`.toLowerCase();
  if (/street|road|city|town|shop|crossing/.test(t)) return 'street';
  if (/park|garden|yard|playground|beach|farm|zoo|camp|outside|forest/.test(t)) return 'garden';
  return 'room';
};

function Backdrop({ kind }: { kind: Kind }) {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden>
      {kind === 'room' && (<>
        <rect width="160" height="55" fill="#ffe7b8" />
        {Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 10} width="5" height="55" fill="#ffdca0" opacity=".5" />)}
        <rect y="52" width="160" height="4" fill="#fff6e2" />
        <rect y="55" width="160" height="45" fill="#d9a066" />
        {Array.from({ length: 6 }, (_, i) => <rect key={i} y={55 + i * 8 + 4} width="160" height=".7" fill="#b9814a" />)}
              </>)}
      {kind === 'street' && (<>
        <rect width="160" height="32" fill="#9fdcff" />
        <circle cx="146" cy="10" r="6" fill="#fff3a6" />
        <rect y="32" width="160" height="20" fill="#cfd4d8" />
        <rect y="52" width="160" height="22" fill="#5b6470" />
        <rect y="53.5" width="160" height="1" fill="#fff" opacity=".7" /><rect y="71.5" width="160" height="1" fill="#fff" opacity=".7" />
        <rect y="74" width="160" height="26" fill="#cfd4d8" />
      </>)}
      {kind === 'garden' && (<>
        <rect width="160" height="62" fill="#a8e1ff" />
        <circle cx="20" cy="14" r="8" fill="#fff3a6" />
        <ellipse cx="110" cy="14" rx="16" ry="5" fill="#fff" opacity=".9" /><ellipse cx="124" cy="11" rx="10" ry="4" fill="#fff" opacity=".9" />
        <path d="M0 48q40-14 80 0t80 0V100H0z" fill="#7ed06a" />
        <rect y="60" width="160" height="40" fill="#6fc35c" />
        <path d="M30 100Q70 70 130 60" stroke="#e6cf98" strokeWidth="9" fill="none" opacity=".8" />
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

/** Mounts the shared 3D renderer (lazy chunk) behind the DOM layers; `on` turns true once a 3D frame is on screen. */
/** Fridges and cupboards have doors in 3D: tapping them opens / shuts them (they also open by themselves when something goes in). */
const DOOR_RE = /fridge|refrigerator|cupboard|cabinet/i;

function use3D(host: RefObject<HTMLDivElement | null>, scene: SceneDef, objects: DrawObject[], held: HeldDraw | null | undefined) {
  const [on, setOn] = useState(() => can3D() && is3DWarm());
  const handle = useRef<ViewHandle | null>(null);
  const latest = useRef({ scene, objects, held });
  latest.current = { scene, objects, held };
  const toView = (os: DrawObject[]): ViewObj[] => os.map((o) => ({ def: o.def, x: o.x, y: o.y, z: o.z, hidden: o.hidden, pulse: o.pulse, selected: o.selected, glide: o.glide, flip: o.flip, hint: o.hint }));
  useEffect(() => {
    if (!can3D() || !host.current) return;
    let dead = false;
    const el = host.current;
    import('./gfx/view')
      .then((m) => m.mountView(el, () => { set3DWarm(true); if (!dead) setOn(true); }, () => { set3DWarm(false); setOn(false); handle.current?.release(); handle.current = null; }))
      .then((h) => {
        if (dead) { h.release(); return; }
        handle.current = h;
        const l = latest.current;
        h.update(l.scene, toView(l.objects), l.held ?? null);
      })
      .catch((e) => { console.warn('[wii3d] 3D no disponible, se usa la escena 2D', e); disable3D(); if (!dead) setOn(false); });
    return () => { dead = true; handle.current?.release(); handle.current = null; };
  }, [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { handle.current?.update(scene, toView(objects), held ?? null); });
  return { on, toggleDoor: (id: string) => handle.current?.toggleDoor(id) ?? false };
}

export const SceneView = forwardRef<HTMLDivElement, { scene: SceneDef; objects: DrawObject[]; width: number; labels?: boolean; held?: HeldDraw | null; on3D?: (on: boolean) => void }>(function SceneView({ scene, objects, width, labels = true, held, on3D }, ref) {
  const H = width / ASPECT;
  const kind = kindOf(scene);
  const host = useRef<HTMLDivElement>(null);
  const { on: is3D, toggleDoor } = use3D(host, scene, objects, held);
  useEffect(() => { on3D?.(is3D); }, [is3D, on3D]);
  const pad = isMobile() ? '-inset-3' : '-inset-1';
  return (
    <div ref={ref} data-testid="wii-scene" data-3d={is3D ? '1' : '0'} className="relative w-full touch-none overflow-hidden rounded-[22px] border-4 border-white shadow-card select-none" style={{ aspectRatio: `${ASPECT}`, background: is3D ? '#cfd8e3' : undefined }}>
      <div ref={host} className="absolute inset-0" aria-hidden />
      {!is3D && <Backdrop kind={kind} />}
      {scene.anchors.map((a: AnchorDef) => (
        <div key={a.id} data-anchor={a.id} className={`absolute ${is3D && DOOR_RE.test(a.word) ? 'cursor-pointer' : ''}`}
          onClick={is3D && DOOR_RE.test(a.word) ? () => toggleDoor(a.id) : undefined}
          role={is3D && DOOR_RE.test(a.word) ? 'button' : undefined} aria-label={is3D && DOOR_RE.test(a.word) ? `Open / close the ${a.word}` : undefined} style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, zIndex: zi(a.z) }}>
          {!is3D && <Pic word={a.word} art={a.art} emoji={a.emoji} prop={a.prop} crop={a.crop} pw={a.w * width} ph={a.h * H} />}
          {labels && <span className={`pointer-events-none absolute top-full left-1/2 -mt-0.5 -translate-x-1/2 rounded-full px-1.5 text-[10px] leading-4 font-extrabold whitespace-nowrap text-[#10204a] ${is3D ? 'bg-white/85 shadow-[0_1px_2px_rgb(0_0_0/0.25)]' : 'bg-white/80'}`}>{a.word}</span>}
        </div>
      ))}
      {objects.map((o) => (
        <div key={o.def.id} data-obj={o.def.id}
          onPointerDown={o.onPointerDown} onPointerMove={o.onPointerMove} onPointerUp={o.onPointerUp} onPointerCancel={o.onPointerUp}
          className={`absolute touch-none ${o.onPointerDown ? 'cursor-grab' : ''} ${o.settled ? 'pointer-events-none' : ''} ${is3D ? '' : `${o.pulse ? 'wii-pulse' : ''} ${o.selected ? 'drop-shadow-[0_0_6px_#2f7df0]' : 'drop-shadow-[0_3px_3px_rgb(0_0_0/0.3)]'}`}`}
          style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.def.w * 100}%`, height: `${o.def.h * 100}%`, zIndex: zi(o.z) + 1, opacity: o.hidden ? 0 : 1, transition: o.glide && !is3D ? 'left .9s ease-in-out, top .9s ease-in-out' : undefined, transform: o.flip && !is3D ? 'scaleX(-1)' : undefined }}>
          {is3D
            ? o.onPointerDown && <span aria-hidden className={`absolute ${pad} rounded-xl`} />
            : insideContainer(scene, o)
              ? <div className="h-full w-full scale-[0.74] rounded-full bg-white/80 p-0.5 ring-2 ring-[#2f7df0]/70 ring-dashed"><Pic word={o.def.word} art={o.def.art} emoji={o.def.emoji} crop={o.def.crop} pw={o.def.w * width * 0.7} ph={o.def.h * H * 0.7} /></div>
              : <Pic word={o.def.word} art={o.def.art} emoji={o.def.emoji} crop={o.def.crop} pw={o.def.w * width} ph={o.def.h * H} />}
        </div>
      ))}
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
