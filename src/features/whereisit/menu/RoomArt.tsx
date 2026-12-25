/**
 * Viñetas SVG de las habitaciones (120×90, el piso empieza en y=62). La pared y el piso se dibujan muy por fuera del
 * marco: así llenan un cuarto de cualquier proporción. El color de la pared sale de --rw (se vuelve amarilla al
 * encender la luz). Las clases lv-* dan vida a una pieza y solo se mueven en el cuarto encendido (menu.css).
 */
import type { ReactNode } from 'react';
import { INK } from '@/components/game/toy/art';

const W = '#8a4b1f', W2 = '#b57638', P = '#fff4dc', SUN = '#ffc928', RED = '#b8342a', BLUE = '#2b55b0', GREEN = '#1f7a3d', SKY = '#7fd0ff';
const wall = (c: string) => <rect x="-200" y="-300" width="520" height="362" style={{ fill: `var(--rw, ${c})` }} stroke="none" />;
const floor = (c: string) => <path d="M-200 62h520v120h-520z" fill={c} />;
const thin = { strokeWidth: 1.8 } as const;

const ART: Record<string, ReactNode> = {
  'living-room': (
    <>
      {wall('#f3c98b')}{floor('#c98a4b')}
      <ellipse cx="58" cy="79" rx="50" ry="9" fill={RED} /><ellipse cx="58" cy="79" rx="38" ry="5.5" fill="none" stroke={P} />
      <path d="M8 12h28v21H8z" fill={P} /><path d="M12 16h20v13H12z" fill={SKY} {...thin} /><path d="M12 29l7-8 5 5 3-3 5 6z" fill={GREEN} {...thin} />
      <g className="lv-peek"><path d="M62 38V24l5 4h8l5-4v14z" fill="#a9754a" /><circle cx="67.5" cy="33" r="1.7" fill={INK} stroke="none" /><circle cx="74.5" cy="33" r="1.7" fill={INK} stroke="none" /></g>
      <rect x="24" y="36" width="66" height="28" rx="9" fill={BLUE} /><path d="M57 38v18" />
      <rect x="28" y="55" width="58" height="16" rx="5" fill="#3f6fd6" /><path d="M57 55v16" {...thin} />
      <rect x="16" y="47" width="15" height="26" rx="7" fill={BLUE} /><rect x="83" y="47" width="15" height="26" rx="7" fill={BLUE} />
      <rect x="32" y="43" width="14" height="14" rx="3" fill={SUN} transform="rotate(-14 39 50)" /><rect x="69" y="43" width="14" height="14" rx="3" fill="#d8432f" transform="rotate(12 76 50)" />
      <path d="M108 30v46M101 77h14" /><path d="M99 31l4-15h10l4 15z" fill={SUN} />
    </>
  ),
  bathroom: (
    <>
      {wall('#bfe6f2')}<path d="M-60 6h240M-60 25h240M-60 44h240M4 -40V62M26 -40V62M48 -40V62M70 -40V62M92 -40V62M114 -40V62" stroke="#8cc5d8" strokeWidth="1.4" />{floor('#8fc3d4')}
      <ellipse cx="20" cy="26" rx="12" ry="15" fill="#fff" /><path d="M14 24l7-8M16 33l10-12" stroke={SKY} />
      <path d="M17 58h7v20h-7z" fill="#fff" /><path d="M5 49h31c0 8-6 12-15 12S5 57 5 49z" fill="#fff" /><path d="M20 49v-5h5" />
      <path d="M107 46V13H95" strokeWidth="3.500" /><path d="M87 20a8 8 0 0 1 16 0z" fill="#fff" />
      <circle cx="56" cy="43" r="6" fill="#fff" {...thin} /><circle cx="66" cy="40" r="7.5" fill="#fff" {...thin} /><circle cx="101" cy="42" r="6" fill="#fff" {...thin} />
      <g className="lv-bob"><path d="M76 47c-3-6 1-9 5-8 0-8 12-8 12 0 0 5-2 9-6 9z" fill={SUN} /><path d="M93 38l6 1.5-5 3z" fill="#e0703a" {...thin} /><circle cx="88.500" cy="37" r="1.5" fill={INK} stroke="none" /></g>
      <path d="M58 78l-3 6M100 78l3 6" strokeWidth="5" /><path d="M46 51h66c0 18-8 28-19 28H65C54 79 46 69 46 51z" fill="#fff" /><rect x="41" y="46" width="76" height="8" rx="4" fill="#fff" />
    </>
  ),
  bedroom: (
    <>
      {wall('#c9b6e8')}{floor('#b57638')}
      <ellipse cx="66" cy="81" rx="46" ry="6.500" fill="#7a58b8" />
      <path d="M8 8h30v28H8z" fill="#22356f" /><path d="M29 14a7.500 7.500 0 1 0 3 11 6.500 6.500 0 0 1-3-11z" fill={SUN} {...thin} /><path d="M23 8v28M8 22h30" {...thin} /><path d="M4 36h38" strokeWidth="4" />
      <path d="M8 56h22v22H8z" fill={W2} /><path d="M8 66h22" {...thin} /><circle cx="19" cy="49" r="6.500" fill="#d8432f" /><path d="M19 45.500V49l2.500 1.500" stroke="#fff" {...thin} />
      <path d="M42 80V32c0-3 9-3 9 0v48z" fill={W} /><path d="M108 80V50c0-3 8-3 8 0v30z" fill={W} />
      <path d="M50 58h60v14H50z" fill={P} /><rect x="51" y="47" width="23" height="13" rx="6" fill="#fff" />
      <circle cx="58" cy="40" r="3.200" fill="#a9754a" {...thin} /><circle cx="68" cy="40" r="3.200" fill="#a9754a" {...thin} /><circle cx="63" cy="46" r="7.500" fill="#a9754a" /><path d="M59.500 46h2M64.500 46h2" {...thin} />
      <path d="M66 54c14-6 32-6 44-1v19H66z" fill={RED} /><path d="M80 50.500V72M95 50.500V72" stroke={P} strokeWidth="3.500" />
      <g className="lv-zzz" fill="none"><path d="M78 34h7l-7 8h7" /><path d="M91 18h9l-9 11h9" /></g>
    </>
  ),
  park: (
    <>
      {wall('#bfe6ff')}<path d="M44 -8c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} /><path d="M4 -22c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} /><path d="M-200 62c60-26 110-26 170-8 50-22 100-22 150 4 60-18 120-10 200 4z" fill="#7cc46b" />{floor('#5fae57')}
      <path d="M44 90c4-14 18-20 40-24l16 2c-16 5-22 12-20 22z" fill="#f0d9a8" {...thin} />
      <path d="M20 44h11l2 32H18z" fill={W} /><path d="M25 8c11-3 19 5 17 13 8 5 6 18-4 20-6 7-20 7-25 0C1 40-1 27 7 21 5 13 14 5 25 8z" fill="#2f9e4f" /><path d="M14 24c2-5 6-7 10-7M28 34c4 0 7-2 8-5" stroke="#1f7a3d" />
      <path d="M58 77V58M104 77V58" strokeWidth="4" /><path d="M54 46h54v7H54zM54 55h54v7H54z" fill={W2} /><path d="M52 64h58v6H52z" fill={W2} />
      <g className="lv-sway"><path d="M88 31c4 5-4 7 0 12" fill="none" {...thin} /><path d="M88 4l12 12-12 17-12-17z" fill="#d8432f" /><path d="M88 4v29M76 16h24" {...thin} /><path d="M88 4l12 12H88z" fill={SUN} {...thin} /></g>
    </>
  ),
  yard: (
    <>
      {wall('#bfe6ff')}<path d="M12 2c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} /><path d="M70 -12c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} /><circle cx="16" cy="38" r="17" fill="#2f9e4f" /><circle cx="36" cy="46" r="14" fill="#2f9e4f" />
      <path d="M-60 45h240M-60 56h240" strokeWidth="6" /><path d="M-60 45h240M-60 56h240" stroke="#fff" strokeWidth="2.600" />
      {[-34, -20, -6, 8, 22, 36, 50, 64, 78, 92, 106, 120, 134].map((x) => <path key={x} d={`M${x} 64V40l5-6 5 6v24z`} fill="#fff" />)}
      {floor('#5fae57')}
      <path d="M62 48h44v30H62z" fill="#e8b36a" /><path d="M84 20L54 48l6 5 24-22 24 22 6-5z" fill={RED} /><path d="M72 78V62a12 12 0 0 1 24 0v16z" fill="#3a2413" />
      <g className="lv-peek"><path d="M75 78V67c0-10 18-10 18 0v11z" fill="#d49a5c" /><path d="M75 64c-3 0-4 8-1 10M93 64c3 0 4 8 1 10" fill={W} /><circle cx="80.500" cy="68" r="1.500" fill={INK} stroke="none" /><circle cx="87.500" cy="68" r="1.500" fill={INK} stroke="none" /><path d="M82 72h4l-2 2.500z" fill={INK} strokeWidth="1.600" /></g>
      <ellipse cx="34" cy="83" rx="10" ry="2.500" fill={GREEN} stroke="none" /><g className="lv-hop"><circle cx="34" cy="73" r="9.500" fill="#fff" /><path d="M34 63.500c6 5 6 14 0 19-6-5-6-14 0-19z" fill="#d8432f" {...thin} /><path d="M25 71h18" {...thin} /></g>
    </>
  ),
  classroom: (
    <>
      {wall('#f7dfa0')}{floor('#c48342')}
      <path d="M10 8h72v38H10z" fill={W} /><path d="M15 13h62v28H15z" fill={GREEN} {...thin} />
      <g stroke="#fff" strokeWidth="3" fill="none"><path d="M22 34l5-14 5 14M24 29.500h6" /><path d="M39 20v14h5a3.600 3.600 0 0 0 0-7h-5 4a3.500 3.500 0 0 0 0-7z" /><path d="M65 23a7 7 0 1 0 0 8" /></g>
      <circle cx="102" cy="21" r="11.500" fill="#fff" /><path d="M102 21l5 3" /><path className="lv-tick" d="M102 21v-7" />
      <path d="M62 60h48v18H62z" fill={W2} /><path d="M57 54h58v7H57z" fill="#c98a4b" />
      <path d="M71 54v-9h20v9z" fill={BLUE} /><path d="M71 49.500h20" {...thin} /><path d="M99 45c5-3 9 0 8 5-1 4-4 5-6 4-3 1-6-1-6-4-1-5 1-7 4-5z" fill="#d8432f" /><path d="M99.500 45l2-4" />
      <path d="M12 86V58h5v14h20v14M17 74h20" fill="none" strokeWidth="4" /><path d="M8 54h12v14H8z" fill={RED} /><path d="M12 69h28v6H12z" fill={RED} />
    </>
  ),
  office: (
    <>
      {wall('#cfe0ee')}{floor('#7f93ab')}
      <path d="M8 8h26v28H8z" fill={P} /><path d="M8 8h26v8H8z" fill="#d8432f" /><path d="M14 23h3M20 23h3M26 23h3M14 30h3M20 30h3" />
      <path d="M31 47c0-14 22-14 22 0v14H31z" fill={GREEN} />
      <path d="M94 36c-7-7-1-14 4-9 0-9 9-9 9 0 5-5 11 2 5 9z" fill="#2f9e4f" /><path d="M95 36h16l-2 16H97z" fill="#e0703a" />
      <path d="M78 58h34v24H78z" fill={W2} /><path d="M78 70h34M92 64h6M92 76h6" {...thin} /><path d="M12 58v24M20 58v24" strokeWidth="4" /><path d="M4 52h112v7H4z" fill="#c98a4b" />
      <path d="M62 46h8v6h-8zM56 52h20" fill="#dfe6ee" /><path d="M46 18h40v28H46z" fill="#22356f" /><path d="M50 22h32v20H50z" fill={SKY} {...thin} />
      <g className="lv-type" stroke="#fff" strokeWidth="3"><path d="M55 27h20" /><path d="M55 32h13" /><path d="M55 37h17" /></g>
      <path d="M16 42h11v10H16zM27 45c5-1 5 5 0 4" fill="#d8432f" />
    </>
  ),
  kitchen: (
    <>
      {wall('#bfe3c8')}<path d="M-60 40h240M8 40v22M28 40v22M48 40v22M68 40v22" stroke="#8fc4a0" strokeWidth="1.400" />{floor('#efdcb8')}
      <path d="M0 6h26v22H0z" fill="#e8b36a" /><path d="M13 6v22M10 15v4M16 15v4" {...thin} />
      <path d="M38 24l7-13h16l7 13v5H38z" fill="#dfe6ee" /><path d="M49 11V-60M57 11V-60" />
      <path d="M-20 50h51v30h-51z" fill="#e8b36a" /><path d="M4 56h22v24H4z" fill="#f3c98b" {...thin} /><path d="M22 66v4" /><path d="M-22 46h54v6h-54z" fill={P} />
      <path d="M33 50h40v30H33z" fill="#fff" /><path d="M39 61h28v14H39z" fill="#22356f" /><path d="M43 65l6-2" stroke="#fff" {...thin} /><path d="M40 55h3M48 55h3M56 55h3M64 55h2" /><path d="M31 46h44v6H31z" fill="#5b6b86" />
      <g className="lv-steam" fill="none" stroke="#fff" strokeWidth="3"><path d="M47 28c-4-4 4-6 0-11" /><path d="M58 28c-4-4 4-6 0-11" /></g>
      <path d="M42 35h22v8c0 2-1 3-3 3H45c-2 0-3-1-3-3z" fill="#d8432f" /><path d="M38 38h4M64 38h4" strokeWidth="3.500" /><path d="M40 34h26M53 34v-3" />
      <path d="M84 14h30v66H84z" fill={SKY} /><path d="M84 38h30M90 24v7M90 45v11" /><path d="M100 20l3 4 5 .500-4 3 1 5-5-2.500" fill={SUN} {...thin} />
    </>
  ),
  street: (
    <>
      {wall('#bfe6ff')}<path d="M76 8c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} /><path d="M10 -6c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z" fill="#fff" {...thin} />
      <path d="M-30 64V14h30v50zM118 64V10h34v54z" fill="#c9b6e8" /><path d="M2 64V22h32v42z" fill="#e0703a" /><path d="M34 64V4h34v60z" fill="#f3c98b" /><path d="M68 64V28h40v36z" fill="#7cc4c0" />
      <path d="M9 28h7v8H9zM21 28h7v8h-7zM41 11h7v8h-7zM54 11h7v8h-7zM41 25h7v8h-7zM54 25h7v8h-7z" fill={SUN} {...thin} />
      <path d="M8 64V48h20v16M44 64V44h14v20" fill="#fff" /><path d="M4 48l3-8h22l3 8z" fill={RED} /><path d="M11 48l1-8M18 48v-8M25 48l-1-8" {...thin} />
      <path d="M74 36h28v14H74z" fill="#fff" /><path d="M80 43h16" stroke={BLUE} strokeWidth="4" />
      <path d="M-200 62h520v8h-520z" fill="#d9cfbc" /><path d="M-200 70h520v120h-520z" fill="#5b6478" /><path d="M-40 88h16M-10 88h16M20 88h16M50 88h16M80 88h16M110 88h16" stroke="#fff" strokeWidth="3" />
      <path d="M112 70V44" strokeWidth="4" /><path d="M106 18h12v28h-12z" fill={INK} /><circle cx="112" cy="24.500" r="3" fill="#d8432f" stroke="none" /><circle cx="112" cy="32" r="3" fill={SUN} stroke="none" /><circle cx="112" cy="39.500" r="3" fill="#46c46a" stroke="none" />
      <g className="lv-drive"><path d="M30 80V69c0-3 2-4 5-4h5l6-9h20l8 9h8c4 0 6 2 6 6v9z" fill={SUN} /><path d="M46 65l4-6h6v6zM60 59h5l5 6H60z" fill="#e8f7ff" {...thin} /><path d="M50 56v-4h12v4" fill={P} {...thin} /><circle cx="43" cy="80" r="6.500" fill={INK} /><circle cx="43" cy="80" r="2.200" fill="#fff" stroke="none" /><circle cx="75" cy="80" r="6.500" fill={INK} /><circle cx="75" cy="80" r="2.200" fill="#fff" stroke="none" /></g>
    </>
  ),
};

export const OUTDOOR = new Set(['park', 'yard', 'street']);

export function RoomArt({ id, className, fill }: { id: string; className?: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio={fill ? 'xMidYMid slice' : 'xMidYMax meet'} className={className} aria-hidden fill="none" stroke={INK} strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round">
      {ART[id] ?? ART['living-room']}
    </svg>
  );
}

/** Dibujos de los dos modos: el osito que va a la caja y la persona bajo la lupa. */
export function ModeArt({ mode }: { mode: 'follow' | 'people' }) {
  return (
    <svg viewBox="0 0 120 90" aria-hidden fill="none" stroke={INK} strokeWidth="2.800" strokeLinejoin="round" strokeLinecap="round">
      {mode === 'follow' ? (
        <>
          <path d="M-5-5h130v72H-5z" fill="#ffe9bf" stroke="none" /><path d="M-5 66h130v30H-5z" fill="#c98a4b" />
          <path d="M40 32C52 10 76 10 87 30" fill="none" stroke="#fff" strokeWidth="9" /><path d="M40 32C52 10 76 10 87 30" fill="none" strokeWidth="4.500" strokeDasharray=".1 9" /><path d="M79 28l9 12 6-14z" fill={SUN} />
          <circle cx="16" cy="28" r="6" fill="#a9754a" /><circle cx="38" cy="28" r="6" fill="#a9754a" /><ellipse cx="27" cy="66" rx="15" ry="14" fill="#a9754a" /><circle cx="27" cy="38" r="15" fill="#a9754a" /><ellipse cx="27" cy="44" rx="7" ry="5.500" fill={P} strokeWidth="2" /><circle cx="21" cy="36" r="2" fill={INK} stroke="none" /><circle cx="33" cy="36" r="2" fill={INK} stroke="none" /><path d="M25 42h4l-2 2.500z" fill={INK} strokeWidth="1.500" /><path d="M20 55l7 3 7-3v7l-7-3-7 3z" fill="#d8432f" strokeWidth="2" />
          <path d="M66 50h42v30H66z" fill="#d49a5c" /><path d="M66 50l-8 8 8 5h42l8-5-8-8z" fill="#e8b98a" /><path d="M82 69c0-6 9-5 8 0-.500 3-4 3-4 5.500M86 78.500v.200" fill="none" strokeWidth="3.200" />
        </>
      ) : (
        <>
          <path d="M-5-5h130v100H-5z" fill={SKY} stroke="none" /><path d="M-5 50c30-10 100-10 130 0v45H-5z" fill="#5fae57" />
          {([[14, 44, '#8a4bb5', '#6b3f22', '#e8b088'], [106, 42, '#1f7a3d', '#2a1a10', '#8a5a3a'], [30, 66, '#d8432f', '#ffc928', '#f3c9a5'], [98, 70, '#2b55b0', '#8a4b1f', '#f0c09a']] as const).map(([x, y, top, hair, skin]) => (
            <g key={x}><path d={`M${x - 15} ${y + 34}V${y + 20}c0-10 30-10 30 0v14z`} fill={top} /><circle cx={x} cy={y} r="11" fill={skin} /><path d={`M${x - 12} ${y - 1}c-1-17 25-17 24 0-6-3-9-6-11-8-3 4-8 7-13 8z`} fill={hair} /></g>
          ))}
          <path d="M84 66l20 18" strokeWidth="14" /><path d="M84 66l20 18" stroke={SUN} strokeWidth="7.500" />
          <circle cx="63" cy="42" r="31" fill="#e8f7ff" strokeWidth="11" /><circle cx="63" cy="42" r="31" fill="none" stroke={SUN} strokeWidth="5.500" />
          <path d="M43 65c0-13 40-13 40 0-10 9-30 9-40 0z" fill={SUN} /><circle cx="63" cy="41" r="14.500" fill="#c98a5e" /><path d="M47 40c-3-22 35-22 32 0-7-3-10-6-12-9-5 5-12 8-20 9z" fill="#3a2413" />
          <circle cx="57" cy="43" r="4.200" fill="#fff" strokeWidth="2" /><circle cx="69" cy="43" r="4.200" fill="#fff" strokeWidth="2" /><path d="M61 43h4" strokeWidth="2" /><path d="M59 50c2.500 2.500 5.500 2.500 8 0" fill="none" strokeWidth="2.200" />
        </>
      )}
    </svg>
  );
}
