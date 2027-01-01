/* The desk of the clerk and all that moves on it and around it: typewriter, seal press, pneumatic hatch, capsule, drawer, lamp,
   cords and the shutter of an empty booth. Our own design: no machine of a real maker. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, IRON, gauge, rounded, type P3 } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { assemble, Rope, type Mats } from '../../../scene/props';
import { STRIDE } from '../../../physics/layout';
import { along, plate, slice, strip, turned } from '../../../vault/solids';
import { BOOTH, CELL, DESK, LAMP, LIT } from './layout';

const WALNUT: RGB = [0.25, 0.13, 0.062], GREEN: RGB = [0.045, 0.125, 0.09], IVORY: RGB = [0.62, 0.55, 0.4], BLACK: RGB = [0.014, 0.016, 0.015], FACE: P3 = [Math.PI / 2, 0, 0], GOLD: RGB = [0.74, 0.44, 0.15];
const part = (b: Builder, mats: Mats, name: string) => { const g = assemble(b, mats); g.name = name; return g; };

/** Desk with what never moves on it. */
export function buildDesk(mats: Mats, fine: boolean) {
  const b = new Builder(fine), { x, y, z, w, d } = DESK, n = fine ? 26 : 14, f = z + d / 2;
  b.box('stone', x, y / 2 - 0.05, z, w - 0.5, y - 0.18, d - 0.3, { color: GREEN, kind: KIND.marble, b: 0.03 }); b.box('metal', x, 0.07, z, w - 0.36, 0.14, d - 0.16, { color: BRONZE, b: 0.03 }); b.box('wood', x, y - 0.06, z, w, 0.12, d, { color: WALNUT, b: 0.035 }); b.box('metal', x, y - 0.145, z, w - 0.08, 0.05, d - 0.08, { color: BRASS, b: 0.015, solid: false });
  b.box('stone', x + 0.05, y + 0.006, z + 0.12, 3.9, 0.02, 0.9, { color: [0.03, 0.085, 0.06], kind: KIND.cloth, b: 0, solid: false }); // green felt
  for (const s of [-1, 1]) { b.box('stone', x + s * (w / 2 - 0.22), (y - 0.12) / 2, z, 0.42, y - 0.12, d - 0.14, { color: DARK, kind: KIND.marble, b: 0.05 }); for (const q of [-1, 0, 1]) b.box('metal', x + s * (w / 2 - 0.22) + q * 0.12, y / 2, f - 0.06, 0.05, y - 0.26, 0.05, { color: q ? BRONZE : BRASS, b: 0.012, solid: false }); }
  for (let k = -9; k <= 9; k++) b.add('metal', strip([0, 0.17], [Math.sin(k * 0.155) * 2.15, 0.17 + Math.cos(k * 0.155) * 0.56 * (1 - Math.abs(k) * 0.028)], 0.045, 0.03, 0.008), { at: [x, 0, f - 0.155], color: k & 1 ? BRONZE : BRASS }); b.add('metal', plate(slice(0, 0.24, -Math.PI / 2, Math.PI / 2, 14), 0.06, 0.015), { at: [x, 0.17, f - 0.15], color: BRASS });
  // typewriter: stepped copper body with its fan, basket and the two rails of the carriage
  const tx = DESK.type, tz = z - 0.05, top = y + 0.016;
  b.box('metal', tx, top + 0.05, tz + 0.08, 1.12, 0.1, 0.98, { color: BRONZE, b: 0.03 }); b.box('metal', tx, top + 0.2, tz - 0.2, 1.0, 0.24, 0.44, { color: COPPER, b: 0.06, kind: -0.05 }); b.box('metal', tx, top + 0.36, tz - 0.26, 0.86, 0.12, 0.3, { color: COPPER, b: 0.045, kind: -0.05 });
  for (const s of [-1, 1]) { b.add('metal', plate([[-0.42, 0.08], [0.42, 0.08], [0.42, 0.14], [0.1, 0.3], [-0.06, 0.44], [-0.42, 0.44]], 0.06, 0.02), { at: [tx + s * 0.52 - 0.03, top, tz + 0.05], rot: [0, Math.PI / 2, 0], color: COPPER }); b.add('metal', turned([[0.13, 0], [0.13, 0.03], [0.09, 0.05], [0, 0.05]], n, 0.01), { matrix: new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(tx + s * 0.55, top + 0.26, tz - 0.17), color: BRASS }); }
  for (let k = -6; k <= 6; k++) b.add('metal', strip([Math.sin(k * 0.2) * 0.07, Math.cos(k * 0.2) * 0.07], [Math.sin(k * 0.2) * 0.25, Math.cos(k * 0.2) * 0.25], 0.022, 0.016, 0.004), { matrix: new THREE.Matrix4().makeRotationX(-0.9).setPosition(tx, top + 0.22, tz + 0.1), color: BRASS, kind: -0.2 });
  for (const e of [0, 0.11]) b.add('metal', along('x', turned([[0.016, -0.66], [0.016, 0.66], [0, 0.66]], 8, 0)), { at: [tx, top + 0.45, tz - 0.3 + e], color: BRASS });
  // seal press: foot, anvil, two columns, head with its wheel
  const px = DESK.press, pz = z - 0.05; b.box('metal', px, top + 0.06, pz, 0.98, 0.12, 0.78, { color: BRONZE, b: 0.035 }); b.add('metal', lathe([[0.3, 0], [0.3, 0.06], [0.22, 0.1], [0.22, 0.17], [0, 0.17]], n), { at: [px, top + 0.11, pz + 0.05], color: BRASS, kind: -0.1 });
  for (const s of [-1, 1]) { b.add('metal', lathe([[0.1, 0], [0.1, 0.06], [0.055, 0.1], [0.05, 0.92], [0.09, 0.97], [0.09, 1.03], [0, 1.03]], n), { at: [px + s * 0.38, top + 0.1, pz - 0.05], color: GOLD }); }
  b.add('metal', plate([[-0.56, 0], [0.56, 0], [0.56, 0.16], [0.4, 0.16], [0.28, 0.3], [-0.28, 0.3], [-0.4, 0.16], [-0.56, 0.16]], 0.26, 0.03), { at: [px, top + 1.08, pz - 0.18], color: COPPER }); for (let k = -3; k <= 3; k++) b.add('metal', strip([0, 0.02], [Math.sin(k * 0.34) * 0.26, 0.02 + Math.cos(k * 0.34) * 0.24], 0.03, 0.02, 0.005), { at: [px, top + 1.09, pz + 0.08], color: BRASS }); gauge(b, px, top + 0.02 - 0.7 + 0.72, pz + 0.395, 0.055, 0.6);
  // hatch of the tubes
  const hx = DESK.hatch, hz = z - 0.1; b.add('metal', lathe([[0.3, 0], [0.3, 0.05], [0.24, 0.1], [0.21, 0.14], [0.21, 0.3], [0.25, 0.34], [0.25, 0.4], [0.17, 0.42], [0.15, 0.36]], n), { at: [hx, top, hz], color: BRASS }); b.box('glow', hx, top + 0.24, hz + 0.215, 0.13, 0.07, 0.02, { color: [3.2, 1.5, 0.45], kind: LIT.desk, b: 0, solid: false }); gauge(b, hx + 0.4, top + 0.17, hz + 0.1, 0.12, -0.6); b.box('metal', hx + 0.4, top + 0.03, hz + 0.06, 0.2, 0.06, 0.16, { color: BRONZE, b: 0.01, solid: false });
  // plates waiting, ink, and the bell of the desk
  for (let k = 0; k < 5; k++) b.box('metal', 0.72 + (k % 2) * 0.014, top + 0.012 + k * 0.014, z + 0.18, 0.42, 0.009, 0.3, { rot: [0, 0.1 - k * 0.05, 0], color: COPPER, kind: -0.15, b: 0, solid: false });
  b.add('metal', lathe([[0.1, 0], [0.1, 0.02], [0.085, 0.03], [0.08, 0.09], [0.03, 0.13], [0.03, 0.16], [0, 0.17]], n), { at: [0.5, top, z - 0.33], color: IRON }); b.add('metal', lathe([[0.1, 0], [0.11, 0.015], [0.1, 0.03], [0.09, 0.07], [0.05, 0.1], [0.015, 0.11], [0.02, 0.14], [0, 0.15]], n), { at: [0.85, top, z - 0.3], color: GOLD, kind: -0.25 });
  b.shade(1.1, fine ? 11 : 7); return part(b, mats, 'desk');
}
/** Keys of the typewriter, in two halves that go down by turns. */
export function buildKeys(mats: Mats, fine: boolean, half: 0 | 1) {
  const b = new Builder(fine), n = fine ? 12 : 7, cup = turned([[0.033, 0], [0.036, 0.012], [0.03, 0.02], [0.024, 0.016], [0, 0.015]], n, 0.003), stem = lathe([[0.008, -0.07], [0.008, 0]], 5);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) if ((k + r) % 2 === half) { const p: P3 = [-0.4 + k * 0.083 + r * 0.02, 0.125 + r * 0.046, 0.5 - r * 0.088]; b.add('metal', lathe([[0.034, 0], [0.036, 0.012], [0.027, 0.018], [0, 0.017]], n), { at: p, color: (k * 5 + r * 3) % 11 === 0 ? [0.3, 0.05, 0.03] : IVORY, kind: -1 }); b.add('metal', raw(new THREE.TorusGeometry(0.035, 0.0055, 5, n)), { at: [p[0], p[1] + 0.013, p[2]], rot: FACE, color: BRASS }); b.add('metal', stem, { at: p, color: BRONZE }); }
  void cup; if (half) b.box('metal', 0, 0.105, 0.58, 0.5, 0.02, 0.05, { color: IVORY, kind: -1, b: 0.008, solid: false }); return part(b, mats, `keys-${half}`);
}
/** Carriage with its roller. The plate of copper rides on it. */
export function buildCarriage(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 18 : 10; b.add('metal', along('x', turned([[0.07, -0.5], [0.07, 0.5], [0, 0.5]], n, 0.01)), { color: BLACK, kind: -0.3 }); for (const s of [-1, 1]) b.add('metal', along('x', turned([[0.05, 0], [0.085, 0.015], [0.085, 0.07], [0.05, 0.09], [0, 0.09]], n, 0.006)), { at: [s > 0 ? 0.5 : -0.59, 0, 0], color: BRASS });
  b.box('metal', 0, -0.06, -0.06, 1.04, 0.05, 0.07, { color: BRONZE, b: 0.015, solid: false }); b.add('metal', strip([0, 0], [-0.13, 0.12], 0.03, 0.02, 0.006), { at: [-0.56, 0, 0.05], color: BRASS }); b.add('metal', along('x', turned([[0.011, -0.42], [0.011, 0.42], [0, 0.42]], 6, 0)), { at: [0, 0.075, 0.05], color: BRASS }); return part(b, mats, 'carriage');
}
export function buildPlate(mats: Mats) {
  const s = new THREE.Shape(), b = new Builder(true); rounded(s, 0.29, 0.21, 0.04); b.add('metal', raw(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false })), { at: [0, 0.21, 0], color: COPPER, kind: -0.3 });
  for (let k = 0; k < 4; k++) b.box('metal', k === 3 ? -0.08 : 0, 0.33 - k * 0.065, 0.01, k === 3 ? 0.26 : 0.43, 0.018, 0.004, { color: [0.16, 0.06, 0.03], b: 0, solid: false }); b.box('metal', 0, 0.39, 0.01, 0.2, 0.012, 0.004, { color: BRASS, b: 0, solid: false }); return part(b, mats, 'plate');
}
/** What goes down in the press: screw, crosshead and die. Its origin is at rest. */
export function buildRam(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 22 : 12; b.add('metal', lathe([[0.045, 0.1], [0.045, 0.95], [0, 0.95]], n), { color: IRON, kind: -0.1 }); b.box('metal', 0, 0.1, 0, 0.86, 0.1, 0.16, { color: BRONZE, b: 0.025 }); b.add('metal', lathe([[0, -0.1], [0.2, -0.1], [0.21, -0.07], [0.13, -0.02], [0.12, 0.08], [0, 0.08]], n), { at: [0, 0, 0.1], color: BRASS, kind: -0.2 }); return part(b, mats, 'ram');
}
export function buildPressWheel(mats: Mats, fine: boolean) {
  const b = new Builder(fine), c = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.2832) * 0.36, 0, Math.sin((i / 16) * 6.2832) * 0.36] as const), g = tube(c, 0.028, fine ? 36 : 18, 6, true); delete g.uv; b.add('metal', g, { color: BRASS, kind: -0.2 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832; b.box('metal', Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18, 0.36, 0.03, 0.035, { rot: [0, a, 0], color: k & 1 ? BRONZE : BRASS, b: 0.008, solid: false }); b.add('metal', lathe([[0.02, 0], [0.03, 0.02], [0.034, 0.08], [0, 0.11]], 8), { at: [Math.cos(a) * 0.36, 0.01, -Math.sin(a) * 0.36], color: COPPER }); } b.add('metal', lathe([[0.08, -0.05], [0.08, 0.05], [0, 0.09]], 12), { color: COPPER }); return part(b, mats, 'press-wheel');
}
export function buildCapsule(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 14 : 8; for (const s of [-1, 1]) b.add('metal', turned(s > 0 ? [[0.1, 0.08], [0.115, 0.1], [0.115, 0.17], [0.07, 0.2], [0, 0.2]] : [[0, -0.2], [0.07, -0.2], [0.115, -0.17], [0.115, -0.1], [0.1, -0.08]], n, 0.006), { color: BRASS, kind: -0.2 }); b.add('glow', turned([[0.085, -0.09], [0.085, 0.09]], n, 0), { color: [4.2, 2.1, 0.7], kind: LIT.desk }); for (let k = 0; k < 4; k++) b.box('metal', Math.cos(k * 1.571) * 0.094, Math.sin(k * 1.571) * 0.094, 0, 0.02, 0.02, 0.2, { color: BRONZE, b: 0, solid: false }); return part(b, mats, 'capsule');
}
/** A drawer with its box and cards: it stands in front of the one of the wall and slides out. */
export function buildDrawer(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = CELL.w - 0.05, h = CELL.h - 0.05, L = 0.95;
  b.add('wood', plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.1, 0.022), { at: [0, 0, -0.04], color: [0.36, 0.2, 0.095] }); for (const s of [-1, 1]) b.box('wood', s * (w / 2 - 0.05), -0.03, -L / 2, 0.035, h - 0.1, L, { color: WALNUT, b: 0, solid: false }); b.box('wood', 0, -h / 2 + 0.05, -L / 2, w - 0.1, 0.03, L, { color: WALNUT, b: 0, solid: false });
  for (let k = 0; k < 9; k++) b.box('metal', (k % 3) * 0.006, -0.015 + (k % 2) * 0.01, -0.14 - k * 0.085, w - 0.17, h - 0.14, 0.012, { rot: [-0.1, 0, 0], color: k % 4 === 1 ? COPPER : IVORY, kind: k % 4 === 1 ? -0.2 : -1, b: 0, solid: false });
  b.add('metal', plate([[-0.17, 0.035], [0.17, 0.035], [0.17, 0.155], [-0.17, 0.155]], 0.02, 0.005), { at: [0, 0, 0.055], color: BRASS, kind: -0.1 }); b.box('metal', 0, 0.095, 0.078, 0.29, 0.075, 0.006, { color: IVORY, kind: -1, b: 0, solid: false }); b.add('metal', turned([[0.03, 0], [0.03, 0.035], [0.05, 0.05], [0.045, 0.085], [0, 0.095]], fine ? 12 : 7, 0.006), { at: [0, -0.075, 0.06], color: BRASS, kind: -0.1 }); return part(b, mats, 'drawer');
}
/** Shade of enamel on its cable. The origin is where it hangs from. */
export function buildLamp(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 32 : 16, y = -LAMP.length; b.add('metal', lathe([[0.016, y + 0.35], [0.016, 3.3]], 6), { color: BRONZE }); b.add('metal', lathe([[0.05, 0.4], [0.07, 0.36], [0.075, 0.26], [0.12, 0.22], [0.13, 0.16]], n), { at: [0, y, 0], color: BRASS });
  b.add('stone', lathe([[0.13, 0.17], [0.2, 0.15], [0.36, 0.04], [0.47, -0.1], [0.5, -0.17], [0.52, -0.17], [0.52, -0.155], [0.49, -0.08], [0.38, 0.07], [0.21, 0.19], [0.12, 0.2]].reverse() as [number, number][], n), { at: [0, y, 0], color: [0.03, 0.13, 0.09], kind: KIND.paint }); b.add('metal', raw(new THREE.TorusGeometry(0.512, 0.014, 6, n)), { at: [0, y - 0.165, 0], rot: FACE, color: BRASS }); b.add('glow', lathe([[0, -0.15], [0.07, -0.13], [0.1, -0.05], [0.07, 0.05], [0.04, 0.1]], 14), { at: [0, y, 0], color: [7, 4.2, 1.6], kind: LIT.warm }); return part(b, mats, 'lamp');
}
/** Roller of brass slats over a booth with nobody. */
export function buildShutter(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = BOOTH.w - 0.02, n = 15, h = (BOOTH.top - BOOTH.sill) / n; for (let k = 0; k < n; k++) b.box('metal', 0, BOOTH.sill + 0.06 + (k + 0.5) * h, 0, w, h * 0.86, 0.05, { color: k % 5 === 2 ? BRASS : [0.17, 0.11, 0.05], kind: 0.12, b: 0.02, solid: false }); b.add('metal', plate([[0, 0.42], [0.42, 0], [0, -0.42], [-0.42, 0]], 0.03, 0.012, [[[0, 0.3], [0.3, 0], [0, -0.3], [-0.3, 0]]]), { at: [0, 2.2, 0.03], color: BRASS }); b.add('metal', prism([[0, 0.2], [0.2, 0], [0, -0.2], [-0.2, 0]], 0.04), { at: [0, 2.2, 0.03], color: BRONZE }); return part(b, mats, 'shutter');
}

/** Where the plug of a cord goes in: `side` -1 or 1 of the horn of a booth. */
export const jackAt = (booth: number, side: number): P3 => [BOOTH.xs[booth] + side * 0.66, BOOTH.hornY + 0.1, BOOTH.front + 0.2];
const COLOURS: RGB[] = [[0.95, 0.5, 0.1], [0.2, 0.75, 0.55], [0.85, 0.22, 0.12], [0.75, 0.68, 0.45]];
interface Cord { rope: Rope; rows: Float32Array; a: P3; b: P3; on: number; fall: number; live: boolean }
/** Cords that join what two witnesses said: silk, with plugs. They sag, and a wrong one lets go and falls. */
export class Cords {
  group = new THREE.Group(); plugs: THREE.InstancedMesh; list: Cord[]; private m = new THREE.Matrix4(); private none = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(mats: Mats, fine: boolean) {
    this.list = COLOURS.map((c) => { const rope = new Rope(mats.rope, 0.032, fine ? 34 : 18, fine ? 8 : 5, c as unknown as number[]); rope.mesh.visible = false; rope.mesh.castShadow = false; this.group.add(rope.mesh); return { rope, rows: new Float32Array(9 * STRIDE), a: [0, 0, 0], b: [0, 0, 0], on: 0, fall: -1, live: false }; });
    const b = new Builder(fine); b.add('metal', turned([[0.02, -0.08], [0.02, 0], [0.045, 0.01], [0.05, 0.12], [0.035, 0.17], [0.03, 0.22], [0, 0.22]], fine ? 12 : 7, 0.005), { color: BRASS, kind: -0.2 }); this.plugs = new THREE.InstancedMesh(b.geometry('metal'), mats.metal, 8); this.plugs.frustumCulled = false; this.plugs.castShadow = false; this.group.add(this.plugs); this.group.name = 'cords';
  }
  /** Cords that stay: [booth, booth]. The same booth twice = a loop from one side to the other. */
  set(pairs: readonly (readonly [number, number])[], now = false) { this.list.forEach((c, i) => { const p = pairs[i]; if (!p) { if (c.fall < 0) c.live = false; return; } const same = p[0] === p[1], [l, r] = p[0] <= p[1] ? p : [p[1], p[0]]; c.a = [...jackAt(l, same ? -1 : 1)]; c.b = [...jackAt(r, same ? 1 : -1)]; if (!c.live || c.fall >= 0) c.on = now ? 1 : 0; c.live = true; c.fall = -1; }); }
  /** A cord that does not hold: it goes in, and then falls. */
  drop(pair: readonly [number, number]) { const i = this.list.findIndex((c) => !c.live), c = this.list[i < 0 ? 3 : i], same = pair[0] === pair[1], [l, r] = pair[0] <= pair[1] ? pair : [pair[1], pair[0]]; c.a = [...jackAt(l, same ? -1 : 1)]; c.b = [...jackAt(r, same ? 1 : -1)]; c.live = true; c.on = 0.6; c.fall = 0; }
  update(dt: number, time: number) {
    this.list.forEach((c, i) => {
      c.on = Math.min(1, c.on + dt / 0.55); if (c.fall >= 0) { c.fall += dt; if (c.fall > 1.5) { c.live = false; c.fall = -1; } }
      c.rope.mesh.visible = c.live; for (const e of [0, 1]) { const p = e ? c.b : c.a, f = Math.max(0, c.fall - 0.45), y = p[1] - f * f * 4.9; if (!c.live || y < 0.22) this.plugs.setMatrixAt(i * 2 + e, this.none); else this.plugs.setMatrixAt(i * 2 + e, this.m.makeRotationX(f * 3).setPosition(p[0], y, p[2])); }
      if (!c.live) return; const f = Math.max(0, c.fall - 0.45), down = f * f * 4.9, [ax, ay, az] = c.a, [bx, by, bz] = c.b, L = Math.abs(bx - ax), bob = 1 + 0.25 * Math.exp(-c.on * 4) * Math.sin(c.on * 20) + 0.012 * Math.sin(time * 1.3 + i), sag = (0.2 + L * 0.055 + i * 0.05) * bob;
      for (let k = 0; k < 9; k++) { const t = k / 8, o = k * STRIDE, s = 4 * t * (1 - t); c.rows[o] = ax + (bx - ax) * t; c.rows[o + 1] = Math.max(0.24, ay + (by - ay) * t - s * sag - down * (0.75 + 0.35 * s)); c.rows[o + 2] = az + (bz - az) * t + 0.1 + s * (0.3 + 0.07 * i) + f * 0.3; } c.rope.setRows(c.rows, 0, 9);
    });
    this.plugs.instanceMatrix.needsUpdate = true;
  }
}
