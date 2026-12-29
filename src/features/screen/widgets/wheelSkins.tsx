import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Extra skins for the Class Screen wheel ("Wheel" widget). The classic wheel
 * stays in Random.tsx exactly as it was; these are new, original designs drawn
 * in SVG/CSS so they scale to any widget size and read from the back of a
 * classroom:
 *  - Casino: wooden bowl, red/black pockets, gold frets and an ivory ball that
 *    spins the other way and drops into the winning pocket.
 *  - Game show: chasing light bulbs, gold pegs and a flapper that clicks.
 *  - Neon: glowing tubes on a night-sky disc.
 *  - Pizza: every slice is a real slice, with toppings.
 *  - Pirate helm: a ship's wheel with spokes, brass band and rivets.
 *  - Slot machine: names on a 3D reel, a lever and a marquee.
 */
export type WheelSkin = 'classic' | 'casino' | 'gameshow' | 'neon' | 'pizza' | 'pirate' | 'slot';

export const WHEEL_SKINS: { value: WheelSkin; label: string }[] = [
  { value: 'classic', label: 'Classic' },
  { value: 'casino', label: 'Casino' },
  { value: 'gameshow', label: 'Game show' },
  { value: 'neon', label: 'Neon' },
  { value: 'pizza', label: 'Pizza' },
  { value: 'pirate', label: 'Pirate helm' },
  { value: 'slot', label: 'Slot machine' },
];

export interface SkinProps {
  names: string[];
  /** Cumulative rotation of the wheel, degrees. */
  rot: number;
  spinning: boolean;
  /** Index of the name the current/last spin lands on. */
  pick: number | null;
  /** Grows by one on every spin (restarts the spin animations). */
  seq: number;
  /** Unique prefix for SVG ids. */
  uid: string;
}

/** Same length and easing as the classic wheel (the result shows at 4.3 s). */
export const SPIN_MS = 4200;
const SPIN = `transform ${SPIN_MS / 1000}s cubic-bezier(.12,.67,.1,1)`;
/** When the wheel "ticks" while slowing down (sound + flapper), ms. */
export const TICK_TIMES = [0, 150, 320, 520, 760, 1050, 1400, 1850, 2400, 3050, 3700];

const norm = (d: number) => ((d % 360) + 360) % 360;
/** Point at radius r and angle d (degrees, 0 = top, clockwise) around (50,50). */
const pt = (r: number, d: number) => {
  const t = ((d - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(t)).toFixed(3)},${(50 + r * Math.sin(t)).toFixed(3)}`;
};
/** One slice (or ring segment) from angle d0 to d1, between radii r0 and r1. */
function arc(d0: number, d1: number, r1: number, r0 = 0) {
  if (d1 - d0 >= 359.99) {
    const outer = `M${pt(r1, 0)}A${r1},${r1} 0 1,1 ${pt(r1, 180)}A${r1},${r1} 0 1,1 ${pt(r1, 0)}Z`;
    return r0 > 0 ? `${outer}M${pt(r0, 0)}A${r0},${r0} 0 1,0 ${pt(r0, 180)}A${r0},${r0} 0 1,0 ${pt(r0, 0)}Z` : outer;
  }
  const large = d1 - d0 > 180 ? 1 : 0;
  if (r0 <= 0) return `M50,50L${pt(r1, d0)}A${r1},${r1} 0 ${large},1 ${pt(r1, d1)}Z`;
  return `M${pt(r0, d0)}L${pt(r1, d0)}A${r1},${r1} 0 ${large},1 ${pt(r1, d1)}L${pt(r0, d1)}A${r0},${r0} 0 ${large},0 ${pt(r0, d0)}Z`;
}
const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const fontSize = (n: number) => (n <= 6 ? 7 : n <= 12 ? 5.6 : n <= 20 ? 4.2 : n <= 32 ? 3.2 : 2.4);
/** Small deterministic random numbers (toppings stay put between renders). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Rotating part of a wheel: same motion as the classic wheel. */
const spinStyle = (rot: number, spinning: boolean): CSSProperties => ({ transform: `rotate(${rot}deg)`, transformOrigin: '50px 50px', transition: spinning ? SPIN : 'none' });

/** Names written along each slice, ending at radius r. */
function Labels({
  names,
  r,
  scale = 1,
  fill,
  stroke,
  strokeWidth = 0.4,
  className,
  family,
}: {
  names: string[];
  r: number;
  scale?: number;
  fill: string | ((i: number) => string);
  stroke: string | ((i: number) => string);
  strokeWidth?: number;
  className?: string;
  family?: string;
}) {
  const n = names.length;
  const a = 360 / n;
  const fs = fontSize(n) * scale;
  const maxChars = n <= 12 ? 14 : 12;
  return (
    <g className={className} style={family ? { fontFamily: family } : undefined}>
      {names.map((name, i) => (
        <text
          key={i}
          x="50"
          y="50"
          transform={`rotate(${(i + 0.5) * a - 90} 50 50) translate(${r} 0)`}
          textAnchor="end"
          dominantBaseline="central"
          fill={typeof fill === 'function' ? fill(i) : fill}
          fontSize={fs}
          fontWeight="800"
          style={{ paintOrder: 'stroke', stroke: typeof stroke === 'function' ? stroke(i) : stroke, strokeWidth, strokeLinejoin: 'round' }}
        >
          {short(name, maxChars)}
        </text>
      ))}
    </g>
  );
}

const Frame = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('relative aspect-square h-full max-h-full max-w-full', className)}>{children}</div>
);

// ─── Casino ──────────────────────────────────────────────────────────────

function Casino({ names, rot, spinning, pick, seq, uid }: SkinProps) {
  const n = names.length;
  const a = 360 / n;
  const RED = '#b3121f';
  const BLACK = '#17171b';
  const GREEN = '#0d7a3d';
  const col = (i: number) => (n === 1 || (n % 2 === 1 && i === n - 1) ? GREEN : i % 2 ? BLACK : RED);
  /** Where the centre of pocket i is (absolute angle, 0 = top). */
  const centre = (i: number) => norm(rot + (i + 0.5) * a);
  const [ball, setBall] = useState(() => centre(0));
  const lastSeq = useRef(seq);
  // A new spin: the ball runs seven turns the other way and ends on the winning pocket.
  useLayoutEffect(() => {
    if (seq === lastSeq.current) return;
    lastSeq.current = seq;
    if (pick === null || pick >= n) return;
    const t = centre(pick);
    setBall((b) => b - 360 * 7 - norm(b - t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq]);
  // The list changed while resting: keep the ball in a pocket.
  useLayoutEffect(() => {
    if (spinning) return;
    const t = centre(pick !== null && pick < n ? pick : 0);
    setBall((b) => {
      const d = norm(t - b);
      return d < 0.01 || d > 359.99 ? b : b + (d > 180 ? d - 360 : d);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  const id = (s: string) => `${uid}cs${s}`;
  return (
    <Frame>
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_8px_18px_rgb(0_0_0/0.35)]">
        <defs>
          <radialGradient id={id('wood')} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#8a4a22" />
            <stop offset=".7" stopColor="#5b2b10" />
            <stop offset=".93" stopColor="#3b1a07" />
            <stop offset="1" stopColor="#24100a" />
          </radialGradient>
          <radialGradient id={id('track')} cx="50" cy="50" r="47.4" gradientUnits="userSpaceOnUse">
            <stop offset=".88" stopColor="#1c0c05" />
            <stop offset=".95" stopColor="#4a2612" />
            <stop offset="1" stopColor="#1a0a03" />
          </radialGradient>
          <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3b8" />
            <stop offset=".45" stopColor="#e1b345" />
            <stop offset="1" stopColor="#9c6e17" />
          </linearGradient>
          <radialGradient id={id('cone')} cx=".38" cy=".32" r=".75">
            <stop offset="0" stopColor="#fff6cf" />
            <stop offset=".5" stopColor="#d9a73b" />
            <stop offset="1" stopColor="#7d520f" />
          </radialGradient>
          <radialGradient id={id('ball')} cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".55" stopColor="#ece8dc" />
            <stop offset="1" stopColor="#9d988a" />
          </radialGradient>
          <radialGradient id={id('glare')} cx=".38" cy=".25" r=".6">
            <stop offset="0" stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* bowl and ball track */}
        <circle cx="50" cy="50" r="49.6" fill={`url(#${id('wood')})`} stroke="#140702" strokeWidth=".4" />
        <circle cx="50" cy="50" r="47.9" fill="none" stroke={`url(#${id('gold')})`} strokeWidth=".9" />
        <circle cx="50" cy="50" r="47.4" fill={`url(#${id('track')})`} />
        {Array.from({ length: 8 }, (_, k) => (
          <path key={k} transform={`rotate(${k * 45 + 22.5} 50 50)`} d="M50,2.6 L50.9,4 L50,5.4 L49.1,4 Z" fill={`url(#${id('gold')})`} />
        ))}
        {/* rotating wheel */}
        <g style={spinStyle(rot, spinning)}>
          {names.map((_, i) => (
            <g key={i}>
              <path d={arc(i * a, (i + 1) * a, 43, 38.6)} fill={col(i)} fillRule="evenodd" />
              <path d={arc(i * a, (i + 1) * a, 43, 38.6)} fill="#000" opacity=".28" fillRule="evenodd" />
              <path d={arc(i * a, (i + 1) * a, 38.6, 15)} fill={col(i)} fillRule="evenodd" />
            </g>
          ))}
          {n > 1 &&
            names.map((_, i) => (
              <line key={i} x1={pt(15, i * a).split(',')[0]} y1={pt(15, i * a).split(',')[1]} x2={pt(43, i * a).split(',')[0]} y2={pt(43, i * a).split(',')[1]} stroke={`url(#${id('gold')})`} strokeWidth={n > 40 ? 0.25 : 0.5} />
            ))}
          <circle cx="50" cy="50" r="43" fill="none" stroke={`url(#${id('gold')})`} strokeWidth=".7" />
          <circle cx="50" cy="50" r="38.6" fill="none" stroke={`url(#${id('gold')})`} strokeWidth=".45" />
          <Labels names={names} r={37.3} scale={0.86} fill="#fff" stroke="rgb(0 0 0 / .45)" strokeWidth={0.45} family="Georgia, 'Times New Roman', serif" />
          {/* cone and turret */}
          <circle cx="50" cy="50" r="15" fill={`url(#${id('wood')})`} stroke={`url(#${id('gold')})`} strokeWidth=".7" />
          <circle cx="50" cy="50" r="10" fill={`url(#${id('cone')})`} />
          {Array.from({ length: 4 }, (_, k) => (
            <g key={k} transform={`rotate(${k * 90 + 45} 50 50)`}>
              <rect x="49.25" y="37.6" width="1.5" height="12.4" rx=".6" fill={`url(#${id('cone')})`} stroke="#6b450c" strokeWidth=".2" />
              <circle cx="50" cy="37.6" r="1.6" fill={`url(#${id('cone')})`} stroke="#6b450c" strokeWidth=".2" />
            </g>
          ))}
          <circle cx="50" cy="50" r="3.1" fill={`url(#${id('cone')})`} stroke="#6b450c" strokeWidth=".25" />
        </g>
        {/* the ball: its own spin, the other way */}
        <g style={{ transform: `rotate(${ball}deg)`, transformOrigin: '50px 50px', transition: spinning ? `transform ${SPIN_MS / 1000}s cubic-bezier(.2,.55,.16,1)` : 'none' }}>
          <g key={seq} className={spinning ? 'cw-drop' : undefined}>
            <ellipse cx="50.5" cy="9.8" rx="1.9" ry="1.2" fill="#000" opacity=".35" />
            <circle cx="50" cy="9.3" r="1.85" fill={`url(#${id('ball')})`} />
          </g>
        </g>
        <circle cx="50" cy="50" r="49" fill={`url(#${id('glare')})`} pointerEvents="none" />
      </svg>
    </Frame>
  );
}

// ─── Game show ───────────────────────────────────────────────────────────

const SHOW = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#9b5de5', '#06d6a0', '#ff6b9a', '#3a86ff', '#fb5607'];
const pick10 = (pal: string[], n: number, i: number) => (n > 1 && i === n - 1 && (n - 1) % pal.length === 0 ? pal[Math.floor(pal.length / 2)]! : pal[i % pal.length]!);

function Bulbs({ count, r, spinning, color = '#fff3b0', size = 1.55 }: { count: number; r: number; spinning: boolean; color?: string; size?: number }) {
  return (
    <g className={cn('cw-bulbs', spinning && 'cw-fast')}>
      {Array.from({ length: count }, (_, k) => {
        const [x, y] = pt(r, (k * 360) / count).split(',').map(Number) as [number, number];
        return (
          <g key={k} className="cw-bulb" style={{ animationDelay: `calc(var(--cw-p) * ${(-k / count).toFixed(3)})` }}>
            <circle cx={x} cy={y} r={size * 1.8} fill="#ffd34d" opacity=".28" />
            <circle cx={x} cy={y} r={size} fill={color} />
            <circle cx={x - size * 0.3} cy={y - size * 0.3} r={size * 0.35} fill="#fff" />
          </g>
        );
      })}
    </g>
  );
}

function GameShow({ names, rot, spinning, seq, uid }: SkinProps) {
  const n = names.length;
  const a = 360 / n;
  const id = (s: string) => `${uid}gs${s}`;
  return (
    <Frame>
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_8px_18px_rgb(0_0_0/0.3)]">
        <defs>
          <radialGradient id={id('frame')} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <stop offset=".8" stopColor="#3d1675" />
            <stop offset="1" stopColor="#180634" />
          </radialGradient>
          <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3b8" />
            <stop offset=".45" stopColor="#f2c23a" />
            <stop offset="1" stopColor="#a5740f" />
          </linearGradient>
          <radialGradient id={id('sheen')} cx="50" cy="50" r="40.6" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity=".28" />
            <stop offset=".55" stopColor="#fff" stopOpacity="0" />
            <stop offset=".9" stopColor="#000" stopOpacity=".12" />
            <stop offset="1" stopColor="#000" stopOpacity=".3" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="49.5" fill={`url(#${id('frame')})`} stroke={`url(#${id('gold')})`} strokeWidth="1.2" />
        <Bulbs count={24} r={45.3} spinning={spinning} />
        <circle cx="50" cy="50" r="41.3" fill="#12031f" stroke={`url(#${id('gold')})`} strokeWidth=".9" />
        <g style={spinStyle(rot, spinning)}>
          {names.map((_, i) => (
            <path key={i} d={arc(i * a, (i + 1) * a, 40.6)} fill={pick10(SHOW, n, i)} stroke="#fff" strokeWidth={n > 40 ? 0.15 : 0.45} />
          ))}
          <Labels names={names} r={36.6} fill="#fff" stroke="rgb(0 0 0 / .35)" strokeWidth={0.5} />
          {n > 1 &&
            n <= 60 &&
            names.map((_, i) => {
              const [x, y] = pt(39, i * a).split(',').map(Number) as [number, number];
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r=".95" fill={`url(#${id('gold')})`} stroke="#6d4b06" strokeWidth=".2" />
                </g>
              );
            })}
        </g>
        <circle cx="50" cy="50" r="40.6" fill={`url(#${id('sheen')})`} pointerEvents="none" />
        <circle cx="50" cy="50" r="8" fill={`url(#${id('gold')})`} stroke="#6d4b06" strokeWidth=".4" />
        <circle cx="50" cy="50" r="5.6" fill="#2b0d55" />
        <path d="M50,46.3 L51.1,48.6 L53.6,48.9 L51.8,50.6 L52.3,53.1 L50,51.9 L47.7,53.1 L48.2,50.6 L46.4,48.9 L48.9,48.6 Z" fill="#fff3b0" />
        {/* flapper */}
        <g key={seq} className={spinning ? 'cw-flap' : undefined} style={{ transformOrigin: '50px 3.6px', transformBox: 'view-box' }}>
          <path d="M50,1.2 C52.7,1.2 54,3.2 53.5,5.2 L50,14 L46.5,5.2 C46,3.2 47.3,1.2 50,1.2 Z" fill="#e63946" stroke="#fff" strokeWidth=".7" strokeLinejoin="round" />
          <circle cx="50" cy="3.6" r="1.3" fill={`url(#${id('gold')})`} stroke="#6d4b06" strokeWidth=".2" />
        </g>
      </svg>
    </Frame>
  );
}

// ─── Neon ────────────────────────────────────────────────────────────────

const NEON = ['#ff2bd6', '#22d3ee', '#a3ff12', '#ffd60a', '#ff7a18', '#a78bfa', '#00ffa3', '#ff3864'];

function Neon({ names, rot, spinning, uid }: SkinProps) {
  const n = names.length;
  const a = 360 / n;
  const c = (i: number) => pick10(NEON, n, i);
  const id = (s: string) => `${uid}nn${s}`;
  return (
    <Frame>
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_0_14px_rgb(255_43_214/0.35)]">
        <defs>
          <radialGradient id={id('bg')} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1d1050" />
            <stop offset="1" stopColor="#06041a" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="49.6" fill={`url(#${id('bg')})`} />
        <g className={cn('cw-neon', spinning && 'cw-fast')}>
          <circle cx="50" cy="50" r="47.6" fill="none" stroke="#22d3ee" strokeWidth="2.8" opacity=".22" />
          <circle cx="50" cy="50" r="47.6" fill="none" stroke="#b9f6ff" strokeWidth=".7" />
        </g>
        <circle className={cn('cw-dash', spinning && 'cw-fast')} cx="50" cy="50" r="45.4" fill="none" stroke="#ff2bd6" strokeWidth=".55" strokeDasharray="1.4 2" strokeLinecap="round" />
        <g style={spinStyle(rot, spinning)}>
          {names.map((_, i) => (
            <path key={`f${i}`} d={arc(i * a, (i + 1) * a, 43.2)} fill={c(i)} fillOpacity=".13" />
          ))}
          {names.map((_, i) => (
            <g key={`s${i}`} fill="none" strokeLinejoin="round">
              <path d={arc(i * a + (n > 1 ? 0.7 : 0), (i + 1) * a - (n > 1 ? 0.7 : 0), 42.6, n > 1 ? 9 : 0)} stroke={c(i)} strokeWidth="2.2" opacity=".22" fillRule="evenodd" />
              <path d={arc(i * a + (n > 1 ? 0.7 : 0), (i + 1) * a - (n > 1 ? 0.7 : 0), 42.6, n > 1 ? 9 : 0)} stroke={c(i)} strokeWidth={n > 40 ? 0.3 : 0.6} fillRule="evenodd" />
            </g>
          ))}
          <Labels names={names} r={39.6} fill="#fff" stroke={c} strokeWidth={0.75} className="font-rounded" />
        </g>
        <circle cx="50" cy="50" r="7.4" fill="#06041a" />
        <circle cx="50" cy="50" r="7.4" fill="none" stroke="#ff2bd6" strokeWidth="2.2" opacity=".25" />
        <circle cx="50" cy="50" r="7.4" fill="none" stroke="#ffc2f3" strokeWidth=".6" />
        <circle cx="50" cy="50" r="2.6" fill="#22d3ee" opacity=".9" />
        <circle cx="50" cy="50" r="4" fill="none" stroke="#22d3ee" strokeWidth="1.4" opacity=".25" />
        <g fill="#06041a" strokeLinejoin="round">
          <path d="M44.5,1.4 L55.5,1.4 L50,11.6 Z" stroke="#ffd60a" strokeWidth="2.4" opacity=".3" />
          <path d="M44.5,1.4 L55.5,1.4 L50,11.6 Z" stroke="#fff3a6" strokeWidth=".7" />
        </g>
      </svg>
    </Frame>
  );
}

// ─── Pizza ───────────────────────────────────────────────────────────────

function Pizza({ names, rot, spinning, uid }: SkinProps) {
  const n = names.length;
  const a = 360 / n;
  const id = (s: string) => `${uid}pz${s}`;
  const toppings = names.flatMap((_, i) => {
    const r = rng(i * 7919 + n * 131);
    const out: ReactNode[] = [];
    const count = n <= 8 ? 3 : 2;
    for (let k = 0; k < count; k++) {
      const rad = 12 + r() * 18;
      const d = (i + 0.5) * a + (r() - 0.5) * a * 0.5;
      const room = rad * ((a * Math.PI) / 180) * 0.26;
      const pr = Math.min(3.6, room);
      if (pr < 0.9) continue;
      const [x, y] = pt(rad, d).split(',').map(Number) as [number, number];
      const kind = r();
      if (kind < 0.55)
        out.push(
          <g key={`${i}-${k}`}>
            <circle cx={x} cy={y} r={pr} fill="#a8291f" />
            <circle cx={x - pr * 0.08} cy={y - pr * 0.08} r={pr * 0.8} fill="#c43c30" />
            <circle cx={x + pr * 0.3} cy={y - pr * 0.25} r={pr * 0.13} fill="#7d1a14" />
            <circle cx={x - pr * 0.35} cy={y + pr * 0.2} r={pr * 0.11} fill="#7d1a14" />
            <circle cx={x + pr * 0.05} cy={y + pr * 0.42} r={pr * 0.1} fill="#7d1a14" />
          </g>,
        );
      else if (kind < 0.8)
        out.push(<circle key={`${i}-${k}`} cx={x} cy={y} r={pr * 0.42} fill="none" stroke="#262626" strokeWidth={pr * 0.22} />);
      else
        out.push(
          <g key={`${i}-${k}`} transform={`rotate(${r() * 180} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx={pr * 0.75} ry={pr * 0.36} fill="#2f7d32" />
            <line x1={x - pr * 0.6} y1={y} x2={x + pr * 0.6} y2={y} stroke="#8bc34a" strokeWidth={pr * 0.07} />
          </g>,
        );
    }
    return out;
  });
  return (
    <Frame>
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_8px_16px_rgb(0_0_0/0.28)]">
        <defs>
          <radialGradient id={id('board')} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <stop offset=".85" stopColor="#d6a86c" />
            <stop offset="1" stopColor="#a87842" />
          </radialGradient>
          <radialGradient id={id('crust')} cx="50" cy="50" r="47.2" gradientUnits="userSpaceOnUse">
            <stop offset=".86" stopColor="#edbb6e" />
            <stop offset=".95" stopColor="#cd8b3b" />
            <stop offset="1" stopColor="#99591c" />
          </radialGradient>
          <radialGradient id={id('cheese')} cx="50" cy="50" r="41.6" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe9a8" />
            <stop offset=".7" stopColor="#f8c94d" />
            <stop offset="1" stopColor="#eeae2e" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="49.7" fill={`url(#${id('board')})`} />
        {[46.5, 43, 39.5].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#8a5d2c" strokeWidth=".18" opacity=".35" />
        ))}
        <g style={spinStyle(rot, spinning)}>
          <circle cx="50" cy="50" r="47.2" fill={`url(#${id('crust')})`} />
          {Array.from({ length: 18 }, (_, k) => {
            const [x, y] = pt(45, k * 20 + 7).split(',').map(Number) as [number, number];
            return <ellipse key={k} cx={x} cy={y} rx="1.4" ry=".6" transform={`rotate(${k * 20 + 7} ${x} ${y})`} fill="#7c4515" opacity=".35" />;
          })}
          <circle cx="50" cy="50" r="42.4" fill="#bf3a1c" />
          <circle cx="50" cy="50" r="41.6" fill={`url(#${id('cheese')})`} />
          {Array.from({ length: 10 }, (_, k) => {
            const [x, y] = pt(8 + (k % 4) * 8, k * 37).split(',').map(Number) as [number, number];
            return <ellipse key={k} cx={x} cy={y} rx="2.6" ry="1.5" fill="#fff4c4" opacity=".45" />;
          })}
          {toppings}
          {n > 1 &&
            names.map((_, i) => {
              const [x, y] = pt(42.2, i * a).split(',').map(Number) as [number, number];
              return (
                <g key={i}>
                  <line x1="50" y1="50" x2={x} y2={y} stroke="#b0721c" strokeWidth=".6" opacity=".75" />
                  <line x1="50.25" y1="50.25" x2={x + 0.25} y2={y + 0.25} stroke="#fff4c4" strokeWidth=".25" opacity=".6" />
                </g>
              );
            })}
          <Labels names={names} r={40.4} fill="#4a1a02" stroke="#fff6dc" strokeWidth={1.1} className="font-rounded" />
          <g transform="rotate(-20 50 50)">
            <ellipse cx="48.4" cy="50" rx="2.6" ry="1.3" fill="#2f7d32" transform="rotate(-30 48.4 50)" />
            <ellipse cx="51.6" cy="50" rx="2.6" ry="1.3" fill="#3b8f3e" transform="rotate(30 51.6 50)" />
          </g>
        </g>
        <path d="M44.3,1.2 L55.7,1.2 L50,11.8 Z" fill="#d62828" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
        <path d="M47.2,2.6 h1.9 v1.9 h-1.9 Z M50.9,2.6 h1.9 v1.9 h-1.9 Z M49,4.5 h1.9 v1.9 h-1.9 Z" fill="#fff" opacity=".85" />
      </svg>
    </Frame>
  );
}

// ─── Pirate helm ─────────────────────────────────────────────────────────

function Pirate({ names, rot, spinning, uid }: SkinProps) {
  const n = names.length;
  const a = 360 / n;
  const TONES = ['#b07440', '#8c5427', '#9f622f'];
  const tone = (i: number) => (n > 1 && n % 2 === 1 && i === n - 1 ? TONES[2]! : TONES[i % 2]!);
  const id = (s: string) => `${uid}pr${s}`;
  return (
    <Frame>
      <svg viewBox="-8 -8 116 116" className="h-full w-full drop-shadow-[0_8px_16px_rgb(0_0_0/0.35)]">
        <defs>
          <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6a3c19" />
            <stop offset=".45" stopColor="#b3793f" />
            <stop offset="1" stopColor="#5e3414" />
          </linearGradient>
          <radialGradient id={id('rim')} cx="50" cy="50" r="41" gradientUnits="userSpaceOnUse">
            <stop offset=".88" stopColor="#7a4720" />
            <stop offset=".95" stopColor="#9a6131" />
            <stop offset="1" stopColor="#4f2b10" />
          </radialGradient>
          <linearGradient id={id('brass')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff0b8" />
            <stop offset=".45" stopColor="#d2a640" />
            <stop offset="1" stopColor="#8a6418" />
          </linearGradient>
        </defs>
        <g style={spinStyle(rot, spinning)}>
          {Array.from({ length: 8 }, (_, k) => (
            <g key={k} transform={`rotate(${k * 45} 50 50)`}>
              <rect x="48.8" y="-1.2" width="2.4" height="11" rx=".5" fill={`url(#${id('wood')})`} stroke="#3b2008" strokeWidth=".3" />
              <ellipse cx="50" cy="-3.6" rx="2.5" ry="3.6" fill={`url(#${id('wood')})`} stroke="#3b2008" strokeWidth=".35" />
              <ellipse cx="50" cy="3.6" rx="2.1" ry="1.15" fill={`url(#${id('wood')})`} stroke="#3b2008" strokeWidth=".3" />
              <rect x="48.4" y="7.6" width="3.2" height="1.4" rx=".4" fill={`url(#${id('brass')})`} />
            </g>
          ))}
          <path d={arc(0, 360, 41, 36.5)} fill={`url(#${id('rim')})`} fillRule="evenodd" stroke="#3b2008" strokeWidth=".4" />
          {names.map((_, i) => (
            <path key={i} d={arc(i * a, (i + 1) * a, 36.5)} fill={tone(i)} />
          ))}
          {[12, 17, 22, 27, 32].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#3e1f08" strokeWidth=".3" opacity=".2" />
          ))}
          {n > 1 &&
            names.map((_, i) => {
              const [x, y] = pt(36.5, i * a).split(',').map(Number) as [number, number];
              return <line key={i} x1="50" y1="50" x2={x} y2={y} stroke="#3b2008" strokeWidth={n > 40 ? 0.25 : 0.55} />;
            })}
          <circle cx="50" cy="50" r="38.75" fill="none" stroke={`url(#${id('brass')})`} strokeWidth="1.2" />
          {Array.from({ length: 16 }, (_, k) => {
            const [x, y] = pt(38.75, k * 22.5 + 11.25).split(',').map(Number) as [number, number];
            return <circle key={k} cx={x} cy={y} r=".5" fill="#fff4c8" stroke="#6b4a10" strokeWidth=".15" />;
          })}
          <Labels names={names} r={35.2} scale={0.95} fill="#fff1d6" stroke="#2a1505" strokeWidth={0.9} family="Georgia, 'Times New Roman', serif" />
          <circle cx="50" cy="50" r="9.5" fill={`url(#${id('brass')})`} stroke="#5a3d0c" strokeWidth=".5" />
          <circle cx="50" cy="50" r="6.3" fill={`url(#${id('rim')})`} stroke="#3b2008" strokeWidth=".3" />
          {Array.from({ length: 6 }, (_, k) => {
            const [x, y] = pt(7.9, k * 60).split(',').map(Number) as [number, number];
            return <circle key={k} cx={x} cy={y} r=".75" fill={`url(#${id('brass')})`} stroke="#5a3d0c" strokeWidth=".15" />;
          })}
          <circle cx="50" cy="50" r="2.1" fill={`url(#${id('brass')})`} stroke="#5a3d0c" strokeWidth=".2" />
        </g>
        <path d="M45.4,6.4 L54.6,6.4 L50,17.6 Z" fill="#9b1d20" stroke={`url(#${id('brass')})`} strokeWidth="1" strokeLinejoin="round" />
        <circle cx="50" cy="6.6" r="1.7" fill={`url(#${id('brass')})`} stroke="#5a3d0c" strokeWidth=".2" />
      </svg>
    </Frame>
  );
}

// ─── Slot machine ────────────────────────────────────────────────────────

function Slot({ names, spinning, pick, seq }: SkinProps) {
  const n = names.length;
  const k = Math.max(1, Math.ceil(12 / n));
  const F = n * k;
  const A = 360 / F;
  /** Drum radius in face heights. */
  const radius = 0.5 / Math.tan(Math.PI / F);
  const FACE = 33.34; // cqh: three rows visible
  const [theta, setTheta] = useState(0);
  const lastSeq = useRef(seq);
  useLayoutEffect(() => {
    if (seq === lastSeq.current) return;
    lastSeq.current = seq;
    if (pick === null || pick >= n) return;
    const f = pick + Math.floor(Math.random() * k) * n;
    setTheta((t) => t + 360 * 5 + norm(f * A - t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq]);
  const fs = n <= 12 ? 'min(17cqh, 12cqw)' : 'min(15cqh, 10cqw)';
  return (
    <Frame className="[container-type:size]">
      <div
        className="absolute inset-[3%] rounded-[8cqw]"
        style={{
          background: 'linear-gradient(180deg,#e3233c 0%,#b3122a 55%,#7c0817 100%)',
          boxShadow: 'inset 0 0 0 1.2cqw #f5c542, inset 0 0 0 1.8cqw #8a5a07, 0 3cqw 6cqw -2cqw rgb(0 0 0 / .55)',
        }}
      >
        {/* marquee */}
        <div className="absolute top-[6%] right-[8%] left-[8%] h-[15%] rounded-[4cqw]" style={{ background: 'linear-gradient(180deg,#2b0b3f,#14051f)', boxShadow: 'inset 0 0 0 .6cqw #f5c542' }}>
          <svg viewBox="0 0 100 22" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <g className={cn('cw-bulbs', spinning && 'cw-fast')}>
              {Array.from({ length: 14 }, (_, i) => (
                <g key={i} className="cw-bulb" style={{ animationDelay: `calc(var(--cw-p) * ${(-i / 14).toFixed(3)})` }}>
                  <circle cx={4 + i * 7.1} cy="3.2" r="1.5" fill="#fff3b0" />
                  <circle cx={4 + i * 7.1} cy="18.8" r="1.5" fill="#fff3b0" />
                </g>
              ))}
            </g>
          </svg>
          <div className="font-rounded absolute inset-0 grid place-items-center font-black tracking-wide" style={{ fontSize: '5.6cqw', color: '#ffd34d', textShadow: '0 0 1.2cqw #ff8a00, 0 .3cqw 0 #8a3c00' }}>
            ★ LUCKY PICK ★
          </div>
        </div>
        {/* reel window */}
        <div className="absolute top-[27%] right-[22%] bottom-[21%] left-[8%] overflow-hidden rounded-[3cqw]" style={{ background: '#0d0d0d', boxShadow: 'inset 0 0 0 .8cqw #f5c542, inset 0 0 0 1.3cqw #6b4304' }}>
          <div className="absolute inset-[1.4cqw] overflow-hidden rounded-[2cqw] [container-type:size]" style={{ perspective: '320cqh' }}>
            <div
              className="absolute inset-0"
              style={{
                transformStyle: 'preserve-3d',
                transform: `translateZ(${-radius * FACE}cqh) rotateX(${-theta}deg)`,
                transition: spinning ? `transform ${SPIN_MS / 1000}s cubic-bezier(.18,.72,.26,1.02)` : 'none',
              }}
            >
              {Array.from({ length: F }, (_, f) => (
                <div
                  key={f}
                  className="font-rounded absolute inset-x-0 flex items-center justify-center overflow-hidden px-[4cqw] font-black whitespace-nowrap"
                  style={{
                    top: '50%',
                    // a hair taller than the facet so no seam opens between faces while the drum turns
                    height: `${FACE * 1.03}cqh`,
                    marginTop: `${(-FACE * 1.03) / 2}cqh`,
                    transform: `rotateX(${f * A}deg) translateZ(${radius * FACE}cqh)`,
                    backfaceVisibility: 'hidden',
                    background: 'linear-gradient(180deg,#fffdf4,#f3e7c7)',
                    borderTop: '.4cqh solid rgb(0 0 0 / .14)',
                    color: '#1d1d1f',
                    fontSize: fs,
                  }}
                >
                  <span className="truncate">{names[f % n]}</span>
                </div>
              ))}
            </div>
            <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg,rgb(0 0 0/.7) 0%,rgb(0 0 0/.15) 30%,transparent 42%,transparent 58%,rgb(0 0 0/.15) 70%,rgb(0 0 0/.7) 100%)' }} />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[34%] -translate-y-1/2" style={{ boxShadow: 'inset 0 .6cqh 0 #f5c542, inset 0 -.6cqh 0 #f5c542' }} />
          </div>
          <svg viewBox="0 0 10 10" className="pointer-events-none absolute top-1/2 left-0 h-[14%] -translate-y-1/2" style={{ aspectRatio: '1' }}>
            <path d="M0,1 L8,5 L0,9 Z" fill="#f5c542" stroke="#6b4304" strokeWidth=".6" />
          </svg>
          <svg viewBox="0 0 10 10" className="pointer-events-none absolute top-1/2 right-0 h-[14%] -translate-y-1/2" style={{ aspectRatio: '1' }}>
            <path d="M10,1 L2,5 L10,9 Z" fill="#f5c542" stroke="#6b4304" strokeWidth=".6" />
          </svg>
        </div>
        {/* lever */}
        <div className="absolute top-[24%] right-[6%] h-[40%] w-[10%]">
          <div className="absolute right-[10%] bottom-[-6%] left-[10%] h-[16%] rounded-[2cqw]" style={{ background: 'linear-gradient(180deg,#c9c9c9,#6b6b6b)', boxShadow: 'inset 0 0 0 .4cqw #3a3a3a' }} />
          <div key={`s${seq}`} className={cn('absolute bottom-0 left-1/2 w-[22%] -translate-x-1/2 rounded-full', spinning && 'cw-lever-stick')} style={{ top: '9%', background: 'linear-gradient(90deg,#8d8d8d,#f2f2f2,#7a7a7a)' }} />
          <div key={`k${seq}`} className={cn('absolute left-1/2 aspect-square w-[92%] -translate-x-1/2 rounded-full', spinning && 'cw-lever-knob')} style={{ top: '0%', background: 'radial-gradient(circle at 35% 30%,#ff8a8a,#e0112b 55%,#7a0010)', boxShadow: '0 .6cqw 1cqw rgb(0 0 0 / .45)' }} />
        </div>
        {/* tray */}
        <div className="absolute right-[22%] bottom-[7%] left-[8%] h-[8%] rounded-[2cqw]" style={{ background: 'linear-gradient(180deg,#14051f,#2b0b3f)', boxShadow: 'inset 0 0 0 .5cqw #f5c542' }}>
          <div className="absolute top-1/2 left-1/2 h-[22%] w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/80" />
        </div>
      </div>
    </Frame>
  );
}

// ─── Shared CSS and the switch ───────────────────────────────────────────

/** Flapper keyframes: it kicks back on every tick, in time with the tick sound. */
const flapKeyframes = (() => {
  const p = TICK_TIMES.map((t) => (t / SPIN_MS) * 100);
  const frames: string[] = [];
  p.forEach((v, i) => {
    frames.push(`${v.toFixed(2)}% { transform: rotate(-20deg) }`);
    const next = p[i + 1] ?? Math.min(99, v + 6);
    frames.push(`${((v + next) / 2).toFixed(2)}% { transform: rotate(3deg) }`);
  });
  frames.push('100% { transform: rotate(0deg) }');
  return frames.join(' ');
})();

export const WHEEL_CSS = `
.cw-bulbs { --cw-p: 2.6s }
.cw-bulbs.cw-fast { --cw-p: .7s }
:where(html:not(.reduce-motion)) .cw-bulb { animation: cw-bulb var(--cw-p) linear infinite; }
:where(html:not(.reduce-motion)) .cw-drop { animation: cw-drop ${SPIN_MS / 1000}s linear both; }
:where(html:not(.reduce-motion)) .cw-flap { animation: cw-flap ${SPIN_MS / 1000}s linear both; }
:where(html:not(.reduce-motion)) .cw-neon { animation: cw-neon 2.4s ease-in-out infinite; }
:where(html:not(.reduce-motion)) .cw-neon.cw-fast { animation-duration: .35s; }
:where(html:not(.reduce-motion)) .cw-dash { animation: cw-dash 6s linear infinite; }
:where(html:not(.reduce-motion)) .cw-dash.cw-fast { animation-duration: .8s; }
:where(html:not(.reduce-motion)) .cw-lever-knob { animation: cw-lever-knob 1.1s cubic-bezier(.3,.7,.4,1) both; }
:where(html:not(.reduce-motion)) .cw-lever-stick { animation: cw-lever-stick 1.1s cubic-bezier(.3,.7,.4,1) both; }
@keyframes cw-bulb { 0%,100% { opacity: .35 } 8% { opacity: 1 } 30% { opacity: .35 } }
@keyframes cw-drop {
  0% { transform: translateY(0) } 5% { transform: translateY(-4.3px) } 66% { transform: translateY(-4.3px) }
  74% { transform: translateY(-1.8px) } 79% { transform: translateY(-3.4px) } 85% { transform: translateY(-.5px) }
  90% { transform: translateY(-1.4px) } 95% { transform: translateY(-.2px) } 100% { transform: translateY(0) }
}
@keyframes cw-flap { ${flapKeyframes} }
@keyframes cw-neon { 0%,100% { opacity: 1 } 50% { opacity: .55 } }
@keyframes cw-dash { to { stroke-dashoffset: -34 } }
@keyframes cw-lever-knob { 0% { top: 0% } 22% { top: 62% } 34% { top: 58% } 100% { top: 0% } }
@keyframes cw-lever-stick { 0% { top: 9% } 22% { top: 71% } 34% { top: 67% } 100% { top: 9% } }
`;

const FACES: Record<Exclude<WheelSkin, 'classic'>, (p: SkinProps) => ReactElement> = {
  casino: Casino,
  gameshow: GameShow,
  neon: Neon,
  pizza: Pizza,
  pirate: Pirate,
  slot: Slot,
};

export function SkinWheel({ skin, ...p }: SkinProps & { skin: Exclude<WheelSkin, 'classic'> }) {
  const Face = FACES[skin];
  return <Face {...p} />;
}
