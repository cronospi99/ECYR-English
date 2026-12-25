/* The set of the show on the cover: a big TV on a round stage where a drawing goes on air while its
   word shows up letter by letter, Pío drawing it, a camera and the audience. Pure SVG: the loops are
   SMIL (the browser stops them in hidden tabs) and are left out with reduced motion. */
import type { ReactNode } from 'react';
import { LETTERS } from '@/components/doodlelab/ui/logoPaths';
import { Mascot } from '@/components/doodlelab/Mascot';

const INK = '#0b2a3f', DUR = '11s';
const O = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** A stroke that is drawn between two moments of the loop (0–1). */
function Pen({ d, a, b, color, calm }: { d: string; a: number; b: number; color: string; calm: boolean }) {
  return (
    <path d={d} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" {...(calm ? {} : { pathLength: 1, strokeDasharray: '1 2', strokeDashoffset: 1.02 })}>
      {!calm && <animate attributeName="stroke-dashoffset" dur={DUR} repeatCount="indefinite" values="1.02;1.02;0;0" keyTimes={`0;${a};${b};1`} />}
    </path>
  );
}
/** Something that shows up at a moment of the loop. */
function At({ k, calm, children }: { k: number; calm: boolean; children: ReactNode }) {
  if (calm) return <g>{children}</g>;
  return <g opacity="0">{children}<animate attributeName="opacity" dur={DUR} repeatCount="indefinite" calcMode="discrete" values="0;1;0" keyTimes={`0;${k};.965`} /></g>;
}

const WORD: { l: 'R' | 'O' | 'B' | 'T'; k: number }[] = [{ l: 'R', k: 0.7 }, { l: 'O', k: 0.3 }, { l: 'B', k: 0.58 }, { l: 'O', k: 0.3 }, { l: 'T', k: 0.44 }];
const EXTRA = { B: 'M-28-35H4Q26-35 26-17Q26-6 16-2Q30 3 30 16Q30 35 6 35H-28zM-9-21V-8H1Q8-8 8-15Q8-21 1-21zM-9 6V21H3Q11 21 11 13.500Q11 6 3 6z', T: 'M-30-35H30V-18H10V35H-10V-18H-30z' };

/** The TV, 560 × 430 around 0,0 (antenna and legs stick out). */
export function TvArt({ calm }: { calm: boolean }) {
  return (
    <g>
      <g fill="none" stroke="#f4e9d3" strokeWidth="7" strokeLinecap="round" opacity=".9">{[44, 72, 100].map((r, i) => <path key={r} className="yd-arc" style={{ ['--i' as string]: i }} d={`M${-r * 0.7} ${-318 - r * 0.7 + 30}A${r} ${r} 0 0 1 ${r * 0.7} ${-318 - r * 0.7 + 30}`} />)}</g>
      <path d="M-10-222L-86-318M10-222L86-318" {...O} strokeWidth="15" /><path d="M-10-222L-86-318M10-222L86-318" stroke="#d9a441" strokeWidth="6" strokeLinecap="round" />
      <circle cx="-88" cy="-321" r="11" fill="#ee6c2b" {...O} strokeWidth="5" /><circle cx="88" cy="-321" r="11" fill="#ee6c2b" {...O} strokeWidth="5" />
      <path d="M-40-206q40-36 80 0z" fill="#d9a441" {...O} />
      <path d="M-190 200l-46 118M190 200l46 118M-110 200l-18 96M110 200l18 96" {...O} strokeWidth="17" /><path d="M-190 200l-46 118M190 200l46 118M-110 200l-18 96M110 200l18 96" stroke="#c98a4c" strokeWidth="7" strokeLinecap="round" />
      {/* cabinet */}
      <path d="M-250-206Q0-222 250-206Q282-204 284-174Q292 0 284 178Q282 208 250 210Q0 224-250 210Q-282 208-284 178Q-292 0-284-174Q-282-204-250-206z" fill="#ee6c2b" {...O} strokeWidth="8" />
      <path d="M-250-190Q0-206 250-190" fill="none" stroke="#ffb48c" strokeWidth="7" strokeLinecap="round" />
      {/* glass */}
      <path d="M-236-172Q-40-184 156-172Q176-170 178-150Q186-32 178 86Q176 106 156 108Q-40 118-236 108Q-256 106-258 86Q-266-32-258-150Q-256-170-236-172z" fill="#fffbf2" stroke={INK} strokeWidth="18" /><path d="M-236-172Q-40-184 156-172Q176-170 178-150Q186-32 178 86Q176 106 156 108Q-40 118-236 108Q-256 106-258 86Q-266-32-258-150Q-256-170-236-172z" fill="none" stroke="#d9a441" strokeWidth="5" />
      <g transform="translate(-40 -36)">
        <Pen calm={calm} a={0.04} b={0.18} color={INK} d="M-38-62h76q9 0 9 9v42q0 9-9 9h-76q-9 0-9-9v-42q0-9 9-9z" />
        <Pen calm={calm} a={0.18} b={0.23} color={INK} d="M0-62q-3-16 4-28" />
        <Pen calm={calm} a={0.24} b={0.4} color="#2f86a6" d="M-54 10h108q4 34 0 68H-54q-4-34 0-68z" />
        <Pen calm={calm} a={0.41} b={0.48} color={INK} d="M-54 24q-38 2-46 42" /><Pen calm={calm} a={0.48} b={0.55} color={INK} d="M54 24q42-6 50-48" />
        <Pen calm={calm} a={0.55} b={0.6} color={INK} d="M-26 80v32h-14" /><Pen calm={calm} a={0.6} b={0.64} color={INK} d="M26 80v32h14" />
        <Pen calm={calm} a={0.64} b={0.7} color="#ee6c2b" d="M-28 32h26v22h-26zM16 34v22M32 34v22" />
        <At k={0.21} calm={calm}><circle cx="5" cy="-95" r="8" fill="#ee6c2b" /></At>
        <At k={0.26} calm={calm}><circle cx="-18" cy="-38" r="7" fill="#ee6c2b" /><circle cx="18" cy="-38" r="7" fill="#ee6c2b" /><path d="M-16-18q16 11 32 0" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" /></At>
      </g>
      <path d="M-232-140q6-18 34-20" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".9" />
      {/* controls */}
      {[-128, -56].map((y, i) => <g key={y} transform={`translate(232 ${y}) rotate(${i ? -50 : 34})`}><circle r="25" fill="#f4e9d3" {...O} /><path d="M0-4v-15" stroke={INK} strokeWidth="6" strokeLinecap="round" /></g>)}
      <path d="M212 4h40M212 20h40M212 36h40M212 52h40M212 68h40M212 84h40" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {/* the word */}
      <path d="M-196 136H116q12 0 12 12v44q0 12-12 12H-196q-12 0-12-12v-44q0-12 12-12z" fill="#0f4158" {...O} strokeWidth="5" />
      {WORD.map((w, i) => (
        <g key={i} transform={`translate(${-164 + i * 62} 170)`}>
          <rect x="-26" y="-27" width="52" height="54" rx="7" fill="#17394e" /><path d="M-11 15h22" stroke="#e9b957" strokeWidth="6" strokeLinecap="round" />
          <At k={w.k} calm={calm}><rect x="-26" y="-27" width="52" height="54" rx="7" fill="#fffbf2" /><path d={w.l === 'B' || w.l === 'T' ? EXTRA[w.l] : LETTERS[w.l]} fill={INK} transform="scale(.56)" /></At>
        </g>
      ))}
      <circle cx="160" cy="170" r="13" fill="#ffb36b" {...O} strokeWidth="5" className="dd-anim" style={{ animation: 'dd-blink 1.4s infinite' }} /><circle cx="204" cy="170" r="13" fill="#f4e9d3" {...O} strokeWidth="5" /><circle cx="246" cy="170" r="13" fill="#4fa9c4" {...O} strokeWidth="5" />
    </g>
  );
}

function Camera() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M0 60L-70 250M0 60L70 250M0 60V236" {...O} strokeWidth="20" /><path d="M0 60L-70 250M0 60L70 250M0 60V236" stroke="#8fcbd8" strokeWidth="8" />
      <path d="M-36 36h72l-14 34h-44z" fill="#d9a441" {...O} />
      <path d="M-84-66q74-10 176 0q12 2 12 14v72q0 14-12 15q-90 8-176 0q-14-1-14-15v-72q0-12 14-14z" fill="#2b7894" {...O} strokeWidth="7" />
      <path d="M-68-50q60-6 144 0" fill="none" stroke="#a9d7de" strokeWidth="6" />
      <path d="M-98-46l-46-16v80l46-16z" fill="#f4e9d3" {...O} strokeWidth="7" /><path d="M-144-66q-16 44 0 88" fill="none" stroke={INK} strokeWidth="10" />
      <path d="M-6-78h72l10 16H-14z" fill="#ee6c2b" {...O} /><circle cx="58" cy="-14" r="24" fill="#f4e9d3" {...O} /><path d="M58-14l11-13" stroke="#b63a1e" strokeWidth="6" />
      <circle cx="-64" cy="-24" r="10" fill="#ff7a4a" {...O} strokeWidth="4" className="dd-anim" style={{ animation: 'dd-blink 1.4s infinite' }} /><path d="M-76 8h60M-76 22h40" stroke="#a9d7de" strokeWidth="6" />
    </g>
  );
}

/** Heads of the audience: round, cat, rabbit, bear, horns… like the avatars of the game. */
const EARS = ['M-34-20l-2-44 30 20zM34-20l2-44-30 20z', 'M-22-38q-22-70 2-74 16 0 10 66zM22-38q22-70-2-74-16 0-10 66z', 'M-34-30a17 17 0 1 1 12-14zM34-30a17 17 0 1 0-12-14z', 'M-32-24q-26-10-20-42 8 18 32 22zM32-24q26-10 20-42-8 18-32 22z', ''];
function Head({ x, y, k, s = 1, hand }: { x: number; y: number; k: number; s?: number; hand?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}><g className="yd-bob" style={{ ['--i' as string]: k }}>
      {hand && <path d={`M${hand * 60} 60q${hand * 16}-60 ${hand * 6}-112`} fill="none" stroke="#071d2b" strokeWidth="26" strokeLinecap="round" />}
      <path d={`${EARS[k % 5]}M-46 6a46 46 0 0 1 92 0q0 34-20 44q40 8 48 60H-74q8-52 48-60q-20-10-20-44z`} fill="#071d2b" /><path d="M-40-18a46 46 0 0 1 60-22" fill="none" stroke="#d9a441" strokeWidth="4" strokeLinecap="round" opacity=".75" />
    </g></g>
  );
}
function Bubble({ x, y, i, flip, children }: { x: number; y: number; i: number; flip?: boolean; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}><g className="yd-bob" style={{ ['--i' as string]: i }}>
      <path d="M-34-38h68q14 0 14 14v34q0 14-14 14h-44l-18 20 2-20h-8q-14 0-14-14v-34q0-14 14-14z" fill="#fffbf2" {...O} transform={flip ? 'scale(-1 1)' : undefined} /><g transform="translate(0 -7)">{children}</g>
    </g></g>
  );
}
const Q = () => <><path d="M-10-7q1-13 11-13t11 11q0 7-7 10q-5 3-5 8" fill="none" stroke="#b63a1e" strokeWidth="7" strokeLinecap="round" /><circle cy="20" r="4.500" fill="#b63a1e" /></>;

function Lamp({ x, a }: { x: number; a: number }) {
  return (
    <g transform={`translate(${x} 96)`}><path d="M0 0v22" stroke={INK} strokeWidth="9" /><g transform={`translate(0 38) rotate(${a})`}><path d="M-22-18h44l12 40h-68z" fill="#d9a441" {...O} /><path d="M-34 22h68q-6 12-34 12t-34-12z" fill="#fff3cf" {...O} /></g></g>
  );
}

/** Wide screens: the whole set, 1600 × 900. */
export function StudioSet({ calm }: { calm: boolean }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="yd-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3cf" stopOpacity=".42" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" /></linearGradient>
        <pattern id="yd-dt" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="6" cy="6" r="2.700" fill={INK} /></pattern>
      </defs>
      {/* velvet at the side */}
      <path d="M1660 0H1512q-26 210 18 380q-46 40-20 90q34 170-6 300h160z" fill="#a5331a" stroke={INK} strokeWidth="7" /><path d="M1548 0q-20 220 14 400q8 190-14 370M1590 0q-14 230 6 410q8 180-6 360" fill="none" stroke="#6f1d0c" strokeWidth="9" /><path d="M1514 392q50 34 110 22" fill="none" stroke="#d9a441" strokeWidth="15" />
      {/* lights */}
      <path d="M700 150L880 690H1180zM1010 150L900 690H1300zM1330 150L1010 690H1330z" fill="url(#yd-cone)" />
      <path d="M560 84H1640M560 102H1640" stroke={INK} strokeWidth="8" /><path d="M560 102l30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18 30-18 30 18" fill="none" stroke={INK} strokeWidth="5" />
      <Lamp x={704} a={-18} /><Lamp x={1010} a={-4} /><Lamp x={1330} a={14} />
      {/* round stage */}
      <ellipse cx="1120" cy="706" rx="520" ry="84" fill={INK} /><ellipse cx="1120" cy="690" rx="512" ry="78" fill="#b63a1e" stroke={INK} strokeWidth="6" /><ellipse cx="1120" cy="672" rx="512" ry="78" fill="#f4e9d3" stroke={INK} strokeWidth="6" /><ellipse cx="1120" cy="672" rx="430" ry="62" fill="none" stroke="#d9a441" strokeWidth="9" /><ellipse cx="1120" cy="676" rx="300" ry="38" fill="url(#yd-dt)" opacity=".35" />
      <path d="M1360 690q70 34 30 74t40 60" fill="none" stroke={INK} strokeWidth="9" />
      <g transform="translate(1136 402) scale(.86)"><TvArt calm={calm} /></g>
      <g transform="translate(1500 548) scale(.74)"><Camera /></g>
      <g transform="translate(706 452)"><Mascot pose="draw" size={228} /></g>
      {/* audience, just above the desk */}
      <Bubble x={1128} y={628} i={1}><Q /></Bubble>
      <Head x={700} y={724} k={0} s={0.84} /><Head x={826} y={730} k={4} s={0.86} /><Head x={950} y={726} k={1} s={0.82} /><Head x={1076} y={730} k={2} s={0.88} hand={1} /><Head x={1210} y={724} k={3} s={0.84} /><Head x={1336} y={732} k={0} s={0.86} /><Head x={1452} y={726} k={2} s={0.82} /><Head x={1570} y={730} k={4} s={0.86} />
      <path d="M0 790H1600V900H0z" fill="#071d2b" />
    </svg>
  );
}

/** Phones and tablets: only the TV and Pío. */
export function StudioCard({ calm }: { calm: boolean }) {
  return (
    <svg viewBox="-330 -388 680 738" className="block h-full w-full overflow-visible" aria-hidden>
      <ellipse cx="20" cy="306" rx="400" ry="52" fill={INK} /><ellipse cx="20" cy="294" rx="394" ry="50" fill="#f4e9d3" stroke={INK} strokeWidth="6" /><ellipse cx="20" cy="294" rx="330" ry="38" fill="none" stroke="#d9a441" strokeWidth="8" />
      <g transform="translate(44 -14)"><TvArt calm={calm} /></g>
      <g transform="translate(-372 34)"><Mascot pose="draw" size={258} /></g>
    </svg>
  );
}
