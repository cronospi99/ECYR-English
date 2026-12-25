/* The sign of You Draw: four letter plates shaped like TV screens, a script boomerang and an antenna on
   the air whose rod is a pencil. Same workshop as the Pass the Doodle sign. Drawn as paths, so it also
   works on the games page. */
import type { CSSProperties } from 'react';
import { LETTERS, SCRIPT_YOU } from '@/components/doodlelab/ui/logoPaths';

const INK = '#0b2a3f';
/** Outline of a tube: a rectangle with slightly swollen sides (half width, half height, corner). */
const tube = (w: number, h: number, r: number, b: number) => `M${-w + r} ${-h}Q0 ${-h - b} ${w - r} ${-h}Q${w} ${-h} ${w} ${-h + r}Q${w + b} 0 ${w} ${h - r}Q${w} ${h} ${w - r} ${h}Q0 ${h + b} ${-w + r} ${h}Q${-w} ${h} ${-w} ${h - r}Q${-w - b} 0 ${-w} ${-h + r}Q${-w} ${-h} ${-w + r} ${-h}z`;
const PLATES: { l: 'D' | 'R' | 'A' | 'W'; x: number; y: number; w: number; r: number; body: string; glass: string; fg: string }[] = [
  { l: 'D', x: 98, y: 4, w: 64, r: -3, body: '#ee6c2b', glass: '#fff6e4', fg: INK },
  { l: 'R', x: 234, y: -5, w: 62, r: 2, body: '#4fa9c4', glass: '#0f4158', fg: '#f4e9d3' },
  { l: 'A', x: 374, y: 6, w: 68, r: -2, body: '#e6b454', glass: '#fff6e4', fg: '#b63a1e' },
  { l: 'W', x: 544, y: -3, w: 92, r: 2.5, body: '#f7eedd', glass: '#0f4158', fg: '#ffd27d' },
];

export function Logo({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 -24 660 324" className={`dd-logo ${className ?? ''}`} style={style} role="img" aria-label="You Draw">
      {/* antenna: a plain rod and a pencil, on top of the W */}
      <g className="l" style={{ ['--i' as string]: 6 }}>
        <g fill="none" stroke="#8fcbd8" strokeWidth="7" strokeLinecap="round">
          {[34, 52, 70].map((r, i) => <path key={r} className="yd-arc" style={{ ['--i' as string]: i }} d={`M${604 - r * 0.72} ${44 - r * 0.72}A${r} ${r} 0 0 1 ${604 + r * 0.72} ${44 - r * 0.72}`} transform={`rotate(24 604 44) translate(0 ${14})`} />)}
        </g>
        <path d="M536 124L486 56" stroke={INK} strokeWidth="17" strokeLinecap="round" /><path d="M536 124L486 56" stroke="#d9a441" strokeWidth="8" strokeLinecap="round" /><circle cx="484" cy="53" r="11" fill="#ee6c2b" stroke={INK} strokeWidth="6" />
        <g transform="translate(577 86) rotate(35)" stroke={INK} strokeWidth="6" strokeLinejoin="round"><path d="M-11-24h22V46h-22z" fill="#ee6c2b" /><path d="M-3-24h6V46h-6z" fill="#ffb48c" stroke="none" /><path d="M-11-24L0-56 11-24z" fill="#f0c98f" /><path d="M-4.500-43L0-56l4.500 13z" fill={INK} /></g>
        <path d="M514 126q30-24 62 0z" fill="#d9a441" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      </g>
      {PLATES.map((p, i) => (
        <g key={p.l} className="l" style={{ ['--i' as string]: i }}>
          <g transform={`translate(${p.x} ${198 + p.y}) rotate(${p.r})`}>
            <path d={tube(p.w, 72, 24, 6)} transform="translate(7 10)" fill={INK} stroke={INK} strokeWidth="9" />
            <path d={tube(p.w, 72, 24, 6)} fill={p.body} stroke={INK} strokeWidth="9" />
            <path d={tube(p.w - 12, 60, 20, 5)} fill={p.glass} stroke={INK} strokeWidth="5" />
            <path d={LETTERS[p.l]} fill={p.fg} transform={`scale(${p.l === 'W' ? 1.24 : 1.3})`} />
            <path d={`M${-p.w + 22} -34q4-16 20-18`} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" />
          </g>
        </g>
      ))}
      <g className="s">
        <g strokeLinejoin="round">
          <path d="M20 92Q26 8 112 6L312-14Q358-16 348 30Q340 68 288 80L128 100Q84 106 60 130Q12 144 20 92z" transform="translate(5 8)" fill={INK} />
          <path d="M20 92Q26 8 112 6L312-14Q358-16 348 30Q340 68 288 80L128 100Q84 106 60 130Q12 144 20 92z" fill="#e6b454" stroke={INK} strokeWidth="7" />
        </g>
        <path d={SCRIPT_YOU} fill={INK} transform="translate(202 41) rotate(-6) scale(1.140)" />
      </g>
    </svg>
  );
}

/** Small emblem: a set on the air with a doodle on the glass. */
export function Mark({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="-50 -58 100 108" width={size} height={size * 1.08} aria-hidden>
      <g stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><path d="M-3-28L-20-50M3-28L18-46" fill="none" stroke="#d9a441" /><circle cx="-21" cy="-51" r="4.500" fill="#ee6c2b" strokeWidth="3" /><circle cx="19" cy="-47" r="4.500" fill="#ee6c2b" strokeWidth="3" /><path d="M-24 36l-6 11M24 36l6 11" /><path d={tube(42, 32, 14, 4)} transform="translate(0 4)" fill="#ee6c2b" /><path d={tube(27, 23, 10, 3)} transform="translate(-8 4)" fill="#fff6e4" strokeWidth="4" /></g>
      <path d="M-24 12q5-20 11-7t10-7 9 9" fill="none" stroke="#11506b" strokeWidth="5" strokeLinecap="round" /><circle cx="31" cy="-7" r="4.500" fill="#f4e9d3" stroke={INK} strokeWidth="2.500" /><circle cx="31" cy="7" r="4.500" fill="#f4e9d3" stroke={INK} strokeWidth="2.500" /><path d="M27 18h8M27 23h8" stroke={INK} strokeWidth="2.500" />
    </svg>
  );
}
