/* The same room drawn flat, for devices without WebGL: the booths with their lamps, the cords and the drawers of the file. */
import { t } from '@/lib/gameLang';
import type { Room } from '../scene';
import type { Beat } from './view';
import { Face } from './Icons';

const LAMP = { shut: '#3a2c1a', open: '#ffc766', heard: '#b98a48', honest: '#59e0a8', liar: '#ff6a52', slow: '#ffd23e' } as const, CORD = ['#ffb347', '#5fd3b0', '#ff7a5c', '#efe3b8'];
export default function Flat({ room, beat }: { room: Room; beat: Beat | null }) {
  const n = room.who.length, W = 100, x = (i: number) => (i - (n - 1) / 2) * W, shown = beat && 'pair' in beat ? [...room.cords, beat.pair] : room.cords;
  return (
    <svg className="tes-flat" viewBox={`${(-n * W) / 2 - 76} -14 ${n * W + 152} 218`} role="img" aria-label={t('The records room', 'La sala de archivos')}>
      <defs><linearGradient id="tes-gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffe3a6" /><stop offset=".45" stopColor="#c98a3c" /><stop offset="1" stopColor="#6d3f17" /></linearGradient><linearGradient id="tes-glass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1d4a3f" /><stop offset="1" stopColor="#0c1d18" /></linearGradient><radialGradient id="tes-lit"><stop offset="0" stopColor="#ffdf9a" /><stop offset="1" stopColor="#8a5a22" /></radialGradient></defs>
      {[-1, 1].map((s) => Array.from({ length: 4 }, (_, j) => { const e = j * 2 + (s > 0 ? 1 : 0), on = e < room.records, hot = room.picked.includes(e), act = beat && 'entry' in beat && beat.entry === e; return <g key={`${s}${j}`} className={`tes-drawer${act ? ` ${beat.k}` : ''}`}><rect x={s * ((n * W) / 2 + 38) - 30} y={22 + j * 40} width="60" height="34" rx="3" fill={on ? '#6b4020' : '#3a2413'} stroke={hot ? '#ffd9a0' : '#8a5f30'} strokeWidth={hot ? 3 : 1.500} /><rect x={s * ((n * W) / 2 + 38) - 15} y={28 + j * 40} width="30" height="11" rx="1.500" fill={on ? '#ffd58a' : '#7d6a48'} />{on && <text x={s * ((n * W) / 2 + 38)} y={37 + j * 40} textAnchor="middle" fontSize="10" fontWeight="700" fill="#2a1808">{e + 1}</text>}<circle cx={s * ((n * W) / 2 + 38)} cy={47 + j * 40} r="3" fill="url(#tes-gold)" /></g>; }))}
      {room.who.map((w, i) => { const on = room.speaking === i, s = room.signals[i]; return (
        <g key={w} transform={`translate(${x(i)} 0)`}>
          <path d="M-42 148V44L-24 24H24L42 44V148z" fill={on ? 'url(#tes-lit)' : 'url(#tes-glass)'} stroke="url(#tes-gold)" strokeWidth="6" strokeLinejoin="round" />
          <circle cy="8" r="10" fill={on ? '#fff0c4' : LAMP[s]} stroke="url(#tes-gold)" strokeWidth="4" className={on ? 'tes-beat' : ''} />
          <foreignObject x="-34" y="52" width="68" height="86" opacity={on || s !== 'shut' ? 1 : 0.45}><Face who={w} big /></foreignObject>
          <rect x="-46" y="146" width="92" height="42" rx="3" fill="#153028" stroke="url(#tes-gold)" strokeWidth="3" /><circle cy="167" r="13" fill="#2a1a0a" stroke="url(#tes-gold)" strokeWidth="5" />{[-30, 30].map((k) => <circle key={k} cx={k} cy="167" r="5" fill="#0a0a08" stroke="url(#tes-gold)" strokeWidth="3" />)}
        </g>); })}
      {shown.map(([a, b], i) => { const same = a === b, [l, r] = a <= b ? [a, b] : [b, a], x0 = x(l) + (same ? -30 : 30), x1 = x(r) + (same ? 30 : -30); return <path key={i} className={i >= room.cords.length ? 'tes-falls' : ''} d={`M${x0} 167Q${(x0 + x1) / 2} ${204 + i * 5} ${x1} 167`} fill="none" stroke={CORD[i % 4]} strokeWidth="4" strokeLinecap="round" />; })}
    </svg>
  );
}
