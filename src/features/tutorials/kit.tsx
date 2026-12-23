/* Pieces shared by the drawings of the game tutorials. Everything takes its place from numbers worked out
   from the tutorial's second (see timeline.ts): no CSS transitions here, or the bar could not go backwards. */
import type { CSSProperties, ReactNode } from 'react';

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Progress of k through [a, b], clamped. */
export const ramp = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
export const easeOut = (x: number) => 1 - (1 - x) ** 3;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const easeBack = (x: number) => { const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
/** 0 → 1 → 0 (a press, a pulse). */
export const bump = (k: number) => Math.sin(Math.PI * clamp01(k));
/** The first letters of a text, as if somebody were typing it. */
export const typed = (s: string, k: number) => s.slice(0, Math.round(s.length * clamp01(k)));

/** Fades and slides in as k goes from 0 to 1. */
export function appear(k: number, o: { y?: number; x?: number; s?: number } = {}): CSSProperties {
  const e = easeOut(clamp01(k));
  return { opacity: clamp01(k * 1.6), transform: `translate(${(o.x ?? 0) * (1 - e)}px, ${(o.y ?? 0) * (1 - e)}px) scale(${lerp(o.s ?? 1, 1, e)})` };
}
/** Pops in with a small overshoot. */
export function pop(k: number, from = 0.6): CSSProperties {
  return { opacity: clamp01(k * 2.5), transform: `scale(${lerp(from, 1, easeBack(clamp01(k)))})` };
}

/** Something placed in the scene: top-left corner, size, scale around its centre. */
export function At({ x, y, w, h, s = 1, o = 1, z, r = 0, children, style }: { x: number; y: number; w?: number; h?: number; s?: number; o?: number; z?: number; r?: number; children?: ReactNode; style?: CSSProperties }) {
  if (o <= 0.004) return null;
  return <div className="absolute" style={{ left: 0, top: 0, width: w, height: h, zIndex: z, opacity: o, transform: `translate3d(${x}px, ${y}px, 0) rotate(${r}deg) scale(${s})`, transformOrigin: '50% 50%', willChange: 'transform', ...style }}>{children}</div>;
}

/** The hand that shows where to tap: (x, y) is the tip of the finger, `press` 0–1 is the touch. */
export function Hand({ x, y, o = 1, press = 0, size = 92, color = '#fff' }: { x: number; y: number; o?: number; press?: number; size?: number; color?: string }) {
  if (o <= 0.01) return null;
  const k = clamp01(press), ring = 26 + 54 * k;
  return (
    <div className="pointer-events-none absolute top-0 left-0" style={{ transform: `translate3d(${x}px, ${y}px, 0)`, opacity: o, zIndex: 80 }}>
      {k > 0 && k < 1 && <span className="absolute rounded-full" style={{ width: ring * 2, height: ring * 2, left: -ring, top: -ring, border: `5px solid ${color}`, opacity: 1 - k }} />}
      <svg viewBox="0 0 64 72" width={size} height={size * 1.125} style={{ position: 'absolute', left: -size * 0.36, top: -size * 0.06, transform: `scale(${1 - 0.12 * bump(k)})`, transformOrigin: '36% 6%', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.5))' }}>
        <path d="M23 6c3.300 0 5.600 2.500 5.600 5.700v17.500c.9-1.600 2.500-2.500 4.400-2.500 2.500 0 4.500 1.500 5.200 3.700 1-1.200 2.500-1.900 4.200-1.900 2.700 0 4.800 1.700 5.400 4.200.9-.8 2.100-1.200 3.500-1.200 3.200 0 5.500 2.500 5.500 5.700v13.500C56.800 61.500 49.500 68 39.600 68c-8.300 0-13.200-3.200-17-9.600L11.400 41.200c-1.700-2.800-.9-6.300 1.800-7.900 1.700-1 3.200-.7 4.400.3V11.700C17.500 8.500 19.700 6 23 6z" fill="#fff" stroke="#17130c" strokeWidth="3.600" strokeLinejoin="round" />
        <path d="M28.600 29v9M38.200 31v8.500M47.800 34v7" stroke="#17130c" strokeWidth="2.800" strokeLinecap="round" fill="none" />
        <path d="M24 60c3 4 7.500 5.600 14 5.600 8.600 0 16-5 16.400-13" stroke="#cfd3dd" strokeWidth="3.200" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}

/** A phone, drawn around its screen. */
export function PhoneFrame({ w, h, children, bg = '#0b0f0c' }: { w: number; h: number; children: ReactNode; bg?: string }) {
  return (
    <div className="relative" style={{ width: w, height: h, borderRadius: 58, padding: 13, background: 'linear-gradient(145deg,#5b5f68,#1b1d22 22%,#0e0f12 60%,#43464e)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.14), 0 34px 70px rgba(0,0,0,.6), 0 6px 16px rgba(0,0,0,.45)' }}>
      <span className="absolute" style={{ right: -4, top: h * 0.24, width: 5, height: 88, borderRadius: 3, background: '#2b2d33' }} />
      <span className="absolute" style={{ left: -4, top: h * 0.2, width: 5, height: 54, borderRadius: 3, background: '#2b2d33' }} />
      <div className="relative h-full w-full overflow-hidden" style={{ borderRadius: 46, background: bg }}>
        {children}
        <span className="absolute left-1/2 -translate-x-1/2" style={{ top: 10, width: 96, height: 26, borderRadius: 20, background: '#000' }} />
        <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: 7, width: 128, height: 5, borderRadius: 3, background: 'rgba(255,255,255,.55)' }} />
        <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(118deg,rgba(255,255,255,.07) 0 18%,transparent 34%)' }} />
      </div>
    </div>
  );
}

/** The class's big screen: a wall-mounted display. */
export function BigScreen({ w, h, children, bg = '#0b0f0c' }: { w: number; h: number; children: ReactNode; bg?: string }) {
  return (
    <div className="relative" style={{ width: w, height: h, borderRadius: 24, padding: 14, background: 'linear-gradient(180deg,#3a3d44,#17181c 12%,#0d0e11)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.12), 0 40px 90px rgba(0,0,0,.6)' }}>
      <div className="relative h-full w-full overflow-hidden" style={{ borderRadius: 13, background: bg }}>
        {children}
        <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(112deg,rgba(255,255,255,.05) 0 22%,transparent 40%)' }} />
      </div>
    </div>
  );
}
