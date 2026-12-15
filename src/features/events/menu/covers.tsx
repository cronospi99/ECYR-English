/* Cover art for the menu cards, drawn in code in each pack's own style (viewBox 360x150). */
import { useId } from 'react';
import type { EventCover } from '@/content/events/catalog';
import { Shield, Bunting } from '../bingo/Card';

const rays = (cx: number, cy: number, n: number, r: number, w: number) =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = a + w; return `M${cx},${cy} L${cx + Math.cos(a) * r},${cy + Math.sin(a) * r} L${cx + Math.cos(b) * r},${cy + Math.sin(b) * r}Z`; }).join('');

function Royal() {
  return (
    <>
      <rect width="360" height="150" fill="#14213D" />
      <path d={rays(180, 120, 18, 260, 0.1)} fill="#1F4E8C" opacity=".5" />
      <foreignObject x="0" y="0" width="360" height="26"><div style={{ width: 360 }}><Bunting n={11} /></div></foreignObject>
      <rect x="132" y="34" width="96" height="100" rx="4" fill="#FFFDF7" stroke="#C9A54A" strokeWidth="4" />
      <rect x="140" y="42" width="80" height="62" fill="#EFE7D6" stroke="#9C7A2B" strokeWidth="2" />
      <circle cx="180" cy="66" r="14" fill="#d9b48f" /><path d="M156,104 C158,84 170,80 180,80 C190,80 202,84 204,104Z" fill="#14213D" />
      <path d="M166,60 C166,46 194,46 194,60 C190,54 170,54 166,60Z" fill="#9a9a9a" />
      <rect x="150" y="112" width="60" height="6" rx="2" fill="#C9A54A" />
      <g transform="translate(150 6) scale(1.8)"><path d="M2,20 L4,6 L11,13 L16,3 L21,13 L28,6 L30,20Z" fill="#C9A54A" stroke="#9C7A2B" strokeWidth="1" /><circle cx="16" cy="2.5" r="2" fill="#8C1D2F" /></g>
      <g transform="translate(18 62)"><Shield size={70} /></g>
      <g transform="translate(260 62)"><Shield size={70} /></g>
      <circle cx="104" cy="122" r="15" fill="#8C1D2F" stroke="#5E111F" strokeWidth="2" /><path d="M96,128 L98,118 L102,122 L104,115 L106,122 L110,118 L112,128Z" fill="#5E111F" />
      <circle cx="256" cy="122" r="15" fill="#8C1D2F" stroke="#5E111F" strokeWidth="2" /><path d="M248,128 L250,118 L254,122 L256,115 L258,122 L262,118 L264,128Z" fill="#5E111F" />
    </>
  );
}
function Diya({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="ev-flame" d="M0,-34 C10,-22 12,-12 0,-4 C-12,-12 -10,-22 0,-34Z" fill="#F6B42C" stroke="#FFD977" strokeWidth="2" style={{ transformOrigin: '0 -4px' }} />
      <path d="M-34,-4 L34,-4 C32,16 16,24 0,24 C-16,24 -32,16 -34,-4Z" fill="#C2185B" stroke="#FFD977" strokeWidth="3" />
      <path d="M-24,6 L24,6" stroke="#F6B42C" strokeWidth="3" strokeDasharray="4 4" />
    </g>
  );
}
function Diwali({ tv }: { tv?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <>
      <defs><radialGradient id={`dg${id}`} cx=".5" cy=".7" r=".9"><stop offset="0" stopColor="#5B1A6B" /><stop offset="1" stopColor="#1B0832" /></radialGradient></defs>
      <rect width="360" height="150" fill={`url(#dg${id})`} />
      <path d={rays(180, 120, 24, 280, 0.12)} fill="#F6B42C" opacity=".16" />
      {[[30, 24], [70, 60], [320, 30], [290, 70], [130, 16], [236, 20]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2 : 3} fill="#FFD977" opacity=".8" />)}
      {tv ? (
        <>
          <rect x="90" y="18" width="180" height="108" rx="14" fill="#14100C" stroke="#F6B42C" strokeWidth="5" />
          <rect x="100" y="28" width="160" height="88" rx="8" fill="#2C0D4D" />
          <Diya x={180} y={84} s={1.05} />
          <circle cx="120" cy="46" r="10" fill="#C2185B" stroke="#FFD977" strokeWidth="2" /><text x="120" y="50" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFF7EA">B7</text>
          <path d="M150,132 L210,132 L218,142 L142,142Z" fill="#F6B42C" />
        </>
      ) : (
        <>
          <Diya x={180} y={96} s={1.5} /><Diya x={80} y={112} /><Diya x={280} y={112} />
          <circle cx="180" cy="120" r="58" fill="none" stroke="#F6B42C" strokeWidth="2" strokeDasharray="3 7" opacity=".6" />
        </>
      )}
    </>
  );
}
function Cellphone() {
  return (
    <>
      <rect width="360" height="150" fill="#F1F0F4" />
      <rect x="116" y="-14" width="128" height="176" rx="22" fill="#1B1C22" /><rect x="122" y="-8" width="116" height="164" rx="17" fill="#FFFFFF" />
      <rect x="160" y="-3" width="40" height="5" rx="2.5" fill="#1B1C22" />
      <path d="M130,26 h58 a9,9 0 0 1 9,9 v9 a9,9 0 0 1 -9,9 h-50 l-8,7 v-8 a9,9 0 0 1 -9,-9 v-8 a9,9 0 0 1 9,-9z" fill="#F1F0F4" stroke="#C8C6D0" />
      <path d="M170,66 h58 a9,9 0 0 1 9,9 v6 a9,9 0 0 1 -9,9 h-58 a9,9 0 0 1 -9,-9 v-6 a9,9 0 0 1 9,-9z" fill="#AC3853" />
      <text x="190" y="84" fontSize="9" fill="#fff" fontFamily="monospace">✓✓ Read</text>
      <circle cx="140" cy="108" r="3" fill="#65636F" /><circle cx="150" cy="108" r="3" fill="#65636F" opacity=".6" /><circle cx="160" cy="108" r="3" fill="#65636F" opacity=".3" />
      <path d="M52,40 c-8,-10 -22,0 -14,12 l14,14 l14,-14 c8,-12 -6,-22 -14,-12z" fill="#AC3853" /><path d="M300,90 c-6,-8 -18,0 -11,10 l11,11 l11,-11 c7,-10 -5,-18 -11,-10z" fill="#DE8896" />
      <circle cx="300" cy="34" r="14" fill="#2C7BE5" opacity=".2" /><text x="300" y="39" textAnchor="middle" fontSize="14" fill="#255E88" fontFamily="monospace">?</text>
    </>
  );
}
function Circuit() {
  return (
    <>
      <rect width="360" height="150" fill="#0F1922" />
      <g stroke="#2A3742" strokeWidth="2" fill="none"><path d="M0,30 H70 L90,50 H150" /><path d="M360,40 H290 L270,20 H220" /><path d="M0,110 H50 L70,130 H140" /><path d="M360,120 H300 L280,100 H230" /><path d="M180,0 V30 M180,150 V120" /></g>
      <g stroke="#A6572B" strokeWidth="3" fill="none" strokeDasharray="6 5"><path d="M90,50 H150 L170,70 H190" className="ev-wire" /><path d="M270,20 H220 L200,50" className="ev-wire" /></g>
      {[[70, 30], [150, 50], [290, 40], [220, 20], [50, 110], [140, 130], [300, 120], [230, 100]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="#17242F" stroke="#A6572B" strokeWidth="2" />)}
      <rect x="140" y="48" width="80" height="54" rx="6" fill="#17242F" stroke="#A6572B" strokeWidth="3" />
      {[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x={150 + i * 14} y="40" width="6" height="8" fill="#8A99A3" /><rect x={150 + i * 14} y="102" width="6" height="8" fill="#8A99A3" /></g>)}
      <path d="M176,58 L166,78 H180 L172,96 L196,70 H182 L190,58Z" fill="#E0C36A" />
      <circle cx="100" cy="82" r="8" fill="#5FC4B2" className="ev-led" style={{ filter: 'drop-shadow(0 0 6px #5FC4B2)' }} /><circle cx="260" cy="82" r="8" fill="#E0735A" />
      <path d="M244,40 l8,10 l-8,4 l8,10" stroke="#fff" strokeWidth="2" fill="none" opacity=".8" />
      <circle cx="30" cy="20" r="4" fill="#8A99A3" /><circle cx="330" cy="130" r="4" fill="#8A99A3" />
    </>
  );
}
function Medical() {
  return (
    <>
      <defs><linearGradient id="med-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#138A92" /><stop offset="1" stopColor="#08333A" /></linearGradient></defs>
      <rect width="360" height="150" fill="url(#med-bg)" />
      {[[30, 24], [96, 112], [262, 22], [330, 100], [316, 30], [60, 70]].map(([x, y], i) => <path key={i} transform={`translate(${x} ${y})`} d="M-3,-9 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-6 v-6 h6z" fill="#fff" opacity=".13" />)}
      <path d="M0,128 H92 L106,128 L116,100 L130,146 L142,118 L152,128 H360" fill="none" stroke="#BFE3E0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".75" />
      {/* stethoscope */}
      <g fill="none" stroke="#E6F6F4" strokeWidth="5" strokeLinecap="round"><path d="M254,30 v26 a22,22 0 0 0 44,0 v-26" /><path d="M276,78 v14 a20,20 0 0 0 40,0 v-8" /></g>
      <circle cx="316" cy="78" r="9" fill="#fff" stroke="#8FD3CE" strokeWidth="4" /><circle cx="254" cy="28" r="4" fill="#fff" /><circle cx="298" cy="28" r="4" fill="#fff" />
      {/* doctor's bag */}
      <path d="M150,52 v-8 a10,10 0 0 1 10,-10 h40 a10,10 0 0 1 10,10 v8" fill="none" stroke="#E6F6F4" strokeWidth="7" strokeLinecap="round" />
      <rect x="116" y="50" width="128" height="76" rx="14" fill="#FFFFFF" stroke="#0A4E55" strokeWidth="4" />
      <path d="M116,78 H244" stroke="#BFE3E0" strokeWidth="3" /><rect x="166" y="72" width="28" height="12" rx="4" fill="#8FD3CE" stroke="#0A4E55" strokeWidth="2" />
      <path d="M171,86 h18 v9 h9 v18 h-9 v9 h-18 v-9 h-9 v-18 h9z" fill="#D9485A" transform="translate(0 -2)" />
    </>
  );
}
/* Picture-card themes: gradient, scattered glyphs and one big illustration (viewBox 360x150). */
function Backdrop({ id, from, to, glyph, spots }: { id: string; from: string; to: string; glyph: string; spots: number[][] }) {
  return (
    <>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <rect width="360" height="150" fill={`url(#${id})`} />
      {spots.map(([x, y], i) => <path key={i} transform={`translate(${x} ${y}) scale(${i % 2 ? 0.8 : 1})`} d={glyph} fill="#fff" opacity=".13" />)}
    </>
  );
}
function Food() {
  return (
    <>
      <Backdrop id="cv-food" from="#E4702B" to="#3A1405" glyph="M-8,-8 h16 v16 h-16z" spots={[[30, 24], [96, 118], [262, 22], [330, 104], [318, 40], [60, 70]]} />
      <path d="M0,132 Q90,112 180,132 T360,128 V150 H0z" fill="#FFC08A" opacity=".25" />
      {/* plate with steam, fork and spoon */}
      <g fill="none" stroke="#FFE9D2" strokeWidth="4" strokeLinecap="round" opacity=".8"><path d="M164,38 q-8,-10 0,-18" /><path d="M180,36 q-8,-10 0,-18" /><path d="M196,38 q-8,-10 0,-18" /></g>
      <ellipse cx="180" cy="104" rx="78" ry="20" fill="#7A2F0C" opacity=".5" />
      <ellipse cx="180" cy="92" rx="76" ry="24" fill="#FFFFFF" stroke="#FFC08A" strokeWidth="4" />
      <ellipse cx="180" cy="90" rx="52" ry="14" fill="#FFE9D2" stroke="#F0B27F" strokeWidth="2" />
      <path d="M150,88 q10,-14 22,-4 q10,-12 24,-2 q10,-6 14,4 q-14,8 -30,6 q-16,4 -30,-4z" fill="#D9485A" />
      <circle cx="170" cy="84" r="4" fill="#9BD36B" /><circle cx="196" cy="86" r="3.5" fill="#FFC857" />
      <g fill="#FFE9D2" stroke="#7A2F0C" strokeWidth="2.5" strokeLinejoin="round"><path d="M70,40 v34 a7,7 0 0 0 5,6.6 V128 h6 V80.6 A7,7 0 0 0 86,74 V40 h-4 v22 h-3 V40 h-4 v22 h-3 V40z" /><path d="M286,40 c-9,5 -12,18 -12,30 0,8 4,11 8,12 V128 h8z" /></g>
    </>
  );
}
function Travel() {
  return (
    <>
      <Backdrop id="cv-travel" from="#2C86D4" to="#0A2A52" glyph="M-9,0 a5,5 0 0 1 9,-4 a6,6 0 0 1 11,3 a4,4 0 0 1 -1,8 h-17 a4,4 0 0 1 -2,-7z" spots={[[40, 30], [96, 112], [262, 24], [326, 96], [300, 52], [60, 76]]} />
      <path d="M0,142 H360" stroke="#9CCBF5" strokeWidth="4" opacity=".5" /><path d="M20,142 h30 M90,142 h30 M160,142 h30 M230,142 h30 M300,142 h30" stroke="#fff" strokeWidth="4" opacity=".6" />
      <path d="M40,118 Q180,40 330,34" fill="none" stroke="#FFD166" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
      {/* airplane */}
      <g transform="translate(180 76) rotate(-14) scale(2.4)">
        <path d="M-22,-3 L10,-3 C18,-3 22,-1 22,0 C22,1 18,3 10,3 L-22,3 C-24,3 -25,2 -25,0 C-25,-2 -24,-3 -22,-3z" fill="#FFFFFF" stroke="#0A2A52" strokeWidth="1.4" />
        <path d="M-4,-2 L-12,-15 H-8 L6,-2z M-4,2 L-12,15 H-8 L6,2z" fill="#DCEEFF" stroke="#0A2A52" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M-22,-2 L-26,-9 H-23 L-17,-2z" fill="#FFD166" stroke="#0A2A52" strokeWidth="1" />
        {[-8, -2, 4, 10].map((x) => <circle key={x} cx={x} cy="-0.5" r="1.1" fill="#1E88E5" />)}
      </g>
      <g transform="translate(284 96)"><rect x="-18" y="-8" width="36" height="40" rx="6" fill="#FFD166" stroke="#0A2A52" strokeWidth="3" /><path d="M-8,-8 v-6 h16 v6 M-8,0 v24 M8,0 v24" stroke="#0A2A52" strokeWidth="3" fill="none" /></g>
    </>
  );
}
function Jobs() {
  return (
    <>
      <Backdrop id="cv-jobs" from="#7260B8" to="#2A2140" glyph="M-7,-3 h14 v10 h-14z M-3,-3 v-4 h6 v4" spots={[[34, 26], [100, 116], [264, 22], [330, 100], [312, 50], [64, 72]]} />
      {/* desk with briefcase, laptop and mug */}
      <rect x="0" y="122" width="360" height="28" fill="#1B1430" opacity=".75" /><rect x="0" y="120" width="360" height="5" fill="#C3B3F0" opacity=".6" />
      <g transform="translate(180 84)">
        <path d="M-22,-24 v-10 a8,8 0 0 1 8,-8 h28 a8,8 0 0 1 8,8 v10" fill="none" stroke="#FFB84D" strokeWidth="7" strokeLinecap="round" />
        <rect x="-62" y="-26" width="124" height="62" rx="12" fill="#FFB84D" stroke="#5B3FB0" strokeWidth="4" />
        <path d="M-62,2 H62" stroke="#5B3FB0" strokeWidth="4" /><rect x="-12" y="-4" width="24" height="14" rx="4" fill="#fff" stroke="#5B3FB0" strokeWidth="3" />
      </g>
      <g transform="translate(70 86)"><rect x="-34" y="-30" width="68" height="44" rx="5" fill="#E9E3FA" stroke="#C3B3F0" strokeWidth="4" /><rect x="-28" y="-24" width="56" height="32" rx="2" fill="#5B4A9B" /><path d="M-20,2 l10,-10 l8,6 l12,-14 l14,16" stroke="#FFB84D" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M-42,14 H42 L36,22 H-36z" fill="#C3B3F0" /></g>
      <g transform="translate(290 98)"><path d="M-14,-20 h28 l-3,34 a6,6 0 0 1 -6,5 h-10 a6,6 0 0 1 -6,-5z" fill="#fff" stroke="#C3B3F0" strokeWidth="3" /><path d="M14,-12 h6 a7,7 0 0 1 0,16 h-8" fill="none" stroke="#C3B3F0" strokeWidth="3" /><path d="M-6,-34 q-6,-8 0,-14 M4,-34 q-6,-8 0,-14" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".6" /></g>
    </>
  );
}
function Animals() {
  const paw = 'M0,6 C-7,6 -10,12 -8,16 C-6,20 -2,18 0,18 C2,18 6,20 8,16 C10,12 7,6 0,6z M-12,-2 a4,5 0 1 0 0.1,0z M-4,-12 a4,5 0 1 0 0.1,0z M4,-12 a4,5 0 1 0 0.1,0z M12,-2 a4,5 0 1 0 0.1,0z';
  return (
    <>
      <Backdrop id="cv-animals" from="#3E9B4F" to="#0F2E1A" glyph={paw} spots={[[30, 28], [96, 116], [262, 24], [330, 100], [312, 48], [60, 72]]} />
      <path d="M0,128 Q60,104 120,126 T240,122 T360,124 V150 H0z" fill="#A6DDA4" opacity=".28" />
      {/* leaves */}
      <g fill="#A6DDA4" opacity=".8"><path d="M28,126 C14,104 22,78 46,70 C56,92 48,116 28,126z" /><path d="M332,126 C346,104 338,78 314,70 C304,92 312,116 332,126z" /></g>
      {/* big paw print */}
      <g transform="translate(180 82) scale(3.1)" fill="#FFFFFF" stroke="#2F7A3E" strokeWidth="1.2">
        <path d="M0,4 C-9,4 -13,11 -10,16 C-7,21 -3,18 0,18 C3,18 7,21 10,16 C13,11 9,4 0,4z" />
        <ellipse cx="-13" cy="-3" rx="4" ry="5.5" transform="rotate(-18 -13 -3)" /><ellipse cx="-5" cy="-13" rx="4" ry="5.5" transform="rotate(-6 -5 -13)" />
        <ellipse cx="5" cy="-13" rx="4" ry="5.5" transform="rotate(6 5 -13)" /><ellipse cx="13" cy="-3" rx="4" ry="5.5" transform="rotate(18 13 -3)" />
      </g>
      <circle cx="96" cy="40" r="5" fill="#FFD36B" /><circle cx="270" cy="112" r="5" fill="#FFD36B" opacity=".8" />
    </>
  );
}
export function Cover({ kind }: { kind: EventCover }) {
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="ev-cover-svg" aria-hidden>
      {kind === 'royal' && <Royal />}{kind === 'diwali' && <Diwali />}{kind === 'diwali-tv' && <Diwali tv />}{kind === 'cellphone' && <Cellphone />}{kind === 'circuit' && <Circuit />}{kind === 'medical' && <Medical />}{kind === 'food' && <Food />}{kind === 'travel' && <Travel />}{kind === 'jobs' && <Jobs />}{kind === 'animals' && <Animals />}
    </svg>
  );
}
/** Secret envelope with a red wax seal (Clue Hunt badge) and a moving magnifying glass. */
export function Envelope() {
  return (
    <svg viewBox="0 0 90 70" className="ev-env" aria-hidden>
      <rect x="4" y="12" width="64" height="44" rx="4" fill="#F1E4C3" stroke="#14100C" strokeWidth="4" />
      <path d="M4,14 L36,38 L68,14" fill="none" stroke="#14100C" strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="36" cy="38" r="9" fill="#C4412F" stroke="#14100C" strokeWidth="3" /><path d="M32,38 h8 M36,34 v8" stroke="#8E2A1E" strokeWidth="2" />
      <g className="ev-lens"><circle cx="64" cy="22" r="11" fill="#FBF6E6" fillOpacity=".7" stroke="#14100C" strokeWidth="4" /><path d="M72,30 L84,42" stroke="#14100C" strokeWidth="6" strokeLinecap="round" /><path d="M58,18 a7,7 0 0 1 6,-3" stroke="#fff" strokeWidth="2" fill="none" /></g>
    </svg>
  );
}
