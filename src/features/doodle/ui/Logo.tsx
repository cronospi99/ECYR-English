/* The sign: six enamel letter plates on a steel frame, a script boomerang and a spinning star. */
import type { CSSProperties } from 'react';
import { LETTERS, SCRIPT } from './logoPaths';

const INK = '#0b2a3f';
const PLATES: { l: keyof typeof LETTERS; bg: string; fg: string; y: number; p: string }[] = [
  { l: 'D', bg: '#f7eedd', fg: INK, y: 4, p: '-50 -62 46 -70 52 66 -44 58' },
  { l: 'O', bg: '#ee6c2b', fg: '#fff6e4', y: -6, p: '-52 -60 48 -52 44 62 -48 70' },
  { l: 'O', bg: '#11506b', fg: '#f4e9d3', y: 6, p: '-46 -68 52 -60 48 60 -54 66' },
  { l: 'D', bg: '#4fa9c4', fg: INK, y: -4, p: '-54 -58 46 -68 52 60 -46 66' },
  { l: 'L', bg: '#e6b454', fg: INK, y: 8, p: '-46 -66 46 -56 50 64 -52 58' },
  { l: 'E', bg: '#f7eedd', fg: '#b63a1e', y: -2, p: '-50 -60 52 -70 46 58 -44 68' },
];
/** Eight-point atomic star, radius 1. */
const star = (n: number, a: number, b: number) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : i % 4 ? a * 0.62 : a, t = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; return `${(Math.cos(t) * r).toFixed(2)} ${(Math.sin(t) * r).toFixed(2)}`; }).join(' ');
export const STAR = star(8, 50, 9);

export function Logo({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 700 300" className={`dd-logo ${className ?? ''}`} style={style} role="img" aria-label="Pass the Doodle">
      {/* frame */}
      <path d="M30 214q320 22 640 0" fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <path d="M30 211q320 22 640 0" fill="none" stroke="#d9a441" strokeWidth="9" strokeLinecap="round" />
      {[0, 1, 3, 4, 5, 2].map((i) => {
        const p = PLATES[i]!, x = 90 + i * 105;
        return (
          <g key={i} className="l" style={{ ['--i' as string]: i }}>
            <g transform={`translate(${x} ${186 + p.y}) scale(1.040)`}>
              <polygon points={p.p} transform="translate(7 9)" fill={INK} stroke={INK} strokeWidth="9" strokeLinejoin="round" />
              <polygon points={p.p} fill={p.bg} stroke={INK} strokeWidth="9" strokeLinejoin="round" />
              <polygon points={p.p} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.500" strokeLinejoin="round" transform="scale(.9)" />
              <path d={LETTERS[p.l]} fill={p.fg} transform={`rotate(${i % 2 ? 2 : -2}) scale(1.120)`} />
              {i === 2 && <><ellipse rx="54" ry="16" fill="none" stroke="#ee6c2b" strokeWidth="6" transform="rotate(-24)" /><circle cx="49" cy="-22" r="9" fill="#ee6c2b" stroke={INK} strokeWidth="4" /></>}
            </g>
          </g>
        );
      })}
      <g className="s">
        <path d="M22 88Q40 22 120 30L372 14Q420 12 408 44Q398 66 350 70L128 86Q84 90 58 118Q14 132 22 88z" transform="translate(5 8)" fill={INK} />
        <path d="M22 88Q40 22 120 30L372 14Q420 12 408 44Q398 66 350 70L128 86Q84 90 58 118Q14 132 22 88z" fill="#ee6c2b" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
        <path d={SCRIPT} fill="#fff8e8" transform="translate(224 52) rotate(-3.500) scale(.96)" />
      </g>
      <g className="l" style={{ ['--i' as string]: 9 }}>
        <g transform="translate(592 66)"><g className="dd-spin"><circle r="54" fill="none" /><polygon points={STAR} fill="#f7eedd" stroke={INK} strokeWidth="6" strokeLinejoin="round" paintOrder="stroke" />{[0, 1, 2, 3].map((k) => <circle key={k} cx={Math.cos((k * Math.PI) / 2) * 50} cy={Math.sin((k * Math.PI) / 2) * 50} r="8" fill="#ee6c2b" stroke={INK} strokeWidth="4" />)}</g><circle r="9" fill="#d9a441" stroke={INK} strokeWidth="4" /></g>
      </g>
    </svg>
  );
}
