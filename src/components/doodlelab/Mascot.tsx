/* Pío — the game's mascot: a scarlet macaw who explores space with a pencil. Original drawing:
   bubble helmet, plain cream suit with blue panels, twin-tank jetpack. SVG + CSS transforms only.
   Poses: idle (breathes, looks around), draw (scribbles on a pad), think (atom of ideas),
   party (jumps with both wings up) and fly (jetpack on). */
import { useId, type CSSProperties } from 'react';

export type Pose = 'idle' | 'draw' | 'think' | 'party' | 'fly';

export const MASCOT_CSS = `
.pio{overflow:visible;display:block}
.pio g,.pio path,.pio circle,.pio ellipse{transform-box:view-box}
.pio .p-all{transform-origin:120px 240px;animation:pio-breathe 3.2s ease-in-out infinite}
.pio .p-head{transform-origin:120px 132px;animation:pio-look 7s cubic-bezier(.6,0,.3,1) infinite}
.pio .p-eye{transform-box:fill-box;transform-origin:center;animation:pio-blink 4.6s infinite}
.pio .p-pupil{animation:pio-gaze 7s cubic-bezier(.7,0,.2,1) infinite}
.pio .p-ant{transform-origin:120px 20px;animation:pio-ant 1.6s ease-in-out infinite}
.pio .p-tail{transform-origin:104px 208px;animation:pio-tail 2.4s ease-in-out infinite}
.pio .p-armL{transform-origin:80px 162px;animation:pio-armL 3.2s ease-in-out infinite}
.pio .p-armR{transform-origin:160px 162px;animation:pio-armR 3.2s ease-in-out infinite}
.pio .p-lamp{animation:pio-lamp 1.8s steps(2,jump-none) infinite}
.pio .p-flame{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)}
.pio .p-shadow{transform-box:fill-box;transform-origin:center}
@keyframes pio-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.012,.985)}}
@keyframes pio-look{0%,34%,100%{transform:rotate(0)}40%,58%{transform:rotate(-6deg)}66%,88%{transform:rotate(5deg)}}
@keyframes pio-gaze{0%,34%,100%{transform:translate(0,0)}40%,58%{transform:translate(-4px,1px)}66%,88%{transform:translate(4px,-2px)}}
@keyframes pio-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
@keyframes pio-ant{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(6deg)}}
@keyframes pio-tail{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(5deg)}}
@keyframes pio-armL{0%,100%{transform:rotate(0)}50%{transform:rotate(5deg)}}
@keyframes pio-armR{0%,100%{transform:rotate(0)}50%{transform:rotate(-4deg)}}
@keyframes pio-lamp{0%{opacity:1}100%{opacity:.25}}
.pio.draw .p-head{animation:pio-nod 1.4s ease-in-out infinite}
.pio.draw .p-pupil{animation:pio-follow .7s ease-in-out infinite alternate}
.pio.draw .p-armR{animation:pio-scrib .7s ease-in-out infinite alternate}
.pio .p-ink{stroke-dasharray:150;stroke-dashoffset:150;animation:pio-ink 2.8s cubic-bezier(.5,0,.5,1) infinite}
@keyframes pio-nod{0%,100%{transform:rotate(7deg)}50%{transform:rotate(10deg)}}
@keyframes pio-follow{from{transform:translate(2px,5px)}to{transform:translate(7px,6px)}}
@keyframes pio-scrib{0%{transform:rotate(-4deg) translate(-5px,1px)}40%{transform:rotate(3deg) translate(2px,-4px)}100%{transform:rotate(-2deg) translate(9px,2px)}}
@keyframes pio-ink{0%{stroke-dashoffset:150}70%,100%{stroke-dashoffset:0}}
.pio.think .p-head{animation:pio-ponder 4s ease-in-out infinite}
.pio.think .p-pupil{animation:none;transform:translate(5px,-6px)}
.pio.think .p-armL{animation:pio-chin 1.1s ease-in-out infinite alternate}
.pio .p-idea{transform-origin:206px 42px;animation:pio-idea 3s ease-in-out infinite}
.pio .p-orbit{transform-box:fill-box;transform-origin:center;animation:pio-spin 2.4s linear infinite}
@keyframes pio-ponder{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(-3deg)}}
@keyframes pio-chin{from{transform:rotate(-96deg)}to{transform:rotate(-103deg)}}
@keyframes pio-idea{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-5px) scale(1.05)}}
@keyframes pio-spin{to{transform:rotate(360deg)}}
.pio.party .p-all{animation:pio-jump .82s cubic-bezier(.3,0,.4,1) infinite}
.pio.party .p-shadow{animation:pio-shadow .82s cubic-bezier(.3,0,.4,1) infinite}
.pio.party .p-armL{animation:pio-hoorL .41s ease-in-out infinite alternate}
.pio.party .p-armR{animation:pio-hoorR .41s ease-in-out infinite alternate}
.pio.party .p-head{animation:pio-bop .82s ease-in-out infinite}
.pio.party .p-pupil{animation:none}
@keyframes pio-jump{0%,100%{transform:translateY(0) scale(1.07,.9)}14%{transform:translateY(-6px) scale(.95,1.07)}50%{transform:translateY(-30px) scale(1)}86%{transform:translateY(-4px) scale(.97,1.05)}}
@keyframes pio-shadow{0%,100%{transform:scale(1);opacity:.32}50%{transform:scale(.62);opacity:.14}}
@keyframes pio-hoorL{from{transform:rotate(112deg)}to{transform:rotate(142deg)}}
@keyframes pio-hoorR{from{transform:rotate(-112deg)}to{transform:rotate(-142deg)}}
@keyframes pio-bop{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
.pio.fly .p-all{transform-origin:120px 130px;animation:pio-hover 2.2s ease-in-out infinite}
.pio.fly .p-flame,.pio.party .p-flame{animation:pio-flame .16s steps(2,jump-none) infinite alternate}
.pio.fly .p-armL{animation:none;transform:rotate(38deg)}
.pio.fly .p-armR{animation:pio-point 2.2s ease-in-out infinite}
.pio.fly .p-head{animation:pio-lead 2.2s ease-in-out infinite}
@keyframes pio-hover{0%,100%{transform:translate(0,4px) rotate(13deg)}50%{transform:translate(3px,-10px) rotate(17deg)}}
@keyframes pio-point{0%,100%{transform:rotate(-78deg)}50%{transform:rotate(-88deg)}}
@keyframes pio-lead{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(-12deg)}}
@keyframes pio-flame{from{transform:scaleY(.8)}to{transform:scaleY(1.15)}}
@media (prefers-reduced-motion:reduce){.pio *{animation:none!important}.pio .p-ink{stroke-dashoffset:0}}
`;

const INK = '#0b2a3f', CREAM = '#f7eedd', SHADE = '#dccdb0', RED = '#e2532a', DEEP = '#b63a1e', BLUE = '#2f86a6', DARK = '#11506b', BRASS = '#e0ac49', PALE = '#cfe9ec';
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** The pencil that doubles as a rocket (tip up, centred on 0,0; 26 × 108). */
export function PencilRocket({ flame }: { flame?: boolean }) {
  return (
    <g>
      {flame && <path className="p-flame" d="M-9 50q-4 20 9 38q13-18 9-38z" fill="#ffd98a" stroke={RED} strokeWidth="4" strokeLinejoin="round" />}
      <path d="M-13 18l-15 24v14l15-8zM13 18l15 24v14l-15-8z" fill={RED} {...S} />
      <path d="M-13-24h26v72h-26z" fill={CREAM} {...S} />
      <path d="M5-22h6v68H5z" fill={SHADE} />
      <path d="M-13-6h26M-13 26h26" stroke={BLUE} strokeWidth="5" />
      <circle cy="10" r="6.5" fill={PALE} {...S} strokeWidth="3" />
      <path d="M-13-24L0-58l13 34z" fill="#f0c98f" {...S} />
      <path d="M-5.2-44.500L0-58l5.200 13.500q-5 4-10.400 0z" fill={INK} />
      <path d="M-13 48h26v7q-13 6-26 0z" fill={BRASS} {...S} />
    </g>
  );
}

function Wing({ side }: { side: -1 | 1 }) {
  // drawn hanging down from the shoulder at 0,0
  return (
    <g transform={`scale(${side} 1)`}>
      <path d="M-6 36q-2 22 8 34q8-4 9-12q7 1 9-7q7-1 7-9q3-8-3-14z" fill={BLUE} {...S} />
      <path d="M-2 40q0 14 5 20M9 38q1 10 4 14" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M-15 4Q-2-14 14 0q14 14 12 34q-16 12-34 6q-4-16-7-36z" fill={CREAM} {...S} />
      <path d="M14 2q11 13 9.500 31q-5 3.500-10 5q3-20-4-36z" fill={SHADE} />
      <path d="M-9 33q16 6 34-4l1 8q-17 10-34 5z" fill={RED} {...S} strokeWidth="3.500" />
    </g>
  );
}

export function Mascot({ pose = 'idle', size = 160, className, style }: { pose?: Pose; size?: number; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/\W/g, '');
  const air = pose === 'fly';
  return (
    <svg viewBox="0 0 240 260" width={size} height={size * (260 / 240)} className={`pio ${pose} ${className ?? ''}`} style={style} role="img" aria-label="Pío">
      <defs>
        <radialGradient id={`${id}g`} cx=".34" cy=".26" r=".85"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".42" stopColor="#d8f1f3" stopOpacity=".1" /><stop offset="1" stopColor="#4fa9c4" stopOpacity=".42" /></radialGradient>
        <pattern id={`${id}d`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3" cy="3" r="1.500" fill={INK} /></pattern>
        <clipPath id={`${id}h`}><circle cx="120" cy="82" r="62" /></clipPath>
        <clipPath id={`${id}b`}><path d="M120 126c34 0 47 26 47 56 0 32-20 50-47 50s-47-18-47-50c0-30 13-56 47-56z" /></clipPath>
      </defs>
      {!air && <ellipse className="p-shadow" cx="120" cy="250" rx="52" ry="7" fill={INK} opacity=".3" />}
      <g className="p-all">
        {/* tail */}
        <g className="p-tail">
          <path d="M100 206q-30 10-52 40q26 2 44-8z" fill={BLUE} {...S} />
          <path d="M104 208q-22 14-34 42q24-4 38-20z" fill={BRASS} {...S} />
          <path d="M112 212q-14 16-18 40q20-8 26-28z" fill={RED} {...S} />
        </g>
        {/* jetpack */}
        <g>
          <path className="p-flame" d="M58 208q-8 24 8 48q16-24 8-48z" fill="#ffd98a" stroke={RED} strokeWidth="5" strokeLinejoin="round" />
          <path className="p-flame" d="M166 208q-8 24 8 48q16-24 8-48z" fill="#ffd98a" stroke={RED} strokeWidth="5" strokeLinejoin="round" />
          <path d="M50 154q0-20 16-20t16 20v44H50zM158 154q0-20 16-20t16 20v44h-32z" fill={BLUE} {...S} />
          <path d="M50 166h32M158 166h32" stroke={CREAM} strokeWidth="6" />
          <path d="M55 198h22l5 11H50zM163 198h22l5 11h-32z" fill={BRASS} {...S} />
        </g>
        {/* boots */}
        <path d="M84 224h28v14q0 8-8 8H80q-7 0-6-7q1-6 10-8zM128 224h28v7q9 2 10 8q1 7-6 7h-24q-8 0-8-8z" fill={RED} {...S} />
        <path d="M80 240h30M130 240h30" stroke={INK} strokeWidth="3" />
        {/* suit */}
        <path d="M120 126c34 0 47 26 47 56 0 32-20 50-47 50s-47-18-47-50c0-30 13-56 47-56z" fill={CREAM} />
        <g clipPath={`url(#${id}b)`}>
          <path d="M66 130q24 46 8 110H50V130zM174 130q-24 46-8 110h24V130z" fill={BLUE} />
          <path d="M150 128q14 50-14 108h50V128z" fill={`url(#${id}d)`} opacity=".22" />
          <path d="M66 208q54 14 108 0v12q-54 14-108 0z" fill={BRASS} stroke={INK} strokeWidth="3.500" />
        </g>
        <path d="M120 126c34 0 47 26 47 56 0 32-20 50-47 50s-47-18-47-50c0-30 13-56 47-56z" fill="none" {...S} />
        {/* chest console */}
        <rect x="97" y="164" width="46" height="32" rx="9" fill={DARK} {...S} />
        <circle cx="110" cy="180" r="7" fill={CREAM} /><path d="M110 180l3.500-4.500" stroke={RED} strokeWidth="2.500" strokeLinecap="round" />
        <circle className="p-lamp" cx="127" cy="175" r="4" fill="#ff8a4a" /><circle cx="127" cy="186" r="3.500" fill={BRASS} /><path d="M134 174v14" stroke={PALE} strokeWidth="3" strokeLinecap="round" />
        {pose === 'draw' && (
          <g>
            <path d="M136 206l82-14 8 48-82 14z" fill="#fffdf6" {...S} />
            <path className="p-ink" d="M152 236q8-26 18-8t16-8t14 2t14-10" fill="none" stroke={RED} strokeWidth="5" strokeLinecap="round" />
          </g>
        )}
        <g className="p-armL"><g transform="translate(80 162)"><Wing side={-1} /></g></g>
        <g className="p-armR">
          {(pose === 'idle' || pose === 'think') && <g transform="translate(186 194) rotate(14) scale(.92)"><PencilRocket /></g>}
          {pose === 'draw' && <g transform="translate(193 194) rotate(208) scale(.62)"><PencilRocket /></g>}
          {pose === 'party' && <g transform="translate(184 226) rotate(190) scale(.8)"><PencilRocket /></g>}
          <g transform="translate(160 162)"><Wing side={1} /></g>
        </g>
        {/* collar */}
        <ellipse cx="120" cy="137" rx="47" ry="13" fill={BRASS} {...S} />
        <path d="M80 134q40 14 80 0" fill="none" stroke="#fff3cf" strokeWidth="3.500" strokeLinecap="round" />
        <g className="p-head">
          <g className="p-ant"><path d="M120 22V4" {...S} /><circle cx="120" cy="1" r="7.500" fill={RED} {...S} /></g>
          <circle cx="120" cy="82" r="62" fill="#a9d7de" opacity=".38" />
          <g clipPath={`url(#${id}h)`}>
            {/* neck, head, crest */}
            <path d="M84 150q-6-46 36-52q42 6 36 52z" fill={DEEP} />
            <path d="M104 48q-14-14-8-26q8 4 13 11q0-13 11-19q5 8 4 18q8-9 18-8q0 14-12 25z" fill={BRASS} {...S} />
            <ellipse cx="120" cy="86" rx="46" ry="43" fill={RED} {...S} />
            <path d="M150 54q24 26 6 60q-14 14-34 15q38-28 28-75z" fill={DEEP} opacity=".85" />
            <path d="M80 72q8-18 24-22" fill="none" stroke="#f58a5c" strokeWidth="6" strokeLinecap="round" />
            {/* face patch */}
            <path d="M86 84q-2-20 16-22q14 0 21 14q7-14 21-14q18 2 16 22q-2 20-20 22h-34q-18-2-20-22z" fill="#fff8e8" {...S} strokeWidth="3" />
            <path d="M90 97h9M92 103h9M148 97h9M146 103h9" stroke={RED} strokeWidth="2.500" strokeLinecap="round" />
            {/* eyes */}
            {[103, 143].map((x) => (
              <g key={x} className="p-eye">
                {pose === 'party'
                  ? <path d={`M${x - 10} 88q10-15 20 0`} fill="none" {...S} strokeWidth="5" />
                  : <><ellipse cx={x} cy="83" rx="11" ry="13" fill="#fff" stroke={INK} strokeWidth="3" /><g className="p-pupil"><circle cx={x} cy="84" r="7.500" fill={INK} /><circle cx={x + 3} cy="80.500" r="2.800" fill="#fff" /></g></>}
              </g>
            ))}
            <path d={pose === 'think' ? 'M92 66q10-8 20-2M134 60q11-6 20 4' : 'M93 65q9-6 19-1M134 64q10-5 19 1'} fill="none" {...S} strokeWidth="4.500" />
            {/* beak */}
            <path d="M112 108q12 8 23 0q0 18-10 20q-12-2-13-20z" fill={INK} />
            <path d="M107 96q3-14 17-14q15 0 18 14q2 12-7 18q-3 12-11 17q-6-6-7-15q-12-6-10-20z" fill={BRASS} {...S} />
            <path d="M115 92q4-5 11-4" fill="none" stroke="#fff3cf" strokeWidth="4" strokeLinecap="round" />
            <circle cx="117" cy="99" r="1.800" fill={INK} /><circle cx="131" cy="99" r="1.800" fill={INK} />
          </g>
          {/* glass */}
          <circle cx="120" cy="82" r="62" fill={`url(#${id}g)`} {...S} strokeWidth="4.500" />
          <path d="M72 74q4-28 28-40" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".9" />
          <path d="M71 90q0-2 0-3" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".9" />
          <path d="M168 104q-8 20-26 29" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".55" />
          <path d="M52 74h14v24H52q-6-12 0-24zM188 74h-14v24h14q6-12 0-24z" fill={BRASS} {...S} />
        </g>
        {pose === 'think' && (
          <g className="p-idea">
            <circle cx="206" cy="42" r="28" fill={CREAM} {...S} />
            <ellipse cx="206" cy="42" rx="38" ry="11" fill="none" stroke={BLUE} strokeWidth="3" transform="rotate(-24 206 42)" />
            <path d="M197 34q1-10 10-10t10 9q0 6-6 9q-5 3-5 8" fill="none" stroke={RED} strokeWidth="6" strokeLinecap="round" /><circle cx="206" cy="60" r="3.800" fill={RED} />
            <g className="p-orbit"><circle cx="206" cy="42" r="34" fill="none" /><circle cx="240" cy="42" r="5" fill={BRASS} stroke={INK} strokeWidth="2.500" /></g>
          </g>
        )}
      </g>
    </svg>
  );
}
