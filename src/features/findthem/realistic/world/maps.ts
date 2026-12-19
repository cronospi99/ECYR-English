/**
 * Los cinco escenarios de Find Them! realista: parque, feria, parque de diversiones, hospital y colegio.
 * Cada uno arma su geometría con el Kit (materiales compartidos, todo fundido por material), sus obstáculos,
 * el área por donde se puede caminar, los sitios para personas quietas y los lugares que usan las preguntas.
 */
import * as T from 'three/webgpu';
import { cos, float, positionLocal, sin, time, uv, vec3 } from 'three/tsl';
import type { Action, Area } from '../crowd';
import { Batch, bar, box, curbRing, cyl, groundDisc, groundRect, local, roundBox, v3, type Kit, type Obstacle } from './kit';
import * as P from './props';
import { Trees, type TreeKind } from './trees';
import * as TX from './tex';
import type { MapSpec, Place, Spot } from './types';
import { livingRoom } from './room';

export type MapId = 'park' | 'fair' | 'amusement' | 'hospital' | 'school' | 'livingRoom';
export const MAP_ORDER: MapId[] = ['park', 'fair', 'amusement', 'hospital', 'school', 'livingRoom'];

const circleArea = (cx: number, cz: number, r: number): Area => ({
  bounds: [cx - r, cx + r, cz - r, cz + r],
  inside: (x, z) => Math.hypot(x - cx, z - cz) < r,
  sample: (R) => { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r * 0.95; return [cx + Math.cos(a) * d, cz + Math.sin(a) * d]; },
});
const rectArea = (x0: number, x1: number, z0: number, z1: number): Area => ({
  bounds: [x0, x1, z0, z1],
  inside: (x, z) => x > x0 && x < x1 && z > z0 && z < z1,
  sample: (R) => [x0 + 0.5 + R() * (x1 - x0 - 1), z0 + 0.5 + R() * (z1 - z0 - 1)],
});

const STAND: Action[] = ['phone', 'waiting', 'waving', 'lookingAround', 'laughing', 'clapping', 'stretching', 'photo', 'dancing', 'pointing', 'cheering'];
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const stand = (x: number, z: number, yaw: number, place: string | null, actions: Action[] = STAND): Spot => ({ x, z, yaw, kind: 'stand', place, actions });

interface Ctx {
  kit: Kit;
  b: Batch;
  root: T.Group;
  trees: Trees;
  obs: Obstacle[];
  spots: Spot[];
  pairs: [Spot, Spot][];
  anim: ((dt: number, t: number) => void)[];
  shadows: boolean;
}

function ctx(kit: Kit): Ctx {
  const root = new T.Group();
  return { kit, b: new Batch(kit), root, trees: new Trees(kit, kit.q), obs: [], spots: [], pairs: [], anim: [], shadows: kit.q.shadows };
}

function add(c: Ctx, built: P.Built, place: string | null = null) {
  c.obs.push(...built.obs);
  for (const s of built.seats ?? []) c.spots.push({ ...s, kind: 'seat', place });
}

function tree(c: Ctx, kind: TreeKind, x: number, z: number, s = 1) { c.obs.push(c.trees.add(kind, x, z, s, x * 1.3 + z)); }
function treeRow(c: Ctx, pts: [number, number][], kinds: TreeKind[]) { pts.forEach(([x, z], i) => tree(c, kinds[i % kinds.length], x, z, 1)); }

/** Suelo base enorme, anillo de árboles lejanos y colinas: el horizonte nunca queda vacío. */
function surroundings(c: Ctx, ground: string, ringR: number, seed: number, kinds: TreeKind[] = ['oak', 'tall', 'cypress', 'oak']) {
  c.b.add(groundRect(240, 240, 0), ground, [0, 0, 0], 0, 1, { shadow: false });
  const R = TX.rng(seed);
  const n = c.kit.q.lite ? 22 : 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.12;
    const r = ringR + R() * 9;
    c.trees.add(kinds[i % kinds.length], Math.cos(a) * r, Math.sin(a) * r, 0.9 + R() * 0.5, R() * 6);
  }
  // colinas suaves al fondo (tapan el borde del suelo)
  const hills = new T.CylinderGeometry(118, 118, 1, 96, 1, true);
  const pos = hills.attributes.position as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      pos.setY(i, 9 + Math.sin(a * 3 + seed) * 4 + Math.sin(a * 7.3) * 2.2 + Math.sin(a * 13.1) * 0.8);
    } else pos.setY(i, -0.5);
  }
  hills.computeVertexNormals();
  c.b.add(hills, c.kit.doubleSided('hedge'), [0, 0, 0], 0, 1, { shadow: false, receive: false });
}

function finish(c: Ctx, id: MapId, name: MapSpec['name'], area: Area, places: Place[], view: MapSpec['view'], sky: MapSpec['sky']): MapSpec {
  c.b.build(c.root, c.shadows);
  const t = c.trees.build(c.root);
  t.geos.forEach((g) => c.kit.ownGeo(g));
  t.mats.forEach((m) => c.kit.own(m));
  t.tex.forEach((x) => c.kit.ownTex(x));
  c.root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && m.geometry && !(m as T.InstancedMesh).isInstancedMesh) c.kit.ownGeo(m.geometry); });
  const anim = c.anim;
  return { id, name, root: c.root, obstacles: c.obs, area, spots: c.spots, pairs: c.pairs, places, view, sky, animate: (dt, tt) => anim.forEach((f) => f(dt, tt)) };
}

// ═════════════════════════════ 1. Parque ═════════════════════════════

function park(kit: Kit): MapSpec {
  const c = ctx(kit);
  const { b } = c;
  surroundings(c, 'grass', 26, 3);
  // plaza central de adoquín con bordillo y senderos
  b.add(groundDisc(11, 0.015, 96), 'pave', [0, 0, 0], 0, 1, { shadow: false });
  b.add(curbRing(11.05, 0.1, 0.22, 96), 'stone');
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const [x, z] = local(0, 0, a, 0, 14.5);
    b.add(groundRect(3.2, 7.5, 0.012), 'paveWarm', [x, 0, z], a, 1, { shadow: false });
  }
  b.add(groundDisc(4.2, 0.02, 64), 'paveGrey', [0, 0, -0.5], 0, 1, { shadow: false });
  add(c, P.fountain(b, kit, c.root, 0, -0.5, 2.3));
  // bancas mirando a la fuente
  const benchR = 6.4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.sin(a) * benchR, z = -0.5 + Math.cos(a) * benchR;
    add(c, P.bench(b, x, z, a + Math.PI), 'fountain');
  }
  // faroles y papeleras
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(c, P.lamp(b, Math.sin(a) * 9.6, -0.5 + Math.cos(a) * 9.6, a + Math.PI));
  }
  for (const [x, z] of [[4.5, 5.2], [-4.5, -6.2], [-7.4, 3.6]]) add(c, P.bin(b, x, z));
  // jardineras de flores en diagonal
  const beds: [number, number][] = [[7.2, -6.6], [-7.2, -6.6], [7.6, 5.6], [-7.6, 5.6]];
  beds.forEach(([x, z], i) => add(c, P.flowerBed(b, kit, c.root, x, z, 3.2, 1.4, Math.atan2(x, z) + Math.PI / 2, undefined, i + 1)));
  // carrito de helados con mesas
  add(c, P.iceCreamCart(b, kit, 5.2, 7.6, -0.6));
  const cloth = kit.pictureMat(P.stripeTex(kit, ['#ffffff', '#2a9d8f'], 12), { roughness: 0.75, side: T.DoubleSide });
  add(c, P.umbrellaTable(b, kit, 8.3, 9.2, cloth, 2, 0.4));
  add(c, P.umbrellaTable(b, kit, 2.2, 10.0, cloth, 2, 1.3));
  // árboles: guayacanes en la plaza (alcorques) y frondosos alrededor
  for (const [x, z, k] of [[9.5, -2.5, 'guayacanYellow'], [-9.5, -2.5, 'guayacanPink'], [-3.8, 9.8, 'guayacanYellow'], [3, -10.4, 'guayacanPink']] as const) {
    b.add(groundDisc(0.9, 0.025, 24), 'soil', [x, 0, z], 0, 1, { shadow: false });
    b.add(curbRing(0.9, 0.08, 0.14, 24), 'stone', [x, 0, z]);
    tree(c, k, x, z, 0.9);
  }
  treeRow(c, [[13.5, 6], [-13.8, 5.5], [13, -8], [-13, -8.5], [-6, 13.5], [7, -13.8], [-9, -12.5], [11.5, 11.8]], ['oak', 'tall', 'oak', 'palm']);
  // setos en las entradas
  for (const a of [Math.PI / 4, -Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4]) {
    const [x, z] = local(0, 0, a, 0, 12.8);
    add(c, P.hedge(b, x, z, 3.4, 0.9, a));
  }
  // personas de pie
  c.spots.push(
    stand(2.6, 3.4, facing(2.6, 3.4, 0, -0.5), 'fountain', ['photo', 'phone', 'waving', 'lookingAround']),
    stand(-3.4, 2.2, facing(-3.4, 2.2, 0, -0.5), 'fountain', ['photo', 'clapping', 'reading', 'laughing']),
    stand(-2.6, -4.2, 0.5, 'fountain', ['phone', 'stretching', 'dancing']),
    stand(4.1, 6.4, 2.2, 'iceCream', ['iceCream', 'waiting', 'phone', 'iceCream']),
    stand(6.3, 6.0, -1.8, 'iceCream', ['iceCream', 'coffee', 'lookingAround']),
    stand(6.0, -5.0, -0.6, 'flowers', ['photo', 'lookingAround', 'stretching']),
    stand(-6.0, -5.1, 0.6, 'flowers', ['photo', 'phone', 'waving']),
    stand(-6.6, 4.1, 2.6, 'flowers', ['dancing', 'stretching', 'waiting']),
    stand(10.5, 1.0, -1.7, null, ['phone', 'stretching', 'lookingAround']),
    stand(-10.8, 1.4, 1.6, null, ['waving', 'dancing', 'laughing']),
  );
  c.pairs.push([stand(1.2, 8.05, 0, 'iceCream'), stand(1.2, 9.12, Math.PI, 'iceCream')], [stand(-8.6, -0.4, 0.7, null), stand(-7.8, 0.4, 0.7 + Math.PI, null)]);
  return finish(c, 'park', { en: 'The park', es: 'El parque' }, circleArea(0, 0, 14.2), [
    { id: 'fountain', en: 'near the fountain', es: 'cerca de la fuente' },
    { id: 'iceCream', en: 'next to the ice cream cart', es: 'junto al carrito de helados' },
    { id: 'flowers', en: 'next to the flowers', es: 'junto a las flores' },
  ], { center: [0, 0], radius: 13.5, bounds: [-14, 14, -13, 13] }, 'day');
}

// ═════════════════════════════ 2. Feria ═════════════════════════════

function fair(kit: Kit): MapSpec {
  const c = ctx(kit);
  const { b } = c;
  surroundings(c, 'grass', 28, 9, ['tall', 'oak', 'oak', 'cypress']);
  b.add(groundRect(30, 24, 0.012), 'dirt', [0, 0, 0.5], 0, 1, { shadow: false });
  b.add(groundRect(6, 22, 0.018), 'sand', [0, 0, 0.5], 0, 1, { shadow: false });
  const stalls: [number, number, number, [string, string], string, string, string][] = [
    [-11.5, -5.5, Math.PI / 2, ['#ffffff', '#e63946'], 'FRUIT', 'fruit', 'fruit'],
    [-11.5, 0.5, Math.PI / 2, ['#ffffff', '#457b9d'], 'TOYS', 'toys', 'toys'],
    [-11.5, 6.5, Math.PI / 2, ['#ffffff', '#f4a261'], 'CANDY', 'candy', 'candy'],
    [11.5, -5.5, -Math.PI / 2, ['#ffffff', '#2a9d8f'], 'JUICE', 'fruit', 'juice'],
    [11.5, 0.5, -Math.PI / 2, ['#ffffff', '#8338ec'], 'GAMES', 'toys', 'games'],
    [11.5, 6.5, -Math.PI / 2, ['#ffffff', '#ff006e'], 'POPCORN', 'candy', 'popcorn'],
  ];
  for (const [x, z, r, col, label, goods] of stalls) add(c, P.stall(b, kit, x, z, r, col, label, goods));
  // carpa de circo al fondo
  const tentCloth = kit.pictureMat(P.stripeTex(kit, ['#d62828', '#fefae0'], 16), { roughness: 0.8, side: T.DoubleSide });
  b.add(new T.ConeGeometry(5.2, 4.2, 32, 1, true).translate(0, 2.1, 0), tentCloth, [0, 3.2, -14]);
  b.add(new T.CylinderGeometry(5.2, 5.2, 3.2, 32, 1, true).translate(0, 1.6, 0), tentCloth, [0, 0, -14]);
  b.add(cyl(0.1, 0.12, 8.2, 8), 'redPaint', [0, 0, -14]);
  b.add(new T.ConeGeometry(0.4, 0.6, 3).rotateZ(-Math.PI / 2).translate(0.3, 0, 0), kit.doubleSided('yellowPaint'), [0, 8.4, -14]);
  b.add(box(2.4, 2.6, 0.2), 'blackPlastic', [0, 0, -8.85]);
  P.sign(b, kit, 'CIRCUS', 0, -8.72, 0, 3.4, 0.7, 3.3, { bg: '#d62828', fg: '#ffe066', w: 1024, h: 210, border: '#ffe066' });
  c.obs.push({ kind: 'circle', x: 0, z: -14, r: 5.4 });
  // postes con bombillos y banderines cruzando la feria
  const poles: [number, number][] = [[-8.5, -7.5], [8.5, -7.5], [-8.5, 0], [8.5, 0], [-8.5, 7.5], [8.5, 7.5]];
  for (const [x, z] of poles) {
    b.add(cyl(0.06, 0.09, 4.6, 8), 'wood', [x, 0, z]);
    c.obs.push({ kind: 'circle', x, z, r: 0.14 });
  }
  for (let i = 0; i < 3; i++) {
    const z = -7.5 + i * 7.5;
    P.stringLights(b, [[-8.5, 4.5, z], [8.5, 4.5, z]], 0.8);
    if (i < 2) { P.stringLights(b, [[-8.5, 4.5, z], [8.5, 4.5, z + 7.5]], 1.0); P.bunting(b, kit, [8.5, 4.2, z], [-8.5, 4.2, z + 7.5], 0.9); }
  }
  // mesas de picnic y pacas de heno
  const picnic = (x: number, z: number, r: number) => {
    const P2 = (g: T.BufferGeometry, m: string, lx: number, ly: number, lz: number) => { const [wx, wz] = local(x, z, r, lx, lz); b.add(g, m, [wx, ly, wz], r); };
    P2(roundBox(2, 0.06, 0.8, 0.02), 'woodLight', 0, 0.74, 0);
    for (const s of [-0.65, 0.65]) P2(roundBox(2, 0.05, 0.3, 0.02), 'woodLight', 0, 0.44, s);
    for (const lx of [-0.8, 0.8]) { P2(box(0.07, 0.74, 0.07), 'wood', lx, 0, 0); P2(box(0.07, 0.05, 1.5), 'wood', lx, 0.38, 0); }
    c.obs.push({ kind: 'box', x, z, hx: 1.05, hz: 0.85, rot: r });
    for (const s of [-0.65, 0.65]) for (const lx of [-0.45, 0.45]) {
      const [sx, sz] = local(x, z, r, lx, s + Math.sign(s) * 0.08);
      c.spots.push({ x: sx, z: sz, yaw: r + (s > 0 ? Math.PI : 0), kind: 'seat', place: 'picnic' });
    }
  };
  picnic(-4.2, 3.2, 0.05);
  picnic(4.4, 2.6, -0.08);
  for (const [x, z, r] of [[-6, -6.6, 0.3], [6.3, -6.8, -0.2], [-3, 10.6, 1.2]]) {
    b.add(roundBox(1.2, 0.55, 0.6, 0.08), 'hay', [x, 0, z], r);
    c.obs.push({ kind: 'box', x, z, hx: 0.62, hz: 0.32, rot: r });
  }
  // carrito de globos (los globos se mecen)
  const balloons = new T.Group();
  balloons.position.set(4.2, 0, -3.2);
  const bMat = kit.own(new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.05 }));
  const bGeo = kit.ownGeo(new T.SphereGeometry(0.26, 16, 12).scale(1, 1.2, 1));
  const n = 9;
  const inst = new T.InstancedMesh(bGeo, bMat, n);
  const strings = new T.InstancedMesh(kit.ownGeo(new T.CylinderGeometry(0.004, 0.004, 1, 3).translate(0, 0.5, 0)), kit.mat('whitePaint'), n);
  const palette = [0xe63946, 0xffd166, 0x06d6a0, 0x118ab2, 0xff70a6, 0x9b5de5, 0xff9f1c, 0xe63946, 0x06d6a0];
  const tops = palette.map((_, i) => v3(Math.cos(i * 2.4) * 0.45, 2.6 + (i % 3) * 0.35, Math.sin(i * 2.4) * 0.45));
  tops.forEach((_, i) => inst.setColorAt(i, new T.Color(palette[i])));
  inst.castShadow = c.shadows;
  balloons.add(inst, strings);
  c.root.add(balloons);
  b.add(cyl(0.035, 0.035, 1.3, 6), 'iron', [4.2, 0, -3.2]);
  b.add(roundBox(0.8, 0.5, 0.5, 0.05), 'bluePaint', [4.2, 0.35, -3.2]);
  c.obs.push({ kind: 'circle', x: 4.2, z: -3.2, r: 0.5 });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3();
  const base = v3(0, 1.3, 0);
  c.anim.push((_dt, t) => {
    tops.forEach((p, i) => {
      const sway = v3(p.x + Math.sin(t * 1.1 + i) * 0.12, p.y, p.z + Math.cos(t * 0.9 + i * 1.7) * 0.12);
      m4.compose(sway, q.identity(), s.set(1, 1, 1));
      inst.setMatrixAt(i, m4);
      dir.subVectors(sway, base);
      const len = dir.length() - 0.3;
      q.setFromUnitVectors(up, dir.normalize());
      m4.compose(base, q, s.set(1, len, 1));
      strings.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    strings.instanceMatrix.needsUpdate = true;
  });
  for (const [x, z] of [[-9.8, 10.5], [9.6, 10.6], [-10, -10], [10, -10]]) add(c, P.bin(b, x, z));
  treeRow(c, [[-14.5, -9], [14.5, -9], [-15, 9], [15, 9.5], [-7, -16], [8, -16.5]], ['oak', 'guayacanYellow', 'tall', 'guayacanPink']);
  // personas frente a los puestos
  const front = (sx: number, sz: number, r: number, place: string, acts: Action[]) => { const [x, z] = local(sx, sz, r, 0.4, 1.9); c.spots.push(stand(x, z, r + Math.PI, place, acts)); };
  front(-11.5, -5.5, Math.PI / 2, 'fruit', ['waiting', 'phone', 'lookingAround']);
  front(-11.5, 0.5, Math.PI / 2, 'toys', ['clapping', 'waiting', 'laughing']);
  front(-11.5, 6.5, Math.PI / 2, 'candy', ['waiting', 'phone', 'waving']);
  front(11.5, -5.5, -Math.PI / 2, 'juice', ['phone', 'waiting', 'laughing']);
  front(11.5, 0.5, -Math.PI / 2, 'games', ['clapping', 'laughing', 'waving']);
  front(11.5, 6.5, -Math.PI / 2, 'popcorn', ['waiting', 'lookingAround', 'phone']);
  c.spots.push(
    stand(3.0, -2.2, -1.2, 'balloons', ['balloons', 'photo', 'waving', 'balloons']),
    stand(5.4, -2.0, 2.4, 'balloons', ['balloons', 'phone', 'iceCream']),
    stand(-1.5, -7.6, Math.PI, 'tent', ['photo', 'waiting', 'balloons']),
    stand(1.8, -7.7, Math.PI, 'tent', ['waving', 'dancing', 'phone']),
    stand(-1.0, 6.2, 0.4, null, ['dancing', 'clapping', 'stretching']),
    stand(1.3, 7.0, -0.6, null, ['dancing', 'laughing', 'photo']),
  );
  c.pairs.push([stand(-6.8, -2.6, 0.9, null), stand(-5.9, -2.0, 0.9 + Math.PI, null)], [stand(6.9, 9.6, -0.4, null), stand(6.5, 10.6, -0.4 + Math.PI, null)]);
  return finish(c, 'fair', { en: 'The fair', es: 'La feria' }, rectArea(-9.8, 9.8, -8.4, 12), [
    { id: 'fruit', en: 'at the fruit stand', es: 'en el puesto de frutas' },
    { id: 'toys', en: 'at the toy stand', es: 'en el puesto de juguetes' },
    { id: 'candy', en: 'at the candy stand', es: 'en el puesto de dulces' },
    { id: 'juice', en: 'at the juice stand', es: 'en el puesto de jugos' },
    { id: 'games', en: 'at the games stand', es: 'en el puesto de juegos' },
    { id: 'popcorn', en: 'at the popcorn stand', es: 'en el puesto de palomitas' },
    { id: 'balloons', en: 'near the balloons', es: 'cerca de los globos' },
    { id: 'tent', en: 'in front of the circus tent', es: 'frente a la carpa del circo' },
    { id: 'picnic', en: 'at a picnic table', es: 'en una mesa de picnic' },
  ], { center: [0, 0.5], radius: 13, bounds: [-13, 13, -12, 13] }, 'golden');
}

// ═════════════════════════════ 3. Parque de diversiones ═════════════════════════════

function amusement(kit: Kit): MapSpec {
  const c = ctx(kit);
  const { b } = c;
  surroundings(c, 'grass', 30, 17, ['oak', 'palm', 'tall', 'palm']);
  b.add(groundRect(34, 26, 0.012), 'paveWarm', [0, 0, 0], 0, 1, { shadow: false });
  // ── rueda de la fortuna ──
  const WZ = -10.5, H = 8.6, R = 7;
  const wheel = new T.Group();
  wheel.position.set(0, H, WZ);
  c.root.add(wheel);
  const wb = new Batch(kit);
  for (const zz of [-0.65, 0.65]) {
    wb.add(new T.TorusGeometry(R, 0.09, 8, 96), 'whitePaint', [0, 0, zz]);
    wb.add(new T.TorusGeometry(R * 0.55, 0.05, 6, 64), 'whitePaint', [0, 0, zz]);
  }
  const spokes = 16;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const px = Math.cos(a) * R, py = Math.sin(a) * R;
    for (const zz of [-0.65, 0.65]) wb.add(bar(v3(0, 0, zz * 0.4), v3(px, py, zz), 0.035, 5), 'whitePaint');
    wb.add(bar(v3(px, py, -0.65), v3(px, py, 0.65), 0.04, 6), 'redPaint');
    const a2 = ((i + 0.5) / spokes) * Math.PI * 2;
    for (const zz of [-0.65, 0.65]) wb.add(bar(v3(px, py, zz), v3(Math.cos(a2) * R * 0.55, Math.sin(a2) * R * 0.55, zz), 0.025, 4), 'whitePaint', [0, 0, 0], 0, 1, { shadow: false });
    if (!kit.q.lite) wb.add(new T.SphereGeometry(0.07, 8, 6), 'bulbColor', [Math.cos(a) * (R + 0.12), Math.sin(a) * (R + 0.12), 0.7], 0, 1, { shadow: false });
  }
  wb.add(new T.CylinderGeometry(0.45, 0.45, 1.9, 20).rotateX(Math.PI / 2), 'steel');
  wb.build(wheel, c.shadows);
  // patas en A y plataforma de embarque
  for (const zz of [-1.0, 1.0]) for (const sx of [-1, 1]) b.add(bar(v3(sx * 3.6, 0, WZ + zz * 1.6), v3(0, H, WZ + zz * 0.85), 0.16, 10), 'steel');
  b.add(bar(v3(-3.6, 1.2, WZ - 1.6), v3(3.6, 1.2, WZ - 1.6), 0.08, 8), 'steel');
  b.add(bar(v3(-3.6, 1.2, WZ + 1.6), v3(3.6, 1.2, WZ + 1.6), 0.08, 8), 'steel');
  b.add(roundBox(4.2, 0.45, 2.6, 0.05), 'concrete', [0, 0, WZ + 0.2]);
  for (let s = 0; s < 3; s++) b.add(box(1.6, 0.15 * (s + 1), 0.35), 'concrete', [0, 0, WZ + 1.65 + (2 - s) * 0.35]);
  c.obs.push({ kind: 'box', x: 0, z: WZ + 0.4, hx: 4.0, hz: 2.4, rot: 0 });
  P.sign(b, kit, 'FERRIS WHEEL', -5.6, WZ + 2.2, 0, 3.2, 0.6, 2.2, { bg: '#1d3557', fg: '#ffd166', w: 1024, h: 190 });
  b.add(cyl(0.06, 0.06, 2.2, 8), 'iron', [-6.9, 0, WZ + 2.15]);
  b.add(cyl(0.06, 0.06, 2.2, 8), 'iron', [-4.3, 0, WZ + 2.15]);
  c.obs.push({ kind: 'box', x: -5.6, z: WZ + 2.15, hx: 1.4, hz: 0.12, rot: 0 });
  // góndolas: 3 instancias que se reubican cada fotograma (siempre colgando derechas)
  const G = 12;
  const gondCols = [0xe63946, 0xffd166, 0x06d6a0, 0x118ab2, 0xff70a6, 0x9b5de5];
  const cabin = new T.InstancedMesh(kit.ownGeo(roundBox(1.15, 0.85, 1.0, 0.12, 2).translate(0, -1.35, 0)), kit.own(new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 })), G);
  const roofG = new T.InstancedMesh(kit.ownGeo(new T.CylinderGeometry(0.25, 0.8, 0.35, 8).translate(0, -0.55, 0)), kit.mat('whitePaint'), G);
  const hang = new T.InstancedMesh(kit.ownGeo(new T.CylinderGeometry(0.03, 0.03, 0.4, 5).translate(0, -0.2, 0)), kit.mat('steel'), G);
  for (let i = 0; i < G; i++) cabin.setColorAt(i, new T.Color(gondCols[i % gondCols.length]));
  for (const m of [cabin, roofG, hang]) { m.castShadow = c.shadows; m.frustumCulled = false; c.root.add(m); }
  const m4 = new T.Matrix4(), qI = new T.Quaternion(), one = new T.Vector3(1, 1, 1), p = new T.Vector3();
  let wheelA = 0;
  c.anim.push((dt, t) => {
    wheelA += dt * 0.12;
    wheel.rotation.z = wheelA;
    for (let i = 0; i < G; i++) {
      const a = wheelA + (i / G) * Math.PI * 2;
      const swing = Math.sin(t * 1.3 + i) * 0.04;
      p.set(Math.cos(a) * R, H + Math.sin(a) * R, WZ);
      m4.compose(p, qI.setFromAxisAngle(new T.Vector3(0, 0, 1), swing), one);
      cabin.setMatrixAt(i, m4); roofG.setMatrixAt(i, m4); hang.setMatrixAt(i, m4);
    }
    cabin.instanceMatrix.needsUpdate = roofG.instanceMatrix.needsUpdate = hang.instanceMatrix.needsUpdate = true;
  });
  // ── carrusel ──
  const CX = -8.2, CZ = 2.4, CR = 3.3;
  const carousel = new T.Group();
  carousel.position.set(CX, 0, CZ);
  c.root.add(carousel);
  const cb = new Batch(kit);
  cb.add(cyl(CR, CR, 0.38, 48), 'woodLight');
  cb.add(new T.TorusGeometry(CR, 0.06, 6, 48).rotateX(Math.PI / 2), 'yellowPaint', [0, 0.38, 0]);
  cb.add(cyl(0.6, 0.6, 3.4, 20), kit.pictureMat(P.stripeTex(kit, ['#ffd166', '#e63946'], 12), { roughness: 0.5 }), [0, 0.38, 0]);
  const roofCloth = kit.pictureMat(P.stripeTex(kit, ['#ffffff', '#e63946'], 16), { roughness: 0.7, side: T.DoubleSide });
  cb.add(new T.ConeGeometry(CR + 0.35, 1.5, 32, 1, true).translate(0, 0.75, 0), roofCloth, [0, 3.75, 0]);
  cb.add(new T.CylinderGeometry(CR + 0.35, CR + 0.35, 0.45, 32, 1, true).translate(0, -0.22, 0), roofCloth, [0, 3.75, 0]);
  cb.add(new T.SphereGeometry(0.22, 12, 8), 'yellowPaint', [0, 5.35, 0]);
  if (!kit.q.lite) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; cb.add(new T.SphereGeometry(0.06, 8, 6), 'bulb', [Math.cos(a) * (CR + 0.36), 3.45, Math.sin(a) * (CR + 0.36)], 0, 1, { shadow: false }); }
  const HN = 10;
  for (let i = 0; i < HN; i++) { const a = (i / HN) * Math.PI * 2; cb.add(cyl(0.03, 0.03, 3.4, 6), 'chrome', [Math.cos(a) * 2.4, 0.38, Math.sin(a) * 2.4]); }
  cb.build(carousel, c.shadows);
  // caballitos (instancias que suben y bajan)
  const horseGeo = kit.sharedGeo('horse', () => {
    const parts = [
      new T.CapsuleGeometry(0.2, 0.62, 4, 10).rotateZ(Math.PI / 2),
      new T.CapsuleGeometry(0.1, 0.32, 4, 8).rotateZ(-0.7).translate(0.42, 0.24, 0),
      new T.BoxGeometry(0.34, 0.15, 0.16).rotateZ(-0.35).translate(0.62, 0.44, 0),
      ...[[0.3, 0.09], [0.3, -0.09], [-0.3, 0.09], [-0.3, -0.09]].map(([x, z]) => new T.CylinderGeometry(0.045, 0.035, 0.5, 6).rotateZ(x > 0 ? 0.35 : -0.35).translate(x, -0.36, z)),
      new T.ConeGeometry(0.07, 0.5, 6).rotateZ(1.9).translate(-0.62, 0.05, 0),
    ].map((g) => g.toNonIndexed());
    for (const g of parts) g.deleteAttribute('uv');
    const merged = (BufferGeometryUtils.mergeGeometries(parts) as T.BufferGeometry);
    parts.forEach((g) => g.dispose());
    return merged.rotateY(Math.PI / 2);
  });
  const horses = new T.InstancedMesh(horseGeo, kit.flowerMat(), HN);
  const hc = [0xffffff, 0x3a2a1e, 0xd9b38c, 0xffffff, 0x6b4226];
  for (let i = 0; i < HN; i++) horses.setColorAt(i, new T.Color(hc[i % hc.length]));
  horses.castShadow = c.shadows;
  horses.frustumCulled = false;
  c.root.add(horses);
  let carA = 0;
  const hq = new T.Quaternion(), hp = new T.Vector3(), yAxis = new T.Vector3(0, 1, 0);
  c.anim.push((dt, t) => {
    carA += dt * 0.55;
    carousel.rotation.y = carA;
    for (let i = 0; i < HN; i++) {
      const a = (i / HN) * Math.PI * 2;
      const wa = a - carA; // rotación de three: x = cos·x + sin·z
      hp.set(CX + Math.cos(a) * 2.4 * Math.cos(carA) + Math.sin(a) * 2.4 * Math.sin(carA), 1.25 + Math.sin(t * 2.2 + i * 1.3) * 0.18, CZ - Math.cos(a) * 2.4 * Math.sin(carA) + Math.sin(a) * 2.4 * Math.cos(carA));
      hq.setFromAxisAngle(yAxis, carA - a);
      void wa;
      horses.setMatrixAt(i, m4.compose(hp, hq, one));
    }
    horses.instanceMatrix.needsUpdate = true;
  });
  // valla del carrusel
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
    if (i === 4) continue; // entrada
    P.fence(b, CX + Math.cos(a0) * (CR + 0.9), CZ + Math.sin(a0) * (CR + 0.9), CX + Math.cos(a1) * (CR + 0.9), CZ + Math.sin(a1) * (CR + 0.9), 0.9, 'yellowPaint');
  }
  c.obs.push({ kind: 'circle', x: CX, z: CZ, r: CR + 1.0 });
  // taquilla
  const TX0 = 8.6, TZ0 = 5.2;
  b.add(roundBox(2.2, 2.4, 1.8, 0.05), 'plasterBlue', [TX0, 0, TZ0]);
  b.add(box(1.4, 0.8, 0.05), 'glass', [TX0, 1.1, TZ0 + 0.9]);
  b.add(new T.ConeGeometry(1.8, 0.8, 4, 1).rotateY(Math.PI / 4).translate(0, 0.4, 0), 'redPaint', [TX0, 2.4, TZ0]);
  P.sign(b, kit, 'TICKETS', TX0, TZ0 + 0.93, 0, 1.6, 0.36, 2.0, { bg: '#e63946', fg: '#ffffff', w: 800, h: 180 });
  c.obs.push({ kind: 'box', x: TX0, z: TZ0, hx: 1.2, hz: 1.0, rot: 0 });
  // camión de comida
  const FX = 9.6, FZ = -3.2, FR = -Math.PI / 2;
  const fput = (g: T.BufferGeometry, m: string | T.Material, lx: number, ly: number, lz: number) => { const [x, z] = local(FX, FZ, FR, lx, lz); b.add(g, m, [x, ly, z], FR); };
  fput(roundBox(4.6, 2.3, 2.1, 0.18), 'orangePaint', 0, 0.45, 0);
  fput(box(2.4, 0.9, 0.05), 'blackPlastic', -0.4, 1.3, 1.06);
  fput(box(2.6, 0.06, 0.8), 'whitePaint', -0.4, 2.25, 1.4);
  fput(box(2.4, 0.08, 0.35), 'steel', -0.4, 1.25, 1.2);
  fput(box(1.2, 1.0, 2.0), 'glassDark', 2.0, 1.5, 0);
  for (const lx of [-1.4, 1.5]) for (const lz of [-1.0, 1.0]) fput(new T.CylinderGeometry(0.38, 0.38, 0.28, 16).rotateX(Math.PI / 2), 'rubber', lx, 0.38, lz);
  const truckSign = TX.signTexture('TACOS', { bg: '#ffd166', fg: '#9d0208', w: 800, h: 200 });
  const tm = kit.pictureMat(truckSign, { roughness: 0.5 });
  fput(new T.PlaneGeometry(2.2, 0.55), tm, -0.4, 2.7, 1.08);
  c.obs.push({ kind: 'box', x: FX, z: FZ, hx: 1.2, hz: 2.4, rot: 0 });
  // barandas de la fila y otros detalles
  P.fence(b, 2.2, -6.4, 2.2, -2.2, 1.0, 'chrome');
  P.fence(b, 3.4, -6.4, 3.4, -2.2, 1.0, 'chrome');
  c.obs.push({ kind: 'box', x: 2.2, z: -4.3, hx: 0.06, hz: 2.1, rot: 0 }, { kind: 'box', x: 3.4, z: -4.3, hx: 0.06, hz: 2.1, rot: 0 });
  for (const [x, z] of [[-3.5, 6.8], [4.2, 9.5], [-11.5, -5], [12, 9.5]]) add(c, P.lamp(b, x, z, 0.6));
  for (const [x, z, r] of [[0.5, 8.6, 0], [-3.5, -2.8, 1.2], [6, 1.2, -1.4]]) add(c, P.bench(b, x, z, r), 'bench');
  for (const [x, z] of [[-1.6, 10.3], [12.5, -8.5]]) add(c, P.bin(b, x, z));
  treeRow(c, [[-14, -9], [14.5, -9.5], [-15, 10], [15, 11], [-12.4, 11.5], [12.8, 2]], ['palm', 'palm', 'oak', 'guayacanPink']);
  c.spots.push(
    stand(-1.8, -6.6, facing(-1.8, -6.6, 0, -10), 'ferris', ['photo', 'waving', 'lookingAround']),
    stand(1.4, -6.9, facing(1.4, -6.9, 0, -10), 'ferris', ['photo', 'phone', 'clapping']),
    stand(-4.4, -6.2, 0.4, 'ferris', ['waiting', 'laughing', 'phone']),
    stand(2.8, -5.8, Math.PI, 'line', ['waiting', 'phone']),
    stand(2.8, -4.6, Math.PI, 'line', ['waiting', 'balloons', 'iceCream']),
    stand(2.8, -3.4, Math.PI, 'line', ['phone', 'waiting']),
    stand(-4.2, 3.0, facing(-4.2, 3, CX, CZ), 'carousel', ['waving', 'photo', 'clapping']),
    stand(-7.0, -2.4, facing(-7, -2.4, CX, CZ), 'carousel', ['photo', 'waving', 'laughing']),
    stand(8.4, 7.2, Math.PI, 'tickets', ['waiting', 'phone']),
    stand(7.4, -2.6, Math.PI / 2, 'tacos', ['waiting', 'phone', 'laughing']),
    stand(7.5, -4.2, Math.PI / 2, 'tacos', ['lookingAround', 'coffee']),
  );
  c.pairs.push([stand(-0.2, 3.4, 1.2, null), stand(0.7, 3.8, 1.2 + Math.PI, null)], [stand(4.8, 6.4, 0.2, 'tickets'), stand(5.0, 7.4, 0.2 + Math.PI, 'tickets')]);
  return finish(c, 'amusement', { en: 'The amusement park', es: 'El parque de diversiones' }, rectArea(-13, 13, -7.2, 11.5), [
    { id: 'ferris', en: 'near the Ferris wheel', es: 'cerca de la rueda de la fortuna' },
    { id: 'line', en: 'in the line for the Ferris wheel', es: 'en la fila de la rueda de la fortuna' },
    { id: 'carousel', en: 'next to the carousel', es: 'junto al carrusel' },
    { id: 'tickets', en: 'near the ticket booth', es: 'cerca de la taquilla' },
    { id: 'tacos', en: 'at the taco truck', es: 'en el camión de tacos' },
    { id: 'bench', en: 'on a bench', es: 'en una banca' },
  ], { center: [0, 0.5], radius: 13.5, bounds: [-13, 13, -12, 12] }, 'day');
}

// ═════════════════════════════ 4. Hospital ═════════════════════════════

function vehicle(c: Ctx, x: number, z: number, rot: number, kind: 'ambulance' | 'bus') {
  const { b, kit } = c;
  const put = (g: T.BufferGeometry, m: string | T.Material, lx: number, ly: number, lz: number, rx = 0) => { const [wx, wz] = local(x, z, rot, lx, lz); b.add(g, m, [wx, ly, wz], [rx, rot, 0]); };
  if (kind === 'ambulance') {
    put(roundBox(2.1, 2.2, 3.6, 0.15), 'whitePaint', 0, 0.45, -0.6);
    put(roundBox(2.0, 1.4, 1.6, 0.2), 'whitePaint', 0, 0.45, 1.85);
    put(box(1.9, 0.6, 0.05), 'glassDark', 0, 1.3, 2.62, -0.25);
    put(box(2.14, 0.22, 3.62), 'redPaint', 0, 1.15, -0.6);
    put(box(1.2, 0.16, 0.3), 'bulbColor', 0, 2.65, 0.9);
    for (const sx of [-1.03, 1.03]) put(box(0.04, 0.5, 1.0), 'glassDark', sx, 1.4, 1.75);
    for (const lz of [-1.6, 1.8]) for (const sx of [-0.95, 0.95]) put(new T.CylinderGeometry(0.4, 0.4, 0.3, 16).rotateZ(Math.PI / 2), 'rubber', sx, 0.4, lz);
    const cross = TX.signTexture('', { bg: '#ffffff', fg: '#ffffff', w: 256, h: 256, icon: 'cross' });
    const cm = kit.pictureMat(cross, { roughness: 0.5 });
    for (const sx of [-1.06, 1.06]) put(new T.PlaneGeometry(0.9, 0.9).rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2), cm, sx, 1.7, -0.8);
    c.obs.push({ kind: 'box', x: local(x, z, rot, 0, 0.2)[0], z: local(x, z, rot, 0, 0.2)[1], hx: 1.15, hz: 2.75, rot });
  } else {
    put(roundBox(2.5, 2.6, 10, 0.25), 'yellowPaint', 0, 0.55, 0);
    for (let i = 0; i < 6; i++) for (const sx of [-1.26, 1.26]) put(box(0.04, 0.75, 1.15), 'glassDark', sx, 2.0, -3.6 + i * 1.35);
    put(box(2.3, 0.9, 0.05), 'glassDark', 0, 2.0, 5.0, -0.1);
    put(box(2.52, 0.12, 10.02), 'blackPlastic', 0, 1.4, 0);
    put(box(2.6, 0.35, 0.3), 'blackPlastic', 0, 0.5, 5.05);
    for (const lz of [-3.3, 3.4]) for (const sx of [-1.1, 1.1]) put(new T.CylinderGeometry(0.5, 0.5, 0.35, 18).rotateZ(Math.PI / 2), 'rubber', sx, 0.5, lz);
    const sb = TX.signTexture('SCHOOL BUS', { bg: '#f2b81c', fg: '#111111', w: 1024, h: 160 });
    const sm = kit.pictureMat(sb, { roughness: 0.5 });
    put(new T.PlaneGeometry(2.1, 0.33), sm, 0, 2.85, 5.03);
    put(new T.PlaneGeometry(4, 0.6).rotateY(Math.PI / 2), sm, 1.27, 1.3, 0);
    put(new T.PlaneGeometry(4, 0.6).rotateY(-Math.PI / 2), sm, -1.27, 1.3, 0);
    c.obs.push({ kind: 'box', x, z, hx: 1.35, hz: 5.2, rot });
  }
}

function hospital(kit: Kit): MapSpec {
  const c = ctx(kit);
  const { b } = c;
  surroundings(c, 'grass', 34, 23, ['tall', 'oak', 'cypress', 'oak']);
  // calle, andenes y estacionamiento
  b.add(groundRect(80, 7, 0.01), 'asphalt', [0, 0, 14.5], 0, 1, { shadow: false });
  for (let i = -8; i <= 8; i++) b.add(box(1.8, 0.004, 0.14), 'whitePaint', [i * 4.5, 0.012, 14.5], 0, 1, { shadow: false });
  b.add(groundRect(36, 3, 0.02), 'paveGrey', [0, 0, 9.7], 0, 1, { shadow: false });
  b.add(box(80, 0.15, 0.25), 'concrete', [0, 0, 11.1], 0, 1, { shadow: false });
  b.add(groundRect(36, 14, 0.015), 'pave', [0, 0, -1], 0, 1, { shadow: false });
  b.add(groundRect(11, 8, 0.018), 'asphalt', [9.5, 0, 3.5], 0, 1, { shadow: false });
  for (let i = 0; i < 5; i++) b.add(box(0.12, 0.004, 3.6), 'whitePaint', [5 + i * 2.6, 0.022, 5.4], 0, 1, { shadow: false });
  // edificio
  const fac = P.facadeMat(kit, 41, { wall: 0xeeeae2, frame: 0x8d99ae, glass: 0x4a6d8c, lit: 0 });
  add(c, P.building(b, kit, 0, -14, 30, 9, 4, 0, fac, { floorH: 3.3, bay: 2.4 }));
  // entrada: marquesina, puertas y letrero
  b.add(box(9, 0.3, 4.2), 'whitePaint', [0, 3.3, -7.6]);
  for (const sx of [-4, 4]) { b.add(cyl(0.16, 0.16, 3.3, 14), 'steel', [sx, 0, -5.8]); c.obs.push({ kind: 'circle', x: sx, z: -5.8, r: 0.2 }); }
  b.add(box(5, 2.7, 0.08), 'glassDark', [0, 0, -9.45]);
  b.add(box(0.08, 2.7, 0.1), 'steel', [0, 0, -9.4]);
  P.sign(b, kit, 'HOSPITAL', 0, -9.35, 0, 7, 1.2, 5.2, { bg: '#ffffff', fg: '#1d4e89', w: 1200, h: 220, icon: 'cross' });
  b.add(new T.CylinderGeometry(0.01, 0.01, 0.01), 'whitePaint');
  // ambulancias
  vehicle(c, 7.2, 3.0, 0, 'ambulance');
  vehicle(c, 12.4, 3.4, 0.05, 'ambulance');
  // parada de bus en el andén
  const bx = -9, bz = 9.4;
  b.add(box(4.2, 0.1, 1.6), 'steel', [bx, 2.5, bz]);
  b.add(box(4.2, 2.3, 0.05), 'glass', [bx, 0.15, bz - 0.75], 0, 1, { shadow: false });
  for (const sx of [-2, 2]) b.add(cyl(0.05, 0.05, 2.5, 8), 'steel', [bx + sx, 0, bz - 0.7]);
  P.sign(b, kit, 'BUS', bx + 2.6, bz - 0.4, 0, 0.8, 0.8, 2.4, { bg: '#1d4e89', fg: '#ffffff', w: 256, h: 256 });
  b.add(cyl(0.04, 0.04, 2.4, 6), 'steel', [bx + 2.6, 0, bz - 0.45]);
  add(c, P.bench(b, bx, bz - 0.35, 0, 2.6), 'busStop');
  c.obs.push({ kind: 'box', x: bx, z: bz - 0.75, hx: 2.1, hz: 0.06, rot: 0 }, { kind: 'circle', x: bx + 2.6, z: bz - 0.45, r: 0.1 });
  // jardín con setos, bancas y árboles
  for (const [x, z, w, d] of [[-9, -4.6, 9, 0.8], [-13.3, -1.8, 0.8, 4.8], [-4.7, -1.8, 0.8, 4.8]]) add(c, P.hedge(b, x, z, w, d, 0, 0.8));
  b.add(groundRect(7.8, 4.4, 0.02), 'grass', [-9, 0, -1.6], 0, 1, { shadow: false });
  add(c, P.bench(b, -10.6, -3.3, 0), 'garden');
  add(c, P.bench(b, -7.4, -3.3, 0), 'garden');
  tree(c, 'guayacanYellow', -9, -1.2, 0.85);
  add(c, P.flowerBed(b, kit, c.root, -2.2, -6.6, 2.4, 1.0, 0, [0xffffff, 0xff70a6, 0xffd166], 4));
  add(c, P.flowerBed(b, kit, c.root, 2.2, -6.6, 2.4, 1.0, 0, [0xffffff, 0xff70a6, 0xffd166], 5));
  for (const x of [-15, -5, 5, 15]) add(c, P.lamp(b, x, 8.4, 0));
  for (const [x, z] of [[-3, 8.6], [3.4, -5.2]]) add(c, P.bin(b, x, z));
  for (const x of [-12.5, -6, 1.8, 16]) tree(c, 'oak', x, 10.2, 0.9);
  treeRow(c, [[17, -6], [-17, -6], [17.5, 1], [-17.5, 4]], ['tall', 'cypress']);
  // edificios de fondo al otro lado de la calle
  const fac2 = P.facadeMat(kit, 42, { wall: 0xd9b99b, frame: 0x6c584c, glass: 0x34495e, lit: 0 });
  add(c, P.building(b, kit, -16, 24, 12, 8, 3, Math.PI, fac2));
  add(c, P.building(b, kit, 14, 24, 14, 8, 5, Math.PI, fac));
  c.spots.push(
    stand(-1.6, -5.2, 0.2, 'entrance', ['waiting', 'phone', 'coffee']),
    stand(1.9, -5.0, -0.3, 'entrance', ['phone', 'waiting', 'waving']),
    stand(-3.4, -3.4, 2.6, 'entrance', ['stretching', 'phone', 'lookingAround']),
    stand(5.2, 2.0, Math.PI / 2, 'ambulance', ['phone', 'waiting', 'lookingAround']),
    stand(9.9, 6.6, Math.PI, 'ambulance', ['waving', 'phone', 'photo']),
    stand(-10.8, 8.6, Math.PI, 'busStop', ['waiting', 'phone', 'reading', 'coffee']),
    stand(-6.5, 8.6, -Math.PI / 2, 'busStop', ['waiting', 'phone', 'reading']),
    stand(-11.2, -1.0, 2.2, 'garden', ['stretching', 'photo', 'lookingAround']),
    stand(-6.9, -0.8, -2.0, 'garden', ['phone', 'laughing', 'stretching']),
    stand(13.5, -3.4, -1.0, null, ['phone', 'stretching', 'waving']),
  );
  c.pairs.push([stand(3.4, -2.6, -0.9, 'entrance'), stand(2.6, -2.1, -0.9 + Math.PI, 'entrance')], [stand(-1.8, 6.4, 0.5, null), stand(-1.3, 7.3, 0.5 + Math.PI, null)]);
  return finish(c, 'hospital', { en: 'The hospital', es: 'El hospital' }, rectArea(-14.8, 15, -8.6, 10.6), [
    { id: 'entrance', en: 'near the hospital entrance', es: 'cerca de la entrada del hospital' },
    { id: 'ambulance', en: 'next to the ambulance', es: 'junto a la ambulancia' },
    { id: 'busStop', en: 'at the bus stop', es: 'en la parada de bus' },
    { id: 'garden', en: 'in the garden', es: 'en el jardín' },
  ], { center: [0, 1], radius: 13.5, bounds: [-14, 14, -11, 13] }, 'day');
}

// ═════════════════════════════ 5. Colegio ═════════════════════════════

function school(kit: Kit): MapSpec {
  const c = ctx(kit);
  const { b } = c;
  surroundings(c, 'grass', 32, 31, ['oak', 'guayacanYellow', 'tall', 'oak']);
  b.add(groundRect(34, 22, 0.012), 'concrete', [0, 0, 0], 0, 1, { shadow: false });
  // edificio de ladrillo
  const fac = P.facadeMat(kit, 51, { wall: 0x9c4a32, frame: 0xf2efe6, glass: 0x3a5a78, lit: 0, brickWall: true });
  add(c, P.building(b, kit, 0, -14, 28, 8, 2, 0, fac, { floorH: 3.5, bay: 2.3, trim: 'stone' }));
  b.add(box(4.6, 0.25, 2.6), 'stone', [0, 3.0, -9.0]);
  for (const sx of [-2, 2]) { b.add(cyl(0.18, 0.2, 3.0, 14), 'stone', [sx, 0, -7.9]); c.obs.push({ kind: 'circle', x: sx, z: -7.9, r: 0.22 }); }
  b.add(box(2.6, 2.6, 0.08), 'woodLight', [0, 0, -9.95]);
  for (let s = 0; s < 3; s++) b.add(box(5, 0.14 * (s + 1), 0.45), 'stone', [0, 0, -9.4 + (2 - s) * 0.45 - 0.9]);
  c.obs.push({ kind: 'box', x: 0, z: -9.3, hx: 2.6, hz: 0.75, rot: 0 });
  P.sign(b, kit, 'SCHOOL', 0, -9.92, 0, 6, 1.0, 4.2, { bg: '#1d3557', fg: '#ffffff', w: 1100, h: 200 });
  // asta con bandera ondeando (vértices movidos en la GPU)
  b.add(cyl(0.06, 0.09, 9, 10), 'steel', [-7, 0, -7.5]);
  b.add(cyl(0.6, 0.7, 0.4, 16), 'stone', [-7, 0, -7.5]);
  c.obs.push({ kind: 'circle', x: -7, z: -7.5, r: 0.75 });
  const flagTex = kit.ownTex(flagTexture());
  const flagMat = kit.own(new T.MeshStandardNodeMaterial({ map: flagTex, side: T.DoubleSide, roughness: 0.8 }));
  const u = uv().x;
  const wave = sin(u.mul(9).sub(time.mul(5))).mul(u).mul(0.22);
  flagMat.positionNode = positionLocal.add(vec3(float(0), cos(u.mul(7).sub(time.mul(5))).mul(u).mul(0.08), wave));
  const flag = new T.Mesh(kit.ownGeo(new T.PlaneGeometry(2.4, 1.6, 24, 8).translate(1.2, -0.8, 0)), flagMat);
  flag.position.set(-6.95, 8.9, -7.5);
  flag.castShadow = c.shadows;
  c.root.add(flag);
  // patio de juegos: suelo de caucho, rodadero y columpios
  b.add(groundRect(10, 8, 0.02), 'rubberFloor', [-9.5, 0, 3.2], 0, 1, { shadow: false });
  b.add(curbRing(0.01, 0.01, 0.01, 4), 'stone', [0, -1, 0]);
  // rodadero
  const SX = -11.6, SZ = 1.6;
  b.add(box(1.4, 0.1, 1.4), 'woodLight', [SX, 1.9, SZ]);
  for (const [lx, lz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) b.add(cyl(0.06, 0.06, 2.9, 8), 'redPaint', [SX + lx, 0, SZ + lz]);
  b.add(new T.ConeGeometry(1.15, 0.9, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0), 'bluePaint', [SX, 2.9, SZ]);
  const chute = new T.PlaneGeometry(0.75, 3.4, 1, 12);
  const cp = chute.attributes.position as T.BufferAttribute;
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); const t = (y + 1.7) / 3.4; cp.setXYZ(i, cp.getX(i), 1.95 * t * t * (3 - 2 * t) * 0.98 + 0.1, (1 - t) * 3.0); }
  chute.computeVertexNormals();
  b.add(chute, kit.doubleSided('yellowPaint'), [SX, 0, SZ + 0.7]);
  for (let k = 0; k < 5; k++) b.add(box(0.7, 0.05, 0.08), 'steel', [SX, 0.35 + k * 0.38, SZ - 0.95 - k * 0.12], [0.3, 0, 0]);
  b.add(bar(v3(SX - 0.35, 0, SZ - 0.9), v3(SX - 0.35, 1.95, SZ - 1.45), 0.03, 6), 'steel');
  b.add(bar(v3(SX + 0.35, 0, SZ - 0.9), v3(SX + 0.35, 1.95, SZ - 1.45), 0.03, 6), 'steel');
  c.obs.push({ kind: 'box', x: SX, z: SZ + 1.6, hx: 0.85, hz: 3.0, rot: 0 });
  // columpios (las sillas se mecen)
  const WX = -7.0, WZ0 = 5.0;
  for (const sx of [-1.8, 1.8]) {
    b.add(bar(v3(WX + sx, 0, WZ0 - 0.9), v3(WX + sx, 2.6, WZ0), 0.06, 8), 'greenPaint');
    b.add(bar(v3(WX + sx, 0, WZ0 + 0.9), v3(WX + sx, 2.6, WZ0), 0.06, 8), 'greenPaint');
  }
  b.add(bar(v3(WX - 1.9, 2.6, WZ0), v3(WX + 1.9, 2.6, WZ0), 0.06, 8), 'greenPaint');
  const swings: T.Group[] = [];
  for (const sx of [-0.8, 0.8]) {
    const g = new T.Group();
    g.position.set(WX + sx, 2.6, WZ0);
    const sb = new Batch(kit);
    for (const cx of [-0.22, 0.22]) sb.add(cyl(0.012, 0.012, 2.0, 4).translate(0, -2.0, 0), 'chrome', [cx, 0, 0]);
    sb.add(roundBox(0.55, 0.05, 0.22, 0.02), 'rubber', [0, -2.05, 0]);
    sb.build(g, c.shadows);
    c.root.add(g);
    swings.push(g);
  }
  c.anim.push((_dt, t) => { swings.forEach((g, i) => { g.rotation.x = Math.sin(t * 1.9 + i * 1.4) * 0.35; }); });
  c.obs.push({ kind: 'box', x: WX, z: WZ0, hx: 2.0, hz: 1.0, rot: 0 });
  // cancha de baloncesto con líneas y aros
  const CX = 7.5, CZ = 2.0;
  b.add(groundRect(12, 7.5, 0.022), 'courtGreen', [CX, 0, CZ], 0, 1, { shadow: false });
  const line = (x0: number, z0: number, x1: number, z1: number) => b.add(bar(v3(x0, 0.03, z0), v3(x1, 0.03, z1), 0.04, 3), 'whitePaint', [0, 0, 0], 0, 1, { shadow: false, receive: true });
  line(CX - 6, CZ - 3.75, CX + 6, CZ - 3.75); line(CX - 6, CZ + 3.75, CX + 6, CZ + 3.75);
  line(CX - 6, CZ - 3.75, CX - 6, CZ + 3.75); line(CX + 6, CZ - 3.75, CX + 6, CZ + 3.75); line(CX, CZ - 3.75, CX, CZ + 3.75);
  b.add(new T.RingGeometry(1.0, 1.08, 40).rotateX(-Math.PI / 2), 'whitePaint', [CX, 0.03, CZ], 0, 1, { shadow: false });
  for (const sx of [-1, 1]) {
    const hx = CX + sx * 6.6;
    b.add(cyl(0.08, 0.1, 3.4, 10), 'iron', [hx, 0, CZ]);
    b.add(bar(v3(hx, 3.2, CZ), v3(hx - sx * 0.6, 3.2, CZ), 0.05, 6), 'iron');
    b.add(box(0.06, 1.05, 1.8), 'whitePaint', [hx - sx * 0.62, 2.75, CZ]);
    b.add(new T.TorusGeometry(0.23, 0.02, 6, 20).rotateX(Math.PI / 2), 'orangePaint', [hx - sx * 0.9, 3.05, CZ]);
    c.obs.push({ kind: 'circle', x: hx, z: CZ, r: 0.15 });
  }
  // bus escolar en la calle del frente
  b.add(groundRect(80, 6.5, 0.008), 'asphalt', [0, 0, 14.5], 0, 1, { shadow: false });
  vehicle(c, 4, 13.2, Math.PI / 2, 'bus');
  // reja del colegio con entrada
  P.fence(b, -17, 10.8, -2.2, 10.8, 1.6, 'greenPaint');
  P.fence(b, 2.2, 10.8, 17, 10.8, 1.6, 'greenPaint');
  for (const [x, z] of [[-12, 8.8], [12.5, 8.6], [-1.2, -5.6]]) add(c, P.bench(b, x, z, Math.PI), 'bench');
  for (const [x, z] of [[-15.5, -3], [15.5, -3], [-15.5, 7.5], [15.5, 7.5]]) tree(c, 'oak', x, z, 0.95);
  tree(c, 'guayacanPink', 12.6, -6.8, 0.9);
  tree(c, 'guayacanYellow', -13.2, -6.6, 0.9);
  for (const [x, z] of [[-2.6, 9.6], [9.5, -6.5]]) add(c, P.bin(b, x, z));
  for (const x of [-16, -6, 6, 16]) add(c, P.lamp(b, x, 9.6, Math.PI));
  c.spots.push(
    stand(-10.0, 3.0, -1.6, 'slide', ['waving', 'laughing', 'clapping']),
    stand(-12.8, 4.2, 0.5, 'slide', ['waiting', 'lookingAround', 'stretching']),
    stand(-7.0, 7.0, Math.PI, 'swings', ['clapping', 'waving', 'photo', 'iceCream']),
    stand(-4.4, 4.2, -1.5, 'swings', ['phone', 'waiting', 'laughing']),
    stand(3.2, 4.4, 1.3, 'court', ['clapping', 'stretching', 'waving']),
    stand(9.0, 0.4, -0.3, 'court', ['dancing', 'stretching', 'laughing']),
    stand(11.6, 3.6, -1.6, 'court', ['clapping', 'stretching', 'waiting']),
    stand(-5.6, -6.2, facing(-5.6, -6.2, -7, -7.5), 'flag', ['photo', 'lookingAround', 'waving']),
    stand(-8.4, -5.9, 2.5, 'flag', ['phone', 'reading', 'stretching']),
    stand(1.4, 10.0, Math.PI, 'bus', ['waving', 'waiting', 'phone']),
    stand(6.6, 10.1, Math.PI, 'bus', ['waiting', 'lookingAround', 'waving']),
    stand(2.2, -6.8, 0.2, 'door', ['phone', 'reading', 'coffee']),
  );
  c.pairs.push([stand(-2.2, 1.2, 1.1, null), stand(-1.3, 1.7, 1.1 + Math.PI, null)], [stand(4.0, 7.8, -0.2, null), stand(3.8, 8.8, -0.2 + Math.PI, null)]);
  return finish(c, 'school', { en: 'The school', es: 'El colegio' }, rectArea(-16, 16, -8.4, 10.3), [
    { id: 'slide', en: 'next to the slide', es: 'junto al rodadero' },
    { id: 'swings', en: 'near the swings', es: 'cerca de los columpios' },
    { id: 'court', en: 'on the basketball court', es: 'en la cancha de baloncesto' },
    { id: 'flag', en: 'near the flag', es: 'cerca de la bandera' },
    { id: 'bus', en: 'next to the school bus', es: 'junto al bus escolar' },
    { id: 'door', en: 'near the school door', es: 'cerca de la puerta del colegio' },
    { id: 'bench', en: 'on a bench', es: 'en una banca' },
  ], { center: [0, 1], radius: 14, bounds: [-15, 15, -11, 13] }, 'day');
}

/** Bandera escolar sencilla (inventada: franjas y estrella; no es la de ningún país). */
function flagTexture(): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 384; cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#1d3557'; g.fillRect(0, 0, 384, 256);
  g.fillStyle = '#f1faee'; g.fillRect(0, 96, 384, 64);
  g.fillStyle = '#e9c46a';
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 52; g.lineTo(90 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
  g.fill();
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export function buildMap(id: MapId, kit: Kit): MapSpec {
  switch (id) {
    case 'park': return park(kit);
    case 'fair': return fair(kit);
    case 'amusement': return amusement(kit);
    case 'hospital': return hospital(kit);
    case 'livingRoom': return livingRoom(kit);
    default: return school(kit);
  }
}
