/* Drawing pieces of the Impostor tutorials, with the game's own look (impostor.css, Character.tsx).
   Everything is worked out from the tutorial's second: no CSS transitions or animations here. */
import type { CSSProperties, ReactNode } from 'react';
import { At, appear, bump, clamp01, easeOut, pop } from '@/features/tutorials/kit';
import type { TutorialTheme } from '@/features/tutorials/Tutorial';
import { AppIcon, type GlyphName } from '@/components/icons';
import { Lingo } from '../game/Character';
import type { Look } from '../game/types';

export const K = '#0e1113';
export const C = { ink: '#f2efe6', dim: 'rgba(242,239,230,.72)', yellow: '#f5c518', orange: '#f07a1a', red: '#e23d4f', rust: '#7d2f16', green: '#7bbf5a', purple: '#c9a2ff', plate: '#2b3236', well: '#1b2023' };
export const BLACK = "'Archivo Black','Archivo',system-ui,sans-serif";
export const BODY = "Archivo,Inter,system-ui,sans-serif";
export const MONO = "'Space Mono',ui-monospace,monospace";

export const THEME: TutorialTheme = {
  bg: 'radial-gradient(1200px 700px at 12% -10%, #3b454c 0%, #22282c 60%), #22282c',
  panel: C.plate, line: '#59656c', ink: C.ink, dim: '#aab2b6', accent: C.yellow, onAccent: K, font: BODY,
};

export const PEOPLE: { name: string; look: Look }[] = [
  { name: 'Ana', look: { color: 7, hat: 'gradcap', face: 'glasses', extra: 'book' } },
  { name: 'Leo', look: { color: 3, hat: 'headphones', face: 'none', extra: 'hello' } },
  { name: 'Mia', look: { color: 9, hat: 'beret', face: 'freckles', extra: 'scarf' } },
  { name: 'Sam', look: { color: 0, hat: 'hardhat', face: 'none', extra: 'lanyard' } },
  { name: 'Zoe', look: { color: 5, hat: 'crown', face: 'shades', extra: 'bowtie' } },
  { name: 'Max', look: { color: 2, hat: 'cap', face: 'none', extra: 'pinEN' } },
];

export const hazard = (size = 18, a = C.yellow) => `repeating-linear-gradient(45deg,${a} 0 ${size}px,${K} ${size}px ${size * 2}px)`;
export const plate: CSSProperties = { border: `4px solid ${K}`, borderRadius: 14, background: 'linear-gradient(#3b4349,#2b3236)', boxShadow: `0 8px 0 ${K}`, color: C.ink, boxSizing: 'border-box' };

/** A character standing with its feet at (x, y), `w` wide. */
export function Toon({ x, y, w, look, t, seed, o = 1, s = 1, dir = 1, moving, happy, scared, ghost, dead, z }: { x: number; y: number; w: number; look: Look; t: number; seed: string; o?: number; s?: number; dir?: number; moving?: boolean; happy?: boolean; scared?: boolean; ghost?: boolean; dead?: boolean; z?: number }) {
  if (o <= 0.004) return null;
  return (
    <svg className="absolute top-0 left-0" viewBox="-50 -124 100 132" width={w} height={w * 1.32} style={{ overflow: 'visible', opacity: o, zIndex: z, transform: `translate(${x - w / 2}px, ${y - w * 1.24}px) scale(${s})`, transformOrigin: '50% 94%' }}>
      <Lingo look={look} t={t} seed={seed} dir={dir} moving={moving} happy={happy} scared={scared} ghost={ghost} dead={dead} />
    </svg>
  );
}

/** A name under a character. */
export function Tag({ x, y, text, o = 1, color = C.ink, bg = C.well, size = 28 }: { x: number; y: number; text: ReactNode; o?: number; color?: string; bg?: string; size?: number }) {
  if (o <= 0.004) return null;
  return <div className="absolute top-0 left-0" style={{ opacity: o, transform: `translate(${x}px, ${y}px) translateX(-50%)`, background: bg, color, border: `3px solid ${K}`, borderRadius: 8, padding: '2px 14px', font: `800 ${size}px/1.35 ${BODY}`, whiteSpace: 'nowrap', zIndex: 6 }}>{text}</div>;
}

/** The title of a scene: a numbered hazard badge and two or three words. */
export function Head({ n, text, k, wide, W, color = C.yellow }: { n: number; text: string; k: number; wide: boolean; W: number; color?: string }) {
  const size = wide ? 62 : 46;
  return (
    <At x={0} y={wide ? 26 : 22} w={W} z={20}>
      <div className="flex items-center justify-center gap-5" style={appear(k, { y: -40 })}>
        <span style={{ display: 'grid', placeItems: 'center', width: size + 14, height: size + 14, border: `4px solid ${K}`, borderRadius: 12, background: color, color: K, font: `400 ${size * 0.66}px ${BLACK}`, boxShadow: `0 6px 0 ${K}`, flex: 'none' }}>{n}</span>
        <span style={{ font: `400 ${size}px/1.05 ${BLACK}`, textTransform: 'uppercase', color: C.ink, textShadow: `4px 4px 0 ${K}`, whiteSpace: 'nowrap' }}>{text}</span>
      </div>
    </At>
  );
}

/** A speech bubble centred on x, its tail pointing down at (x, y). */
export function Bubble({ x, y, w, k, children, size = 34, bg = C.ink, color = K, tail = 0 }: { x: number; y: number; w: number; k: number; children: ReactNode; size?: number; bg?: string; color?: string; tail?: number }) {
  if (k <= 0.004) return null;
  return (
    <div className="absolute" style={{ left: x - w / 2, bottom: `calc(100% - ${y - 20}px)`, width: w, zIndex: 12, transformOrigin: '50% 100%', ...pop(k, 0.3) }}>
      <div style={{ position: 'relative', border: `4px solid ${K}`, borderRadius: 24, background: bg, color, padding: '10px 14px 12px', textAlign: 'center', font: `800 ${size}px/1.2 ${BODY}`, textWrap: 'balance', boxShadow: `0 7px 0 rgba(14,17,19,.45)` }}>
        {children}
        <span style={{ position: 'absolute', left: `calc(50% + ${tail}px - 13px)`, bottom: -16, width: 22, height: 22, background: bg, borderRight: `4px solid ${K}`, borderBottom: `4px solid ${K}`, transform: 'rotate(45deg)' }} />
      </div>
    </div>
  );
}

/** A small label like the game's kickers. */
export function Kicker({ children, bg = C.orange, size = 26, style }: { children: ReactNode; bg?: string; size?: number; style?: CSSProperties }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, border: `3px solid ${K}`, borderRadius: 8, background: bg, color: K, padding: '5px 16px', font: `700 ${size}px/1.3 ${MONO}`, textTransform: 'uppercase', whiteSpace: 'nowrap', ...style }}>{children}</span>;
}
export const Icon = ({ name, size, color }: { name: GlyphName; size: number; color?: string }) => <span style={{ display: 'inline-flex', color, flex: 'none' }}><AppIcon name={name} size={size} /></span>;

/** A game button being pressed. */
export function Button({ children, press = 0, bg = C.yellow, size = 30, style }: { children: ReactNode; press?: number; bg?: string; size?: number; style?: CSSProperties }) {
  const b = bump(press);
  return <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10, border: `4px solid ${K}`, borderRadius: 10, background: bg, color: K, padding: '10px 26px', font: `400 ${size}px/1.2 ${BLACK}`, textTransform: 'uppercase', whiteSpace: 'nowrap', boxShadow: `0 ${8 - 6 * b}px 0 ${K}`, transform: `translateY(${6 * b}px)`, ...style }}>{children}</span>;
}

/** The hit of a reveal: rays turning behind, from the second. */
export function Rays({ x, y, r, t, o, color = C.yellow }: { x: number; y: number; r: number; t: number; o: number; color?: string }) {
  if (o <= 0.004) return null;
  return <div className="absolute rounded-full" style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, opacity: o, background: `repeating-conic-gradient(from 0deg, ${color}38 0 9deg, transparent 9deg 20deg)`, maskImage: 'radial-gradient(circle,#000 25%,transparent 70%)', WebkitMaskImage: 'radial-gradient(circle,#000 25%,transparent 70%)', transform: `rotate(${t * 18}deg)` }} />;
}

export function Confetti({ k, W, H, n = 60 }: { k: number; W: number; H: number; n?: number }) {
  if (k <= 0 || k >= 1) return null;
  const r = (i: number, m: number) => { const v = Math.sin(i * 91.7 + m * 47.3) * 43758.5453; return v - Math.floor(v); };
  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 40, opacity: clamp01((1 - k) * 3) }}>
      {Array.from({ length: n }, (_, i) => <span key={i} className="absolute" style={{ left: r(i, 1) * W, top: -40 - r(i, 2) * H * 0.5 + easeOut(k) * (H * (0.7 + r(i, 3) * 0.6)), width: 12, height: 20, borderRadius: 3, background: [C.yellow, C.red, '#4fb7e8', C.green, C.purple, C.orange][i % 6], transform: `rotate(${r(i, 4) * 360 + k * 900 * (r(i, 5) - 0.5)}deg)` }} />)}
    </div>
  );
}

/** A comic star with a word in it. */
export function Zap({ x, y, k, text, size = 260 }: { x: number; y: number; k: number; text: string; size?: number }) {
  if (k <= 0 || k >= 1) return null;
  return (
    <svg className="absolute" viewBox="-80 -80 160 160" width={size} height={size} style={{ left: x - size / 2, top: y - size / 2, zIndex: 30, overflow: 'visible', ...pop(k * 4, 0.2), opacity: clamp01((1 - k) * 4) }}>
      <path d="M 0 -76 L 17 -28 L 68 -36 L 32 0 L 60 46 L 10 30 L -30 68 L -24 18 L -76 -2 L -27 -22 L -40 -62 L -4 -34 Z" fill={C.yellow} stroke={K} strokeWidth={6} strokeLinejoin="round" />
      <text y={12} textAnchor="middle" fontSize={34} fontFamily={BLACK} fill={C.red} stroke={K} strokeWidth={3} paintOrder="stroke">{text}</text>
    </svg>
  );
}
