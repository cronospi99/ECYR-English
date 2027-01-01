/* What does not move: the tower in section, the hall of the city on its left, the sea behind glass on its right,
   the platforms of the operators and the beam of the crane. Everything lands in a handful of meshes. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, sheet, type RGB, type Raw } from '../scene/builder';
import { KIND } from '../scene/materials';
import { BRASS, BRONZE, COPPER, DARK, FLOOR as WHITE, IRON, LAMP, PAINT, PALE, STONE, TIMBER, fan, lantern, rail, rivets, vial, type P3 } from '../scene/kit';
import { along, plate, turned } from '../vault/solids';
import { CHAMBER, CRANE, DECK_Y, GATE, GAUGE, PLINTH, SEA_GLASS, SEA_Y, atGate, facing, heightOf, type Side } from '../physics/lock/layout';
import { CEILING, LIT, PILLARS, SIDE, WALL, WINDOWS } from './layout';
import { buildPlant } from './plant';
import { FRONT, frontArc } from './water';
import { around, shell } from './solids';

const FACE: P3 = [Math.PI / 2, 0, 0], DEG = Math.PI / 180;
export const SEAGREEN: RGB = [0.05, 0.105, 0.088], ENAMEL: RGB = [0.62, 0.56, 0.42];
function arch(o: THREE.Path, hw: number, y0: number, y1: number) { o.moveTo(-hw, y0); o.lineTo(hw, y0); o.lineTo(hw, y1 - hw); o.absellipse(0, y1 - hw, hw, hw, 0, Math.PI, false, 0); o.lineTo(-hw, y0); return o; }
const extrude = (s: THREE.Shape, depth: number, curveSegments: number) => raw(new THREE.ExtrudeGeometry(s, { depth, curveSegments, bevelEnabled: false }));
/** Puts a piece in the frame of a gate: local X along the opening, Y up, Z towards the axis of the tower. */
export const gateFrame = (side: Side, y = 0) => new THREE.Matrix4().makeRotationY(facing(side)).setPosition(...atGate(side, 0, y, 0));

function windowBay(b: Builder, [x, hw, sill, top]: readonly number[], fine: boolean) {
  const seg = fine ? 14 : 7, spring = top - hw, z = WALL - 0.24;
  for (const [out, inn, d, c, k] of [[0.34, 0.1, 0.14, BRONZE, 0.1], [0.1, -0.07, 0.24, BRASS, 0]] as const) {
    const f = new THREE.Shape(); arch(f, hw + out, sill - out, top + out); f.holes.push(arch(new THREE.Path(), hw + inn, sill - inn, top + inn));
    b.add('metal', extrude(f, d, seg), { at: [x, 0, WALL], color: c, kind: k });
  }
  const bar = (px: number, py: number, l: number, rz: number, t = 0.07) => b.box('metal', x + px, py, z, t, l, 0.1, { rot: [0, 0, rz], color: BRONZE, kind: 0.08, b: 0, solid: false });
  if (spring - sill > 0.5) { for (const k of [-1, 1]) bar((k / 3) * hw, (sill + spring) / 2, spring - sill, 0); for (let y = sill + 1.25; y < spring - 0.3; y += 1.45) bar(0, y, hw * 2, Math.PI / 2, 0.05); }
  bar(0, spring, hw * 2, Math.PI / 2, 0.11);
  for (let k = -3; k <= 3; k++) { const a = k * 0.4; bar((Math.sin(a) * hw) / 2, spring + (Math.cos(a) * hw) / 2, hw, -a, 0.05); }
  b.add('metal', prism(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * hw * 0.3, Math.sin((i / 12) * Math.PI) * hw * 0.3] as const), 0.16), { at: [x, spring, WALL - 0.3], color: BRASS });
  b.box('stone', x, sill - 0.24, WALL + 0.14, hw * 2 + 0.9, 0.18, 0.46, { color: PALE, solid: false });
}
function sconce(b: Builder, x: number, y: number, z: number, group: number) {
  const n = b.bevel ? 12 : 8;
  b.box('metal', x, y - 0.15, z - 0.3, 0.42, 1.7, 0.1, { color: BRONZE, solid: false }); b.box('metal', x, y - 0.1, z - 0.24, 0.24, 1.95, 0.1, { color: BRASS, solid: false });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS });
  b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: LAMP, kind: group });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); }
}
/** Back wall with its windows, one piece per bay; on the right it ends above the open water. */
function hall(b: Builder, fine: boolean) {
  const seg = fine ? 14 : 7, tiles = { color: WHITE, kind: KIND.floor } as const, step = fine ? 0.8 : 1.6;
  const piece = (x0: number, x1: number, y0: number) => {
    const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, CEILING); s.lineTo(x0, CEILING); s.closePath();
    for (const [x, hw, sill, top] of WINDOWS) if (x > x0 && x < x1) { const h = new THREE.Path(); arch(h, hw, sill, top); s.holes.push(new THREE.Path(h.getPoints(seg).map((p) => new THREE.Vector2(p.x + x, p.y)))); }
    b.add('stone', extrude(s, 0.5, seg), { at: [0, 0, WALL - 0.5], color: PAINT, kind: KIND.paint });
  };
  piece(-SIDE, PILLARS[0], 0); piece(PILLARS[0], PILLARS[1], 0); piece(PILLARS[1], 3, 0); piece(3, PILLARS[2], SEA_Y + 0.35); piece(PILLARS[2], PILLARS[3], SEA_Y + 0.35); piece(PILLARS[3], SIDE, SEA_Y + 0.35);
  WINDOWS.forEach((w) => windowBay(b, w, fine));
  for (const x of PILLARS) {
    const y0 = x > 0 ? SEA_Y - 0.4 : 0, h = CEILING - y0;
    b.box('stone', x, y0 + h / 2, WALL + 0.26, 1.15, h, 0.56, { color: DARK, kind: KIND.marble, b: 0.05 });
    for (const k of [-1, 0, 1]) b.box('metal', x + k * 0.3, y0 + h / 2 + 0.4, WALL + 0.58, 0.1, h - 1.4, 0.1, { color: k ? BRONZE : BRASS, b: 0.02, solid: false });
    for (const [y, t] of [[y0 + 0.5, 0.2], [CEILING - 0.9, 0.16]]) b.box('metal', x, y, WALL + 0.3, 1.34, t, 0.74, { color: BRASS, b: 0.03, solid: false });
    if (x < 0) sconce(b, x, 3.75, WALL + 1.0, LIT.city);
    if (Math.abs(x) > 6) sconce(b, x, 8.75, WALL + 1.0, LIT.city); // none behind the operators
  }
  b.box('stone', 0, CEILING + 0.3, -2.4, SIDE * 2, 0.6, 9, { color: DARK, kind: KIND.marble }); // ceiling beam, seen from below
  for (const [y, t, c] of [[CEILING - 0.14, 0.16, BRASS], [CEILING - 0.4, 0.07, BRONZE]] as const) b.box('metal', 0, y, WALL + 0.12, SIDE * 2, t, 0.3, { color: c, solid: false });
  for (let x = -17.5; x < SIDE; x += 5) b.box('metal', x, CEILING - 0.18, -2.2, 0.34, 0.5, 8, { color: BRONZE, kind: 0.16, b: 0.04 });
  // dry floor: everywhere but under the sea
  b.add('stone', sheet(2, WALL, 24, -SIDE, -3.6, 0, step), tiles); b.add('stone', sheet(2, -0.2, 24, -3.6, 3.6, 0, step), tiles); b.add('stone', sheet(2, 1.9, 24, 3.6, SIDE, 0, step), tiles);
  b.add('stone', sheet(2, WALL, -2.2, -3.6, 0.3, 0, step), tiles);
  b.box('stone', 0.15, 3.3, (WALL - 3.7) / 2, 0.5, 6.7, -3.7 - WALL, { color: PAINT, kind: KIND.paint }); // between the city and the sea, behind the tower
  // rails that bring the cradle to the inner gate
  const M = gateFrame('inner'), put = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, color: RGB) => { const g = new Builder(fine); g.box(name, 0, 0, 0, w, h, d, { b: 0.01 }); const q = g.buckets.get(name)!; b.add(name, { p: q.p, n: q.n, i: q.i, uv: q.uv }, { matrix: new THREE.Matrix4().copy(M).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), color }); };
  for (const s of [-1, 1]) put('metal', s * 0.72, 0.1, -2.5, 0.09, 0.14, 4.6, IRON);
  for (let k = 0; k < 8; k++) put('wood', 0, 0.04, -0.6 - k * 0.56, 1.9, 0.08, 0.2, TIMBER);
}
/** Lit glass behind the inner gate: through the open gate the city shows as a sunrise. */
function glassSun(b: Builder, fine: boolean) {
  const x = -4.0, y0 = 0.5, z = WALL + 0.1, hw = 1.55, h = 4.3;
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI, c = ((k + 1) / 9) * Math.PI, far = (t: number): [number, number] => { const l = Math.min(hw / Math.max(1e-3, Math.abs(Math.cos(t))), h / Math.max(1e-3, Math.sin(t))); return [Math.cos(t) * l, Math.sin(t) * l]; }; const edge = [far(a), ...(Math.abs(far(a)[0]) >= hw - 0.01 !== Math.abs(far(c)[0]) >= hw - 0.01 ? [[Math.sign(Math.cos((a + c) / 2)) * hw, h] as [number, number]] : []), far(c)]; b.add('glow', prism([[0, 0], ...edge], 0.03), { at: [x, y0, z], color: k % 2 ? [2.1, 0.86, 0.17] : [1.35, 0.46, 0.07], kind: LIT.city }); b.add('metal', plate([[-0.035, 0], [0.035, 0], [0.035, Math.hypot(...far(a))], [-0.035, Math.hypot(...far(a))]], 0.08, 0.01), { at: [x, y0, z], rot: [0, 0, a - Math.PI / 2], color: BRASS }); }
  b.add('metal', turned([[0.6, 0], [0.6, 0.12], [0.42, 0.2], [0, 0.24]], fine ? 24 : 12, 0.02), { at: [x, y0, z], color: BRASS });
  for (const s of [-1, 1]) b.box('metal', x + s * (hw + 0.08), y0 + h / 2, z + 0.06, 0.18, h + 0.3, 0.3, { color: BRONZE, b: 0.03, solid: false }); for (const y of [y0 - 0.08, y0 + h + 0.08]) b.box('metal', x, y, z + 0.06, hw * 2 + 0.34, 0.18, 0.3, { color: BRONZE, b: 0.03, solid: false });
}
/** The sea: bed, reefs and the glass wall that holds it. */
function sea(b: Builder, fine: boolean) {
  const r = random(7), bed = sheet(2, WALL, SEA_GLASS.z, 0.4, SIDE, 0, fine ? 0.7 : 1.4);
  for (let k = 0; k < bed.p.length; k += 3) { const [x, , z] = [bed.p[k], 0, bed.p[k + 2]]; bed.p[k + 1] = 0.22 + 0.16 * Math.sin(x * 1.1 + z) + 0.1 * Math.sin(x * 2.7 - z * 1.9) + (z < -4 ? (-4 - z) * 0.35 : 0); }
  b.add('stone', bed, { color: [0.16, 0.19, 0.14] });
  const rock = raw(new THREE.IcosahedronGeometry(1, fine ? 2 : 1));
  for (const [x, z, s, h] of [[7.1, -5.4, 1.3, 1.7], [12.4, -5.2, 1.5, 2.3], [15.6, -4.0, 1.5, 1.3], [5.0, 0.8, 0.5, 0.4], [9.0, 0.9, 0.7, 0.45], [13.4, 0.7, 0.9, 0.7], [17.5, -1, 1.2, 0.9]]) {
    const g: Raw = { p: [...rock.p], n: [...rock.n], i: rock.i }; for (let k = 0; k < g.p.length; k += 3) { const q = 1 + 0.22 * Math.sin(g.p[k] * 5 + x) * Math.cos(g.p[k + 1] * 4 + z * 3); g.p[k] *= s * q; g.p[k + 1] *= h * q; g.p[k + 2] *= s * 0.8 * q; }
    b.add('stone', g, { at: [x, 0.2, z], rot: [0, r() * 6, 0], color: [0.10, 0.13, 0.10], kind: 0 });
  }
  b.box('metal', 3.9, 3.3, 1.1, 0.16, 6.5, 1.3, { color: [0.16, 0.13, 0.09], kind: 0.2, b: 0.02 }); b.add('stone', sheet(2, -0.2, 2, 3.5, 4.1, 0, 9), { color: WHITE, kind: KIND.floor }); // it closes against the tower
  const { x0, z, top } = SEA_GLASS, mid = (x0 + SIDE) / 2, w = SIDE - x0;
  b.box('stone', mid, 0.14, z + 0.06, w, 0.62, 0.9, { color: STONE, b: 0.06 });
  for (const [y, t, d, c] of [[0.5, 0.14, 0.5, BRASS], [top + 0.06, 0.34, 0.5, BRONZE], [top - 0.16, 0.08, 0.34, BRASS]] as const) b.box('metal', mid, y, z + 0.05, w, t, d, { color: c, b: 0.03, solid: false });
  for (const x of [x0 + 0.02, 8.3, 12.5, 16.7]) { b.box('metal', x, (top + 0.5) / 2, z + 0.06, 0.3, top - 0.4, 0.34, { color: BRONZE, kind: 0.12, b: 0.04 }); b.box('metal', x, (top + 0.5) / 2, z + 0.25, 0.11, top - 0.5, 0.1, { color: BRASS, b: 0.02, solid: false }); if (fine) for (const s of [-1, 1]) rivets(b, [x + s * 0.11, 0.8, z + 0.23], [x + s * 0.11, top - 0.3, z + 0.23], 12, FACE, BRASS); }
}
/** The tower: back half of thick steel lined with copper, its cut edges, hoops at every unit of water, lamps. */
function tower(b: Builder, fine: boolean) {
  const { r, wall, floor, top, cut } = CHAMBER, R = r + wall, a0 = -Math.asin(cut / R), a1 = Math.PI - a0, seg = (a: number, c: number) => Math.max(2, Math.round(((c - a) / Math.PI) * (fine ? 44 : 22)));
  const half = Math.asin(GATE.width / 2 / r), gates = [GATE.angle, Math.PI - GATE.angle], sill = GATE.sill, head = sill + GATE.height;
  const wallOf = (y0: number, y1: number, a: number, c: number) => {
    b.add('stone', shell(r + 0.06, R, y0, y1, a, c, seg(a, c)), { color: SEAGREEN, kind: KIND.paint });
    b.add('metal', shell(r, r + 0.06, y0, y1, a, c, seg(a, c), 3), { color: [0.30, 0.165, 0.085], kind: 0.17 });
  };
  wallOf(0, sill, a0, a1); wallOf(head, top, a0, a1);
  const cuts = [a0, gates[0] - half, gates[0] + half, gates[1] - half, gates[1] + half, a1];
  for (let k = 0; k < 6; k += 2) wallOf(sill, head, cuts[k], cuts[k + 1]);
  // the section itself: brass edge, and the ribs between the two skins
  for (const s of [-1, 1]) { const x = (q: number) => s * Math.sqrt(q * q - cut * cut); b.box('metal', x(R) + s * 0.03, top / 2, cut + 0.02, 0.1, top, 0.1, { color: BRASS, b: 0.02, solid: false }); b.box('metal', x(r) - s * 0.01, top / 2, cut + 0.02, 0.07, top, 0.08, { color: BRASS, b: 0.02, solid: false }); for (let y = 0.55; y < top; y += 0.62) b.box('metal', (x(r) + x(R)) / 2, y, cut + 0.01, wall, 0.09, 0.07, { color: COPPER, kind: 0.1, b: 0.01, solid: false }); }
  const hoop = (y: number, t: number, d: number, color: RGB, kind = 0) => { const list = y > sill - 0.1 && y < head ? [[cuts[0], cuts[1]], [cuts[2], cuts[3]], [cuts[4], cuts[5]]] : [[a0, a1]]; for (const [a, c] of list) b.add('metal', shell(r - d, r, y - t / 2, y + t / 2, a, c, seg(a, c)), { color, kind }); };
  for (let k = 1; k <= 4; k++) hoop(heightOf(k), k === 4 ? 0.16 : 0.09, 0.07, k === 4 ? BRASS : BRONZE, k === 4 ? -0.1 : 0.06);
  hoop(top - 0.1, 0.24, 0.1, BRASS); hoop(floor + 0.1, 0.16, 0.08, BRONZE, 0.15);
  for (const a of [77, 103]) b.add('metal', shell(r - 0.1, r, floor, head + 1.9, (a - 1.6) * DEG, (a + 1.6) * DEG, 1), { color: BRONZE, kind: 0.12 }); // ribs
  for (const a of [82, 98]) { const [x, , z] = around(r - 0.22, a * DEG, 0), n = fine ? 12 : 8; b.add('glow', lathe([[0, 0], [0.15, 0.03], [0.17, 0.2], [0.11, 0.34], [0, 0.36]], n), { at: [x, 5.55, z], color: [5.2, 2.7, 0.85], kind: LIT.chamber }); b.add('metal', lathe([[0.2, 0.32], [0.24, 0.36], [0.1, 0.46], [0, 0.48]], n), { at: [x, 5.55, z], color: BRASS }); for (let k = 0; k < 4; k++) b.box('metal', x + Math.cos(k * 1.57 + 0.5) * 0.19, 5.72, z + Math.sin(k * 1.57 + 0.5) * 0.19, 0.025, 0.36, 0.025, { color: BRONZE, b: 0, solid: false }); }
  if (fine) for (const y of [1.0, 2.15, 3.4]) for (const a of [84, 96]) for (let k = -1; k <= 1; k++) { const p = around(r - 0.02, (a + k * 3) * DEG, y); b.add('metal', lathe([[0.04, 0], [0.03, 0.025], [0, 0.035]], 6), { at: p, rot: [Math.PI / 2, 0, 0], color: BRASS }); }
  // floor with its grating, plinth, glass frame: two hoops and four uprights that leave the middle free
  b.add('stone', lathe([[r + 0.05, 0], [r + 0.05, floor], [0, floor]], fine ? 40 : 20), { color: [0.07, 0.085, 0.07] });
  for (let k = -5; k <= 5; k++) { const w = Math.sqrt(1.2 * 1.2 - (k * 0.2) ** 2) * 2; b.box('metal', k * 0.2, floor + 0.02, 0.4, 0.05, 0.05, w, { color: IRON, b: 0, solid: false }); }
  const arc = (r0: number, r1: number, y0: number, y1: number) => { const q = Math.asin(cut / r0); return shell(r0, r1, y0, y1, Math.PI + q, Math.PI * 2 - q, fine ? 40 : 20); };
  b.add('stone', arc(r + 0.02, PLINTH, 0, 0.4), { color: STONE }); b.add('metal', arc(FRONT - 0.12, FRONT + 0.14, 0.4, 0.54), { color: BRASS }); b.add('metal', arc(r + 0.05, PLINTH + 0.03, 0.02, 0.12), { color: BRONZE, kind: 0.1 });
  b.add('metal', arc(FRONT - 0.14, FRONT + 0.16, top - 0.22, top), { color: BRASS }); b.add('metal', arc(FRONT - 0.08, FRONT + 0.1, top - 0.34, top - 0.26), { color: BRONZE });
  const posts = frontArc(FRONT, 10); for (const k of [1, 9]) b.add('metal', lathe([[0.07, 0.5], [0.07, 0.7], [0.045, 0.78], [0.045, top - 0.5], [0.08, top - 0.3]], fine ? 10 : 6), { at: [posts[k][0], 0, posts[k][1]], color: BRASS });
  b.walls.push([-R, 0, -R, R, 0.3, 1], [-R, head, -R, -2.6, top, 0.4], [2.6, head, -R, R, top, 0.4], [-1.6, 0, -R - 0.3, 1.6, top, -r]);
}
/** Posts, head and counterweight guides over each gate, with a lamp that says open or shut. */
function gateTower(b: Builder, side: Side, fine: boolean) {
  const M = gateFrame(side), T = new THREE.Matrix4(), color = side === 'inner' ? BRASS : BRONZE, w = GATE.width / 2, n = fine ? 12 : 8;
  const put = (name: string, g: Raw, x: number, y: number, z: number, c: RGB, kind = 0) => b.add(name, g, { matrix: new THREE.Matrix4().copy(M).multiply(T.makeTranslation(x, y, z)), color: c, kind });
  const box = (x: number, y: number, z: number, a: number, h: number, d: number, c: RGB, kind = 0, name = 'metal') => { const g = plate([[-a / 2, -h / 2], [a / 2, -h / 2], [a / 2, h / 2], [-a / 2, h / 2]], d, 0.02); put(name, g, x, y, z - d / 2, c, kind); };
  for (const s of [-1, 1]) {
    box(s * (w + 0.2), GATE.head / 2, 0, 0.26, GATE.head, 0.62, BRONZE, 0.1); box(s * (w + 0.2), GATE.head / 2, 0.33, 0.1, GATE.head, 0.08, color); // guides
    box(s * (w + 0.62), 7.9, -0.1, 0.06, 2.6, 0.4, IRON);
    put('metal', turned([[0.3, 0], [0.3, 0.3], [0.2, 0.42], [0, 0.42]], n, 0.02), s * 1.05, GATE.head, 0.05, color);
  }
  box(0, GATE.head, 0, w * 2 + 1.5, 0.3, 0.5, BRONZE, 0.08); box(0, GATE.head + 0.22, 0, w * 2 + 1.1, 0.12, 0.4, color);
  // stepped portal round the opening, on the side of the tower
  for (const [o, d, c] of [[0.02, 0.5, color], [0.16, 0.4, BRONZE]] as const) { for (const s of [-1, 1]) box(s * (w + o), GATE.sill + GATE.height / 2, 0.42, 0.12, GATE.height + 0.2, d, c); box(0, GATE.sill + GATE.height + 0.06 + o, 0.42, GATE.width + 0.3, 0.14, d, c); }
  if (side === 'inner') for (const s of [-1, 1]) for (const y of [1.3, 2.4, 3.5]) put('glow', plate([[-0.05, -0.32], [0.05, -0.32], [0.05, 0.32], [-0.05, 0.32]], 0.05), s * (w - 0.02), y, -0.62, [5.4, 2.5, 0.7], LIT.city); // lamps in the passage: on that side it is warm
  box(0, GATE.sill - 0.08, 0.3, GATE.width + 0.3, 0.14, 1.1, BRONZE, 0.1);
}
function decks(b: Builder, fine: boolean) {
  for (const s of [-1, 1]) {
    const x0 = 3.62, x1 = s < 0 ? SIDE : SIDE, mid = (x0 + x1) / 2, w = x1 - x0;
    b.box('metal', s * mid, DECK_Y - 0.06, 0.3, w, 0.12, 2.7, { color: [0.16, 0.15, 0.12], kind: 0.05, b: 0.02 });
    b.box('metal', s * mid, DECK_Y - 0.2, 1.66, w, 0.3, 0.14, { color: BRONZE, kind: 0.1, b: 0.03, solid: false }); b.box('metal', s * mid, DECK_Y - 0.03, 1.72, w, 0.07, 0.1, { color: BRASS, b: 0.02, solid: false });
    for (let x = 4.6; x < SIDE; x += 2.1) b.box('metal', s * x, DECK_Y - 0.24, 0.3, 0.14, 0.24, 2.6, { color: BRONZE, kind: 0.14, b: 0.02, solid: false });
    rail(b, s * 3.72, 1.62, s * 13.0, 1.62, DECK_Y);
    b.add('metal', shell(CHAMBER.r - 0.05, CHAMBER.r + 0.75, DECK_Y - 0.16, DECK_Y - 0.02, s > 0 ? -0.2 : Math.PI - 1.2, s > 0 ? 1.2 : Math.PI + 0.2, 10), { color: [0.16, 0.15, 0.12], kind: 0.05 });
  }
  const n = fine ? 16 : 9; // columns that carry the left one
  for (const x of [-7.9, -13.2]) { b.add('stone', lathe([[0.26, 0.3], [0.24, DECK_Y - 0.8]], n), { at: [x, 0, 1.2], color: DARK, kind: KIND.marble }); for (const [y, q, h] of [[0, 0.42, 0.34], [DECK_Y - 1.0, 0.33, 0.14], [DECK_Y - 0.7, 0.46, 0.36]]) b.add('metal', lathe([[0.2, y], [q, y], [q * 0.9, y + h], [0.2, y + h]], n), { at: [x, 0, 1.2], color: BRASS }); b.walls.push([x - 0.26, 0, 0.9, x + 0.26, DECK_Y, 1.5]); }
}
function crane(b: Builder, fine: boolean) {
  const { y, z } = CRANE;
  for (const [dy, t, d] of [[0.22, 0.09, 0.46], [-0.22, 0.09, 0.46], [0, 0.4, 0.12]]) b.box('metal', 0, y + dy, z, 15, t, d, { color: [0.34, 0.2, 0.06], kind: 0.08, b: 0.02, solid: false });
  for (const x of [-7.4, 7.4]) b.box('metal', x, y + 0.6, z, 0.4, 1.4, 0.6, { color: BRONZE, kind: 0.1, b: 0.04 });
  if (fine) for (const s of [-1, 1]) rivets(b, [-7, y + 0.1 * s, z + 0.07], [7, y + 0.1 * s, z + 0.07], 34, FACE, BRASS);
}
export function buildLockHall(fine: boolean) {
  const b = new Builder(fine);
  hall(b, fine); sea(b, fine); tower(b, fine); gateTower(b, 'inner', fine); gateTower(b, 'outer', fine); decks(b, fine); crane(b, fine);
  buildPlant(b, fine);
  for (const [x, y] of [[-10.6, 5.3], [-15.5, 5.3], [-7.7, 8.9], [7.7, 8.9]]) lantern(b, x, y, -1.6, y > 6 ? 0.62 : 0.8);
  glassSun(b, fine);
  // what makes it a city: a bench, crates and bottles of air on the quay
  const r = random(3);
  for (const [x, z, s] of [[-9.0, 0.4, 0.8], [-9.9, 0.1, 0.95], [-9.3, 0.3, 0.6], [-12.0, -3.9, 1.0]]) { const y = s === 0.6 ? 1.1 : 0.0; b.board('wood', x, y + s / 2, z, s * 1.15, s, s, r() * 50, { color: [0.2, 0.125, 0.07], b: 0.03 }); for (const q of [-0.36, 0.36]) b.box('metal', x + q * s, y + s / 2, z, 0.07, s + 0.03, s + 0.03, { color: BRONZE, b: 0.01, solid: false }); }
  for (let k = 0; k < 3; k++) b.add('metal', along('y', turned([[0, 0], [0.2, 0], [0.2, 1.2], [0.12, 1.42], [0.06, 1.5], [0, 1.6]], fine ? 14 : 8, 0.03)), { at: [-7.0 - k * 0.48, 0, -5.0], color: k === 1 ? ENAMEL : COPPER, kind: 0.05 });
  fan(b, GAUGE.x, GAUGE.y + GAUGE.r + 0.1, GAUGE.z - 0.1, 0, 0.5, 9);
  vial(b, GAUGE.x - 1.2, 3.2, GAUGE.z - 0.2, 2.2, 0.1, [0.09, 1.3, 0.5]);
  b.shade(2.4, fine ? 14 : 9);
  return b;
}
