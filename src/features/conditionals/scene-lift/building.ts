/* The hotel that stays still: a drowned art deco atrium of two floors around the glass shaft. The lobby below
   takes the water; the deck above is dry, warm and has the way out. Lands in the same few meshes as the river. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, sheet, tube, type RGB, type Raw } from '../scene/builder';
import { KIND } from '../scene/materials';
import { BRASS, BRONZE, COPPER, DARK, FLOOR as WHITE, GREEN, AMBER, IRON, LAMP, PAINT, PALE, STONE, TIMBER, archFrame, chevron, fan, gauge, lantern, pipe, rail, rivets, valve, vial } from '../scene/kit';
import { DECK_THICKNESS, DOOR, FLOOR, SHAFT, WHEEL } from '../physics/lift/layout';
import { CEILING, COLUMNS, DRAIN, EXIT, FLANK, LIT, PILLARS, SLAB, WALL } from './layout';
import { buildPlant } from './plant';

const FRONT: [number, number, number] = [Math.PI / 2, 0, 0];
const VELVET: RGB = [0.05, 0.125, 0.1];
/** Opening with a round head, as a path. */
function arch(o: THREE.Path, hw: number, y0: number, y1: number, rise = hw) {
  o.moveTo(-hw, y0); o.lineTo(hw, y0); o.lineTo(hw, y1 - rise);
  o.absellipse(0, y1 - rise, hw, rise, 0, Math.PI, false, 0);
  o.lineTo(-hw, y0);
  return o;
}
const extrude = (s: THREE.Shape, depth: number, curveSegments: number) => raw(new THREE.ExtrudeGeometry(s, { depth, curveSegments, bevelEnabled: false }));

/** Panel of wall between two pilasters with an arched window in it; brass lines, bars and a sunrise in the head. */
function bay(b: Builder, x: number, w: number, y0: number, y1: number, sill: number, top: number, hw: number, fine: boolean, rise = hw) {
  const seg = fine ? 14 : 7, s = new THREE.Shape();
  s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y1); s.lineTo(-w / 2, y1); s.closePath();
  s.holes.push(arch(new THREE.Path(), hw, sill, top, rise));
  b.add('stone', extrude(s, 0.5, seg), { at: [x, 0, WALL - 0.5], color: PAINT, kind: KIND.paint });
  for (const [out, inn, d, c, k] of [[0.3, 0.1, 0.12, BRONZE, 0.1], [0.1, -0.06, 0.2, BRASS, 0]] as const) {
    const f = new THREE.Shape(); arch(f, hw + out, sill - out, top + out, rise + out); f.holes.push(arch(new THREE.Path(), hw + inn, sill - inn, top + inn, rise + inn));
    b.add('metal', extrude(f, d, seg), { at: [x, 0, WALL], color: c, kind: k });
  }
  const spring = top - rise, z = WALL - 0.24, bar = (px: number, py: number, l: number, rz: number, t = 0.07) => b.box('metal', x + px, py, z, t, l, 0.1, { rot: [0, 0, rz], color: BRONZE, kind: 0.08, b: 0, solid: false });
  const n = hw > 2 ? 4 : 2;
  for (let k = 1 - n; k < n; k += 2) bar((k / n) * hw, (sill + spring) / 2, spring - sill, 0);
  for (let y = sill + 1.1; y < spring - 0.3; y += 1.25) bar(0, y, hw * 2, Math.PI / 2, 0.05);
  bar(0, spring, hw * 2, Math.PI / 2, 0.11);
  for (let k = -3; k <= 3; k++) { const a = k * 0.4, l = 1 / Math.hypot(Math.sin(a) / hw, Math.cos(a) / rise); bar((Math.sin(a) * l) / 2, spring + (Math.cos(a) * l) / 2, l, -a, 0.05); }
  b.add('metal', prism(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * hw * 0.3, Math.sin((i / 12) * Math.PI) * rise * 0.3] as const), 0.16), { at: [x, spring, WALL - 0.3], color: BRASS });
  b.box('stone', x, sill - 0.2, WALL + 0.12, hw * 2 + 0.9, 0.16, 0.42, { color: PALE, solid: false });
  if (fine) rivets(b, [x - hw - 0.2, sill + 0.1, WALL + 0.12], [x - hw - 0.2, spring, WALL + 0.12], 9, FRONT, BRASS), rivets(b, [x + hw + 0.2, sill + 0.1, WALL + 0.12], [x + hw + 0.2, spring, WALL + 0.12], 9, FRONT, BRASS);
}
/** Wall lamp: a glass tube between brass cups on a stepped plate. */
function sconce(b: Builder, x: number, y: number, z: number, group: number) {
  const n = b.bevel ? 12 : 8;
  b.box('metal', x, y - 0.15, z - 0.3, 0.42, 1.7, 0.1, { color: BRONZE, solid: false });
  b.box('metal', x, y - 0.1, z - 0.24, 0.24, 1.95, 0.1, { color: BRASS, solid: false });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS });
  b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: LAMP, kind: group });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); }
}
/** Bronze palm: ringed trunk and fronds made of folded blades. */
export function palm(b: Builder, x: number, y: number, z: number, h: number, size: number, seed: number) {
  const r = random(seed), n = b.bevel ? 9 : 6, trunk: [number, number][] = [];
  b.add('metal', lathe([[0.02, 0], [0.5, 0], [0.56, 0.1], [0.46, 0.18], [0.5, 0.62], [0.58, 0.7], [0.58, 0.78], [0.44, 0.8], [0, 0.76]], b.bevel ? 12 : 8), { at: [x, y, z], color: COPPER, kind: 0.12 });
  for (let k = 0; k <= 9; k++) { const t = k / 9, q = 0.15 - 0.05 * t; trunk.push([q + 0.035, 0.7 + (h - 0.7) * t], [q, 0.72 + (h - 0.7) * Math.min(1, t + 0.07)]); }
  b.add('metal', lathe(trunk, n), { at: [x, y, z], color: BRONZE, kind: 0.1 });
  const fronds = b.bevel ? 11 : 8, M = new THREE.Matrix4(), steps = b.bevel ? 11 : 7;
  for (let f = 0; f < fronds; f++) {
    const L = size * (0.85 + 0.3 * r()), rise = (0.2 + 0.75 * r()) * size, drop = (0.9 + 0.5 * r()) * size, g: Raw = { p: [], n: [], i: [] };
    const at = (t: number) => [L * t * (1 - 0.12 * t), rise * t * 1.4 - drop * t * t] as const;
    const blade = (a: number[], c: number[], d: number[]) => {
      const u = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), w = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]), m = u.cross(w).normalize();
      for (const s of [1, -1]) { const o = g.p.length / 3; g.p.push(...a, ...c, ...d); for (let q = 0; q < 3; q++) g.n.push(m.x * s, m.y * s, m.z * s); if (s > 0) g.i.push(o, o + 1, o + 2); else g.i.push(o, o + 2, o + 1); }
    };
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps, [x0, y0] = at(t0), [x1, y1] = at(t1), long = 0.42 * size * Math.sin(Math.PI * Math.min(1, 0.18 + t0 * 0.82)) ** 0.7, [x2, y2] = at(Math.min(1.1, t1 + 0.13));
      for (const s of [-1, 1]) blade([x0, y0, 0], [x1, y1, 0], [x2, y2 - long * 0.4, s * long]);
      blade([x0, y0 + 0.03, -0.025], [x0, y0 + 0.03, 0.025], [x1, y1 + 0.03, 0]);
    }
    M.makeRotationY((f / fronds) * 6.2832 + r() * 0.5).setPosition(x, y + h, z);
    b.add('metal', g, { matrix: M, color: f % 3 ? [0.33, 0.3, 0.13] : BRASS, kind: f % 3 ? 0.2 : 0.05 });
  }
}
function column(b: Builder, x: number, y0: number, y1: number, z: number, r: number) {
  const n = b.bevel ? 20 : 10, h = y1 - y0;
  b.box('stone', x, y0 + 0.28, z, r * 2.9, 0.56, r * 2.9, { color: STONE, b: 0.06 });
  b.add('stone', lathe([[r, 0.5], [r * 0.94, h - 0.9]], n), { at: [x, y0, z], color: DARK, kind: KIND.marble });
  for (const [y, q, t] of [[0.56, 1.24, 0.14], [0.78, 1.1, 0.07], [h - 1.1, 1.08, 0.08], [h - 0.92, 1.2, 0.14]]) b.add('metal', lathe([[r * 0.9, y], [r * q, y], [r * q, y + t], [r * 0.9, y + t]], n), { at: [x, y0, z], color: BRASS });
  b.add('metal', lathe([[r * 1.0, h - 0.8], [r * 1.15, h - 0.45], [r * 1.7, h - 0.08], [r * 1.7, h]], n), { at: [x, y0, z], color: BRONZE });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832; b.box('metal', x + Math.cos(a) * r * 1.24, y1 - 0.46, z + Math.sin(a) * r * 1.24, 0.06, 0.72, 0.06, { color: BRASS, b: 0, solid: false }); }
  b.walls.push([x - r, y0, z - r, x + r, y1, z + r]);
}
/** Lounge furniture of stepped velvet blocks with brass feet. `ry` turns it. */
function sofa(b: Builder, x: number, y: number, z: number, w: number, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), put = (name: string, dx: number, dy: number, dz: number, a: number, h: number, d: number, color: RGB, kind: number) => b.box(name, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, a, h, d, { rot: [0, ry, 0], color, kind, b: 0.06, solid: false });
  put('stone', 0, 0.3, 0, w, 0.34, 0.85, VELVET, 0.5); put('stone', 0, 0.62, -0.34, w, 0.62, 0.22, VELVET, 0.5);
  for (const k of [-1, 1]) { put('stone', k * (w / 2 + 0.06), 0.42, 0.03, 0.24, 0.56, 0.9, VELVET, 0.5); put('metal', k * (w / 2 + 0.06), 0.72, 0.03, 0.26, 0.05, 0.92, BRASS, 0); }
  put('metal', 0, 0.09, 0, w + 0.3, 0.07, 0.9, BRASS, 0);
}

/** The two side walls of the atrium. A low, wide screen looks past the ends of the back wall: there is always hotel there.
    Marble pilasters, a tall window with the light of the sea between them, and the mouldings of the front going on. */
function flanks(b: Builder, fine: boolean) {
  const S = SLAB.side, top = CEILING + 10.6, deck = FLOOR.deck, step = fine ? 2.3 : 4.6;
  // what the last pilasters leave open beside them
  b.box('stone', (-S + PILLARS[0]) / 2, CEILING / 2, WALL - 0.25, PILLARS[0] + S, CEILING, 0.5, { color: PAINT, kind: KIND.paint, solid: false });
  b.box('stone', (S + PILLARS[7]) / 2, CEILING / 2, WALL - 0.25, S - PILLARS[7], CEILING, 0.5, { color: PAINT, kind: KIND.paint, solid: false });
  for (const s of [-1, 1] as const) {
    const ry = (-s * Math.PI) / 2, x = (d: number) => s * (S - d);
    b.add('stone', sheet(-s as 1 | -1, 0, top, WALL, FLANK, s * S, step), { color: PAINT, kind: KIND.paint });
    b.walls.push([Math.min(s * S, s * (S + 0.5)), 0, WALL, Math.max(s * S, s * (S + 0.5)), CEILING, FLANK]);
    const long = (y: number, h: number, d: number, color: RGB, name = 'metal') => b.box(name, x(d / 2), y, (WALL + FLANK) / 2, d, h, FLANK - WALL, { color, kind: name === 'metal' ? 0 : KIND.marble, b: 0, solid: false });
    long(0.45, 0.9, 0.16, DARK, 'stone'); long(0.94, 0.08, 0.22, BRASS);
    long(deck - 0.2, 0.5, 0.2, DARK, 'stone'); long(deck + 0.07, 0.07, 0.3, BRASS); long(deck - 0.5, 0.12, 0.28, BRONZE);
    long(CEILING - 0.2, 0.5, 0.24, DARK, 'stone'); long(CEILING - 0.48, 0.1, 0.32, BRASS);
    for (let k = 0, z = WALL + 1.1; z < FLANK; z += 4.6, k++) {
      b.box('stone', x(0.2), CEILING / 2, z, 0.4, CEILING, 1.1, { color: DARK, kind: KIND.marble, b: 0.05, solid: false });
      for (const q of [-1, 0, 1]) for (const [y0, y1] of [[1.2, deck - 0.8], [deck + 0.5, CEILING - 0.8]]) b.box('metal', x(0.44), (y0 + y1) / 2, z + q * 0.32, 0.08, y1 - y0 - Math.abs(q) * 0.5, 0.09, { color: q ? BRONZE : BRASS, b: 0, solid: false });
      if (fine && k < 4) { fan(b, x(0.42), deck - 1.15, z, ry, 0.5, 7); fan(b, x(0.42), CEILING - 1.2, z, ry, 0.5, 7); }
      if (z + 4.6 > FLANK) break;
      for (const y of [1.3, deck + 0.75]) { // a window on each floor
        archFrame(b, x(0), y, z + 2.3, ry, 2.7, 3.55, 0.16, 0.2, BRASS);
        b.add('glow', sheet(-s as 1 | -1, y + 0.08, y + 3.4, z + 1.06, z + 3.54, s * (S - 0.03), 9), { color: [0.03, 0.125, 0.12], kind: LIT.deck });
        for (const q of [-0.62, 0, 0.62]) b.box('metal', x(0.08), y + 1.75, z + 2.3 + q, 0.1, 3.4, 0.06, { color: BRONZE, b: 0, solid: false });
        for (const q of [1.0, 2.1]) b.box('metal', x(0.08), y + q, z + 2.3, 0.1, 0.06, 2.5, { color: BRONZE, b: 0, solid: false });
      }
    }
  }
}

function shaft(b: Builder, fine: boolean) {
  const { x0, x1, z0, z1, bottom, top } = SHAFT, mid = (x0 + x1) / 2, w = x1 - x0;
  // pit
  b.box('stone', mid, bottom - 0.15, 0, w + 0.5, 0.3, 3.3, { color: STONE });
  for (const x of [x0 - 0.15, x1 + 0.15]) b.box('stone', x, bottom / 2 - 0.02, 0, 0.3, -bottom, 3.3, { color: STONE });
  b.box('stone', mid, bottom / 2 - 0.02, z1 + 0.16, w, -bottom, 0.3, { color: STONE });
  b.box('stone', mid, bottom / 2 + 0.05, z0 - 0.16, w + 0.3, -bottom + 0.2, 0.2, { color: STONE });
  // corner mains of old copper with collars, and brass hoops all the way up
  const n = fine ? 12 : 7;
  for (const x of [x0 - 0.06, x1 + 0.06]) for (const z of [z0 - 0.06, z1 + 0.06]) {
    b.add('metal', lathe([[0.13, -0.05], [0.13, top]], n), { at: [x, 0, z], color: COPPER, kind: 0.24 });
    for (let y = 0.1; y < top; y += 1.42) b.add('metal', lathe([[0.13, 0], [0.2, 0.01], [0.2, 0.1], [0.13, 0.11]], n), { at: [x, y, z], color: BRONZE, kind: 0.22 });
  }
  for (const y of [3.1, 5.4, 8.68, 10.95]) {
    for (const z of [z0 - 0.06, z1 + 0.06]) { b.box('metal', mid, y, z, w, 0.2, 0.14, { color: BRASS, solid: false }); b.box('metal', mid, y - 0.17, z, w, 0.06, 0.1, { color: BRONZE, solid: false }); }
    for (const x of [x0 - 0.06, x1 + 0.06]) b.box('metal', x, y, 0, 0.14, 0.2, z1 - z0, { color: BRASS, solid: false });
  }
  for (const z of [-1, 1]) b.box('metal', 1.45, (bottom + 9) / 2, z * 1.28, 0.09, 9 - bottom, 0.09, { color: IRON, b: 0.01, solid: false }); // guides between cabin and tank
  b.box('metal', x0 + 0.05, 4.4, -1.1, 0.06, 9.4, 0.09, { color: IRON, b: 0, solid: false }); b.box('metal', x1 - 0.05, 4.4, -1.1, 0.06, 9.4, 0.09, { color: IRON, b: 0, solid: false });
  // a portal on each floor, with a shell over it
  for (const y of [FLOOR.lobby, FLOOR.deck]) {
    const hw = DOOR.width / 2, z = DOOR.z;
    for (const s of [-1, 1]) {
      b.box('metal', s * (hw + 0.13), y + DOOR.height / 2, z + 0.06, 0.2, DOOR.height + 0.1, 0.3, { color: BRASS, solid: false });
      b.box('metal', s * (hw + 0.27), y + DOOR.height / 2 - 0.1, z + 0.06, 0.1, DOOR.height - 0.1, 0.22, { color: BRONZE, solid: false });
    }
    b.box('metal', 0, y + DOOR.height + 0.1, z + 0.08, DOOR.width + 0.9, 0.2, 0.34, { color: BRASS, solid: false });
    b.box('metal', 0, y + DOOR.height + 0.25, z + 0.06, DOOR.width + 0.5, 0.1, 0.28, { color: BRONZE, solid: false });
    fan(b, 0, y + DOOR.height + 0.3, z + 0.08, 0, y > 1 ? 0.4 : 0.62, fine ? 9 : 7);
    b.box('metal', 0, y + DOOR.height - 0.02, z, 3.3, 0.07, 0.2, { color: IRON, solid: false }); // rail of the leaves
    b.box('metal', 0, y + 0.012, z + 0.02, 2.0, 0.03, 0.36, { color: BRASS, kind: -0.2, solid: false });
  }
  // head of the shaft: beams that carry the wheel
  for (const z of [-0.42, 0.42]) {
    b.box('metal', WHEEL.x, WHEEL.y - 0.02, z, w + 0.2, 0.2, 0.13, { color: COPPER, kind: 0.12, solid: false });
    b.add('metal', lathe([[0.2, 0], [0.2, 0.08], [0.12, 0.13], [0, 0.14]], n), { at: [WHEEL.x, WHEEL.y, z + 0.05], rot: FRONT, color: BRASS });
  }
  for (const x of [x0 + 0.1, x1 - 0.1]) b.box('metal', x, 10.1, 0, 0.16, 0.26, 2.6, { color: COPPER, kind: 0.12, solid: false });
}

export function buildHotel(fine: boolean) {
  const b = new Builder(fine);
  const S = SLAB.side, deck = FLOOR.deck, under = deck - DECK_THICKNESS, x0 = SHAFT.x0 - 0.22, x1 = SHAFT.x1 + 0.22, hole = SHAFT.z1 + 0.06;
  // ---- floors, with a gap for the shaft
  const tiles = { color: WHITE, kind: KIND.floor } as const, step = fine ? 0.8 : 1.6;
  b.add('stone', sheet(2, WALL, 24, -S, x0, 0, step), tiles); b.add('stone', sheet(2, WALL, 24, x1, S, 0, step), tiles);
  b.add('stone', sheet(2, hole, 24, x0, x1, 0, step), tiles); b.add('stone', sheet(2, WALL, SHAFT.z0 - 0.1, x0, x1, 0, step), tiles);
  b.add('stone', sheet(2, WALL, SLAB.front, -S, x0, deck, step), tiles); b.add('stone', sheet(2, WALL, SLAB.front, x1, S, deck, step), tiles);
  const slab = (a: number, c: number, z0: number, z1: number) => { // body of the upper floor: coffered underside
    b.add('stone', sheet(-2, z0, z1, a, c, under, step), { color: STONE, kind: 0.5 });
    b.walls.push([a, under, z0, c, deck, z1]);
  };
  slab(-S, x0, WALL, SLAB.front); slab(x1, S, WALL, SLAB.front);
  for (const x of [x0, x1]) b.box('metal', x, deck - 0.17, -0.85, 0.08, 0.42, 4.6, { color: BRASS, solid: false });
  for (let x = -S + 0.6; x < S; x += 2.3) if (x < x0 - 0.3 || x > x1 + 0.3) b.box('stone', x, under - 0.12, 0.45, 0.24, 0.24, 7.2, { color: PAINT, kind: KIND.paint, solid: false });
  // front of the slab: stepped brass with a shell over each column
  // in front of the door the floor is glass in a thin brass frame: whoever rides behind it is never out of sight
  for (const [a, c] of [[-S, x0], [x1, S]] as const) {
    b.box('stone', (a + c) / 2, deck - 0.2, SLAB.front + 0.02, c - a, 0.5, 0.2, { color: DARK, kind: KIND.marble, solid: false });
    b.box('metal', (a + c) / 2, deck - 0.5, SLAB.front + 0.04, c - a, 0.13, 0.3, { color: BRONZE, solid: false });
  }
  for (const x of [x0, x1]) b.box('metal', x, deck - 0.22, SLAB.front + 0.06, 0.16, 0.62, 0.34, { color: BRASS, solid: false });
  b.box('metal', (x0 + x1) / 2, deck - 0.5, SLAB.front + 0.04, x1 - x0, 0.05, 0.08, { color: BRASS, b: 0, solid: false });
  for (let k = 1; k < 4; k++) b.box('metal', x0 + ((x1 - x0) * k) / 4, deck - 0.02, (hole + SLAB.front) / 2, 0.035, 0.05, SLAB.front - hole, { color: BRASS, b: 0, solid: false });
  // a slatted walk over the glass, from the door to both sides: whoever comes out steps on something, and the gaps still show the cabin
  const walk = { z0: hole + 0.03, z1: 3.42, n: fine ? 13 : 9 }, pitch = (walk.z1 - walk.z0) / walk.n;
  for (let k = 0; k < walk.n; k++) { const tone = 0.34 + ((k * 7) % 5) * 0.03; b.box('wood', (x0 + x1) / 2, deck - 0.016, walk.z0 + pitch * (k + 0.5), x1 - x0 - 0.1, 0.044, pitch * 0.7, { color: [tone, tone * 0.62, tone * 0.36], b: 0, solid: false }); }
  for (const z of [walk.z0 - 0.01, walk.z1 + 0.01]) b.box('metal', (x0 + x1) / 2, deck - 0.02, z, x1 - x0, 0.06, 0.05, { color: BRASS, b: 0, solid: false });
  for (const [a, c, t] of [[-S, x0, 0.09], [x0, x1, 0.045], [x1, S, 0.09]] as const) b.box('metal', (a + c) / 2, deck + 0.05, SLAB.front + 0.06, c - a, t, t < 0.05 ? 0.1 : 0.34, { color: BRASS, solid: false });
  for (let x = -S + 0.4; x < S; x += 0.92) if (x < x0 - 0.3 || x > x1 + 0.3) b.add('metal', chevron(0.5, 0.34, 0.09), { at: [x, deck - 0.42, SLAB.front + 0.09], color: BRONZE });
  if (fine) { rivets(b, [-15, deck - 0.5, SLAB.front + 0.2], [x0 - 0.2, deck - 0.5, SLAB.front + 0.2], 29, FRONT, BRASS); rivets(b, [x1 + 0.2, deck - 0.5, SLAB.front + 0.2], [15, deck - 0.5, SLAB.front + 0.2], 25, FRONT, BRASS); }
  // railing: open enough to see the people behind it
  const post = lathe([[0.09, 0], [0.09, 0.07], [0.04, 0.12], [0.035, 0.86], [0.07, 0.9], [0.075, 0.98], [0.03, 1.02], [0.06, 1.08], [0.055, 1.15], [0, 1.18]], fine ? 9 : 5);
  for (let x = -16.9; x <= 17; x += 2.6) b.add('metal', post, { at: [x, deck + 0.09, SLAB.front], color: BRASS });
  for (const [y, t] of [[0.95, 0.07], [0.74, 0.028], [0.2, 0.04]]) b.box('metal', 0, deck + y, SLAB.front, S * 2, t, t, { color: BRASS, b: 0.01, solid: false });
  for (let x = -16.9; x < 17; x += 2.6) for (const k of [-1, 0, 1]) { const d = k * 0.5, l = Math.hypot(0.54, d); b.box('metal', x + 1.3 + d / 2, deck + 0.47, SLAB.front, 0.022, l, 0.022, { rot: [0, 0, -Math.atan2(d, 0.54)], color: BRONZE, b: 0, solid: false }); }

  // ---- back wall: pilasters and windows on both floors
  PILLARS.forEach((x, i) => {
    const wide = i === 3 || i === 4 ? 0.9 : 1.25;
    for (const [y0, y1] of [[0, under], [deck, CEILING]]) {
      const h = y1 - y0;
      b.box('stone', x, y0 + h / 2, WALL + 0.05, wide, h, 0.5, { color: DARK, kind: KIND.marble, b: 0.05 });
      b.box('stone', x, y0 + 0.4, WALL + 0.14, wide + 0.3, 0.8, 0.66, { color: STONE, b: 0.06 });
      b.box('metal', x, y0 + 0.84, WALL + 0.14, wide + 0.2, 0.08, 0.6, { color: BRASS, solid: false });
      for (const k of [-1, 0, 1]) { const q = h - 2.5 - Math.abs(k) * 0.5; b.box('metal', x + k * wide * 0.3, y1 - 0.55 - q / 2, WALL + 0.33, 0.1, q, 0.1, { color: k ? BRONZE : BRASS, solid: false }); }
      b.box('metal', x, y1 - 0.5, WALL + 0.2, wide + 0.16, 0.12, 0.44, { color: BRASS, solid: false });
      fan(b, x, y1 - 1.15, WALL + 0.34, 0, 0.5, 7);
    }
  });
  const mid = (a: number, c: number) => [(a + c) / 2, c - a] as const;
  for (let i = 0; i + 1 < PILLARS.length; i++) {
    const [x, w] = mid(PILLARS[i], PILLARS[i + 1]);
    if (i === 3) { bay(b, x, w, 0, CEILING, 0.7, 11.1, 2.6, fine, 1.5); continue; }
    if (i === 4) b.box('stone', x, under / 2, WALL - 0.25, w, under, 0.5, { color: PAINT, kind: KIND.paint }); else bay(b, x, w, 0, under, 1.2, 4.75, 1.6, fine);
    if (i !== 4) bay(b, x, w, deck, CEILING, 6.9, 10.75, 1.6, fine);
  }
  b.walls.push([-S, 0, WALL - 0.5, x0 - 0.4, 1, WALL], [x1 + 0.5, 0, WALL - 0.5, S, 1, WALL]);
  // ceiling: stepped beams towards the camera, hanging drums of light
  b.add('stone', sheet(-2, WALL, 6, -S, S, CEILING, 1.6), { color: PAINT, kind: KIND.paint });
  for (const [y, z, h, c] of [[CEILING - 0.2, 4.2, 0.5, DARK], [CEILING + 0.25, 4.7, 0.5, PALE]] as const) b.box('stone', 0, y, z, S * 2, h, 0.6, { color: c, kind: c === DARK ? KIND.marble : 0, solid: false });
  b.box('metal', 0, CEILING - 0.46, 4.25, S * 2, 0.1, 0.7, { color: BRASS, solid: false });
  // above the beam, only seen on upright screens: a marble frieze with a great sunrise
  b.box('stone', 0, CEILING + 5.5, 4.75, S * 2, 10.2, 0.5, { color: DARK, kind: KIND.marble, solid: false });
  for (const [y, c] of [[CEILING + 0.9, BRASS], [CEILING + 1.15, BRONZE], [CEILING + 6.2, BRASS]] as const) b.box('metal', 0, y, 5.03, S * 2, 0.1, 0.12, { color: c, b: 0, solid: false });
  for (let k = -8; k <= 8; k++) { const a = k * 0.185, l = 3.9 - Math.abs(k % 2) * 0.8; b.box('metal', 0.9 + Math.sin(a) * (1.0 + l / 2), CEILING + 1.3 + Math.cos(a) * (1.0 + l / 2), 5.03, 0.13, l, 0.12, { rot: [0, 0, -a], color: k % 2 ? BRONZE : BRASS, b: 0, solid: false }); }
  fan(b, 0.9, CEILING + 1.25, 5.0, 0, 0.95, 9);
  for (const x of [-9, -6, 7.8, 10.8]) for (let k = 0; k < 4; k++) b.add('metal', chevron(1.5, 1.0, 0.16), { at: [x, CEILING + 1.5 + k * 0.85, 5.0], color: k % 2 ? BRONZE : BRASS });
  for (const x of PILLARS) b.add('stone', prism([[0, 0], [0.55, 0], [1.2, 0.9], [2.6, 1.5], [7, 1.7], [7, 2.1], [0, 2.1]], 0.4), { at: [x + 0.2, CEILING - 2.0, WALL], rot: [0, -Math.PI / 2, 0], color: PAINT, kind: KIND.paint });
  for (const x of [-9.2, 11.4]) lantern(b, x, 9.15, 1.2, 0.95);

  // ---- way out: a lit doorway with steps, a sunrise over it
  {
    const { x, y, z, w, h } = EXIT, hw = w / 2, seg = fine ? 16 : 8, back = WALL - 1.0, SAND: RGB = [0.42, 0.29, 0.15], face = new THREE.Shape();
    face.moveTo(-1.7, 0); face.lineTo(1.7, 0); face.lineTo(1.7, 5.55); face.lineTo(-1.7, 5.55); face.closePath(); face.holes.push(arch(new THREE.Path(), hw, 0.001, h, 1.0));
    b.add('stone', extrude(face, 0.3, seg), { at: [x, deck, WALL - 0.2], color: DARK, kind: KIND.marble });
    for (const s of [-1, 1]) b.box('stone', x + s * 1.85, deck + 2.77, WALL - 0.25, 0.95, 5.55, 0.5, { color: PAINT, kind: KIND.paint, solid: false });
    // behind it: a lit stairwell, steps with brass edges up to a door with a round window
    b.box('stone', x, y + 1.9, back - 0.05, w + 0.9, 3.9, 0.1, { color: SAND, kind: 0.5, solid: false });
    for (const s of [-1, 1]) b.box('stone', x + s * (hw + 0.1), y + 1.9, WALL - 0.6, 0.2, 3.9, 0.9, { color: SAND, kind: 0.5, solid: false });
    for (let k = 0; k < 5; k++) { const d = 1.0 - k * 0.17; b.box('stone', x, y + 0.09 + k * 0.18, back + d / 2, w, 0.18, d, { color: PALE, kind: 0.5, b: 0.015, solid: false }); b.box('metal', x, y + 0.165 + k * 0.18, back + d, w, 0.03, 0.03, { color: BRASS, b: 0, solid: false }); }
    const dy = y + 0.9;
    for (const s of [-1, 1]) {
      b.box('wood', x + s * 0.42, dy + 0.9, back + 0.06, 0.8, 1.8, 0.08, { color: [0.34, 0.17, 0.075], b: 0.02, solid: false });
      b.add('metal', lathe([[0.17, 0], [0.24, 0], [0.24, 0.05], [0.17, 0.05]], 14), { at: [x + s * 0.42, dy + 1.25, back + 0.1], rot: FRONT, color: BRASS });
      b.add('glow', lathe([[0.18, 0.02], [0, 0.03]], 14), { at: [x + s * 0.42, dy + 1.25, back + 0.1], rot: FRONT, color: [1.5, 0.95, 0.42], kind: LIT.exit });
      b.box('metal', x + s * 0.1, dy + 0.85, back + 0.13, 0.035, 0.6, 0.04, { color: BRASS, b: 0, solid: false });
      b.box('metal', x + s * 0.42, dy + 0.22, back + 0.11, 0.7, 0.24, 0.02, { color: BRASS, b: 0, solid: false });
      b.add('metal', tube([[x + s * (hw - 0.12), y + 0.95, WALL - 0.1], [x + s * (hw - 0.12), y + 1.85, back + 0.12]], 0.03, 4, 6), { color: BRASS });
      b.box('metal', x + s * 0.88, dy + 0.92, back + 0.09, 0.09, 1.95, 0.1, { color: BRASS, b: 0.01, solid: false });
    }
    b.box('metal', x, dy + 1.9, back + 0.09, 1.85, 0.1, 0.12, { color: BRASS, solid: false });
    for (const s of [-1, 1]) b.add('glow', lathe([[0.05, 0], [0.08, 0.06], [0.08, 0.3], [0.05, 0.36]], 8), { at: [x + s * 1.06, dy + 1.05, back + 0.14], color: [3.2, 1.5, 0.45], kind: LIT.exit });
    for (const [o, i, d, c] of [[0.42, 0.22, 0.28, BRONZE], [0.2, 0, 0.42, BRASS]] as const) { const f = new THREE.Shape(); arch(f, hw + o, 0, h + o, 1 + o); f.holes.push(arch(new THREE.Path(), hw + i, 0.001, h + i, 1 + i)); b.add('metal', extrude(f, d, seg), { at: [x, y, z], color: c }); }
    for (let k = -6; k <= 6; k++) { const a = k * 0.2; b.box('metal', x + Math.sin(a) * 1.72, y + h - 0.95 + Math.cos(a) * 1.72, z + 0.16, 0.09, 0.62 - Math.abs(k) * 0.02, 0.1, { rot: [0, 0, -a], color: k % 2 ? BRONZE : BRASS, b: 0.01, solid: false }); }
    for (const s of [-1, 1]) { b.add('glow', lathe([[0.1, 0], [0.14, 0.12], [0.14, 0.6], [0.09, 0.74]], 8), { at: [x + s * 2.15, y + 1.9, z + 0.5], color: [4.6, 2.2, 0.62], kind: LIT.exit }); b.add('metal', lathe([[0.03, -0.9], [0.05, -0.2], [0.18, -0.08], [0.2, 0]], 8), { at: [x + s * 2.15, y + 1.9, z + 0.5], color: BRASS }); b.add('metal', lathe([[0.2, 0], [0.08, 0.1], [0, 0.34]], 8), { at: [x + s * 2.15, y + 2.64, z + 0.5], color: BRASS }); }
    b.box('stone', x, deck + 0.02, z + 1.7, 2.2, 0.03, 2.6, { color: [0.12, 0.1, 0.05], kind: 0.5, b: 0, solid: false });
  }
  // ---- lamps of both floors
  for (const x of [-6.9, 8.7, -11.5]) sconce(b, x, 3.45, WALL + 0.65, LIT.lobby);
  for (const x of [-6.9, 8.9, -11.5, 13.3]) sconce(b, x, 9.15, WALL + 0.65, LIT.deck);

  // ---- columns under the slab
  for (const x of COLUMNS) { column(b, x, 0, under, 3.1, 0.42); fan(b, x, deck - 0.44, SLAB.front + 0.2, 0, 0.62, 9); }

  // ---- lobby: reception, broken grand stair, palms
  b.box('stone', -11.9, 0.62, 1.0, 3.9, 1.24, 0.9, { color: DARK, kind: KIND.marble, b: 0.05 });
  b.box('wood', -11.9, 1.3, 1.0, 4.2, 0.12, 1.15, { color: TIMBER });
  b.box('metal', -11.9, 1.2, 1.5, 4.0, 0.07, 0.07, { color: BRASS, solid: false }); b.box('metal', -11.9, 0.14, 1.48, 3.95, 0.16, 0.08, { color: BRASS, solid: false });
  for (let k = 0; k < 9; k++) b.box('metal', -13.5 + k * 0.4, 0.68, 1.47, 0.07, 0.86, 0.06, { color: k % 2 ? BRASS : BRONZE, solid: false });
  fan(b, -11.9, 0.3, 1.46, 0, 0.72, 9);
  b.add('metal', lathe([[0.14, 0], [0.16, 0.02], [0.15, 0.06], [0.08, 0.12], [0.02, 0.14], [0.02, 0.18], [0, 0.19]], 10), { at: [-10.5, 1.36, 1.2], color: BRASS, kind: -0.3 }); // desk bell
  for (const x of [-13.2, -10.9]) { b.add('metal', lathe([[0.14, 0], [0.12, 0.03], [0.025, 0.06], [0.025, 0.4]], 8), { at: [x, 1.36, 0.95], color: BRASS }); b.add('glow', lathe([[0.06, 0], [0.2, 0.02], [0.12, 0.2], [0.05, 0.24]], 9), { at: [x, 1.72, 0.95], color: [4.2, 2.0, 0.6], kind: LIT.lobby }); }
  for (let k = 0; k < 11; k++) { // the stair stops where it broke
    const x = -10.0 - k * 0.42, h = 0.33 * (k + 1), crumb = k > 8 ? 0.5 * (k - 8) : 0;
    b.box('stone', x, h / 2 + (k > 6 ? h * 0.22 : 0), -1.95 - crumb * 0.3, 0.46, k > 6 ? h * 0.56 : h, 2.1 - crumb, { color: PALE, kind: 0.5, b: 0.03 });
    b.box('metal', x + 0.21, h - 0.02, -1.95 - crumb * 0.3, 0.05, 0.06, 2.0 - crumb, { color: BRASS, b: 0, solid: false });
  }
  const climb = (z: number) => { for (let k = 0; k < 9; k += 2) b.box('metal', -10.0 - k * 0.42, 0.33 * (k + 1) + 0.45, z, 0.06, 0.95, 0.06, { color: BRASS, b: 0, solid: false }); b.add('metal', tube([[-9.8, 1.1, z], [-10.9, 1.9, z], [-12.2, 2.95, z], [-13.5, 3.96, z], [-13.9, 4.0, z + 0.15], [-14.1, 3.7, z + 0.3]], 0.05, 20, 6), { color: BRASS }); };
  climb(-0.95);
  palm(b, -8.5, 0, 3.9, 2.5, 1.35, 4); palm(b, 9.2, 0, 1.2, 2.7, 1.5, 8); palm(b, -15.9, 0, 2.0, 2.8, 1.6, 21); palm(b, 13.2, 0, 4.9, 2.4, 1.4, 33);
  sofa(b, 12.2, 0, 1.0, 2.2, -0.3);
  b.box('metal', DRAIN.x, 0.015, DRAIN.z, DRAIN.w + 0.24, 0.05, DRAIN.d + 0.24, { color: BRASS, solid: false }); // outlet of the floor
  b.box('stone', DRAIN.x, 0.03, DRAIN.z, DRAIN.w, 0.04, DRAIN.d, { color: [0.004, 0.006, 0.005], kind: 0.5, b: 0, solid: false });
  for (let k = 0; k < 11; k++) b.box('metal', DRAIN.x - DRAIN.w / 2 + 0.1 + k * 0.18, 0.06, DRAIN.z, 0.06, 0.05, DRAIN.d, { color: BRONZE, b: 0, solid: false });
  // vials and mains at the far right
  vial(b, 11.6, 1.0, -1.8, 2.5, 0.3, GREEN); vial(b, 12.5, 1.0, -1.8, 1.9, 0.3, AMBER);
  b.box('metal', 12.05, 0.5, -1.9, 2.1, 1.0, 0.9, { color: COPPER, kind: 0.12, b: 0.08 }); gauge(b, 11.7, 0.6, -1.42, 0.24, 0.7); valve(b, 12.5, 0.6, -1.3, 0.24);
  pipe(b, [[11.6, 3.6, -1.8], [11.6, 4.5, -1.8], [14.6, 4.5, -2.4], [18, 4.5, -2.4]], 0.15); pipe(b, [[-18, 4.95, -2.5], [-9, 4.95, -2.5], [-2.9, 4.95, -2.5]], 0.15, 0.2); pipe(b, [[-18, 5.25, -2.4], [-2.6, 5.25, -2.4]], 0.07, 0.1, BRONZE);

  // ---- deck: a lounge that has stayed dry
  sofa(b, -9.3, deck, -1.9, 2.4); sofa(b, 11.2, deck, -1.9, 2.4); sofa(b, -4.6, deck, -2.1, 2.0);
  b.box('stone', -9.3, deck + 0.02, -0.4, 4.0, 0.03, 2.4, { color: [0.09, 0.1, 0.055], kind: 0.5, b: 0, solid: false });
  b.box('wood', -9.3, deck + 0.44, -0.5, 1.3, 0.07, 0.7, { color: TIMBER }); b.box('metal', -9.3, deck + 0.22, -0.5, 0.9, 0.4, 0.4, { color: BRASS, solid: false });
  for (const x of [-6.0, -12.9]) { b.add('metal', lathe([[0.24, 0], [0.22, 0.05], [0.03, 0.1], [0.03, 1.5], [0.07, 1.55]], 9), { at: [x, deck, -1.9], color: BRASS }); b.add('glow', lathe([[0.16, 0], [0.34, 0.02], [0.2, 0.34], [0.1, 0.38]], 10), { at: [x, deck + 1.5, -1.9], color: [3.0, 1.55, 0.52], kind: LIT.deck }); }
  palm(b, -14.2, deck, 0.4, 2.0, 1.2, 51); palm(b, 9.6, deck, -0.2, 1.9, 1.15, 52); palm(b, -7.4, deck, 1.4, 1.5, 0.95, 54);
  rail(b, x0 - 0.05, -2.9, x0 - 0.05, -1.45, deck); rail(b, x1 + 0.05, -2.9, x1 + 0.05, -1.45, deck);

  flanks(b, fine);
  shaft(b, fine);
  buildPlant(b, fine);
  b.shade(2.2, fine ? 12 : 8);
  return b;
}
