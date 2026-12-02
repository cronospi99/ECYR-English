import { memo, type ReactNode } from 'react';
import { mulberry32 } from './traits';

export type SceneId = 'park' | 'station' | 'festival' | 'beach';
export const SCENES: { id: SceneId; label: string; emoji: string }[] = [
  { id: 'park', label: 'Park', emoji: '🌳' },
  { id: 'station', label: 'Station', emoji: '🚉' },
  { id: 'festival', label: 'Festival', emoji: '🎪' },
  { id: 'beach', label: 'Beach', emoji: '🏖️' },
];

interface P { scene: SceneId; w: number; h: number; seed: number }
const OUT = '#3b2a20';

const Tree = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-9} y={-70} width={18} height={70} rx={5} fill="#8a5a3c" stroke={OUT} strokeWidth={3} />
    <circle cx={0} cy={-120} r={62} fill="#4fae5b" stroke={OUT} strokeWidth={3} />
    <circle cx={-38} cy={-92} r={38} fill="#5cc268" />
    <circle cx={40} cy={-96} r={34} fill="#45a352" />
  </g>
);
const Bench = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={OUT} strokeWidth={3}>
    <rect x={-50} y={-44} width={100} height={12} rx={3} fill="#b9794a" />
    <rect x={-50} y={-24} width={100} height={12} rx={3} fill="#c88a58" />
    <path d="M-42 -12v20M42 -12v20" fill="none" />
  </g>
);
const Umbrella = ({ x, y, s, c }: { x: number; y: number; s: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={OUT} strokeWidth={3}>
    <path d="M0 -150V0" fill="none" strokeWidth={5} />
    <path d="M-90 -140Q0 -230 90 -140Z" fill={c} />
    <path d="M-30 -140Q-20 -200 0 -190Q20 -200 30 -140Z" fill="#fff" fillOpacity={0.7} stroke="none" />
  </g>
);
const Flags = ({ x1, x2, y, sag, n }: { x1: number; x2: number; y: number; sag: number; n: number }) => {
  const cols = ['#e8473f', '#f7d23c', '#3aa85f', '#2c5fc2', '#f08f26', '#8b5fcf'];
  const els: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x1 + (x2 - x1) * t;
    const yy = y + Math.sin(t * Math.PI) * sag;
    els.push(<path key={i} d={`M${x - 14} ${yy}L${x + 14} ${yy}L${x} ${yy + 38}Z`} fill={cols[i % cols.length]} stroke={OUT} strokeWidth={2} />);
  }
  return (
    <g>
      <path d={`M${x1} ${y}Q${(x1 + x2) / 2} ${y + sag * 2} ${x2} ${y}`} fill="none" stroke={OUT} strokeWidth={3} />
      {els}
    </g>
  );
};

function Park({ w, h, r }: { w: number; h: number; r: () => number }) {
  const trees = Array.from({ length: Math.round(w / 260) }, () => ({ x: r() * w, s: 0.5 + r() * 0.5 }));
  const benches = Array.from({ length: Math.round(w / 700) }, () => ({ x: 100 + r() * (w - 200), y: h * (0.5 + r() * 0.1), s: 0.6 }));
  return (
    <>
      <rect width={w} height={h * 0.45} fill="url(#ftSkyPark)" />
      {[0.1, 0.4, 0.75].map((c, i) => (
        <g key={i} fill="#fff" opacity={0.85}><ellipse cx={w * c} cy={h * 0.1 + i * 30} rx={110} ry={34} /><ellipse cx={w * c + 70} cy={h * 0.1 + i * 30 - 20} rx={70} ry={30} /></g>
      ))}
      <path d={`M0 ${h * 0.4}Q${w * 0.25} ${h * 0.3} ${w * 0.5} ${h * 0.39}T${w} ${h * 0.37}V${h * 0.5}H0Z`} fill="#8fd08a" />
      {trees.map((t, i) => <Tree key={i} x={t.x} y={h * 0.44} s={t.s} />)}
      <rect y={h * 0.42} width={w} height={h * 0.58} fill="#7ccf6e" />
      <path d={`M${w * 0.15} ${h}L${w * 0.42} ${h * 0.42}H${w * 0.5}L${w * 0.7} ${h}Z`} fill="#e8d3a8" opacity={0.9} />
      <rect y={h * 0.55} width={w} height={h * 0.14} fill="#6fc062" opacity={0.6} />
      <rect y={h * 0.78} width={w} height={h * 0.22} fill="#69b85d" opacity={0.55} />
      {benches.map((b, i) => <Bench key={i} {...b} />)}
      {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={r() * w} cy={h * (0.5 + r() * 0.5)} r={5} fill={['#fff', '#ffd23f', '#ff8fb1'][i % 3]} />)}
    </>
  );
}

function Station({ w, h, r }: { w: number; h: number; r: () => number }) {
  const pillars = Array.from({ length: Math.round(w / 420) + 1 }, (_, i) => (i + 0.5) * (w / (Math.round(w / 420) + 1)));
  return (
    <>
      <rect width={w} height={h * 0.5} fill="#d8dde6" />
      <rect width={w} height={h * 0.08} fill="#8a93a5" />
      {pillars.map((x, i) => (
        <g key={i}>
          <rect x={x - 28} y={h * 0.08} width={56} height={h * 0.42} fill="#b9c1cf" stroke={OUT} strokeWidth={3} />
          <circle cx={x} cy={h * 0.17} r={34} fill="#fff" stroke={OUT} strokeWidth={4} />
          <path d={`M${x} ${h * 0.17}V${h * 0.17 - 22}M${x} ${h * 0.17}L${x + 16} ${h * 0.17 + 8}`} stroke={OUT} strokeWidth={4} />
          <rect x={x + 60} y={h * 0.2} width={110} height={56} rx={6} fill="#fff" stroke={OUT} strokeWidth={3} />
        </g>
      ))}
      {Array.from({ length: Math.round(w / 300) }, (_, i) => <rect key={i} x={60 + i * 300 + r() * 40} y={h * 0.3} width={150} height={h * 0.13} fill="#9fd0ee" stroke={OUT} strokeWidth={3} />)}
      <rect y={h * 0.5} width={w} height={h * 0.1} fill="#6b7387" />
      <rect y={h * 0.53} width={w} height={5} fill="#c9ccd6" /><rect y={h * 0.57} width={w} height={5} fill="#c9ccd6" />
      <rect y={h * 0.6} width={w} height={h * 0.4} fill="#9aa3b2" />
      <rect y={h * 0.6} width={w} height={h * 0.012} fill="#f7d23c" />
      {Array.from({ length: Math.round(w / 160) }, (_, i) => <rect key={i} x={i * 160} y={h * 0.62} width={80} height={h * 0.38} fill="#a9b1be" opacity={0.6} />)}
      <rect y={h * 0.76} width={w} height={h * 0.24} fill="#8e97a7" opacity={0.5} />
    </>
  );
}

function Festival({ w, h, r }: { w: number; h: number; r: () => number }) {
  const stalls = Array.from({ length: Math.round(w / 380) }, (_, i) => ({ x: 80 + i * (w - 200) / Math.round(w / 380), c: ['#e8473f', '#2c5fc2', '#3aa85f', '#f08f26'][i % 4] as string }));
  return (
    <>
      <rect width={w} height={h * 0.45} fill="url(#ftSkyFest)" />
      <circle cx={w * 0.78} cy={h * 0.32} r={110} fill="#ffd66b" opacity={0.9} />
      <path d={`M0 ${h * 0.42}Q${w * 0.3} ${h * 0.34} ${w * 0.6} ${h * 0.41}T${w} ${h * 0.4}V${h * 0.5}H0Z`} fill="#7a5a8a" />
      <rect x={w * 0.36} y={h * 0.27} width={w * 0.28} height={h * 0.2} fill="#5b3f78" stroke={OUT} strokeWidth={4} />
      <rect x={w * 0.34} y={h * 0.43} width={w * 0.32} height={h * 0.04} fill="#8a6a3c" stroke={OUT} strokeWidth={3} />
      {[0.4, 0.5, 0.6].map((c, i) => <circle key={i} cx={w * c} cy={h * 0.3} r={12} fill="#ffe27a" />)}
      {stalls.map((s, i) => (
        <g key={i} stroke={OUT} strokeWidth={3}>
          <rect x={s.x} y={h * 0.36} width={230} height={h * 0.1} fill="#e8d3a8" />
          <path d={`M${s.x - 14} ${h * 0.36}h258l-18 -50h-222z`} fill={s.c} />
          {[0, 1, 2, 3].map((k) => <path key={k} d={`M${s.x + 20 + k * 58} ${h * 0.36 - 50}l8 50h-30z`} fill="#fff" opacity={0.85} stroke="none" />)}
        </g>
      ))}
      <rect y={h * 0.47} width={w} height={h * 0.53} fill="#d9a066" />
      <rect y={h * 0.6} width={w} height={h * 0.15} fill="#c98f58" opacity={0.6} />
      <rect y={h * 0.82} width={w} height={h * 0.18} fill="#bf834e" opacity={0.6} />
      <Flags x1={0} x2={w / 2} y={h * 0.05} sag={34} n={Math.round(w / 140)} />
      <Flags x1={w / 2} x2={w} y={h * 0.05} sag={34} n={Math.round(w / 140)} />
      <Flags x1={0} x2={w} y={h * 0.14} sag={46} n={Math.round(w / 110)} />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={r() * w} cy={h * (0.55 + r() * 0.4)} r={4} fill="#fff3b0" />)}
    </>
  );
}

function Beach({ w, h, r }: { w: number; h: number; r: () => number }) {
  const ums = Array.from({ length: Math.round(w / 520) }, () => ({ x: 100 + r() * (w - 200), y: h * (0.56 + r() * 0.2), s: 0.7 + r() * 0.5, c: ['#e8473f', '#f7d23c', '#2c5fc2', '#3aa85f', '#f4a6c6'][Math.floor(r() * 5)] as string }));
  return (
    <>
      <rect width={w} height={h * 0.35} fill="url(#ftSkyBeach)" />
      <circle cx={w * 0.15} cy={h * 0.12} r={80} fill="#fff4b3" />
      <rect y={h * 0.32} width={w} height={h * 0.2} fill="#2fa8d8" />
      <path d={`M0 ${h * 0.34}${Array.from({ length: Math.round(w / 140) }, () => "q35 -14 70 0t70 0").join('')}`} fill="none" stroke="#bfeaf7" strokeWidth={5} opacity={0.8} transform={`translate(0 ${0})`} />
      <path d={`M0 ${h * 0.4}${Array.from({ length: Math.round(w / 140) }, () => 'q35 -14 70 0t70 0').join('')}`} fill="none" stroke="#bfeaf7" strokeWidth={5} opacity={0.6} />
      <path d={`M0 ${h * 0.5}Q${w * 0.3} ${h * 0.45} ${w * 0.6} ${h * 0.5}T${w} ${h * 0.49}V${h}H0Z`} fill="#f3dfa2" />
      <path d={`M0 ${h * 0.5}Q${w * 0.3} ${h * 0.45} ${w * 0.6} ${h * 0.5}T${w} ${h * 0.49}`} fill="none" stroke="#fff" strokeWidth={8} opacity={0.8} />
      <rect y={h * 0.62} width={w} height={h * 0.16} fill="#ecd490" opacity={0.6} />
      <rect y={h * 0.82} width={w} height={h * 0.18} fill="#e5c97f" opacity={0.6} />
      {ums.map((u, i) => <Umbrella key={i} x={u.x} y={u.y} s={u.s} c={u.c} />)}
      {Array.from({ length: Math.round(w / 500) + 1 }, (_, i) => (
        <rect key={i} x={r() * w} y={h * (0.6 + r() * 0.35)} width={150} height={60} rx={6} fill={['#e8473f', '#3aa85f', '#f4a6c6'][i % 3]} stroke={OUT} strokeWidth={3} opacity={0.9} />
      ))}
    </>
  );
}

/** Fondo en capas: cielo, fondo lejano, 3 franjas de suelo y primer plano. */
export const SceneBg = memo(function SceneBg({ scene, w, h, seed }: P) {
  const r = mulberry32(seed * 31 + scene.length);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <linearGradient id="ftSkyPark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fd9ff" /><stop offset="1" stopColor="#d9f1ff" /></linearGradient>
        <linearGradient id="ftSkyFest" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b4b9a" /><stop offset=".6" stopColor="#ff8f7a" /><stop offset="1" stopColor="#ffb88a" /></linearGradient>
        <linearGradient id="ftSkyBeach" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6cc4ee" /><stop offset="1" stopColor="#c9ecfb" /></linearGradient>
      </defs>
      {scene === 'park' && <Park w={w} h={h} r={r} />}
      {scene === 'station' && <Station w={w} h={h} r={r} />}
      {scene === 'festival' && <Festival w={w} h={h} r={r} />}
      {scene === 'beach' && <Beach w={w} h={h} r={r} />}
    </svg>
  );
});

/** Primer plano (por encima de los personajes, sin interacción). */
export const SceneFg = memo(function SceneFg({ scene, w, h }: Omit<P, 'seed'>) {
  const c = scene === 'park' ? '#4f9f4a' : scene === 'beach' ? '#d9bd6d' : scene === 'station' ? '#7c8596' : '#b5733f';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      <path d={`M0 ${h}V${h * 0.975}${Array.from({ length: Math.round(w / 45) }, (_, i) => `q22 -${12 + (i % 3) * 6} 45 0`).join('')}V${h}Z`} fill={c} stroke={OUT} strokeWidth={3} />
    </svg>
  );
});
