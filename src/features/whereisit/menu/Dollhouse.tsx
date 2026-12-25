/** Casa de muñecas del inicio: un cuarto por ronda. Se sube del primer piso al ático; el elegido enciende la luz. */
import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { radioKeys } from '@/components/game/toy';
import { INK } from '@/components/game/toy/art';
import { t } from '@/lib/gameLang';
import { OUTDOOR, RoomArt } from './RoomArt';

export const PASS = 7;

export function Dollhouse({ rooms, value, onChange, best, nameOf, label }: { rooms: readonly string[]; value: string; onChange: (id: string) => void; best: (id: string) => number | undefined; nameOf: (id: string) => string; label: string }) {
  const perFloor = (rooms.length - 1) / 2; // 9 cuartos: 4 + 4 + ático; 7: 3 + 3 + ático
  return (
    <div className="dh" role="radiogroup" aria-label={label} onKeyDown={radioKeys} style={{ '--cols': perFloor } as CSSProperties}>
      <svg className="dh-roof" viewBox="-20 -46 600 226" aria-hidden stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <defs><pattern id="dh-tile" width="22" height="15" patternUnits="userSpaceOnUse"><path d="M0 0c0 14 22 14 22 0" fill="none" stroke="#7f1f18" strokeWidth="3" /></pattern></defs>
        <g className="dh-smoke" fill="#fff" strokeWidth="4"><circle cx="452" cy="-2" r="9" /><circle cx="462" cy="-18" r="12" /></g>
        <path d="M432 112V20h38v92z" fill="#8a4b1f" /><path d="M425 8h52v15h-52z" fill="#a9642f" />
        <path d="M280 2L0 180h560z" fill="#2b55b0" />
        {[118, 442].map((x) => <g key={x}><circle cx={x} cy="146" r="20" fill="#fff4dc" /><circle cx={x} cy="146" r="13" fill="#7fd0ff" strokeWidth="4" /><path d={`M${x} 133v26M${x - 13} 146h26`} strokeWidth="3.500" /></g>)}
        <Cat />
        <path d="M280-26L-14 161l14 21L280 4l280 178 14-21z" fill="#b8342a" /><path d="M280-26L-14 161l14 21L280 4l280 178 14-21z" fill="url(#dh-tile)" stroke="none" />
        <path d="M280-26L-14 161l14 21L280 4l280 178 14-21z" fill="none" />
        <path d="M280-23c-13-14 6-24 0-11 6-13 13 0 0 11z" fill="#ffc928" strokeWidth="4" />
      </svg>
      <div className="dh-body">
        {rooms.map((r, i) => {
          const attic = i === rooms.length - 1, on = r === value, b = best(r), passed = b !== undefined && b >= PASS;
          const style = { '--i': i, ...(attic ? {} : { gridRow: i < perFloor ? 2 : 1, gridColumn: (i % perFloor) + 1 }) } as CSSProperties;
          return (
            <button key={r} type="button" role="radio" data-testid={`room-${r}`} aria-checked={on} onClick={() => onChange(r)} className={attic ? 'rm attic' : 'rm'} style={style}>
              <span className="rm-in">
                <RoomArt id={r} className="rm-art" />
                <span className="rm-dusk" />
                <span className={OUTDOOR.has(r) ? 'rm-beam out' : 'rm-beam'} />
                {!OUTDOOR.has(r) && r !== 'classroom' && b === undefined && <span className="rm-lamp" style={r === 'kitchen' ? { left: '27%' } : undefined} aria-hidden><i /></span>}
                <span className="ty-sr">{t('Round', 'Ronda')} </span><span className="rm-no">{i + 1}</span>
                {b === undefined ? <span className="ty-sr">{t('Not played', 'Sin jugar')}</span> : <span className={passed ? 'rm-best ok' : 'rm-best'}>{passed && <Check size={14} strokeWidth={4.500} aria-label={t('Passed', 'Superada')} />}{b} / 10</span>}
                <span className="rm-name">{on && <Check size={15} strokeWidth={4.500} aria-hidden />}{nameOf(r)}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="dh-base" aria-hidden />
    </div>
  );
}

const Cat = () => (
  <g className="dh-cat" strokeWidth="4.500">
    <path className="dh-tail" d="M82 104c-24 2-30-20-18-28" fill="none" strokeWidth="13" /><path className="dh-tail" d="M82 104c-24 2-30-20-18-28" fill="none" stroke="#a9754a" strokeWidth="6" />
    <path d="M78 120c-6-34 6-48 24-48s28 12 26 34z" fill="#a9754a" />
    <path d="M84 60V34l13 9h16l13-9v26c0 14-9 21-21 21s-21-7-21-21z" fill="#a9754a" /><path d="M99 43v8M105 43v10M111 43v8" strokeWidth="3.500" stroke="#6b3f22" />
    <ellipse cx="105" cy="68" rx="10" ry="7" fill="#fff4dc" stroke="none" /><path d="M102 64h6l-3 4z" fill="#d8432f" strokeWidth="2.500" /><path d="M105 68v3" strokeWidth="2.500" />
    <g className="dh-eyes" stroke="none" fill={INK}><circle cx="95" cy="58" r="4.500" /><circle cx="115" cy="58" r="4.500" /><circle cx="96.500" cy="56.500" r="1.500" fill="#fff" /><circle cx="116.500" cy="56.500" r="1.500" fill="#fff" /></g>
  </g>
);
