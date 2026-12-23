/* Preposiciones de lugar: escenas casi estáticas. */
import { Arrow, BoxBack, BoxFront, Cat, Crate, DEEP, FACE, Floor, House, KEY, LINE, Measure, SIDE, SOFT, Spot, Table, Tree, type Scene } from './pieces';

/** Respiración mínima para que la escena no parezca congelada. */
function Idle({ play, children }: { play: boolean; children: React.ReactNode }) {
  return (
    <g>
      {play && <animateTransform attributeName="transform" type="translate" values="0 0;0 -1.5;0 0" dur="3.5s" repeatCount="indefinite" />}
      {children}
    </g>
  );
}

/** Casa en sección (se ve el interior). */
const CutHouse = ({ x }: { x: number }) => (
  <g stroke={LINE}>
    <path d={`M${x} 52 L${x + 36} 22 L${x + 72} 52 Z`} fill={SIDE} strokeWidth={2} />
    <rect x={x + 6} y={52} width={60} height={50} fill={SOFT} strokeWidth={5} />
  </g>
);

const Hill = () => <path d="M18 102 L76 36 Q82 30 88 36 L146 102 Z" fill={SIDE} stroke={LINE} strokeWidth={2} />;

const Rug = () => <path d="M36 58 H124 L150 108 H10 Z" fill={FACE} stroke={LINE} strokeWidth={2} />;

export const PLACE: Record<string, Scene> = {
  in: (p) => (
    <>
      <Floor />
      <BoxBack x={45} y={72} w={70} />
      <Idle play={p}>
        <Cat x={80} y={93} />
      </Idle>
      <BoxFront x={45} y={72} w={70} h={30} />
    </>
  ),
  on: (p) => (
    <>
      <Floor />
      <Table x={28} y={70} w={104} />
      <path d="M62 70 H98" stroke={KEY} strokeWidth={4.5} />
      <Idle play={p}>
        <Cat x={80} y={68} s={1.1} />
      </Idle>
    </>
  ),
  under: () => (
    <>
      <Floor />
      <Spot x={80} y={102} rx={26} />
      <Cat x={80} y={101} />
      <Table x={28} y={54} w={104} />
    </>
  ),
  above: (p) => (
    <>
      <Floor />
      <Table x={32} y={78} w={96} />
      <Idle play={p}>
        {/* Flota con un globo: queda claro que no toca. */}
        <path d="M71 28 Q62 24 60 20" fill="none" stroke={LINE} strokeWidth={1.5} />
        <ellipse cx={57} cy={13} rx={9} ry={11} fill={FACE} stroke={LINE} strokeWidth={2} />
        <Cat x={80} y={45} s={0.9} />
      </Idle>
      <Measure from={[80, 51]} to={[80, 73]} />
    </>
  ),
  below: () => (
    <>
      <Floor />
      <rect x={14} y={38} width={62} height={7} rx={2} fill={SIDE} stroke={LINE} strokeWidth={2} />
      <Crate x={28} y={20} w={22} h={18} d={5} />
      <path d="M80 41 H150" stroke={LINE} strokeWidth={1.5} strokeDasharray="3 4" />
      <Measure from={[112, 48]} to={[112, 64]} />
      <Cat x={112} y={101} />
    </>
  ),
  over: (p) => (
    <>
      <Floor />
      <Crate x={60} y={76} w={32} h={26} />
      <Arrow d="M24 96 C40 10 116 10 134 90" tip={[135, 95]} a={76} />
      <Idle play={p}>
        <Cat x={80} y={45} s={0.9} />
      </Idle>
    </>
  ),
  'next-to': () => (
    <>
      <Floor />
      <Crate x={40} y={66} w={40} h={36} />
      <Cat x={102} y={101} s={1.1} />
      <path d="M40 108 H116" stroke={KEY} strokeWidth={3.5} />
    </>
  ),
  by: () => (
    <>
      <Floor />
      <g stroke={LINE} strokeWidth={2.5}>
        <rect x={38} y={24} width={46} height={52} fill={SOFT} />
        <path d="M61 24 V76 M38 50 H84" fill="none" />
        <rect x={33} y={76} width={56} height={6} fill={SIDE} />
      </g>
      <Spot x={107} y={102} rx={18} />
      <Cat x={106} y={101} s={1.15} />
    </>
  ),
  between: () => (
    <>
      <Floor />
      <Spot x={81} y={102} rx={22} />
      <Crate x={18} y={68} w={30} h={34} />
      <Crate x={108} y={68} w={30} h={34} />
      <Cat x={80} y={101} />
    </>
  ),
  among: () => (
    <>
      <Floor />
      <Tree x={24} y={92} />
      <Tree x={62} y={82} s={0.9} />
      <Tree x={108} y={84} />
      <Tree x={140} y={94} />
      <Spot x={81} y={103} rx={20} />
      <Cat x={80} y={102} />
      <Tree x={42} y={112} s={0.8} />
      <Tree x={122} y={112} s={0.8} />
    </>
  ),
  behind: (p) => (
    <>
      <Floor />
      <Idle play={p}>
        <Cat x={80} y={72} s={1.15} />
      </Idle>
      <Crate x={53} y={62} w={50} h={40} />
    </>
  ),
  'in-front-of': () => (
    <>
      <Floor y={96} />
      <Crate x={46} y={40} w={64} h={56} />
      <Spot x={80} y={109} rx={22} />
      <Cat x={80} y={108} s={1.1} />
    </>
  ),
  near: () => (
    <>
      <Floor />
      <House x={46} y={102} s={1.2} />
      <Cat x={106} y={101} />
      <Measure from={[76, 110]} to={[96, 110]} />
    </>
  ),
  'far-from': () => (
    <>
      <Floor />
      <House x={28} y={102} />
      <Cat x={138} y={101} s={0.75} />
      <Measure from={[55, 90]} to={[123, 90]} />
    </>
  ),
  opposite: () => (
    <>
      <Floor />
      <Table x={58} y={76} w={44} />
      <g style={{ filter: 'grayscale(1)' }}>
        <Cat x={30} y={101} flip />
      </g>
      <Cat x={130} y={101} />
      <Measure from={[47, 62]} to={[113, 62]} />
    </>
  ),
  inside: (p) => (
    <>
      <Floor />
      <CutHouse x={44} />
      <Idle play={p}>
        <Cat x={80} y={98} />
      </Idle>
    </>
  ),
  outside: () => (
    <>
      <Floor />
      <CutHouse x={14} />
      <ellipse cx={50} cy={96} rx={15} ry={4} fill={DEEP} />
      <Spot x={124} y={102} rx={20} />
      <Cat x={123} y={101} />
    </>
  ),
  against: () => (
    <>
      <Floor />
      <rect x={38} y={18} width={20} height={84} fill={SIDE} stroke={LINE} strokeWidth={2} />
      <path d="M58 60 V96" stroke={KEY} strokeWidth={4.5} />
      <Cat x={82} y={100} s={1.25} tilt={-22} />
    </>
  ),
  at: () => (
    <>
      <Floor />
      <path d="M58 102 V30" stroke={LINE} strokeWidth={3} />
      <circle cx={58} cy={28} r={13} fill={FACE} stroke={LINE} strokeWidth={2} />
      <path d="M51 23 h14 v9 h-14 Z M53 34 v-2 M63 34 v-2" fill={SIDE} stroke={LINE} strokeWidth={1.5} />
      <Spot x={84} y={102} rx={14} />
      <circle cx={84} cy={102} r={2.5} fill={KEY} />
      <Cat x={84} y={100} />
    </>
  ),
  'on-top-of': () => (
    <>
      <Floor />
      <Crate x={52} y={80} w={50} h={22} />
      <Crate x={56} y={58} w={40} h={22} top={SOFT} />
      <path d="M56 58 h40 l8 -8" fill="none" stroke={KEY} strokeWidth={3} />
      <Cat x={80} y={55} />
    </>
  ),
  underneath: () => (
    <>
      <Floor />
      <Spot x={76} y={102} rx={24} />
      <Cat x={76} y={101} s={0.9} />
      {/* Caja volcada y levantada por un lado, justo encima. */}
      <g transform="rotate(-16 122 102)">
        <rect x={48} y={46} width={74} height={24} fill={SIDE} stroke={LINE} strokeWidth={2} />
        <path d="M48 70 H122" stroke={KEY} strokeWidth={4} />
      </g>
      <rect x={118} y={76} width={6} height={26} fill={DEEP} stroke={LINE} strokeWidth={1.5} />
    </>
  ),
  'at-the-top-of': () => (
    <>
      <Floor />
      <Hill />
      <path d="M67 46 L76 36 Q82 30 88 36 L97 46 Z" fill={SOFT} stroke={KEY} strokeWidth={2.5} />
      <Cat x={82} y={33} s={0.85} />
    </>
  ),
  'at-the-bottom-of': () => (
    <>
      <Floor />
      <Hill />
      <path d="M18 102 L34 84 H130 L146 102 Z" fill={SOFT} stroke={KEY} strokeWidth={2.5} />
      <Cat x={82} y={101} s={0.85} />
    </>
  ),
  'in-the-middle-of': () => (
    <>
      <Rug />
      <path d="M80 58 V108 M23 83 H137" stroke={KEY} strokeWidth={1.5} strokeDasharray="4 4" />
      <Spot x={80} y={84} rx={20} ry={7} />
      <Cat x={80} y={85} />
    </>
  ),
  'in-the-corner-of': () => (
    <>
      <rect x={24} y={16} width={112} height={90} fill={FACE} stroke={LINE} strokeWidth={2.5} />
      <path d="M94 106 H136 V66 Z" fill={SOFT} />
      <path d="M92 106 H136 V64" fill="none" stroke={KEY} strokeWidth={4} />
      <Cat x={116} y={103} />
    </>
  ),
  'on-the-left-of': () => (
    <>
      <Floor />
      <rect x={10} y={50} width={52} height={52} rx={6} fill={SOFT} />
      <Crate x={66} y={62} w={40} h={40} />
      <Cat x={35} y={101} />
      <Arrow d="M82 36 H38" tip={[34, 36]} a={180} />
    </>
  ),
  'on-the-right-of': () => (
    <>
      <Floor />
      <rect x={98} y={50} width={52} height={52} rx={6} fill={SOFT} />
      <Crate x={50} y={62} w={40} h={40} />
      <Cat x={122} y={101} />
      <Arrow d="M76 36 H120" tip={[124, 36]} a={0} />
    </>
  ),
  'on-the-edge-of': () => (
    <>
      <Floor />
      <Table x={16} y={68} w={100} />
      <path d="M100 68 H116 V75" fill="none" stroke={KEY} strokeWidth={4.5} />
      <Cat x={108} y={67} />
    </>
  ),
  within: (p) => (
    <>
      <ellipse cx={80} cy={76} rx={68} ry={36} fill={SOFT} stroke={KEY} strokeWidth={3} />
      <House x={56} y={90} />
      <Measure from={[82, 90]} to={[141, 90]} />
      <Idle play={p}>
        <Cat x={104} y={80} s={0.8} />
      </Idle>
    </>
  ),
  beyond: () => (
    <>
      <rect x={90} y={40} width={64} height={62} rx={6} fill={SOFT} />
      <Floor />
      <Cat x={130} y={101} s={0.85} />
      <path d="M70 102 V66 M80 102 V66 M90 102 V66 M66 74 H94 M66 90 H94" stroke={LINE} strokeWidth={3.5} fill="none" />
      <House x={28} y={102} s={0.8} />
      <Arrow d="M34 52 Q80 14 124 56" tip={[127, 60]} a={48} />
    </>
  ),
  'upon-surface': (p) => (
    <>
      <path d="M38 62 H142 L122 102 H18 Z" fill={SOFT} stroke={KEY} strokeWidth={3} />
      <path d="M18 102 v7 H122 L142 69 v-7 L122 102 Z" fill={DEEP} stroke={LINE} strokeWidth={2} />
      <Idle play={p}>
        <Cat x={80} y={87} s={1.15} />
      </Idle>
    </>
  ),
};
