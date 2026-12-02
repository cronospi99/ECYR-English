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
export function Cover({ kind }: { kind: EventCover }) {
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="ev-cover-svg" aria-hidden>
      {kind === 'royal' && <Royal />}{kind === 'diwali' && <Diwali />}{kind === 'diwali-tv' && <Diwali tv />}{kind === 'cellphone' && <Cellphone />}{kind === 'circuit' && <Circuit />}{kind === 'medical' && <Medical />}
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
