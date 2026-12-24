/* Preposiciones de tiempo: relojes, calendarios y líneas de tiempo. Solo números u horas. */
import type { ReactNode } from 'react';
import { Arrow, Cat,DEEP, FACE, Flag, Head, KEY, LINE, Measure, SIDE, SOFT, type Scene } from './pieces';

/** Punto a `deg` grados desde las 12, en sentido horario. */
const pt = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
};

/** Reloj con la hora h:m; `from`/`to` (grados) resaltan un sector. */
function Clock({ cx, cy, r, h, m, from, to }: { cx: number; cy: number; r: number; h: number; m: number; from?: number; to?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="var(--card)" stroke={LINE} strokeWidth={2.5} />
      {from !== undefined && to !== undefined && (
        <path d={`M${cx} ${cy} L${pt(cx, cy, r - 3, from)} A${r - 3} ${r - 3} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(cx, cy, r - 3, to)} Z`} fill={SOFT} stroke={KEY} strokeWidth={2} />
      )}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((d) => (
        <path key={d} d={`M${pt(cx, cy, r - 2, d)} L${pt(cx, cy, r - (d % 90 === 0 ? 7 : 4), d)}`} stroke={LINE} strokeWidth={1.5} />
      ))}
      <path d={`M${cx} ${cy} L${pt(cx, cy, r * 0.5, (h % 12) * 30 + m / 2)}`} stroke="var(--label)" strokeWidth={3.5} />
      <path d={`M${cx} ${cy} L${pt(cx, cy, r * 0.76, m * 6)}`} stroke={KEY} strokeWidth={2.5} />
      <circle cx={cx} cy={cy} r={2.5} fill="var(--label)" />
    </g>
  );
}

const Time = ({ x, y, children }: { x: number; y: number; children: string }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--label)">
    {children}
  </text>
);

/** Calendario de 5×3 días: resalta un día o el mes entero. */
function Calendar({ mark }: { mark: 'day' | 'month' }) {
  return (
    <g>
      <rect x={28} y={20} width={104} height={92} rx={7} fill="var(--card)" stroke={LINE} strokeWidth={2.5} />
      <path d="M28 42 H132" stroke={LINE} strokeWidth={2} />
      <path d="M50 13 V27 M110 13 V27" stroke={LINE} strokeWidth={4} />
      {mark === 'month' && <rect x={33} y={47} width={94} height={60} rx={5} fill={SOFT} stroke={KEY} strokeWidth={3} />}
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3, 4].map((col) => {
          const on = mark === 'day' && row === 1 && col === 2;
          return <rect key={`${row}-${col}`} x={38 + col * 18} y={52 + row * 18} width={12} height={12} rx={2} fill={on ? KEY : mark === 'month' ? DEEP : SIDE} />;
        }),
      )}
    </g>
  );
}

/** Eje temporal hacia la derecha. */
function Line({ y = 84 }: { y?: number }) {
  return (
    <g>
      <path d={`M8 ${y} H150`} stroke={LINE} strokeWidth={2.5} />
      <path d={`M155 ${y} l-9 -5 v10 Z`} fill={LINE} />
      {[20, 40, 60, 80, 100, 120, 140].map((x) => (
        <path key={x} d={`M${x} ${y - 4} v8`} stroke={LINE} strokeWidth={1.5} />
      ))}
    </g>
  );
}

const Span = ({ x1, x2, y = 84 }: { x1: number; x2: number; y?: number }) => <path d={`M${x1} ${y} H${x2}`} stroke={KEY} strokeWidth={8} strokeLinecap="butt" />;

const Dot = ({ x, y = 84 }: { x: number; y?: number }) => <circle cx={x} cy={y} r={6} fill={KEY} stroke="var(--card)" strokeWidth={2} />;

/** Un acontecimiento con principio y fin (una sesión, una película...). */
const Event = ({ children }: { children?: ReactNode }) => (
  <g>
    <rect x={36} y={36} width={88} height={48} rx={6} fill={FACE} stroke={LINE} strokeWidth={2} />
    <path d="M36 46 H124" stroke={LINE} strokeWidth={2} />
    {children}
  </g>
);

const Check = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 7} ${y} l5 5 l9 -11`} fill="none" stroke={KEY} strokeWidth={4} />;

const Hourglass = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} stroke={LINE} strokeWidth={2}>
    <path d="M-9 -13 H9 C9 -5 2 -3 2 0 C2 3 9 5 9 13 H-9 C-9 5 -2 3 -2 0 C-2 -3 -9 -5 -9 -13 Z" fill={FACE} />
    <path d="M-5 11 L0 5 L5 11 Z M-4 -8 H4 L0 -4 Z" fill={KEY} stroke="none" />
  </g>
);

export const TIME: Record<string, Scene> = {
  'at-time': () => (
    <>
      <Clock cx={80} cy={50} r={40} h={3} m={0} />
      <circle cx={80} cy={50} r={46} fill="none" stroke={KEY} strokeWidth={2.5} />
      <Time x={80} y={115}>3:00</Time>
    </>
  ),
  'on-day': () => (
    <>
      <Calendar mark="day" />
      <Cat x={80} y={69} s={0.6} />
    </>
  ),
  'in-month': () => (
    <>
      <Calendar mark="month" />
      <Cat x={80} y={90} s={0.8} />
    </>
  ),
  before: () => (
    <>
      <Line />
      <Span x1={20} x2={100} />
      <Flag x={104} y={84} h={50} color={DEEP} />
      <Cat x={52} y={76} />
      <Arrow d="M94 102 H42" tip={[36, 102]} a={180} />
    </>
  ),
  after: () => (
    <>
      <Line />
      <Span x1={60} x2={142} />
      <Flag x={56} y={84} h={50} color={DEEP} />
      <Cat x={108} y={76} />
      <Arrow d="M66 102 H118" tip={[124, 102]} a={0} />
    </>
  ),
  during: (p) => (
    <>
      <Line />
      <Event />
      {/* Algo puntual que ocurre dentro del acontecimiento. */}
      <Cat x={88} y={76} s={0.85} />
      <circle cx={88} cy={84} r={6} fill={KEY}>
        {p && <animate attributeName="r" values="5;7;5" dur="3s" repeatCount="indefinite" />}
      </circle>
      <path d="M36 92 v8 H124 v-8" fill="none" stroke={LINE} strokeWidth={2} />
    </>
  ),
  throughout: () => (
    <>
      <Line />
      <Event />
      <Span x1={36} x2={124} />
      {[52, 80, 108].map((x) => (
        <Cat key={x} x={x} y={78} s={0.75} />
      ))}
      <Measure from={[36, 100]} to={[124, 100]} />
    </>
  ),
  until: (p) => (
    <>
      <Line />
      <Dot x={20} />
      {/* Continúa sin cortes y se detiene en el límite. */}
      <path d="M20 84 H114" stroke={KEY} strokeWidth={8} strokeLinecap="butt">
        {p && <animate attributeName="d" values="M20 84 H26;M20 84 H114;M20 84 H114" keyTimes="0;0.75;1" dur="3.5s" repeatCount="indefinite" />}
      </path>
      <path d="M118 62 V106" stroke="var(--label)" strokeWidth={5} />
      <Cat x={70} y={76} />
    </>
  ),
  'by-deadline': () => (
    <>
      <Line />
      <Flag x={118} y={84} h={56} />
      <path d="M22 98 V106 H114 V98" fill="none" stroke={KEY} strokeWidth={2} strokeDasharray="5 4" />
      {/* Hecho una sola vez, en algún momento antes de la fecha límite. */}
      <circle cx={78} cy={30} r={14} fill={SOFT} stroke={KEY} strokeWidth={2} />
      <Check x={78} y={30} />
      <Cat x={78} y={78} s={0.9} />
      <Dot x={78} />
    </>
  ),
  since: (p) => (
    <>
      <Line />
      <Span x1={34} x2={126} />
      <Flag x={34} y={84} h={52} />
      <Dot x={34} />
      <path d="M126 36 V100" stroke={LINE} strokeWidth={2} strokeDasharray="4 4" />
      <Cat x={126} y={76} />
      {p && (
        <circle cx={34} cy={84} r={4} fill="var(--card)">
          <animate attributeName="cx" values="34;126" dur="3s" repeatCount="indefinite" />
        </circle>
      )}
    </>
  ),
  'for-duration': () => (
    <>
      <Line />
      <Span x1={34} x2={126} />
      <path d="M34 62 V98 M126 62 V98" stroke={KEY} strokeWidth={3} />
      <Measure from={[36, 66]} to={[124, 66]} />
      <Hourglass x={80} y={40} />
      <Cat x={146} y={76} s={0.6} />
    </>
  ),
  'from-until': () => (
    <>
      <Line />
      <Span x1={34} x2={120} />
      <Flag x={34} y={84} h={46} />
      <Flag x={120} y={84} h={46} />
      <Dot x={34} />
      <Dot x={120} />
      <Cat x={78} y={76} />
    </>
  ),
  'between-times': () => (
    <>
      <Line y={96} />
      <Clock cx={30} cy={40} r={24} h={2} m={0} />
      <Clock cx={130} cy={40} r={24} h={5} m={0} />
      <path d="M30 68 V96 M130 68 V96" stroke={LINE} strokeWidth={2} strokeDasharray="4 4" />
      <path d="M33 96 H127" stroke={SOFT} strokeWidth={10} strokeLinecap="butt" />
      <Cat x={80} y={88} />
      <Dot x={80} y={96} />
    </>
  ),
  'within-time': () => (
    <>
      <Clock cx={60} cy={60} r={42} h={12} m={20} from={0} to={120} />
      <circle cx={124} cy={40} r={17} fill={SOFT} stroke={KEY} strokeWidth={2} />
      <Check x={124} y={40} />
      <Cat x={128} y={104} />
    </>
  ),
  'past-hour': () => (
    <>
      <Clock cx={80} cy={50} r={40} h={3} m={15} from={0} to={90} />
      <path d={`M${pt(80, 50, 46, 0)} A46 46 0 0 1 ${pt(80, 50, 46, 90)}`} fill="none" stroke={KEY} strokeWidth={2.5} />
      <Head x={126} y={50} a={90} />
      <Time x={80} y={115}>3:15</Time>
    </>
  ),
  'to-hour': () => (
    <>
      <Clock cx={80} cy={52} r={40} h={2} m={45} from={270} to={360} />
      <path d={`M${pt(80, 52, 46, 270)} A46 46 0 0 1 ${pt(80, 52, 46, 360)}`} fill="none" stroke={KEY} strokeWidth={2.5} />
      <Head x={80} y={6} a={0} />
      <Time x={80} y={116}>2:45</Time>
    </>
  ),
  'around-time': (p) => (
    <>
      <Clock cx={80} cy={50} r={38} h={3} m={0} from={-30} to={30} />
      <circle cx={80} cy={50} r={45} fill="none" stroke={KEY} strokeWidth={2.5} strokeDasharray="3 7">
        {p && <animateTransform attributeName="transform" type="rotate" values="-8 80 50;8 80 50;-8 80 50" dur="3s" repeatCount="indefinite" />}
      </circle>
      <Time x={80} y={115}>≈ 3:00</Time>
    </>
  ),
  'ahead-of': () => (
    <>
      <Line />
      {/* La marca con reloj es la hora prevista: el gato ya terminó antes. */}
      <path d="M112 40 V108" stroke={LINE} strokeWidth={2.5} strokeDasharray="5 4" />
      <circle cx={112} cy={30} r={11} fill={FACE} stroke={LINE} strokeWidth={2} />
      <path d="M112 24 v6 h5" fill="none" stroke={LINE} strokeWidth={2} />
      <Check x={46} y={32} />
      <Cat x={46} y={76} />
      <Arrow d="M108 102 H54" tip={[47, 102]} a={180} />
    </>
  ),
};
