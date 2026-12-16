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
  Z, cap, collar, lathe, merge, rigid, ring, roundedBox, section, shell, skirt, tube,
  type BodyIndex, type Constraint,
} from '@/lib/characters/garments';

export type Fabric =
  | 'cotton' | 'knit' | 'denim' | 'twill' | 'wool' | 'nylon' | 'rain' | 'leather' | 'suede'
  | 'sneaker' | 'sole' | 'boot' | 'fur' | 'straw' | 'gold' | 'silver' | 'plastic' | 'lens' | 'glass' | 'skin' | 'silk' | 'canvas' | 'rubber';

/** Detalles que el material dibuja (botonera, cremallera, acolchado, puños de canalé, costuras de jean…). */
export interface Detail { placket?: boolean; zipper?: boolean; quilt?: boolean; rib?: boolean; pocket?: boolean; jeans?: boolean; buttons?: boolean; snaps?: boolean; furTop?: number; stripe?: boolean }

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

type Cache = Map<string, T.BufferGeometry | null>;
const caches = new WeakMap<BodyIndex, Cache>();
/** Geometría guardada por personaje (clave sin color: el color va en el material). */
function geo(body: BodyIndex, key: string, make: () => T.BufferGeometry | null): T.BufferGeometry | null {
  let c = caches.get(body);
  if (!c) { c = new Map(); caches.set(body, c); }
  if (!c.has(key)) c.set(key, make());
  return c.get(key) ?? null;
}
/** Libera las geometrías de un personaje (al cerrar el juego). */
export function disposeBody(body: BodyIndex) {
  const c = caches.get(body);
  if (!c) return;
  for (const g of c.values()) g?.dispose();
  caches.delete(body);
}

const edgeFlare = (base: number, flare: number, width: number) => (_: unknown, edge: number) => base + flare * Math.max(0, 1 - edge / width);

// ───────────────────────────── prendas ─────────────────────────────

function torso(body: BodyIndex, key: string, keep: Constraint[], offset: number | ((v: Parameters<Constraint>[0], e: number) => number), thick: number) {
  return geo(body, key, () => shell(body, { keep, offset, thick }));
}

function topParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  const c = hex(t.topColor, 0xefede7);
  const parts: Part[] = [];
  switch (t.top) {
    case 'tshirt': {
      if (t.sleeveless) {
        const g = torso(body, 'tank', [Z.neckline(m, 0.02, 0.07, 0.09), Z.above(m.hipY - 0.02), Z.armUpTo(-0.62)], 0.0075, 0.003);
        if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { rib: true } });
      } else {
        const g = torso(body, 'tshirt', [Z.neckline(m, 0.012, 0.045), Z.above(m.hipY - 0.02), Z.armUpTo(0.42)], edgeFlare(0.0075, 0.0025, 0.03), 0.0035);
        if (g) parts.push({ geo: g, fabric: 'cotton', color: c });
        const nb = geo(body, 'tshirt-neck', () => ring(body, { y: m.neckY - 0.016, tube: 0.0035, ease: 0.006, frontDrop: 0.04, neck: 0.1, bones: [['Spine2', 0.7], ['Neck', 0.3]] }));
        if (nb) parts.push({ geo: nb, fabric: 'cotton', color: c, detail: { rib: true } });
      }
      break;
    }
    case 'shirt': {
      const g = torso(body, 'shirt', [Z.neckline(m, 0.006, 0.02), Z.above(m.hipY - 0.04), Z.armUpTo(1.96)], edgeFlare(0.0085, 0.002, 0.04), 0.003);
      if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { placket: true, buttons: true } });
      const cl = geo(body, 'shirt-collar', () => collar(body, { y: m.neckY - 0.02, height: 0.045, ease: 0.011, open: 0.38, flare: 0.25, bones: [['Spine2', 0.45], ['Neck', 0.55]] }));
      if (cl) parts.push({ geo: cl, fabric: 'cotton', color: c });
      break;
    }
    case 'sweater': {
      const g = torso(body, 'sweater', [Z.neckline(m, 0.01, 0.03), Z.above(m.hipY - 0.03), Z.armUpTo(1.95)], (_, e) => (e < 0.045 ? 0.0095 : 0.0125), 0.004);
      if (g) parts.push({ geo: g, fabric: 'knit', color: c, detail: { rib: true } });
      const nb = geo(body, 'sweater-neck', () => ring(body, { y: m.neckY - 0.012, tube: 0.007, ease: 0.009, frontDrop: 0.025, neck: 0.1, bones: [['Spine2', 0.6], ['Neck', 0.4]] }));
      if (nb) parts.push({ geo: nb, fabric: 'knit', color: c, detail: { rib: true } });
      break;
    }
    case 'hoodie': {
      const g = torso(body, 'hoodie', [Z.neckline(m, 0.012, 0.04), Z.above(m.hipY - 0.05), Z.armUpTo(1.95)], (_, e) => (e < 0.05 ? 0.011 : 0.0145), 0.0045);
      if (g) parts.push({ geo: g, fabric: 'cotton', color: c, detail: { rib: true, pocket: true } });
      parts.push(...hoodParts(body, 'hoodie', c, 'cotton'));
      break;
    }
    case 'jacket': {
      const g = torso(body, 'jacket', [Z.neckline(m, 0.0, 0.012), Z.above(m.hipY - 0.05), Z.armUpTo(1.96)], edgeFlare(0.015, 0.003, 0.03), 0.005);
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

function outerParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  if (!t.outer) return [];
  const c = hex(t.outerColor, 0xcdb894);
  const parts: Part[] = [];
  if (t.outer === 'coat') {
    const g = torso(body, 'coat', [Z.neckline(m, 0.0, 0.03, 0.06), Z.above(m.hipY - 0.04), Z.armUpTo(1.94)], edgeFlare(0.021, 0.004, 0.035), 0.006);
    if (g) parts.push({ geo: g, fabric: 'wool', color: c, detail: { buttons: true, placket: true } });
    const sk = geo(body, 'coat-skirt', () => skirt(body, { top: m.hipY + 0.02, bottom: m.kneeY - 0.03, ease: 0.03, flare: 0.14, folds: 0.018, foldCount: 7, thick: 0.006 }));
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
    const g = torso(body, 'puffer', [Z.neckline(m, 0.0, 0.012), Z.above(m.hipY - 0.03), Z.armUpTo(1.93)], quilt, 0.008);
    if (g) parts.push({ geo: g, fabric: 'nylon', color: c, detail: { quilt: true, zipper: true } });
    const cl = geo(body, 'puffer-collar', () => collar(body, { y: m.neckY - 0.03, height: 0.075, ease: 0.032, open: 0.22, flare: 0.08, bones: [['Spine2', 0.5], ['Neck', 0.5]] }));
    if (cl) parts.push({ geo: cl, fabric: 'nylon', color: c, detail: { quilt: true } });
  } else {
    const g = torso(body, 'raincoat', [Z.neckline(m, 0.0, 0.015), Z.above(m.hipY - 0.04), Z.armUpTo(1.94)], edgeFlare(0.017, 0.004, 0.035), 0.004);
    if (g) parts.push({ geo: g, fabric: 'rain', color: c, detail: { snaps: true, placket: true } });
    const sk = geo(body, 'raincoat-skirt', () => skirt(body, { top: m.hipY + 0.02, bottom: m.crotchY - 0.2, ease: 0.026, flare: 0.16, folds: 0.02, foldCount: 6, thick: 0.004 }));
    if (sk) parts.push({ geo: sk, fabric: 'rain', color: c, detail: { snaps: true, placket: true } });
    parts.push(...hoodParts(body, 'raincoat', c, 'rain').slice(0, 1));
  }
  return parts;
}

function bottomParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  const c = hex(t.bottomsColor, 0x85898e);
  const parts: Part[] = [];
  const band = (key: string, fabric: Fabric) => {
    const g = geo(body, `${key}-band`, () => ring(body, { y: m.waistY - 0.005, tube: 0.0075, ease: 0.0035, bones: [['Pelvis', 1]] }));
    if (g) parts.push({ geo: g, fabric, color: c });
  };
  switch (t.bottoms) {
    case 'jeans': {
      const g = geo(body, 'jeans', () => shell(body, { keep: [Z.below(m.waistY), Z.noArms(), Z.legUpTo(1.97)], offset: edgeFlare(0.0055, 0.0025, 0.05), thick: 0.003 }));
      if (g) parts.push({ geo: g, fabric: 'denim', color: c, detail: { jeans: true } });
      band('jeans', 'denim');
      break;
    }
    case 'trousers': {
      const g = geo(body, 'pants', () => shell(body, { keep: [Z.below(m.waistY), Z.noArms(), Z.legUpTo(1.97)], offset: edgeFlare(0.006, 0.004, 0.06), thick: 0.003 }));
      if (g) parts.push({ geo: g, fabric: 'twill', color: c, detail: { stripe: true } });
      band('pants', 'twill');
      break;
    }
    case 'shorts': {
      const g = geo(body, 'shorts', () => shell(body, { keep: [Z.below(m.waistY), Z.noArms(), Z.legUpTo(0.62)], offset: edgeFlare(0.0065, 0.009, 0.06), thick: 0.003 }));
      if (g) parts.push({ geo: g, fabric: 'twill', color: c });
      band('shorts', 'twill');
      break;
    }
    case 'skirt': {
      const g = geo(body, 'skirt', () => skirt(body, { top: m.waistY, bottom: m.kneeY + 0.07, ease: 0.01, flare: 0.3, folds: 0.05, foldCount: 12, thick: 0.004 }));
      if (g) parts.push({ geo: g, fabric: 'twill', color: c });
      band('skirt', 'twill');
      break;
    }
    default: break;
  }
  return parts;
}

function skinParts(body: BodyIndex, t: Traits): Part[] {
  const parts: Part[] = [];
  // brazos al aire
  const armFrom = t.outer || t.handwear && t.top !== 'tshirt' ? null
    : t.top === 'tshirt' ? (t.sleeveless ? -0.62 : 0.38)
    : t.top === 'dress' ? 0.26 : null;
  if (armFrom !== null) {
    const g = geo(body, `skin-arm-${armFrom}`, () => shell(body, { keep: [Z.armFrom(armFrom), Z.armUpTo(2.04)], offset: 0.0018 }));
    if (g) parts.push({ geo: g, fabric: 'skin', color: 0 });
  }
  // piernas al aire (pantalón corto, falda, vestido) y pies con sandalias
  const bare = t.bottoms === 'shorts' || t.bottoms === 'skirt' || t.bottoms === 'none' || t.top === 'dress';
  const sandals = t.shoes === 'sandals';
  if (bare || sandals) {
    const from = bare ? (t.bottoms === 'shorts' ? 0.56 : 0.04) : 1.8;
    const to = sandals ? 3.2 : 1.99;
    const g = geo(body, `skin-leg-${from}-${to}`, () => shell(body, { keep: [Z.legFrom(from), Z.legUpTo(to)], offset: 0.0018 }));
    if (g) parts.push({ geo: g, fabric: 'skin', color: 0 });
  }
  return parts;
}

function shoeParts(body: BodyIndex, t: Traits): Part[] {
  const parts: Part[] = [];
  if (t.shoes === 'sneakers') {
    const g = geo(body, 'sneakers', () => shell(body, { keep: [Z.legFrom(1.9)], offset: (_, e) => 0.008 + 0.003 * Math.max(0, 1 - e / 0.02), thick: 0.004 }));
    if (g) parts.push({ geo: g, fabric: 'sneaker', color: 0xf4f4f2 });
  } else if (t.shoes === 'sandals') {
    const sole = geo(body, 'sandal-sole', () => shell(body, { keep: [Z.legFrom(1.98), Z.below(0.022)], offset: 0.007, thick: 0.012 }));
    if (sole) parts.push({ geo: sole, fabric: 'sole', color: 0x5a3b26 });
    const straps = geo(body, 'sandal-straps', () => shell(body, { keep: [Z.legFrom(2.0), Z.below(0.09), Z.legBands([[2.42, 0.045], [2.74, 0.035]])], offset: 0.0045, thick: 0.002 }));
    if (straps) parts.push({ geo: straps, fabric: 'leather', color: 0x7a4a2a });
  } else {
    const winter = !!t.winterBoots;
    const c = hex(t.bootsColor, 0x6b4528);
    const from = winter ? 1.36 : 1.62;
    const g = geo(body, winter ? 'winter-boots' : 'ankle-boots', () => shell(body, {
      keep: [Z.legFrom(from)],
      offset: (_, e) => (winter ? 0.012 + 0.008 * Math.max(0, 1 - e / 0.035) : 0.009 + 0.002 * Math.max(0, 1 - e / 0.02)),
      thick: winter ? 0.008 : 0.004,
    }));
    if (g) parts.push({ geo: g, fabric: winter ? 'suede' : 'boot', color: c, detail: winter ? { furTop: 0.035 } : undefined });
  }
  return parts;
}

function handParts(body: BodyIndex, t: Traits): Part[] {
  if (!t.handwear) return [];
  const mitt = t.handwear === 'mittens';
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
    const g = geo(body, 'beanie', () => {
      const at = new T.Vector3(hc.x, m.eyeY + 0.032, hc.z - 0.004);
      const rx = hr.x * 1.06 + 0.008, rz = hr.z * 1.04 + 0.008, ry = m.headTop - at.y + 0.022;
      const crown = place(cap(rx, ry, rz, Math.PI / 2 + 0.1), at, -0.16);
      const cuff = new T.TorusGeometry(1, 0.11, 10, 56).rotateX(Math.PI / 2).scale(rx * 1.015, rx * 1.5, rz * 1.015);
      cuff.translate(0, -Math.sin(0.1) * ry + 0.004, 0);
      place(cuff, at, -0.16);
      return rigid(body, merge([crown, cuff]), [['Head', 1]]);
    });
    if (g) parts.push({ geo: g, fabric: 'knit', color: c, detail: { rib: true } });
  } else if (t.hat === 'cap') {
    const c = hex(t.hatColor, 0x2c5fa8);
    const g = geo(body, 'cap', () => {
      const at = new T.Vector3(hc.x, m.eyeY + 0.05, hc.z - 0.006);
      const rx = hr.x * 1.03 + 0.004, rz = hr.z * 1.02 + 0.004, ry = m.headTop - at.y + 0.012;
      const crown = place(cap(rx, ry, rz, Math.PI / 2), at, -0.1);
      const sh = new T.Shape();
      sh.absellipse(0, 0, rx * 0.82, 0.085, 0, Math.PI, false, 0);
      const brim = new T.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 24 });
      brim.rotateX(Math.PI / 2); // la media elipse apunta a +z
      // curva del ala
      const bp = brim.attributes.position as T.BufferAttribute;
      for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) - 0.35 * bp.getX(i) * bp.getX(i));
      brim.computeVertexNormals();
      place(brim, new T.Vector3(at.x, at.y - 0.002, at.z + rz * 0.86), -0.18);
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
      return { hat: rigid(body, merge(parts3), [['Head', 1]]), ribbon: rigid(body, rib, [['Head', 1]]) } as unknown as T.BufferGeometry;
    }) as unknown as { hat: T.BufferGeometry; ribbon: T.BufferGeometry } | null;
    if (g) {
      parts.push({ geo: g.hat, fabric: 'straw', color: c });
      parts.push({ geo: g.ribbon, fabric: 'silk', color: 0x1d1e22 });
    }
  }
  if (t.earmuffs) {
    const c = hex(t.earmuffs, 0xe48aa6);
    const g = geo(body, 'earmuffs', () => {
      const ex = m.earX + 0.012, ey = m.earY, ez = m.earZ;
      const band = tube([new T.Vector3(ex, ey + 0.02, ez), new T.Vector3(ex * 0.85, m.headTop - 0.03, ez), new T.Vector3(0, m.headTop + 0.008, ez), new T.Vector3(-ex * 0.85, m.headTop - 0.03, ez), new T.Vector3(-ex, ey + 0.02, ez)], 0.0045, 40, 8);
      const cup = (s: number) => place(new T.CylinderGeometry(0.036, 0.036, 0.026, 28, 1).rotateZ(Math.PI / 2), new T.Vector3(s * (ex + 0.006), ey, ez));
      return { band: rigid(body, band, [['Head', 1]]), cups: rigid(body, merge([cup(1), cup(-1)]), [['Head', 1]]) } as unknown as T.BufferGeometry;
    }) as unknown as { band: T.BufferGeometry; cups: T.BufferGeometry } | null;
    if (g) {
      parts.push({ geo: g.band, fabric: 'plastic', color: 0xdedee2 });
      parts.push({ geo: g.cups, fabric: 'fur', color: c });
    }
  }
  if (t.glasses && t.glasses !== 'none') {
    const sun = t.glasses === 'sun';
    const round = t.glasses === 'round';
    const g = geo(body, `glasses-${t.glasses}`, () => {
      const ez = m.eyeZ + 0.014, ey = m.eyeY - 0.002, ex = m.eyeX;
      const rw = sun ? 0.027 : 0.022, rh = sun ? 0.022 : round ? 0.022 : 0.017;
      const rim = (s: number) => {
        const pts: T.Vector3[] = [];
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          // forma: redonda o "cuadrada" redondeada (superelipse)
          const p = round ? 2 : 4;
          const cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 2 / p), cy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 2 / p);
          pts.push(new T.Vector3(s * ex + cx * rw, ey + cy * rh, ez - 0.004 * cx * cx));
        }
        return tube(pts, sun ? 0.0022 : 0.0016, 48, 6, true);
      };
      const bridge = tube([new T.Vector3(ex - rw, ey + 0.004, ez), new T.Vector3(0, ey + 0.008, ez + 0.002), new T.Vector3(-ex + rw, ey + 0.004, ez)], 0.0014, 12, 6);
      const temple = (s: number) => tube([new T.Vector3(s * (ex + rw), ey + 0.003, ez - 0.002), new T.Vector3(s * (m.earX + 0.004), m.earY + 0.012, (ez + m.earZ) / 2), new T.Vector3(s * (m.earX - 0.004), m.earY + 0.004, m.earZ - 0.012)], 0.0014, 16, 6);
      const lens = (s: number) => {
        const shp = new T.Shape();
        const p = round ? 2 : 4;
        for (let k = 0; k <= 32; k++) {
          const a = (k / 32) * Math.PI * 2;
          const cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 2 / p), cy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 2 / p);
          if (k === 0) shp.moveTo(cx * rw * 0.97, cy * rh * 0.97); else shp.lineTo(cx * rw * 0.97, cy * rh * 0.97);
        }
        const lg = new T.ShapeGeometry(shp, 1);
        const lp = lg.attributes.position as T.BufferAttribute;
        for (let i = 0; i < lp.count; i++) lp.setZ(i, -0.004 * Math.pow(lp.getX(i) / rw, 2));
        lg.computeVertexNormals();
        return lg.translate(s * ex, ey, ez);
      };
      return {
        frame: rigid(body, merge([rim(1), rim(-1), bridge, temple(1), temple(-1)]), [['Head', 1]]),
        lenses: rigid(body, merge([lens(1), lens(-1)]), [['Head', 1]]),
      } as unknown as T.BufferGeometry;
    }) as unknown as { frame: T.BufferGeometry; lenses: T.BufferGeometry } | null;
    if (g) {
      parts.push({ geo: g.frame, fabric: 'plastic', color: sun ? 0x141416 : round ? 0x8a5a2b : 0x1d1e22 });
      parts.push({ geo: g.lenses, fabric: sun ? 'lens' : 'glass', color: sun ? 0x1b2228 : 0xffffff, order: 2 });
    }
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

function neckParts(body: BodyIndex, t: Traits): Part[] {
  const m = body.marks;
  const parts: Part[] = [];
  if (t.accessories.includes('scarf')) {
    const c = hex(t.accessoryColor, 0xb3262e);
    const g = geo(body, 'scarf', () => {
      const low = ring(body, { y: m.neckY - 0.045, tube: 0.026, ease: t.outer ? 0.03 : 0.012, frontDrop: 0.012, neck: 0.12, bones: [['Spine2', 0.6], ['Neck', 0.4]] });
      const high = ring(body, { y: m.neckY - 0.004, tube: 0.022, ease: t.outer ? 0.02 : 0.008, frontDrop: 0.006, tilt: 0.006, neck: 0.12, bones: [['Spine2', 0.3], ['Neck', 0.7]] });
      return [low, high] as unknown as T.BufferGeometry;
    }) as unknown as T.BufferGeometry[] | null;
    const tail = geo(body, `scarf-tail-${t.outer ? 1 : 0}`, () => {
      const e = section(body, m.neckY - 0.1, 0.02, false);
      const z = e.cz + e.rz + (t.outer ? 0.05 : 0.03);
      const pts = [new T.Vector3(0.03, m.neckY - 0.05, z - 0.01), new T.Vector3(0.045, m.neckY - 0.14, z + 0.005), new T.Vector3(0.05, m.neckY - 0.25, z + 0.008), new T.Vector3(0.048, m.neckY - 0.33, z + 0.004)];
      const g2 = tube(pts, 0.024, 24, 10);
      // aplanada: tira de tela, no cuerda
      const p = g2.attributes.position as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, z + (p.getZ(i) - z) * 0.38);
      g2.computeVertexNormals();
      return rigid(body, g2, [['Spine2', 1]]);
    });
    if (g) for (const x of g) parts.push({ geo: x, fabric: 'knit', color: c, detail: { rib: true } });
    if (tail) parts.push({ geo: tail, fabric: 'knit', color: c, detail: { rib: true } });
  }
  if (t.tie && !t.outer) {
    const c = hex(t.tie, 0xb3262e);
    const g = geo(body, 'tie', () => {
      const e = section(body, m.chestY, 0.03, false);
      return shell(body, { keep: [Z.below(m.neckY - 0.055), Z.above(m.waistY + 0.01), Z.strip(m, 0.016, 0.038), Z.front(e.cz)], offset: 0.0125, thick: 0.003 });
    });
    if (g) parts.push({ geo: g, fabric: 'silk', color: c, detail: { stripe: true } });
    const knot = geo(body, 'tie-knot', () => {
      const e = section(body, m.neckY - 0.04, 0.012, false);
      const k = new T.SphereGeometry(0.016, 14, 10).scale(1, 1.15, 0.7);
      return rigid(body, place(k, new T.Vector3(0, m.neckY - 0.042, e.cz + e.rz + 0.012)), [['Spine2', 0.5], ['Neck', 0.5]]);
    });
    if (knot) parts.push({ geo: knot, fabric: 'silk', color: c });
  }
  if (t.necklace) {
    const metal: Fabric = t.necklace === 'gold' ? 'gold' : 'silver';
    const g = geo(body, `necklace-${t.outer ? 1 : 0}`, () => {
      const chain = ring(body, { y: m.neckY - 0.03, tube: 0.0016, ease: 0.006 + (t.top === 'sweater' || t.top === 'hoodie' ? 0.012 : 0.007), frontDrop: 0.05, neck: 0.1, bones: [['Spine2', 0.75], ['Neck', 0.25]], segs: 64 });
      const e = section(body, m.neckY - 0.08, 0.015, false);
      const pendant = rigid(body, place(new T.SphereGeometry(0.0065, 14, 10).scale(1, 1.25, 0.6), new T.Vector3(0, m.neckY - 0.087, e.cz + e.rz + 0.012)), [['Spine2', 1]]);
      return [chain, pendant] as unknown as T.BufferGeometry;
    }) as unknown as T.BufferGeometry[] | null;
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
      return { band: rigid(body, band, [['L_Forearm', 1]]), case: rigid(body, face, [['L_Forearm', 1]]), dial: rigid(body, dial, [['L_Forearm', 1]]) } as unknown as T.BufferGeometry;
    }) as unknown as { band: T.BufferGeometry; case: T.BufferGeometry; dial: T.BufferGeometry } | null;
    if (g) {
      parts.push({ geo: g.band, fabric: gold ? 'gold' : 'leather', color: gold ? 0xd9a74a : 0x3a2618 });
      parts.push({ geo: g.case, fabric: gold ? 'gold' : 'silver', color: gold ? 0xd9a74a : 0xc8ccd2 });
      parts.push({ geo: g.dial, fabric: 'plastic', color: gold ? 0x1f3a7a : 0xf4f2ec, detail: { stripe: true } });
    }
  }
  return parts;
}

/** Piezas que cuelgan de la mano derecha: modeladas con el agarre en el origen (Y arriba). */
function carryParts(t: Traits): Part[] {
  const parts: Part[] = [];
  if (t.handbag) {
    const c = hex(t.handbag, 0x1d1e22);
    const body = roundedBox(0.085, 0.17, 0.25, 0.018).translate(0, -0.2, 0);
    const handle = tube([new T.Vector3(0, -0.115, -0.07), new T.Vector3(0, -0.04, -0.045), new T.Vector3(0, 0.0, 0), new T.Vector3(0, -0.04, 0.045), new T.Vector3(0, -0.115, 0.07)], 0.0055, 24, 8);
    const clasp = new T.BoxGeometry(0.008, 0.022, 0.03).translate(0.044, -0.15, 0);
    parts.push({ geo: merge([body, handle]), fabric: 'leather', color: c, hang: true });
    parts.push({ geo: clasp, fabric: 'gold', color: 0xd9a74a, hang: true });
  }
  if (t.accessories.includes('umbrella')) {
    const c = hex(t.umbrellaColor ?? t.accessoryColor, 0x2c5fa8);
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
    parts.push({ geo: merge([canopy, strap]), fabric: 'canvas', color: c, hang: true });
    parts.push({ geo: merge([shaft, tip]), fabric: 'silver', color: 0xbfc3c8, hang: true });
    parts.push({ geo: handle, fabric: 'leather', color: 0x3a2618, hang: true });
  }
  return parts;
}

// ───────────────────────────── conjunto ─────────────────────────────

/** Todas las prendas que lleva el personaje con estos rasgos, por ranura. */
export function outfit(body: BodyIndex, t: Traits): Garment[] {
  const out: Garment[] = [];
  const add = (slot: string, key: string, color: string, parts: Part[]) => { if (parts.length) out.push({ key, slot, color, parts }); };
  add('skin', `skin:${t.top}:${t.sleeveless ? 1 : 0}:${t.bottoms}:${t.shoes}:${t.outer ?? ''}:${t.handwear ?? ''}`, 'skin', skinParts(body, t));
  add('top', `top:${t.top}:${t.sleeveless ? 'tank' : ''}`, t.topColor, topParts(body, t));
  add('bottoms', `bottoms:${t.bottoms}`, String(t.bottomsColor), bottomParts(body, t));
  add('feet', `feet:${t.shoes}:${t.winterBoots ? 'w' : ''}`, String(t.bootsColor ?? ''), shoeParts(body, t));
  add('outer', `outer:${t.outer ?? ''}`, String(t.outerColor ?? ''), outerParts(body, t));
  add('hands', `hands:${t.handwear ?? ''}`, String(t.handwearColor ?? ''), handParts(body, t));
  add('head', `head:${t.hat}:${t.earmuffs ? 'muffs' : ''}:${t.glasses}:${t.earrings ? 'e' : ''}`, `${t.hatColor}:${t.earmuffs ?? ''}`, headParts(body, t));
  add('neck', `neck:${t.accessories.includes('scarf') ? 's' : ''}:${t.tie ?? ''}:${t.necklace ?? ''}:${t.watch ? 'w' + (t.watchColor ?? '') : ''}:${t.outer ? 'o' : ''}:${t.top}`, `${t.accessoryColor}:${t.tie ?? ''}`, neckParts(body, t));
  add('carry', `carry:${t.handbag ?? ''}:${t.accessories.includes('umbrella') ? 'u' : ''}`, `${t.handbag ?? ''}:${t.umbrellaColor ?? t.accessoryColor}`, carryParts(t));
  return out;
}

/**
 * Prenda suelta para el icono de una tarjeta: solo las piezas de la ranura que cambia entre `before` y `after`
 * (la prenda nueva), sin piel ni el resto de la ropa.
 */
export function garmentOnly(body: BodyIndex, after: Traits, slot: string): Garment | null {
  return outfit(body, after).find((g) => g.slot === slot) ?? null;
}
