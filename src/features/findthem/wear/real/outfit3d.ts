/**
 * Wear Them! realista: de los rasgos de vestir (Traits, los mismos de wearData) a prendas 3D sobre un
 * personaje Rocketbox. Solo geometría y descripción de la tela; los materiales los pone stage.ts.
 *
 * Cada prenda tiene una clave estable (`top:tshirt`, `hat:beanie`…) y un color: la escena compara listas y
 * solo crea o quita lo que cambia. Las geometrías se guardan por personaje (se reutilizan entre rondas).
 */
import * as T from 'three';
import type { Traits, WearColor } from '../../traits';
import {
  Z, clearOver, relaxEdge, skinnedFromBody, trimHidden, beanie, cap, mitten, scarf, collar, edgeRib, lathe, merge, radialProfile, rigid, ring, roundedBox, section, shell, skirt, tube,
  type BodyIndex, type Constraint,
} from '@/lib/characters/garments';

export type Fabric =
  | 'cotton' | 'knit' | 'denim' | 'twill' | 'wool' | 'nylon' | 'rain' | 'leather' | 'suede'
  | 'sneaker' | 'sole' | 'boot' | 'fur' | 'straw' | 'gold' | 'silver' | 'plastic' | 'lens' | 'glass' | 'skin' | 'silk' | 'canvas' | 'rubber';

/** Detalles que el material dibuja (botonera, cremallera, acolchado, puños de canalé, costuras de jean…). */
export interface Detail { placket?: boolean; zipper?: boolean; quilt?: boolean; rib?: boolean; pocket?: boolean; jeans?: boolean; buttons?: boolean; snaps?: boolean; furTop?: number; stripe?: boolean; /** canalé por todo el gorro: centro (x, z) de la cabeza */ ribAll?: [number, number] }

export interface Part {
  geo: T.BufferGeometry;
  fabric: Fabric;
  color: number;
  detail?: Detail;
  /** Pieza colgada de la mano derecha (bolso, paraguas): sin piel, se coloca cada fotograma. */
  hang?: boolean;
  /** Orden de dibujo dentro de la prenda (las lentes, al final). */
  order?: number;
}
export interface Garment { key: string; slot: string; color: string; parts: Part[] }

/** Tonos de tela reales (más sobrios que la paleta de dibujo). */
export const FABRIC_HEX: Record<WearColor | 'khaki', number> = {
  red: 0xb3262e, orange: 0xd8681f, yellow: 0xe8b51f, green: 0x2f7a46, blue: 0x2c5fa8, purple: 0x6a3d8f, pink: 0xe48aa6,
  white: 0xefede7, black: 0x1d1e22, brown: 0x6b4528, grey: 0x85898e, navy: 0x1f2a44, beige: 0xcdb894, khaki: 0xb3a079,
};
const hex = (c: string | null | undefined, d = 0x888888) => (c && c in FABRIC_HEX ? FABRIC_HEX[c as keyof typeof FABRIC_HEX] : d);

/**
 * Caché de piezas por personaje. Cada entrada es una geometría o un grupo de ellas (objeto o lista: gafas =
 * montura + lentes, collar = cadena + dije…): `disposeBody` recorre los grupos, no solo geometrías sueltas.
 */
type Cached = T.BufferGeometry | null | readonly Cached[] | { readonly [k: string]: Cached };
const caches = new WeakMap<BodyIndex, Map<string, Cached>>();
/** Pieza guardada por personaje (clave sin color: el color va en el material). */
function geo<V extends Cached>(body: BodyIndex, key: string, make: () => V): V | null {
  let c = caches.get(body);
  if (!c) { c = new Map(); caches.set(body, c); }
  if (!c.has(key)) c.set(key, make());
  return (c.get(key) ?? null) as V | null;
}
const gids = new WeakMap<T.BufferGeometry, number>();
let gidN = 0;
const gid = (g: T.BufferGeometry) => { let k = gids.get(g); if (k === undefined) gids.set(g, (k = ++gidN)); return k; };
/** Todas las geometrías de una entrada de la caché (sin repetir: una pieza recortada comparte atributos). */
function collect(v: Cached | undefined, out: Set<T.BufferGeometry>) {
  if (!v) return;
  if ((v as T.BufferGeometry).isBufferGeometry) { out.add(v as T.BufferGeometry); return; }
  if (Array.isArray(v)) { for (const x of v) collect(x, out); return; }
  if (typeof v === 'object') for (const x of Object.values(v)) collect(x as Cached, out);
}
/** Libera las geometrías de un personaje (al cerrar el juego). Cada una una sola vez y sin lanzar. */
export function disposeBody(body: BodyIndex) {
  const c = caches.get(body);
  if (!c) return;
  caches.delete(body);
  const all = new Set<T.BufferGeometry>();
  for (const v of c.values()) collect(v, all);
  for (const g of all) {
    try { g.dispose(); } catch (e) { console.warn('[wear] dispose', e); }
  }
}

const edgeFlare = (base: number, flare: number, width: number) => (_: unknown, edge: number) => base + flare * Math.max(0, 1 - edge / width);

// ───────────────────────────── prendas ─────────────────────────────

/** Bajo de las prendas de arriba: a la altura de la cadera, nunca por debajo de la entrepierna (si no, se mete entre las piernas). */
const hem = (m: BodyIndex['marks'], dy = 0) => m.hipY + 0.012 + dy;
type Off = number | ((v: Parameters<Constraint>[0], e: number) => number);
/**
 * Tronco de una prenda: malla subdividida, la tela cae recta desde el pecho (no se mete en la cintura) y se
 * suaviza (no marca pectorales ni ombligo). `fit`: cuánto se estrecha hacia abajo (0 = cae recta).
 */
function torso(body: BodyIndex, key: string, keep: Constraint[], offset: Off, thick: number, o: { fit?: number; smooth?: number; gap?: number; layer?: number } = {}) {
  const m = body.marks;
  // por fuera del pantalón: bajo la cintura la prenda se separa un poco más (va suelta, no metida)
  const layer = o.layer ?? 0.01;
  const off: Off = (v, e) => {
    const b = typeof offset === 'number' ? offset : offset(v, e);
    const k = Math.min(1, Math.max(0, (m.waistY + 0.04 - v.p.y) / 0.07));
    return b + layer * k * k * (3 - 2 * k);
  };
  return geo(body, key, () => shell(body, {
    keep, offset: off, thick, subdiv: true, smooth: o.smooth ?? 12, minGap: o.gap ?? 0.004,
    // pecho y espalda sin los relieves del bañador; brazos, caderas y nalgas se quedan como son
    base: {
      passes: 25,
      where: (v) => Math.min((-v.arm - 0.5) * 2, v.n.z < -0.2 ? (m.chestY + 0.03 - v.p.y) / 0.03 : 1),
      hold: (v) => (v.p.y < m.waistY + 0.04 ? 0.004 : Infinity),
    },
    drape: { kind: 'torso', from: Math.min(m.arm.L[0]!.y, m.arm.R[0]!.y) - 0.05, slope: o.fit ?? 0.1, fromFront: m.neckY - 0.07 },
  }));
}
/** Pantalón: perneras que caen rectas desde la rodilla. */
function legs(body: BodyIndex, key: string, keep: Constraint[], offset: Off, thick: number, o: { fit?: number; smooth?: number } = {}) {
  const m = body.marks;
  return geo(body, key, () => shell(body, {
    keep, offset, thick, subdiv: true, smooth: o.smooth ?? 5, minGap: 0.003,
    drape: { kind: 'legs', from: m.kneeY + 0.06, slope: o.fit ?? 0.04 },
  }));
}

function topParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  const c = hex(t.topColor, 0xefede7);
  const parts: Part[] = [];
  // bajo un abrigo la manga larga acaba antes que la del abrigo (si no, el puño asoma por la muñeca)
  const cuff = (a: number) => (t.outer ? Math.min(a, 1.86) : a), uo = t.outer ? '-u' : '';
  switch (t.top) {
    case 'tshirt': {
      if (t.sleeveless) {
        const g = torso(body, 'tank', [Z.neckline(m, 0.02, 0.07, 0.09), Z.above(hem(m)), Z.armUpTo(-0.62)], 0.0075, 0.003);
        if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { rib: true } });
      } else {
        const g = torso(body, 'tshirt', [Z.neckline(m, 0.012, 0.045), Z.above(hem(m)), Z.armUpTo(0.42)], edgeFlare(0.0075, 0.0025, 0.03), 0.0035);
        if (g) parts.push({ geo: g, fabric: 'cotton', color: c });
        const nb = g && geo(body, 'tshirt-neck', () => edgeRib(body, g, { pick: 'top', tube: 0.0042 }));
        if (nb) parts.push({ geo: nb, fabric: 'cotton', color: c, detail: { rib: true } });
      }
      break;
    }
    case 'shirt': {
      const g = torso(body, `shirt${uo}`, [Z.neckline(m, 0.006, 0.02), Z.above(hem(m, -0.01)), Z.armUpTo(cuff(1.96))], edgeFlare(0.0085, 0.002, 0.04), 0.003);
      if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { placket: true, buttons: true } });
      const cl = geo(body, 'shirt-collar', () => collar(body, { y: m.neckY - 0.02, height: 0.045, ease: 0.011, open: 0.38, flare: 0.25, bones: [['Spine2', 0.45], ['Neck', 0.55]] }));
      if (cl) parts.push({ geo: cl, fabric: 'cotton', color: c });
      break;
    }
    case 'sweater': {
      const g = torso(body, `sweater${uo}`, [Z.neckline(m, 0.01, 0.03), Z.above(hem(m, 0.005)), Z.armUpTo(cuff(1.95))], (_, e) => (e < 0.045 ? 0.0095 : 0.0125), 0.004);
      if (g) parts.push({ geo: g, fabric: 'knit', color: c, detail: { rib: true } });
      const nb = geo(body, 'sweater-neck', () => ring(body, { y: m.neckY - 0.012, tube: 0.007, ease: 0.009, frontDrop: 0.025, neck: 0.1, bones: [['Spine2', 0.6], ['Neck', 0.4]] }));
      if (nb) parts.push({ geo: nb, fabric: 'knit', color: c, detail: { rib: true } });
      break;
    }
    case 'hoodie': {
      const g = torso(body, `hoodie${uo}`, [Z.neckline(m, 0.012, 0.04), Z.above(hem(m)), Z.armUpTo(cuff(1.95))], (_, e) => (e < 0.05 ? 0.011 : 0.0145), 0.0045);
      if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { rib: true, pocket: true } });
      parts.push(...hoodParts(body, 'hoodie', c, 'cotton'));
      break;
    }
    case 'jacket': {
      const g = torso(body, `jacket${uo}`, [Z.neckline(m, 0.0, 0.012), Z.above(hem(m, 0.01)), Z.armUpTo(cuff(1.96))], edgeFlare(0.015, 0.003, 0.03), 0.005);
      if (g) parts.push({ geo: g, fabric: 'twill', color: c, detail: { zipper: true } });
      const cl = geo(body, 'jacket-collar', () => collar(body, { y: m.neckY - 0.022, height: 0.05, ease: 0.018, open: 0.3, flare: 0.3, bones: [['Spine2', 0.5], ['Neck', 0.5]] }));
      if (cl) parts.push({ geo: cl, fabric: 'twill', color: c });
      break;
    }
    case 'dress': {
      const g = torso(body, 'dress-top', [Z.neckline(m, 0.015, 0.06, 0.08), Z.above(m.waistY - 0.015), Z.armUpTo(0.3)], edgeFlare(0.0075, 0.003, 0.03), 0.003);
      if (g) parts.push({ geo: g, fabric: 'silk', color: c });
      const sk = geo(body, 'dress-skirt', () => skirt(body, { top: m.waistY, bottom: m.kneeY + 0.04, ease: 0.012, flare: 0.42, folds: 0.045, foldCount: 11, thick: 0.004 }));
      if (sk) parts.push({ geo: sk, fabric: 'silk', color: c });
      break;
    }
  }
  return parts;
}

function hoodParts(body: BodyIndex, key: string, c: number, fabric: Fabric): Part[] {
  const m = body.marks;
  const out: Part[] = [];
  // capucha bajada: un rollo de tela alrededor del cuello, más grueso detrás
  const hood = geo(body, `${key}-hood`, () => ring(body, { y: m.neckY - 0.02, tube: 0.026, ease: 0.016, frontDrop: 0.05, tilt: -0.012, neck: 0.12, bones: [['Spine2', 0.65], ['Neck', 0.35]] }));
  if (hood) out.push({ geo: hood, fabric, color: c });
  // cordones
  const cords = geo(body, `${key}-cords`, () => {
    const e = section(body, m.neckY - 0.07, 0.015, false);
    const z0 = e.cz + e.rz + 0.022;
    const mk = (x: number) => tube([new T.Vector3(x, m.neckY - 0.045, z0 - 0.004), new T.Vector3(x * 1.05, m.neckY - 0.11, z0 + 0.004), new T.Vector3(x * 1.1, m.neckY - 0.17, z0 + 0.002)], 0.0028, 16, 6);
    return rigid(body, merge([mk(0.035), mk(-0.035)]), [['Spine2', 1]]);
  });
  if (cords) out.push({ geo: cords, fabric: 'cotton', color: 0xf1efe9 });
  return out;
}

/** Arranque de la falda de un abrigo: `up` por encima del bajo del cuerpo del abrigo (por fuera, tapándolo). */
function hemTop(g: T.BufferGeometry, fallback: number, up = 0.03) {
  const loops = g.userData.loops as { p: T.Vector3[] }[] | undefined;
  if (!loops?.length) return fallback;
  return Math.min(...loops.map((l) => l.p.reduce((a, p) => a + p.y, 0) / l.p.length)) + up;
}

/** Copia de las posiciones de reposo (`bind`) de una prenda. */
function bindCopy(g: T.BufferGeometry): Float32Array | null {
  const b = g.getAttribute('bind') as T.BufferAttribute | undefined;
  return b ? new Float32Array(b.array as Float32Array) : null;
}

/**
 * `clearOver` empuja cada vértice según la normal de la piel más cercana. En la axila esa piel es la del brazo y el
 * empuje sale de lado: la tela se pliega sobre sí misma y asoma su cara interior (manchas claras y agujeros bajo el
 * brazo). Aquí el desplazamiento se proyecta sobre la normal de la propia prenda (en reposo, antes del empuje) y se
 * suaviza entre vecinos: la tela solo se separa hacia fuera, sin cizalla.
 */
function alongOwnNormal(body: BodyIndex, g: T.BufferGeometry, before: Float32Array) {
  const bind = g.getAttribute('bind') as T.BufferAttribute;
  const pos = g.getAttribute('position') as T.BufferAttribute;
  const P = bind.array as Float32Array, n = bind.count;
  const idx = g.getIndex();
  const tc = idx ? idx.count / 3 : n / 3;
  const I = (t: number) => (idx ? idx.getX(t) : t);
  const vn = new Float32Array(n * 3);
  const nb: number[][] = Array.from({ length: n }, () => []);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < tc; t++) {
    const i0 = I(t * 3), i1 = I(t * 3 + 1), i2 = I(t * 3 + 2);
    a.fromArray(before, i0 * 3); b.fromArray(before, i1 * 3).sub(a); c.fromArray(before, i2 * 3).sub(a);
    b.cross(c);
    for (const k of [i0, i1, i2]) { vn[k * 3] += b.x; vn[k * 3 + 1] += b.y; vn[k * 3 + 2] += b.z; }
    nb[i0]!.push(i1, i2); nb[i1]!.push(i0, i2); nb[i2]!.push(i0, i1);
  }
  // desplazamiento proyectado (con signo: hacia fuera de la cara del vértice, nunca hacia dentro de la prenda)
  let d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const dx = P[i * 3]! - before[i * 3]!, dy = P[i * 3 + 1]! - before[i * 3 + 1]!, dz = P[i * 3 + 2]! - before[i * 3 + 2]!;
    if (dx * dx + dy * dy + dz * dz < 1e-12) continue;
    const l = Math.hypot(vn[i * 3]!, vn[i * 3 + 1]!, vn[i * 3 + 2]!) || 1;
    const nx = vn[i * 3]! / l, ny = vn[i * 3 + 1]! / l, nz = vn[i * 3 + 2]! / l;
    const along = dx * nx + dy * ny + dz * nz;
    // cara interior (normal hacia la piel): el empuje va en contra de su normal
    const s = Math.abs(along);
    const sg = along >= 0 ? 1 : -1;
    d[i * 3] = nx * s * sg; d[i * 3 + 1] = ny * s * sg; d[i * 3 + 2] = nz * s * sg;
  }
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const L = nb[i]!;
      let sx = d[i * 3]!, sy = d[i * 3 + 1]!, sz = d[i * 3 + 2]!;
      for (const j of L) { sx += d[j * 3]!; sy += d[j * 3 + 1]!; sz += d[j * 3 + 2]!; }
      const k = 1 + L.length;
      sx /= k; sy /= k; sz /= k;
      // el suavizado nunca reduce la separación propia (si no, lo de debajo volvería a asomar)
      const own = Math.hypot(d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!), got = Math.hypot(sx, sy, sz);
      const f = got > 1e-9 && got < own ? own / got : 1;
      o[i * 3] = sx * f; o[i * 3 + 1] = sy * f; o[i * 3 + 2] = sz * f;
    }
    d = o;
  }
  const v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    v.set(before[i * 3]! + d[i * 3]!, before[i * 3 + 1]! + d[i * 3 + 1]!, before[i * 3 + 2]! + d[i * 3 + 2]!);
    bind.setXYZ(i, v.x, v.y, v.z);
    v.applyMatrix4(body.toRaw);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  bind.needsUpdate = true; pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

function outerParts(body: BodyIndex, t: Traits, under: Part[] = []): Part[] {
  const ug = under.filter((p) => !p.hang).map((p) => p.geo);
  const uk = `${t.top}-${t.bottoms}`;
  // con falda debajo, el abrigo se separa más bajo la cintura (la falda tiene vuelo y pliegues)
  const sk0 = t.bottoms === 'skirt', sl = sk0 ? '-s' : '';
  // lo de debajo nunca asoma: donde se acerca a menos de 7 mm, la prenda se separa lo justo (una vez por geometría)
  const clear = (g: T.BufferGeometry | null, thick: number, hemSkirt = true) => {
    if (g && !g.userData.cleared) {
      // el bajo queda bajo la falda del abrigo: se alisa (sin arrugas que asomen por encima de la costura)
      if (hemSkirt) relaxEdge(body, g, { maxY: body.marks.hipY + 0.02, edge: 0.07 });
      const before = bindCopy(g);
      clearOver(body, g, ug, { margin: 0.011, lateral: 0.02, thick, max: 0.045, edgeFade: 0.05, fadeAbove: hemSkirt ? body.marks.hipY + 0.08 : undefined });
      if (before) alongOwnNormal(body, g, before);
      g.userData.cleared = true;
    }
    return g;
  };
  const m = body.marks;
  if (!t.outer) return [];
  const c = hex(t.outerColor, 0xcdb894);
  const parts: Part[] = [];
  if (t.outer === 'coat') {
    const g = clear(torso(body, `coat${sl}-${uk}`, [Z.neckline(m, 0.0, 0.03, 0.06), Z.above(m.hipY - 0.04), Z.armUpTo(1.94)], edgeFlare(0.021, 0.004, 0.035), 0.006, { gap: 0.019, layer: sk0 ? 0.02 : 0.01 }), 0.006);
    if (g) parts.push({ geo: g, fabric: 'wool', color: c, detail: { buttons: true, placket: true } });
    const sk = g && geo(body, `coat-skirt-${uk}`, () => skirt(body, { top: hemTop(g, m.hipY + 0.02, 0.08), bottom: m.kneeY - 0.03, ease: 0.03, flare: 0.14, folds: 0.018, foldCount: 7, thick: 0.006, over: g, overOutside: true, under: ug }));
    if (sk) parts.push({ geo: sk, fabric: 'wool', color: c, detail: { buttons: true, placket: true } });
    const cl = geo(body, 'coat-collar', () => collar(body, { y: m.neckY - 0.04, height: 0.08, ease: 0.03, open: 0.7, flare: 0.55, bones: [['Spine2', 0.6], ['Neck', 0.4]] }));
    if (cl) parts.push({ geo: cl, fabric: 'wool', color: c });
  } else if (t.outer === 'puffer') {
    const period = 0.085;
    const quilt = (v: Parameters<Constraint>[0], e: number) => {
      const u = v.arm >= 0 ? v.arm * 1.3 : v.p.y / period;
      const q = Math.pow(Math.abs(Math.sin(Math.PI * u)), 0.55);
      return (e < 0.035 ? 0.02 : 0.026) + 0.011 * q * Math.min(1, e / 0.03);
    };
    const g = clear(torso(body, `puffer-${uk}`, [Z.neckline(m, 0.0, 0.012), Z.above(m.hipY - 0.03), Z.armUpTo(1.93)], quilt, 0.008, { gap: 0.019 }), 0.008, false);
    if (g) parts.push({ geo: g, fabric: 'nylon', color: c, detail: { quilt: true, zipper: true } });
    const cl = geo(body, 'puffer-collar', () => collar(body, { y: m.neckY - 0.03, height: 0.075, ease: 0.032, open: 0.22, flare: 0.08, bones: [['Spine2', 0.5], ['Neck', 0.5]] }));
    if (cl) parts.push({ geo: cl, fabric: 'nylon', color: c, detail: { quilt: true } });
  } else {
    const g = clear(torso(body, `raincoat${sl}-${uk}`, [Z.neckline(m, 0.0, 0.015), Z.above(m.hipY - 0.04), Z.armUpTo(1.94)], edgeFlare(0.017, 0.004, 0.035), 0.004, { gap: 0.019, layer: sk0 ? 0.014 : 0.012 }), 0.004);
    if (g) parts.push({ geo: g, fabric: 'rain', color: c, detail: { snaps: true, placket: true } });
    const sk = g && geo(body, `raincoat-skirt-${uk}`, () => skirt(body, { top: hemTop(g, m.hipY + 0.02, 0.055), bottom: m.crotchY - 0.2, ease: 0.026, flare: 0.16, folds: 0.02, foldCount: 6, thick: 0.004, over: g, overOutside: true, under: ug }));
    if (sk) parts.push({ geo: sk, fabric: 'rain', color: c, detail: { snaps: true, placket: true } });
    parts.push(...hoodParts(body, 'raincoat', c, 'rain').slice(0, 1));
  }
  return parts;
}

function bottomParts(body: BodyIndex, t: Traits, shoes: Part[] = []): Part[] {
  const m = body.marks;
  const c = hex(t.bottomsColor, 0x85898e);
  const parts: Part[] = [];
  // con botas de invierno el pantalón va metido en la caña (si no, la atraviesa)
  const foot = t.winterBoots && t.shoes !== 'sneakers' && t.shoes !== 'sandals' ? 1.44 : 1.995;
  // suelto sobre el zapato: la pernera cae por fuera de la caña y del empeine, sin que estos la atraviesen
  const sg = foot > 1.9 && t.shoes !== 'sandals' ? shoes.filter((p) => !p.hang).map((p) => p.geo) : [];
  const sk = `-${t.shoes}${t.winterBoots ? 'w' : ''}`;
  // bajo recto: un corte horizontal sobre el tobillo (la isolínea de la pierna baja hasta el talón y dejaba el bajo
  // mellado); dentro de la bota, el corte de siempre
  const hemCut = (foot: number): Constraint[] => (foot < 1.9 ? [Z.legUpTo(foot)] : [Z.legUpTo(t.shoes === 'sandals' ? 2.12 : 2.35), Z.above(ground(body) + (t.shoes === 'sandals' ? 0.055 : 0.048))]);
  const over = (g: T.BufferGeometry | null) => {
    if (g && sg.length && !g.userData.cleared) { clearOver(body, g, sg, { margin: 0.005, thick: 0.003, max: 0.025 }); g.userData.cleared = true; }
    return g;
  };
  switch (t.bottoms) {
    case 'jeans': {
      const g = over(legs(body, foot < 1.9 ? 'jeans-tuck' : `jeans${sk}`, [Z.below(m.waistY), Z.noArms(), ...hemCut(foot)], edgeFlare(0.0065, 0.002, 0.05), 0.003, { fit: 0.07 }));
      if (g) parts.push({ geo: g, fabric: 'denim', color: c, detail: { jeans: true } });
      break;
    }
    case 'trousers': {
      const g = over(legs(body, foot < 1.9 ? 'pants-tuck' : `pants${sk}`, [Z.below(m.waistY), Z.noArms(), ...hemCut(foot)], edgeFlare(0.008, 0.003, 0.06), 0.003, { fit: 0.02 }));
      if (g) parts.push({ geo: g, fabric: 'twill', color: c, detail: { stripe: true } });
      break;
    }
    case 'shorts': {
      const g = legs(body, 'shorts', [Z.below(m.waistY), Z.noArms(), Z.legUpTo(0.62)], edgeFlare(0.008, 0.008, 0.06), 0.003);
      if (g) parts.push({ geo: g, fabric: 'twill', color: c });
      break;
    }
    case 'skirt': {
      const g = geo(body, 'skirt', () => skirt(body, { top: m.waistY, bottom: m.kneeY + 0.07, ease: 0.01, flare: 0.3, folds: 0.05, foldCount: 12, thick: 0.004 }));
      if (g) parts.push({ geo: g, fabric: 'twill', color: c });
      break;
    }
    default: break;
  }
  return parts;
}

/** Suelo del personaje (planta del pie). */
function ground(body: BodyIndex) {
  let y = Infinity;
  for (let i = 0; i < body.n; i++) if (body.legS[i]! > 1.8) y = Math.min(y, body.pos[i * 3 + 1]!);
  return y;
}

interface Last { dir: T.Vector3; lat: T.Vector3; t0: number; L: number; secs: { lo: number; hi: number; top: number }[]; feet: number[] }
const lasts = new WeakMap<BodyIndex, Record<'L' | 'R', Last>>();
/** Horma de cada pie: anchura y altura del pie a lo largo de su eje, del talón a la punta. */
function footLast(body: BodyIndex, side: 'L' | 'R'): Last {
  let c = lasts.get(body);
  if (!c) {
    const make = (sd: 'L' | 'R'): Last => {
      const leg = body.marks.leg[sd];
      const feet: number[] = [];
      for (let i = 0; i < body.n; i++) if (body.legS[i]! >= 1.96 && (body.pos[i * 3]! >= 0) === (sd === 'L')) feet.push(i);
      const dir = leg[3]!.clone().sub(leg[2]!).setY(0).normalize();
      const lat = new T.Vector3(dir.z, 0, -dir.x);
      let t0 = Infinity, t1 = -Infinity;
      const P = (i: number) => new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
      for (const i of feet) { const t = P(i).dot(dir); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      const L = t1 - t0, N = 22;
      const secs = Array.from({ length: N + 1 }, () => ({ lo: Infinity, hi: -Infinity, top: -Infinity }));
      for (const i of feet) {
        const p = P(i), t = (p.dot(dir) - t0) / L;
        const k0 = Math.max(0, Math.floor(t * N - 0.8)), k1 = Math.min(N, Math.ceil(t * N + 0.8));
        for (let k = k0; k <= k1; k++) {
          const sc = secs[k]!, l = p.dot(lat);
          sc.lo = Math.min(sc.lo, l); sc.hi = Math.max(sc.hi, l); sc.top = Math.max(sc.top, p.y);
        }
      }
      // rellena huecos y suaviza a lo largo del pie
      for (let k = 0; k <= N; k++) if (!isFinite(secs[k]!.lo)) secs[k] = { ...secs[Math.max(0, k - 1)]! };
      for (let pass = 0; pass < 3; pass++) {
        const cp = secs.map((x) => ({ ...x }));
        for (let k = 1; k < N; k++) for (const f of ['lo', 'hi', 'top'] as const) secs[k]![f] = (cp[k - 1]![f] + 2 * cp[k]![f] + cp[k + 1]![f]) / 4;
      }
      return { dir, lat, t0, L, secs, feet };
    };
    c = { L: make('L'), R: make('R') };
    lasts.set(body, c);
  }
  return c[side];
}

const spow = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);

/**
 * Sólido hecho de secciones a lo largo de la horma (zapato, suela). `sec` da, para cada sección (0 talón … 1
 * punta), la anchura, la base y la altura; los extremos se cierran redondeados.
 */
function loft(last: Last, sec: (u: number, s: Last['secs'][number]) => { lo: number; hi: number; y0: number; y1: number; pTop: number; pBot: number; taper?: number }, ext: { heel: number; toe: number; round?: boolean }) {
  const K = 40, N = last.secs.length - 1;
  const rows: { t: number; lo: number; hi: number; y0: number; y1: number; pTop: number; pBot: number; taper?: number }[] = [];
  for (let k = 0; k <= N; k++) rows.push({ t: last.t0 + (k / N) * last.L, ...sec(k / N, last.secs[k]!) });
  // extremos redondeados: talón y puntera
  const shrink = (r: (typeof rows)[number], t: number, kw: number, kh: number) => {
    const c = (r.lo + r.hi) / 2, w = (r.hi - r.lo) / 2 * kw, yb = r.y0, h = (r.y1 - r.y0) * kh;
    return { ...r, t, lo: c - w, hi: c + w, y0: yb, y1: yb + h };
  };
  const f = rows[0]!, l = rows[rows.length - 1]!;
  if (ext.round) {
    // talón y puntera de perfil circular (más anillos: la puntera de un zapato, no la de un zueco)
    const fs = [0.3, 0.55, 0.74, 0.87, 0.95, 1];
    const at = (r: (typeof rows)[number], d: number, q: number) => { const c = Math.sqrt(Math.max(0, 1 - q * q)); return shrink(r, r.t + d * q, 0.12 + 0.88 * c, 0.42 + 0.58 * Math.sqrt(c)); };
    rows.unshift(...fs.map((q) => at(f, -ext.heel, q)).reverse());
    rows.push(...fs.map((q) => at(l, ext.toe, q)));
  } else {
    rows.unshift(shrink(f, f.t - ext.heel * 0.7, 0.86, 0.94), shrink(f, f.t - ext.heel, 0.55, 0.8));
    rows.unshift(rows.splice(1, 1)[0]!); // orden: más atrás primero
    rows.push(shrink(l, l.t + ext.toe * 0.6, 0.86, 0.94), shrink(l, l.t + ext.toe, 0.5, 0.78));
  }
  const pos: number[] = [];
  for (const r of rows) {
    const cx = (r.lo + r.hi) / 2, hw = (r.hi - r.lo) / 2, ym = (r.y0 + r.y1) / 2, hh = (r.y1 - r.y0) / 2;
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2, s = Math.sin(a), co = Math.cos(a);
      const e = s >= 0 ? 2 / r.pTop : 2 / r.pBot;
      // las paredes se cierran un poco hacia arriba (un zapato es más estrecho arriba que en la suela)
      const lx = cx + hw * spow(co, e) * (s > 0 ? 1 - (r.taper ?? 0) * s * s : 1), y = ym + hh * spow(s, e);
      const P = last.dir.clone().multiplyScalar(r.t).addScaledVector(last.lat, lx);
      pos.push(P.x, y, P.z);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < K; k++) {
    const a = j * K + k, b = j * K + ((k + 1) % K), c = a + K, d = b + K;
    idx.push(a, c, b, b, c, d);
  }
  // tapas
  for (const [j, flip] of [[0, true], [rows.length - 1, false]] as const) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < K; k++) { x += pos[(j * K + k) * 3]!; y += pos[(j * K + k) * 3 + 1]!; z += pos[(j * K + k) * 3 + 2]!; }
    const ci = pos.length / 3;
    pos.push(x / K, y / K, z / K);
    for (let k = 0; k < K; k++) {
      const a = j * K + k, b = j * K + ((k + 1) % K);
      if (flip) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // orientación hacia fuera (volumen positivo)
  let vol = 0;
  for (let q = 0; q < idx.length; q += 3) {
    const A = new T.Vector3().fromArray(pos, idx[q]! * 3), B = new T.Vector3().fromArray(pos, idx[q + 1]! * 3), C = new T.Vector3().fromArray(pos, idx[q + 2]! * 3);
    vol += A.dot(B.cross(C));
  }
  if (vol < 0) { for (let q = 0; q < idx.length; q += 3) { const t = idx[q]!; idx[q] = idx[q + 2]!; idx[q + 2] = t; } g.setIndex(idx); }
  g.computeVertexNormals();
  return g;
}

/** Cordones cruzados sobre el empeine. */
function laces(last: Last, top: (u: number, s: Last['secs'][number]) => number) {
  const N = last.secs.length - 1;
  const bars: T.BufferGeometry[] = [];
  const at = (u: number, side: number) => {
    const k = Math.round(u * N), s = last.secs[k]!;
    const cx = (s.lo + s.hi) / 2, hw = (s.hi - s.lo) / 2;
    const P = last.dir.clone().multiplyScalar(last.t0 + u * last.L).addScaledVector(last.lat, cx + side * hw * 0.32);
    return new T.Vector3(P.x, top(u, s) + 0.0008 - 0.0022 * Math.abs(side), P.z);
  };
  const us = [0.42, 0.5, 0.58, 0.66];
  for (let i = 0; i < us.length - 1; i++) {
    bars.push(tube([at(us[i]!, -1), at((us[i]! + us[i + 1]!) / 2, 0).add(new T.Vector3(0, 0.002, 0)), at(us[i + 1]!, 1)], 0.0018, 8, 5));
    bars.push(tube([at(us[i]!, 1), at((us[i]! + us[i + 1]!) / 2, 0).add(new T.Vector3(0, 0.0025, 0)), at(us[i + 1]!, -1)], 0.0018, 8, 5));
  }
  return merge(bars);
}

/**
 * Horma limpia de cada pie: centro lateral, media anchura y altura por sección, sin los bultos de los dedos ni el
 * hueco entre el dedo gordo y el resto. La anchura es la envolvente cóncava (la silueta de un zapato no tiene
 * entrantes) y la altura no sube hacia la puntera. Nunca queda por dentro del pie real.
 */
interface LastShape { cx: Float32Array; hw: Float32Array; top: Float32Array; N: number }
const shapes = new WeakMap<BodyIndex, Record<'L' | 'R', LastShape>>();
function lastShape(body: BodyIndex, sd: 'L' | 'R'): LastShape {
  let c = shapes.get(body);
  if (!c) {
    const make = (side: 'L' | 'R'): LastShape => {
      const last = footLast(body, side), N = last.secs.length - 1;
      const cx = Float32Array.from(last.secs, (x) => (x.lo + x.hi) / 2);
      const hw0 = Float32Array.from(last.secs, (x) => (x.hi - x.lo) / 2);
      const top0 = Float32Array.from(last.secs, (x) => x.top);
      for (let it = 0; it < 10; it++) { const q = cx.slice(); for (let k = 1; k < N; k++) cx[k] = (q[k - 1]! + 2 * q[k]! + q[k + 1]!) / 4; }
      // envolvente cóncava superior de la anchura (cadena monótona)
      const hull: number[] = [];
      for (let k = 0; k <= N; k++) {
        while (hull.length >= 2) {
          const i = hull[hull.length - 2]!, j = hull[hull.length - 1]!;
          if ((j - i) * (hw0[k]! - hw0[i]!) - (hw0[j]! - hw0[i]!) * (k - i) >= 0) hull.pop(); else break;
        }
        hull.push(k);
      }
      const hw = new Float32Array(N + 1);
      for (let h = 0; h + 1 < hull.length; h++) {
        const i = hull[h]!, j = hull[h + 1]!;
        for (let k = i; k <= j; k++) hw[k] = hw0[i]! + (hw0[j]! - hw0[i]!) * ((k - i) / Math.max(1, j - i));
      }
      // altura: desde el empeine hacia la puntera nunca sube; suavizada sin bajar del pie
      const top = top0.slice();
      const ball = Math.round(N * 0.5);
      for (let k = N - 1; k >= ball; k--) top[k] = Math.max(top[k]!, top[k + 1]!);
      for (let it = 0; it < 4; it++) { const q = top.slice(); for (let k = 1; k < N; k++) top[k] = Math.max(top0[k]!, (q[k - 1]! + 2 * q[k]! + q[k + 1]!) / 4); }
      for (let it = 0; it < 3; it++) { const q = hw.slice(); for (let k = 1; k < N; k++) hw[k] = Math.max(hw0[k]!, (q[k - 1]! + 2 * q[k]! + q[k + 1]!) / 4); }
      return { cx, hw, top, N };
    };
    c = { L: make('L'), R: make('R') };
    shapes.set(body, c);
  }
  return c[sd];
}
/** Valor de un perfil de la horma en u (0 talón … 1 puntera), interpolado. */
const atU = (a: Float32Array, u: number) => {
  const N = a.length - 1, x = Math.min(N, Math.max(0, u * N)), k = Math.min(N - 1, Math.floor(x)), f = x - k;
  return a[k]! + (a[k + 1]! - a[k]!) * f;
};

/**
 * Ribete acolchado del cuello del zapato: un tubo cerrado alrededor del tobillo a la altura `y`, justo por fuera de
 * la piel. Tapa el corte donde la pierna entra en el zapato (se ve como la boca de un tenis de verdad).
 */
function ankleCollar(body: BodyIndex, sd: 'L' | 'R', y: number, r: number, clear: number): T.BufferGeometry {
  const pts: [number, number][] = [];
  const last = footLast(body, sd);
  for (let band = 0.008; pts.length < 12 && band < 0.04; band += 0.008) {
    pts.length = 0;
    for (let i = 0; i < body.n; i++) {
      if (body.legS[i]! < 1.4 || (body.pos[i * 3]! >= 0) !== (sd === 'L') || Math.abs(body.pos[i * 3 + 1]! - y) > band) continue;
      // solo el tobillo (no el empeine que sigue hacia delante a esa altura)
      const u = (body.pos[i * 3]! * last.dir.x + body.pos[i * 3 + 2]! * last.dir.z - last.t0) / last.L;
      if (u > 0.4) continue;
      pts.push([body.pos[i * 3]!, body.pos[i * 3 + 2]!]);
    }
  }
  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= Math.max(1, pts.length); cz /= Math.max(1, pts.length);
  const K = 40, R = new Float32Array(K).fill(-1);
  for (const [x, z] of pts) {
    const k = ((Math.round((Math.atan2(z - cz, x - cx) / (Math.PI * 2)) * K) % K) + K) % K;
    R[k] = Math.max(R[k]!, Math.hypot(x - cx, z - cz));
  }
  const mean = R.reduce((a, b) => a + Math.max(0, b), 0) / Math.max(1, R.filter((x) => x > 0).length) || 0.04;
  for (let k = 0; k < K; k++) if (R[k]! <= 0) R[k] = mean;
  for (let it = 0; it < 6; it++) { const q = R.slice(); for (let k = 0; k < K; k++) R[k] = Math.max(q[k]!, (q[(k + K - 1) % K]! + 2 * q[k]! + q[(k + 1) % K]!) / 4); }
  const ring: T.Vector3[] = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2;
    ring.push(new T.Vector3(cx + Math.cos(a) * (R[k]! + clear + r * 0.6), y, cz + Math.sin(a) * (R[k]! + clear + r * 0.6)));
  }
  return tube(ring, r, 64, 10, true);
}

/**
 * Calzado de horma sobre la horma limpia (sin dedos ni bultos): empeine redondeado que sube hasta el cuello en el
 * talón, puntera con su altura mínima, suela algo más ancha que el empeine, cordones y ribete acolchado en la boca.
 * Tapa el pie y el tobillo que quedan dentro.
 */
function shoe(body: BodyIndex, key: string, o: { off: number; soleH: number; collar: number; toeLift?: number; lace?: boolean; toeBox?: number; rim?: number }) {
  const g0 = ground(body);
  const lift = (u: number) => (o.toeLift ?? 0.012) * Math.pow(Math.max(0, (u - 0.78) / 0.22), 2);
  // altura de la boca: en el talón, justo bajo el tobillo (el hueso queda por fuera, como en un tenis bajo)
  const mouth = (sd: 'L' | 'R') => Math.max(g0 + o.soleH + 0.035, Math.min(body.marks.leg[sd][2]!.y - 0.012, g0 + o.soleH + 0.05) + o.collar);
  // altura del empeine: en el talón, la boca; en el empeine, el pie; hacia la puntera, una puntera de zapato (más
  // baja que el pie de Rocketbox, que es grueso: lo que queda dentro no se dibuja)
  const topOf = (sd: 'L' | 'R', u: number) => {
    const sh = lastShape(body, sd);
    const foot = atU(sh.top, u) + o.off;
    const box = g0 + o.soleH + (o.toeBox ?? 0.032) + lift(u) - 0.01 * smooth01(0.8, 1, u);
    const toe = Math.min(foot, Math.max(box, g0 + o.soleH + 0.045 - 0.012 * smooth01(0.6, 0.95, u)));
    const mid = foot * (1 - smooth01(0.55, 0.78, u)) + Math.max(box, toe) * smooth01(0.55, 0.78, u);
    const heel = 1 - smooth01(0.3, 0.46, u);
    return mouth(sd) * heel + Math.max(mid, box) * (1 - heel);
  };
  /** Vértices del pie y del tobillo que quedan dentro del zapato. */
  const inside = (sd: 'L' | 'R') => {
    const last = footLast(body, sd), out: number[] = [];
    for (let i = 0; i < body.n; i++) {
      if (body.legS[i]! < 1.4 || (body.pos[i * 3]! >= 0) !== (sd === 'L')) continue;
      const x = body.pos[i * 3]!, y = body.pos[i * 3 + 1]!, z = body.pos[i * 3 + 2]!;
      const u = Math.min(1, Math.max(0, (x * last.dir.x + z * last.dir.z - last.t0) / last.L));
      if (y < Math.max(topOf(sd, u), body.legS[i]! > 2.3 ? Infinity : 0) - 0.004 || (body.legS[i]! >= 1.96 && y < mouth(sd) + 0.01)) out.push(i);
    }
    return out;
  };
  const make = (part: 'upper' | 'sole' | 'laces' | 'rim') => {
    const per = (['L', 'R'] as const).map((sd) => {
      const last = footLast(body, sd), sh = lastShape(body, sd);
      const sec = (k: number, extra: number) => ({ lo: sh.cx[k]! - sh.hw[k]! - extra, hi: sh.cx[k]! + sh.hw[k]! + extra });
      let g: T.BufferGeometry;
      if (part === 'laces') g = laces(last, (u) => topOf(sd, u));
      else if (part === 'rim') g = ankleCollar(body, sd, mouth(sd) - 0.002, o.rim ?? 0.0055, 0.0025);
      else if (part === 'upper') {
        g = loft(last, (u) => {
          const k = Math.round(u * sh.N);
          return { ...sec(k, o.off), y0: g0 + o.soleH * 0.55 + lift(u), y1: topOf(sd, u), pTop: 2.2, pBot: 6, taper: 0.2 };
        }, { heel: o.off + 0.008, toe: o.off + 0.026, round: true });
      } else {
        g = loft(last, (u) => {
          const k = Math.round(u * sh.N);
          // tacón algo más alto que la planta
          const heel = 0.005 * (1 - smooth01(0.25, 0.45, u));
          return { ...sec(k, o.off + 0.0045), y0: g0 - 0.001 + lift(u), y1: g0 + o.soleH + heel + lift(u) * 0.6, pTop: 9, pBot: 12 };
        }, { heel: o.off + 0.011, toe: o.off + 0.029, round: true });
      }
      return { sd, geo: g };
    });
    return rigidPair(body, per);
  };
  const upper = geo(body, `${key}-upper-v3`, () => {
    const g = make('upper');
    // dentro del zapato no se dibuja el pie ni el tobillo (no pueden atravesar el empeine al moverse)
    const cover: number[] = [];
    for (const sd of ['L', 'R'] as const) cover.push(...inside(sd));
    g.userData.cover = Uint32Array.from(cover);
    return g;
  });
  const sole = geo(body, `${key}-sole-v3`, () => make('sole'));
  const lace = o.lace ? geo(body, `${key}-laces-v3`, () => make('laces')) : null;
  const rim = o.rim ? geo(body, `${key}-rim-v3`, () => make('rim')) : null;
  return { upper, sole, lace, rim };
}

/**
 * Tiras de sandalia sobre la horma del pie: una ancha sobre los dedos y otra sobre el empeine. Cada tira es una cinta de sección redondeada que sigue el pie por fuera
 * (a 3 mm de la piel) de un canto de la suela al otro. El pie queda a la vista (los dedos, entre las tiras).
 */
function sandalStraps(body: BodyIndex, sd: 'L' | 'R', soleTop: number): T.BufferGeometry {
  const last = footLast(body, sd), sh = lastShape(body, sd);
  const feet = last.feet.map((i) => ({ u: (body.pos[i * 3]! * last.dir.x + body.pos[i * 3 + 2]! * last.dir.z - last.t0) / last.L, l: body.pos[i * 3]! * last.lat.x + body.pos[i * 3 + 2]! * last.lat.z, y: body.pos[i * 3 + 1]! }));
  const P = (u: number, l: number, y: number) => last.dir.clone().multiplyScalar(last.t0 + u * last.L).addScaledVector(last.lat, l).setY(y);
  const across = (u0: number, w: number) => {
    const cx = atU(sh.cx, u0), hw = atU(sh.hw, u0);
    const S = 13, pts: T.Vector3[] = [];
    const prof: number[] = [];
    for (let k = 0; k <= S; k++) {
      const l = cx - hw + (2 * hw * k) / S;
      let y = -Infinity;
      // (sin subir por el tobillo: solo el pie, por debajo de 5,5 cm sobre la suela)
      for (const f of feet) if (Math.abs(f.u - u0) < 0.035 && Math.abs(f.l - l) < hw / S + 0.004 && f.y < soleTop + 0.055) y = Math.max(y, f.y);
      prof.push(y);
    }
    // huecos y suavizado (sin bajar de la piel)
    for (let k = 0; k <= S; k++) if (!isFinite(prof[k]!)) prof[k] = soleTop + 0.01;
    for (let it = 0; it < 3; it++) { const q = prof.slice(); for (let k = 1; k < S; k++) prof[k] = Math.max(q[k]!, (q[k - 1]! + 2 * q[k]! + q[k + 1]!) / 4); }
    pts.push(P(u0, cx - hw - 0.004, soleTop - 0.002));
    for (let k = 1; k < S; k++) pts.push(P(u0, cx - hw + (2 * hw * k) / S, prof[k]! + 0.0032));
    pts.push(P(u0, cx + hw + 0.004, soleTop - 0.002));
    const c = P(u0, cx, soleTop);
    return ribbon(pts, (p) => p.clone().sub(c).normalize(), w, 0.0032, { segs: 36 });
  };
  return merge([across(0.73, 0.026), across(0.56, 0.022)]);
}

/** Dos piezas rígidas (pie izquierdo y derecho), cada una pegada a su hueso, en una sola geometría. */
function rigidPair(body: BodyIndex, per: { sd: 'L' | 'R'; geo: T.BufferGeometry }[]) {
  const gs = per.map((x) => rigid(body, x.geo, [[`${x.sd}_Foot`, 1]]));
  const keys = Object.keys(gs[0]!.attributes);
  const out = new T.BufferGeometry();
  const idx: number[] = [];
  let base = 0;
  for (const g of gs) {
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += g.attributes.position!.count;
  }
  for (const k of keys) {
    const a0 = gs[0]!.attributes[k] as T.BufferAttribute;
    const Arr = a0.array.constructor as new (n: number) => T.TypedArray;
    const arr = new Arr(base * a0.itemSize);
    let off = 0;
    for (const g of gs) { const a = g.attributes[k] as T.BufferAttribute; arr.set(a.array as ArrayLike<number>, off); off += a.array.length; }
    out.setAttribute(k, new T.BufferAttribute(arr, a0.itemSize, a0.normalized));
  }
  out.setIndex(idx);
  for (const g of gs) g.dispose();
  return out;
}

// ───────────────────────────── botas de una pieza ─────────────────────────────

interface BootRings { pos: number[]; tri: number[]; near: number[]; cover: number[]; top: { c: T.Vector3; t: T.Vector3; ring: T.Vector3[] } }
const smooth01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Bota de una sola pieza: un barrido de anillos que baja por la pierna desde la caña, dobla en el tobillo y sigue
 * por el empeine hasta la puntera. Cada anillo toma la silueta real de la pierna o del pie en ese corte, la
 * suaviza (sin abolladuras) y le suma holgura, así la caña cae recta y la puntera es redonda, sin escalones.
 */
function bootRings(body: BodyIndex, sd: 'L' | 'R', o: { topS: number; off: number; ease: number; soleH: number; toeLift: number; wall: number; straight?: boolean }): BootRings {
  const g0 = ground(body);
  const leg = body.marks.leg[sd];
  const last = footLast(body, sd);
  const isL = sd === 'L';
  const K = 64;
  const P = (i: number) => new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
  const knee = leg[1]!, ank = leg[2]!;
  const topP = knee.clone().lerp(ank, o.topS - 1);
  const yTop = topP.y;
  const near: number[] = [];
  for (let i = 0; i < body.n; i++) {
    const s = body.legS[i]!;
    if (s >= 1 && (body.pos[i * 3]! >= 0) === isL && body.pos[i * 3 + 1]! < yTop + 0.06) near.push(i);
  }
  // 1) camino: centro de la pierna de arriba al tobillo, luego centro del pie hasta la punta
  const path: T.Vector3[] = [];
  const shinSteps = Math.max(4, Math.round((yTop - ank.y) / 0.02));
  for (let k = 0; k <= shinSteps; k++) {
    const y = yTop + 0.012 - (k / shinSteps) * (yTop + 0.012 - ank.y);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const i of near) {
      if (body.legS[i]! > 2.0 || Math.abs(body.pos[i * 3 + 1]! - y) > 0.009) continue;
      const x = body.pos[i * 3]!, z = body.pos[i * 3 + 2]!;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const axis = knee.clone().lerp(ank, Math.min(1, Math.max(0, (knee.y - y) / (knee.y - ank.y))));
    path.push(isFinite(x0) ? new T.Vector3((x0 + x1) / 2, y, (z0 + z1) / 2) : axis.setY(y));
  }
  const N = last.secs.length - 1;
  for (let k = Math.round(N * 0.52); k <= N; k++) {
    const s = last.secs[k]!, u = k / N;
    const c = last.dir.clone().multiplyScalar(last.t0 + u * last.L).addScaledVector(last.lat, (s.lo + s.hi) / 2);
    c.y = g0 + o.soleH * 0.5 + (s.top - g0 - o.soleH * 0.5) * 0.5;
    path.push(c);
  }
  // remuestreo uniforme y curva suave en el tobillo
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const total = cum[cum.length - 1]!, step = 0.0055, M = Math.max(8, Math.round(total / step));
  let pts: T.Vector3[] = [];
  for (let j = 0, s = 0; j <= M; j++) {
    const d = (j / M) * total;
    while (s < cum.length - 2 && cum[s + 1]! < d) s++;
    const f = (d - cum[s]!) / Math.max(1e-6, cum[s + 1]! - cum[s]!);
    pts.push(path[s]!.clone().lerp(path[s + 1]!, Math.min(1, Math.max(0, f))));
  }
  for (let it = 0; it < 220; it++) {
    const cp = pts.map((p) => p.clone());
    for (let i = 2; i < pts.length - 2; i++) pts[i] = cp[i - 1]!.clone().add(cp[i]!.clone().multiplyScalar(2)).add(cp[i + 1]!).multiplyScalar(0.25);
  }
  // 2) marcos que no giran sobre sí mismos (el "frente" de cada anillo apunta a la puntera)
  const tan = pts.map((_, i) => pts[Math.min(pts.length - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize());
  // los primeros puntos quedan fijos al suavizar: su dirección es la de la caña de debajo
  for (let i = 0; i < 4; i++) tan[i] = tan[4]!.clone();
  const nor: T.Vector3[] = [], bin: T.Vector3[] = [];
  let nPrev = last.dir.clone();
  for (let i = 0; i < pts.length; i++) {
    const t = tan[i]!;
    const nn = nPrev.clone().addScaledVector(t, -nPrev.dot(t)).normalize();
    nor.push(nn); bin.push(t.clone().cross(nn).normalize()); nPrev = nn;
  }
  // 3) cada vértice del cuerpo va al anillo más cercano; cada anillo mide su silueta
  const owner = new Map<number, number>();
  for (const i of near) {
    const p = P(i);
    if (p.y > yTop + 0.02) continue;
    let bi = -1, bdist = Infinity;
    for (let j = 0; j < pts.length; j++) { const d = p.distanceToSquared(pts[j]!); if (d < bdist) { bdist = d; bi = j; } }
    owner.set(i, bi);
  }
  const byRing: number[][] = pts.map(() => []);
  for (const [i, j] of owner) for (let q = Math.max(0, j - 4); q <= Math.min(pts.length - 1, j + 4); q++) byRing[q]!.push(i);
  const R: Float32Array[] = [];
  for (let j = 0; j < pts.length; j++) {
    const r = new Float32Array(K).fill(-1);
    const c = pts[j]!, t = tan[j]!, nn = nor[j]!, bb = bin[j]!;
    for (const i of byRing[j]!) {
      const d = P(i).sub(c);
      if (Math.abs(d.dot(t)) > 0.018) continue;
      const a = d.dot(nn), b = d.dot(bb);
      const k = ((Math.round((Math.atan2(b, a) / (Math.PI * 2)) * K) % K) + K) % K;
      r[k] = Math.max(r[k]!, Math.hypot(a, b));
    }
    // huecos: interpola entre vecinos con dato
    const have = [...r.keys()].filter((k) => r[k]! > 0);
    if (!have.length) { R.push(j ? Float32Array.from(R[j - 1]!) : new Float32Array(K).fill(0.04)); continue; }
    for (let k = 0; k < K; k++) {
      if (r[k]! > 0) continue;
      let a = k, b = k;
      while (r[((a % K) + K) % K]! <= 0) a--;
      while (r[b % K]! <= 0) b++;
      const ra = r[((a % K) + K) % K]!, rb = r[b % K]!;
      r[k] = ra + (rb - ra) * ((k - a) / (b - a));
    }
    // sin entrantes (una bota no se mete entre los dedos ni en los tendones) y borde suave
    for (let it = 0; it < 10; it++) for (let k = 0; k < K; k++) r[k] = Math.max(r[k]!, (r[(k + K - 1) % K]! + r[(k + 1) % K]!) / 2);
    for (let it = 0; it < 6; it++) { const cp = Float32Array.from(r); for (let k = 0; k < K; k++) r[k] = (cp[(k + K - 1) % K]! + 2 * cp[k]! + cp[(k + 1) % K]!) / 4; }
    R.push(r);
  }
  // la caña no sigue los bultos de la pantorrilla: cada anillo es al menos tan ancho como los de debajo (cae
  // recta desde el borde y se estrecha hacia el tobillo, como una bota de verdad)
  const ankIdx0 = pts.reduce((bi, p, i) => (Math.abs(p.y - ank.y) < Math.abs(pts[bi]!.y - ank.y) ? i : bi), 0);
  for (let j = ankIdx0 - 1; j >= 0; j--) for (let k = 0; k < K; k++) R[j]![k] = Math.max(R[j]![k]!, R[j + 1]![k]! * 0.995);
  // bota de nieve: caña de tubo (no dibuja la pantorrilla), que solo se estrecha al llegar al tobillo
  if (o.straight) for (let k = 0; k < K; k++) {
    let mx = 0;
    for (let j = 0; j <= ankIdx0; j++) mx = Math.max(mx, R[j]![k]!);
    for (let j = 0; j < ankIdx0; j++) { const f = smooth01(ankIdx0 - 1, ankIdx0 - 9, j); R[j]![k] = R[j]![k]! * (1 - f) + mx * f; }
  }
  for (let it = 0; it < 24; it++) {
    const cp = R.map((r) => Float32Array.from(r));
    for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < K; k++) R[j]![k] = (cp[Math.max(0, j - 1)]![k]! + 2 * cp[j]![k]! + cp[j + 1]![k]!) / 4;
  }
  // 3b) empeine y puntera: sección de horma limpia (sin dedos ni juanetes que se marquen), plana abajo y redonda
  // arriba; se funde con la caña en el tobillo. El pie de dentro no se dibuja, así que la forma puede ser la ideal.
  {
    const sh = lastShape(body, sd);
    const up = new T.Vector3(0, 1, 0), d = new T.Vector3();
    for (let j = ankIdx0 + 1; j < pts.length; j++) {
      const wf = smooth01(ankIdx0 + 1, ankIdx0 + 7, j);
      if (wf <= 0) continue;
      const c = pts[j]!, u = Math.min(1, Math.max(0, (c.dot(last.dir) - last.t0) / last.L));
      const hw = atU(sh.hw, u) + 0.001;
      const cLat = atU(sh.cx, u) - c.dot(last.lat);
      // puntera de bota: más baja que el pie grueso de Rocketbox hacia la punta
      const foot = atU(sh.top, u) + 0.004, tmpl = g0 + o.soleH + 0.05 - 0.016 * smooth01(0.6, 0.98, u);
      const wt = smooth01(0.55, 0.8, u);
      const top = Math.max(foot * (1 - wt) + Math.min(foot, tmpl) * wt, g0 + o.soleH + 0.03) - c.y;
      const bot = Math.max(0.01, c.y - g0);
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2;
        d.copy(nor[j]!).multiplyScalar(Math.cos(a)).addScaledVector(bin[j]!, Math.sin(a));
        const dl = d.dot(last.lat), dy = d.dot(up);
        // superelipse centrada en la horma (desplazada `cLat` del camino)
        const hh = dy >= 0 ? Math.max(0.012, top) : bot, pw = dy >= 0 ? 2.6 : 5;
        let lo = 0, hi = 0.2;
        for (let it = 0; it < 18; it++) {
          const m = (lo + hi) / 2, x = dl * m - cLat, yy = dy * m;
          const w = dy >= 0 ? hw * (1 - 0.18 * Math.min(1, yy / hh) ** 2) : hw;
          if (Math.pow(Math.abs(x) / w, pw) + Math.pow(Math.abs(yy) / hh, pw) < 1) lo = m; else hi = m;
        }
        R[j]![k] = R[j]![k]! * (1 - wf) + lo * wf;
      }
    }
  }
  // 4) holgura: la caña cae más recta y redonda que la pierna
  const ankIdx = pts.reduce((bi, p, i) => (Math.abs(p.y - ank.y) < Math.abs(pts[bi]!.y - ank.y) ? i : bi), 0);
  const groundAt = (p: T.Vector3) => {
    const u = (p.dot(last.dir) - last.t0) / last.L;
    return g0 + o.soleH * 0.55 + o.toeLift * Math.pow(Math.max(0, (u - 0.78) / 0.22), 2);
  };
  const ringPts = (j: number, extra = 0, scale = 1, along = 0) => {
    const r = R[j]!, c = pts[j]!.clone().addScaledVector(tan[j]!, along);
    const shaft = j < ankIdx ? smooth01(ankIdx, 0, j) : 0;
    let mean = 0; for (let k = 0; k < K; k++) mean += r[k]!; mean /= K;
    const out: T.Vector3[] = [];
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2;
      const rr = ((r[k]! * (1 - 0.55 * shaft) + mean * 0.55 * shaft) + o.off + o.ease * shaft + extra) * scale;
      const p = c.clone().addScaledVector(nor[j]!, Math.cos(a) * rr).addScaledVector(bin[j]!, Math.sin(a) * rr);
      p.y = Math.max(p.y, groundAt(p));
      out.push(p);
    }
    return out;
  };
  const rings: T.Vector3[][] = [];
  // borde de arriba con grosor: cara interior, canto redondeado, cara exterior
  const w = o.wall;
  rings.push(ringPts(0, -w, 1, 0.035), ringPts(0, -w, 1, 0.004), ringPts(0, -w * 0.5, 1, -0.0025));
  for (let j = 0; j < pts.length; j++) rings.push(ringPts(j));
  // puntera redonda
  const lastJ = pts.length - 1;
  for (const f of [0.35, 0.62, 0.82, 0.94]) rings.push(ringPts(lastJ, 0, Math.sqrt(1 - f * f) * 0.98 + 0.02, (f * (R[lastJ]!.reduce((a, b) => a + b, 0) / K + o.off)) * 0.9));
  // relaja la malla (quita pliegues donde los anillos se juntan, en el empeine) sin mover el borde de arriba
  for (let it = 0; it < 8; it++) {
    const cp = rings.map((r) => r.map((p) => p.clone()));
    for (let j = 4; j < rings.length - 1; j++) for (let k = 0; k < K; k++) {
      const p = cp[j - 1]![k]!.clone().add(cp[j + 1]![k]!).add(cp[j]![(k + 1) % K]!).add(cp[j]![(k + K - 1) % K]!).multiplyScalar(0.25);
      const q = rings[j]![k]!.lerp(p, 0.5);
      q.y = Math.max(q.y, groundAt(q));
    }
  }
  const pos: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  const tri: number[] = [];
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < K; k++) {
    const a = j * K + k, b = j * K + ((k + 1) % K), c = a + K, d = b + K;
    const ac = rings[j]![k]!.distanceToSquared(rings[j + 1]![(k + 1) % K]!), bd = rings[j]![(k + 1) % K]!.distanceToSquared(rings[j + 1]![k]!);
    if (ac < bd) tri.push(a, c, d, a, d, b); else tri.push(a, c, b, b, c, d);
  }
  const tip = rings.length - 1;
  let cx = 0, cy = 0, cz = 0;
  for (const p of rings[tip]!) { cx += p.x; cy += p.y; cz += p.z; }
  const ci = pos.length / 3;
  pos.push(cx / K, cy / K, cz / K);
  for (let k = 0; k < K; k++) tri.push(tip * K + k, ci, tip * K + ((k + 1) % K));
  // por fuera: volumen positivo
  let vol = 0;
  const v = (i: number) => new T.Vector3(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
  for (let q = 0; q < tri.length; q += 3) vol += v(tri[q]!).dot(v(tri[q + 1]!).cross(v(tri[q + 2]!)));
  if (vol < 0) for (let q = 0; q < tri.length; q += 3) { const t = tri[q]!; tri[q] = tri[q + 2]!; tri[q + 2] = t; }
  // lo que queda dentro de la bota no se dibuja
  const cover = near.filter((i) => body.pos[i * 3 + 1]! < yTop - 0.012);
  return { pos, tri, near, cover, top: { c: pts[0]!.clone(), t: tan[0]!.clone(), ring: rings[3]! } };
}

/** Las dos botas (izquierda y derecha) en una geometría con piel, y el borde de arriba de cada una. */
function bootPair(body: BodyIndex, o: Parameters<typeof bootRings>[2]) {
  const both = (['L', 'R'] as const).map((sd) => bootRings(body, sd, o));
  const pos: number[] = [], tri: number[] = [], near: number[] = [], cover: number[] = [];
  for (const b of both) {
    const base = pos.length / 3;
    pos.push(...b.pos);
    for (const t of b.tri) tri.push(t + base);
    near.push(...b.near); cover.push(...b.cover);
  }
  const g = skinnedFromBody(body, pos, tri, near);
  g.userData.cover = Uint32Array.from(cover);
  return { g, tops: both.map((b) => b.top), near };
}

/** Puño de borrego enrollado sobre el borde de la caña: mechones cortos, sin pinchos. */
function furCuff(body: BodyIndex, tops: ReturnType<typeof bootPair>['tops'], near: number[], r0: number) {
  const pos: number[] = [], tri: number[] = [];
  const Q = 12;
  for (const top of tops) {
    const K = top.ring.length, base = pos.length / 3;
    let cx = 0, cz = 0; for (const p of top.ring) { cx += p.x; cz += p.z; } cx /= K; cz /= K;
    for (let k = 0; k < K; k++) {
      const p = top.ring[k]!;
      const out = new T.Vector3(p.x - cx, 0, p.z - cz).normalize();
      // grosor del rizo que varía un poco alrededor (lana natural)
      const rr = r0 * (1 + 0.12 * Math.sin(k * 1.7) * Math.cos(k * 0.63) + 0.06 * Math.sin(k * 3.1));
      const c = p.clone().addScaledVector(out, -rr * 0.2).addScaledVector(top.t, -rr * 0.45);
      for (let q = 0; q < Q; q++) {
        const a = (q / Q) * Math.PI * 2;
        const lump = 1 + 0.08 * Math.sin(a * 3 + k * 0.9);
        pos.push(...c.clone().addScaledVector(out, Math.cos(a) * rr * lump).addScaledVector(top.t, -Math.sin(a) * rr * 1.15 * lump).toArray());
      }
    }
    for (let k = 0; k < K; k++) for (let q = 0; q < Q; q++) {
      const a = base + k * Q + q, b = base + k * Q + ((q + 1) % Q), c = base + ((k + 1) % K) * Q + q, d = base + ((k + 1) % K) * Q + ((q + 1) % Q);
      tri.push(a, b, c, b, d, c);
    }
  }
  let vol = 0;
  const v = (i: number) => new T.Vector3(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
  for (let q = 0; q < tri.length; q += 3) vol += v(tri[q]!).dot(v(tri[q + 1]!).cross(v(tri[q + 2]!)));
  if (vol < 0) for (let q = 0; q < tri.length; q += 3) { const t = tri[q]!; tri[q] = tri[q + 2]!; tri[q + 2] = t; }
  return skinnedFromBody(body, pos, tri, near);
}

function shoeParts(body: BodyIndex, t: Traits): Part[] {
  const parts: Part[] = [];
  if (t.shoes === 'sneakers') {
    // tenis blancos: empeine de malla con franjas, puntera alta, suela gruesa con canto de goma, cordones y boca acolchada
    const s = shoe(body, 'sneakers', { off: 0.007, soleH: 0.026, collar: 0, toeBox: 0.034, lace: true, rim: 0.0062 });
    if (s.upper) parts.push({ geo: s.upper, fabric: 'sneaker', color: 0xf4f4f2 });
    if (s.sole) parts.push({ geo: s.sole, fabric: 'sole', color: 0xf1eee6 });
    if (s.lace) parts.push({ geo: s.lace, fabric: 'cotton', color: 0xfafaf8 });
    if (s.rim) parts.push({ geo: s.rim, fabric: 'sneaker', color: 0x2c3a5c });
  } else if (t.shoes === 'sandals') {
    const g0 = ground(body);
    const s = shoe(body, 'sandals', { off: 0.004, soleH: 0.018, collar: 0, toeLift: 0.004 });
    if (s.sole) parts.push({ geo: s.sole, fabric: 'sole', color: 0x5a3b26 });
    // tiras anchas: sobre los dedos, sobre el empeine y por detrás del tobillo
    const straps = geo(body, 'sandal-straps-v4', () => rigidPair(body, (['L', 'R'] as const).map((sd) => ({ sd, geo: sandalStraps(body, sd, g0 + 0.018) }))));
    if (straps) parts.push({ geo: straps, fabric: 'leather', color: 0x7a4a2a });
  } else {
    const winter = !!t.winterBoots;
    const c = hex(t.bootsColor, 0x6b4528);
    const s = shoe(body, winter ? 'winter-boots' : 'ankle-boots', { off: winter ? 0.012 : 0.009, soleH: winter ? 0.034 : 0.026, collar: 0.03, toeLift: 0.008 });
    // bota de una pieza (caña, tobillo y empeine sin costuras ni escalones) sobre la suela de siempre
    const o = winter
      ? { topS: 1.4, off: 0.011, ease: 0.014, soleH: 0.034, toeLift: 0.008, wall: 0.006, straight: true }
      : { topS: 1.74, off: 0.0065, ease: 0.003, soleH: 0.026, toeLift: 0.008, wall: 0.0035 };
    let made: ReturnType<typeof bootPair> | null = null;
    const key = winter ? 'winter-boots-v3' : 'ankle-boots-v3';
    const boot = geo(body, key, () => (made = bootPair(body, o)).g);
    const fabric: Fabric = winter ? 'suede' : 'boot';
    if (boot) parts.push({ geo: boot, fabric, color: c });
    if (winter) {
      const cuff = geo(body, `${key}-fur`, () => { const m = made ?? bootPair(body, o); return furCuff(body, m.tops, m.near, 0.0115); });
      if (cuff) parts.push({ geo: cuff, fabric: 'fur', color: 0xeee6d8 });
    }
    if (s.sole) parts.push({ geo: s.sole, fabric: 'sole', color: winter ? 0x2a2420 : 0x3a2a1e });
  }
  return parts;
}

function handParts(body: BodyIndex, t: Traits): Part[] {
  if (!t.handwear) return [];
  const mitt = t.handwear === 'mittens';
  if (mitt) {
    const c = hex(t.handwearColor, 0x1d1e22);
    const out: Part[] = [];
    for (const s of ['L', 'R'] as const) {
      const g = geo(body, `mitten-${s}`, () => mitten(body, s, { off: 0.0075, cuffLen: 0.06 }));
      if (g) out.push({ geo: g, fabric: 'knit', color: c, detail: { rib: true } });
    }
    return out;
  }
  const g = geo(body, mitt ? 'mittens' : 'gloves', () => shell(body, { keep: [Z.armFrom(1.9)], offset: mitt ? (_, e) => 0.006 + 0.006 * Math.min(1, e / 0.04) : 0.0035, thick: mitt ? 0.004 : 0.002 }));
  return g ? [{ geo: g, fabric: mitt ? 'knit' : 'leather', color: hex(t.handwearColor, 0x1d1e22), detail: mitt ? { rib: true } : undefined }] : [];
}

// ───────────────────────────── cabeza ─────────────────────────────

/** Transforma una geometría modelada en origen: inclinación (rad, eje X) y traslación. */
const place = (g: T.BufferGeometry, at: T.Vector3, tiltX = 0, rotY = 0) => {
  if (tiltX) g.rotateX(tiltX);
  if (rotY) g.rotateY(rotY);
  g.translate(at.x, at.y, at.z);
  return g;
};

function headParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  const hc = m.headCenter, hr = m.headRadius;
  const parts: Part[] = [];
  if (t.hat === 'beanie') {
    const c = hex(t.hatColor, 0xb3262e);
    // a la medida del cráneo (sin marcar moños), borde más alto en la frente que en la nuca y por encima de las
    // orejas, algo de volumen de punto arriba y la vuelta doblada; el pelo de dentro queda recogido
    const mk = () => beanie(body, { front: 0.03, back: -0.012, earLift: 0.012, off: 0.011, top: 0.012, cuffH: 0.045, cuffOff: 0.019 });
    let made: ReturnType<typeof mk> | null = null;
    const g = geo(body, 'beanie', () => {
      made = mk();
      const out = rigid(body, made.crown, [['Head', 1]]);
      out.userData.cover = made.cover;
      if (made.hair) out.userData.hairSquash = made.hair;
      return out;
    });
    const ribAll: [number, number] = [hc.x, hc.z];
    if (g) parts.push({ geo: g, fabric: 'knit', color: c, detail: { ribAll } });
    const cf = geo(body, 'beanie-cuff', () => rigid(body, (made ?? mk()).cuff, [['Head', 1]]));
    if (cf) parts.push({ geo: cf, fabric: 'knit', color: c, detail: { ribAll } });
  } else if (t.hat === 'cap') {
    const c = hex(t.hatColor, 0x2c5fa8);
    const g = geo(body, 'cap', () => {
      const at = new T.Vector3(hc.x, m.eyeY + 0.05, hc.z - 0.006);
      const rx = hr.x * 1.03 + 0.004, rz = hr.z * 1.02 + 0.004, ry = m.headTop - at.y + 0.012;
      const crown = place(cap(rx, ry, rz, Math.PI / 2), at, -0.1);
      // visera cosida al borde de la copa: su lado de dentro sigue la curva de la copa (sin hueco en las esquinas)
      const bw = rx * 0.8, zin = (x: number) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
      const z0 = zin(bw), reach = rz + 0.082;
      const sh = new T.Shape();
      const K = 32;
      for (let k = 0; k <= K; k++) {
        const x = bw - (2 * bw * k) / K;
        const y = z0 + (reach - z0) * Math.sqrt(Math.max(0, 1 - (x / bw) ** 2));
        if (k === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
      }
      for (let k = 0; k <= K; k++) { const x = -bw + (2 * bw * k) / K; sh.lineTo(x, zin(x) - 0.008); }
      const brim = new T.ExtrudeGeometry(sh, { depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 24 });
      brim.rotateX(Math.PI / 2); // la forma queda tendida hacia +z
      // la visera baja un poco hacia delante y se curva a los lados
      const bp = brim.attributes.position as T.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i), z = bp.getZ(i);
        bp.setY(i, bp.getY(i) - 0.16 * Math.max(0, z - zin(x)) - 0.3 * x * x);
      }
      brim.computeVertexNormals();
      place(brim, new T.Vector3(at.x, at.y + 0.001, at.z), -0.1);
      const button = place(new T.SphereGeometry(0.0075, 12, 8), new T.Vector3(at.x, at.y + ry * 0.985, at.z - 0.004), -0.1);
      return rigid(body, merge([crown, brim, button]), [['Head', 1]]);
    });
    if (g) parts.push({ geo: g, fabric: 'canvas', color: c, detail: { stripe: true } });
  } else if (t.hat === 'sunhat') {
    const c = hex(t.hatColor, 0xe8b51f);
    const g = geo(body, 'sunhat', () => {
      const at = new T.Vector3(hc.x, m.eyeY + 0.045, hc.z - 0.006);
      const rx = hr.x * 1.06 + 0.01, rz = hr.z * 1.04 + 0.01, ry = m.headTop - at.y + 0.03;
      const crown = lathe([[1, 0], [1.0, 0.45], [0.94, 0.8], [0.7, 0.98], [0.0, 1.02]], 48).scale(rx, ry, rz);
      const inner = 1, outer = 1 + 0.17 / rx;
      const brim = new T.RingGeometry(inner, outer, 64, 4).rotateX(-Math.PI / 2);
      const bp = brim.attributes.position as T.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const r = Math.hypot(bp.getX(i), bp.getZ(i));
        const k = (r - inner) / (outer - inner);
        bp.setY(i, -0.028 / rx * k * k + 0.01 * Math.sin(Math.atan2(bp.getZ(i), bp.getX(i)) * 3) * k);
      }
      brim.scale(rx, rx, rz);
      const back = brim.clone(); // ala por las dos caras
      back.scale(1, 1, 1);
      const bi = back.index!;
      for (let i = 0; i < bi.count; i += 3) { const a = bi.getX(i); bi.setX(i, bi.getX(i + 2)); bi.setX(i + 2, a); }
      back.computeVertexNormals();
      const ribbon = new T.CylinderGeometry(1.004, 1.004, 0.018 / ry, 48, 1, true).scale(rx, ry, rz).translate(0, ry * 0.14, 0);
      const parts3 = [crown, brim, back].map((x) => place(x, at, -0.08));
      const rib = place(ribbon, at, -0.08);
      return { hat: rigid(body, merge(parts3), [['Head', 1]]), ribbon: rigid(body, rib, [['Head', 1]]) };
    });
    if (g) {
      parts.push({ geo: g.hat, fabric: 'straw', color: c });
      parts.push({ geo: g.ribbon, fabric: 'silk', color: 0x1d1e22 });
    }
  }
  if (t.earmuffs) {
    const c = hex(t.earmuffs, 0xe48aa6);
    const g = geo(body, 'earmuffs-v2', () => {
      const ex = m.earX + 0.012, ey = m.earY, ez = m.earZ;
      const band = tube([new T.Vector3(ex, ey + 0.02, ez), new T.Vector3(ex * 0.85, m.headTop - 0.03, ez), new T.Vector3(0, m.headTop + 0.008, ez), new T.Vector3(-ex * 0.85, m.headTop - 0.03, ez), new T.Vector3(-ex, ey + 0.02, ez)], 0.0045, 40, 8);
      // orejeras de peluche: almohadillas abombadas (no discos planos), algo más altas que anchas
      const cup = (s: number) => place(new T.SphereGeometry(1, 32, 20).scale(0.017, 0.04, 0.034), new T.Vector3(s * (ex + 0.009), ey, ez));
      return { band: rigid(body, band, [['Head', 1]]), cups: rigid(body, merge([cup(1), cup(-1)]), [['Head', 1]]) };
    });
    if (g) {
      parts.push({ geo: g.band, fabric: 'plastic', color: 0xdedee2 });
      parts.push({ geo: g.cups, fabric: 'fur', color: c });
    }
  }
  if (t.glasses && t.glasses !== 'none') {
    const sun = t.glasses === 'sun';
    const round = t.glasses === 'round';
    const g = geo(body, `glasses-v2-${t.glasses}`, () => {
      // gafas de verdad: montura de pasta con grosor y bisel (o de alambre en las redondas), puente, bisagras,
      // patillas que bajan por detrás de la oreja y lentes curvas; el frente se curva con la cara
      const ez = m.eyeZ + 0.015, ey = m.eyeY - 0.002;
      const rw = sun ? 0.0265 : round ? 0.021 : 0.0225, rh = sun ? 0.021 : round ? 0.021 : 0.0165;
      const fw = sun ? 0.0048 : round ? 0 : 0.0036, depth = sun ? 0.0042 : 0.0034;
      const ex = Math.max(m.eyeX, rw + fw + (round ? 0.0075 : 0.0055));
      const pw = round ? 2 : sun ? 3.4 : 4.2;
      const curve = (x: number) => -2.6 * x * x;
      const outline = (s: number, gw: number, gh: number, n = 48) => {
        const pts: T.Vector2[] = [];
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 2 / pw), cy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 2 / pw);
          // las de sol, más anchas arriba (forma de "wayfarer"); las cuadradas, un poco caídas por fuera
          const wide = sun ? 1 + 0.07 * cy : 1;
          const drop = !round ? -0.08 * gh * Math.max(0, s * cx) * Math.max(0, -cy) : 0;
          pts.push(new T.Vector2(s * ex + cx * gw * wide, ey + cy * gh + drop));
        }
        return pts;
      };
      const bend = (g: T.BufferGeometry, renorm = true) => {
        const p = g.attributes.position as T.BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + curve(p.getX(i)));
        if (renorm) g.computeVertexNormals();
        return g;
      };
      const front: T.BufferGeometry[] = [];
      if (!round) {
        for (const sd of [1, -1]) {
          const outer = outline(sd, rw + fw, rh + fw * (sun ? 1.15 : 1));
          const shp = new T.Shape(outer);
          shp.holes.push(new T.Path(outline(sd, rw, rh).reverse()));
          front.push(new T.ExtrudeGeometry(shp, { depth, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0007, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, ez - depth));
          // bisagra y tope: el frente se prolonga hacia atrás en el canto exterior
          front.push(new T.BoxGeometry(0.004, sun ? 0.007 : 0.0055, 0.011).translate(sd * (ex + rw + fw * 0.6), ey + rh * 0.45, ez - depth - 0.004));
        }
        // puente de pasta: un arco entre los dos aros
        const hw = ex - rw - fw * 0.4, br: T.Vector2[] = [];
        for (let k = 0; k <= 16; k++) { const x = -hw + (2 * hw * k) / 16, c = 1 - (x / hw) ** 2; br.push(new T.Vector2(x, ey + rh * 0.42 + 0.0045 * c)); }
        for (let k = 16; k >= 0; k--) { const x = -hw + (2 * hw * k) / 16, c = 1 - (x / hw) ** 2; br.push(new T.Vector2(x, ey + rh * 0.42 - (sun ? 0.0075 : 0.006) + 0.0055 * c)); }
        front.push(new T.ExtrudeGeometry(new T.Shape(br), { depth, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0005, bevelSegments: 1 }).translate(0, 0, ez - depth));
      } else {
        // redondas de alambre fino, con plaquetas en la nariz
        for (const sd of [1, -1]) {
          const pts = outline(sd, rw, rh, 40).map((v) => new T.Vector3(v.x, v.y, ez - 0.001));
          front.push(tube(pts, 0.0012, 64, 6, true));
          front.push(tube([new T.Vector3(sd * (ex + rw), ey + 0.004, ez - 0.001), new T.Vector3(sd * (ex + rw + 0.003), ey + 0.005, ez - 0.006)], 0.0011, 4, 6));
          front.push(place(new T.SphereGeometry(0.0032, 10, 8).scale(0.55, 1, 0.4), new T.Vector3(sd * (ex - rw * 0.85), ey - 0.007, ez - 0.008)));
        }
        front.push(tube([new T.Vector3(ex - rw, ey + 0.003, ez - 0.001), new T.Vector3(0, ey + 0.009, ez + 0.0015), new T.Vector3(-ex + rw, ey + 0.003, ez - 0.001)], 0.0011, 16, 6));
      }
      const fr = bend(merge(front), false);
      // patillas: rectas hasta la oreja y luego bajan por detrás de ella
      const tw = round ? 0.0011 : sun ? 0.0021 : 0.0017;
      const temple = (sd: number) => {
        const x0 = sd * (ex + rw + fw * 0.6), z0 = ez - depth - 0.009 + curve(x0);
        return tube([
          new T.Vector3(x0, ey + rh * 0.45, z0),
          new T.Vector3(sd * (m.earX + 0.0045), m.earY + 0.016, (z0 + m.earZ) / 2),
          new T.Vector3(sd * (m.earX + 0.002), m.earY + 0.012, m.earZ - 0.006),
          new T.Vector3(sd * (m.earX - 0.002), m.earY - 0.002, m.earZ - 0.017),
          new T.Vector3(sd * (m.earX - 0.004), m.earY - 0.016, m.earZ - 0.019),
        ], tw, 28, 8);
      };
      const lens = (sd: number) => {
        const shp = new T.Shape(outline(sd, rw * (round ? 0.985 : 1.01), rh * (round ? 0.985 : 1.01), 40));
        const lg = new T.ShapeGeometry(shp, 2);
        const lp = lg.attributes.position as T.BufferAttribute;
        // lente ligeramente abombada hacia fuera
        for (let i = 0; i < lp.count; i++) {
          const dx = (lp.getX(i) - sd * ex) / rw, dy = (lp.getY(i) - ey) / rh;
          lp.setZ(i, ez - depth * 0.45 + 0.0012 * (1 - Math.min(1, dx * dx + dy * dy)));
        }
        return bend(lg);
      };
      return {
        frame: rigid(body, merge([fr, temple(1), temple(-1)]), [['Head', 1]]),
        lenses: rigid(body, merge([lens(1), lens(-1)]), [['Head', 1]]),
      };
    });
    if (g) {
      parts.push({ geo: g.frame, fabric: round ? 'gold' : 'plastic', color: sun ? 0x121214 : round ? 0xb88a4a : 0x1c1d21 });
      parts.push({ geo: g.lenses, fabric: sun ? 'lens' : 'glass', color: sun ? 0x1b2228 : 0xffffff, order: 2 });
    }
  }
  if (t.headband) {
    const g = geo(body, 'headband', () => rigid(body, headbandGeo(body), [['Head', 1]]));
    if (g) parts.push({ geo: g, fabric: 'silk', color: hex(t.headband, 0xe48aa6) });
  }
  if (t.earrings) {
    const g = geo(body, 'earrings', () => {
      const mk = (s: number) => place(new T.TorusGeometry(0.0085, 0.0013, 8, 24), new T.Vector3(s * (m.earX - 0.002), m.earY - 0.042, m.earZ + 0.004), 0, Math.PI / 2);
      return rigid(body, merge([mk(1), mk(-1)]), [['Head', 1]]);
    });
    if (g) parts.push({ geo: g, fabric: 'gold', color: 0xd9a74a });
  }
  return parts;
}

// ───────────────────────────── cuello, muñeca, manos ─────────────────────────────

function neckParts(body: BodyIndex, t: Traits, under: Part[] = []): Part[] {
  const m = body.marks;
  const parts: Part[] = [];
  if (t.accessories.includes('scarf')) {
    const c = hex(t.accessoryColor, 0xb3262e);
    const k = `${t.outer ?? ''}-${t.top}`;
    const ug = under.filter((p) => !p.hang && !p.geo.userData.collar).map((p) => p.geo);
    let made: ReturnType<typeof scarf> | null = null;
    const get = () => (made ??= scarf(body, { outer: !!t.outer, under: ug }));
    const g = geo(body, `scarf-${k}`, () => get().wraps);
    const ends = geo(body, `scarf-ends-${k}`, () => get().ends);
    if (g) parts.push({ geo: g, fabric: 'knit', color: c });
    if (ends) parts.push({ geo: ends, fabric: 'knit', color: c });
  }
  if (t.tie && !t.outer) {
    const c = hex(t.tie, 0xb3262e);
    const g = geo(body, `tie:${t.top}:${t.bottoms}`, () => {
      const e = section(body, m.chestY, 0.03, false);
      // punta en V (como una corbata de verdad), no cortada en recto
      const tipY = m.waistY - 0.004;
      const point = (v: { p: T.Vector3 }) => tipY + Math.abs(v.p.x) * 0.95 - v.p.y;
      // la camisa cae desde el pecho y queda por fuera del cuerpo: la corbata va siempre por encima de ella
      const shirt = cloudOf(bindPts(under, (x, y, z) => Math.abs(x) < 0.09 && y < m.neckY && y > m.waistY - 0.06 && z > e.cz), 0.02);
      const over = (p: T.Vector3) => {
        let top = -Infinity;
        around(shirt, p.x, p.y, p.z, 0.03, (qx, qy, qz) => { if (Math.hypot(qx - p.x, qy - p.y) < 0.024) top = Math.max(top, qz); });
        if (top > p.z - 0.004) p.z = top + 0.004;
      };
      return shell(body, { keep: [Z.below(m.neckY - 0.055), point, Z.strip(m, 0.016, 0.038), Z.front(e.cz)], offset: 0.0125, thick: 0.003, subdiv: true, shape: over });
    });
    if (g) parts.push({ geo: g, fabric: 'silk', color: c, detail: { stripe: true } });
    const knot = geo(body, 'tie-knot', () => {
      const e = section(body, m.neckY - 0.04, 0.012, false);
      // nudo de corbata: trapecio redondeado, más ancho arriba
      const k = new T.CylinderGeometry(0.019, 0.0115, 0.032, 16, 3).scale(1, 1, 0.55);
      const kp = k.attributes.position as T.BufferAttribute;
      for (let i = 0; i < kp.count; i++) kp.setZ(i, kp.getZ(i) + 0.004 * (1 - (kp.getX(i) / 0.019) ** 2));
      k.computeVertexNormals();
      return rigid(body, place(k, new T.Vector3(0, m.neckY - 0.042, e.cz + e.rz + 0.012)), [['Spine2', 0.5], ['Neck', 0.5]]);
    });
    if (knot) parts.push({ geo: knot, fabric: 'silk', color: c });
  }
  if (t.bowTie && !t.outer) {
    const c = hex(t.bowTie, 0xb3262e);
    const g = geo(body, 'bowtie', () => {
      // dos alas fruncidas en el centro y un nudo, bajo el cuello de la camisa
      const e = section(body, m.neckY - 0.04, 0.012, false);
      const at = new T.Vector3(0, m.neckY - 0.038, e.cz + e.rz + 0.013);
      const wing = (sd: number) => {
        const w = new T.SphereGeometry(1, 28, 18);
        const wp = w.attributes.position as T.BufferAttribute;
        for (let i = 0; i < wp.count; i++) {
          const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
          const u = (x + 1) / 2; // 0 junto al nudo, 1 en la punta
          const flare = 0.32 + 0.68 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI / 2), 0.8);
          const pleat = 1 + 0.06 * Math.cos(y * Math.PI * 3) * u;
          wp.setXYZ(i, sd * (0.006 + u * 0.05), y * 0.023 * flare * pleat, z * 0.008 * (0.7 + 0.3 * u) - 0.004 * u * u);
        }
        w.computeVertexNormals();
        if (sd < 0) { const ix = w.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } w.computeVertexNormals(); }
        return w;
      };
      const knot = new T.SphereGeometry(1, 18, 12).scale(0.0105, 0.0125, 0.0085);
      return { wings: rigid(body, merge([wing(1), wing(-1)]).translate(at.x, at.y, at.z), [['Spine2', 0.5], ['Neck', 0.5]]), knot: rigid(body, knot.translate(at.x, at.y, at.z + 0.003), [['Spine2', 0.5], ['Neck', 0.5]]) };
    });
    if (g) {
      parts.push({ geo: g.wings, fabric: 'silk', color: c });
      parts.push({ geo: g.knot, fabric: 'silk', color: c });
    }
  }
  if (t.bracelet) {
    const gold = t.bracelet === 'gold';
    const g = geo(body, 'bracelet', () => {
      // eslabones de cadena alrededor de la muñeca derecha, un poco sueltos
      const a = m.arm.R[1]!, b = m.arm.R[2]!;
      const axis = b.clone().sub(a).normalize();
      const at = a.clone().lerp(b, 0.9);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
      const r = m.wristRadius + 0.0045, L = 26;
      const links: T.BufferGeometry[] = [];
      for (let k = 0; k < L; k++) {
        const ang = (k / L) * Math.PI * 2;
        const l = new T.TorusGeometry(0.0034, 0.0011, 6, 14).scale(1.35, 1, 1);
        if (k % 2) l.rotateX(Math.PI / 2);
        l.rotateZ(ang + Math.PI / 2);
        l.translate(Math.cos(ang) * r * 1.12, Math.sin(ang) * r * 0.92, 0);
        links.push(l);
      }
      const charm = new T.SphereGeometry(0.003, 10, 8).translate(r * 1.12 + 0.002, 0, 0.004);
      const g0 = merge([...links, charm]);
      g0.applyQuaternion(q); g0.translate(at.x, at.y, at.z);
      return rigid(body, g0, [['R_Forearm', 1]]);
    });
    if (g) parts.push({ geo: g, fabric: gold ? 'gold' : 'silver', color: gold ? 0xd9a74a : 0xc8ccd2 });
  }
  if (t.necklace) {
    const metal: Fabric = t.necklace === 'gold' ? 'gold' : 'silver';
    // cadena por encima de la ropa (antes iba a ras de piel y el escote de la camiseta la tapaba: solo se veía el dije)
    const g = geo(body, `necklace-v4-${t.top}-${t.sleeveless ? 1 : 0}-${t.outer ?? ''}`, () => {
      const y = m.neckY - 0.028;
      const prof = radialProfile(body, y, 0.014, 0.1);
      const near = (x: number, yy: number) => yy > m.neckY - 0.22 && yy < m.neckY + 0.04 && Math.abs(x) < 0.2;
      const pts: number[] = [];
      for (let i = 0; i < body.n; i++) if (body.armS[i]! < 0 && near(body.pos[i * 3]!, body.pos[i * 3 + 1]!)) pts.push(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
      pts.push(...bindPts(under, (x, yy) => near(x, yy)));
      const cl = cloudOf(pts, 0.02);
      const S = 72, path: T.Vector3[] = [];
      const rr: number[] = [], ths: number[] = [], ys: number[] = [];
      for (let k = 0; k <= S; k++) {
        // empieza y acaba en la nuca (el cierre), cae en V suave por delante
        const th = Math.PI + (k / S) * Math.PI * 2;
        const front = Math.max(0, Math.cos(th));
        const yy = y - 0.06 * front * front * (1 + 0.25 * front);
        // por fuera de la piel y de la ropa en esa dirección (solo lo cercano al cuello: no se va a los hombros)
        const base = prof.r(th), lim = base + 0.03 + 0.04 * front;
        let r = base + 0.004;
        const dx = Math.sin(th), dz = Math.cos(th);
        around(cl, prof.cx + dx * base, yy, prof.cz + dz * base, 0.08, (qx, qy, qz) => {
          if (Math.abs(qy - yy) > 0.009) return;
          const vx = qx - prof.cx, vz = qz - prof.cz, along = vx * dx + vz * dz;
          if (along <= 0 || along > lim || Math.abs(vx * dz - vz * dx) > 0.009) return;
          r = Math.max(r, along + 0.0032);
        });
        rr.push(r); ths.push(th); ys.push(yy);
      }
      // suave a lo largo (sin quedar por dentro)
      for (let it = 0; it < 14; it++) { const q = rr.slice(); for (let k = 1; k < S; k++) rr[k] = Math.max(q[k]!, (q[k - 1]! + 2 * q[k]! + q[k + 1]!) / 4); }
      for (let k = 0; k <= S; k++) path.push(new T.Vector3(prof.cx + Math.sin(ths[k]!) * rr[k]!, ys[k]!, prof.cz + Math.cos(ths[k]!) * rr[k]!));
      const axis = new T.Vector3(prof.cx, 0, prof.cz);
      const chain = ribbon(path, (p) => p.clone().sub(axis.clone().setY(p.y)).normalize(), 0.0026, 0.0024, { segs: 140, cap: false });
      // dije: bajo el punto más bajo de la cadena, apoyado por fuera de la ropa
      const cp = chain.attributes.position as T.BufferAttribute;
      let lo = 0;
      for (let i = 1; i < cp.count; i++) if (cp.getY(i) < cp.getY(lo)) lo = i;
      const at = new T.Vector3().fromBufferAttribute(cp, lo);
      let zTop = at.z;
      around(cl, at.x, at.y - 0.012, at.z, 0.03, (qx, qy, qz) => { if (Math.hypot(qx - at.x, qy - at.y + 0.012) < 0.012) zTop = Math.max(zTop, qz); });
      const pendant = place(new T.SphereGeometry(0.0065, 14, 10).scale(1, 1.25, 0.6), new T.Vector3(at.x, at.y - 0.011, Math.max(at.z, zTop + 0.0045)));
      const bones: [string, number][] = [['Spine2', 0.75], ['Neck', 0.25]];
      return [rigid(body, chain, bones), rigid(body, pendant, [['Spine2', 1]])];
    });
    if (g) for (const x of g) parts.push({ geo: x, fabric: metal, color: metal === 'gold' ? 0xd9a74a : 0xc8ccd2 });
  }
  if (t.watch) {
    const gold = t.watchColor === 'gold';
    const g = geo(body, 'watch', () => {
      const a = m.arm.L[1]!, b = m.arm.L[2]!;
      const axis = b.clone().sub(a).normalize();
      const at = a.clone().lerp(b, 0.92);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
      const band = new T.TorusGeometry(m.wristRadius + 0.0035, 0.0034, 8, 40).scale(1, 1, 2.6);
      band.applyQuaternion(q); band.translate(at.x, at.y, at.z);
      // esfera en el dorso de la muñeca: hacia fuera del cuerpo (+x en la izquierda) y algo hacia delante
      const out = new T.Vector3(1, 0, 0.25).sub(axis.clone().multiplyScalar(axis.dot(new T.Vector3(1, 0, 0.25)))).normalize();
      const face = new T.CylinderGeometry(0.0165, 0.0165, 0.007, 32);
      face.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), out));
      const fp = at.clone().addScaledVector(out, m.wristRadius + 0.0055);
      face.translate(fp.x, fp.y, fp.z);
      const dial = new T.CircleGeometry(0.0135, 32);
      dial.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), out));
      const dp = fp.clone().addScaledVector(out, 0.0036);
      dial.translate(dp.x, dp.y, dp.z);
      return { band: rigid(body, band, [['L_Forearm', 1]]), case: rigid(body, face, [['L_Forearm', 1]]), dial: rigid(body, dial, [['L_Forearm', 1]]) };
    });
    if (g) {
      parts.push({ geo: g.band, fabric: gold ? 'gold' : 'leather', color: gold ? 0xd9a74a : 0x3a2618 });
      parts.push({ geo: g.case, fabric: gold ? 'gold' : 'silver', color: gold ? 0xd9a74a : 0xc8ccd2 });
      parts.push({ geo: g.dial, fabric: 'plastic', color: gold ? 0x1f3a7a : 0xf4f2ec, detail: { stripe: true } });
    }
  }
  return parts;
}

/**
 * Piezas que cuelgan de la mano derecha: modeladas con el agarre en el origen (Y arriba). Se guardan en la caché
 * del personaje como el resto (antes se rehacían en cada vestido y sus geometrías nunca se liberaban).
 */
function carryParts(body: BodyIndex, t: Traits): Part[] {
  const parts: Part[] = [];
  if (t.handbag) {
    const c = hex(t.handbag, 0x1d1e22);
    const g = geo(body, 'handbag', () => {
      const bag = roundedBox(0.085, 0.17, 0.25, 0.018).translate(0, -0.2, 0);
      const handle = tube([new T.Vector3(0, -0.115, -0.07), new T.Vector3(0, -0.04, -0.045), new T.Vector3(0, 0.0, 0), new T.Vector3(0, -0.04, 0.045), new T.Vector3(0, -0.115, 0.07)], 0.0055, 24, 8);
      const clasp = new T.BoxGeometry(0.008, 0.022, 0.03).translate(0.044, -0.15, 0);
      return { bag: merge([bag, handle]), clasp };
    });
    if (g) {
      parts.push({ geo: g.bag, fabric: 'leather', color: c, hang: true });
      parts.push({ geo: g.clasp, fabric: 'gold', color: 0xd9a74a, hang: true });
    }
  }
  if (t.accessories.includes('umbrella')) {
    const c = hex(t.umbrellaColor ?? t.accessoryColor, 0x2c5fa8);
    const g = geo(body, 'umbrella', () => {
      const len = 0.8;
      // tela plegada: torno con ocho pliegues
      const prof: [number, number][] = [[0.004, -len + 0.06], [0.03, -len + 0.2], [0.042, -0.32], [0.036, -0.2], [0.012, -0.14], [0.006, -0.13]];
      const canopy = lathe(prof, 64);
      const cp = canopy.attributes.position as T.BufferAttribute;
      for (let i = 0; i < cp.count; i++) {
        const x = cp.getX(i), z = cp.getZ(i);
        const a = Math.atan2(z, x);
        const k = 0.78 + 0.22 * Math.abs(Math.cos(a * 4));
        cp.setX(i, x * k); cp.setZ(i, z * k);
      }
      canopy.computeVertexNormals();
      const strap = new T.TorusGeometry(0.036, 0.0045, 6, 32).rotateX(Math.PI / 2).translate(0, -0.42, 0);
      const shaft = new T.CylinderGeometry(0.0045, 0.0045, len - 0.06, 10).translate(0, -(len - 0.06) / 2 - 0.05, 0);
      const tip = new T.ConeGeometry(0.006, 0.05, 10).rotateX(Math.PI).translate(0, -len + 0.03, 0);
      const handle = tube([new T.Vector3(0, -0.06, 0), new T.Vector3(0, 0.03, 0), new T.Vector3(0, 0.06, 0.03), new T.Vector3(0, 0.035, 0.065), new T.Vector3(0, 0.005, 0.06)], 0.009, 24, 10);
      return { canopy: merge([canopy, strap]), shaft: merge([shaft, tip]), handle };
    });
    if (g) {
      parts.push({ geo: g.canopy, fabric: 'canvas', color: c, hang: true });
      parts.push({ geo: g.shaft, fabric: 'silver', color: 0xbfc3c8, hang: true });
      parts.push({ geo: g.handle, fabric: 'leather', color: 0x3a2618, hang: true });
    }
  }
  return parts;
}

// ───────────────────────────── accesorios con cinta (diadema, mochila) ─────────────────────────────

/** Nube de puntos en mundo (reposo): piel y prendas de debajo, en rejilla para buscar vecinos. */
interface Cloud { p: Float32Array; n: number; grid: Map<number, number[]>; cell: number }
const ck = (x: number, y: number, z: number) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
function cloudOf(pts: number[], cell = 0.03): Cloud {
  const p = Float32Array.from(pts), n = p.length / 3, grid = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const k = ck(Math.floor(p[i * 3]! / cell), Math.floor(p[i * 3 + 1]! / cell), Math.floor(p[i * 3 + 2]! / cell));
    let l = grid.get(k);
    if (!l) grid.set(k, (l = []));
    l.push(i);
  }
  return { p, n, grid, cell };
}
function around(c: Cloud, x: number, y: number, z: number, r: number, f: (qx: number, qy: number, qz: number) => void) {
  const s = c.cell, a = Math.floor((x - r) / s), b = Math.floor((x + r) / s);
  const a2 = Math.floor((y - r) / s), b2 = Math.floor((y + r) / s), a3 = Math.floor((z - r) / s), b3 = Math.floor((z + r) / s);
  for (let i = a; i <= b; i++) for (let j = a2; j <= b2; j++) for (let k = a3; k <= b3; k++) {
    const l = c.grid.get(ck(i, j, k));
    if (l) for (const q of l) f(c.p[q * 3]!, c.p[q * 3 + 1]!, c.p[q * 3 + 2]!);
  }
}
/** Como `around`, pero entrega el índice del punto. */
function aroundI(c: Cloud, x: number, y: number, z: number, r: number, f: (i: number) => void) {
  const s = c.cell, a = Math.floor((x - r) / s), b = Math.floor((x + r) / s);
  const a2 = Math.floor((y - r) / s), b2 = Math.floor((y + r) / s), a3 = Math.floor((z - r) / s), b3 = Math.floor((z + r) / s);
  for (let i = a; i <= b; i++) for (let j = a2; j <= b2; j++) for (let k = a3; k <= b3; k++) {
    const l = c.grid.get(ck(i, j, k));
    if (l) for (const q of l) f(q);
  }
}
const skinClouds = new WeakMap<BodyIndex, Cloud>();
const skinCloud = (body: BodyIndex) => { let c = skinClouds.get(body); if (!c) skinClouds.set(body, (c = cloudOf(Array.from(body.pos), 0.025))); return c; };

/**
 * Capas sin traspasar: mete la prenda de dentro (`inner`) por debajo de las de encima (`outers`). En cada vértice
 * se mira hacia fuera del cuerpo (normal de la piel más cercana); si hay tela de encima a menos de `gap` —o la de
 * dentro ya asoma por fuera de ella (hasta `poke`)—, el vértice se hunde hacia la piel lo justo, sin bajar de
 * `bodyGap` sobre ella. El hundimiento se reparte a los vecinos (sin escalones). Así la cintura del pantalón no
 * asoma por la camiseta, ni la camiseta por el abrigo en cuello, puños y bajo, ni al moverse (queda holgura).
 * Devuelve una geometría nueva (posición y `bind` propias; el resto de atributos se comparte).
 */
function tuck(body: BodyIndex, inner: T.BufferGeometry, outers: T.BufferGeometry[], o: { gap?: number; poke?: number; reach?: number; lateral?: number; bodyGap?: number } = {}): T.BufferGeometry {
  const bind = inner.getAttribute('bind') as T.BufferAttribute | undefined;
  const pos0 = inner.getAttribute('position') as T.BufferAttribute | undefined;
  const idx = inner.getIndex();
  if (!bind || !pos0 || !idx || !outers.length) return inner;
  const gap = o.gap ?? 0.004, poke = o.poke ?? 0.03, reach = o.reach ?? 0.03, lat = o.lateral ?? 0.016, bodyGap = o.bodyGap ?? 0.0025;
  const up: number[] = [];
  for (const g of outers) {
    const a = g.getAttribute('bind') as T.BufferAttribute | undefined;
    if (a) for (let i = 0; i < a.count; i++) up.push(a.getX(i), a.getY(i), a.getZ(i));
  }
  if (!up.length) return inner;
  const oc = cloudOf(up, 0.025), sc = skinCloud(body);
  const n = bind.count, P = bind.array as Float32Array;
  const dir = new Float32Array(n * 3), push = new Float32Array(n), cap = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!;
    let bi = -1, bd = 0.06 * 0.06;
    aroundI(sc, x, y, z, 0.05, (j) => { const d = (body.pos[j * 3]! - x) ** 2 + (body.pos[j * 3 + 1]! - y) ** 2 + (body.pos[j * 3 + 2]! - z) ** 2; if (d < bd) { bd = d; bi = j; } });
    if (bi < 0) continue;
    const nx = body.nrm[bi * 3]!, ny = body.nrm[bi * 3 + 1]!, nz = body.nrm[bi * 3 + 2]!;
    dir[i * 3] = nx; dir[i * 3 + 1] = ny; dir[i * 3 + 2] = nz;
    // altura sobre la piel: hasta ahí se puede hundir
    const h = (x - body.pos[bi * 3]!) * nx + (y - body.pos[bi * 3 + 1]!) * ny + (z - body.pos[bi * 3 + 2]!) * nz;
    cap[i] = Math.max(0, h - bodyGap);
    let need = 0;
    aroundI(oc, x, y, z, Math.max(lat, reach, poke), (j) => {
      const dx = up[j * 3]! - x, dy = up[j * 3 + 1]! - y, dz = up[j * 3 + 2]! - z;
      const along = dx * nx + dy * ny + dz * nz;
      if (along < -poke || along > reach) return;
      if (dx * dx + dy * dy + dz * dz - along * along > lat * lat) return;
      need = Math.max(need, gap - along);
    });
    push[i] = Math.min(need, cap[i]!);
  }
  // reparto a los vecinos: nunca baja, nunca pasa del tope de cada vértice
  const nb: number[][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    nb[a]!.push(b, c); nb[b]!.push(a, c); nb[c]!.push(a, b);
  }
  for (let pass = 0; pass < 6; pass++) {
    const c = push.slice();
    for (let i = 0; i < n; i++) {
      const l = nb[i]!;
      if (!l.length) continue;
      let s = 0;
      for (const j of l) s += c[j]!;
      push[i] = Math.min(cap[i]!, Math.max(c[i]!, 0.5 * c[i]! + 0.5 * (s / l.length)));
    }
  }
  let moved = 0;
  const nb3 = new Float32Array(P), np3 = new Float32Array(pos0.array as Float32Array);
  const v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    if (push[i]! < 1e-5) continue;
    moved++;
    v.set(P[i * 3]! - dir[i * 3]! * push[i]!, P[i * 3 + 1]! - dir[i * 3 + 1]! * push[i]!, P[i * 3 + 2]! - dir[i * 3 + 2]! * push[i]!);
    nb3.set([v.x, v.y, v.z], i * 3);
    v.applyMatrix4(body.toRaw);
    np3.set([v.x, v.y, v.z], i * 3);
  }
  if (!moved) return inner;
  const r = new T.BufferGeometry();
  for (const [k, a] of Object.entries(inner.attributes)) r.setAttribute(k, a);
  r.setAttribute('position', new T.BufferAttribute(np3, 3));
  r.setAttribute('bind', new T.BufferAttribute(nb3, 3));
  r.setIndex(idx);
  r.userData = { ...inner.userData };
  r.computeBoundingSphere();
  return r;
}

/** Puntos de unión (mundo) de prendas ya hechas. */
function bindPts(parts: Part[], keep: (x: number, y: number, z: number) => boolean = () => true): number[] {
  const out: number[] = [];
  for (const pt of parts) {
    if (pt.hang) continue;
    const a = (pt.geo.getAttribute('bind') ?? pt.geo.getAttribute('position')) as T.BufferAttribute | undefined;
    if (a) for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (keep(x, y, z)) out.push(x, y, z); }
  }
  return out;
}

/**
 * Cinta de sección rectangular redondeada que sigue una curva (diadema, tiras de la mochila). `out` da la cara
 * de fuera en cada punto; si hay `cloud`, cada tramo se separa lo justo de la piel o la ropa de debajo.
 */
function ribbon(path: T.Vector3[], out: (p: T.Vector3) => T.Vector3, w: number, th: number, o: { segs?: number; cloud?: Cloud; margin?: number; cap?: boolean } = {}): T.BufferGeometry {
  const segs = o.segs ?? 64, R = 14;
  const curve = new T.CatmullRomCurve3(path, false, 'centripetal');
  const C: T.Vector3[] = [], N: T.Vector3[] = [], Tg: T.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, c = curve.getPointAt(u), tg = curve.getTangentAt(u).normalize();
    const n = out(c).clone();
    n.addScaledVector(tg, -n.dot(tg)).normalize();
    C.push(c); N.push(n); Tg.push(tg);
  }
  if (o.cloud) {
    const cl = o.cloud, mg = o.margin ?? 0.003;
    const push = C.map((c, i) => {
      const n = N[i]!;
      let need = 0;
      around(cl, c.x, c.y, c.z, w / 2 + 0.03, (qx, qy, qz) => {
        const dx = qx - c.x, dy = qy - c.y, dz = qz - c.z;
        const along = dx * n.x + dy * n.y + dz * n.z;
        const lx = dx - n.x * along, ly = dy - n.y * along, lz = dz - n.z * along;
        if (lx * lx + ly * ly + lz * lz > (w / 2 + 0.006) ** 2 || along < -0.03) return;
        need = Math.max(need, along + th / 2 + mg);
      });
      return need;
    });
    // ensancha y suaviza el empuje (sin escalones)
    let pp = push.map((_, i) => Math.max(...push.slice(Math.max(0, i - 2), i + 3)));
    for (let it = 0; it < 3; it++) pp = pp.map((v, i) => (pp[Math.max(0, i - 1)]! + v * 2 + pp[Math.min(pp.length - 1, i + 1)]!) / 4);
    C.forEach((c, i) => c.addScaledVector(N[i]!, pp[i]!));
  }
  const pos: number[] = [], idx: number[] = [];
  const sec: [number, number][] = [];
  for (let k = 0; k < R; k++) {
    const a = (k / R) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    sec.push([Math.sign(ca) * Math.pow(Math.abs(ca), 0.35) * w / 2, Math.sign(sa) * Math.pow(Math.abs(sa), 0.35) * th / 2]);
  }
  const b = new T.Vector3();
  for (let i = 0; i <= segs; i++) {
    b.crossVectors(Tg[i]!, N[i]!).normalize();
    for (const [sx, sy] of sec) {
      const c = C[i]!, n = N[i]!;
      pos.push(c.x + b.x * sx + n.x * sy, c.y + b.y * sx + n.y * sy, c.z + b.z * sx + n.z * sy);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < R; k++) {
    const a = i * R + k, bb = i * R + ((k + 1) % R), c = a + R, d = bb + R;
    idx.push(a, c, bb, bb, c, d);
  }
  if (o.cap !== false) {
    for (const [ring, flip] of [[0, true], [segs, false]] as const) {
      const ci = pos.length / 3, c = C[ring]!;
      pos.push(c.x, c.y, c.z);
      for (let k = 0; k < R; k++) {
        const a = ring * R + k, bb = ring * R + ((k + 1) % R);
        if (flip) idx.push(ci, bb, a); else idx.push(ci, a, bb);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Diadema: arco por encima del pelo, algo inclinado hacia la frente, de oreja a oreja. */
function headbandGeo(body: BodyIndex): T.BufferGeometry {
  const m = body.marks;
  // centro del cráneo (headCenter incluye la coleta y queda atrás): detrás de los ojos y algo por encima
  const hc = new T.Vector3(0, m.eyeY + 0.015, m.eyeZ - 0.088);
  // triángulos de la cabeza (la malla es poco densa: se cortan rayos contra la superficie, no contra puntos)
  const P = body.pos, I = body.index, tris: number[] = [];
  const near = (v: number) => Math.hypot(P[v * 3]! - hc.x, P[v * 3 + 1]! - hc.y, P[v * 3 + 2]! - hc.z) < 0.2 && P[v * 3 + 1]! > m.neckY;
  for (let i = 0; i + 2 < I.length; i += 3) if (near(I[i]!) && near(I[i + 1]!) && near(I[i + 2]!)) tris.push(I[i]!, I[i + 1]!, I[i + 2]!);
  const ray = new T.Ray(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), hit = new T.Vector3();
  const skull = (d: T.Vector3) => {
    // desde fuera hacia el centro: el primer corte es la superficie de fuera
    ray.set(hc.clone().addScaledVector(d, 0.3), d.clone().negate());
    let best = 0;
    for (let k = 0; k < tris.length; k += 3) {
      A.fromArray(P, tris[k]! * 3); B.fromArray(P, tris[k + 1]! * 3); C.fromArray(P, tris[k + 2]! * 3);
      // (algún triángulo suelto de la malla queda lejos: un cráneo no pasa de 13 cm)
      if (ray.intersectTriangle(A, B, C, false, hit)) { const r = hit.distanceTo(hc); if (r < 0.135) best = Math.max(best, r); }
    }
    return best;
  };
  const hair = body.hair?.pos;
  const tilt = 0.3, th = 0.0042, W = 0.013;
  const dirs: T.Vector3[] = [], rad: number[] = [];
  const AM = 1.4, S = 41;
  for (let k = 0; k < S; k++) {
    const a = -AM + (2 * AM * k) / (S - 1);
    const d = new T.Vector3(Math.sin(a), Math.cos(a) * Math.cos(tilt), Math.cos(a) * Math.sin(tilt)).normalize();
    const r0 = skull(d) || 0.09;
    let r = r0;
    // pelo pegado a la cabeza (no la coleta ni el moño, que quedan lejos de la superficie)
    if (hair) for (let i = 0; i < hair.length; i += 3) {
      const vx = hair[i]! - hc.x, vy = hair[i + 1]! - hc.y, vz = hair[i + 2]! - hc.z;
      const sp = vx * d.x + vy * d.y + vz * d.z;
      if (sp < r0 - 0.01 || sp > r0 + 0.03) continue;
      const lx = vx - d.x * sp, ly = vy - d.y * sp, lz = vz - d.z * sp;
      if (lx * lx + ly * ly + lz * lz < 0.012 * 0.012) r = Math.max(r, sp);
    }
    dirs.push(d); rad.push(r);
  }
  // quita picos sueltos (mediana de 5) y suaviza sin bajar del necesario
  const med = rad.map((_, i) => rad.slice(Math.max(0, i - 2), i + 3).sort((x, y) => x - y)[Math.min(2, Math.floor((Math.min(S, i + 3) - Math.max(0, i - 2)) / 2))]!);
  let rr = med.slice();
  for (let it = 0; it < 6; it++) rr = rr.map((v, i) => Math.max(med[i]!, (rr[Math.max(0, i - 1)]! + v * 2 + rr[Math.min(S - 1, i + 1)]!) / 4));
  const path = dirs.map((d, i) => hc.clone().addScaledVector(d, rr[i]! + th / 2 + 0.0025));
  return ribbon(path, (p) => p.clone().sub(hc).normalize(), W, th, { segs: 80 });
}

/** Mochila a la espalda (sobre la prenda de arriba) con sus tiras por los hombros y bajo los brazos. */
function backpackParts(body: BodyIndex, t: Traits, under: Part[]): Part[] {
  const m = body.marks;
  const c = hex(t.backpack, 0x2c5fa8);
  const key = `backpack:${t.top}:${t.sleeveless ? 1 : 0}:${t.bottoms}:${t.tie ? 1 : 0}`;
  const made = geo(body, key, () => {
    const pts: number[] = [];
    for (let i = 0; i < body.n; i++) if (body.armS[i]! < 0) pts.push(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
    pts.push(...bindPts(under, (x, y) => Math.abs(x) < 0.24 || y > m.shoulderY - 0.02));
    const torsoCl = cloudOf(pts, 0.03);
    const hairPts: number[] = [];
    if (body.hair) for (let i = 0; i < body.hair.pos.length; i += 3) hairPts.push(body.hair.pos[i]!, body.hair.pos[i + 1]!, body.hair.pos[i + 2]!);
    const strapCl = cloudOf([...pts, ...hairPts], 0.03);
    const e = section(body, m.chestY, 0.03, false);
    // espalda: el punto más atrás bajo la mochila, arriba y abajo (la mochila se inclina con la espalda)
    const H = 0.4, W = 0.29, D = 0.12;
    const top = m.shoulderY - 0.035, bot = top - H;
    const backZ = (y0: number, y1: number) => {
      let z = Infinity;
      around(torsoCl, 0, (y0 + y1) / 2, e.cz - 0.12, Math.max(0.16, (y1 - y0) / 2 + 0.03), (qx, qy, qz) => { if (Math.abs(qx) < W / 2 - 0.02 && qy > y0 && qy < y1 && qz < e.cz) z = Math.min(z, qz); });
      return Number.isFinite(z) ? z : e.cz - e.rz;
    };
    const zt = backZ(top - 0.14, top), zb = backZ(bot, bot + 0.14);
    const tiltX = Math.atan2(zt - zb, top - bot - 0.07);
    const bag = roundedBox(W, H, D, 0.045, 4);
    // tapa redondeada arriba y algo de barriga atrás
    const bp = bag.attributes.position as T.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      const u = x / (W / 2), v = (y + H / 2) / H;
      const back = (D / 2 - z) / D; // 0 en la cara que toca la espalda, 1 fuera
      bp.setZ(i, z - back * 0.025 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 1.05)));
      if (v > 0.8) bp.setY(i, y - (1 - Math.cos(u * Math.PI / 2)) * 0.03 * ((v - 0.8) / 0.2));
    }
    bag.computeVertexNormals();
    const pocket = roundedBox(W * 0.74, H * 0.4, 0.05, 0.022, 3).translate(0, -H * 0.24, -D / 2 - 0.012);
    const handle = tube([new T.Vector3(-0.03, H / 2 - 0.035, D * 0.15), new T.Vector3(-0.024, H / 2 + 0.012, D * 0.15), new T.Vector3(0.024, H / 2 + 0.012, D * 0.15), new T.Vector3(0.03, H / 2 - 0.035, D * 0.15)], 0.006, 20, 8);
    const pulls = merge([
      new T.BoxGeometry(0.008, 0.024, 0.004).translate(W * 0.3, H * 0.33, -D / 2 - 0.003),
      new T.BoxGeometry(0.008, 0.024, 0.004).translate(W * 0.22, -H * 0.1, -D / 2 - 0.04),
    ]);
    const at = new T.Vector3(0, (top + bot) / 2, (zt + zb) / 2 - D / 2 - 0.008);
    const orient = (g: T.BufferGeometry) => { g.rotateX(tiltX); g.translate(at.x, at.y, at.z); return g; };
    const bones: [string, number][] = [['Spine2', 0.75], ['Spine1', 0.25]];
    // tiras: de lo alto de la mochila, por encima del hombro, bajan por el pecho y vuelven bajo el brazo
    const frontZ = (x: number, y: number) => { let z = -Infinity; around(torsoCl, x, y, e.cz + e.rz, 0.06, (qx, qy, qz) => { if (Math.abs(qx - x) < 0.02 && Math.abs(qy - y) < 0.02 && qz > e.cz) z = Math.max(z, qz); }); return Number.isFinite(z) ? z : e.cz + e.rz; };
    const topY = (x: number, z: number) => { let y = m.shoulderY; around(torsoCl, x, m.shoulderY, z, 0.08, (qx, qy, qz) => { if (Math.abs(qx - x) < 0.015 && Math.abs(qz - z) < 0.025 && qy < m.neckY) y = Math.max(y, qy); }); return y; };
    const sideX = (y: number) => { let x = 0.12; around(torsoCl, 0.15, y, e.cz, 0.12, (qx, qy, qz) => { if (Math.abs(qy - y) < 0.02 && Math.abs(qz - e.cz) < 0.04 && qx > 0 && qx < 0.24) x = Math.max(x, qx); }); return x; };
    const straps: T.BufferGeometry[] = [];
    for (const sd of [1, -1]) {
      const sx = 0.085, zMid = (m.neckZ + e.cz) / 2;
      const yS = topY(sd * sx, zMid);
      const yLow = m.chestY - 0.13;
      const path = [
        new T.Vector3(sd * 0.075, top - 0.03, zt - 0.02),
        new T.Vector3(sd * 0.082, yS - 0.02, zMid - 0.05),
        new T.Vector3(sd * sx, yS + 0.006, zMid),
        new T.Vector3(sd * 0.095, m.chestY + 0.07, frontZ(sd * 0.095, m.chestY + 0.07) + 0.004),
        new T.Vector3(sd * 0.11, m.chestY - 0.03, frontZ(sd * 0.11, m.chestY - 0.03) + 0.004),
        new T.Vector3(sd * (sideX(yLow) - 0.01), yLow, e.cz + 0.01),
        new T.Vector3(sd * (W / 2 - 0.03), bot + 0.05, zb - 0.02),
      ];
      const axis = (p: T.Vector3) => p.clone().sub(new T.Vector3(0, Math.min(p.y, m.shoulderY - 0.1), e.cz)).normalize();
      straps.push(ribbon(path, axis, 0.04, 0.006, { segs: 90, cloud: strapCl, margin: 0.003 }));
    }
    return {
      bag: rigid(body, orient(merge([bag, pocket])), bones),
      handle: rigid(body, orient(handle), bones),
      pulls: rigid(body, orient(pulls), bones),
      straps: rigid(body, merge(straps), [['Spine2', 1]]),
    };
  });
  if (!made) return [];
  return [
    { geo: made.bag, fabric: 'nylon', color: c },
    { geo: made.handle, fabric: 'nylon', color: 0x26272b },
    { geo: made.straps, fabric: 'nylon', color: 0x26272b },
    { geo: made.pulls, fabric: 'silver', color: 0xbfc3c8 },
  ];
}

// ───────────────────────────── conjunto ─────────────────────────────

/** Todas las prendas que lleva el personaje con estos rasgos, por ranura. */
export function outfit(body: BodyIndex, t: Traits, o: { layered?: boolean } = {}): Garment[] {
  const out: Garment[] = [];
  const add = (slot: string, key: string, color: string, parts: Part[]) => { if (parts.length) out.push({ key, slot, color, parts }); };
  // `layered: false` (iconos de las tarjetas): cada prenda entera, sin meterla bajo las demás
  const layered = o.layered !== false;
  const shoeP = shoeParts(body, t);
  const topFull = topParts(body, t), botFull = bottomParts(body, t, shoeP), outerP = outerParts(body, t, [...topFull, ...botFull]);
  const og = outerP.filter((p) => !p.hang).map((p) => p.geo);
  const ids = (gs: T.BufferGeometry[]) => gs.map(gid).join(',');
  // bajo un abrigo, lo que este tapa de la prenda de arriba no se dibuja (no puede asomar al mover los brazos) y lo
  // que queda junto a sus bordes (cuello, puños, bajo) se mete por dentro
  const topP = layered && og.length
    ? topFull.map((p) => {
      if (p.hang) return p;
      const g = geo(body, `trim:${gid(p.geo)}:${t.outer}:${t.bottoms}`, () => trimHidden(body, p.geo, og)) ?? p.geo;
      return { ...p, geo: geo(body, `tuck:${gid(g)}:${ids(og)}`, () => tuck(body, g, og)) ?? g };
    })
    : topFull;
  // la prenda de arriba va por fuera del pantalón o la falda (y el abrigo por fuera de todo): la cintura no asoma
  const over = [...topP.filter((p) => !p.hang).map((p) => p.geo), ...og];
  const botP = layered && over.length
    ? botFull.map((p) => (p.hang ? p : { ...p, geo: geo(body, `tuck:${gid(p.geo)}:${ids(over)}`, () => tuck(body, p.geo, over)) ?? p.geo }))
    : botFull;
  add('top', `top:${t.top}:${t.sleeveless ? 'tank' : ''}:${t.outer ? `${t.outer}-${t.bottoms}` : ''}`, t.topColor, topP);
  add('bottoms', `bottoms:${t.bottoms}:${t.bottoms === 'jeans' || t.bottoms === 'trousers' ? `${t.shoes}${t.winterBoots ? 'w' : ''}` : ''}:${layered ? `${t.top}${t.sleeveless ? 't' : ''}-${t.outer ?? ''}` : ''}`, String(t.bottomsColor), botP);
  add('feet', `feet:${t.shoes}:${t.winterBoots ? 'w' : ''}`, String(t.bootsColor ?? ''), shoeP);
  add('outer', `outer:${t.outer ?? ''}:${t.outer ? `${t.top}-${t.bottoms}` : ''}`, String(t.outerColor ?? ''), outerP);
  add('hands', `hands:${t.handwear ?? ''}`, String(t.handwearColor ?? ''), handParts(body, t));
  add('head', `head:${t.hat}:${t.earmuffs ? 'muffs' : ''}:${t.glasses}:${t.earrings ? 'e' : ''}:${t.headband ? 'hb' : ''}`, `${t.hatColor}:${t.earmuffs ?? ''}:${t.headband ?? ''}`, headParts(body, t));
  add('neck', `neck:${t.accessories.includes('scarf') ? 's' : ''}:${t.tie ?? ''}:${t.necklace ?? ''}:${t.watch ? 'w' + (t.watchColor ?? '') : ''}:${t.outer ? 'o' : ''}:${t.top}:${t.bowTie ? 'bt' : ''}:${t.bracelet ?? ''}`, `${t.accessoryColor}:${t.tie ?? ''}:${t.bowTie ?? ''}`, neckParts(body, t, outerP.length ? outerP : topP));
  add('carry', `carry:${t.handbag ?? ''}:${t.accessories.includes('umbrella') ? 'u' : ''}:${t.backpack ? `bp-${t.top}-${t.sleeveless ? 1 : 0}-${t.bottoms}` : ''}`, `${t.handbag ?? ''}:${t.umbrellaColor ?? t.accessoryColor}:${t.backpack ?? ''}`, [...carryParts(body, t), ...(t.backpack && !t.outer ? backpackParts(body, t, topP) : [])]);
  return out;
}

/**
 * Prenda suelta para el icono de una tarjeta: solo las piezas de la ranura que cambia entre `before` y `after`
 * (la prenda nueva), sin piel ni el resto de la ropa.
 */
export function garmentOnly(body: BodyIndex, after: Traits, slot: string): Garment | null {
  return outfit(body, after, { layered: false }).find((g) => g.slot === slot) ?? null;
}
