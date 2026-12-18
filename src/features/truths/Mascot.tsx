/* "Volt", the game's host: an original little 1950s tin robot with a CRT face, a radio antenna and a
   hover jet. Drawn in SVG and animated with CSS (bob, blink, antenna bulb, waving arm). Its face and
   a speech bubble follow the game: waving in the lobby, thinking while people write, shaking while
   the sphere charges, suspicious during the vote, grinning at the reveal and cheering at the podium. */
import { cn } from '@/lib/cn';

export type Mood = 'wave' | 'think' | 'wow' | 'sly' | 'happy' | 'party';

const PH = '#8dffb0'; // phosphor green

function Face({ mood }: { mood: Mood }) {
  // screen centre ≈ (60, 50)
  if (mood === 'happy' || mood === 'party' || mood === 'wave')
    return (
      <g stroke={PH} strokeWidth={3.4} strokeLinecap="round" fill="none" style={{ filter: 'drop-shadow(0 0 2.5px #5dff8f)' }}>
        <path className="eye" d="M44 50 q5 -7 10 0" />
        <path className="eye" d="M66 50 q5 -7 10 0" />
        <path d="M49 58 q11 9 22 0" />
      </g>
    );
  if (mood === 'wow')
    return (
      <g fill={PH} style={{ filter: 'drop-shadow(0 0 2.5px #5dff8f)' }}>
        <ellipse className="eye" cx={49} cy={48} rx={4.5} ry={5.5} />
        <ellipse className="eye" cx={71} cy={48} rx={4.5} ry={5.5} />
        <ellipse cx={60} cy={60} rx={4} ry={3.6} fill="none" stroke={PH} strokeWidth={3} />
      </g>
    );
  if (mood === 'sly')
    return (
      <g style={{ filter: 'drop-shadow(0 0 2.5px #5dff8f)' }}>
        <rect className="eye" x={43} y={46} width={12} height={4} rx={2} fill={PH} />
        <rect className="eye" x={65} y={46} width={12} height={4} rx={2} fill={PH} />
        <circle cx={52} cy={48} r={2} fill="#06130b" /><circle cx={74} cy={48} r={2} fill="#06130b" />
        <path d="M51 59 q8 3 18 -3" stroke={PH} strokeWidth={3} strokeLinecap="round" fill="none" />
      </g>
    );
  // think
  return (
    <g style={{ filter: 'drop-shadow(0 0 2.5px #5dff8f)' }}>
      <ellipse className="eye" cx={49} cy={48} rx={3.8} ry={4.6} fill={PH} />
      <rect className="eye" x={66} y={46.5} width={10} height={3.4} rx={1.7} fill={PH} />
      <path d="M52 60 h14" stroke={PH} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

export function Mascot({ mood = 'wave', size = 120, say, className }: { mood?: Mood; size?: number; say?: string; className?: string }) {
  const armUp = mood === 'party' || mood === 'wow';
  return (
    <div className={cn('pointer-events-none flex items-end gap-3', className)}>
      <svg viewBox="0 0 120 150" width={size} height={size * 1.25} className={cn('tt-bot shrink-0 overflow-visible', mood === 'wow' && 'excited')} role="img" aria-label="Volt">
        <defs>
          <linearGradient id="vb-metal" x1="0" x2="1"><stop offset="0" stopColor="#7d8471" /><stop offset=".45" stopColor="#c9cdb7" /><stop offset="1" stopColor="#5c624f" /></linearGradient>
          <linearGradient id="vb-paint" x1="0" x2="1"><stop offset="0" stopColor="#c8b98f" /><stop offset=".4" stopColor="#f4e6bd" /><stop offset="1" stopColor="#b5a57a" /></linearGradient>
          <radialGradient id="vb-screen" cx=".5" cy=".4" r=".7"><stop offset="0" stopColor="#123a20" /><stop offset="1" stopColor="#051108" /></radialGradient>
          <radialGradient id="vb-bulb" cx=".35" cy=".35" r=".7"><stop offset="0" stopColor="#ffe0d6" /><stop offset=".35" stopColor="#ff5b3a" /><stop offset="1" stopColor="#8f1d0c" /></radialGradient>
          <linearGradient id="vb-flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset=".4" stopColor="#ffb627" /><stop offset="1" stopColor="#ff5b3a" stopOpacity="0" /></linearGradient>
        </defs>
        {/* hover jet */}
        <path className="flame" d="M51 126 q9 26 18 0 z" fill="url(#vb-flame)" />
        <ellipse cx={60} cy={146} rx={26} ry={3.5} fill="#000" opacity={0.35} />
        <path d="M46 116 h28 l-5 11 h-18 z" fill="#3a3f33" stroke="#14120c" strokeWidth={2.5} strokeLinejoin="round" />
        {/* arms */}
        <g className={armUp ? 'arm-up' : mood === 'wave' ? 'arm-wave' : undefined}>
          <path d="M92 92 q16 -6 18 -24" stroke="#14120c" strokeWidth={9} strokeLinecap="round" fill="none" />
          <path d="M92 92 q16 -6 18 -24" stroke="url(#vb-metal)" strokeWidth={5} strokeLinecap="round" fill="none" />
          <circle cx={110} cy={66} r={6.5} fill="#f4e6bd" stroke="#14120c" strokeWidth={2.5} />
        </g>
        <g>
          {armUp
            ? <><path d="M28 92 q-16 -6 -18 -24" stroke="#14120c" strokeWidth={9} strokeLinecap="round" fill="none" /><path d="M28 92 q-16 -6 -18 -24" stroke="url(#vb-metal)" strokeWidth={5} strokeLinecap="round" fill="none" /><circle cx={10} cy={66} r={6.5} fill="#f4e6bd" stroke="#14120c" strokeWidth={2.5} /></>
            : <><path d="M28 92 q-14 6 -14 20" stroke="#14120c" strokeWidth={9} strokeLinecap="round" fill="none" /><path d="M28 92 q-14 6 -14 20" stroke="url(#vb-metal)" strokeWidth={5} strokeLinecap="round" fill="none" /><circle cx={14} cy={114} r={6.5} fill="#f4e6bd" stroke="#14120c" strokeWidth={2.5} /></>}
        </g>
        {/* body */}
        <rect x={30} y={80} width={60} height={40} rx={14} fill="url(#vb-paint)" stroke="#14120c" strokeWidth={3} />
        <rect x={30} y={96} width={60} height={7} fill="#3a3f33" stroke="#14120c" strokeWidth={2} />
        {[38, 50, 62, 74, 84].map((x) => <circle key={x} cx={x} cy={99.5} r={1.4} fill="#a9ae97" />)}
        <circle cx={60} cy={89} r={5} fill="#1b1f17" stroke="#14120c" strokeWidth={2} />
        <path d="M60 89 l3 -3" stroke="#ffb627" strokeWidth={1.8} strokeLinecap="round" />
        <rect x={67} y={107} width={14} height={6} rx={2} fill="#c8371f" stroke="#14120c" strokeWidth={1.6} />
        {/* neck */}
        <rect x={52} y={72} width={16} height={10} fill="#3a3f33" stroke="#14120c" strokeWidth={2.5} />
        {/* antenna */}
        <path d="M60 22 V8" stroke="#14120c" strokeWidth={4} strokeLinecap="round" />
        <path d="M60 22 V8" stroke="#a9ae97" strokeWidth={1.8} strokeLinecap="round" />
        <circle className="bulb" cx={60} cy={7} r={5.5} fill="url(#vb-bulb)" stroke="#14120c" strokeWidth={2} />
        {/* head */}
        <path d="M24 48 q0 -28 36 -28 q36 0 36 28 v8 q0 18 -18 18 h-36 q-18 0 -18 -18 z" fill="url(#vb-paint)" stroke="#14120c" strokeWidth={3} />
        <rect x={16} y={42} width={9} height={18} rx={3} fill="url(#vb-metal)" stroke="#14120c" strokeWidth={2.5} />
        <rect x={95} y={42} width={9} height={18} rx={3} fill="url(#vb-metal)" stroke="#14120c" strokeWidth={2.5} />
        <rect x={35} y={33} width={50} height={36} rx={10} fill="#3a3f33" stroke="#14120c" strokeWidth={2.5} />
        <rect x={38.5} y={36.5} width={43} height={29} rx={7} fill="url(#vb-screen)" />
        <Face mood={mood} />
        <path d="M41 39 q10 -2 18 -1" stroke="#fff" strokeOpacity={0.18} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        {[30, 90].map((x) => <circle key={x} cx={x} cy={30} r={1.6} fill="#7d8471" />)}
      </svg>
      {say && <div key={say} className="tt-bubble tt-pop mb-8 max-w-[260px] px-3.5 py-2 text-[15px]">{say}</div>}
    </div>
  );
}
