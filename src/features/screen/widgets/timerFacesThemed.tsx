import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { fmt } from '../util';
import type { FaceProps } from './timerFaces';

/**
 * Story timers for the Class Screen: each one changes while the time runs and
 * plays a short "ending" when it reaches zero (the bomb explodes into a mushroom
 * cloud, the egg lands in the pan fried, the rocket lifts off, the balloon pops,
 * the popcorn overflows). Original cartoon designs drawn in SVG, so they stay
 * sharp at any size. With reduced motion every face shows its final pose, still.
 */

const INK = '#3d405b';
const UP = 'Time’s up!';
const label = (p: FaceProps) => (p.done ? UP : fmt(p.left + 999));
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const svgCls = 'h-full w-full';
const vars = (v: Record<string, string | number>) => v as CSSProperties;

export const THEMED_CSS = `
:where(html:not(.reduce-motion)) .tb-jitter { animation: tb-jitter .14s linear infinite; }
:where(html:not(.reduce-motion)) .tb-spark { animation: tb-spark .16s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-sparkle { animation: tb-sparkle .45s ease-out infinite; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-smoke { animation: tb-smoke 1.6s ease-out infinite; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-flash { animation: tb-flash 1s ease-out both; }
:where(html:not(.reduce-motion)) .tb-quake { animation: tb-quake .45s linear 3; }
:where(html:not(.reduce-motion)) .tb-rise { animation: tb-rise 1.2s cubic-bezier(.2,.8,.25,1) both; transform-box: view-box; transform-origin: 100px 168px; }
:where(html:not(.reduce-motion)) .tb-billow { animation: tb-billow 2.8s ease-in-out 1.2s infinite alternate; transform-box: view-box; transform-origin: 100px 110px; }
:where(html:not(.reduce-motion)) .tb-wave { animation: tb-wave 1.3s ease-out both; transform-box: view-box; transform-origin: 100px 166px; }
:where(html:not(.reduce-motion)) .tb-dust { animation: tb-dust 1s ease-out .1s both; transform-box: view-box; transform-origin: 100px 166px; }
:where(html:not(.reduce-motion)) .tb-pop { animation: tb-pop .5s cubic-bezier(.3,1.6,.5,1) .45s both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-blink { animation: tb-blink 3.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-drip { animation: tb-drip 1.2s ease-in infinite; }
:where(html:not(.reduce-motion)) .tb-flicker { animation: tb-flicker .22s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
:where(html:not(.reduce-motion)) .tb-shell-l { animation: tb-shell-l .9s ease-out both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-shell-r { animation: tb-shell-r .9s ease-out both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-splat { animation: tb-splat .65s ease-out .12s both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-bubble { animation: tb-bubble 1.1s ease-out infinite; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-steam { animation: tb-steam 2.4s ease-in-out infinite; }
:where(html:not(.reduce-motion)) .tb-launch { animation: tb-launch 2.4s cubic-bezier(.6,0,.9,.45) both; }
:where(html:not(.reduce-motion)) .tb-trail { animation: tb-trail 2.4s cubic-bezier(.6,0,.9,.45) both; transform-box: fill-box; transform-origin: 50% 100%; }
:where(html:not(.reduce-motion)) .tb-wobble { animation: tb-wobble .28s ease-in-out infinite alternate; transform-box: view-box; transform-origin: 100px 150px; }
:where(html:not(.reduce-motion)) .tb-fly { animation: tb-fly .8s cubic-bezier(.2,.8,.3,1) both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-popin { animation: tb-popin .38s cubic-bezier(.3,1.7,.5,1) both; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tb-hop { animation: tb-hop .5s ease-in-out infinite; }
@keyframes tb-jitter { 0%,100% { transform: translate(0,0) } 25% { transform: translate(-1.2px,.6px) } 50% { transform: translate(1px,-.8px) } 75% { transform: translate(-.6px,-.4px) } }
@keyframes tb-spark { from { transform: scale(.78) rotate(0deg) } to { transform: scale(1.2) rotate(18deg) } }
@keyframes tb-sparkle { from { transform: scale(.4); opacity: 1 } to { transform: scale(1.7); opacity: 0 } }
@keyframes tb-smoke { from { transform: translate(0,0) scale(.5); opacity: .7 } to { transform: translate(6px,-16px) scale(1.5); opacity: 0 } }
@keyframes tb-flash { from { opacity: 1 } to { opacity: 0 } }
@keyframes tb-quake { 0%,100% { transform: translate(0,0) } 20% { transform: translate(-3px,2px) } 40% { transform: translate(3px,-2px) } 60% { transform: translate(-2px,1px) } 80% { transform: translate(2px,0) } }
@keyframes tb-rise { 0% { transform: scale(.06,.02) } 30% { transform: scale(.5,.75) } 100% { transform: scale(1) } }
@keyframes tb-billow { from { transform: scale(1) } to { transform: scale(1.035,1.02) } }
@keyframes tb-wave { from { transform: scale(.12); opacity: .95 } to { transform: scale(1.2); opacity: 0 } }
@keyframes tb-dust { from { transform: scale(.2,.4); opacity: 0 } to { transform: scale(1); opacity: 1 } }
@keyframes tb-pop { from { transform: scale(0) } to { transform: scale(1) } }
@keyframes tb-blink { 0%,92%,100% { transform: scaleY(1) } 96% { transform: scaleY(.1) } }
@keyframes tb-drip { from { transform: translateY(0); opacity: 1 } to { transform: translateY(12px); opacity: 0 } }
@keyframes tb-flicker { from { transform: scale(1,1) } to { transform: scale(.88,1.14) } }
@keyframes tb-shell-l { from { transform: translate(0,0) rotate(0deg); opacity: 1 } to { transform: translate(-62px,-56px) rotate(-130deg); opacity: 0 } }
@keyframes tb-shell-r { from { transform: translate(0,0) rotate(0deg); opacity: 1 } to { transform: translate(62px,-52px) rotate(130deg); opacity: 0 } }
@keyframes tb-splat { 0% { transform: scale(.2,.08) } 55% { transform: scale(1.18,.84) } 80% { transform: scale(.95,1.06) } 100% { transform: scale(1) } }
@keyframes tb-bubble { 0% { transform: scale(.2); opacity: 0 } 30% { opacity: 1 } 100% { transform: scale(1.3); opacity: 0 } }
@keyframes tb-steam { 0% { transform: translateY(6px); opacity: 0 } 35% { opacity: .85 } 100% { transform: translateY(-16px); opacity: 0 } }
@keyframes tb-launch { 0% { transform: translate(0,0) } 8% { transform: translate(-1.5px,1.5px) } 14% { transform: translate(1.5px,0) } 20% { transform: translate(-1px,1px) } 26% { transform: translate(0,0) } 100% { transform: translate(0,-270px) } }
@keyframes tb-trail { 0%,26% { transform: scaleY(0) } 100% { transform: scaleY(1) } }
@keyframes tb-wobble { from { transform: scale(1,1) } to { transform: scale(1.035,.965) } }
@keyframes tb-fly { from { transform: translate(var(--fx),var(--fy)) scale(.3) rotate(0deg); opacity: 0 } 15% { opacity: 1 } to { transform: translate(0,0) scale(1) rotate(var(--r)); opacity: 1 } }
@keyframes tb-popin { 0% { transform: scale(0) } 100% { transform: scale(1) } }
@keyframes tb-hop { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
`;

/* ───────────────────────── helpers ───────────────────────── */

type Pt = [number, number];
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pt = (p: Pt) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

/** The part of a cubic Bézier from its start to `t`, plus the point at `t`. */
function cubicTo(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number) {
  const a = lerp(p0, p1, t);
  const b = lerp(p1, p2, t);
  const c = lerp(p2, p3, t);
  const d = lerp(a, b, t);
  const e = lerp(b, c, t);
  const f = lerp(d, e, t);
  return { d: `M${pt(p0)}C${pt(a)} ${pt(d)} ${pt(f)}`, end: f };
}

/** Polar point: angle in degrees, clockwise from 12 o'clock. */
const polar = (cx: number, cy: number, r: number, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
};

/** Overlapping circles with one outline around the whole shape (clouds, smoke, popcorn). */
function Puffs({ c, fill, stroke = INK, sw = 3 }: { c: [number, number, number][]; fill: string; stroke?: string; sw?: number }) {
  return (
    <>
      {c.map(([x, y, r], i) => (
        <circle key={`o${i}`} cx={x} cy={y} r={r} fill={stroke} stroke={stroke} strokeWidth={sw * 2} />
      ))}
      {c.map(([x, y, r], i) => (
        <circle key={`f${i}`} cx={x} cy={y} r={r} fill={fill} />
      ))}
    </>
  );
}

/** Smooth closed blob through points around an ellipse (radii scaled by `k`). */
function blob(cx: number, cy: number, rx: number, ry: number, k: number[]) {
  const n = k.length;
  const pts: Pt[] = k.map((m, i) => {
    const a = (i / n) * 2 * Math.PI;
    return [cx + rx * m * Math.cos(a), cy + ry * m * Math.sin(a)];
  });
  const mid = (i: number) => lerp(pts[i % n]!, pts[(i + 1) % n]!, 0.5);
  let d = `M${pt(mid(n - 1))}`;
  for (let i = 0; i < n; i++) d += `Q${pt(pts[i]!)} ${pt(mid(i))}`;
  return `${d}Z`;
}

/** Comic starburst polygon. */
function burst(cx: number, cy: number, r1: number, r2: number, spikes: number) {
  return Array.from({ length: spikes * 2 }, (_, i) => pt(polar(cx, cy, i % 2 ? r2 : r1, (i * 180) / spikes))).join(' ');
}

/** Graphic on top, big digits underneath (same layout as the classic faces). */
function Stack({ children, p, color }: { children: ReactNode; p: FaceProps; color?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[2cqh] p-[3cqmin]">
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">{children}</div>
      <span className={cn('font-rounded leading-none font-bold tabular-nums', (p.warn || p.done) && 'tf-pulse')} style={{ fontSize: 'min(15cqh, 14cqw)', color }}>
        {label(p)}
      </span>
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center p-[2cqmin]">{children}</div>;
}

const fontRounded = 'var(--font-rounded)';
const live = (p: FaceProps) => p.running || p.done;

/* ───────────────────────── Atomic bomb ───────────────────────── */

const FUSE: [Pt, Pt, Pt, Pt] = [
  [100, 50],
  [96, 22],
  [140, 34],
  [156, 10],
];

/** Radiation trefoil blade, centred on `deg`. */
function blade(cx: number, cy: number, r1: number, r2: number, deg: number) {
  const a = polar(cx, cy, r1, deg - 30);
  const b = polar(cx, cy, r2, deg - 30);
  const c = polar(cx, cy, r2, deg + 30);
  const d = polar(cx, cy, r1, deg + 30);
  return `M${pt(a)}L${pt(b)}A${r2},${r2} 0 0,1 ${pt(c)}L${pt(d)}A${r1},${r1} 0 0,0 ${pt(a)}Z`;
}

function BombFace(p: FaceProps) {
  const id = p.uid;
  const f = clamp01(p.frac);
  const fuse = cubicTo(...FUSE, Math.max(0.03, f));
  const whole = cubicTo(...FUSE, 1).d;
  const [sx, sy] = fuse.end;
  const led = p.warn ? '#ff2a2a' : '#ff5a36';
  return (
    <svg viewBox="0 0 200 200" className={svgCls} role="img" aria-label={label(p)}>
      <defs>
        <radialGradient id={`${id}-steel`} cx="34%" cy="28%" r="78%">
          <stop offset="0" stopColor="#8fa3ad" />
          <stop offset=".4" stopColor="#47575f" />
          <stop offset=".8" stopColor="#222a2f" />
          <stop offset="1" stopColor="#12171a" />
        </radialGradient>
        <linearGradient id={`${id}-cap`} x1="0" x2="1">
          <stop offset="0" stopColor="#6c7a82" />
          <stop offset=".4" stopColor="#d5dde1" />
          <stop offset="1" stopColor="#4f5b62" />
        </linearGradient>
        <pattern id={`${id}-haz`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" fill="#ffd23f" />
          <rect width="6" height="12" fill="#1b1b1b" />
        </pattern>
        <clipPath id={`${id}-body`}>
          <circle cx="100" cy="124" r="64" />
        </clipPath>
        <radialGradient id={`${id}-spark`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".3" stopColor="#ffe66d" />
          <stop offset=".65" stopColor="#ff9f1c" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff6b00" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="1.8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="100" cy="193" rx="56" ry="5.5" fill="#000" opacity=".16" />
      <g className={cn(p.warn && p.running && 'tb-jitter')}>
        {/* fuse: burnt trail, then the rope that is left */}
        <path d={whole} fill="none" stroke={INK} strokeOpacity=".14" strokeWidth="4" strokeDasharray="1.5 5" strokeLinecap="round" />
        <path d={fuse.d} fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <path d={fuse.d} fill="none" stroke="#d9a066" strokeWidth="4.5" strokeLinecap="round" />
        <path d={fuse.d} fill="none" stroke="#8c5a2b" strokeWidth="4.5" strokeDasharray="2.5 3" />
        {/* cap */}
        <rect x="85" y="46" width="30" height="17" rx="4" fill={`url(#${id}-cap)`} stroke={INK} strokeWidth="3.5" />
        <path d="M92 47 V62 M100 47 V62 M108 47 V62" stroke={INK} strokeOpacity=".35" strokeWidth="1.6" />
        {/* body */}
        <circle cx="100" cy="124" r="64" fill={`url(#${id}-steel)`} />
        <g clipPath={`url(#${id}-body)`}>
          <rect x="30" y="166" width="140" height="13" fill={`url(#${id}-haz)`} />
          <path d="M30 166 H170 M30 179 H170" stroke={INK} strokeWidth="2.5" />
          {Array.from({ length: 9 }, (_, i) => (
            <circle key={i} cx={52 + i * 12} cy="159" r="1.8" fill="#c9d3d8" stroke={INK} strokeWidth=".8" />
          ))}
          <ellipse cx="100" cy="190" rx="70" ry="16" fill="#000" opacity=".22" />
        </g>
        <circle cx="100" cy="124" r="64" fill="none" stroke={INK} strokeWidth="5" />
        <ellipse cx="68" cy="88" rx="20" ry="10" fill="#fff" opacity=".2" transform="rotate(-38 68 88)" />
        <circle cx="56" cy="104" r="3" fill="#fff" opacity=".3" />
        {/* radiation sticker */}
        <circle cx="100" cy="87" r="17" fill="#ffd23f" stroke={INK} strokeWidth="3" />
        {[-60, 60, 180].map((a) => (
          <path key={a} d={blade(100, 87, 4.6, 13.5, a)} fill="#1b1b1b" />
        ))}
        <circle cx="100" cy="87" r="3" fill="#1b1b1b" />
        {/* LED display */}
        <rect x="44" y="110" width="112" height="40" rx="9" fill="#2a2f33" stroke={INK} strokeWidth="3.5" />
        <rect x="50" y="115" width="100" height="30" rx="5" fill="#160606" />
        <circle cx="48.5" cy="114" r="1.4" fill="#9aa5ab" />
        <circle cx="151.5" cy="114" r="1.4" fill="#9aa5ab" />
        <circle cx="48.5" cy="146" r="1.4" fill="#9aa5ab" />
        <circle cx="151.5" cy="146" r="1.4" fill="#9aa5ab" />
        <text x="100" y="131" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 29, fontWeight: 800, fill: led, opacity: 0.1 }}>
          88:88
        </text>
        <g filter={`url(#${id}-glow)`}>
          <text
            x="100"
            y="131"
            textAnchor="middle"
            dominantBaseline="central"
            className={cn('tabular-nums', p.warn && 'tf-pulse')}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 29, fontWeight: 800, fill: led }}
          >
            {label(p)}
          </text>
        </g>
        <rect x="52" y="117" width="96" height="6" rx="3" fill="#fff" opacity=".06" />
      </g>
      {/* spark at the end of the fuse */}
      <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
        {p.running && (
          <>
            <circle className="tb-smoke" cx="2" cy="-6" r="5" fill="#b8bec4" style={{ animationDelay: '.2s' }} />
            <circle className="tb-smoke" cx="-2" cy="-4" r="4" fill="#cdd2d6" style={{ animationDelay: '.9s' }} />
          </>
        )}
        <circle r={p.running ? 12 : 8} fill={`url(#${id}-spark)`} opacity={p.running ? 1 : 0.75} />
        <g className={cn(p.running && 'tb-spark')}>
          <polygon points={burst(0, 0, 9, 3.4, 8)} fill="#fff3b0" stroke="#ff9f1c" strokeWidth="1" strokeLinejoin="round" />
        </g>
        {p.running && (
          <g className="tb-sparkle">
            {[20, 85, 150, 215, 280, 330].map((a) => {
              const [x1, y1] = polar(0, 0, 9, a);
              const [x2, y2] = polar(0, 0, 15, a);
              return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd166" strokeWidth="1.8" strokeLinecap="round" />;
            })}
          </g>
        )}
      </g>
    </svg>
  );
}

/** Puffs of the mushroom cloud's cap: [x, y, r]. */
const CLOUD_CAP: [number, number, number][] = [
  [100, 64, 34],
  [70, 74, 24],
  [130, 74, 24],
  [82, 48, 22],
  [118, 48, 22],
  [100, 36, 21],
  [56, 88, 15],
  [144, 88, 15],
  [80, 94, 16],
  [120, 94, 16],
];
const CLOUD_RING: [number, number, number][] = [
  [80, 128, 9],
  [92, 124, 10],
  [108, 124, 10],
  [120, 128, 9],
];
const DUST: [number, number, number][] = [
  [24, 156, 11],
  [42, 150, 14],
  [62, 152, 12],
  [80, 156, 9],
  [120, 156, 9],
  [138, 152, 12],
  [158, 150, 14],
  [176, 156, 11],
];

function Kaboom(p: FaceProps) {
  const id = p.uid;
  return (
    <svg viewBox="0 0 200 200" className={cn(svgCls, 'overflow-visible')} role="img" aria-label={UP}>
      <defs>
        <radialGradient id={`${id}-fire`} gradientUnits="userSpaceOnUse" cx="100" cy="62" r="66">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset=".22" stopColor="#ffe066" />
          <stop offset=".48" stopColor="#ff9f1c" />
          <stop offset=".74" stopColor="#e85d04" />
          <stop offset="1" stopColor="#7b4b6b" />
        </radialGradient>
        <linearGradient id={`${id}-stem`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb703" />
          <stop offset=".45" stopColor="#f48c06" />
          <stop offset="1" stopColor="#6f4e37" />
        </linearGradient>
        <radialGradient id={`${id}-dust`} cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#efe6dc" />
          <stop offset="1" stopColor="#a8998c" />
        </radialGradient>
        <radialGradient id={`${id}-sky`}>
          <stop offset="0" stopColor="#ffd166" stopOpacity=".7" />
          <stop offset="1" stopColor="#ffd166" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-ground`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a5a43" />
          <stop offset="1" stopColor="#4a3426" />
        </linearGradient>
      </defs>
      <g className="tb-quake">
        <circle cx="100" cy="76" r="98" fill={`url(#${id}-sky)`} />
        <ellipse cx="100" cy="162" rx="96" ry="12" fill={`url(#${id}-ground)`} stroke={INK} strokeWidth="3" />
        <ellipse className="tb-wave" cx="100" cy="160" rx="92" ry="15" fill="none" stroke="#ffd166" strokeWidth="3.5" opacity="0" />
        <g className="tb-rise">
          <g className="tb-billow">
            <path d="M86 162 C92 140 90 116 94 96 L106 96 C110 116 108 140 114 162 Z" fill={`url(#${id}-stem)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M97 100 C96 120 97 140 94 156" stroke="#fff3b0" strokeOpacity=".55" strokeWidth="3" fill="none" strokeLinecap="round" />
            <Puffs c={CLOUD_RING} fill={`url(#${id}-dust)`} />
            <Puffs c={CLOUD_CAP} fill={`url(#${id}-fire)`} />
            <ellipse cx="100" cy="98" rx="42" ry="7" fill="#5a2a4a" opacity=".22" />
            <ellipse cx="96" cy="54" rx="18" ry="11" fill="#fffbe0" opacity=".75" />
            <circle cx="78" cy="58" r="4" fill="#fff" opacity=".5" />
          </g>
        </g>
        <g className="tb-dust">
          <Puffs c={DUST} fill={`url(#${id}-dust)`} />
        </g>
        <g className="tb-pop">
          <polygon points={burst(36, 38, 28, 18, 11)} fill="#ffd23f" stroke={INK} strokeWidth="3" strokeLinejoin="round" transform="rotate(-12 36 38)" />
          <text x="36" y="39" textAnchor="middle" dominantBaseline="central" transform="rotate(-12 36 38)" style={{ fontFamily: fontRounded, fontSize: 14, fontWeight: 900, fill: '#e63946', stroke: INK, strokeWidth: 1.2, paintOrder: 'stroke' }}>
            BOOM!
          </text>
        </g>
        <text
          x="100"
          y="185"
          textAnchor="middle"
          dominantBaseline="central"
          className="tf-pulse"
          style={{ fontFamily: fontRounded, fontSize: 20, fontWeight: 900, fill: '#e63946', stroke: '#fff', strokeWidth: 5, paintOrder: 'stroke', strokeLinejoin: 'round' }}
        >
          {UP}
        </text>
      </g>
      <rect className="tb-flash" x="-20" y="-20" width="240" height="240" fill="#fffbe6" opacity="0" pointerEvents="none" />
    </svg>
  );
}

function Bomb(p: FaceProps) {
  return <Centered>{p.done ? Kaboom(p) : BombFace(p)}</Centered>;
}

/* ───────────────────────── Egg → fried egg ───────────────────────── */

const EGG = 'M96 40 C122 40 134 78 134 104 C134 130 117 146 96 146 C75 146 58 130 58 104 C58 78 70 40 96 40 Z';
const WHITE = blob(96, 151, 54, 25, [1, 0.9, 1.06, 0.94, 1.08, 0.9, 1.03, 0.93, 1.07, 0.96, 1.02]);
const LACE = blob(96, 151.5, 57, 26.5, [1.02, 0.92, 1.05, 0.96, 1.07, 0.92, 1.04, 0.95, 1.06, 0.97, 1.01]);
const FLAMES = [66, 81, 96, 111, 126];

function Egg(p: FaceProps) {
  const id = p.uid;
  const f = clamp01(p.frac);
  const heat = p.done ? 1 : 1 - f;
  const worried = !p.done && (p.warn || f < 0.25);
  const live = p.running || p.done;
  return (
    <Stack p={p} color={p.warn || p.done ? '#e63946' : undefined}>
      <svg viewBox="0 0 200 200" className={cn(svgCls, 'overflow-visible')} role="img" aria-label={label(p)}>
        <defs>
          <radialGradient id={`${id}-shell`} cx="38%" cy="28%" r="78%">
            <stop offset="0" stopColor="#fffefa" />
            <stop offset=".55" stopColor="#fbf0dc" />
            <stop offset="1" stopColor="#e2c69b" />
          </radialGradient>
          <radialGradient id={`${id}-pan`} cx="50%" cy="38%" r="70%">
            <stop offset="0" stopColor="#5d6472" />
            <stop offset=".6" stopColor="#2c3039" />
            <stop offset="1" stopColor="#16181d" />
          </radialGradient>
          <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9aa3b2" />
            <stop offset="1" stopColor="#3a3f4b" />
          </linearGradient>
          <linearGradient id={`${id}-wood`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c07a3c" />
            <stop offset="1" stopColor="#6f3f17" />
          </linearGradient>
          <radialGradient id={`${id}-flame`} cx="50%" cy="85%" r="85%">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset=".3" stopColor="#ffd166" />
            <stop offset=".65" stopColor="#fb5607" />
            <stop offset="1" stopColor="#c1121f" />
          </radialGradient>
          <radialGradient id={`${id}-heat`}>
            <stop offset="0" stopColor="#ff7b00" stopOpacity=".38" />
            <stop offset=".7" stopColor="#ff5400" stopOpacity=".12" />
            <stop offset="1" stopColor="#ff5400" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-white`} cx="45%" cy="40%" r="65%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".75" stopColor="#faf7f0" />
            <stop offset="1" stopColor="#e9dfcc" />
          </radialGradient>
          <radialGradient id={`${id}-yolk`} cx="38%" cy="32%" r="75%">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset=".35" stopColor="#ffc300" />
            <stop offset="1" stopColor="#e07a00" />
          </radialGradient>
        </defs>

        {/* burner and flames: they grow as time runs out */}
        {FLAMES.map((x, i) => {
          const h = 7 + 22 * heat * (i % 2 ? 0.85 : 1);
          const w = 6.5;
          return (
            <g key={x} transform={`translate(${x} 194)`}>
              <path className={cn(live && 'tb-flicker')} style={{ animationDelay: `${i * 0.07}s` }} d={`M0 0 C${-w} 0 ${-w * 0.9} ${-h * 0.55} 0 ${-h} C${w * 0.9} ${-h * 0.55} ${w} 0 0 0 Z`} fill={`url(#${id}-flame)`} stroke="#c1121f" strokeOpacity=".5" strokeWidth=".8" />
            </g>
          );
        })}
        <rect x="56" y="192" width="80" height="7" rx="3.5" fill="#5a5f6b" stroke={INK} strokeWidth="2.5" />

        <g transform="translate(0 -12)">

        {/* pan */}
        <path d="M160 146 L194 134" stroke={INK} strokeWidth="14" strokeLinecap="round" />
        <path d="M160 146 L194 134" stroke={`url(#${id}-wood)`} strokeWidth="8.5" strokeLinecap="round" />
        <circle cx="187" cy="136.5" r="2" fill={INK} />
        <ellipse cx="96" cy="154" rx="72" ry="29" fill={`url(#${id}-rim)`} stroke={INK} strokeWidth="4" />
        <ellipse cx="96" cy="151" rx="62" ry="22.5" fill={`url(#${id}-pan)`} />
        <ellipse cx="96" cy="151" rx="62" ry="22.5" fill={`url(#${id}-heat)`} opacity={heat} />
        <ellipse cx="76" cy="144" rx="24" ry="6" fill="#fff" opacity=".12" />

        {!p.done && (
          <>
            <ellipse cx="96" cy="150" rx="30" ry="7" fill="#000" opacity=".3" />
            <g className={cn(p.running && (p.warn ? 'tb-jitter' : 'tf-bob'))}>
              <path d={EGG} fill={`url(#${id}-shell)`} stroke={INK} strokeWidth="4" />
              <path d="M70 80 C67 92 67 104 70 114" stroke="#fff" strokeOpacity=".8" strokeWidth="5" fill="none" strokeLinecap="round" />
              {/* cracks appear as the pan heats up */}
              {f < 0.5 && <path d="M114 50 l4 9 l-6 6 l7 8 l-3 5" fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />}
              {f < 0.25 && <path d="M62 86 l9 3 l-3 7 l8 4 l-2 6" fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />}
              {f < 0.1 && <path d="M92 41 l3 9 l-5 6 l6 6 l-2 5 M128 96 l-7 2 l3 7 l-6 3" fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />}
              {/* face */}
              <ellipse cx="74" cy="112" rx="6.5" ry="3.8" fill="#ff8fa3" opacity=".55" />
              <ellipse cx="118" cy="112" rx="6.5" ry="3.8" fill="#ff8fa3" opacity=".55" />
              <g className={cn(live && 'tb-blink')}>
                <ellipse cx="84" cy="98" rx="4.4" ry="6.4" fill={INK} />
                <ellipse cx="108" cy="98" rx="4.4" ry="6.4" fill={INK} />
                <circle cx="82.6" cy="95.6" r="1.6" fill="#fff" />
                <circle cx="106.6" cy="95.6" r="1.6" fill="#fff" />
              </g>
              {worried ? (
                <>
                  <path d="M76 89 L89 84 M116 89 L103 84" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
                  <ellipse cx="96" cy="115" rx="4.2" ry="5.2" fill={INK} />
                  <path className={cn(p.running && 'tb-drip')} d="M130 70 C126 77 126 82 130 82 C134 82 134 77 130 70 Z" fill="#9bd8ff" stroke={INK} strokeWidth="1.6" />
                </>
              ) : (
                <path d="M87 111 Q96 120 105 111" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
              )}
            </g>
          </>
        )}

        {p.done && (
          <>
            {/* shell halves fly away */}
            <path className="tb-shell-l" d="M58 104 C58 78 70 40 96 40 L92 52 L98 62 L90 72 L96 82 L88 92 L94 104 Z" fill={`url(#${id}-shell)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" opacity="0" />
            <path className="tb-shell-r" d="M96 40 C122 40 134 78 134 104 L94 104 L100 94 L92 84 L100 74 L94 64 L102 54 Z" fill={`url(#${id}-shell)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" opacity="0" />
            <g className="tb-splat">
              <path d={LACE} fill="#e7bf86" opacity=".75" />
              <path d={WHITE} fill={`url(#${id}-white)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <ellipse cx="70" cy="146" rx="10" ry="3" fill="#fff" opacity=".9" />
              <ellipse cx="99" cy="147" rx="18" ry="12.5" fill="#000" opacity=".1" />
              <ellipse cx="98" cy="145" rx="17" ry="12" fill={`url(#${id}-yolk)`} stroke={INK} strokeWidth="2.6" />
              <ellipse cx="92" cy="140" rx="5" ry="2.8" fill="#fff" opacity=".75" transform="rotate(-18 92 140)" />
              <path d="M90.5 146 q3 -3.5 6 0 M100 146 q3 -3.5 6 0" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <path d="M95 150.5 q3 3 6 0" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
              <ellipse cx="88" cy="150" rx="2.6" ry="1.5" fill="#ff8fa3" opacity=".7" />
              <ellipse cx="108" cy="150" rx="2.6" ry="1.5" fill="#ff8fa3" opacity=".7" />
            </g>
            {/* sizzle bubbles */}
            {[
              [44, 152, 0],
              [62, 166, 0.3],
              [140, 150, 0.15],
              [128, 166, 0.55],
              [52, 140, 0.7],
              [146, 160, 0.85],
            ].map(([x, y, d]) => (
              <circle key={`${x}-${y}`} className="tb-bubble" style={{ animationDelay: `${d}s` }} cx={x} cy={y} r="2.6" fill="none" stroke="#fffbe6" strokeWidth="1.4" />
            ))}
            {/* steam */}
            {[
              [72, 0],
              [96, 0.8],
              [120, 1.6],
            ].map(([x, d]) => (
              <path key={x} className="tb-steam" style={{ animationDelay: `${d}s` }} d={`M${x} 124 c-6 -7 6 -13 0 -20 c-6 -7 6 -13 0 -20`} fill="none" stroke="#c9ced6" strokeWidth="4" strokeLinecap="round" opacity=".55" />
            ))}
          </>
        )}
        </g>
      </svg>
    </Stack>
  );
}

/* ───────────────────────── Rocket ───────────────────────── */

const BULBS = 8;
const LAUNCH_SMOKE: [number, number, number][] = [
  [62, 170, 13],
  [80, 174, 15],
  [100, 172, 16],
  [120, 174, 15],
  [138, 170, 13],
  [50, 180, 10],
  [150, 180, 10],
];

function Rocket(p: FaceProps) {
  const id = p.uid;
  const f = clamp01(p.frac);
  const lit = p.done ? 0 : Math.ceil(f * BULBS - 0.001);
  const bulb = p.warn ? '#ff3b30' : f < 0.25 ? '#ffb703' : '#2dc653';
  const idleFlame = p.running && p.warn;
  return (
    <Stack p={p} color={p.warn || p.done ? '#e63946' : undefined}>
      <svg viewBox="0 0 200 200" className={cn(svgCls, 'overflow-hidden')} role="img" aria-label={label(p)}>
        <defs>
          <linearGradient id={`${id}-hull`} x1="0" x2="1">
            <stop offset="0" stopColor="#aab6c2" />
            <stop offset=".35" stopColor="#ffffff" />
            <stop offset=".7" stopColor="#e3e9ef" />
            <stop offset="1" stopColor="#8a97a5" />
          </linearGradient>
          <linearGradient id={`${id}-red`} x1="0" x2="1">
            <stop offset="0" stopColor="#b5172a" />
            <stop offset=".4" stopColor="#ff5d6c" />
            <stop offset="1" stopColor="#a4132a" />
          </linearGradient>
          <radialGradient id={`${id}-glass`} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#d7ecff" />
            <stop offset=".45" stopColor="#3a86ff" />
            <stop offset="1" stopColor="#1d3557" />
          </radialGradient>
          <radialGradient id={`${id}-fire`} cx="50%" cy="10%" r="95%">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset=".3" stopColor="#ffd166" />
            <stop offset=".65" stopColor="#fb5607" />
            <stop offset="1" stopColor="#c1121f" stopOpacity=".6" />
          </radialGradient>
          <radialGradient id={`${id}-smoke`} cx="40%" cy="30%" r="80%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#c7ccd3" />
          </radialGradient>
        </defs>
        {/* stars */}
        {[
          [160, 26, 3],
          [176, 62, 2.2],
          [150, 92, 1.8],
          [24, 24, 2.4],
        ].map(([x, y, r]) => (
          <path key={`${x}`} className={cn(live(p) && 'tf-twinkle')} d={`M${x} ${y - r * 2} Q${x} ${y} ${x + r * 2} ${y} Q${x} ${y} ${x} ${y + r * 2} Q${x} ${y} ${x - r * 2} ${y} Q${x} ${y} ${x} ${y - r * 2}Z`} fill="#ffd166" />
        ))}
        {/* launch tower with countdown lights */}
        <rect x="26" y="46" width="22" height="130" fill="none" stroke={INK} strokeWidth="3.5" />
        <path d={Array.from({ length: 8 }, (_, i) => `M26 ${46 + i * 16.25} L48 ${62.25 + i * 16.25} M48 ${46 + i * 16.25} L26 ${62.25 + i * 16.25}`).join(' ')} stroke={INK} strokeOpacity=".45" strokeWidth="1.6" />
        <rect x="22" y="40" width="30" height="8" rx="2" fill="#e63946" stroke={INK} strokeWidth="2.5" />
        {Array.from({ length: BULBS }, (_, i) => {
          const on = i < lit;
          const y = 166 - i * 15.5;
          return (
            <g key={i}>
              {on && <circle cx="37" cy={y} r="7" fill={bulb} opacity=".3" />}
              <circle cx="37" cy={y} r="4.6" fill={on ? bulb : '#4a4e69'} stroke={INK} strokeWidth="1.8" />
              {on && <circle cx="35.6" cy={y - 1.4} r="1.3" fill="#fff" opacity=".8" />}
            </g>
          );
        })}
        {!p.done && <rect x="48" y="96" width="44" height="6" rx="2" fill="#6c757d" stroke={INK} strokeWidth="2.5" />}
        {/* launch pad */}
        <path d="M56 182 L64 194 M164 182 L156 194" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <rect x="50" y="176" width="120" height="9" rx="3" fill="#6c757d" stroke={INK} strokeWidth="3" />
        {p.done && <rect className="tb-trail" x="104" y="-10" width="12" height="186" rx="6" fill="#e9ecef" opacity=".85" />}
        {/* the rocket */}
        <g className={cn(p.done && 'tb-launch', idleFlame && 'tb-jitter')} style={p.done ? { transform: 'translate(0,-270px)' } : undefined}>
          {(idleFlame || p.done) && (
            <g transform="translate(110 168)">
              <path className="tb-flicker" d={p.done ? 'M0 0 C-14 0 -12 26 0 46 C12 26 14 0 0 0 Z' : 'M0 0 C-9 0 -8 14 0 24 C8 14 9 0 0 0 Z'} fill={`url(#${id}-fire)`} stroke="#c1121f" strokeOpacity=".4" strokeWidth="1" />
            </g>
          )}
          <path d="M92 128 L74 164 L94 158 Z" fill={`url(#${id}-red)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M128 128 L146 164 L126 158 Z" fill={`url(#${id}-red)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M100 160 L104 172 L116 172 L120 160 Z" fill="#495057" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M110 22 C130 42 132 80 128 160 L92 160 C88 80 90 42 110 22 Z" fill={`url(#${id}-hull)`} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M110 22 C120 32 126 45 128.4 58 L91.6 58 C94 45 100 32 110 22 Z" fill={`url(#${id}-red)`} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M106 34 C103 42 101 50 100 56" stroke="#fff" strokeOpacity=".6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="110" cy="88" r="13.5" fill="#ced4da" stroke={INK} strokeWidth="3.5" />
          <circle cx="110" cy="88" r="9" fill={`url(#${id}-glass)`} stroke={INK} strokeWidth="2" />
          <path d="M104.5 85 A6 6 0 0 1 109 81.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x="91.5" y="122" width="37" height="7" fill={`url(#${id}-red)`} stroke={INK} strokeWidth="2" />
          <path d="M100 64 V150" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
          <path d="M126 70 C128 100 128 130 127 156" stroke="#000" strokeOpacity=".08" strokeWidth="5" fill="none" />
        </g>
        {/* smoke: a little while waiting, a big cloud on lift-off */}
        {idleFlame &&
          [
            [98, 0],
            [122, 0.5],
            [110, 1],
          ].map(([x, d]) => <circle key={x} className="tb-smoke" style={{ animationDelay: `${d}s` }} cx={x} cy="174" r="6" fill="#dee2e6" />)}
        {p.done && (
          <g className="tb-dust" style={{ transformOrigin: '100px 176px' }}>
            <Puffs c={LAUNCH_SMOKE} fill={`url(#${id}-smoke)`} />
          </g>
        )}
      </svg>
    </Stack>
  );
}
/* ───────────────────────── Balloon ───────────────────────── */

const BALLOON = 'M100 26 C134 26 152 54 150 86 C148 118 124 142 100 146 C76 142 52 118 50 86 C48 54 66 26 100 26 Z';
const CONFETTI = ['#ff4d6d', '#ffd23f', '#3a86ff', '#2dc653', '#9b5de5', '#ff9f1c'];
/** Deterministic scatter for confetti and shreds (no Math.random in render). */
const scatter = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i * 137.508 + seed) % 360) * (Math.PI / 180);
    const d = 34 + ((i * 53 + seed) % 46);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.9, rot: (i * 71) % 180, c: CONFETTI[i % CONFETTI.length]! };
  });
const BITS = scatter(28, 11);
const SHREDS = scatter(7, 40);

function Balloon(p: FaceProps) {
  const id = p.uid;
  const f = clamp01(p.frac);
  const s = 0.52 + 0.48 * (1 - f);
  const tense = !p.done && (p.warn || f < 0.15);
  return (
    <Stack p={p} color={p.warn || p.done ? '#e63946' : undefined}>
      <svg viewBox="0 0 200 200" className={cn(svgCls, 'overflow-visible')} role="img" aria-label={label(p)}>
        <defs>
          <radialGradient id={`${id}-rubber`} cx="34%" cy="28%" r="80%">
            <stop offset="0" stopColor="#ffb3c4" />
            <stop offset=".3" stopColor="#ff4d6d" />
            <stop offset=".8" stopColor="#c9184a" />
            <stop offset="1" stopColor="#8a0f33" />
          </radialGradient>
        </defs>
        {!p.done && (
          <>
            <path d={`M100 ${150 + 0} C90 164 110 174 100 186 C94 193 102 197 100 200`} fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            <g transform={`translate(100 150) scale(${s.toFixed(3)}) translate(-100 -150)`} style={{ transition: 'transform .3s linear' }}>
              <g className={cn(p.running && tense && 'tb-wobble')}>
                <path d={BALLOON} fill={`url(#${id}-rubber)`} stroke={INK} strokeWidth={4 / s} />
                <path d="M94 144 L106 144 L109 153 L91 153 Z" fill="#c9184a" stroke={INK} strokeWidth={3 / s} strokeLinejoin="round" />
                <ellipse cx="76" cy="62" rx="12" ry="20" fill="#fff" opacity=".5" transform="rotate(32 76 62)" />
                <circle cx="70" cy="92" r="4" fill="#fff" opacity=".45" />
                <path d="M120 40 C134 50 140 66 140 82" stroke="#fff" strokeOpacity=".22" strokeWidth="5" fill="none" strokeLinecap="round" />
              </g>
            </g>
            {tense && (
              <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" className={cn(p.running && 'tf-pulse')}>
                <path d="M30 60 L18 54 M26 82 L12 82 M30 104 L18 110 M170 60 L182 54 M174 82 L188 82 M170 104 L182 110" />
              </g>
            )}
          </>
        )}
        {p.done && (
          <>
            {SHREDS.map((b, i) => (
              <g key={`s${i}`} transform={`translate(${(100 + b.x * 0.8).toFixed(1)} ${(90 + b.y * 0.8).toFixed(1)})`}>
                <path className="tb-fly" style={vars({ '--fx': `${(-b.x * 0.8).toFixed(1)}px`, '--fy': `${(-b.y * 0.8).toFixed(1)}px`, '--r': `${b.rot}deg` })} d="M-6 -3 L4 -6 L7 2 L-2 6 L-7 3 Z" fill="#e5383b" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" transform={`rotate(${b.rot})`} />
              </g>
            ))}
            {BITS.map((b, i) => (
              <g key={`c${i}`} transform={`translate(${(100 + b.x * 1.6).toFixed(1)} ${(96 + b.y * 1.5).toFixed(1)})`}>
                {i % 3 ? (
                  <rect className="tb-fly" style={vars({ '--fx': `${(-b.x * 1.6).toFixed(1)}px`, '--fy': `${(-b.y * 1.5 - 6).toFixed(1)}px`, '--r': `${b.rot * 2}deg` })} x="-3" y="-1.8" width="6" height="3.6" rx=".8" fill={b.c} transform={`rotate(${b.rot})`} />
                ) : (
                  <circle className="tb-fly" style={vars({ '--fx': `${(-b.x * 1.6).toFixed(1)}px`, '--fy': `${(-b.y * 1.5 - 6).toFixed(1)}px`, '--r': '0deg' })} r="2.4" fill={b.c} />
                )}
              </g>
            ))}
            <g className="tb-pop">
              <polygon points={burst(100, 90, 50, 30, 12)} fill="#ffd23f" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
              <polygon points={burst(100, 90, 36, 24, 12)} fill="#fff3b0" />
              <text x="100" y="92" textAnchor="middle" dominantBaseline="central" transform="rotate(-8 100 90)" style={{ fontFamily: fontRounded, fontSize: 28, fontWeight: 900, fill: '#e63946', stroke: INK, strokeWidth: 2, paintOrder: 'stroke' }}>
                POP!
              </text>
            </g>
            <path d="M100 170 C94 176 104 184 98 192 C95 196 100 198 100 200" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M96 166 L104 166 L106 172 L94 172 Z" fill="#c9184a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </Stack>
  );
}

/* ───────────────────────── Popcorn ───────────────────────── */

/** Where each popped kernel lands, bottom row first. */
const KERNELS: Pt[] = [
  [64, 100],
  [136, 100],
  [82, 98],
  [118, 98],
  [100, 97],
  [72, 84],
  [128, 84],
  [91, 82],
  [109, 82],
  [82, 67],
  [118, 67],
  [100, 65],
  [91, 50],
  [109, 50],
  [100, 35],
];
const SPILL: Pt[] = [
  [38, 182],
  [56, 190],
  [150, 186],
  [166, 178],
  [30, 160],
  [172, 156],
];

function Kernel({ x, y, i }: { x: number; y: number; i: number }) {
  const r = (i * 47) % 360;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <Puffs
        c={[
          [-6.5, 1.3, 7.8],
          [5.2, -1.3, 8.3],
          [0, -7.2, 7.3],
          [1.3, 5.9, 7],
        ]}
        fill="#fff8e7"
        sw={1.8}
      />
      <circle cx="3" cy="-2.6" r="2.8" fill="#ffd166" opacity=".9" />
      <circle cx="-4" cy="3" r="1.8" fill="#ffd166" opacity=".7" />
      <path d="M-7 -2 q2 -3 5 -2" stroke="#e9c46a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Popcorn(p: FaceProps) {
  const id = p.uid;
  const f = clamp01(p.frac);
  const shown = p.done ? KERNELS.length : Math.round((1 - f) * KERNELS.length);
  const stripes = 8;
  const top = (k: number) => 56 + (88 * k) / stripes;
  const bot = (k: number) => 68 + (64 * k) / stripes;
  return (
    <Stack p={p} color={p.warn || p.done ? '#e63946' : undefined}>
      <svg viewBox="0 0 200 200" className={cn(svgCls, 'overflow-visible')} role="img" aria-label={label(p)}>
        <defs>
          <clipPath id={`${id}-tub`}>
            <path d="M56 106 L144 106 L132 190 L68 190 Z" />
          </clipPath>
          <linearGradient id={`${id}-shade`} x1="0" x2="1">
            <stop offset="0" stopColor="#000" stopOpacity=".12" />
            <stop offset=".3" stopColor="#fff" stopOpacity=".18" />
            <stop offset=".7" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".28" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="193" rx="46" ry="5" fill="#000" opacity=".15" />
        <g className={cn(p.done && 'tf-shake')}>
          {KERNELS.slice(0, shown).map(([x, y], i) => (
            <g key={i} className={cn(live(p) && 'tb-popin')}>
              <g className={cn(p.warn && p.running && i % 3 === 0 && 'tb-hop')} style={{ animationDelay: `${(i % 4) * 0.12}s` }}>
                <Kernel x={x} y={y} i={i} />
              </g>
            </g>
          ))}
          {/* tub */}
          <g clipPath={`url(#${id}-tub)`}>
            {Array.from({ length: stripes }, (_, k) => (
              <path key={k} d={`M${top(k)} 104 L${top(k + 1)} 104 L${bot(k + 1)} 192 L${bot(k)} 192 Z`} fill={k % 2 ? '#fffaf2' : '#e63946'} />
            ))}
            <rect x="50" y="100" width="100" height="94" fill={`url(#${id}-shade)`} />
          </g>
          <path d="M56 106 L144 106 L132 190 L68 190 Z" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <rect x="51" y="100" width="98" height="11" rx="4" fill="#fffaf2" stroke={INK} strokeWidth="3.5" />
          <path d="M57 103 H143" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <circle cx="100" cy="148" r="19" fill="#ffd23f" stroke={INK} strokeWidth="3" />
          <circle cx="100" cy="148" r="14" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" strokeDasharray="2 2.5" />
          <text x="100" y="149" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: fontRounded, fontSize: 12.5, fontWeight: 900, fill: '#e63946' }}>
            POP
          </text>
        </g>
        {p.done &&
          SPILL.map(([x, y], i) => (
            <g key={`sp${i}`} transform={`translate(${x} ${y})`}>
              <g className="tb-fly" style={vars({ '--fx': `${(100 - x).toFixed(0)}px`, '--fy': `${(80 - y).toFixed(0)}px`, '--r': `${i * 60}deg` })}>
                <Kernel x={0} y={0} i={i + 3} />
              </g>
            </g>
          ))}
      </svg>
    </Stack>
  );
}

export const THEMED_FACES = {
  bomb: Bomb,
  egg: Egg,
  rocket: Rocket,
  balloon: Balloon,
  popcorn: Popcorn,
} satisfies Record<string, (p: FaceProps) => ReactNode>;
