/* Pneumatic post: glass tubes with brass joints, and the capsules that carry drawings through them.
   Capsules move with SVG animateMotion (the browser pauses it in hidden tabs). */
import type { ReactNode } from 'react';

const INK = '#0b2a3f';
/** A capsule lying along +x, centred on 0,0 (92 × 40). */
export function Capsule({ color = '#ee6c2b', children }: { color?: string; children?: ReactNode }) {
  return (
    <g strokeLinejoin="round">
      <path d="M-28-19h56q18 4 18 19t-18 19h-56q-18-4-18-19t18-19z" fill="#fffbf2" stroke={INK} strokeWidth="4" />
      <g>{children}</g>
      <path d="M-28-19q-18 4-18 19t18 19h6v-38zM28-19q18 4 18 19t-18 19h-6v-38z" fill={color} stroke={INK} strokeWidth="4" />
      <path d="M-34-10q-5 4-5 9M-14-13h26" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" fill="none" opacity=".85" />
    </g>
  );
}
const LINE = { fill: 'none', strokeWidth: 3.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
/** Tiny doodles for the capsules (24 × 24 around 0,0). */
export const DOODLES: ReactNode[] = [
  <g key="cat" {...LINE} stroke="#0b2a3f"><path d="M-9 7v-13l5 4h8l5-4v13q-9 5-18 0z" /><path d="M-4 1v1M4 1v1" /></g>,
  <g key="sun" {...LINE} stroke="#b63a1e"><circle r="5" /><path d="M0-11v2M0 9v2M-11 0h2M9 0h2M-8-8l1.500 1.500M6.500 6.500L8 8M8-8L6.500-6.500M-6.500 6.500L-8 8" /></g>,
  <g key="fish" {...LINE} stroke="#11506b"><path d="M-10 0q8-10 16 0q-8 10-16 0zM6 0l6-6v12z" /></g>,
  <g key="house" {...LINE} stroke="#0b2a3f"><path d="M-10 0L0-9l10 9M-7-2v11H7V-2M-1.500 9V3h4" /></g>,
  <g key="heart" {...LINE} stroke="#b63a1e"><path d="M0 9q-12-8-9-14q4-5 9 1q5-6 9-1q3 6-9 14z" /></g>,
];

type Joint = [number, number, number];
/** Glass tube. What travels inside goes as children, between the glass and its shine. */
export function TubePath({ d, w = 60, joints = [], children }: { d: string; w?: number; joints?: Joint[]; children?: ReactNode }) {
  return (
    <g fill="none" strokeLinecap="butt" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={w} />
      <path d={d} stroke="#a9d7de" strokeWidth={w - 8} />
      <path d={d} stroke="#2b7894" strokeWidth={w - 15} />
      <path d={d} stroke="#4b9db5" strokeWidth={w * 0.36} />
      <g strokeLinecap="round">{children}</g>
      <path d={d} stroke="#e9f7f6" strokeWidth={w * 0.075} strokeLinecap="round" opacity=".85" strokeDasharray={`${w * 5} ${w * 0.5} ${w * 0.4} ${w * 3.4}`} transform={`translate(0 ${-w * 0.235})`} />
      {joints.map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-9" y={-w / 2 - 6} width="18" height={w + 12} rx="5" fill="#d9a441" stroke={INK} strokeWidth="4" /><path d={`M-3 ${-w / 2}v${w}`} stroke="#fff3cf" strokeWidth="3" /></g>)}
    </g>
  );
}

/** Capsules running along a path. */
export function Convoy({ d, n = 3, dur = 9, calm, scale = 1 }: { d: string; n?: number; dur?: number; calm?: boolean; scale?: number }) {
  if (calm) return null;
  const C = ['#ee6c2b', '#4fa9c4', '#d9a441'];
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} opacity="0">
          <g transform={`scale(${scale})`}><Capsule color={C[i % 3]}><g transform="scale(.95)">{DOODLES[i % DOODLES.length]}</g></Capsule></g>
          <animateMotion path={d} dur={`${dur}s`} begin={`${(-i * dur) / n}s`} repeatCount="indefinite" rotate="auto" calcMode="spline" keyTimes="0;1" keySplines=".35 .1 .65 .9" />
          <set attributeName="opacity" to="1" begin="0s" />
        </g>
      ))}
    </>
  );
}
