/* The dock as each case needs it: where every clue is, how to look at it, who is there and how it ends.
   What a clue shows must match its sentence in ../sentences.ts word by word. Metres, as in scene/layout.ts.
   People and things that would give the answer away (the crank, a can in somebody's hands…) are left out until the end. */
import * as THREE from 'three';
import { Builder, lathe, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, PALE, TIMBER, fan } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import type { Kind } from '../../../rules';
import type { Phys } from '../../../physics/layout';
import type { CaseId } from '../sentences';
import { circle, crate, fray, fuelCan, gateBook, handLamp, knot, mendedPlank, puff, ring } from './kit';

type P3 = readonly [number, number, number];
/** `at` is where the marker goes and what the camera looks at; `r` = metres around it that have to fit. */
export interface Look { at: P3; on?: 'raft'; r: number; pitch: number; yaw: number; /** Nothing lights it: that is the clue. */ dark?: boolean }
export interface Actor { kind: Kind; at: readonly [x: number, y: number, z: number, facing: number]; without?: 'Oar' | 'Can' | 'Lantern'; /** The can held in front with both hands. */ both?: boolean; clip?: 'idle' | 'rest' | 'cheer' }
/** Where to build: `clue` = only seen once that clue can be looked at; `end` = only in the last picture. */
export type Part = (o?: { on?: 'raft'; clue?: string; end?: boolean }) => Builder;
export interface CaseSet {
  phys: Partial<Phys>;
  crank: 'loose' | 'fitted' | 'none';
  /** Is the dock lamp burning? */
  lit: boolean;
  darkGate?: boolean;
  film?: { kind: 'dust' | 'moss'; clue?: string };
  actors: readonly Actor[];
  spots: Record<string, Look>;
  /** Points the general view must include besides the clues. */
  also?: readonly P3[];
  build: (part: Part) => void;
  /** Puddle with a dry circle in it. */
  puddle?: P3;
  webs?: string;
  end: { actors: readonly Actor[]; crank?: 'fitted'; lit?: boolean; gate?: 0 | 1; look: Look };
}

const Q = 1.2; // height of the quay
/** The dock lamp: a lantern with a little door on a brass post. */
export const LAMP_AT = [-7.5, Q, 2.3] as const;

export function dockLamp(b: Builder, [x, y, z]: P3) {
  b.box('stone', x, y + 0.14, z, 0.62, 0.28, 0.62, { color: PALE, b: 0.04 });
  b.box('stone', x, y + 0.36, z, 0.44, 0.18, 0.44, { color: DARK, kind: KIND.marble, b: 0.03 });
  b.add('metal', lathe([[0.17, 0.44], [0.17, 0.5], [0.07, 0.58], [0.055, 1.2], [0.1, 1.24], [0.1, 1.3], [0.055, 1.34], [0.05, 1.5], [0.16, 1.6], [0.3, 1.64], [0.3, 1.69], [0, 1.69]], 20), { at: [x, y, z], color: BRASS });
  for (const s of [-1, 1]) b.add('metal', tube([[s * 0.06, 1.1, 0], [s * 0.24, 1.2, 0], [s * 0.27, 1.45, 0], [s * 0.15, 1.62, 0]], 0.018, 16, 6), { at: [x, y, z], color: COPPER });
  const H = 0.66, y0 = y + 1.69, w = 0.29; // lantern
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.box('metal', x + s * w, y0 + H / 2, z + q * w, 0.045, H, 0.045, { color: BRASS, b: 0.01 });
  for (const h of [0.02, H]) { for (const s of [-1, 1]) { b.box('metal', x, y0 + h, z + s * w, 0.62, 0.05, 0.055, { color: BRASS, b: 0.01 }); b.box('metal', x + s * w, y0 + h, z, 0.055, 0.05, 0.62, { color: BRASS, b: 0.01 }); } }
  b.add('metal', lathe([[0.47, 0], [0.45, 0.05], [0.28, 0.14], [0.2, 0.26], [0.1, 0.32], [0.08, 0.42], [0.12, 0.47], [0.08, 0.54], [0, 0.58]], 8), { at: [x, y0 + H + 0.01, z], rot: [0, Math.PI / 8, 0], color: BRASS });
  fan(b, x, y0 + H + 0.05, z + 0.36, 0, 0.2, 5);
  // burner and oil glass
  b.add('metal', lathe([[0.1, 0], [0.12, 0.03], [0.12, 0.1], [0.05, 0.14], [0.05, 0.19], [0, 0.19]], 14), { at: [x, y0 + 0.02, z], color: COPPER });
  // the little door: its own frame, two hinges, a bolt pushed home and a padlock
  const f = z + w + 0.035;
  for (const s of [-1, 1]) b.box('metal', x + s * 0.225, y0 + H / 2, f, 0.045, H - 0.1, 0.03, { color: BRONZE, b: 0.008 });
  for (const h of [0.07, H - 0.06]) b.box('metal', x, y0 + h, f, 0.49, 0.045, 0.03, { color: BRONZE, b: 0.008 });
  for (const h of [0.17, 0.49]) b.add('metal', lathe([[0.022, -0.05], [0.022, 0.05], [0.03, 0.055], [0, 0.065]], 10), { at: [x - 0.26, y0 + h, f + 0.005], color: COPPER });
  b.box('metal', x + 0.265, y0 + 0.33, f + 0.03, 0.17, 0.05, 0.03, { color: COPPER, b: 0.008 });
  for (const s of [-1, 1]) b.box('metal', x + 0.265 + s * 0.045, y0 + 0.33, f + 0.045, 0.02, 0.075, 0.03, { color: BRASS, b: 0.004 });
  b.add('metal', tube([[-0.04, 0, 0], [-0.04, 0.07, 0], [0, 0.1, 0], [0.04, 0.07, 0], [0.04, 0, 0]], 0.011, 16, 6), { at: [x + 0.265, y0 + 0.24, f + 0.06], color: BRONZE });
  b.add('metal', puff(0.13, 0.12, 0.05, 0.4), { at: [x + 0.265, y0 + 0.2, f + 0.06], color: BRASS });
  b.box('metal', x + 0.265, y0 + 0.195, f + 0.088, 0.016, 0.045, 0.006, { color: [0.02, 0.015, 0.01], b: 0 });
}
/** Panes of the lantern, for the glass material: [x, y, z, width, height, turned]. */
export const lampPanes = ([x, y, z]: P3) => [[x, y + 2.02, z + 0.32, 0.5, 0.6, 0], [x, y + 2.02, z - 0.29, 0.5, 0.6, 0], [x - 0.29, y + 2.02, z, 0.5, 0.6, 1], [x + 0.29, y + 2.02, z, 0.5, 0.6, 1]] as const;

/** Board where the oar hangs, with its silhouette; the hook is behind the crates. */
function oarRack(b: Builder, x: number, z: number) {
  for (const s of [-1, 1]) b.board('wood', x + s * 0.62, Q + 1.15, z, 0.13, 2.3, 0.13, 5 + s, { color: TIMBER });
  for (let k = 0; k < 7; k++) b.board('wood', x, Q + 0.34 + k * 0.29, z - 0.03, 1.2, 0.28, 0.05, 12 + k, { color: [0.15, 0.1, 0.062] });
  b.box('metal', x, Q + 2.34, z, 1.6, 0.09, 0.2, { color: BRASS, b: 0.02 });
  // where it used to hang the wood kept its colour
  b.board('wood', x, Q + 1.1, z + 0.004, 0.055, 1.5, 0.006, 31, { color: [0.5, 0.36, 0.21], b: 0 });
  b.board('wood', x, Q + 1.96, z + 0.004, 0.17, 0.5, 0.006, 32, { color: [0.5, 0.36, 0.21], b: 0 });
  b.box('metal', x, Q + 1.16, z + 0.02, 0.16, 0.2, 0.03, { color: BRASS, b: 0.01 });
  for (const s of [-1, 1]) b.add('metal', tube([[s * 0.05, 0.06, 0], [s * 0.06, 0.02, 0.1], [s * 0.06, 0, 0.17], [s * 0.06, 0.07, 0.21], [s * 0.06, 0.11, 0.2]], 0.016, 14, 6), { at: [x, Q + 1.12, z + 0.02], color: BRASS, kind: -0.2 });
}
/** Roof over the gate wheel: low, pale and without a mark. */
function gateHood(b: Builder) {
  const x = -7.75, z = -13.05;
  b.box('stone', x, 4.5, z, 3.2, 0.14, 1.9, { color: PALE, b: 0.03 });
  b.box('metal', x, 4.45, z + 0.95, 3.3, 0.2, 0.06, { color: BRASS, b: 0.015 });
  b.add('soft', puff(3.05, 0.03, 1.75, 0.08, 20), { at: [x, 4.42, z], color: [0.58, 0.53, 0.4] });
  for (let k = -2; k <= 2; k++) b.box('soft', x + k * 0.62, 4.39, z, 0.06, 0.045, 1.72, { color: [0.45, 0.4, 0.3], b: 0.01 });
  for (const s of [-1, 1]) b.add('metal', lathe([[0.13, 0], [0.13, 0.07], [0.06, 0.13], [0.055, 2.95], [0.1, 3.05], [0.14, 3.2]], 12), { at: [x + s * 1.4, Q, z + 0.8], color: BRASS });
}
function boots(b: Builder, x: number, z: number) {
  const hide: RGB = [0.085, 0.055, 0.035], mud: RGB = [0.12, 0.072, 0.034], sole: RGB = [0.03, 0.024, 0.018];
  ([[0, 0, 0.25], [0.3, 0.06, -0.12]] as const).forEach(([dx, dz, ry], i) => {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x + dx, Q, z + dz), T = new THREE.Matrix4(), R = new THREE.Matrix4();
    const put = (g: ReturnType<typeof puff>, px: number, py: number, pz: number, color: RGB, rx = 0) => b.add('soft', g, { matrix: R.copy(M).multiply(T.makeRotationX(rx).setPosition(px, py, pz)), color });
    put(lathe([[0.075, 0.06], [0.085, 0.16], [0.08, 0.28], [0.095, 0.42], [0.1, 0.46], [0.088, 0.46], [0.08, 0.3], [0, 0.28]], 18), 0, 0, 0, hide);
    put(lathe([[0.098, 0.4], [0.108, 0.41], [0.108, 0.47], [0.098, 0.48]], 18), 0, 0, 0, [0.16, 0.1, 0.06]);
    put(puff(0.18, 0.17, 0.33, 0.62), 0, 0.095, 0.08, hide);
    put(puff(0.19, 0.045, 0.36, 0.35), 0, 0.02, 0.07, sole);
    // mud: caked on the foot and splashed up the leg
    put(puff(0.205, 0.1, 0.37, 0.5), 0, 0.045, 0.075, mud);
    for (let k = 0; k < 15; k++) { const a = k * 2.39 + i, h = 0.11 + ((k * 7) % 11) * 0.019, q = 0.011 + ((k * 5) % 4) * 0.006; put(puff(q * 2, q * 2.4, q * 0.7, 0.9, 8), Math.sin(a) * 0.083, h, Math.cos(a) * 0.083 + (h < 0.17 ? 0.03 : 0), mud); }
  });
  for (let k = 0; k < 7; k++) { const a = k * 1.9; b.add('soft', puff(0.07 + (k % 3) * 0.03, 0.014, 0.06 + (k % 2) * 0.03, 0.8, 8), { at: [x + 0.15 + Math.cos(a) * 0.36, Q + 0.006, z + 0.1 + Math.sin(a) * 0.3], color: mud }); }
}
function blanket(b: Builder, x: number, y: number, z: number) {
  const wool: RGB = [0.3, 0.19, 0.05], stripe: RGB = [0.07, 0.17, 0.15];
  for (let k = 0; k < 5; k++) {
    const g = k * 0.006;
    b.add('soft', puff(0.64 - g, 0.055, 0.46 - g, 0.16, 22), { at: [x + (k % 2) * 0.006, y + 0.03 + k * 0.052, z], color: wool });
    // the fold: each layer turns into the next one at the front
    if (k % 2 === 0) b.add('soft', puff(0.63, 0.1, 0.07, 0.4, 18), { at: [x, y + 0.055 + k * 0.052, z + 0.215], color: wool });
  }
  for (const s of [-1, 1]) for (const w of [0, 0.055]) b.add('soft', puff(0.03, 0.27, 0.47, 0.14), { at: [x + s * (0.2 + w), y + 0.136, z + 0.004], color: stripe });
}
function wrappedBell(b: Builder, x: number, z: number) {
  const D = 0.145, cloth: RGB = [0.4, 0.35, 0.26];
  b.board('wood', x, D + 0.72, z, 0.1, 1.44, 0.1, 71, { color: TIMBER });
  b.board('wood', x - 0.2, D + 1.4, z, 0.52, 0.08, 0.08, 72, { color: TIMBER });
  b.add('metal', tube([[-0.02, 0, 0], [-0.17, 0.3, 0]], 0.018, 4, 6), { at: [x, D + 1.08, z], color: BRONZE });
  b.add('metal', lathe([[0.19, 0], [0.175, 0.03], [0.12, 0.12], [0.1, 0.22], [0.05, 0.27], [0.02, 0.33], [0, 0.34]], 20), { at: [x - 0.32, D + 1.02, z], color: BRASS, kind: -0.2 });
  // cloth bound round it: only the crown and a bit of the lip show
  b.add('soft', lathe([[0.16, -0.05], [0.215, -0.02], [0.205, 0.05], [0.165, 0.11], [0.172, 0.14], [0.135, 0.2], [0.11, 0.235], [0.07, 0.24]], 26), { at: [x - 0.32, D + 1.02, z], color: cloth });
  b.add('soft', puff(0.27, 0.14, 0.27, 0.7), { at: [x - 0.32, D + 0.97, z], color: cloth });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; b.add('soft', tube([[Math.cos(a) * 0.2, 0.0, Math.sin(a) * 0.2], [Math.cos(a + 0.2) * 0.19, 0.08, Math.sin(a + 0.2) * 0.19], [Math.cos(a + 0.42) * 0.14, 0.19, Math.sin(a + 0.42) * 0.14]], 0.014, 8, 5), { at: [x - 0.32, D + 1.02, z], color: [0.33, 0.285, 0.21] }); }
  for (const h of [0.02, 0.12]) b.add('rope', tube(circle(h > 0.1 ? 0.178 : 0.222, 12, h), 0.012, 30, 6, true), { at: [x - 0.32, D + 1.02, z], color: [0.55, 0.42, 0.24] });
  b.add('rope', tube([[0.1, 0.12, 0.15], [0.14, 0.02, 0.2], [0.1, -0.12, 0.21]], 0.011, 10, 5), { at: [x - 0.32, D + 1.02, z], color: [0.55, 0.42, 0.24] });
}
function bench(b: Builder, x: number, z: number) {
  const D = 0.145, green: RGB = [0.035, 0.14, 0.095];
  for (const s of [-1, 1]) b.board('wood', x + s * 0.44, D + 0.19, z, 0.09, 0.38, 0.34, 80 + s, { color: TIMBER });
  b.board('wood', x, D + 0.4, z, 1.16, 0.06, 0.42, 83, { color: [0.2, 0.14, 0.09] });
  b.add('soft', puff(0.86, 0.17, 0.4, 0.38, 26), { at: [x, D + 0.5, z], color: green });
  b.add('soft', tube([[-0.415, 0, 0.185], [0, 0, 0.198], [0.415, 0, 0.185], [0.43, 0, 0], [0.415, 0, -0.185], [0, 0, -0.198], [-0.415, 0, -0.185], [-0.43, 0, 0]], 0.014, 44, 6, true), { at: [x, D + 0.5, z], color: [0.55, 0.42, 0.18] });
  for (const s of [-1, 0, 1]) b.add('metal', lathe([[0.02, 0], [0.016, 0.012], [0, 0.016]], 8), { at: [x + s * 0.24, D + 0.583, z], color: BRASS });
}

export const SETS: Record<CaseId, CaseSet> = {
  /* Z holds the can; the bridge is dusty; no light at the gate; nothing on the raft. */
  crank: {
    phys: {}, crank: 'none', lit: true, darkGate: true, film: { kind: 'dust' },
    actors: [{ kind: 'Z', at: [-9.2, Q, 0.9, 0.35], both: true }],
    spots: {
      'full-hands': { at: [-9.2, 2.28, 1.05], r: 1.1, pitch: 9, yaw: 8 },
      'dusty-bridge': { at: [-1.6, 0.75, -8], r: 2.1, pitch: 31, yaw: -14 },
      'dark-gate': { at: [-7.0, 3.3, -13.6], r: 3.2, pitch: 12, yaw: -6, dark: true },
      'empty-raft': { at: [-3.9, 0.35, 0], r: 1.9, pitch: 34, yaw: -12 },
    },
    build: () => {},
    end: { actors: [{ kind: 'Y', at: [-8.5, Q, -12.3, 0.5], without: 'Oar' }, { kind: 'X', at: [-7.0, Q, -11.6, -0.2] }, { kind: 'Z', at: [-8.58, Q, -10.2, 0.4] }], crank: 'fitted', gate: 1, look: { at: [-7.4, 2.55, -12.0], r: 3.5, pitch: 11, yaw: -4 } },
  },
  /* The dock lamp is out: no drops on it, its door locked, the raft level. */
  lamp: {
    phys: {}, crank: 'fitted', lit: false,
    actors: [{ kind: 'X', at: [-8.75, Q, 1.9, 0.75] }, { kind: 'Y', at: [-9.9, Q, 3.4, 0.8] }],
    spots: {
      'dry-glass': { at: [-7.5, 3.32, 2.55], r: 0.8, pitch: 7, yaw: -15 },
      'shut-door': { at: [-7.22, 3.1, 2.66], r: 0.34, pitch: 6, yaw: 12 },
      'level-raft': { at: [-3.9, 0.3, 0], r: 2.0, pitch: 7, yaw: -6 },
    },
    build: (part) => { fuelCan(part({ end: true }), -7.0, Q, -12.2, 0.3); },
    end: { actors: [{ kind: 'X', at: [-8.75, Q, 1.9, 0.75] }, { kind: 'Y', at: [-9.9, Q, 3.4, 0.8] }], lit: true, look: { at: [-8.3, 2.45, 2.2], r: 2.3, pitch: 9, yaw: -12 } },
  },
  /* The raft is in the net, with a hand lamp and a knotted rope on it; the gate book; the plank Y mended. */
  raft: {
    phys: { raft: 'net' }, crank: 'fitted', lit: true, actors: [],
    spots: {
      'no-wet-prints': { at: [-9.7, 1.22, -0.5], r: 1.7, pitch: 33, yaw: 6 },
      'lamp-on-raft': { at: [-0.4, 0.48, -0.7], on: 'raft', r: 0.85, pitch: 33, yaw: -8 },
      'gate-book': { at: [-7.3, 2.38, -11.6], r: 0.72, pitch: 34, yaw: 4 },
      'knot-in-rope': { at: [0.72, 0.3, 1.02], on: 'raft', r: 0.55, pitch: 30, yaw: 8 },
      'mended-plank': { at: [-7.9, 1.95, -7.5], r: 1.15, pitch: 24, yaw: -10 },
    },
    build: (part) => {
      const r = part({ on: 'raft' });
      handLamp(r, -0.4, 0.145, -0.7, 1.05);
      // tied loosely: the knot went with the raft, and so did the rest of the rope
      r.add('rope', tube([[1.36, 0.42, 1.42], [1.22, 0.34, 1.34], [1.1, 0.19, 1.2], [0.92, 0.17, 1.02], [0.8, 0.19, 1.02]], 0.032, 26, 7), { color: [0.5, 0.38, 0.22] });
      r.add('rope', tube([[1.5, 0.44, 1.56], [1.36, 0.45, 1.7], [1.22, 0.44, 1.56], [1.36, 0.43, 1.42]], 0.032, 22, 7, true), { color: [0.5, 0.38, 0.22] });
      knot(r, 0.72, 0.235, 1.02, 0.085);
      r.add('rope', tube([[0.64, 0.2, 1.05], [0.46, 0.17, 1.12], [0.3, 0.17, 0.98], [0.12, 0.17, 1.06], [0.0, 0.17, 1.2]], 0.032, 26, 7), { color: [0.5, 0.38, 0.22] });
      gateBook(part(), -7.3, Q, -11.6);
      mendedPlank(part({ clue: 'mended-plank' }), -7.9, Q, -7.5, 0.12);
    },
    end: { actors: [{ kind: 'X', at: [-7.5, Q, 4.6, 1.1], without: 'Lantern' }, { kind: 'Y', at: [-8.6, Q, 3.7, 1.0] }, { kind: 'Z', at: [-8.5, Q, 5.4, 1.2] }], look: { at: [-6.6, 1.9, 5.0], r: 2.9, pitch: 15, yaw: 2 } },
  },
  /* The oar is gone and the dock lamp is out: wet ground with a dry ring, soot rings by the bridge, moss on the planks. */
  oar: {
    phys: {}, crank: 'fitted', lit: false, film: { kind: 'moss', clue: 'dusty-planks' }, puddle: [-8.5, Q, 4.15],
    actors: [{ kind: 'X', at: [-8.58, Q, -6.9, 0.7] }, { kind: 'Z', at: [-9.9, Q, 3.3, 0.7] }, { kind: 'Y', at: [-8.9, Q, 0.9, 0.8], without: 'Oar' }],
    spots: {
      'still-net': { at: [0.5, 0.5, 9.4], r: 3.3, pitch: 24, yaw: -4 },
      'hidden-hook': { at: [-10.75, 2.55, -0.7], r: 1.5, pitch: 15, yaw: -4 },
      'lamp-ring-on-bridge': { at: [-7.15, 1.24, -7.75], r: 0.95, pitch: 42, yaw: -8 },
      'dry-ring-of-can': { at: [-8.5, 1.22, 4.15], r: 1.05, pitch: 40, yaw: 6 },
      'dusty-planks': { at: [-2.4, 0.7, -8], r: 1.7, pitch: 38, yaw: -16 },
    },
    build: (part) => {
      const b = part();
      oarRack(b, -10.9, -1.0);
      crate(b, -11.12, Q, -0.42, 0.84, 7, 0.06); crate(b, -10.3, Q, -0.34, 0.68, 21, -0.14); crate(b, -10.98, Q + 0.84, -0.46, 0.74, 35, 0.16); crate(b, -10.25, Q + 0.68, -0.38, 0.46, 52, 0.3);
      for (const [x, z, k] of [[-7.15, -7.75, 1], [-7.42, -7.5, 0.8], [-6.92, -7.42, 0.9], [-7.3, -7.98, 0.7]] as const) {
        b.add('mark', ring(0.115, 0.155), { at: [x, Q + 0.008, z], color: [0.016 * k, 0.012, 0.009] });
        b.add('mark', ring(0.155, 0.2), { at: [x, Q + 0.007, z], color: [0.15, 0.11, 0.06] });
      }
    },
    end: { actors: [{ kind: 'Y', at: [-8.2, Q, -12.0, 0.4] }, { kind: 'X', at: [-7.0, Q, -11.2, -0.1] }, { kind: 'Z', at: [-8.58, Q, -10.2, 0.5] }], look: { at: [-7.8, 2.2, -11.4], r: 2.6, pitch: 11, yaw: -4 } },
  },
  /* The bridge has fallen: torn rope coiled on the dock, its knot still on the ring, X's lamp lit, a clean roof over the wheel. */
  rope: {
    phys: { bridge: 'fallen', rope: 'hand', planks: 'near', drift: 'near' }, crank: 'fitted', lit: true,
    actors: [{ kind: 'X', at: [-8.5, Q, 0.2, 0.65] }, { kind: 'Y', at: [-9.9, Q, 1.6, 0.8] }, { kind: 'Z', at: [-8.8, Q, 3.3, 0.6] }],
    spots: {
      'frayed-end': { at: [-7.4, 1.32, -2.2], r: 0.72, pitch: 28, yaw: -52 },
      'knot-in-ring': { at: [-6.2, 1.42, -8.95], r: 0.6, pitch: 30, yaw: -32 },
      'lamp-burnt-all-night': { at: [-8.25, 2.2, 0.45], r: 1.15, pitch: 8, yaw: 2 },
      'clean-ceiling': { at: [-7.75, 4.3, -12.9], r: 1.35, pitch: -13, yaw: -8 },
      'no-ring-at-gate': { at: [-7.75, 1.7, -12.9], r: 1.75, pitch: 19, yaw: -6 },
    },
    build: (part) => {
      const b = part();
      gateHood(b);
      // the end that gave way, out of the coil, on the side away from the steps
      b.add('rope', tube([[-6.95, 1.33, -1.95], [-7.06, 1.27, -2.2], [-7.26, 1.25, -2.3], [-7.46, 1.27, -2.2]], 0.05, 22, 7), { color: [0.46, 0.35, 0.2] });
      fray(b, [-7.46, 1.27, -2.2], [-1, 0.12, 0.45], 0.3, 5, 26);
      // and the stub that stayed on the ring
      knot(b, -6.2, 1.36, -8.95, 0.095, [0.46, 0.35, 0.2]);
      b.add('rope', tube([[-6.12, 1.33, -8.92], [-5.96, 1.27, -8.88], [-5.88, 1.12, -8.84], [-5.87, 0.98, -8.82]], 0.045, 18, 7), { color: [0.46, 0.35, 0.2] });
      fray(b, [-5.87, 1.24, -8.82], [0.1, -0.2, 0.3], 0.2, 9, 14);
    },
    end: { actors: [{ kind: 'X', at: [-6.95, Q, -5.6, 0.9] }, { kind: 'Z', at: [-7.75, Q, -6.2, 0.9] }, { kind: 'Y', at: [-8.58, Q, -4.9, 0.9] }], look: { at: [-7.0, 2.15, -6.0], r: 3.2, pitch: 15, yaw: -4 } },
  },
  /* The can is on the far bank: dry cushion, wrapped bell, folded blanket, muddy boots, whole cobwebs across the bridge. */
  can: {
    phys: {}, crank: 'fitted', lit: true, webs: 'cobwebs', actors: [], also: [[8.2, Q + 0.6, 2.6]],
    spots: {
      'wet-bench': { at: [-0.45, 0.72, 0.15], on: 'raft', r: 0.72, pitch: 25, yaw: -8 },
      'wrapped-bell': { at: [0.73, 1.28, -0.95], on: 'raft', r: 0.62, pitch: 8, yaw: -12 },
      'folded-blanket': { at: [-9.9, 2.12, 1.7], r: 0.72, pitch: 24, yaw: 8 },
      'muddy-boots': { at: [-8.25, 1.45, 4.1], r: 0.55, pitch: 19, yaw: -6 },
      cobwebs: { at: [-6.05, 1.95, -8], r: 1.3, pitch: 6, yaw: -40 },
    },
    build: (part) => {
      fuelCan(part(), 8.2, Q, 2.6, -0.5);
      const r = part({ on: 'raft' });
      bench(r, -0.45, 0.15); wrappedBell(r, 1.05, -0.95);
      const b = part();
      crate(b, -9.9, Q, 1.7, 0.78, 12, 0.1); blanket(b, -9.9, Q + 0.79, 1.7);
      crate(b, -9.05, Q, 2.25, 0.5, 44, -0.3);
      boots(b, -8.4, 4.05);
      const w = part({ clue: 'cobwebs' });
      for (const z of [-9.15, -6.85]) { w.board('wood', -6.05, Q + 1.0, z, 0.16, 2.0, 0.16, 90 + z, { color: TIMBER }); w.box('metal', -6.05, Q + 2.02, z, 0.22, 0.08, 0.22, { color: BRONZE }); }
      w.board('wood', -6.05, Q + 1.84, -8, 0.1, 0.12, 2.3, 97, { color: TIMBER });
    },
    end: { actors: [{ kind: 'Y', at: [8.9, Q, 1.6, -0.6] }, { kind: 'Z', at: [7.3, Q, 1.4, 0.1], without: 'Can' }, { kind: 'X', at: [9.6, Q, 3.1, -0.9] }], look: { at: [8.3, 2.1, 2.1], r: 1.9, pitch: 11, yaw: -8 } },
  },
};
