/* Preposiciones de movimiento: bucle suave con SMIL; parado muestra la posición clave. */
import { Arrow, BoxBack, BoxFront, Cat, Crate, DEEP, FACE, Flag, Floor, Head, House, KEY,LINE, Mover, SIDE, SOFT, Spot, Table, Tree, type Scene } from './pieces';

const Stairs = () => <path d="M20 104 V90 H50 V74 H80 V58 H110 V42 H140 V104 Z" fill={SIDE} stroke={LINE} strokeWidth={2} />;

/** Vuelta completa: una copia pasa por detrás del árbol y otra por delante. */
const ORBIT = 'M138 82 C138 98 112 104 80 104 C48 104 22 98 22 82 C22 66 48 60 80 60 C112 60 138 66 138 82';
const Half = ({ values }: { values: string }) => (
  <g>
    <animate attributeName="opacity" calcMode="discrete" values={values} keyTimes="0;0.5" dur="4s" repeatCount="indefinite" />
    <animateMotion path={ORBIT} dur="4s" repeatCount="indefinite" />
    <Cat x={0} y={12} s={0.75} />
  </g>
);

export const MOVEMENT: Record<string, Scene> = {
  to: (p) => (
    <>
      <Floor />
      <Spot x={122} y={102} rx={18} />
      <Flag x={138} y={102} h={44} />
      <Arrow d="M24 70 H108" tip={[114, 70]} a={0} />
      <Mover play={p} path="M24 90 H120" at={[118, 90]} />
    </>
  ),
  into: (p) => (
    <>
      <Floor />
      <BoxBack x={76} y={78} w={58} />
      <Arrow d="M20 78 Q46 14 96 42" tip={[100, 46]} a={45} />
      <Mover play={p} path="M22 90 Q54 14 105 66 L105 92" at={[103, 72]} />
      <BoxFront x={76} y={78} w={58} h={24} />
    </>
  ),
  'out-of': (p) => (
    <>
      <Floor />
      <BoxBack x={24} y={78} w={58} />
      <Arrow d="M52 56 Q82 10 130 58" tip={[133, 63]} a={52} />
      <Mover play={p} path="M52 92 L52 66 Q84 10 130 90" at={[86, 50]} />
      <BoxFront x={24} y={78} w={58} h={24} />
    </>
  ),
  onto: (p) => (
    <>
      <Floor />
      <Table x={74} y={70} w={70} />
      <path d="M90 70 H128" stroke={KEY} strokeWidth={4.5} />
      <Arrow d="M22 72 Q46 18 90 36" tip={[95, 39]} a={30} />
      <Mover play={p} path="M24 90 Q56 6 108 58" at={[108, 55]} />
    </>
  ),
  off: (p) => (
    <>
      <Floor />
      <Table x={16} y={54} w={70} />
      <path d="M36 54 H86" stroke={KEY} strokeWidth={4.5} />
      <Arrow d="M62 24 Q112 14 132 66" tip={[134, 72]} a={76} />
      <Mover play={p} path="M52 42 H80 Q120 30 128 90" at={[114, 58]} />
    </>
  ),
  through: (p) => (
    <>
      <Floor />
      <rect x={48} y={58} width={64} height={44} fill={DEEP} />
      <Mover play={p} path="M18 84 H144" at={[80, 84]} />
      {/* Túnel con una ventana para ver que va por dentro. */}
      <path fillRule="evenodd" d="M40 102 V74 C40 40 120 40 120 74 V102 Z M58 102 V76 C58 62 102 62 102 76 V102 Z" fill={SIDE} stroke={LINE} strokeWidth={2} />
      <Arrow d="M20 36 H136" tip={[142, 36]} a={0} />
      <path d="M22 84 H34 M126 84 H138" stroke={KEY} strokeWidth={2.5} strokeDasharray="5 4" />
    </>
  ),
  across: (p) => (
    <>
      <path d="M56 24 H104 L118 112 H42 Z" fill={SIDE} stroke={LINE} strokeWidth={2} />
      <path d="M80 30 V44 M80 104 V108" stroke={LINE} strokeWidth={3} />
      {[53, 65, 77, 89, 101].map((x) => (
        <rect key={x} x={x} y={74} width={6} height={24} fill={FACE} />
      ))}
      <path d="M8 74 H47 M113 74 H152" stroke={LINE} strokeWidth={1.5} />
      <Arrow d="M14 86 H140" tip={[147, 86]} a={0} />
      <Mover play={p} path="M22 74 H138" at={[80, 74]} />
    </>
  ),
  along: (p) => (
    <>
      <path d="M6 100 C50 100 48 62 86 62 C118 62 118 44 154 42" fill="none" stroke={LINE} strokeWidth={22} />
      <path d="M6 100 C50 100 48 62 86 62 C118 62 118 44 154 42" fill="none" stroke={SIDE} strokeWidth={18} />
      <Arrow d="M10 100 C50 100 48 62 86 62 C116 62 118 45 144 43" tip={[149, 42]} a={-6} />
      <Mover play={p} path="M16 86 C52 82 52 48 86 48 C112 48 118 32 144 28" at={[80, 49]} />
    </>
  ),
  up: (p) => (
    <>
      <Stairs />
      <Arrow d="M18 66 L96 22" tip={[101, 19]} a={-29} />
      <Mover play={p} path="M34 78 L124 30" at={[65, 62]} />
    </>
  ),
  down: (p) => (
    <>
      <Stairs />
      <Arrow d="M96 22 L22 64" tip={[17, 67]} a={151} />
      <Mover play={p} path="M124 30 L34 78" at={[95, 46]} flip />
    </>
  ),
  past: (p) => (
    <>
      <Floor y={106} />
      <House x={72} y={86} s={1.2} />
      <Arrow d="M12 114 H142" tip={[149, 114]} a={0} />
      <Mover play={p} path="M18 92 H142" at={[126, 92]} />
    </>
  ),
  around: (p) => (
    <>
      <path d={ORBIT} fill="none" stroke={KEY} strokeWidth={2.5} strokeDasharray="5 5" />
      <Head x={119} y={64} a={9} />
      {p && <Half values="0;1" />}
      <Tree x={80} y={88} s={1.35} />
      {p ? <Half values="1;0" /> : <Cat x={128} y={106} s={0.8} />}
    </>
  ),
  'over-move': (p) => (
    <>
      <Floor />
      <path d="M68 102 V68 M80 102 V68 M92 102 V68 M64 76 H96 M64 92 H96" stroke={LINE} strokeWidth={4} fill="none" />
      <Arrow d="M22 74 C44 4 116 4 138 72" tip={[139, 77]} a={74} />
      <Mover play={p} path="M22 90 C40 6 120 6 138 90" at={[80, 40]} />
    </>
  ),
  'under-move': (p) => (
    <>
      <Floor />
      <Arrow d="M14 110 H140" tip={[147, 110]} a={0} />
      <rect x={44} y={56} width={72} height={46} fill={SOFT} />
      <Mover play={p} path="M18 88 H142" at={[80, 88]} />
      <Table x={34} y={48} w={92} />
    </>
  ),
  towards: (p) => (
    <>
      <Floor />
      <House x={132} y={102} s={1.1} />
      <Arrow d="M62 88 H94" tip={[100, 88]} a={0} />
      <Mover play={p} path="M20 90 H82" at={[44, 90]} />
    </>
  ),
  'away-from': (p) => (
    <>
      <Floor />
      <House x={30} y={102} s={1.1} />
      <Arrow d="M58 66 H134" tip={[141, 66]} a={0} />
      <path d="M92 82 H106 M88 90 H104 M92 98 H106" stroke={KEY} strokeWidth={2} />
      <Mover play={p} path="M60 90 H146" at={[124, 90]} />
    </>
  ),
  from: (p) => (
    <>
      <Floor />
      <Spot x={30} y={102} rx={22} ry={7} />
      <Flag x={16} y={102} h={46} />
      <Arrow d="M32 72 Q70 46 126 74" tip={[131, 78]} a={32} />
      <Mover play={p} path="M36 90 H138" at={[84, 90]} />
    </>
  ),
  'from-to': (p) => (
    <>
      <Floor />
      <Spot x={26} y={102} />
      <Spot x={134} y={102} />
      <Flag x={16} y={102} h={44} />
      <Flag x={144} y={102} h={44} />
      <circle cx={26} cy={60} r={4} fill={KEY} />
      <path d="M26 60 H128" stroke={KEY} strokeWidth={3} />
      <path d="M135 60 l-10 -6 v12 Z" fill={KEY} />
      <Mover play={p} path="M30 90 H128" at={[80, 90]} />
    </>
  ),
  'back-to': (p) => (
    <>
      <Floor />
      <House x={30} y={102} s={1.2} />
      <Arrow d="M66 62 H124 C148 62 148 90 122 90 H70" tip={[63, 90]} a={180} />
      <Mover play={p} path="M58 48 H124 C160 48 152 90 118 90 H58" at={[80, 90]} flip />
    </>
  ),
  via: (p) => (
    <>
      <Floor y={108} />
      <Flag x={18} y={108} h={26} color={DEEP} />
      <Flag x={138} y={108} h={26} color={DEEP} />
      <Spot x={80} y={48} rx={22} ry={9} />
      <circle cx={80} cy={48} r={5} fill={KEY} />
      <Arrow d="M24 92 L80 48 L130 88" tip={[134, 91]} a={39} />
      <Mover play={p} path="M24 82 L80 36 L134 82" at={[80, 34]} />
    </>
  ),
  'round-corner': (p) => (
    <>
      <Mover play={p} path="M22 94 H104 Q122 94 122 76 V22" at={[120, 78]} />
      <Crate x={20} y={32} w={74} h={46} />
      <Arrow d="M20 110 H108 Q138 110 138 80 V34" tip={[138, 28]} a={-90} />
    </>
  ),
};
