import { forwardRef, useEffect, useState, type PointerEventHandler, type RefObject } from 'react';
import { vocabArt } from '@/content/vocabArt';
import type { AnchorDef, ObjectDef, SceneDef } from './engine';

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
        <rect x="64" y="8" width="32" height="26" rx="2" fill="#bfe8ff" stroke="#fff" strokeWidth="2.5" /><path d="M80 8v26M64 21h32" stroke="#fff" strokeWidth="1.6" />
      </>)}
      {kind === 'street' && (<>
        <rect width="160" height="38" fill="#9fdcff" />
        <circle cx="140" cy="12" r="7" fill="#fff3a6" />
        <path d="M0 38V22h16V14h14v24zM40 38V18h18v20zM110 38V16h20v22zM132 38V26h28v12z" fill="#e9b7a6" />
        <rect y="38" width="160" height="17" fill="#cfd4d8" />
        <rect y="55" width="160" height="26" fill="#5b6470" />
        {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 17 + 3} y="67.5" width="9" height="1.6" fill="#fff" />)}
        <rect y="81" width="160" height="19" fill="#cfd4d8" />
      </>)}
      {kind === 'garden' && (<>
        <rect width="160" height="48" fill="#a8e1ff" />
        <circle cx="20" cy="14" r="8" fill="#fff3a6" />
        <ellipse cx="110" cy="14" rx="16" ry="5" fill="#fff" opacity=".9" /><ellipse cx="124" cy="11" rx="10" ry="4" fill="#fff" opacity=".9" />
        <path d="M0 48q40-14 80 0t80 0V100H0z" fill="#7ed06a" />
        <rect y="60" width="160" height="40" fill="#6fc35c" />
        <path d="M30 100Q70 70 130 60" stroke="#e6cf98" strokeWidth="9" fill="none" opacity=".8" />
      </>)}
    </svg>
  );
}

function Pic({ word, art, emoji, pw, ph }: { word: string; art: string | null; emoji?: string; pw: number; ph: number }) {
  const src = art && /[/.]/.test(art) ? art : vocabArt(art ?? word) ?? undefined;
  const [bad, setBad] = useState(false);
  if (src && !bad) return <img src={src} alt="" draggable={false} onError={() => setBad(true)} className="pointer-events-none h-full w-full object-contain select-none" />;
  if (emoji) return <span aria-hidden className="pointer-events-none block text-center leading-none select-none" style={{ fontSize: Math.max(10, Math.min(pw, ph) * 0.85) }}>{emoji}</span>;
  const road = /road|street|river|path|lane/.test(word);
  return (
    <span className="pointer-events-none grid h-full w-full place-items-center rounded-xl border-2 border-white/60 text-[11px] font-black text-white/90 select-none" style={{ background: road ? '#4b5563' : '#8b7cf6' }}>{word}</span>
  );
}

export interface DrawObject { def: ObjectDef; x: number; y: number; z: number; hidden?: boolean; pulse?: boolean; glide?: boolean; onPointerDown?: PointerEventHandler; onPointerMove?: PointerEventHandler; onPointerUp?: PointerEventHandler; selected?: boolean; /** mirror the sprite (sprites face left; used for "facing") */ flip?: boolean }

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

export const SceneView = forwardRef<HTMLDivElement, { scene: SceneDef; objects: DrawObject[]; width: number; labels?: boolean }>(function SceneView({ scene, objects, width, labels = true }, ref) {
  const H = width / ASPECT;
  const kind = kindOf(scene);
  return (
    <div ref={ref} data-testid="wii-scene" className="relative w-full touch-none overflow-hidden rounded-[22px] border-4 border-white shadow-card select-none" style={{ aspectRatio: `${ASPECT}` }}>
      <Backdrop kind={kind} />
      {scene.anchors.map((a: AnchorDef) => (
        <div key={a.id} data-anchor={a.id} className="absolute" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, zIndex: zi(a.z) }}>
          <Pic word={a.word} art={a.art} emoji={a.emoji} pw={a.w * width} ph={a.h * H} />
          {labels && <span className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full bg-white/80 px-1.5 text-[10px] leading-4 font-extrabold whitespace-nowrap text-[#10204a]">{a.word}</span>}
        </div>
      ))}
      {objects.map((o) => (
        <div key={o.def.id} data-obj={o.def.id}
          onPointerDown={o.onPointerDown} onPointerMove={o.onPointerMove} onPointerUp={o.onPointerUp} onPointerCancel={o.onPointerUp}
          className={`absolute touch-none ${o.onPointerDown ? 'cursor-grab' : ''} ${o.pulse ? 'wii-pulse' : ''} ${o.selected ? 'drop-shadow-[0_0_6px_#2f7df0]' : 'drop-shadow-[0_3px_3px_rgb(0_0_0/0.3)]'}`}
          style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.def.w * 100}%`, height: `${o.def.h * 100}%`, zIndex: zi(o.z) + 1, opacity: o.hidden ? 0 : 1, transition: o.glide ? 'left .9s ease-in-out, top .9s ease-in-out' : undefined, transform: o.flip ? 'scaleX(-1)' : undefined }}>
          <Pic word={o.def.word} art={o.def.art} emoji={o.def.emoji} pw={o.def.w * width} ph={o.def.h * H} />
        </div>
      ))}
    </div>
  );
});

export { Pic };
