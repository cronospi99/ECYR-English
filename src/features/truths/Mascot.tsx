/* "Volt", the game's host: an original little tin robot drawn like a 1950s printed cartoon — thick ink
   outlines, a few flat colours, cel shadows with halftone dots and rubber-hose arms. The CRT face is
   drawn in ink on a pale phosphor screen. Moves with CSS (bounce with squash and stretch, blink, springy
   antenna) and SMIL (the hose arms bend). Each game moment has its own pose:
   wave (lobby) · think (writing) · wow (the sphere charges) · sly (the vote) · happy (reveal) · party (podium). */
import { useId, useMemo } from 'react';
import { cn } from '@/lib/cn';

export type Mood = 'wave' | 'think' | 'wow' | 'sly' | 'happy' | 'party';

const INK = '#14120c';
const CREAM = '#f2e3bf';
const CREAM_SH = '#d4bf8e';
const MUSTARD = '#e8a93a';
const TEAL = '#2f6f7a';
const RED = '#d0402a';
const SCREEN = '#c6f3a9';
const METAL = '#8a8d7a';

type Arm = { d: string; alt?: string; hx: number; hy: number; hand: 'open' | 'thumb' | 'fist' | 'palm'; rot?: number; cls?: string };

/** Arm poses: a quadratic hose from the shoulder to the hand; `alt` is the bent shape it flexes to. */
function arms(mood: Mood): [Arm, Arm] {
  const L = (cx: number, cy: number, x: number, y: number) => `M34 90 Q${cx} ${cy} ${x} ${y}`;
  const Rt = (cx: number, cy: number, x: number, y: number) => `M86 90 Q${cx} ${cy} ${x} ${y}`;
  switch (mood) {
    case 'wave':
      return [
        { d: L(22, 98, 20, 114), alt: L(18, 100, 20, 114), hx: 20, hy: 114, hand: 'fist' },
        { d: Rt(112, 88, 106, 60), alt: Rt(100, 80, 106, 60), hx: 106, hy: 60, hand: 'open', cls: 'v-wave' },
      ];
    case 'think':
      return [
        { d: L(22, 98, 20, 114), alt: L(18, 102, 20, 114), hx: 20, hy: 114, hand: 'fist', cls: 'v-tap' },
        { d: Rt(104, 98, 70, 78), alt: Rt(100, 94, 70, 78), hx: 70, hy: 78, hand: 'palm' },
      ];
    case 'wow':
      return [
        { d: L(20, 76, 14, 54), alt: L(28, 72, 14, 54), hx: 14, hy: 54, hand: 'open', rot: -20, cls: 'v-jitter' },
        { d: Rt(100, 76, 106, 54), alt: Rt(92, 72, 106, 54), hx: 106, hy: 54, hand: 'open', rot: 20, cls: 'v-jitter' },
      ];
    case 'sly':
      return [
        { d: L(30, 116, 54, 104), alt: L(34, 112, 56, 104), hx: 55, hy: 104, hand: 'fist', cls: 'v-rub-l' },
        { d: Rt(90, 116, 66, 104), alt: Rt(86, 112, 64, 104), hx: 65, hy: 104, hand: 'fist', cls: 'v-rub-r' },
      ];
    case 'happy':
      return [
        { d: L(22, 98, 20, 114), alt: L(18, 100, 20, 114), hx: 20, hy: 114, hand: 'fist' },
        { d: Rt(110, 96, 104, 72), alt: Rt(104, 92, 104, 72), hx: 104, hy: 72, hand: 'thumb', cls: 'v-thumb' },
      ];
    case 'party':
      return [
        { d: L(18, 74, 16, 50), alt: L(30, 76, 16, 50), hx: 16, hy: 50, hand: 'fist', cls: 'v-pump' },
        { d: Rt(102, 74, 104, 50), alt: Rt(90, 76, 104, 50), hx: 104, hy: 50, hand: 'fist', cls: 'v-pump v-pump-b' },
      ];
  }
}

function Hand({ a, left }: { a: Arm; left: boolean }) {
  const f = left ? -1 : 1;
  const st = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round' as const };
  let g;
  if (a.hand === 'open')
    g = (
      <>
        {[-7, -2.5, 2.5].map((dx, i) => <rect key={i} x={dx * f - 1.9} y={-13 + Math.abs(dx) * 0.35} width={3.8} height={9} rx={1.9} fill={CREAM} {...st} />)}
        <ellipse cx={6.5 * f} cy={-1} rx={2.2} ry={4} transform={`rotate(${40 * f} ${6.5 * f} -1)`} fill={CREAM} {...st} />
        <circle r={6.3} fill={CREAM} {...st} />
      </>
    );
  else if (a.hand === 'thumb')
    g = (
      <>
        <rect x={-2.2} y={-15} width={4.4} height={11} rx={2.2} fill={CREAM} {...st} />
        <rect x={-6.5} y={-5.5} width={13} height={11} rx={5} fill={CREAM} {...st} />
        <path d="M-6 -1 h8 M-6 2.5 h8" stroke={INK} strokeWidth={1.4} />
      </>
    );
  else if (a.hand === 'palm')
    g = (
      <>
        <ellipse cx={0} cy={0} rx={7.5} ry={4.6} fill={CREAM} {...st} />
        <path d="M-4 -3.4 v-2.4 M0 -4.2 v-2.6 M4 -3.6 v-2.4" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      </>
    );
  else g = (<><circle r={6} fill={CREAM} {...st} /><path d={`M${-3 * f} -2 q${3 * f} -2 ${5 * f} 1`} stroke={INK} strokeWidth={1.5} fill="none" strokeLinecap="round" /></>);
  return (
    <g transform={`translate(${a.hx} ${a.hy})`}>
      <g className={a.cls?.includes('wave') ? 'v-hand' : undefined} style={a.rot ? { transform: `rotate(${a.rot}deg)` } : undefined}>{g}</g>
    </g>
  );
}

function ArmView({ a, left, still }: { a: Arm; left: boolean; still: boolean }) {
  return (
    <g className={cn('v-arm', a.cls, left ? 'v-l' : 'v-r')}>
      {([[9.5, INK], [5.6, METAL], [2, '#b9bca8']] as const).map(([w, c], i) => (
        <path key={i} d={a.d} stroke={c} strokeWidth={w} strokeLinecap="round" fill="none">
          {!still && a.alt && <animate attributeName="d" dur={a.cls?.includes('wave') ? '1.1s' : '2.4s'} repeatCount="indefinite" values={`${a.d};${a.alt};${a.d}`} calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" />}
        </path>
      ))}
      <Hand a={a} left={left} />
    </g>
  );
}

function Face({ mood }: { mood: Mood }) {
  const ink = { fill: INK };
  const hi = <><circle cx={46.6} cy={43.6} r={1.5} fill="#fff" /><circle cx={70.6} cy={43.6} r={1.5} fill="#fff" /></>;
  switch (mood) {
    case 'wave':
      return (
        <g>
          <path d="M42 39 q6 -4 11 -1 M67 38 q5 -3 11 1" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <g className="v-eye"><ellipse cx={48} cy={46} rx={4.4} ry={5.6} {...ink} /><ellipse cx={72} cy={46} rx={4.4} ry={5.6} {...ink} />{hi}</g>
          <path d="M47 55 q13 12 26 0 z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d="M53 60 q7 4 14 0 q-7 -3 -14 0z" fill={RED} />
        </g>
      );
    case 'think':
      return (
        <g>
          <path d="M42 40 q6 -2 11 0 M67 36 q6 -4 11 -1" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <g className="v-eye">
            <ellipse cx={48} cy={46} rx={4.6} ry={5.4} fill="#fff" stroke={INK} strokeWidth={2} /><ellipse cx={72} cy={46} rx={4.6} ry={5.4} fill="#fff" stroke={INK} strokeWidth={2} />
            <g className="v-look-up"><circle cx={49.6} cy={44} r={2.4} {...ink} /><circle cx={73.6} cy={44} r={2.4} {...ink} /></g>
          </g>
          <path d="M53 59 q5 -2 9 0 q3 1.5 6 -1" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </g>
      );
    case 'wow':
      return (
        <g>
          <path d="M41 36 q6 -5 12 -2 M67 34 q6 -3 12 2" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <ellipse cx={48} cy={46} rx={5.6} ry={6.8} fill="#fff" stroke={INK} strokeWidth={2.2} /><ellipse cx={72} cy={46} rx={5.6} ry={6.8} fill="#fff" stroke={INK} strokeWidth={2.2} />
          <g className="v-pupils"><circle cx={48} cy={46} r={1.9} {...ink} /><circle cx={72} cy={46} r={1.9} {...ink} /></g>
          <ellipse cx={60} cy={59.5} rx={4.6} ry={5} fill={INK} /><ellipse cx={60} cy={61.6} rx={2.8} ry={2} fill={RED} />
        </g>
      );
    case 'sly':
      return (
        <g>
          <path d="M42 42 l11 2 M67 38 q6 -3 11 0" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <path d="M43.5 45.5 a4.6 4.6 0 0 0 9.2 0 z M67.4 44.5 a4.6 5 0 0 0 9.2 0 z" fill="#fff" stroke={INK} strokeWidth={2} />
          <g className="v-side"><circle cx={46.5} cy={47.3} r={2} {...ink} /><circle cx={70.5} cy={46.6} r={2} {...ink} /></g>
          <path d="M51 58 q9 3.5 17 -3" stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <path d="M66.5 53.8 l2.6 1.4" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      );
    case 'happy':
    case 'party':
      return (
        <g>
          <path d="M42 38 q6 -4 11 -1 M67 37 q5 -3 11 1" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <path d="M43 47 q5 -7 10 0 M67 47 q5 -7 10 0" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
          <path d="M45 53 q15 16 30 0 z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d="M47.5 54.4 h25 l-1.4 2.6 h-22.2 z" fill="#fff" />
          {mood === 'party' && <path d="M54 61.5 q6 4 12 0 q-6 -3 -12 0z" fill={RED} />}
          <ellipse cx={42} cy={54} rx={3} ry={1.8} fill={RED} opacity={0.35} /><ellipse cx={78} cy={54} rx={3} ry={1.8} fill={RED} opacity={0.35} />
        </g>
      );
  }
}

/** Little extras floating around the robot for some moods. */
function Fx({ mood }: { mood: Mood }) {
  const star = (x: number, y: number, s: number, c: string, d: string) => (
    <path className="v-twinkle" style={{ animationDelay: d, transformOrigin: `${x}px ${y}px` }} d={`M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28} Z`} fill={c} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
  );
  if (mood === 'party') return <g>{star(6, 30, 6, MUSTARD, '0s')}{star(114, 26, 7, '#4ef28b', '.3s')}{star(110, 98, 5, RED, '.6s')}{star(8, 96, 5, '#3fd6cf', '.9s')}</g>;
  if (mood === 'wow') return (
    <g className="v-lines" stroke={INK} strokeWidth={2.4} strokeLinecap="round">
      <path d="M8 32 l-6 -5 M6 44 h-7 M112 32 l6 -5 M114 44 h7" />
      <path d="M100 20 q3 5 0 7 q-3 -2 0 -7z" fill="#8fd4ff" strokeWidth={1.5} className="v-drop" />
    </g>
  );
  if (mood === 'think') return <text className="v-q" x={104} y={20} fontSize={22} fontFamily="Bungee, sans-serif" fill={MUSTARD} stroke={INK} strokeWidth={1.6} paintOrder="stroke">?</text>;
  if (mood === 'happy') return <g>{star(112, 50, 5, MUSTARD, '0s')}</g>;
  return null;
}

export function Mascot({ mood = 'wave', size = 120, say, className }: { mood?: Mood; size?: number; say?: string; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const still = useMemo(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [la, ra] = arms(mood);
  const ht = `url(#ht${id})`;
  return (
    <div className={cn('pointer-events-none flex items-end gap-3', className)}>
      <svg viewBox="0 0 120 150" width={size} height={size * 1.25} className={cn('tt-bot v-' + mood, 'shrink-0 overflow-visible')} role="img" aria-label="Volt">
        <defs>
          <pattern id={`ht${id}`} width={3.2} height={3.2} patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx={1.6} cy={1.6} r={0.85} fill={INK} opacity={0.34} /></pattern>
          <pattern id={`sl${id}`} width={4} height={2.2} patternUnits="userSpaceOnUse"><rect width={4} height={0.7} fill="#2c6b34" opacity={0.18} /></pattern>
          <linearGradient id={`fl${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset=".45" stopColor={MUSTARD} /><stop offset="1" stopColor={RED} /></linearGradient>
        </defs>
        <ellipse className="v-shadow" cx={60} cy={146} rx={24} ry={3.6} fill="#000" opacity={0.32} />
        <Fx mood={mood} />
        <g className="v-body">
          {/* jet */}
          <path className="v-flame" d="M50 124 q10 24 20 0 z" fill={`url(#fl${id})`} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d="M45 115 h30 l-5 11 h-20 z" fill={METAL} stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M66 115 h9 l-5 11 h-6 z" fill={ht} />
          {/* back arm first */}
          {mood !== 'sly' && <ArmView a={la} left still={still} />}
          {/* body */}
          <path d="M32 92 q0 -12 14 -12 h28 q14 0 14 12 v18 q0 12 -14 12 h-28 q-14 0 -14 -12 z" fill={CREAM} stroke={INK} strokeWidth={3.2} />
          <path d="M74 80 q14 0 14 12 v18 q0 12 -14 12 h-6 q12 -2 12 -14 v-16 q0 -10 -6 -12z" fill={CREAM_SH} />
          <path d="M74 80 q14 0 14 12 v18 q0 12 -14 12 h-6 q12 -2 12 -14 v-16 q0 -10 -6 -12z" fill={ht} />
          <rect x={32} y={97} width={56} height={8} fill={TEAL} stroke={INK} strokeWidth={2.4} />
          {[38, 49, 60, 71, 82].map((x) => <circle key={x} cx={x} cy={101} r={1.3} fill={CREAM} stroke={INK} strokeWidth={0.8} />)}
          <circle cx={60} cy={89} r={5.4} fill={MUSTARD} stroke={INK} strokeWidth={2.4} />
          <path className="v-dial" d="M60 89 l0 -3.6" stroke={INK} strokeWidth={1.9} strokeLinecap="round" style={{ transformOrigin: '60px 89px' }} />
          <rect x={50} y={109} width={20} height={6} rx={3} fill={RED} stroke={INK} strokeWidth={2} />
          {mood === 'sly' && <ArmView a={la} left still={still} />}
          {/* neck: accordion */}
          {[0, 1, 2].map((k) => <rect key={k} x={51 - k * 0.5} y={72 + k * 3} width={18 + k} height={3.4} rx={1.5} fill={METAL} stroke={INK} strokeWidth={1.8} />)}
          {/* head */}
          <g className="v-head">
            <g className="v-antenna" style={{ transformOrigin: '60px 22px' }}>
              <path d="M60 22 l-3 -3 l6 -3 l-6 -3 l3 -3 v-2" stroke={INK} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M60 22 l-3 -3 l6 -3 l-6 -3 l3 -3 v-2" stroke={METAL} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle className="v-bulb" cx={60} cy={5.5} r={5.2} fill={RED} stroke={INK} strokeWidth={2.4} />
              <circle cx={58.3} cy={4} r={1.5} fill="#fff" opacity={0.85} />
            </g>
            <rect x={14} y={40} width={10} height={18} rx={4} fill={MUSTARD} stroke={INK} strokeWidth={2.8} />
            <rect x={96} y={40} width={10} height={18} rx={4} fill={MUSTARD} stroke={INK} strokeWidth={2.8} />
            <rect x={22} y={21} width={76} height={53} rx={17} fill={CREAM} stroke={INK} strokeWidth={3.2} />
            <path d="M84 22.5 q13 3 13 18 v16 q0 15 -14 16.5 q8 -6 8 -17 v-17 q0 -12 -7 -16.5z" fill={CREAM_SH} />
            <path d="M84 22.5 q13 3 13 18 v16 q0 15 -14 16.5 q8 -6 8 -17 v-17 q0 -12 -7 -16.5z" fill={ht} />
            <path d="M30 28 q6 -4 14 -4" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.8} />
            <rect x={31} y={30} width={58} height={38} rx={10} fill={INK} />
            <rect x={34} y={33} width={52} height={32} rx={8} fill={SCREEN} />
            <rect x={34} y={33} width={52} height={32} rx={8} fill={`url(#sl${id})`} />
            <path d="M37 37 q8 -2.5 16 -2" stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.6} />
            <Face mood={mood} />
            {[27, 93].map((x) => <circle key={x} cx={x} cy={69} r={1.4} fill={METAL} stroke={INK} strokeWidth={0.8} />)}
          </g>
          {/* front arm */}
          <ArmView a={ra} left={false} still={still} />
        </g>
      </svg>
      {say && <div key={say} className="tt-bubble tt-pop mb-8 max-w-[260px] px-3.5 py-2 text-[15px]">{say}</div>}
    </div>
  );
}
