/* The same room drawn flat, for devices without WebGL: the scale with its pieces, the test shelves, and the sub in its tank. */
import { t } from '@/lib/gameLang';
import { caseOf } from '../cases';
import type { PieceId } from '../room';
import type { Scene0 } from '../scene';
import { berths } from '../scene/layout';
import type { Dive } from './view';
import { PieceIcon } from './Icons';

const COUNT: [number, number][] = [[-1, 0], [1, 0], [-1, 1], [1, 1]];
function Pile({ ids, x, y, k = 34 }: { ids: readonly PieceId[]; x: number; y: number; k?: number }) {
  return <>{ids.map((id, i) => { const [a, r] = ids.length === 1 ? [0, 0] : ids.length === 3 && i === 2 ? [0, 1] : COUNT[i]; return <foreignObject key={id} x={x + (a * k) / 2 - k / 2} y={y - k * (r + 1)} width={k} height={k}><div className="bal-flat-piece"><PieceIcon id={id} /></div></foreignObject>; })}</>;
}
const Metal = () => <defs><linearGradient id="bal-gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffe3a6" /><stop offset=".45" stopColor="#c98a3c" /><stop offset="1" stopColor="#6d3f17" /></linearGradient><linearGradient id="bal-sea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4cc0a8" /><stop offset="1" stopColor="#0e4a45" /></linearGradient><radialGradient id="bal-hull" cx=".38" cy=".3" r=".8"><stop offset="0" stopColor="#ffcf9a" /><stop offset=".4" stopColor="#b9622c" /><stop offset="1" stopColor="#3d1a0c" /></radialGradient></defs>;

export default function Flat({ caseId, show, dive, moved }: { caseId: string; show: Scene0; dive: Dive | null; /** The dive has finished. */ moved: boolean }) {
  const c = caseOf(caseId), name = t('The ballast room', 'La sala de lastre');
  if (show.mode === 'load') {
    const list = berths(c), down = dive && !moved ? 1 : dive?.fate === 'steady' ? 1 : 0, cls = dive ? `go ${dive.fate}${dive.side < 0 ? ' left' : ''}` : '', boom = !!c.room.boom, U = 42;
    return (
      <svg className="bal-flat" viewBox={`${boom ? -150 : -160} -140 ${boom ? 360 : 320} 290`} role="img" aria-label={name} data-down={down}><Metal />
        <path d="M-22 -140V-26M22 -140V-26" stroke="#c98a3c" strokeWidth="3" strokeDasharray="5 3" />
        <rect x={-146} y={34} width={boom ? 350 : 292} height={110} fill="url(#bal-sea)" stroke="url(#bal-gold)" strokeWidth="6" rx="4" />
        <g className={`bal-sub ${cls}`}>
          {list.filter((b) => b.x).length > 0 && <path d={`M${list.find((b) => b.x < 0)!.x * U} -42H${list.find((b) => b.x > 0)!.x * U}`} stroke="url(#bal-gold)" strokeWidth="7" />}
          <circle r="34" fill="url(#bal-hull)" stroke="#ffd9a0" strokeWidth="2.500" /><circle r="17" fill="#ffdf9a" stroke="url(#bal-gold)" strokeWidth="7" />
          {list.map((b) => { const on = c.room.pieces.filter((p) => show.loading[p] === b.id), x = b.x * U, y = -b.y * U, w = Math.max(44, b.w * U); return (
            <g key={b.id} className={`bal-berth${show.lit === b.id ? ' lit' : ''}${dive?.place === b.id && dive.fate === 'gives-way' ? ' broken' : ''}`}>
              <path d={`M${x - w / 2} ${y}L${b.x ? x : x - w / 4} ${b.y > 0 ? -28 : b.x ? -42 : 20}M${x + w / 2} ${y}L${b.x ? x : x + w / 4} ${b.y > 0 ? -28 : b.x ? -42 : 20}`} stroke="#c98a3c" strokeWidth="2.500" />
              <rect x={x - w / 2} y={y} width={w} height="7" rx="2" fill="url(#bal-gold)" />
              {on.length > 2 && b.row === 3 ? on.map((p, i) => <Pile key={p} ids={[p]} x={x + (i - 1) * 34} y={y} />) : <Pile ids={on} x={x} y={y} />}
            </g>); })}
        </g>
      </svg>
    );
  }
  if (show.trial) {
    const rows = c.room.places.filter((p) => p.most ?? p.least);
    return <svg className="bal-flat" viewBox="-160 -10 320 290" role="img" aria-label={name}><Metal /><path d="M-62 4V276M62 4V276" stroke="url(#bal-gold)" strokeWidth="7" />
      {rows.map((p, i) => { const y = 74 + i * 86, on = p.id === show.trial; return <g key={p.id} className={`bal-berth${on ? ' lit' : ''}`}><rect x="-66" y={y} width="132" height="9" rx="2" fill="url(#bal-gold)" /><rect x="-26" y={y + 11} width="52" height="19" rx="3" fill="#0d2a20" stroke="#c98a3c" /><text x="0" y={y + 26} textAnchor="middle" fill="#ffe3a6" fontSize="15" fontWeight="700">{(p.most ?? p.least)! * 10}</text>{on && <><Pile ids={show.left} x={0} y={y} k={44} /><circle cx="84" cy={y} r="9" fill={show.gauge === 'yes' ? '#58f0a8' : show.gauge === 'no' ? '#ff6a4c' : '#5a4426'} stroke="#ffd9a0" strokeWidth="2" /></>}</g>; })}</svg>;
  }
  const long = !!c.room.longArm, r = long ? 62 : 100, a = (show.lean ?? 0) * 11, rad = (a * Math.PI) / 180, arms = [-r, r, ...(long ? [r * 2] : [])], k = c.room.pan > 2 ? 32 : 38;
  const pans = [show.left, show.long ? [] : show.right, ...(long ? [show.long ? show.right : []] : [])];
  return (
    <svg className="bal-flat" viewBox={`-160 -30 ${long ? 340 : 320} 290`} role="img" aria-label={name}><Metal />
      <path d="M-9 60L-13 234H13L9 60z" fill="#123a2c" stroke="url(#bal-gold)" strokeWidth="4" /><path d="M-52 252h104l-14-18h-76z" fill="url(#bal-gold)" /><path d="M-36 38a36 36 0 0 1 72 0z" fill="#f1dfae" stroke="url(#bal-gold)" strokeWidth="6" />
      {c.room.dial === 'colours' && <path d="M-27 34a27 27 0 0 1 9-17M27 34a27 27 0 0 0-9-17" stroke="#d2452c" strokeWidth="6" fill="none" />}{c.room.dial === 'colours' && <path d="M-17 16a27 27 0 0 1 12-6M17 16a27 27 0 0 0-12-6" stroke="#e9a02c" strokeWidth="6" fill="none" />}
      <g className="bal-turn" style={{ transform: `rotate(${(show.lean ?? 0) * 60}deg)`, transformOrigin: '0 38px' }}><path d="M0 38V12" stroke="#7a1f12" strokeWidth="4" strokeLinecap="round" /></g>
      <g className="bal-turn" style={{ transform: `rotate(${a}deg)`, transformOrigin: '0 62px' }}><path d={`M${-r} 62L0 50L${r} 62L0 74z`} fill="url(#bal-gold)" />{long && <path d={`M${r} 62H${r * 2}`} stroke="#b9622c" strokeWidth="6" />}</g>
      <circle cy="62" r="9" fill="url(#bal-gold)" />
      {arms.map((x, i) => <g key={x} className="bal-turn" style={{ transform: `translate(${x * Math.cos(rad)}px, ${62 + x * Math.sin(rad)}px)` }}><path d={`M0 0L${-k} 104M0 0L${k} 104`} stroke="#c98a3c" strokeWidth="2.500" /><path d={`M${-k - 8} 104h${k * 2 + 16}q-4 15-20 15h${-k * 2 + 24}q-16 0-20-15z`} fill="url(#bal-gold)" /><Pile ids={pans[i]} x={0} y={104} k={k} /></g>)}
    </svg>
  );
}
