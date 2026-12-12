/* Border Hop in the rubber-hose style of the events menu: "Hoppy", an original globe mascot with hose limbs,
   gloves and a suitcase, drawn with the shared kit (wobbly outlines that "boil" at 12 fps). */
import { useId, type CSSProperties } from 'react';
import { BLUE, Boil, blob, Eye, GLOVE, Glove, HatchDef, INK, RED, TEAL, wob, YEL, YEL_D } from '@/features/events/art/hose';

const SEA = '#5B9BC9', SEA_D = '#3E6F96', LAND = '#7FB069', LAND_D = '#4F8A3D';

export function Hoppy({ className, style, wave = true }: { className?: string; style?: CSSProperties; wave?: boolean }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 300 380" className={className} style={style} role="img" aria-label="Hoppy, the globe mascot, waving">
      <defs><HatchDef id={`gh${uid}`} /></defs>
      <ellipse cx="150" cy="366" rx="90" ry="10" fill={INK} opacity=".18" />
      <g className="ev-bob">
        <Boil>{(s) => {
          const body = blob(150, 196, 98, 98, s + 30, 2.2);
          return (
            <g strokeLinecap="round" strokeLinejoin="round">
              {/* legs */}
              <path d={wob([[122, 286], [108, 322], [114, 346]], s)} fill="none" stroke={INK} strokeWidth="15" />
              <path d={wob([[178, 286], [194, 322], [188, 346]], s + 3)} fill="none" stroke={INK} strokeWidth="15" />
              <path d={blob(104, 354, 24, 11, s + 20, 1)} fill={INK} /><path d={blob(200, 354, 24, 11, s + 25, 1)} fill={INK} />
              {/* suitcase arm */}
              <path d={wob([[60, 214], [36, 246], [36, 270]], s + 6)} fill="none" stroke={INK} strokeWidth="15" />
              <path d={wob([[60, 214], [36, 246], [36, 270]], s + 6)} fill="none" stroke={SEA} strokeWidth="6" />
              <g transform="translate(36 286)">
                <path d={blob(0, 22, 34, 24, s + 60, 1.4)} fill={RED} stroke={INK} strokeWidth="5" />
                <path d="M-12,-2 Q0,-14 12,-2" fill="none" stroke={INK} strokeWidth="5" />
                <path d={blob(-12, 18, 8, 6, s + 61, 0.8)} fill={YEL} stroke={INK} strokeWidth="3" />
                <path d={blob(12, 28, 7, 5, s + 62, 0.8)} fill={GLOVE} stroke={INK} strokeWidth="3" />
              </g>
              <Glove x={36} y={270} rot={180} s={s} />
              {/* body: a little planet */}
              <path d={blob(158, 204, 98, 98, s + 30, 2.2)} fill={SEA_D} />
              <path d={body} fill={SEA} />
              <clipPath id={`gc${uid}${s}`}><path d={body} /></clipPath>
              <g clipPath={`url(#gc${uid}${s})`}>
                <path d={blob(98, 150, 40, 30, s + 70, 3)} fill={LAND} stroke={LAND_D} strokeWidth="3" />
                <path d={blob(214, 236, 46, 34, s + 71, 3)} fill={LAND} stroke={LAND_D} strokeWidth="3" />
                <path d={blob(196, 120, 22, 14, s + 72, 2)} fill={LAND} stroke={LAND_D} strokeWidth="3" />
                <path d={blob(92, 262, 26, 18, s + 73, 2)} fill={LAND} stroke={LAND_D} strokeWidth="3" />
                <circle cx="210" cy="262" r="96" fill={`url(#gh${uid})`} />
                <path d="M52,196 Q150,226 248,196" fill="none" stroke={GLOVE} strokeWidth="2.5" opacity=".55" strokeDasharray="7 7" />
              </g>
              <path d={body} fill="none" stroke={INK} strokeWidth="6" />
              <path d={blob(150, 196, 98, 98, s + 36, 2.6)} fill="none" stroke={INK} strokeWidth="2" opacity=".6" transform="translate(1.5 1.5)" />
              <ellipse cx="94" cy="132" rx="14" ry="7" fill={GLOVE} opacity=".8" transform="rotate(-40 94 132)" />
              {/* travel hat */}
              <path d={blob(150, 104, 70, 12, s + 80, 1.2)} fill={YEL_D} stroke={INK} strokeWidth="5" />
              <path d={`M104,104 C104,66 196,66 196,104 Z`} fill={YEL} stroke={INK} strokeWidth="5" />
              <path d="M106,96 L194,96" stroke={RED} strokeWidth="9" />
              {/* face */}
              <Eye cx={120} cy={168} rx={20} ry={26} look={3} s={s} /><Eye cx={180} cy={168} rx={20} ry={26} look={-1} s={s + 4} />
              <path d={wob([[118, 212], [150, 232], [182, 212]], s + 9, 0.8)} fill={INK} stroke={INK} strokeWidth="5" />
              <path d={blob(150, 222, 12, 6, s + 90, 0.6)} fill={RED} />
              {/* waving arm */}
              <g className={wave ? 'ev-wave' : ''} style={{ transformOrigin: '238px 206px', transformBox: 'view-box' } as CSSProperties}>
                <path d={wob([[238, 206], [272, 184], [274, 138]], s + 8)} fill="none" stroke={INK} strokeWidth="15" />
                <path d={wob([[238, 206], [272, 184], [274, 138]], s + 8)} fill="none" stroke={SEA} strokeWidth="6" />
                <Glove x={274} y={138} rot={6} s={s + 1} />
              </g>
            </g>
          );
        }}</Boil>
      </g>
    </svg>
  );
}

/** Wheel pointer: a glove pointing down. */
export function Pointer({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 70" className={className} aria-hidden>
      <Boil>{(s) => (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d={wob([[30, 0], [30, 18]], s, 0.6)} stroke={INK} strokeWidth="12" fill="none" />
          <Glove x={30} y={22} rot={180} s={s} />
        </g>
      )}</Boil>
    </svg>
  );
}

export const WHEEL_COLS = [RED, YEL, BLUE, TEAL, '#D98B5F', '#9B7BB8'];
