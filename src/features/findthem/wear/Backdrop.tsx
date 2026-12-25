import { memo, useMemo } from 'react';
import { INK } from '@/components/game/toy/art';
import { mulberry32 } from './traits';
import type { Season } from './wearData';

/**
 * Fondo de estación para Wear Them! (SVG vectorial + partículas CSS), con los colores planos y el contorno de la feria:
 * colinas, árboles propios de cada estación y partículas (nieve, pétalos, destellos, hojas). Quieto con movimiento reducido.
 */
const PAL: Record<Season, { sky: [string, string, string]; hills: [string, string]; ground: string; tree: string; crown: string[]; particle: string[] }> = {
  winter: { sky: ['#9fb9d6', '#cddbe9', '#eef3f8'], hills: ['#d9e4ef', '#e8eef5'], ground: '#ffffff', tree: '#5b4a42', crown: ['#f7fafd', '#e6eef6'], particle: ['#ffffff'] },
  spring: { sky: ['#7fc4ee', '#b9e2f7', '#eaf7ff'], hills: ['#9ed27a', '#b8e08f'], ground: '#a9db7f', tree: '#6b4b3a', crown: ['#ffc6dd', '#ffaed0', '#ffe1ec'], particle: ['#ffc3da', '#ffe0ec', '#ffffff'] },
  summer: { sky: ['#2f9ff0', '#78c8fa', '#d2efff'], hills: ['#58b866', '#7fcf6c'], ground: '#f3dc9e', tree: '#7a5638', crown: ['#3f9e4c', '#52b35a', '#2f8a43'], particle: ['#fff6c8'] },
  autumn: { sky: ['#f0b071', '#f7d3a1', '#fbeedb'], hills: ['#c9874a', '#d89c58'], ground: '#c98d4b', tree: '#5a3b2a', crown: ['#e2672a', '#f09a2b', '#c9461f', '#f2bf3a'], particle: ['#e2672a', '#f09a2b', '#c9461f', '#e5b33a'] },
};

function hill(y: number, amp: number, seed: number, w = 1600): string {
  const r = mulberry32(seed);
  const pts: string[] = [`M0 900 L0 ${y}`];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w;
    const yy = y - amp * (0.4 + 0.6 * r());
    const cx = x - w / n / 2;
    pts.push(i === 0 ? `L${x} ${yy}` : `Q${cx} ${yy - amp * 0.5 * r()} ${x} ${yy}`);
  }
  pts.push(`L${w} 900 Z`);
  return pts.join(' ');
}

function Tree({ x, y, s, season, seed }: { x: number; y: number; s: number; season: Season; seed: number }) {
  const p = PAL[season];
  const r = mulberry32(seed);
  const trunk = <path d={`M${-8 * s} 0 C${-6 * s} ${-40 * s} ${-5 * s} ${-80 * s} ${-3 * s} ${-120 * s} L${3 * s} ${-120 * s} C${5 * s} ${-80 * s} ${6 * s} ${-40 * s} ${8 * s} 0 Z`} fill={p.tree} />;
  if (season === 'winter') {
    // pino nevado
    const k = s * 1.5;
    return (
      <g transform={`translate(${x} ${y}) scale(${k})`} strokeWidth={5 / k}>
        <path d="M-9 0v-30H9V0z" fill={p.tree} />
        {[[-26, 58, 60], [-66, 48, 54], [-104, 36, 50]].map(([y0, w, h], i) => (
          <g key={i}><path d={`M${-w!} ${y0}Q0 ${y0! + 14} ${w} ${y0}L0 ${y0! - h!}z`} fill="#2f7d5b" /><path d={`M${-w! * 0.56} ${y0! - h! * 0.44}q${w! * 0.2} 12 ${w! * 0.38} 2q${w! * 0.18} 12 ${w! * 0.38} 0q${w! * 0.18} 10 ${w! * 0.36}-2L0 ${y0! - h!}z`} fill="#fff" /></g>
        ))}
      </g>
    );
  }
  if (season === 'summer') {
    // palmera
    const lean = (r() - 0.5) * 30 * s;
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d={`M${-7 * s} 0 Q${lean * 0.3} ${-90 * s} ${lean} ${-190 * s} L${lean + 6 * s} ${-188 * s} Q${lean * 0.3 + 10 * s} ${-90 * s} ${7 * s} 0 Z`} fill={p.tree} />
        {Array.from({ length: 7 }, (_, i) => {
          const a = -Math.PI + (i / 6) * Math.PI;
          const ex = Math.cos(a) * 95 * s, ey = Math.sin(a) * 40 * s + 25 * s;
          return <path key={i} d={`M${lean} ${-190 * s} q${ex * 0.5} ${-40 * s} ${ex} ${ey} q${-ex * 0.35} ${-28 * s} ${-ex} ${-ey}`} fill={p.crown[i % p.crown.length]} />;
        })}
      </g>
    );
  }
  const blobs = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    return { cx: Math.cos(a) * 42 * s * (0.6 + 0.4 * r()), cy: -150 * s + Math.sin(a) * 34 * s * (0.6 + 0.4 * r()), rr: (30 + 16 * r()) * s, c: p.crown[i % p.crown.length] };
  });
  return (
    <g transform={`translate(${x} ${y})`}>
      {trunk}
      {/* primero el contorno de todo el follaje y encima el relleno: queda una sola silueta */}
      {blobs.map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r={b.rr + 5} fill={INK} stroke="none" />)}
      {blobs.map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r={b.rr} fill={b.c} stroke="none" />)}
    </g>
  );
}

export const Backdrop = memo(function Backdrop({ season }: { season: Season }) {
  const p = PAL[season];
  const parts = useMemo(() => {
    const r = mulberry32(season.length * 977);
    const n = season === 'summer' ? 14 : season === 'winter' ? 70 : 34;
    return Array.from({ length: n }, (_, i) => ({ left: r() * 100, delay: -r() * 14, dur: 9 + r() * 9, size: season === 'winter' ? 3 + r() * 6 : season === 'summer' ? 40 + r() * 80 : 9 + r() * 9, c: p.particle[i % p.particle.length] as string, drift: (r() - 0.5) * 160, rot: r() * 360, top: r() * 70 }));
  }, [season, p.particle]);
  return (
    <div className="wt-bg pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs><linearGradient id={`wt-sky-${season}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.sky[0]} /><stop offset=".55" stopColor={p.sky[1]} /><stop offset="1" stopColor={p.sky[2]} /></linearGradient></defs>
        <rect width="1600" height="900" fill={`url(#wt-sky-${season})`} />
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <circle cx={1250} cy={170} r={60} fill={season === 'winter' ? '#f8fbff' : '#ffc928'} />
        {[[260, 170, 1], [690, 130, 0.7], [1010, 260, 0.85]].map(([x, y, k], i) => (
          <path key={i} transform={`translate(${x} ${y}) scale(${k})`} d="M-84 22c-34 0-34-42 0-42 4-40 66-44 78-12 30-14 62 4 56 32 30-2 32 22 6 22z" fill="#fff" />
        ))}
        <path d={hill(560, 120, 3)} fill={p.hills[0]} />
        <path d={hill(620, 90, 7)} fill={p.hills[1]} />
        {season === 'summer' && <path d="M-20 640h1640v90H-20z" fill="#2b9fd8" />}
        <path d="M-20 920V720Q400 690 800 705T1620 712V920z" fill={p.ground} />
        <Tree x={170} y={705} s={1.25} season={season} seed={1} />
        <Tree x={1420} y={700} s={1.45} season={season} seed={2} />
        <Tree x={1250} y={690} s={0.8} season={season} seed={3} />
        <Tree x={360} y={690} s={0.7} season={season} seed={4} />
        </g>
      </svg>
      {parts.map((q, i) => (
        <span key={i} className={`wt-p wt-p-${season}`}
          style={{ left: `${q.left}%`, top: season === 'summer' ? `${q.top}%` : undefined, width: q.size, height: season === 'autumn' ? q.size * 0.7 : q.size, background: q.c, animationDelay: `${q.delay}s`, animationDuration: `${q.dur}s`, ['--dx' as string]: `${q.drift}px`, ['--r' as string]: `${q.rot}deg` }} />
      ))}
      <style>{`
.wt-p{position:absolute;top:-4%;border-radius:50%;opacity:.9;will-change:transform;animation:wt-fall linear infinite}
.wt-p-spring{border-radius:60% 0 60% 0;opacity:.85}
.wt-p-autumn{border-radius:0 70% 0 70%;opacity:.95}
.wt-p-summer{background:radial-gradient(closest-side,rgba(255,250,210,.35),rgba(255,250,210,0))!important;animation:wt-shimmer ease-in-out infinite alternate}
@keyframes wt-fall{0%{transform:translate3d(0,0,0) rotate(var(--r))}100%{transform:translate3d(var(--dx),110vh,0) rotate(calc(var(--r) + 540deg))}}
@keyframes wt-shimmer{0%{transform:scale(.8);opacity:.2}100%{transform:scale(1.25);opacity:.7}}
@media (prefers-reduced-motion: reduce){.wt-p{animation:none!important;display:none}}
`}</style>
    </div>
  );
});
