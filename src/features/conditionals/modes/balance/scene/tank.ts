/* The tank of the bathyscaphe: glass in a bolted frame, a bed of sand with rocks and weed, a sunrise of leaded glass set in
   its back wall, ladder, sluice, staff of depths, and the crane over it. Nothing stands where the sub comes down. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, IRON, STONE, pipe, valve, type P3 } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { along, plate, slice, strip, turned, type P2 } from '../../../vault/solids';
import { CEILING, LIT, TANK } from './layout';
import { ribbon, signPlate, write } from './letters';
import { bolt, bolts, disc, rock, skin, steps } from './solids';

const FRONT: P3 = [0, 0, 1], GOLD: RGB = [0.66, 0.40, 0.145], RUBBER: RGB = [0.016, 0.017, 0.016], GIRDER: RGB = [0.30, 0.18, 0.06], DEG = Math.PI / 180, { x0, x1, z0, z1, floor, top, x } = TANK, w = x1 - x0, d = z1 - z0, zc = (z0 + z1) / 2;
/** The uprights of the front glass: between them, room for the sub and its trays. */
export const MULLIONS = [x - 3.3, x + 3.3] as const;
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Height of the sand: flat where the sub rests, heaped up at the back and in the corners. */
export const bedAt = (px: number, pz: number) => { const side = Math.abs(px - x); return floor + 0.03 + 0.035 * (1 + Math.sin(px * 2.3 + pz * 1.1) * Math.sin(pz * 2.9 - px)) * ease(1.5, 2.1, side) + 0.34 * ease(2.0, 4.6, side) * (0.55 + 0.45 * ease(0.9, -2.6, pz)) + 0.36 * ease(-1.7, -3.3, pz) * (0.75 + 0.25 * Math.sin(px * 1.3)); };

/** A sun of leaded glass behind bars of brass, lit from behind, over three waves in relief. */
function sunrise(b: Builder, fine: boolean) {
  const y = 1.32, z = z0 + 0.02, at = (g: ReturnType<typeof plate>, dz: number, color: RGB, kind = 0, name = 'trim') => b.add(name, g, { at: [x, y, z + dz], color, kind }), R = [0.62, 1.52, 2.72], half = 88 * DEG;
  at(plate(slice(0.01, 3.06, -90 * DEG, 90 * DEG, fine ? 36 : 18), 0.05, 0.02), 0, [0.05, 0.075, 0.06], 0.1);
  for (const [ring, n] of [[0, 8], [1, 16]] as const) for (let k = 0; k < n; k++) { // panes: each one its own shade
    const a0 = -half + (2 * half * k) / n, a1 = -half + (2 * half * (k + 1)) / n, e = 0.012 / R[ring], t = 0.72 + 0.28 * Math.sin(k * 2.7 + ring), mid = Math.cos((a0 + a1) / 2);
    at(plate(slice(R[ring] + 0.03, R[ring + 1] - 0.03, a0 + e, a1 - e, 2), 0.012, 0), 0.05, ring ? (k & 1 ? [0.02 * t, 0.17 * t + 0.08 * mid, 0.15 * t + 0.05 * mid] : [0.04 * t, 0.30 * t + 0.14 * mid, 0.25 * t + 0.08 * mid]) : (k & 1 ? [1.15 * t, 0.46 * t, 0.06 * t] : [0.78 * t, 0.24 * t, 0.03 * t]), LIT.tank, 'glow');
  }
  for (let k = 0; k <= 16; k++) { const a = -half + (2 * half * k) / 16, big = k % 2 === 0, r0 = big ? R[0] : R[1], s = Math.sin(a), c = Math.cos(a); at(strip([s * r0, c * r0], [s * R[2], c * R[2]], big ? 0.075 : 0.045, big ? 0.1 : 0.075, 0.018), 0.04, big ? GOLD : BRONZE, big ? -0.05 : 0.05); }
  for (const [r0, r1, h, c, k] of [[R[1] - 0.035, R[1] + 0.035, 0.11, GOLD, -0.05], [R[2] - 0.03, R[2] + 0.1, 0.16, GOLD, -0.1], [R[2] + 0.14, R[2] + 0.19, 0.1, COPPER, 0.05], [R[2] + 0.24, R[2] + 0.34, 0.14, BRASS, 0]] as const) at(plate(slice(r0, r1, -90 * DEG, 90 * DEG, fine ? 36 : 18), h, 0.018), 0.03, c, k);
  at(plate(slice(0.01, R[0], -90 * DEG, 90 * DEG, fine ? 20 : 10), 0.14, 0.04), 0.04, GOLD, -0.1); at(plate(slice(0.01, R[0] * 0.66, -90 * DEG, 90 * DEG, fine ? 16 : 8), 0.2, 0.05), 0.04, BRASS, -0.15);
  for (let k = 0; k < 3; k++) { const n = fine ? 46 : 22, hw = 3.15, up: P2[] = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, c = (u * 9 + k * 0.5) % 1; return [-hw + 2 * hw * u, 0.06 - k * 0.2 + 0.15 * (c < 0.5 ? Math.sin(c * Math.PI) : Math.sin(c * Math.PI)) ** 1.6] as const; }); at(plate([[hw, -0.95] as const, [-hw, -0.95] as const, ...up].reverse(), 0.1 + 0.06 * k, 0.018), 0.05, k & 1 ? [0.34, 0.24, 0.11] : [0.50, 0.32, 0.13], k & 1 ? 0.12 : 0); at(ribbon(up.map(([a, c]) => [a, c - 0.03] as const), 0.035, 0.02), 0.15 + 0.06 * k, k & 1 ? COPPER : BRASS, -0.05); }
}
/** Lamp behind a grille, on a wall that looks to +Z. */
function bulkhead(b: Builder, px: number, py: number, pz: number, n: number) {
  b.add('trim', turned([[0.24, 0], [0.24, 0.07], [0.2, 0.1], [0.19, 0.06]], n, 0.012), { at: [px, py, pz], color: BRASS }); b.add('glow', lathe([[0.18, 0.04], [0.15, 0.13], [0.07, 0.18], [0, 0.19]], n), { at: [px, py, pz], rot: [Math.PI / 2, 0, 0], color: [2.6, 1.35, 0.42], kind: LIT.craft });
  for (const r of [0, Math.PI / 2]) b.add('trim', tube([[-0.21, 0, 0.06], [-0.13, 0, 0.19], [0, 0, 0.235], [0.13, 0, 0.19], [0.21, 0, 0.06]], 0.015, 8, 4), { at: [px, py, pz], rot: [0, 0, r + 0.785], color: BRONZE }); for (let k = 0; k < 4; k++) bolt(b, 'trim', [px + Math.cos(k * 1.571 + 0.785) * 0.22, py + Math.sin(k * 1.571 + 0.785) * 0.22, pz + 0.075], FRONT, 0.022, COPPER);
}
function inside(b: Builder, fine: boolean) {
  b.add('stone', skin(fine ? 34 : 17, fine ? 12 : 7, (u, v) => { const px = x0 + 0.06 + (w - 0.12) * u, pz = z0 + (d - 0.05) * v; return [px, bedAt(px, pz), pz]; }, true), { color: [0.34, 0.30, 0.20] });
  const r = random(11), stone = (px: number, pz: number, sx: number, sy: number, sz: number, tone = 1) => { b.add('stone', rock(r() * 40, sx, sy, sz, fine), { at: [px, bedAt(px, pz) + sy * 0.18, pz], rot: [0, r() * 6, 0], color: [0.24 * tone, 0.25 * tone, 0.18 * tone], kind: 0.45 }); };
  for (const [px, pz, sx, sy, sz, t] of [[3.25, -2.35, 0.85, 0.95, 0.7, 0.9], [4.15, -2.75, 0.6, 0.5, 0.5, 1.15], [3.0, -1.1, 0.5, 0.42, 0.55, 1.1], [3.75, -0.45, 0.28, 0.2, 0.25, 1.3], [11.25, -1.75, 0.75, 0.78, 0.7, 1], [10.35, -2.75, 0.6, 0.42, 0.45, 1.2], [11.4, -0.2, 0.42, 0.34, 0.46, 0.95], [10.55, 0.55, 0.24, 0.16, 0.22, 1.3], [3.3, 0.7, 0.26, 0.18, 0.3, 1.2], [5.0, -2.9, 0.25, 0.18, 0.2, 1.25]] as const) stone(px, pz, sx, sy, sz, t);
  // weed: flat blades that lean with the current, and two sponges
  const blade = (px: number, pz: number, h: number, lean: number, wide: number) => { const g = skin(1, fine ? 7 : 4, (u, v) => { const q = wide * Math.max(0.1, Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.8))) * (u - 0.5), s = Math.sin(v * 4.2 + px * 5) * 0.09 * v; return [px + q + lean * v * v + s, bedAt(px, pz) - 0.05 + h * v, pz + Math.cos(v * 3 + px * 3) * 0.06 * v]; }); g.uv = g.uv!.map(() => 0.5); b.add('stone', g, { color: Math.sin(pz * 9 + px * 4) > -0.3 ? [0.20, 0.34, 0.07] : [0.30, 0.30, 0.06], kind: KIND.cloth }); };
  for (const [cx, cz, n, tall] of [[3.95, -2.1, 7, 1.7], [2.85, -0.35, 5, 1.1], [10.75, -2.3, 7, 1.9], [11.65, -0.9, 5, 1.3], [9.95, -3.0, 4, 1.2]] as const) for (let k = 0; k < n; k++) blade(cx + (r() - 0.5) * 0.5, cz + (r() - 0.5) * 0.35, tall * (0.55 + 0.45 * r()), (r() - 0.5) * 0.5, 0.09 + 0.05 * r());
  for (const [px, pz, h] of [[4.45, -2.25, 0.42], [4.6, -2.35, 0.3], [11.0, -0.65, 0.36]] as const) b.add('stone', lathe([[0.05, 0], [0.085, h * 0.5], [0.1, h], [0.07, h + 0.01], [0.05, h * 0.7]], fine ? 10 : 6), { at: [px, bedAt(px, pz) - 0.03, pz], rot: [0.1, 0, px > 5 ? 0.16 : -0.12], color: [0.62, 0.20, 0.07], kind: 0.45 });
  // ladder that climbs over the edge
  const lx = 3.05, lz = z0 + 0.34; for (const s of [-1, 1]) b.add('trim', tube([[lx + s * 0.24, bedAt(lx, lz), lz], [lx + s * 0.24, 3, lz], [lx + s * 0.24, top + 0.55, lz], [lx + s * 0.24, top + 0.85, lz - 0.2], [lx + s * 0.24, top + 0.6, lz - 0.5], [lx + s * 0.24, top, lz - 0.55]], 0.035, fine ? 26 : 12, fine ? 7 : 5), { color: BRASS }); for (let y = 0.95; y < top + 0.5; y += 0.33) b.box('trim', lx, y, lz, 0.48, 0.045, 0.06, { color: BRONZE, kind: 0.1, b: 0, solid: false });
  // sluice: a door in its guides and the screw that lifts it
  const gx = 11.05, gz = z0 + 0.03; b.add('trim', plate([[-0.62, 0.55], [0.62, 0.55], [0.62, 1.95], [0.4, 2.2], [-0.4, 2.2], [-0.62, 1.95]], 0.1, 0.03), { at: [gx, 0, gz], color: BRONZE, kind: 0.15 }); b.add('trim', plate([[-0.45, 0.6], [0.45, 0.6], [0.45, 1.85], [-0.45, 1.85]], 0.06, 0.015), { at: [gx, 0, gz + 0.09], color: [0.06, 0.13, 0.1], kind: 0.1 }); for (const y of [0.95, 1.3, 1.65]) b.box('trim', gx, y, gz + 0.17, 0.86, 0.07, 0.06, { color: COPPER, b: 0.012, solid: false });
  b.add('trim', lathe([[0.045, 1.85], [0.045, top + 0.55]], 8), { at: [gx, 0, gz + 0.14], color: [0.5, 0.47, 0.4], kind: -0.4 }); for (const y of [2.6, 3.8, 4.9]) b.box('trim', gx, y, gz + 0.06, 0.2, 0.12, 0.2, { color: BRASS, b: 0.02, solid: false }); valve(b, gx, top + 0.62, gz + 0.14, 0.36); b.box('trim', gx, top + 0.25, gz + 0.05, 0.5, 0.1, 0.3, { color: BRONZE, b: 0.02, solid: false });
  // grating of the drain in the middle of the bed, mooring rings on the back wall
  for (const q of [4.7, 9.4]) { b.add('trim', turned([[0.12, 0], [0.12, 0.05], [0.05, 0.08], [0, 0.08]], 12, 0.01), { at: [q, 1.0, z0 + 0.25], color: BRASS }); b.add('trim', raw(new THREE.TorusGeometry(0.1, 0.022, 6, fine ? 14 : 8)), { at: [q, 0.9, z0 + 0.34], color: BRONZE }); }
}
function frame(b: Builder, fine: boolean) {
  const base = floor; // ---- plinth with panels, a name and a brass line
  b.box('stone', x, base / 2, zc, w + 0.5, base, d + 0.5, { color: STONE, b: 0.05 }); b.box('metal', x, base - 0.02, z1 + 0.2, w + 0.56, 0.09, 0.14, { color: BRASS, kind: -0.1, b: 0.02, solid: false }); b.box('metal', x, 0.06, z1 + 0.27, w + 0.56, 0.12, 0.08, { color: BRONZE, b: 0.015, solid: false });
  for (const s of [-1, 1]) { b.box('stone', x + s * 3.25, 0.25, z1 + 0.25, 3.0, 0.24, 0.05, { color: DARK, kind: KIND.marble, b: 0.02, solid: false }); for (const e of [-1, 1]) for (let k = 0; k < 3; k++) b.box('trim', x + s * 3.25 + e * (1.62 + k * 0.05), 0.25, z1 + 0.27, 0.022, 0.26, 0.05, { color: BRASS, b: 0, solid: false }); }
  signPlate(b, x, 0.25, z1 + 0.245, 2.5, 0.27); write(b, 'BALLAST TANK', x, 0.25, z1 + 0.297, 0.155, { w: 0.14 });
  // ---- back and sides of dark marble
  b.box('stone', x, (floor + top) / 2, z0 - 0.1, w, top - floor, 0.2, { color: [0.05, 0.15, 0.125], kind: KIND.marble, b: 0.02 });
  for (const s of [-1, 1]) {
    const q = s < 0 ? x0 : x1, out = q + s * 0.13; b.box('stone', q + s * 0.06, (floor + top) / 2, zc, 0.14, top - floor, d, { color: [0.05, 0.13, 0.105], kind: KIND.marble, b: 0.02 });
    // outside: ribs, two belts and a porthole into the water
    for (const z of [z0 + 0.45, -2.1, -0.15, z1 - 0.3]) b.box('trim', out + s * 0.03, (floor + top) / 2, z, 0.09, top - floor, 0.13, { color: BRONZE, kind: 0.05, b: 0.02, solid: false }); for (const y of [floor + 0.55, top - 0.55]) { b.box('trim', out + s * 0.04, y, zc, 0.07, 0.13, d, { color: GOLD, b: 0.02, solid: false }); if (fine) bolts(b, 'trim', [out + s * 0.08, y, z0 + 0.3], [out + s * 0.08, y, z1 - 0.2], 14, [s, 0, 0], 0.028, COPPER); }
    const ry = (s * Math.PI) / 2, py = 2.95, pz = -1.12, n = fine ? 26 : 14; b.add('trim', turned([[0.66, 0], [0.66, 0.07], [0.56, 0.13], [0.5, 0.13], [0.47, 0.03]], n, 0.014), { at: [out - s * 0.01, py, pz], rot: [0, ry, 0], color: BRASS, kind: -0.15 }); b.add('glow', disc(0.48, n, 0.04), { at: [out - s * 0.01, py, pz], rot: [0, ry, 0], color: [0.05, 0.36, 0.31], kind: LIT.tank }); for (let k = 0; k < 10; k++) { const a = k * 0.628; bolt(b, 'trim', [out + s * 0.09, py + Math.sin(a) * 0.61, pz + Math.cos(a) * 0.61], [s, 0, 0], 0.036, COPPER); }
    for (const a of [0, 90]) b.add('trim', strip([-0.5, 0], [0.5, 0], 0.05, 0.04, 0.01), { at: [out + s * 0.03, py, pz], rot: [0, ry, a * DEG], color: BRONZE });
    b.box('trim', out + s * 0.06, top - 0.12, zc, 0.24, 0.1, d + 0.3, { color: GOLD, b: 0.02, solid: false });
  }
  // ---- posts, rails with their bolts, rubber where the glass sits, uprights
  for (const q of [x0, x1]) for (const z of [z0, z1]) {
    b.box('metal', q, (floor + top) / 2, z, 0.26, top - floor + 0.1, 0.26, { color: BRONZE, kind: 0.02, b: 0.03, solid: false }); b.box('metal', q, (floor + top) / 2, z + 0.14, 0.1, top - floor - 0.1, 0.06, { color: BRASS, kind: -0.1, b: 0.02, solid: false });
    b.add('metal', along('y', turned([[0.2, 0], [0.2, 0.06], [0.15, 0.08], [0.15, 0.13], [0.09, 0.17], [0.13, 0.26], [0.13, 0.32], [0.05, 0.44], [0.02, 0.58], [0, 0.6]], fine ? 14 : 8, 0.01)), { at: [q, top + 0.07, z], color: BRASS, kind: -0.15 });
    if (z === z1) for (const [y, s] of [[floor + 0.18, 1], [top - 0.08, -1]] as const) b.add('metal', plate(steps(0.42, 0.42, 4).map(([a, c]) => [(q < x ? 1 : -1) * (a + 0.1), s * c] as const), 0.06, 0.014), { at: [q, y, z + 0.06], color: GOLD, kind: -0.1 });
  }
  for (const [y, t] of [[top, 0.2], [floor + 0.11, 0.18]] as const) {
    b.box('metal', x, y, z1 + 0.03, w, t, 0.2, { color: GOLD, kind: -0.1, b: 0.03, solid: false }); b.box('metal', x, y + (y > 3 ? 0.11 : 0.1), z1 + 0.03, w, 0.045, 0.27, { color: BRASS, kind: -0.15, b: 0.014, solid: false }); b.box('trim', x, y - (y > 3 ? 0.13 : -0.15), z1 - 0.03, w - 0.3, 0.07, 0.07, { color: RUBBER, kind: -1, b: 0.01, solid: false });
    b.box('trim', x, y, z0 + 0.03, w, t, 0.2, { color: BRONZE, b: 0.03, solid: false }); for (const q of [x0, x1]) b.box('trim', q, y, zc, 0.2, t, d, { color: GOLD, b: 0.03, solid: false }); bolts(b, 'trim', [x0 + 0.5, y, z1 + 0.13], [x1 - 0.5, y, z1 + 0.13], fine ? 25 : 9, FRONT, 0.034, COPPER, fine);
  }
  for (const q of MULLIONS) { b.box('trim', q, (floor + top) / 2, z1 + 0.02, 0.13, top - floor - 0.1, 0.15, { color: BRONZE, b: 0.02, solid: false }); b.box('trim', q, (floor + top) / 2, z1 + 0.11, 0.045, top - floor - 0.3, 0.05, { color: BRASS, kind: -0.15, b: 0.012, solid: false }); for (const y of [floor + 0.32, top - 0.2]) b.box('trim', q, y, z1 + 0.07, 0.24, 0.2, 0.14, { color: GOLD, b: 0.03, solid: false }); }
  // staff of depths beside the left upright: fathoms and quarters
  const sx = MULLIONS[0] - 0.24, y0 = floor + 0.35, y1 = 5.0, step = (y1 - y0) / 4; b.box('trim', sx, (y0 + y1) / 2, z1 + 0.02, 0.27, y1 - y0 + 0.16, 0.03, { color: BRASS, b: 0.008, solid: false }); b.box('glow', sx, (y0 + y1) / 2, z1 + 0.035, 0.23, y1 - y0 + 0.12, 0.03, { color: [0.155, 0.135, 0.088], kind: LIT.lit, b: 0.004, solid: false });
  for (let k = 0; k <= 16; k++) { const big = k % 4 === 0, l = big ? 0.2 : k % 2 ? 0.07 : 0.11; b.add('trim', ribbon([[0.11 - l, 0], [0.11, 0]], big ? 0.022 : 0.014), { at: [sx, y1 - (k * step) / 4, z1 + 0.052], color: [0.02, 0.016, 0.012], kind: -2 }); if (big && k) write(b, `${k / 4}`, sx - 0.045, y1 - (k * step) / 4 + 0.105, z1 + 0.052, 0.15, { color: [0.01, 0.008, 0.006], w: 0.17 }); }
}
function crane(b: Builder, fine: boolean) {
  const y = 10.78, cols = [x - 2.9, x + 2.9], zb = z0 - 0.42, low = top - 0.6; b.trim = true;
  for (const q of cols) { // lattice columns
    for (const s of [-1, 1]) b.box('metal', q + s * 0.2, (CEILING + low) / 2, zb, 0.09, CEILING - low, 0.2, { color: GIRDER, kind: 0.02, b: 0.015, solid: false });
    const n = 7, h = (CEILING - low - 1.2) / n; for (let k = 0; k < n; k++) for (const s of [-1, 1]) b.add('metal', strip([-0.18 * s, low + 0.3 + k * h], [0.18 * s, low + 0.3 + (k + 1) * h], 0.045, 0.03, 0.006), { at: [q, 0, zb + 0.03 + (s > 0 ? 0.02 : 0)], color: BRONZE });
    b.add('metal', plate([[-0.34, 0], [0.34, 0], [0.34, 0.14], [0.27, 0.14], [0.27, 0.3], [-0.27, 0.3], [-0.27, 0.14], [-0.34, 0.14]], 0.3, 0.02), { at: [q, low - 0.1, zb - 0.14], color: GOLD });
    const s = Math.sign(x - q); b.add('metal', plate([[0, 0], [s * 1.1, 0], [s * 1.1, -0.1], [s * 0.1, -1.1], [0, -1.1]], 0.1, 0.02, fine ? [[[s * 0.16, -0.14], [s * 0.78, -0.14], [s * 0.16, -0.78]]] : []), { at: [q + s * 0.2, y - 0.3, zb], color: GIRDER });
  }
  // girder across the back and the runway from back to front, both of plates and angles
  b.box('metal', x, y, zb, 6.5, 0.44, 0.1, { color: GIRDER, b: 0.01, solid: false }); for (const e of [-1, 1]) b.box('metal', x, y + e * 0.24, zb + 0.02, 6.6, 0.07, 0.36, { color: BRONZE, kind: 0.02, b: 0.015, solid: false }); for (let k = -5; k <= 5; k++) b.box('metal', x + k * 0.58, y, zb + 0.08, 0.06, 0.42, 0.06, { color: BRONZE, b: 0, solid: false }); if (fine) for (const e of [-0.17, 0.17]) bolts(b, 'metal', [x - 3.1, y + e, zb + 0.055], [x + 3.1, y + e, zb + 0.055], 26, FRONT, 0.026, BRASS);
  const end = 1.75; b.box('metal', x, y, (zb + end) / 2, 0.1, 0.4, end - zb, { color: GIRDER, b: 0.01, solid: false }); for (const e of [-1, 1]) b.box('metal', x, y + e * 0.21, (zb + end) / 2, 0.44, 0.06, end - zb, { color: BRONZE, kind: 0.02, b: 0.015, solid: false });
  b.add('metal', plate([[-0.24, -0.3], [0.24, -0.3], [0.3, -0.2], [0.3, 0.2], [0.24, 0.3], [-0.24, 0.3], [-0.3, 0.2], [-0.3, -0.2]], 0.06, 0.02), { at: [x, y, end], color: GOLD, kind: -0.1 }); for (const [p, q] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]]) bolt(b, 'metal', [x + p, y + q, end + 0.06], FRONT, 0.035, COPPER); b.add('metal', ribbon([[-0.14, -0.12], [0, 0.14], [0.14, -0.12]], 0.05, 0.02), { at: [x, y, end + 0.06], color: BRASS, kind: -0.2 });
  b.trim = false;
}
export function buildTank(b: Builder, fine: boolean) {
  frame(b, fine); b.trim = true; sunrise(b, fine); for (const s of [-1, 1]) bulkhead(b, x + s * 3.62, 3.55, z0 + 0.02, fine ? 16 : 9); inside(b, fine); b.trim = false; crane(b, fine);
  // filling pipe on the left: it comes off the wall and dives over the edge
  b.trim = true; pipe(b, [[x0 - 0.33, 0, -4.6], [x0 - 0.33, 6.35, -4.6], [x0 - 0.33, 6.35, -2.7], [x0 + 0.45, 6.35, -2.7], [x0 + 0.45, 5.2, -2.7]], 0.13, 0.04); b.add('metal', along('y', turned([[0.13, -0.12], [0.2, -0.12], [0.2, 0.02], [0.13, 0.04]], fine ? 14 : 8, 0.01)), { at: [x0 + 0.45, 5.25, -2.7], color: BRASS }); valve(b, x0 - 0.33, 3.1, -4.2, 0.34); b.add('metal', lathe([[0.19, 2.85], [0.24, 2.95], [0.24, 3.25], [0.19, 3.35]], fine ? 12 : 7), { at: [x0 - 0.33, 0, -4.6], color: BRONZE }); b.trim = false;
  b.walls.push([x0 - 0.3, 0, z0 - 0.3, x0, top, z1], [x1, 0, z0 - 0.3, x1 + 0.3, top, z1]);
}
void prism; void IRON;
