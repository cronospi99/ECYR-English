import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { fmt } from '../util';
import { THEMED_CSS, THEMED_FACES } from './timerFacesThemed';

/**
 * Timer designs for the Class Screen. Each face is an original, playful
 * retro-cartoon design (1950s–60s look), drawn in SVG/CSS so it scales to any
 * widget size and stays legible from the back of a classroom.
 */
export type TimerStyle = 'ring' | 'pie' | 'retro' | 'atomic' | 'tv' | 'sand' | 'candy' | 'bomb' | 'egg' | 'rocket' | 'balloon' | 'popcorn';

export interface FaceProps {
  /** Fraction of time left, 0–1. */
  frac: number;
  /** Milliseconds left. */
  left: number;
  running: boolean;
  done: boolean;
  /** Under 10 % or 10 s left. */
  warn: boolean;
  /** Ring colour from the timer (used by the classic designs). */
  color: string;
  /** Unique prefix for SVG ids (patterns, clips). */
  uid: string;
}

export const TIMER_STYLES: { value: TimerStyle; label: string }[] = [
  { value: 'ring', label: 'Classic' },
  { value: 'pie', label: 'Pie' },
  { value: 'retro', label: 'Retro bell' },
  { value: 'atomic', label: 'Atomic' },
  { value: 'tv', label: 'Vintage TV' },
  { value: 'sand', label: 'Sand glass' },
  { value: 'candy', label: 'Candy' },
  { value: 'bomb', label: 'Atomic bomb' },
  { value: 'egg', label: 'Egg' },
  { value: 'rocket', label: 'Rocket' },
  { value: 'balloon', label: 'Balloon' },
  { value: 'popcorn', label: 'Popcorn' },
];

export const TIMER_CSS = `
:where(html:not(.reduce-motion)) .tf-shake { animation: tf-shake .45s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 90%; }
:where(html:not(.reduce-motion)) .tf-wiggle { animation: tf-wiggle .12s linear infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
:where(html:not(.reduce-motion)) .tf-pulse { animation: tf-pulse 1s ease-in-out infinite; }
:where(html:not(.reduce-motion)) .tf-twinkle { animation: tf-twinkle 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
:where(html:not(.reduce-motion)) .tf-scan { animation: tf-scan 1.2s linear infinite; }
:where(html:not(.reduce-motion)) .tf-fall { animation: tf-fall .5s linear infinite; }
:where(html:not(.reduce-motion)) .tf-slide { animation: tf-slide 1s linear infinite; }
:where(html:not(.reduce-motion)) .tf-bob { animation: tf-bob 2.4s ease-in-out infinite; }
@keyframes tf-shake { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-5deg) } 75% { transform: rotate(5deg) } }
@keyframes tf-wiggle { from { transform: rotate(-14deg) } to { transform: rotate(14deg) } }
@keyframes tf-pulse { 0%,100% { opacity: 1 } 50% { opacity: .45 } }
@keyframes tf-twinkle { 0%,100% { transform: scale(.6); opacity: .5 } 50% { transform: scale(1.15); opacity: 1 } }
@keyframes tf-scan { from { transform: translateY(0) } to { transform: translateY(6px) } }
@keyframes tf-fall { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -12 } }
@keyframes tf-slide { from { transform: translateX(-39.6px) } to { transform: translateX(0) } }
@keyframes tf-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2.5%) } }
${THEMED_CSS}`;

const UP = 'Time’s up!';
const label = (p: FaceProps) => (p.done ? UP : fmt(p.left + 999));

/** Big centred text inside an SVG, with an outline so it reads on any colour. */
function Digits({ p, x, y, size, fill, stroke, upSize }: { p: FaceProps; x: number; y: number; size: number; fill: string; stroke?: string; upSize?: number }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      className={cn('font-rounded font-bold tabular-nums', (p.warn || p.done) && 'tf-pulse')}
      style={{ fontSize: p.done ? (upSize ?? size * 0.6) : size, fontWeight: 800, fill, stroke, strokeWidth: stroke ? size * 0.08 : 0, paintOrder: 'stroke', strokeLinejoin: 'round' }}
    >
      {label(p)}
    </text>
  );
}

const svgCls = 'h-full w-full';

/* ───────────────────────── Classic ring (original design) ───────────────────────── */
function Ring(p: FaceProps) {
  return (
    <div className="relative flex h-full items-center justify-center p-[3cqmin]">
      <svg viewBox="0 0 100 100" className="absolute h-[94cqmin] w-[94cqmin] -rotate-90">
        <circle cx="50" cy="50" r="45" fill="none" stroke="var(--fill)" strokeWidth="6" />
        {p.frac > 0.002 && <circle cx="50" cy="50" r="45" fill="none" stroke={p.color} strokeWidth="6" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p.frac} style={{ transition: 'stroke-dashoffset .15s linear, stroke .3s' }} />}
      </svg>
      <span className="font-rounded relative font-bold tabular-nums" style={{ fontSize: p.done ? 'min(17cqmin, 13cqw)' : 'min(24cqmin, 19cqw)', color: p.done ? p.color : undefined }}>
        {label(p)}
      </span>
    </div>
  );
}

/** Arc path for a pie slice covering `f` (0–1) of the circle, clockwise from 12 o'clock. */
function pie(f: number, r = 50, c = 50) {
  if (f >= 0.9999) return `M${c},${c - r}A${r},${r} 0 1,1 ${c - 0.01},${c - r}Z`;
  if (f <= 0) return '';
  const a = f * 2 * Math.PI;
  const x = c + r * Math.sin(a);
  const y = c - r * Math.cos(a);
  return `M${c},${c}L${c},${c - r}A${r},${r} 0 ${f > 0.5 ? 1 : 0},1 ${x},${y}Z`;
}

/** Graphic on top, big digits underneath. */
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

/* ───────────────────────── Pie (original design) ───────────────────────── */
function Pie(p: FaceProps) {
  return (
    <Stack p={p} color={p.color}>
      <svg viewBox="0 0 100 100" className={svgCls}>
        <circle cx="50" cy="50" r="49" fill="var(--fill-2)" stroke="var(--separator)" strokeWidth="1" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="50" y1="3" x2="50" y2={i % 3 ? 7 : 10} stroke="var(--label-3)" strokeWidth={i % 3 ? 0.8 : 1.6} transform={`rotate(${i * 30} 50 50)`} />
        ))}
        <path d={pie(p.frac, 44)} fill={p.done ? 'var(--red)' : '#ef4444'} style={{ transition: 'd .2s linear' }} />
        <circle cx="50" cy="50" r="4" fill="var(--card)" stroke="var(--label-3)" />
      </svg>
    </Stack>
  );
}

/* ───────────────────────── Retro bell alarm clock ───────────────────────── */
function Retro(p: FaceProps) {
  const id = p.uid;
  const ring = p.done || p.warn;
  const arc = p.warn || p.done ? '#e63946' : '#ff7b54';
  // Pointer at the end of the remaining arc.
  const a = p.frac * 360;
  return (
    <svg viewBox="0 0 200 200" className={svgCls} role="img" aria-label={label(p)}>
      <defs>
        <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#1f9e94" />
          <circle cx="4" cy="4" r="2.4" fill="#fdf0d5" opacity=".55" />
          <circle cx="11" cy="11" r="2.4" fill="#fdf0d5" opacity=".55" />
        </pattern>
        <radialGradient id={`${id}-shine`} cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className={cn(p.done && 'tf-shake')}>
        {/* legs */}
        <path d="M58 168 L44 190" stroke="#3d405b" strokeWidth="9" strokeLinecap="round" />
        <path d="M142 168 L156 190" stroke="#3d405b" strokeWidth="9" strokeLinecap="round" />
        {/* bells */}
        <g transform="rotate(-32 100 108)">
          <path d="M72 30 a28 22 0 0 1 56 0 Z" fill="#f2b134" stroke="#3d405b" strokeWidth="4" strokeLinejoin="round" transform="translate(0 -6)" />
          <circle cx="100" cy="2" r="5" fill="#3d405b" />
        </g>
        <g transform="rotate(32 100 108)">
          <path d="M72 30 a28 22 0 0 1 56 0 Z" fill="#f2b134" stroke="#3d405b" strokeWidth="4" strokeLinejoin="round" transform="translate(0 -6)" />
          <circle cx="100" cy="2" r="5" fill="#3d405b" />
        </g>
        {/* hammer */}
        <g className={cn(ring && 'tf-wiggle')}>
          <line x1="100" y1="36" x2="100" y2="14" stroke="#3d405b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="100" cy="12" r="6" fill="#3d405b" />
        </g>
        {/* body */}
        <circle cx="100" cy="108" r="74" fill={`url(#${id}-dots)`} stroke="#3d405b" strokeWidth="5" />
        <circle cx="100" cy="108" r="60" fill="#fdf0d5" stroke="#3d405b" strokeWidth="3" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="100" y1="50" x2="100" y2={i % 3 ? 55 : 59} stroke="#3d405b" strokeWidth={i % 3 ? 2 : 3.5} strokeLinecap="round" transform={`rotate(${i * 30} 100 108)`} />
        ))}
        <circle cx="100" cy="108" r="45" fill="none" stroke="#3d405b" strokeOpacity=".12" strokeWidth="8" />
        {p.frac > 0.002 && (
          <circle cx="100" cy="108" r="45" fill="none" stroke={arc} strokeWidth="8" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p.frac} transform="rotate(-90 100 108)" style={{ transition: 'stroke-dashoffset .15s linear' }} />
        )}
        {!p.done && <circle cx={100 + 45 * Math.sin((a * Math.PI) / 180)} cy={108 - 45 * Math.cos((a * Math.PI) / 180)} r="6" fill="#3d405b" stroke="#fdf0d5" strokeWidth="2" />}
        <Digits p={p} x={100} y={110} size={27} upSize={16} fill={p.warn || p.done ? '#c1121f' : '#3d405b'} />
        <circle cx="100" cy="108" r="74" fill={`url(#${id}-shine)`} pointerEvents="none" />
      </g>
    </svg>
  );
}

/* ───────────────────────── Atomic sunburst ───────────────────────── */
const RAYS = 24;
function Atomic(p: FaceProps) {
  const id = p.uid;
  const lit = Math.ceil(p.frac * RAYS - 0.001);
  const on = p.warn || p.done ? '#e76f51' : '#f4a261';
  const star = (x: number, y: number, s: number, d: number) => (
    <path
      key={`${x}-${y}`}
      className={cn(p.running || p.done ? 'tf-twinkle' : undefined)}
      style={{ animationDelay: `${d}s` }}
      d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
      fill="#2a9d8f"
    />
  );
  return (
    <svg viewBox="0 0 200 200" className={svgCls} role="img" aria-label={label(p)}>
      <defs>
        <pattern id={`${id}-boom`} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <rect width="26" height="26" fill="#264653" />
          <path d="M4 18 q6 -12 14 -4" stroke="#e9c46a" strokeOpacity=".28" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="6" r="1.6" fill="#e9c46a" fillOpacity=".35" />
        </pattern>
      </defs>
      <g className={cn(p.done && 'tf-shake')}>
        {Array.from({ length: RAYS }, (_, i) => {
          const long = i % 2 === 0;
          const r = long ? 96 : 82;
          const w = (Math.PI / RAYS) * 0.62;
          const t = (i / RAYS) * 2 * Math.PI + Math.PI / RAYS;
          const pt = (rr: number, aa: number) => `${100 + rr * Math.sin(aa)},${100 - rr * Math.cos(aa)}`;
          return <polygon key={i} points={`${pt(58, t - w)} ${pt(r, t)} ${pt(58, t + w)}`} fill={i < lit ? on : 'var(--fill)'} stroke="#264653" strokeOpacity={i < lit ? 0.5 : 0} strokeWidth="1.2" strokeLinejoin="round" style={{ transition: 'fill .3s' }} />;
        })}
        <circle cx="100" cy="100" r="60" fill={`url(#${id}-boom)`} stroke="#e9c46a" strokeWidth="5" />
        <circle cx="100" cy="100" r="52" fill="none" stroke="#e9c46a" strokeOpacity=".5" strokeWidth="1.5" strokeDasharray="2 4" />
        <Digits p={p} x={100} y={102} size={30} upSize={19} fill={p.warn || p.done ? '#ffb4a2' : '#fdf0d5'} />
      </g>
      {star(18, 22, 9, 0)}
      {star(182, 30, 7, 0.5)}
      {star(176, 178, 9, 1)}
      {star(24, 172, 7, 0.3)}
    </svg>
  );
}

/* ───────────────────────── Vintage TV ───────────────────────── */
function Tv(p: FaceProps) {
  const id = p.uid;
  const phosphor = p.warn || p.done ? '#ff8f8f' : '#9dffb8';
  return (
    <svg viewBox="0 0 240 200" className={svgCls} role="img" aria-label={label(p)}>
      <defs>
        <pattern id={`${id}-wood`} width="60" height="12" patternUnits="userSpaceOnUse">
          <rect width="60" height="12" fill="#a0612b" />
          <path d="M0 4 q15 -3 30 0 t30 0" stroke="#7a4419" strokeWidth="1.6" fill="none" opacity=".7" />
          <path d="M0 9 q15 2 30 0 t30 0" stroke="#c07a3c" strokeWidth="1.2" fill="none" opacity=".6" />
        </pattern>
        <pattern id={`${id}-scan`} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="3" fill="#000" opacity=".22" />
        </pattern>
        <clipPath id={`${id}-screen`}>
          <rect x="28" y="52" width="148" height="112" rx="22" />
        </clipPath>
        <filter id={`${id}-glow`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g className={cn(p.done && 'tf-shake')}>
        {/* antennas */}
        <g className={cn(p.done && 'tf-wiggle')}>
          <line x1="120" y1="38" x2="84" y2="6" stroke="#3d405b" strokeWidth="4" strokeLinecap="round" />
          <line x1="120" y1="38" x2="160" y2="4" stroke="#3d405b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="84" cy="6" r="5" fill="#e63946" />
          <circle cx="160" cy="4" r="5" fill="#e63946" />
        </g>
        <ellipse cx="120" cy="40" rx="18" ry="8" fill="#3d405b" />
        {/* feet */}
        <path d="M46 182 l-8 14 M194 182 l8 14" stroke="#3d405b" strokeWidth="7" strokeLinecap="round" />
        {/* cabinet */}
        <rect x="10" y="38" width="220" height="146" rx="26" fill={`url(#${id}-wood)`} stroke="#3d405b" strokeWidth="5" />
        {/* screen */}
        <rect x="24" y="48" width="156" height="120" rx="26" fill="#d9c7a3" stroke="#3d405b" strokeWidth="3" />
        <rect x="28" y="52" width="148" height="112" rx="22" fill="#14231c" />
        <g clipPath={`url(#${id}-screen)`}>
          <g className={cn(p.running && 'tf-scan')}>
            <rect x="28" y="46" width="148" height="124" fill={`url(#${id}-scan)`} />
          </g>
          <rect x="40" y="146" width="124" height="8" rx="4" fill="#ffffff" opacity=".12" />
          <rect x="40" y="146" width={124 * p.frac} height="8" rx="4" fill={phosphor} style={{ transition: 'width .2s linear' }} />
          <ellipse cx="70" cy="70" rx="50" ry="20" fill="#fff" opacity=".06" />
        </g>
        <g filter={`url(#${id}-glow)`}>
          <Digits p={p} x={102} y={102} size={40} upSize={22} fill={phosphor} />
        </g>
        {/* knobs */}
        <circle cx="205" cy="80" r="14" fill="#f2b134" stroke="#3d405b" strokeWidth="3" />
        <line x1="205" y1="80" x2="205" y2="69" stroke="#3d405b" strokeWidth="3" strokeLinecap="round" transform={`rotate(${-135 + p.frac * 270} 205 80)`} style={{ transition: 'transform .3s' }} />
        <circle cx="205" cy="118" r="10" fill="#e76f51" stroke="#3d405b" strokeWidth="3" />
        {[140, 150, 160].map((y) => (
          <line key={y} x1="194" y1={y} x2="216" y2={y} stroke="#3d405b" strokeWidth="3" strokeLinecap="round" />
        ))}
      </g>
    </svg>
  );
}

/* ───────────────────────── Sand glass ───────────────────────── */
function Sand(p: FaceProps) {
  const id = p.uid;
  const f = Math.max(0, Math.min(1, p.frac));
  // Top bulb spans y 30→96 (neck at 96); bottom bulb spans 104→170.
  const topH = 60 * Math.sqrt(f); // volume of a cone shrinks faster than its height
  const botH = 60 - topH;
  const flowing = p.running && f > 0.002;
  return (
    <Stack p={p} color={p.warn || p.done ? 'var(--red)' : undefined}>
      <svg viewBox="0 0 120 200" className={cn(svgCls, p.done && 'tf-shake')} role="img" aria-label={label(p)}>
        <defs>
          <pattern id={`${id}-grain`} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#e9b44c" />
            <circle cx="1.5" cy="1.5" r=".8" fill="#b8860b" opacity=".6" />
            <circle cx="4.5" cy="4" r=".7" fill="#fff3c4" opacity=".7" />
          </pattern>
          <clipPath id={`${id}-top`}>
            <path d="M24 30 H96 C96 64 64 80 62 96 H58 C56 80 24 64 24 30 Z" />
          </clipPath>
          <clipPath id={`${id}-bot`}>
            <path d="M58 104 H62 C64 120 96 136 96 170 H24 C24 136 56 120 58 104 Z" />
          </clipPath>
        </defs>
        {/* frame */}
        <rect x="10" y="14" width="100" height="14" rx="5" fill="#8d5524" stroke="#3d405b" strokeWidth="3" />
        <rect x="10" y="172" width="100" height="14" rx="5" fill="#8d5524" stroke="#3d405b" strokeWidth="3" />
        <rect x="14" y="28" width="7" height="144" rx="3" fill="#a0612b" stroke="#3d405b" strokeWidth="2" />
        <rect x="99" y="28" width="7" height="144" rx="3" fill="#a0612b" stroke="#3d405b" strokeWidth="2" />
        {/* glass */}
        <path d="M24 30 H96 C96 64 64 80 62 100 C64 120 96 136 96 170 H24 C24 136 56 120 58 100 C56 80 24 64 24 30 Z" fill="#dff3f1" fillOpacity=".55" stroke="#3d405b" strokeWidth="3" />
        <g clipPath={`url(#${id}-top)`}>
          <rect x="20" y={96 - topH} width="80" height={topH + 2} fill={`url(#${id}-grain)`} style={{ transition: 'y .3s linear, height .3s linear' }} />
        </g>
        <g clipPath={`url(#${id}-bot)`}>
          <path d={`M20 172 V${170 - botH * 0.75} Q60 ${170 - botH * 1.25} 100 ${170 - botH * 0.75} V172 Z`} fill={`url(#${id}-grain)`} style={{ transition: 'd .3s linear' }} />
        </g>
        {flowing && <line x1="60" y1="96" x2="60" y2={168 - botH} stroke="#e9b44c" strokeWidth="2.5" strokeDasharray="5 1" className="tf-fall" />}
        <path d="M32 36 C34 56 46 68 54 80" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    </Stack>
  );
}

/* ───────────────────────── Candy bar ───────────────────────── */
function Candy(p: FaceProps) {
  const id = p.uid;
  const red = p.warn || p.done;
  const stripe = red ? '#e63946' : '#ff5d8f';
  const f = Math.max(0, Math.min(1, p.frac));
  return (
    <svg viewBox="0 0 260 170" className={svgCls} role="img" aria-label={label(p)}>
      <defs>
        <pattern id={`${id}-stripe`} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="28" height="28" fill="#fff7fb" />
          <rect width="14" height="28" fill={stripe} />
        </pattern>
        <pattern id={`${id}-mint`} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#c8f2e0" />
          <circle cx="4" cy="4" r="1.8" fill="#fff" opacity=".8" />
          <circle cx="11" cy="10" r="1.4" fill="#7bdcb5" opacity=".7" />
        </pattern>
        <clipPath id={`${id}-fill`}>
          <rect x="36" y="112" width={188 * f} height="40" rx="20" style={{ transition: 'width .2s linear' }} />
        </clipPath>
      </defs>
      <g className={cn(p.done && 'tf-shake')}>
        <g className={cn(p.running && !p.warn && 'tf-bob')}>
          <Digits p={p} x={130} y={56} size={58} upSize={36} fill={red ? '#e63946' : '#ff5d8f'} stroke="#3d405b" />
        </g>
        {/* wrapper twists */}
        <path d="M38 120 L10 104 Q4 132 10 160 L38 144 Z" fill="#7bdcb5" stroke="#3d405b" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M222 120 L250 104 Q256 132 250 160 L222 144 Z" fill="#7bdcb5" stroke="#3d405b" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M30 124 L18 117 M30 140 L18 147 M230 124 L242 117 M230 140 L242 147" stroke="#3d405b" strokeWidth="2" strokeLinecap="round" opacity=".5" />
        {/* candy */}
        <rect x="36" y="112" width="188" height="40" rx="20" fill={`url(#${id}-mint)`} />
        {f > 0.002 && (
          <g clipPath={`url(#${id}-fill)`}>
            <g className={cn(p.running && 'tf-slide')}>
              <rect x="0" y="108" width="300" height="48" fill={`url(#${id}-stripe)`} />
            </g>
            <rect x="36" y="140" width="188" height="12" fill="#000" opacity=".1" />
            <rect x="46" y="117" width="168" height="6" rx="3" fill="#fff" opacity=".45" />
          </g>
        )}
        <rect x="36" y="112" width="188" height="40" rx="20" fill="none" stroke="#3d405b" strokeWidth="3.5" />
      </g>
    </svg>
  );
}

const FACES: Record<TimerStyle, (p: FaceProps) => ReactNode> = {
  ring: Ring,
  pie: Pie,
  retro: (p) => <Centered>{Retro(p)}</Centered>,
  atomic: (p) => <Centered>{Atomic(p)}</Centered>,
  tv: (p) => <Centered>{Tv(p)}</Centered>,
  sand: Sand,
  candy: (p) => <Centered>{Candy(p)}</Centered>,
  ...THEMED_FACES,
};

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center p-[2cqmin]">{children}</div>;
}

export function TimerFace({ style, ...p }: FaceProps & { style: TimerStyle }) {
  const F = FACES[style] ?? Ring;
  return <>{F(p)}</>;
}
