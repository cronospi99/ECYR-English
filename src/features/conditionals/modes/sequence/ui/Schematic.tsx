/* The lock as an engineer's drawing, for devices without WebGL: the same moments as the 3D scene, moved by hand on
   plain SVG. City on the left (dry), chamber in the middle, sea on the right. */
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { CHARGED, FLOAT, SEA, WARM, type Plant } from '../machine';
import { poseOf } from '../../../scene-lock/pose';
import type { Moment } from '../reel';

const W = 960, H = 420, FLOOR = 352, UNIT = 58, LEFT = 330, RIGHT = 630;
const high = (water: number) => FLOOR - water * UNIT;
/** Where each piece is, for the markers. */
const AT: Record<string, [number, number]> = {
  inner: [LEFT, 250], outer: [RIGHT, 250], vent: [392, 78], load: [480, 250], craft: [480, 250], hook: [480, 150], net: [760, 250], fill: [668, 330], pump: [250, 318],
  gauge: [200, 150], signal: [268, 96], bell: [570, 74], sea: [790, 180],
};
export interface Drawing { draw(m: Moment): void; project(name: string, box: HTMLElement): { x: number; y: number; visible: boolean } }

export default function Schematic({ plant, lit, ref }: { plant: Plant; lit: string | null; ref: Ref<Drawing> }) {
  const svg = useRef<SVGSVGElement>(null), was = useRef({ out: 0, last: 0, put: new Map<string, string>() });
  useEffect(() => { was.current.put.clear(); }, [plant]);
  useImperativeHandle(ref, () => ({
    draw(m) {
      const el = svg.current;
      if (!el) return;
      const p = poseOf(m, plant), now = performance.now() / 1000, w = was.current, dt = Math.min(0.1, now - w.last);
      w.last = now;
      const gone = m.lock.load !== 'chamber' && !m.fault ? 1 : 0;
      w.out = gone ? Math.min(1, w.out + dt / 1.6) : 0;
      /** Only what changes is touched: a lock at rest costs nothing. */
      const set = (name: string, k: string, v: string | number) => {
        const key = `${name} ${k}`, text = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
        if (w.put.get(key) === text) return;
        w.put.set(key, text);
        el.querySelector(`[data-p="${name}"]`)?.setAttribute(k, text);
      };
      const top = high(p.water);
      set('water', 'y', top); set('water', 'height', Math.max(0, FLOOR - top));
      set('face', 'transform', `translate(0 ${top})`); set('face', 'opacity', p.water > 0.02 ? 1 : 0);
      set('inner', 'transform', `translate(0 ${-p.inner * 168})`); set('outer', 'transform', `translate(0 ${-p.outer * 168})`);
      set('vent', 'transform', `translate(392 78) rotate(${p.vent * 90})`); set('air', 'opacity', p.vent > 0.5 ? 0.9 : 0);
      const afloat = plant.load === 'divers' || (plant.load === 'bathyscaphe' && plant.way === 'in') ? 0 : 1, floor = FLOOR - 34;
      const free = Math.min(floor, afloat && p.water >= FLOAT - 1 ? top + 6 : plant.way === 'in' && p.water >= 3.9 ? 236 : floor), hung = plant.load === 'cargo' ? Math.min(floor, Math.max(floor - 14, top)) : 236;
      const y = free + (hung - free) * p.held, x = 480 + (plant.way === 'out' ? 1 : -1) * w.out * (plant.way === 'out' ? 290 : 270);
      set('load', 'transform', `translate(${x} ${gone ? (plant.way === 'out' ? Math.max(y, 250) : floor) : y})`);
      set('chain', 'y2', plant.load === 'cargo' ? 64 : (p.held ? y : 150) - 30); set('chain', 'opacity', gone ? 0 : 1);
      set('ropes', 'opacity', plant.load === 'cargo' && p.held > 0.5 && !gone ? 1 : 0); set('ropes', 'd', `M440 ${FLOOR}V${y + 20}M520 ${FLOOR}V${y + 20}`);
      set('jet', 'opacity', p.fill ? 1 : 0); set('suck', 'opacity', p.drain ? 1 : 0); set('wheel', 'transform', `translate(250 318) rotate(${p.fill || p.drain ? (now * 220) % 360 : 0})`);
      set('needle', 'transform', `translate(200 150) rotate(${-120 + (p.water / SEA) * 240})`);
      set('lamp', 'fill', p.green ? '#57f0b0' : '#31483c'); set('bell', 'transform', `translate(570 74) rotate(${p.bell ? Math.sin(now * 14) * 12 : 0})`);
      set('net', 'opacity', p.net); set('tank', 'width', (Math.min(CHARGED, m.lock.charge) / CHARGED) * 60); set('warm', 'opacity', Math.min(1, p.warmth / WARM) * 0.9); set('hose', 'opacity', p.charge ? 1 : 0);
      set('boom', 'opacity', m.fault ? 1 : 0);
    },
    project(name, box) {
      const k = Math.min(box.clientWidth / W, box.clientHeight / H), [x, y] = AT[name] ?? AT.load;
      return { x: (box.clientWidth - W * k) / 2 + x * k, y: (box.clientHeight - H * k) / 2 + y * k, visible: true };
    },
  }), [plant]);
  const on = (name: string) => (lit === name ? 'lit' : undefined), green = plant.needle;
  return (
    <svg ref={svg} className="seq-drawing" viewBox={`0 0 ${W} ${H}`} aria-hidden focusable="false">
      <defs>
        <linearGradient id="sq-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f9a9b" /><stop offset="1" stopColor="#0f3a42" /></linearGradient>
        <linearGradient id="sq-city" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2521" /><stop offset="1" stopColor="#3a2c1f" /></linearGradient>
        <pattern id="sq-net" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 0 16 16M16 0 0 16" stroke="#f4eedb" strokeWidth="1.4" /></pattern>
      </defs>
      <rect x="-800" y="-400" width="1130" height="1400" fill="url(#sq-city)" />
      <g fill="#0f130e">{[20, 78, 150, 226].map((x, i) => <path key={x} d={`M${x} 352V${150 + (i % 2) * 46}h44V352Z`} />)}</g>
      <g fill="#f0b85a">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <rect key={i} x={[28, 48, 86, 106, 158, 178, 234, 254][i % 8]} y={214 + ((i * 37) % 90)} width="7" height="11" opacity=".85" />)}</g>
      <rect x={RIGHT} y={high(SEA)} width="1130" height="1000" fill="url(#sq-sea)" />
      <path d={`M${RIGHT} ${high(SEA)}h1130`} stroke="#9fcecb" strokeWidth="3" />
      <path d="M630 352c60-22 90 6 150-8s110-22 180-4v400H630Z" fill="#1c4a48" />
      <rect x="-800" y={FLOOR} width="1430" height="700" fill="#2a2018" /><path d={`M-800 ${FLOOR}H${RIGHT}`} stroke="#c5aa7d" strokeWidth="4" />
      {/* chamber */}
      <rect x={LEFT} y="52" width={RIGHT - LEFT} height={FLOOR - 52} fill="#16211d" />
      <rect data-p="water" x={LEFT} y={FLOOR} width={RIGHT - LEFT} height="0" fill="url(#sq-sea)" opacity=".9" />
      <path data-p="face" d={`M${LEFT} 0q25-5 50 0t50 0 50 0 50 0 50 0 50 0`} stroke="#d8fffb" strokeWidth="3" fill="none" />
      <path data-p="jet" d="M628 334q-40-26-72 14" stroke="#bff" strokeWidth="9" fill="none" strokeLinecap="round" opacity="0" />
      <path data-p="suck" d="M334 340h44m-14-9-16 9 16 9" stroke="#bff" strokeWidth="5" fill="none" opacity="0" />
      {/* pump, pipes */}
      <path d="M268 336H330M630 336h56v-10" stroke="#8a4b2b" strokeWidth="14" fill="none" /><path d="M268 332H330M630 332h50" stroke="#f2b98a" strokeWidth="3" fill="none" />
      <g data-p="wheel" className={on('pump')} transform="translate(250 318)"><circle r="26" fill="#3d1f14" stroke="#d98a55" strokeWidth="6" /><path d="M-22 0H22M0-22V22" stroke="#d98a55" strokeWidth="5" /></g>
      <circle className={on('fill')} cx="668" cy="330" r="13" fill="#3d1f14" stroke="#d98a55" strokeWidth="5" />
      {/* air valve */}
      <path d="M392 52V10" stroke="#8a4b2b" strokeWidth="16" /><path data-p="air" d="M392 104V60m-9 12 9-12 9 12" stroke="#f4eedb" strokeWidth="4" fill="none" opacity="0" />
      <g data-p="vent" className={on('vent')} transform="translate(392 78)"><circle r="15" fill="#3d1f14" stroke="#d98a55" strokeWidth="5" /><path d="M-11 0H11" stroke="#f2b98a" strokeWidth="5" /></g>
      {/* load */}
      <path data-p="ropes" d="M440 352V320M520 352V320" stroke="#d2a971" strokeWidth="4" opacity="0" />
      <line data-p="chain" className={on('hook')} x1="480" y1="52" x2="480" y2="200" stroke="#c5aa7d" strokeWidth="5" strokeDasharray="9 5" opacity={plant.load === 'cargo' ? 0 : 1} />
      <rect data-p="net" x="690" y="190" width="180" height="150" rx="40" fill="url(#sq-net)" stroke="#f4eedb" strokeWidth="2" opacity="0" />
      <g data-p="load" className={lit === 'load' || lit === 'craft' ? 'lit' : undefined} transform="translate(480 236)">
        {plant.load === 'bathyscaphe' && <><rect x="-62" y="-28" width="124" height="56" rx="28" fill="#8a4b2b" stroke="#f2b98a" strokeWidth="4" /><circle cx="34" cy="0" r="15" fill="#ffe0a0" stroke="#3d1f14" strokeWidth="5" /><circle cx="-10" cy="0" r="9" fill="#9fcecb" stroke="#3d1f14" strokeWidth="4" /><rect x="-18" y="-42" width="36" height="16" rx="4" fill="#8a4b2b" stroke="#f2b98a" strokeWidth="3" />
          {plant.start.charge !== undefined && <><rect x="-32" y="14" width="64" height="9" fill="#0f130e" /><rect data-p="tank" x="-30" y="16" width="0" height="5" fill="#62cfbb" /><path data-p="hose" d="M-60-10q-50-50-30-150" stroke="#62cfbb" strokeWidth="5" fill="none" opacity="0" /></>}
          {plant.way === 'in' && <path d="M-46 10 -38 20M-38 8l-9 12" stroke="#0f130e" strokeWidth="4" />}</>}
        {plant.load === 'cargo' && <g fill="#7a5632" stroke="#e9d19b" strokeWidth="3"><rect x="-58" y="-16" width="38" height="36" /><rect x="-18" y="-16" width="38" height="36" /><rect x="22" y="-16" width="38" height="36" /><rect x="-38" y="-52" width="38" height="36" /><rect x="2" y="-52" width="38" height="36" /></g>}
        {plant.load === 'divers' && <><path d="M-44 32V-8a44 40 0 0 1 88 0V32Z" fill="#35574d" stroke="#c5aa7d" strokeWidth="5" /><rect x="-26" y="-14" width="52" height="28" rx="8" fill="#9fcecb" /><rect data-p="warm" x="-26" y="-14" width="52" height="28" rx="8" fill="#ffb25a" opacity="0" /><g fill="#0f130e"><circle cx="-11" cy="-1" r="6" /><circle cx="11" cy="-1" r="6" /><path d="M-20 14q9-14 18 0ZM2 14q9-14 18 0Z" /></g></>}
      </g>
      {/* gates */}
      {([['inner', LEFT], ['outer', RIGHT]] as const).map(([name, x]) => (
        <g key={name}><path d={`M${x} 20V180M${x} ${FLOOR}v6`} stroke="#4d4b3b" strokeWidth="24" /><g data-p={name} className={on(name)}><rect x={x - 12} y="180" width="24" height={FLOOR - 180} fill={name === 'inner' ? '#8c5a1c' : '#1f6b58'} stroke="#f2b98a" strokeWidth="4" /><path d={`M${x} 196V${FLOOR - 16}`} stroke="#f4eedb" strokeWidth="3" strokeDasharray="2 14" strokeLinecap="round" /></g></g>
      ))}
      {/* instruments */}
      <circle cx="200" cy="150" r="42" fill="#cac8a2" stroke="#8a4b2b" strokeWidth="8" />
      {green !== undefined && <path d="M200 120v-9" stroke="#0f8a5c" strokeWidth="13" transform={`rotate(${-120 + (green / SEA) * 240} 200 150)`} />}
      <path data-p="needle" className={on('gauge')} d="M-3 6 0-30 3 6Z" fill="#8e1b14" transform="translate(200 150) rotate(-120)" />
      <circle data-p="lamp" cx="268" cy="96" r="15" fill="#31483c" stroke="#c5aa7d" strokeWidth="5" />
      <g data-p="bell" transform="translate(570 74)"><path d="M-17 14q5-6 5-18a12 12 0 0 1 24 0q0 12 5 18Z" fill={plant.mute ? '#6d5126' : '#e6bd6a'} stroke="#3d1f14" strokeWidth="3" />{plant.mute && <path d="M-4-14 2-2l-6 6 5 8" stroke="#1c0d07" strokeWidth="3" fill="none" />}<circle cy="18" r="4" fill="#3d1f14" /></g>
      <g data-p="boom" opacity="0"><path d="M480 92l16 30 34-10-12 33 32 15-32 15 12 33-34-10-16 30-16-30-34 10 12-33-32-15 32-15-12-33 34 10Z" fill="#ff7562" stroke="#fff1cf" strokeWidth="4" /><path d="M480 128v36M480 178v6" stroke="#2a1412" strokeWidth="10" strokeLinecap="round" /></g>
    </svg>
  );
}
