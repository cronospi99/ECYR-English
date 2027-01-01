/* Plain drawing of the same SceneState, for devices without WebGL. */
import { KINDS, type Kind } from './rules';
import type { Target, ViewProps } from './view';

import { crewName } from './crew';

const FILL: Record<Kind, string> = { X: '#ffa62b', Y: '#f4df4e', Z: '#ff6a58' };

export default function View2D({ scene: s, holo, lights, onPick }: ViewProps) {
  const v = s.vars;
  const raft = v.raft === 'net' ? { x: 120, y: 126 } : { x: s.raftSide ? 148 : 92, y: 90 };
  const water = 50 + Math.min(s.tides, 24);
  const planksAt = v.planks === 'bridge' ? [80, 27] : v.planks === 'floating' ? [82, 58] : v.planks === 'net' ? [140, 128] : v.planks === 'hand' ? [44, 26] : null;
  const ropeAt = v.rope === 'bridge' ? [150, 26] : v.rope === 'water' ? [130, 52] : v.rope === 'hand' ? [58, 44] : v.rope === 'guide' ? [120, 72] : null;
  /** Makes a drawing touchable and outlines it when a condition is about it. */
  const thing = (target: Target) => ({ onClick: () => onPick({ type: 'thing', target }), className: lights.includes(target) ? 'cnd-lit' : 'cnd-thing' });
  const tag = (x: number, y: number, text: string) => <text x={x} y={y} textAnchor="middle" className="cnd-svg-t">{text}</text>;
  let seat = 0;
  return (
    <svg className="cnd-svg" viewBox="0 0 240 150" role="img" aria-label="Diagram of the river">
      <rect x="0" y="0" width="70" height="150" fill="#24383c" />
      <rect x="170" y="0" width="70" height="150" fill="#24383c" />
      <rect x="70" y="0" width="100" height="150" fill={`rgb(10, ${water + 20}, ${water + 30})`} />
      {tag(40, 146, 'bank')}
      {tag(200, 146, 'bank')}
      {[86, 120, 154].map((x) => (
        <path key={x} d={`M${x} 55 v${v.current === 'strong' ? 26 : 8} m-4 -5 l4 5 l4 -5`} stroke="#bfe4ee" strokeWidth="1.5" fill="none" />
      ))}
      <g {...thing('gate')}>
        <rect x="66" y={8} width="108" height={v.current === 'slow' ? 9 : 4} fill={v.current === 'slow' ? '#8a6128' : '#5f7a78'} />
        {tag(198, 14, v.current === 'slow' ? 'gate closed' : 'gate open')}
      </g>
      <g {...thing('crank')}>
        <circle cx={v.crank === 'fitted' ? 62 : 46} cy={12} r="6" fill="transparent" stroke="#d1a54a" strokeWidth="2" />
        {tag(v.crank === 'fitted' ? 44 : 28, 14, 'crank')}
      </g>
      <g {...thing('bridge')}>
        {v.bridge === 'hanging'
          ? <path d="M70 34 H108 M132 34 H170" stroke="#8a6036" strokeWidth="8" />
          : <path d="M70 34 l12 10 M170 34 l-12 10" stroke="#8a6036" strokeWidth="8" />}
      </g>
      <g {...thing('rope')}>
        {v.rope === 'bridge' && <path d="M70 29 Q120 44 170 29" stroke="#e6d3a3" strokeWidth="2" fill="none" />}
        {v.rope === 'water' && <path d="M90 55 q8 -8 16 0 t16 0 t16 0" stroke="#e6d3a3" strokeWidth="2" fill="none" />}
        {v.rope === 'hand' && <circle cx="58" cy="30" r="6" stroke="#e6d3a3" strokeWidth="2" fill="transparent" />}
        {(v.rope === 'guide' || holo === 'rope') && <path d="M68 76 H172" stroke={holo === 'rope' ? '#9ae8ff' : '#e6d3a3'} strokeWidth="3" strokeDasharray={holo === 'rope' ? '4 3' : undefined} />}
        {ropeAt && tag(ropeAt[0], ropeAt[1], 'rope')}
      </g>
      {planksAt && (
        <g {...thing('planks')}>
          {[0, 6, 12].map((x) => <rect key={x} x={planksAt[0] + x} y={planksAt[1]} width="4" height="14" fill="#c08a4e" />)}
          {tag(planksAt[0] + 8, planksAt[1] + 22, 'planks')}
        </g>
      )}
      <g {...thing('net')}>
        <path d="M70 136 H170" stroke="#cfc9ae" strokeWidth="4" strokeDasharray="3 3" />
        {tag(184, 134, 'net')}
      </g>
      <g {...thing('raft')}>
        <rect x={raft.x - 20} y={raft.y - 12} width="40" height="24" rx="3" fill="#8a6036" stroke={v.planks === 'raft' ? '#e8b878' : 'none'} strokeWidth="4" />
        {v.rope === 'raft' && <path d={`M${raft.x - 12} ${raft.y - 14} v28 M${raft.x + 12} ${raft.y - 14} v28`} stroke="#e6d3a3" strokeWidth="2" />}
        {tag(raft.x, raft.y + 24, 'raft')}
      </g>
      {holo === 'stronger' && <rect x={raft.x - 26} y={raft.y - 18} width="52" height="36" fill="none" stroke="#9ae8ff" strokeWidth="2" strokeDasharray="4 3" />}
      {holo === 'gate' && <rect x="66" y="12" width="108" height="8" fill="#9ae8ff" opacity=".5" />}
      {holo === 'bridge' && <rect x={v.current === 'slow' ? 80 : 130} y={v.current === 'slow' ? 62 : 120} width="20" height="14" fill="#9ae8ff" opacity=".5" />}
      {KINDS.flatMap((k, row) =>
        Array.from({ length: s.people[k] }, (_, i) => {
          const far = i < s.far[k];
          const rank = far ? s.far[k] - 1 - i : i - s.far[k]; // the last ones across come back first, as in the scene
          const aboard = v.raft === 'shore' && (far ? 1 : 0) === s.raftSide && rank < s.load[k];
          const at = aboard ? seat++ : 0;
          const x = aboard ? raft.x - 12 + at * 12 : far ? 186 + i * 24 : 54 - i * 24;
          const y = aboard ? raft.y : 64 + row * 26;
          return (
            <g key={`${k}${i}`} transform={`translate(${x} ${y})`} className="cnd-thing" onClick={() => onPick({ type: 'person', kind: k, index: i })}>
              <circle r={aboard ? 7 : 10} fill={FILL[k]} />
              <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0d1418">{crewName(k, i)[0]}</text>
              <title>{crewName(k, i)}</title>
            </g>
          );
        }),
      )}
    </svg>
  );
}
