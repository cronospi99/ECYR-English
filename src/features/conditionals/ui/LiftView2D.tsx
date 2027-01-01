/* The Pressure Lift without WebGL: a section of the building with everything that decides a ride.
   It receives the same SceneState as the 3D scene and works nothing out by itself. */
import type { ReactNode } from 'react';
import { crewName } from '../crew';
import { mapOf } from '../maps';
import type { LiftPiece, LiftVars, LiftWhatIf } from '../maps/lift';
import { KINDS, type Kind } from '../rules';
import { boardingOf, idOf, sideOf } from '../roster';
import type { Target, ViewProps } from '../view';

const FILL: Record<Kind, string> = { X: '#ffa62b', Y: '#f4df4e', Z: '#ff6a58' };
/** Where the people of each group stand, from the shaft outwards. */
const SPOT: Record<Kind, readonly [number, number]> = { X: [50, 30], Y: [90, 70], Z: [183, 201] };
const DECK = 64, LOBBY = 142, LEVELS = { empty: 0.12, half: 0.5, full: 0.92 } as const;
/** The name of a piece, as on the brass labels: no article, no bracket. */
const nameOf = (p: LiftPiece) => mapOf('lift').parts[p].en.replace(/^the | \(.*\)$/g, '');

export default function LiftView2D({ scene: s, holo, lights, onPick }: ViewProps) {
  const v = s.vars as unknown as LiftVars, ghost = holo as LiftWhatIf | null, up = s.raftSide === 1;
  const lit = lights as readonly string[];
  const thing = (piece: LiftPiece) => ({ onClick: () => onPick({ type: 'thing', target: piece as Target }), className: lit.includes(piece) ? 'cnd-lit' : 'cnd-thing' });
  const tag = (x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'middle') => <text x={x} y={y} textAnchor={anchor} className="cnd-svg-t">{text}</text>;
  const aboard = boardingOf(s, s.load, s.crew);
  const cabinY = (up ? DECK : LOBBY) - 30, tankY = (up ? LOBBY : DECK) - 30;
  const level = LEVELS[up ? 'empty' : v.tank], water = ghost === 'dry-lobby' || v.lobby === 'low' ? 5 : 15;
  const on = (circuit: 'pump' | 'brake' | 'light') => v.power.includes(circuit);
  const leaves = (y: number, open: boolean, name: 'door-top' | 'door-bottom'): ReactNode => (
    <g {...thing(name)}>
      <rect x="106" y={y - 31} width="30" height="31" fill="transparent" />
      {(open ? [106, 133] : [106, 121.5]).map((x) => <rect key={x} x={x} y={y - 31} width={open ? 3 : 14.5} height="31" fill="#c5aa7d" opacity={open ? 1 : 0.85} />)}
    </g>
  );
  return (
    <svg className="cnd-svg" viewBox="0 0 250 152" role="img" aria-label="Diagram of the lift">
      <rect width="250" height="152" rx="3" fill="#14282c" />
      <rect x="0" y={DECK} width="250" height="4" fill="#8c7e61" />
      <rect x="0" y={LOBBY} width="250" height="10" fill="#4d4b3b" />
      {tag(246, DECK - 4, 'dry deck', 'end')}
      {/* the shaft, the wheel and the cable */}
      <rect x="102" y="10" width="68" height={LOBBY - 10} fill="#0d1a1c" stroke="#8c7e61" strokeWidth="1.5" />
      <g {...thing('cable')}>
        <path d={`M121 ${cabinY}V18M153 ${tankY}V18`} stroke="#e6d3a3" strokeWidth="1.6" strokeDasharray={v.cable === 'jammed' ? '3 2' : undefined} />
        {v.cable === 'jammed' && <path d="M115 21l12 8M127 21l-12 8" stroke="#ff7562" strokeWidth="2.4" />}
        <path d={`M117 18V${cabinY}h8V18Z`} fill="transparent" />
      </g>
      <g {...thing('brake')}>
        <path d="M121 18a16 9 0 0 1 32 0" fill="none" stroke="#c5aa7d" strokeWidth="4" />
        <rect x="131" y="5" width="12" height="7" rx="1.5" fill={v.brake === 'rusted' ? '#8a4b2b' : v.brake === 'worn' ? '#8c7e61' : '#62cfbb'} stroke={ghost === 'tight-brake' || ghost === 'brake-current' ? '#9ae8ff' : '#1c1105'} strokeWidth={ghost === 'tight-brake' || ghost === 'brake-current' ? 2 : 1} />
        {tag(174, 13, `${nameOf('brake')}: ${v.brake}`, 'start')}
      </g>
      <g {...thing('tank')}>
        <rect x="143" y={tankY} width="20" height="28" rx="2" fill="#0f130e" stroke="#c5aa7d" strokeWidth="2" />
        <rect x="145" y={tankY + 2 + 24 * (1 - level)} width="16" height={24 * level} fill="#62cfbb" />
        {ghost === 'full-tank' && <rect x="145" y={tankY + 3} width="16" height="22" fill="none" stroke="#9ae8ff" strokeWidth="1.6" strokeDasharray="3 2" />}
        {tag(153, tankY + (up ? -4 : 38), 'tank')}
      </g>
      <g {...thing('cabin')}>
        <rect x="105" y={cabinY} width="32" height="30" rx="2" fill={v.cabin === 'wet' ? '#1f5f6a' : '#3a2c1f'} stroke="#f2b98a" strokeWidth="2" />
      </g>
      {leaves(DECK, up || v.doors === 'top', 'door-top')}
      {leaves(LOBBY, !up && v.doors === 'bottom', 'door-bottom')}
      {/* the plant: generator with its three circuits, and the pump */}
      <g {...thing('generator')}>
        <rect x="4" y="96" width="30" height="16" rx="2" fill="#5f3a22" stroke="#d98a55" strokeWidth="1.5" />
        {(['pump', 'brake', 'light'] as const).map((c, i) => <circle key={c} cx={10.5 + i * 8.5} cy="104" r="3" fill={on(c) || (ghost === 'brake-current' && c === 'brake') ? '#ffd58c' : '#26150c'} stroke="#f2b98a" />)}
        {tag(4, 92, nameOf('generator'), 'start')}
      </g>
      <g {...thing('pump')}>
        <circle cx="236" cy="104" r="8" fill={on('pump') ? '#357077' : '#1a2521'} stroke="#d98a55" strokeWidth="2" />
        <path d="M236 96v16M228 104h16" stroke="#d98a55" strokeWidth="1.6" />
        {tag(246, 92, nameOf('pump'), 'end')}
      </g>
      {s.people.Y > 0 && (
        <g {...thing('lever')}>
          <path d={`M98 ${LOBBY}l-4 -14`} stroke="#e6d3a3" strokeWidth="2.4" /><circle cx="94" cy={LOBBY - 15} r="2.6" fill="#ff7562" />
        </g>
      )}
      {KINDS.flatMap((k) => Array.from({ length: s.people[k] }, (_, i) => {
        const id = idOf(k, i), far = sideOf(s, id, s.crew?.order) === 1, seat = aboard.indexOf(id), inside = seat >= 0;
        const x = inside ? 121 + (seat - (aboard.length - 1) / 2) * 10 : SPOT[k][i], y = inside ? cabinY + 20 : (far ? DECK : LOBBY) - 11;
        return (
          <g key={id} transform={`translate(${x} ${y})`} className="cnd-thing" onClick={() => onPick({ type: 'person', kind: k, index: i })}>
            <circle r={inside ? 6 : 9} fill={FILL[k]} stroke="#0d1418" />
            <text y={inside ? 3 : 4} textAnchor="middle" fontSize={inside ? 8.5 : 11} fontWeight="700" fill="#0d1418">{crewName(k, i)[0]}</text>
            <title>{crewName(k, i)}</title>
          </g>
        );
      }))}
      {/* the water of the lobby, in front of everybody's feet */}
      <rect x="0" y={LOBBY - water} width="250" height={water + 10} fill="#35808a" opacity=".45" pointerEvents="none" />
      {tag(246, LOBBY + 7.5, `${nameOf('lobby')}: ${v.lobby === 'high' ? 'flooded' : 'drained'}`, 'end')}
    </svg>
  );
}
