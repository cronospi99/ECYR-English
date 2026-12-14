/**
 * "Find Them!" 3D — factoría procedural de personas a partir de `Traits`.
 *
 * Unidades: 1 = 100 unidades del SVG (render.ts), pies en y = 0, la persona mira a +z.
 * Alturas relativas idénticas al SVG (altura × edad), para que "short/tall" se lean igual.
 * Cabeza algo grande (cartoon premium) para que los rasgos se lean en tamaño pequeño.
 * Lado de imagen izquierdo = x < 0 (reloj, paraguas); derecho = x > 0 (tatuaje, cicatriz).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, type BottomColor, type ClothColor, type Traits, type WearColor } from '../traits';
import { ACCENT, BOTTOM_ALBEDO, CLOTH_ALBEDO, mixHex, HAIR_ALBEDO } from './palette';
import {
  acetateMat, blushMat, clothMat, eyeWhiteMat, flatMat, glintMat, hairMat, irisMat, leatherMat, lensMat,
  lipMat, metalMat, mouthMat, rubberMat, skinMat, skinShade, sneakerMat, stubbleMat, tattooMat, type ClothSpec,
} from './materials';
import { PATTERN_TILE, type Fabric } from './textures';

const H_SCALE = { short: 0.8, average: 0.9, tall: 0.99 } as const;

/** Wear Them!: los colores que no están en la paleta de tela salen de la paleta calibrada de pantalón. */
const WEAR_BOTTOM: Partial<Record<WearColor, BottomColor>> = { brown: 'brown', grey: 'grey', navy: 'navy', beige: 'khaki' };
function wearMat(fabric: Fabric, c: WearColor, shade?: number): THREE.MeshPhysicalMaterial {
  const b = WEAR_BOTTOM[c];
  return b ? clothMat({ fabric, color: b, bottom: true, shade }) : clothMat({ fabric, color: c as ClothColor, shade });
}
/** Albedo sRGB de un color de Wear Them! (cuero de botas, detalles). */
export function wearHex(c: WearColor): string {
  const b = WEAR_BOTTOM[c];
  return b ? BOTTOM_ALBEDO[b] : CLOTH_ALBEDO[c as ClothColor];
}

/**
 * Capas de un personaje (Wear Them!: se puede renderizar una sola, como foto de producto "maniquí invisible").
 * `body` = piel, pelo y cara; el resto son prendas o complementos.
 */
export type WearLayer = 'body' | 'top' | 'outer' | 'bottoms' | 'shoes' | 'hat' | 'ears' | 'hands' | 'scarf' | 'glasses' | 'umbrella' | 'backpack' | 'jewel' | 'watch' | 'earrings' | 'necklace' | 'tie' | 'bag';
/** Color del iris en el retrato (marrón, azul, verde bien distinguibles tras ACES). */
const EYE_HEX = { brown: '#6a3b18', blue: '#2f7fd6', green: '#3e9a3a' } as const;
const A_SCALE = { child: 0.65, teen: 0.92, adult: 1, middle: 1, senior: 0.97 } as const;
const HEAD_RATIO = { child: 0.255, teen: 0.205, adult: 0.185, middle: 0.185, senior: 0.19 } as const;
const BUILD = {
  slim: { s: 19, w: 16, a: 8, bg: 0 },
  medium: { s: 22, w: 19, a: 10, bg: 0 },
  muscular: { s: 27, w: 18, a: 13, bg: 0 },
  stocky: { s: 24, w: 22, a: 11.5, bg: 6 },
  lanky: { s: 18, w: 15, a: 7, bg: 0 },
} as const;

/** Firma estable de rasgos (clave de caché de sprites). */
/**
 * Firma estable de rasgos (clave de caché de sprites). Excluye lo que no cambia el sprite de la multitud
 * (`eyes`: solo se ve en el retrato; `anchorId`) y reduce `posture` a sentado / de pie.
 */
export function traitsSignature(t: Traits): string {
  const keys = (Object.keys(t) as (keyof Traits)[]).filter((k) => k !== 'eyes' && k !== 'anchorId' && k !== 'posture').sort();
  const base = keys.map((k) => `${k}=${Array.isArray(t[k]) ? [...(t[k] as string[])].sort().join('+') : String(t[k])}`).join('|');
  return isSitting(t) ? `${base}|posture=sit` : base;
}
export const isSitting = (t: Traits): boolean => t.posture === 'sitting_on';
/** Altura del asiento (banca, silla de playa) en unidades de mundo: la comparten person.ts y props.ts. */
export const SEAT_H = 0.45;
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ───────────────────────── geometría compartida ─────────────────────────

const shared = new Map<string, THREE.BufferGeometry>();
function sg(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = shared.get(key);
  if (!g) { g = make(); shared.set(key, g); }
  return g;
}
export function disposeSharedGeometry(): void {
  shared.forEach((g) => g.dispose());
  shared.clear();
}
const SPH = () => sg('sph', () => new THREE.SphereGeometry(1, 24, 16, -Math.PI / 2));
const SPH_LO = () => sg('sphlo', () => new THREE.SphereGeometry(1, 12, 8));
/** Móvil: peinados con menos rizos, mechones y resolución (versión ligera). */
const LITE_HAIR = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Acolchado (chaqueta de plumas): ondula el radio a lo largo de y (eje del torno). */
function quilt(g: THREE.BufferGeometry, period: number, amp: number, y0 = 0): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = 1 + amp * Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * (y - y0)) / period), 0.6);
    pos.setXYZ(i, pos.getX(i) * k, y, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
/** Radio de un perfil [r, y] (y ascendente) a la altura y (lineal, con extremos fijos). */
function profR(pts: readonly [number, number][], y: number): number {
  const a0 = pts[0] as [number, number], an = pts[pts.length - 1] as [number, number];
  if (y <= a0[1]) return a0[0];
  if (y >= an[1]) return an[0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as [number, number], b = pts[i] as [number, number];
    if (y <= b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
  }
  return an[0];
}

/** Interpolación suave por tramos de [x, y]. */
function curve(points: readonly (readonly [number, number])[], x: number): number {
  const p = points;
  if (x <= (p[0] as readonly [number, number])[0]) return (p[0] as readonly [number, number])[1];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1] as readonly [number, number], b = p[i] as readonly [number, number];
    if (x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      const s = t * t * (3 - 2 * t);
      return a[1] + (b[1] - a[1]) * s;
    }
  }
  return (p[p.length - 1] as readonly [number, number])[1];
}

/** UV cilíndricas en unidades de mundo (para estampados coherentes entre piezas). */
function cylUV(g: THREE.BufferGeometry, R: number, tile = PATTERN_TILE): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (Math.atan2(pos.getX(i), pos.getZ(i)) * R) / tile;
    uv[i * 2 + 1] = pos.getY(i) / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function planarUV(g: THREE.BufferGeometry, tile = PATTERN_TILE): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / tile; uv[i * 2 + 1] = pos.getY(i) / tile; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Tubo barrido con sección elíptica variable (mechones, coletas, asas, tirantes). */
function sweep(pts: THREE.Vector3[], rad: (t: number) => [number, number], steps = 20, radial = 10, tile = 0.12): THREE.BufferGeometry {
  const curveP = new THREE.CatmullRomCurve3(pts);
  const frames = curveP.computeFrenetFrames(steps, false);
  const len = curveP.getLength();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curveP.getPointAt(t);
    const N = frames.normals[i] as THREE.Vector3, B = frames.binormals[i] as THREE.Vector3;
    const [rx, ry] = rad(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(p.x + N.x * c * rx + B.x * s * ry, p.y + N.y * c * rx + B.y * s * ry, p.z + N.z * c * rx + B.z * s * ry);
      uv.push(j / radial, (t * len) / tile);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Torno con la costura en la espalda y perfil suavizado. */
function lathe(profile: [number, number][], seg = 36, samples = 28): THREE.LatheGeometry {
  const spline = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(spline.getPoints(samples), seg, Math.PI, Math.PI * 2);
}

const DOWN = new THREE.Vector3(0, -1, 0);
/** Brazo: deltoides, bíceps, codo (perfil de abajo arriba; el eje −Y apunta al codo). */
function upperArmProfile(R: number, L: number, m = 1): [number, number][] {
  return [[0.001, -L - R * 0.6], [R * 0.6, -L - R * 0.48], [R * 0.84, -L - R * 0.1], [R * 0.88, -L * 0.74], [R * 1.0 * m, -L * 0.45], [R * 1.03 * m, -L * 0.16], [R * 1.0, 0], [R * 0.8, R * 0.55], [0.001, R * 0.82]];
}
/** Antebrazo: más ancho bajo el codo, se estrecha a la muñeca. */
function foreArmProfile(R: number, L: number, m = 1): [number, number][] {
  return [[0.001, -L - R * 0.25], [R * 0.62, -L - R * 0.1], [R * 0.68, -L * 0.88], [R * 0.9 * m, -L * 0.45], [R * 1.02 * m, -L * 0.16], [R * 0.95, 0], [R * 0.7, R * 0.45], [0.001, R * 0.62]];
}
/** Pliegues anulares de tela entre y0 (arriba) e y1 (abajo), con variación angular. */
function folds(g: THREE.BufferGeometry, y0: number, y1: number, amp: number, n: number): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > y0 || y < y1) continue;
    const tt = (y0 - y) / (y0 - y1);
    const w = Math.sin(Math.PI * tt);
    const ph = Math.atan2(x, z);
    const k = 1 + amp * w * (0.6 * Math.sin(tt * n * Math.PI * 2 + ph * 0.8) + 0.4 * Math.sin(tt * n * 2.6 + ph * 3));
    pos.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}
/**
 * Mano unitaria con 4 dedos y pulgar separados (muñeca en y = 0, dedos hacia −Y, dorso hacia +X,
 * pulgar hacia +Z, palma hacia −X). Tres gestos compartidos: relajada (dedos algo curvados),
 * agarre (cerrada sobre una correa) y abierta (saludo/celebración, dedos abiertos en abanico).
 * Todo se fusiona en una geometría → mismo material de piel → 0 draw calls extra.
 */
export type HandKind = 'relaxed' | 'grip' | 'open';
const HAND_K: Record<HandKind, { c1: number; c2: number; spread: number; thumb: [number, number, number]; tc: number }> = {
  relaxed: { c1: 0.28, c2: 0.5, spread: 0.09, thumb: [-0.32, -0.62, 0.72], tc: 0.25 },
  grip: { c1: 1.25, c2: 1.45, spread: 0.02, thumb: [-0.8, -0.5, 0.33], tc: 0.5 },
  open: { c1: 0.05, c2: 0.1, spread: 0.24, thumb: [-0.12, -0.42, 0.9], tc: 0.05 },
};
const HAND = (kind: HandKind) => sg(`hand:${kind}`, () => {
  const k = HAND_K[kind];
  const parts: THREE.BufferGeometry[] = [];
  // palma: esfera aplanada (dorso algo convexo), de la muñeca (y = 0) a los nudillos (y ≈ −1)
  const palm = new THREE.SphereGeometry(1, 16, 12);
  const p = palm.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tt = (1 - y) / 2; // 0 muñeca, 1 nudillos
    const wz = 0.36 + 0.16 * smooth(0, 0.45, tt); // más ancha en los nudillos
    const th = x > 0 ? 0.24 : 0.2;
    p.setXYZ(i, x * th - 0.03 * smooth(0.6, 1, tt), -tt * 1.02, z * wz);
  }
  palm.computeVertexNormals();
  parts.push(palm);
  // dedos: tubo de dos falanges con punta redondeada, curvados hacia la palma (−X)
  const F: [number, number, number][] = [[0.34, 0.78, 0.118], [0.115, 0.88, 0.122], [-0.115, 0.82, 0.116], [-0.33, 0.64, 0.1]];
  F.forEach(([z0, L, r], i) => {
    const fan = k.spread * (1.5 - i); // abanico alrededor del eje X (en el plano Y-Z)
    const dir = (a: number) => new THREE.Vector3(-Math.sin(a), -Math.cos(a) * Math.cos(fan), Math.cos(a) * Math.sin(fan));
    const P0 = new THREE.Vector3(-0.02, -0.9 - (i === 1 ? 0.04 : i === 3 ? -0.04 : 0), z0);
    const P1 = P0.clone().addScaledVector(dir(k.c1 * 0.6), L * 0.5);
    const P2 = P1.clone().addScaledVector(dir(k.c1 + k.c2 * 0.5), L * 0.3);
    const P3 = P2.clone().addScaledVector(dir(k.c1 + k.c2), L * 0.2);
    parts.push(sweep([P0, P1, P2, P3], (t) => {
      const rr = r * (1 - 0.18 * t) * (t > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
      return [rr, rr * 0.92];
    }, 10, 7));
  });
  // pulgar: nace en el lateral de la palma, hacia delante/abajo, con la punta hacia la palma
  const td = new THREE.Vector3(...k.thumb).normalize();
  const T0 = new THREE.Vector3(-0.06, -0.22, 0.3);
  const T1 = T0.clone().addScaledVector(td, 0.36);
  const T2 = T1.clone().addScaledVector(td.clone().add(new THREE.Vector3(-k.tc, -0.1, -0.15)).normalize(), 0.3);
  parts.push(sweep([T0, T1, T2], (t) => {
    const rr = 0.15 * (1 - 0.2 * t) * (t > 0.82 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.82) / 0.18) ** 2)) : 1);
    return [rr, rr];
  }, 9, 7));
  const g = mergeGeometries(parts.map((x) => { x.deleteAttribute('uv'); return x; })) as THREE.BufferGeometry;
  parts.forEach((x) => x.dispose());
  return g;
});

/**
 * Manopla unitaria (mismo marco que HAND): bolsa de punto que envuelve los cuatro dedos, algo
 * curvada hacia la palma, con el pulgar aparte y un puño acanalado que sube por la muñeca.
 */
const MITTEN = (kind: HandKind) => sg(`mitten:${kind}`, () => {
  const curl = kind === 'grip' ? 0.55 : kind === 'open' ? 0.05 : 0.22;
  const g = new THREE.SphereGeometry(1, 22, 16);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tt = (1 - y) / 2; // 0 muñeca, 1 punta
    const wz = 0.4 + 0.16 * smooth(0, 0.5, tt) - 0.1 * smooth(0.8, 1, tt);
    const th = (x > 0 ? 0.28 : 0.24) * (1 - 0.25 * smooth(0.75, 1, tt));
    const yy = -tt * 1.72;
    // curvatura hacia la palma (−X), mayor cerca de la punta
    const bend = curl * smooth(0.45, 1, tt) ** 1.5;
    p.setXYZ(i, x * th - bend * 0.9, yy + bend * 0.35, z * wz);
  }
  g.computeVertexNormals();
  const parts: THREE.BufferGeometry[] = [g];
  const T0 = new THREE.Vector3(-0.05, -0.3, 0.34);
  const td = new THREE.Vector3(-0.3, -0.62, 0.7).normalize();
  const T1 = T0.clone().addScaledVector(td, 0.34);
  const T2 = T1.clone().addScaledVector(new THREE.Vector3(-0.35, -0.8, 0.2).normalize(), 0.28);
  parts.push(sweep([T0, T1, T2], (t) => {
    const rr = 0.19 * (1 - 0.1 * t) * (t > 0.78 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.78) / 0.22) ** 2)) : 1);
    return [rr, rr];
  }, 9, 8));
  const m = mergeGeometries(parts.map((x) => { x.deleteAttribute('uv'); return x; })) as THREE.BufferGeometry;
  parts.forEach((x) => x.dispose());
  return m;
});

/** Horma de zapato unitaria: ancho 1 (x ∈ ±0,5), largo 1 (z ∈ [−0,32, 0,68]), alto 1 en el tobillo. */
const FOOT_W: readonly (readonly [number, number])[] = [[-0.32, 0.76], [-0.05, 0.9], [0.35, 1.0], [0.58, 0.88], [0.68, 0.55]];
const LAST = () => sg('last', () => {
  const g = new THREE.SphereGeometry(1, 22, 14);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const zz = z * 0.5 + 0.18;
    const w = curve(FOOT_W, zz);
    const hz = curve([[-0.32, 0.85], [-0.1, 1.0], [0.2, 0.7], [0.45, 0.5], [0.68, 0.38]], zz);
    p.setXYZ(i, x * 0.5 * w, Math.pow(Math.max(0, y), 0.5) * hz, zz);
  }
  g.computeVertexNormals();
  return g;
});
/** Suela unitaria (contorno del pie, alto 1). */
const SOLE = () => sg('sole', () => {
  const sh = new THREE.Shape();
  const N = 14;
  for (let i = 0; i <= N; i++) { const zz = -0.32 + (i / N); const w = curve(FOOT_W, zz) * 0.5; i === 0 ? sh.moveTo(w, zz) : sh.lineTo(w, zz); }
  for (let i = N; i >= 0; i--) { const zz = -0.32 + (i / N); sh.lineTo(-curve(FOOT_W, zz) * 0.5, zz); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.04, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(Math.PI / 2);
  g.translate(0, 1.2, 0);
  g.scale(1, 1 / 1.4, 1);
  return g;
});

// ───────────────────────── cuerpo ─────────────────────────

interface Body {
  S: number; FH: number; headH: number; hw: number; hh: number; hd: number; headC: number;
  chinY: number; shY: number; chestY: number; waistY: number; hipY: number; crotchY: number; kneeY: number; ankleY: number;
  sw: number; cw: number; ww: number; hipW: number; belly: number; armR: number; neckR: number;
  thighR: number; kneeR: number; ankleR: number; legX: number; dz: number; fem: boolean; bust: number;
}

function bodyOf(t: Traits, hq = false): Body {
  const fem = t.gender === 'female';
  const S = H_SCALE[t.height] * A_SCALE[t.age];
  const FH = 2.133 * S;
  // En alta definición, proporciones más humanas: cabeza ~6,5 veces en la altura y cara más angosta.
  const real = hq && t.age !== 'child';
  const hr = HEAD_RATIO[t.age] * (real ? 0.84 : 1);
  const headH = FH * hr;
  const hh = headH / 2, hw = headH * (real ? 0.375 : 0.43), hd = headH * (real ? 0.45 : 0.46);
  const neckBase = FH * HEAD_RATIO[t.age] * 0.43;
  const chinY = FH - headH;
  const headC = chinY + hh;
  const shY = chinY - headH * 0.1;
  const lanky = t.build === 'lanky';
  const crotchY = shY * (t.age === 'child' ? 0.565 : lanky ? 0.62 : 0.6);
  const b = BUILD[t.build];
  const k = 0.01 * S * (t.age === 'child' ? 1.12 : 1);
  let s: number = b.s, w: number = b.w, bg: number = b.bg;
  if (t.age === 'middle') bg += 2;
  if (fem) { s -= 1.5; w -= 2; }
  const sw = s * k, ww = w * k, belly = bg * k;
  const hipW = (w + bg * 0.6 + 2) * k + (fem && t.age !== 'child' ? 0.012 * S : 0);
  const cw = Math.max(ww + belly * 0.3, sw * (t.build === 'muscular' ? 0.9 : 0.85));
  const thighR = hipW * (lanky ? 0.42 : 0.47);
  return {
    S, FH, headH, hw, hh, hd, headC, chinY, shY,
    chestY: shY * 0.89, waistY: shY * 0.77, hipY: shY * 0.665, crotchY,
    kneeY: crotchY * 0.53, ankleY: FH * 0.04,
    sw, cw, ww, hipW, belly, armR: b.a * k * 0.5 * (t.build === 'muscular' ? 1.05 : 1.0) + 0.004,
    neckR: neckBase * (t.build === 'muscular' ? 0.45 : 0.38) * (real ? 0.92 : 1),
    thighR, kneeR: thighR * 0.68, ankleR: thighR * 0.5, legX: hipW * 0.5,
    dz: t.build === 'stocky' ? 0.72 : t.build === 'muscular' ? 0.68 : 0.62, fem,
    bust: fem && (t.age === 'adult' || t.age === 'middle' || t.age === 'senior' || t.age === 'teen') ? 0.028 * S : 0,
  };
}

// ───────────────────────── constructor ─────────────────────────

export interface PersonModel {
  root: THREE.Group;
  /** Libera la geometría propia (la compartida y los materiales los libera el motor). */
  dispose(): void;
  /** Mallas tras fusionar por material (≈ draw calls por pase). */
  meshes: number;
  /** Piezas modeladas antes de fusionar. */
  parts: number;
  /** Dedos modelados (4 + pulgar por mano). */
  fingers: number;
  /** Centro y alto de la cabeza (para el retrato). */
  head: { y: number; h: number };
  /** Subvariante del peinado (0–2; −1 sin pelo). */
  hairVariant: number;
}

type Mat = THREE.Material;

class Kit {
  root = new THREE.Group();
  own: THREE.BufferGeometry[] = [];
  meshes = 0;
  /** Capa de lo que se está modelando; con `isolate` solo se conservan las piezas de esa capa. */
  layer: WearLayer = 'body';
  isolate?: WearLayer;
  add(geo: THREE.BufferGeometry, mat: Mat, parent: THREE.Object3D, p?: THREE.Vector3, s?: THREE.Vector3 | number, cast = true): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.copy(p);
    if (s !== undefined) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.copy(s);
    m.castShadow = cast && !(mat as THREE.MeshStandardMaterial).transparent;
    m.receiveShadow = true;
    if (this.isolate && this.layer !== this.isolate) { this.meshes++; return m; }
    parent.add(m);
    this.meshes++;
    return m;
  }
  /** Geometría propia (se libera con el personaje). */
  g<T extends THREE.BufferGeometry>(geo: T): T {
    this.own.push(geo);
    return geo;
  }
}

/** Opciones de pose (celebración): `cheer` 0 = reposo, 1 = brazos arriba con manos abiertas. */
export interface PoseOpts {
  cheer?: number;
  /** QA: sin manos (para medir su coste en draw calls). */
  hands?: boolean;
  /** Retrato: iris con el color de `eyes` y pupila (en la multitud no se distingue). */
  portrait?: boolean;
  /** Caminata: fase del ciclo (0–1; dos pasos). Piernas y brazos alternos, cadera que sube y baja. */
  walk?: number;
  /** Wear Them!: modela solo esta capa (icono de la prenda, "maniquí invisible"). */
  isolate?: WearLayer;
  /** Alta definición (personaje grande de Wear Them!, retratos): más polígonos en cabeza, manos y prendas. */
  hq?: boolean;
}

/**
 * Parámetros de la marcha de una persona (sin construir el modelo): amplitud del muslo, longitud del ciclo
 * (dos pasos, en unidades de mundo) y duración. La vista desplaza a quien camina a esa velocidad → sin patinar.
 */
export function gaitOf(t: Traits): { amp: number; stride: number; periodMs: number; legLen: number } {
  const B = bodyOf(t);
  const amp = t.age === 'senior' ? 0.25 : t.age === 'child' ? 0.36 : 0.34;
  const hipStand = B.crotchY + B.thighR * 0.4;
  const legLen = hipStand - B.ankleY;
  const periodMs = t.age === 'senior' ? 1300 : t.age === 'child' ? 860 : 1080;
  return { amp, stride: 4 * legLen * Math.sin(amp), periodMs, legLen };
}

/** Ángulos de la pierna `sx` en la fase `ph` (rad): muslo hacia delante y flexión de rodilla. */
function legAngles(ph: number, sx: number, amp: number): { th: number; kn: number } {
  const p = ph + (sx < 0 ? 0 : Math.PI);
  const c = Math.cos(p);
  const th = amp * Math.sin(p);
  // balanceo (el muslo avanza): la rodilla se dobla para que el pie libre no toque el suelo; apoyo: casi recta
  const kn = c > 0 ? (amp / 0.34) * 1.0 * Math.pow(c, 1.4) : 0.1 * -c * Math.max(0, Math.sin(p));
  return { th, kn };
}

export function buildPerson(t: Traits, opts: PoseOpts = {}): PersonModel {
  const cheer = Math.min(1, Math.max(0, opts.cheer ?? 0));
  const sig = traitsSignature(t);
  const rng = mulberry32(hashStr(sig));
  const B = bodyOf(t, !!(opts.hq || opts.portrait));
  const K = new Kit();
  K.isolate = opts.isolate;
  const { S } = B;
  const u = S; // unidad de detalle proporcional
  const skin = skinMat(t.skin);
  const fem = B.fem;
  const outer = t.outer;
  const longSleeve = !(t.top === 'tshirt' || t.top === 'dress') || !!outer;
  const tank = t.top === 'tshirt' && !!t.sleeveless && !outer;
  // sentado: la pelvis baja hasta el asiento (o sube, si es un niño: los pies cuelgan)
  const sitting = isSitting(t);
  const hipStand = B.crotchY + B.thighR * 0.4;
  const walkOn = opts.walk !== undefined && !sitting;
  const gait = gaitOf(t);
  const wph = walkOn ? (opts.walk as number) * Math.PI * 2 : 0;
  // al caminar, la cadera baja lo justo para que el pie de apoyo toque el suelo (sube y baja en cada paso)
  let walkDrop = 0;
  if (walkOn) {
    const Lt0 = hipStand - B.kneeY, Ls0 = B.kneeY - B.ankleY;
    const dl = (sx: number) => { const a = legAngles(wph, sx, gait.amp); return Lt0 * (1 - Math.cos(a.th)) + Ls0 * (1 - Math.cos(a.th - a.kn)); };
    walkDrop = Math.min(dl(-1), dl(1));
  }
  const hipH = sitting ? SEAT_H + B.thighR * 0.85 : hipStand - walkDrop;
  const drop = hipStand - hipH;
  const hips = new THREE.Group(); // pelvis, falda y vestido (bajan con el cuerpo al sentarse)
  hips.position.y = -drop;
  K.root.add(hips);
  /** Al sentarse, la tela por debajo de la ingle gira hacia delante sobre los muslos. */
  const sitFold = (x: number, y: number, z: number): [number, number, number] => {
    const yp = B.crotchY + 0.03 * u;
    if (y >= yp) return [x, y, z];
    const d = yp - y;
    const e = smooth(0, 0.1 * u, d);
    const L = (hipStand - B.kneeY) * 0.95; // hasta la rodilla va sobre el muslo; lo que sobra cae
    const dd = Math.min(d, L);
    const phi = (Math.PI / 2) * 0.88 * e;
    const kx = 1 - 0.32 * e; // la tela se ciñe a los muslos (sin disco de vuelo)
    const zc = z * (1 - 0.55 * e);
    return [x * kx, yp - dd * Math.cos(phi) + B.thighR * 0.6 * e - Math.max(0, d - dd) * 0.9, zc + dd * Math.sin(phi) + B.thighR * 0.3 * e];
  };

  // ── materiales de ropa ──
  const fabricOfTop = t.top === 'sweater' ? 'knit' : t.top === 'hoodie' ? 'fleece' : t.top === 'jacket' ? 'twill' : 'cotton';
  const topSpec: ClothSpec = { fabric: fabricOfTop, color: t.topColor, pattern: t.topPattern };
  const topMat = clothMat(topSpec);
  const trimMat = clothMat({ fabric: t.top === 'sweater' || t.top === 'hoodie' ? 'rib' : fabricOfTop, color: t.topColor, shade: 0.14 });
  const botColor = t.bottomsColor ?? 'blue';
  const botMat = t.bottoms === 'none' ? topMat
    : clothMat({ fabric: t.bottoms === 'jeans' ? 'denim' : t.bottoms === 'trousers' ? 'twill' : 'cotton', color: botColor, bottom: true });
  // prenda exterior (Wear Them!): abrigo de paño, impermeable de nailon brillante o chaqueta de plumas
  const outerC: WearColor = t.outerColor ?? 'beige';
  const outerFab: Fabric = outer === 'coat' ? 'twill' : 'nylon';
  const outerMat = outer ? wearMat(outerFab, outerC) : topMat;
  const outerTrim = outer ? wearMat(outer === 'puffer' ? 'rib' : outerFab, outerC, 0.18) : trimMat;

  const upper = new THREE.Group(); // todo lo que se inclina con la edad
  K.root.add(upper);
  upper.position.y = B.hipY - drop;
  const upperOff = -B.hipY; // los hijos usan y absoluta sumando este offset
  if (t.age === 'senior') upper.rotation.x = 0.11;
  else if (t.age === 'middle' && t.build === 'stocky') upper.rotation.x = 0.025;
  // contrapposto sutil: pierna de apoyo determinista; hombros compensan la cadera
  const wSide = rng() < 0.5 ? -1 : 1;
  const shiftK = t.age === 'child' ? 0.4 : t.age === 'senior' ? 0.5 : 1;
  upper.rotation.z = wSide * 0.016 * shiftK;
  if (walkOn) {
    // hombros en contra de la cadera, leve inclinación hacia delante y balanceo lateral sobre el pie de apoyo
    upper.rotation.y = 0.07 * Math.sin(wph);
    upper.rotation.x += 0.03;
    upper.rotation.z = 0.018 * Math.cos(wph * 2) * (Math.sin(wph) > 0 ? 1 : -1) * 0.5;
  }
  const U = (x: number, y: number, z: number) => v3(x, y + upperOff, z);

  // ── torso (prenda superior) ──
  const torsoProfile: [number, number][] = [];
  const dress = t.top === 'dress';
  if (dress) {
    torsoProfile.push(
      [B.hipW * 2.1, B.kneeY + 0.01 * u], [B.hipW * 1.62, B.crotchY - 0.02 * u], [B.hipW * 1.15, B.hipY],
      [B.ww * 1.0 + B.belly * 0.6, B.waistY],
    );
  } else {
    torsoProfile.push([B.hipW * 1.04 + B.belly * 0.5, B.hipY - 0.07 * u], [B.hipW + B.belly * 0.45, B.hipY], [B.ww + B.belly * 0.8, B.waistY]);
  }
  torsoProfile.push(
    [B.cw, B.chestY], [B.sw * 0.97, B.shY - 0.07 * u], [B.sw * 0.86, B.shY - 0.022 * u],
    [B.sw * 0.55, B.shY + 0.012 * u], [B.neckR * 1.35, B.shY + 0.032 * u], [B.neckR * 1.1, B.shY + 0.046 * u],
  );
  const depthAt = (y: number) => curve([[B.hipY, B.dz + 0.04], [B.waistY, B.dz], [B.chestY, B.dz + 0.06], [B.shY, B.dz - 0.04]], y);
  const bulge = (y: number, front: number) => {
    let z = 0;
    if (B.belly > 0) z += B.belly * 0.9 * Math.exp(-(((y - B.waistY) / (0.13 * u)) ** 2)) * front;
    if (B.bust > 0) z += B.bust * Math.exp(-(((y - B.chestY) / (0.06 * u)) ** 2)) * front ** 3;
    return z;
  };
  const torsoG = K.g(lathe(torsoProfile, 40, 36));
  {
    const pos = torsoG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z0 = pos.getZ(i);
      let y = pos.getY(i);
      const r = Math.hypot(x, z0) || 1;
      const front = Math.max(0, z0 / r);
      let z = z0 * depthAt(y) + bulge(y, front) * (z0 > 0 ? 1 : 0);
      let xx = x;
      const ph = Math.atan2(x, z0);
      if (dress && y < B.waistY) {
        const fl = smooth(B.waistY, B.kneeY, y);
        const k2 = 1 + (0.06 * Math.sin(ph * 8) + 0.025 * Math.sin(ph * 3 + 1)) * fl;
        xx *= k2; z *= k2;
      } else if (y < B.shY - 0.05 * u) {
        // pliegues de tela: tirones diagonales desde la axila y ondas en el bajo
        const mid = smooth(B.hipY - 0.07 * u, B.waistY, y) * (1 - smooth(B.chestY - 0.02 * u, B.shY - 0.05 * u, y));
        const hem = 1 - smooth(B.hipY - 0.07 * u, B.waistY, y);
        const kf = t.top === 'sweater' ? 0.5 : t.top === 'jacket' ? 0.8 : 1;
        const fold = kf * (0.014 * mid * Math.sin(ph * 5 + (y / (0.07 * u)) * (x > 0 ? 1 : -1)) + 0.012 * hem * Math.sin(ph * 9));
        xx *= 1 + fold; z *= 1 + fold;
      }
      if (sitting && dress) [xx, y, z] = sitFold(xx, y, z);
      pos.setXYZ(i, xx, y + upperOff * 0, z);
    }
    torsoG.computeVertexNormals();
    cylUV(torsoG, B.cw);
  }
  // el vestido baja por debajo de la cadera: va al grupo raíz; el resto, al superior
  const torsoParent = dress ? hips : upper;
  K.layer = tank ? 'body' : 'top';
  const tm = K.add(torsoG, tank ? skin : topMat, torsoParent);
  if (!dress) tm.position.y = upperOff;
  K.layer = 'body';
  const frontZ0 = (y: number) => {
    // radio del perfil (aprox. lineal) × profundidad + bultos
    let r = 0;
    const pts = torsoProfile;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as [number, number], b = pts[i] as [number, number];
      if (y >= a[1] && y <= b[1]) { r = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); break; }
    }
    return r * depthAt(y) + bulge(y, 1);
  };
  /** Deforma un torno de prenda con la misma sección del torso (profundidad, barriga y pecho). */
  const shapeShell = (g: THREE.BufferGeometry, fold = 0): THREE.BufferGeometry => {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z0 = pos.getZ(i);
      let y = pos.getY(i);
      const r = Math.hypot(x, z0) || 1;
      const front = Math.max(0, z0 / r);
      let z = z0 * depthAt(y) + bulge(y, front) * (z0 > 0 ? 1 : 0);
      let xx = x;
      if (fold) {
        const ph = Math.atan2(x, z0);
        const k2 = 1 + fold * Math.sin(ph * 7 + y * 9) * smooth(B.shY - 0.05 * u, B.chestY - 0.1 * u, y);
        xx *= k2; z *= k2;
      }
      if (sitting && y < B.crotchY) [xx, y, z] = sitFold(xx, y, z);
      pos.setXYZ(i, xx, y, z);
    }
    g.computeVertexNormals();
    return g;
  };

  // ── camiseta sin mangas (tank top): el torso es piel; la tela, un tubo hasta el pecho y dos tirantes ──
  if (tank) {
    K.layer = 'top';
    const yCut = B.chestY + 0.05 * u;
    const pts = torsoProfile.filter(([, y]) => y < yCut).map(([r, y]) => [r * 1.012 + 0.002 * u, y] as [number, number]);
    pts.push([profR(torsoProfile, yCut) * 1.012 + 0.002 * u, yCut]);
    const tg = K.g(cylUV(shapeShell(lathe(pts, 40, 24)), B.cw));
    K.add(tg, topMat, upper, v3(0, upperOff, 0));
    const hem = K.add(K.g(new THREE.TorusGeometry(1, 0.008 * u, 5, 40)), trimMat, upper, U(0, yCut, 0));
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(profR(torsoProfile, yCut) * 1.015, (profR(torsoProfile, yCut) * 1.015) * (depthAt(yCut) + 0.02), 1);
    for (const sx of [-1, 1]) {
      const x = sx * (B.neckR * 1.55 + 0.012 * u);
      const yTop = B.shY + 0.03 * u;
      const fr = (y: number) => frontZ0(y) + 0.006 * u;
      const bk = (y: number) => -(profR(torsoProfile, y) * depthAt(y)) - 0.006 * u;
      const sp = [
        U(x * 1.08, yCut - 0.005 * u, fr(yCut) * 0.97), U(x, (yCut + yTop) / 2, fr((yCut + yTop) / 2) * 0.9),
        U(x, yTop, 0.012 * u), U(x, (yCut + yTop) / 2, bk((yCut + yTop) / 2) * 0.9), U(x * 1.08, yCut - 0.005 * u, bk(yCut) * 0.97),
      ];
      K.add(K.g(sweep(sp, () => [0.026 * u, 0.0055 * u], 20, 6)), topMat, upper);
    }
    K.layer = 'body';
  }

  // ── prenda exterior (Wear Them!) ──
  let outerProf: [number, number][] | null = null;
  if (outer) {
    K.layer = 'outer';
    const th = outer === 'puffer' ? 0.05 * u : 0.026 * u;
    const wide = dress || t.bottoms === 'skirt';
    const base: [number, number][] = [
      [B.hipW + B.belly * 0.45, B.hipY], [B.ww + B.belly * 0.8, B.waistY], [B.cw, B.chestY], [B.sw * 0.97, B.shY - 0.07 * u],
      [B.sw * 0.86, B.shY - 0.022 * u], [B.sw * 0.55, B.shY + 0.012 * u], [B.neckR * 1.5, B.shY + 0.034 * u],
    ];
    const prof: [number, number][] = [];
    if (outer === 'coat') {
      const hemY = B.kneeY + 0.05 * u;
      prof.push([wide ? B.hipW * 1.85 : B.hipW * 1.46, hemY], [wide ? B.hipW * 1.55 : B.hipW * 1.3, B.crotchY], [B.hipW * 1.12 + B.belly * 0.5, B.hipY - 0.07 * u]);
    } else if (outer === 'raincoat') {
      const hemY = B.crotchY - (B.crotchY - B.kneeY) * 0.42;
      prof.push([wide ? B.hipW * 1.6 : B.hipW * 1.36, hemY], [wide ? B.hipW * 1.42 : B.hipW * 1.26, B.crotchY], [B.hipW * 1.12 + B.belly * 0.5, B.hipY - 0.07 * u]);
    } else {
      prof.push([B.hipW * 1.06 + B.belly * 0.5, B.hipY - 0.1 * u], [B.hipW * 1.1 + B.belly * 0.5, B.hipY - 0.06 * u]);
    }
    for (const [r, y] of base) prof.push([r + th, y]);
    prof.push([B.neckR * 1.42 + th * 0.6, B.shY + 0.05 * u]);
    outerProf = prof;
    let og: THREE.BufferGeometry = lathe(prof, 44, outer === 'puffer' ? 80 : 44);
    if (outer === 'puffer') quilt(og, 0.085 * u, 0.06, B.hipY);
    og = shapeShell(og, outer === 'coat' ? 0.008 : 0.012);
    cylUV(og, B.cw);
    K.add(K.g(og), outerMat, upper, v3(0, upperOff, 0));
    K.layer = 'body';
  }
  /** Delante de la prenda más exterior a la altura y (brazos, bufanda, tirantes, botones). */
  const frontZ = (y: number) => (outerProf && y >= (outerProf[0] as [number, number])[1] ? profR(outerProf, y) * depthAt(y) + bulge(y, 1) : frontZ0(y));

  // ── cuello y cabeza ──
  const neckG = sg(`neck`, () => new THREE.CylinderGeometry(1, 1.08, 1, 16, 1, true));
  K.add(neckG, skin, upper, U(0, (B.shY + B.chinY + B.hh * 0.5) / 2, -0.01 * u), v3(B.neckR, B.chinY + B.hh * 0.5 - B.shY, B.neckR * 0.95));

  const head = new THREE.Group();
  head.position.copy(U(0, B.headC, 0.01 * u));
  head.rotation.z = (rng() - 0.5) * 0.08;
  head.rotation.y = (rng() - 0.5) * 0.12;
  head.rotation.x = t.age === 'senior' ? -0.06 : (rng() - 0.5) * 0.04; // el mayor se encorva pero mira al frente
  if (walkOn) head.rotation.y -= upper.rotation.y * 0.7; // la mirada se mantiene al frente
  upper.add(head);
  const hq = !!(opts.hq || opts.portrait);
  const jawK = t.age === 'child' ? 0.12 : fem ? 0.24 : t.build === 'stocky' ? 0.14 : 0.19;
  /** Elipsoide base del cráneo (pelo, barba y gorros se apoyan en él: no heredan nariz ni labios). */
  const headPt = (d: THREE.Vector3, r: number, out = new THREE.Vector3()) => {
    const jaw = d.y < 0 ? 1 - jawK * Math.pow(-d.y, 1.6) : 1;
    const back = d.z < 0 ? 0.96 : 1;
    const chin = d.y < -0.55 && d.z > 0 ? (-d.y - 0.55) * 0.12 : 0;
    return out.set(d.x * B.hw * jaw * r, d.y * B.hh * r, (d.z * B.hd * back + chin * B.hd) * r);
  };
  // ── modelado de la cara: campo de relieve suave (sumas de gaussianas anisótropas) sobre el elipsoide ──
  // Coordenadas frontales: ux = d.x (derecha), uy = d.y (arriba). Ojos en uy ≈ −0.06, punta de la nariz −0.3,
  // boca −0.46, mentón −0.76. Todo el relieve se apaga hacia los lados y la nuca (peso fz).
  const G = (x: number, y: number, sx: number, sy: number) => Math.exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy));
  const kid = t.age === 'child';
  const featK = kid ? 0.6 : 1; // los niños: rasgos más suaves
  const noseK = (kid ? 0.6 : fem ? 0.85 : 1) * (t.build === 'stocky' ? 1.08 : 1);
  const MOUTH_Y = -0.465, MOUTH_W = fem ? 0.185 : 0.2;
  const mouthLine = (x: number) => MOUTH_Y + 0.024 * Math.pow(x / MOUTH_W, 2); // comisuras algo arriba: sonrisa suave
  const sculpt = (d: THREE.Vector3): number => {
    const ux = d.x, uy = d.y, ax = Math.abs(ux);
    let k = 0;
    // cráneo: occipital y parietales llenos, frente que se inclina hacia atrás arriba, sienes hundidas
    k += 0.04 * smooth(0.1, -0.7, d.z) * smooth(-0.5, 0.3, uy);
    k += 0.02 * smooth(0.3, 0.9, uy) * smooth(-0.2, 0.4, d.z) * -1;
    k -= 0.035 * G(ax - 0.86, uy - 0.12, 0.14, 0.22) * smooth(-0.3, 0.2, d.z);
    const fz = smooth(0.12, 0.62, d.z);
    if (fz <= 0) return k;
    let f = 0;
    // arco superciliar y frente
    f += 0.038 * featK * G(ux, uy - 0.13, 0.52, 0.07) * (fem ? 0.6 : 1);
    f += 0.012 * G(ux, uy - 0.42, 0.5, 0.25);
    // cuencas de los ojos (el párpado y el globo van dentro)
    f -= 0.06 * featK * G(ax - 0.35, uy + 0.05, 0.17, 0.105);
    f -= 0.025 * G(ax - 0.17, uy + 0.04, 0.06, 0.08); // lagrimal, junto al puente
    // nariz: puente angosto que crece hacia la punta; aletas; columela; surco nasogeniano
    {
      const tN = Math.min(1, Math.max(0, (0.06 - uy) / 0.36));
      const fade = uy > 0.06 ? G(0, uy - 0.06, 1, 0.06) : uy < -0.3 ? G(0, uy + 0.3, 1, 0.045) : 1;
      const w = 0.055 + 0.055 * tN;
      f += noseK * (0.025 + 0.16 * Math.pow(tN, 1.5)) * Math.exp(-(ux * ux) / (w * w)) * fade;
      f += noseK * 0.05 * G(ax - 0.105, uy + 0.305, 0.065, 0.05); // aletas
      f -= 0.02 * G(ax - 0.1, uy + 0.355, 0.04, 0.02); // fosas (sombra)
      f -= 0.02 * featK * G(ax - 0.27, uy + 0.4, 0.035, 0.12) * (1 - smooth(-0.55, -0.62, uy));
    }
    // pómulos y mejillas (las mejillas se hunden un poco en el adulto delgado)
    f += 0.04 * G(ax - 0.5, uy + 0.17, 0.17, 0.12);
    if (!kid) f -= (t.build === 'slim' ? 0.025 : 0.012) * G(ax - 0.52, uy + 0.47, 0.13, 0.12);
    else f += 0.02 * G(ax - 0.45, uy + 0.35, 0.2, 0.16);
    // boca: filtrum, labios carnosos y línea de la boca; surco mentolabial y mentón
    const ml = mouthLine(ux);
    const inMouth = 1 - smooth(MOUTH_W * 0.8, MOUTH_W * 1.08, ax);
    f -= 0.012 * G(ux, uy + 0.4, 0.03, 0.035);
    f += 0.045 * featK * G(ux, uy - (ml + 0.028), MOUTH_W * 0.85, 0.032) * inMouth;
    f += (fem ? 0.055 : 0.045) * featK * G(ux, uy - (ml - 0.04), MOUTH_W * 0.72, 0.038) * inMouth;
    f -= 0.03 * G(ux, uy - ml, MOUTH_W * 1.05, 0.009);
    f -= 0.025 * featK * G(ux, uy + 0.6, 0.16, 0.035);
    f += (fem ? 0.04 : 0.06) * featK * G(ux, uy + 0.74, fem ? 0.15 : 0.2, 0.1);
    // mandíbula: ángulo marcado en el hombre adulto
    if (!fem && !kid) f += 0.02 * G(ax - 0.62, uy + 0.62, 0.12, 0.1);
    return k + f * fz;
  };
  /** Superficie de la cara (con relieve) en la dirección d. */
  const facePt = (d: THREE.Vector3, r: number, out = new THREE.Vector3()) => headPt(d, r * (1 + sculpt(d)), out);
  const faceDir = (ux: number, uy: number) => v3(ux, uy, Math.sqrt(Math.max(0.02, 1 - ux * ux - uy * uy)));
  /** Punto de la superficie de la cara para coordenadas frontales (ux, uy). */
  const face = (ux: number, uy: number, lift = 0) => facePt(faceDir(ux, uy), 1 + lift);
  /** Normal real de la cara con relieve (diferencias finitas sobre la superficie). */
  const faceN = (ux: number, uy: number) => {
    const e = 0.012;
    const a = face(ux + e, uy), b = face(ux - e, uy), c = face(ux, uy + e), dd = face(ux, uy - e);
    return a.sub(b).cross(c.sub(dd)).normalize();
  };
  /** Sfera unidad deformada según la cabeza con radio r(dir) (pelo, barba). */
  const shell = (rf: (d: THREE.Vector3) => number, w = 40, h = 30): THREE.BufferGeometry => {
    const g = K.g(new THREE.SphereGeometry(1, w, h, -Math.PI / 2));
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const d = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      headPt(d, rf(d), o);
      pos.setXYZ(i, o.x, o.y, o.z);
    }
    g.computeVertexNormals();
    return g;
  };
  /**
   * Parche que se ciñe a la cara: rejilla en (ux, uy) entre y0(x) y y1(x), levantada `lift(x, v)` sobre la superficie
   * (v ∈ [0,1] de y0 a y1). Labios, cejas, párpados pintados: siguen el relieve sin flotar.
   */
  const facePatch = (x0: number, x1: number, y0: (x: number) => number, y1: (x: number) => number, lift: (x: number, v: number) => number, nx = 18, ny = 6): THREE.BufferGeometry => {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx, v = j / ny;
        const y = y0(x) + (y1(x) - y0(x)) * v;
        const p = face(x, y, lift(x, v));
        pos.push(p.x, p.y, p.z);
        uv.push(i / nx, v);
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = K.g(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  {
    // cabeza con relieve: más fina en el personaje grande
    const [w, h] = hq ? [128, 96] : [64, 48];
    const g = K.g(new THREE.SphereGeometry(1, w, h, -Math.PI / 2));
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const d = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      facePt(d, 1, o);
      pos.setXYZ(i, o.x, o.y, o.z);
    }
    g.computeVertexNormals();
    K.add(g, skin, head);
  }

  // orejas: concha aplanada + hélice (borde enrollado) + lóbulo
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.copy(v3(sx * B.hw * 0.95, -B.hh * 0.1, -B.hd * 0.08));
    ear.rotation.y = sx * 0.42;
    head.add(ear);
    const eh = B.hh * 0.22, ew = B.hw * 0.13;
    K.add(SPH(), skin, ear, v3(sx * ew * 0.25, 0, 0), v3(ew * 0.45, eh, ew * 1.0));
    const rim = K.add(K.g(new THREE.TorusGeometry(1, 0.17, 8, hq ? 28 : 16, Math.PI * 1.45)), skin, ear, v3(sx * ew * 0.55, eh * 0.05, 0), v3(ew * 0.95, eh * 0.95, ew * 0.95));
    rim.rotation.y = sx * Math.PI / 2;
    rim.rotation.x = -Math.PI * 0.2;
    K.add(SPH(), skin, ear, v3(sx * ew * 0.45, -eh * 0.78, ew * 0.1), v3(ew * 0.38, eh * 0.24, ew * 0.42));
    K.add(SPH_LO(), skinShade(t.skin, 0.28, 'ear'), ear, v3(sx * ew * 0.62, -eh * 0.05, ew * 0.15), v3(ew * 0.2, eh * 0.4, ew * 0.35), false);
  }
  const orient = (m: THREE.Object3D, n: THREE.Vector3) => m.quaternion.setFromUnitVectors(Z, n);

  // ojos: globo dentro de la cuenca, iris con pupila, párpados (superior e inferior) que dan la forma almendrada
  const eyeY = -0.06, eyeX = 0.35;
  const eyeR = B.hw * (kid ? 0.15 : hq ? 0.152 : 0.128);
  const eyeW = B.hw * (kid ? 0.195 : 0.17); // medida de referencia (gafas)
  const lidMat = skin;
  const browHex = mixHex(HAIR_ALBEDO[t.hairColor ?? t.beardColor ?? 'brown'], '#000000', hq ? 0.55 : 0.35);
  for (const sx of [-1, 1]) {
    const n0 = v3(sx * 0.14, 0.02, 1).normalize(); // mirada al frente (un poco hacia fuera)
    const surf = face(sx * eyeX, eyeY, 0);
    const c = surf.clone().addScaledVector(n0, -eyeR * 0.45);
    const eye = new THREE.Group();
    eye.position.copy(c);
    orient(eye, n0);
    head.add(eye);
    K.add(SPH(), eyeWhiteMat(), eye, undefined, eyeR);
    const eyeCol = t.eyes ? EYE_HEX[t.eyes] : undefined;
    const irisC = new THREE.CircleGeometry(1, hq ? 32 : 18);
    K.add(K.g(irisC), irisMat(eyeCol), eye, v3(0, 0, eyeR * 0.985), eyeR * (hq ? 0.56 : 0.5), false);
    K.add(K.g(new THREE.CircleGeometry(1, hq ? 24 : 12)), irisMat('#050403'), eye, v3(0, 0, eyeR * 0.995), eyeR * (hq ? 0.25 : 0.22), false);
    K.add(SPH_LO(), glintMat(), eye, v3(-eyeR * 0.2, eyeR * 0.22, eyeR * 0.98), eyeR * 0.08, false);
    // párpado superior: casquete de esfera algo mayor que el globo, cubre ~40% de arriba; pliegue encima
    const upT = hq ? 1.28 : 1.15, loT = hq ? 1.2 : 0.95;
    const upL = K.g(new THREE.SphereGeometry(1, hq ? 32 : 18, hq ? 12 : 8, 0, Math.PI, 0, upT));
    const ul = K.add(upL, lidMat, eye, undefined, v3(eyeR * 1.07, eyeR * 1.07, eyeR * 1.07));
    ul.rotation.x = -0.12;
    ul.rotation.z = sx * -0.08;
    const loL = K.g(new THREE.SphereGeometry(1, hq ? 32 : 18, hq ? 8 : 6, 0, Math.PI, Math.PI - loT, loT));
    const ll = K.add(loL, lidMat, eye, undefined, v3(eyeR * 1.05, eyeR * 1.05, eyeR * 1.05));
    ll.rotation.x = 0.1;
    // línea de pestañas (borde del párpado superior)
    const lashG = K.g(new THREE.TorusGeometry(eyeR * 1.075, eyeR * (fem ? 0.09 : 0.06), 5, hq ? 24 : 14, Math.PI * 0.9));
    const lash = K.add(lashG, flatMat('#1b1310', 0.7), eye, v3(0, eyeR * 0.04, eyeR * 0.05), undefined, false);
    lash.rotation.x = -Math.PI / 2 + (hq ? 0.41 : 0.55);
    lash.rotation.z = Math.PI * 0.05;
    if (fem) {
      const wing = K.add(K.g(new THREE.CapsuleGeometry(eyeR * 0.06, eyeR * 0.35, 2, 4)), flatMat('#1b1310', 0.7), eye, v3(sx * eyeR * 1.0, eyeR * 0.3, eyeR * 0.3), undefined, false);
      wing.rotation.z = sx * -0.8;
    }
    // cejas: parche sobre el arco superciliar, grueso dentro y fino fuera, con arco
    const bx0 = 0.15, bx1 = 0.6;
    const archY = (x: number) => 0.115 + (fem ? 0.05 : 0.03) * Math.sin(Math.PI * Math.min(1, (x - bx0) / (bx1 - bx0)) * 0.9);
    const thick = (x: number) => (fem ? 0.03 : 0.045) * (hq ? 1.3 : 1) * (1 - 0.6 * ((x - bx0) / (bx1 - bx0)));
    const bg = facePatch(bx0, bx1, (x) => archY(x) - thick(x) / 2, (x) => archY(x) + thick(x) / 2, () => 0.012, 14, 3);
    if (sx < 0) {
      // espejo: invierte x y el orden de las caras
      const pp = bg.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pp.count; i++) pp.setX(i, -pp.getX(i));
      const ix = bg.getIndex() as THREE.BufferAttribute;
      for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
      bg.computeVertexNormals();
    }
    K.add(bg, flatMat(browHex, 0.85), head, undefined, undefined, false);
  }
  // mejillas (niños y mujeres): rubor suave
  if (kid || fem) {
    for (const sx of [-1, 1]) {
      const m = K.add(K.g(new THREE.CircleGeometry(B.hw * 0.15, 20)), blushMat(), head, face(sx * 0.5, -0.27, 0.02), undefined, false);
      orient(m, faceN(sx * 0.5, -0.27));
    }
  }
  // boca: labios como parches de color sobre el relieve + línea de la boca
  const beardLift = t.facialHair === 'beard' ? 0.1 : 0;
  {
    const lm = lipMat(t.skin, fem && !kid ? 0.5 : 0.28);
    const up = facePatch(-MOUTH_W, MOUTH_W, (x) => mouthLine(x), (x) => mouthLine(x) + 0.05 * Math.pow(Math.max(0, 1 - Math.pow(x / MOUTH_W, 2)), 0.55), () => 0.004 + beardLift, hq ? 28 : 16, hq ? 6 : 3);
    K.add(up, lm, head, undefined, undefined, false);
    const lo = facePatch(-MOUTH_W * 0.86, MOUTH_W * 0.86, (x) => mouthLine(x) - (fem ? 0.075 : 0.062) * Math.pow(Math.max(0, 1 - Math.pow(x / (MOUTH_W * 0.86), 2)), 0.6), (x) => mouthLine(x), () => 0.004 + beardLift, hq ? 28 : 16, hq ? 6 : 3);
    K.add(lo, lm, head, undefined, undefined, false);
    const line = facePatch(-MOUTH_W * 1.02, MOUTH_W * 1.02, (x) => mouthLine(x) - 0.006, (x) => mouthLine(x) + 0.006, () => 0.008 + beardLift, hq ? 28 : 16, 1);
    K.add(line, mouthMat(), head, undefined, undefined, false);
  }
  // arrugas por edad: surcos nasogenianos, frente, patas de gallo y bolsas (mayores)
  if (t.age === 'middle' || t.age === 'senior') {
    const sen = t.age === 'senior';
    const wm = skinShade(t.skin, sen ? 0.4 : 0.3, 'wrinkle');
    const lines: [number, number, number, number][] = [[0.27, -0.42, 0.5, 1.0]]; // nasolabial
    if (sen) lines.push([0.0, 0.4, 0.0, 1.7], [0.0, 0.5, 0.0, 1.4], [0.0, 0.6, 0.0, 1.0], [0.62, -0.03, 0.35, 0.55], [0.63, -0.1, -0.2, 0.5], [0.36, -0.2, 0.0, 0.7]);
    else lines.push([0.0, 0.45, 0.0, 1.3], [0.62, -0.04, 0.3, 0.45]);
    for (const [x, y, rot, len] of lines) {
      for (const sx of x === 0 ? [0] : [-1, 1]) {
        const g = K.g(new THREE.CapsuleGeometry(B.hh * (sen ? 0.018 : 0.015), B.hw * 0.2 * len, 2, 4));
        const m = K.add(g, wm, head, face(sx * x, y, 0.01), undefined, false);
        orient(m, faceN(sx * x, y));
        m.rotateZ(x === 0 || (x === 0.36 && y === -0.2) ? Math.PI / 2 : sx * rot);
      }
    }
  }
  if (t.freckles) {
    const fm = skinShade(t.skin, 0.35, 'freckle');
    const spots = [[-0.5, -0.24], [-0.42, -0.31], [-0.56, -0.34], [-0.33, -0.22], [0.5, -0.24], [0.42, -0.31], [0.56, -0.34], [0.33, -0.22], [-0.12, -0.2], [0.12, -0.2]];
    for (const [x, y] of spots) {
      const m = K.add(SPH_LO(), fm, head, face(x as number, y as number, 0.005), v3(B.hw * 0.035, B.hw * 0.035, B.hw * 0.012), false);
      orient(m, faceN(x as number, y as number));
    }
  }
  if (t.scar) {
    const sm = flatMat(ACCENT.scar, 0.5);
    const g = K.g(new THREE.CapsuleGeometry(B.hh * 0.03, B.hh * 0.42, 2, 6));
    const m = K.add(g, sm, head, face(0.52, -0.08, 0.02), undefined, false);
    orient(m, faceN(0.52, -0.08));
    m.rotateZ(-0.25);
    for (const dy of [-0.08, 0.08]) {
      const tk = K.add(K.g(new THREE.CapsuleGeometry(B.hh * 0.02, B.hh * 0.13, 2, 4)), sm, head, face(0.52 + dy * 0.25, -0.08 + dy, 0.025), undefined, false);
      orient(tk, faceN(0.52, -0.08 + dy));
      tk.rotateZ(Math.PI / 2 - 0.25);
    }
  }

  // ── pelo ──
  // Casquete (cáscara sobre el cráneo) con línea de nacimiento, raya o flequillo, patillas y nuca; mechones
  // (surcos que convergen en la coronilla, la raya o la goma), melenas, coletas, moños, rizos y puntas.
  // Color por vértice: oclusión en raíces y surcos + variación de tono por mechón (sin cambiar el color leído).
  // Subvariantes estables por persona (2–3 por estilo) con un generador propio: no alteran el rasgo.
  const hairColor = t.hairColor;
  const hs = t.hairStyle;
  const hasHat = t.hat !== 'none';
  let hairVariant = -1;
  if (hairColor && hs !== 'bald') {
    const hr = mulberry32(hashStr(`${sig.replace('|posture=sit', '')}|hair`)); // igual de pie, sentado o caminando
    const hv = Math.floor(hr() * 3) as 0 | 1 | 2;
    hairVariant = hv;
    const tex = hs === 'curly' ? 'curly' : hs === 'wavy' ? 'wavy' : 'straight';
    const hm = hairMat(hairColor, 'hair', tex);
    const pulled = hs === 'ponytail' || hs === 'bun';
    const maneStyle = hs === 'long' || hs === 'wavy' || hs === 'straight';
    const male = !fem;
    const bump = (x: number, c0: number, w: number) => Math.exp(-(((x - c0) / w) ** 2));
    // flequillo / raya según estilo y variante
    const fringe = (hs === 'straight' && hv !== 1) || (hs === 'long' && hv === 2) || (hs === 'short' && fem && hv === 0);
    const partX = pulled || hs === 'curly' || hs === 'spiky' ? 0
      : (hs === 'long' && hv === 0) || (hs === 'straight' && hv === 1) || (hs === 'wavy' && hv === 1) ? 0
        : hv === 2 ? 0.34 : -0.34;
    const partOn = !pulled && hs !== 'curly' && hs !== 'spiky' && !(hs === 'straight' && hv === 0) && !(hs === 'short' && hv === 1) && !fringe;
    const ctrl: Record<string, number[]> = {
      short: [0.5, 0.42, 0.2, -0.12, -0.45],
      mane: [0.42, 0.3, 0.1, -0.1, -0.5],
      fringe: [0.2, 0.22, 0.14, -0.1, -0.5],
      pulled: [0.6, 0.46, 0.12, -0.2, -0.56],
      receding: [0.7, 0.78, 0.24, -0.05, -0.42],
      curly: [0.38, 0.28, 0.04, -0.26, -0.62],
      spiky: [0.46, 0.4, 0.18, -0.1, -0.45],
    };
    const c = ctrl[fringe ? 'fringe' : maneStyle ? 'mane' : pulled ? 'pulled' : hs in ctrl ? hs : 'short'] as number[];
    const thrOf = (d: THREE.Vector3) => {
      const a = Math.abs(Math.atan2(d.x, d.z)) / Math.PI;
      let thr = curve([[0, c[0] as number], [0.22, c[1] as number], [0.5, c[2] as number], [0.68, c[3] as number], [1, c[4] as number]], a);
      if (male && (hs === 'short' || hs === 'spiky' || hs === 'receding' || hs === 'curly') && a > 0.36 && a < 0.48) thr -= 0.2 * Math.sin(((a - 0.36) / 0.12) * Math.PI); // patillas
      if (male && (hs === 'short' || hs === 'spiky')) thr += 0.07 * bump(a, 0.15, 0.05) - 0.04 * bump(a, 0, 0.05); // entradas suaves y pico
      if (male && hs === 'short') thr += ([0.07, -0.03, 0.09][hv] as number) * bump(a, 0, 0.2); // frente despejada / flequillo corto / tupé
      if (hs === 'receding') {
        if (hv === 0) thr += 0.2 * bump(a, 0.14, 0.07) - 0.1 * bump(a, 0, 0.06); // entradas en M
        if (hv === 1) thr += 0.06;
      }
      if (hs === 'ponytail' && hv === 2) thr -= 0.04 * bump(a, 1, 0.3);
      if (partOn && d.z > 0) thr += 0.1 * d.x * (partX === 0 ? 0 : Math.sign(partX)) * d.z - 0.03 * Math.abs(d.x) * d.z; // la raya levanta el lado que se peina
      if (fringe && a < 0.2) thr += 0.04 * Math.cos(d.x * 40) * 0.5 + 0.02; // flequillo de puntas irregulares
      return thr;
    };
    const baseT = hs === 'curly' ? (hv === 1 ? 0.15 : 0.12) : hs === 'short' ? 0.07 : hs === 'receding' ? 0.035 : pulled ? 0.035 : 0.055;
    const thick = (d: THREE.Vector3) => {
      let tk = baseT + (hs === 'short' || hs === 'spiky' ? 0.07 : maneStyle ? 0.05 : hs === 'curly' ? 0.06 : 0.025) * Math.max(0, d.y);
      if (hs === 'short' && d.z > 0 && d.y > 0.3) tk += (male && hv === 2 ? 0.07 : 0.04) * d.z; // tupé
      if (hs === 'short' && male) tk -= 0.03 * smooth(0.1, -0.4, d.y); // degradado en lados y nuca
      if (fringe && d.z > 0.5 && d.y > 0.1) tk += 0.03;
      if (hasHat) tk = Math.min(tk, 0.035);
      return tk;
    };
    // eje hacia el que convergen los mechones: coronilla (del lado de la raya) o la goma / el moño
    const tieDir = hs === 'ponytail' ? v3(0, [0.62, 0.3, -0.1][hv] as number, -0.8).normalize()
      : hs === 'bun' ? (hasHat ? v3(0, -0.25, -0.95) : v3([0, 0, 0.3][hv] as number, [1, 0.78, 0.95][hv] as number, [-0.22, -0.62, -0.15][hv] as number)).normalize() : null;
    const flow = tieDir ?? v3(partX * 0.8, 0.85, -0.35).normalize();
    const e1 = new THREE.Vector3().crossVectors(flow, Math.abs(flow.y) > 0.9 ? Z : Y).normalize();
    const e2 = new THREE.Vector3().crossVectors(flow, e1).normalize();
    const flowAz = (d: THREE.Vector3) => Math.atan2(d.dot(e1), d.dot(e2));
    const nGroove = hs === 'short' ? 30 : pulled ? 34 : 28;
    const grooveA = hs === 'curly' ? 0 : hs === 'short' ? 0.016 : pulled ? 0.009 : hs === 'receding' ? 0.006 : hs === 'spiky' ? 0.012 : 0.011;
    const coverOf = (d: THREE.Vector3) => {
      let m = smooth(-0.1, 0.08, d.y - thrOf(d));
      if (hs === 'receding' && hv === 2) m *= 1 - smooth(0.5, 0.7, d.y) * smooth(-0.6, -0.3, d.z); // herradura (coronilla despejada)
      return m;
    };
    const partDip = (d: THREE.Vector3) => (partOn && d.y > 0.25 && d.z > -0.45 ? bump(d.x, partX * 0.62, 0.035) * smooth(0.25, 0.5, d.y) : 0);
    const curlN = (d: THREE.Vector3) => Math.sin(d.x * 13.1 + d.y * 4.7) * Math.sin(d.y * 11.3 - d.z * 6.1) * Math.sin(d.z * 12.7 + d.x * 3.3);
    const capG = K.g(new THREE.SphereGeometry(1, LITE_HAIR ? 48 : 64, LITE_HAIR ? 34 : 46, -Math.PI / 2));
    {
      const pos = capG.getAttribute('position') as THREE.BufferAttribute;
      const col = new Float32Array(pos.count * 3);
      const d = new THREE.Vector3(), o = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
        const m = coverOf(d);
        const az = flowAz(d);
        const gs = Math.sin(az * nGroove + Math.sin(az * 5) * 0.6);
        const pd = partDip(d);
        // el pelo se afina hacia la línea de nacimiento (sin escalón de casco), salvo el flequillo recto
        const taper = fringe && d.z > 0.3 ? 1 : 0.4 + 0.6 * smooth(0.0, 0.24, d.y - thrOf(d));
        let r = 0.92 + (1 + thick(d) * taper - 0.92) * m;
        r += m * (grooveA * gs - 0.035 * pd);
        if (hs === 'curly') r += m * 0.018 * curlN(d) * (hasHat ? 0.3 : 1);
        headPt(d, r, o);
        pos.setXYZ(i, o.x, o.y, o.z);
        // tono: surcos y raya más oscuros, variación por mechón, raíces junto a la línea de nacimiento
        const strand = 1 + 0.07 * Math.sin(az * nGroove * 0.37 + 1.3) * Math.sin(az * 7.1);
        const shade = (0.88 + 0.12 * (0.5 + 0.5 * gs)) * (1 - 0.3 * pd) * (0.86 + 0.14 * smooth(0.0, 0.14, d.y - thrOf(d))) * strand;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
      }
      capG.setAttribute('color', new THREE.BufferAttribute(col, 3));
      capG.computeVertexNormals();
    }
    K.add(capG, hm, head);
    const paint = (g: THREE.BufferGeometry, f: (i: number, n: number) => number) => {
      const n = g.getAttribute('position').count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = f(i, n);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };

    // melena: lámina continua que enmarca la cara, cae sobre los hombros (o por detrás si se levantan los brazos)
    if (maneStyle) {
      const toHead = (yBody: number) => yBody - B.headC;
      const yTop = B.hh * 0.72;
      const long = hs === 'long';
      const yBot = toHead(long ? B.chestY - (hv === 1 ? 0.09 : 0.05) * u : hs === 'wavy' ? B.chestY + 0.025 * u : B.shY - 0.005 * u);
      const yNeck = toHead(B.shY + 0.02 * u), yChin = -B.hh * 0.75;
      const nT = LITE_HAIR ? 22 : 30, nA = LITE_HAIR ? 34 : 44;
      const back = Math.max(cheer, 0); // brazos arriba → la melena pasa por detrás de los hombros
      const wavePh = hr() * Math.PI * 2;
      const pos: number[] = [], uv: number[] = [], idx: number[] = [], col: number[] = [];
      for (let i = 0; i <= nT; i++) {
        const tt = i / nT;
        for (let j = 0; j <= nA; j++) {
          const sj = (j / nA) * 2 - 1; // −1..1 (borde izquierdo → derecho, pasando por la espalda)
          const jag = hs === 'straight' ? 0.004 * u * Math.sin(sj * 41) : 0.024 * u * (0.5 + 0.5 * Math.sin(sj * 23 + wavePh)) * (long ? 1.2 : 1) + 0.02 * u * Math.abs(sj);
          const yb = yBot + jag + (hs === 'straight' && hv === 2 ? -0.015 * u * sj : 0);
          let y = yTop + (yb - yTop) * tt;
          const below = smooth(yChin, yNeck, y); // 0 en la cabeza → 1 en los hombros
          const wrap = (hs === 'straight' ? 0.06 : 0.17) * (1 - 0.9 * back) - 0.08 * back;
          const thMax = Math.PI * ((hs === 'straight' ? 0.6 : 0.63) + wrap * below);
          const th = sj * thMax;
          const ph = Math.PI + th;
          const yBodyC = Math.min(B.shY - 0.02 * u, y + B.headC);
          const rzBody = Math.max(B.hd * 0.95, frontZ(yBodyC) + 0.03 * u);
          const hx = B.hw * (hs === 'wavy' ? 1.18 : 1.12), hz = B.hd * 1.1;
          let rx = hx + (Math.max(B.sw * 1.0, B.hw * 1.28) - hx) * below;
          let rz = hz + (rzBody - hz) * below;
          if (y > 0) { const cr = Math.sqrt(Math.max(0.2, 1 - (y / (B.hh * 1.1)) ** 2)); rx *= cr; rz *= cr; } // sigue la bóveda del cráneo
          if (hs === 'straight') { rx = B.hw * 1.1 + (B.hw * 1.32 - B.hw * 1.1) * below; rz = B.hd * 1.1 + (B.hd * 1.05 - B.hd * 1.1) * below; }
          const edge = smooth(0.78, 1, Math.abs(sj));
          let k = 1 - 0.07 * edge;
          const clump = Math.sin(th * 15 + tt * 2 + wavePh);
          if (hs === 'wavy') {
            // ondas en S a lo largo del mechón (más marcadas abajo) y puntas que se abren
            k *= 1 + 0.085 * Math.sin(tt * Math.PI * 4.2 + th * 2.5 + wavePh) * smooth(0.12, 0.45, tt) + 0.07 * tt + 0.03 * clump * tt;
            y += Math.sin(th * 6 + tt * 3) * 0.015 * u * tt;
          } else if (hs === 'straight') {
            k *= 1 + 0.012 * Math.sin(th * 34) * smooth(0.2, 1, tt); // liso y pulido
          } else {
            k *= 1 + 0.035 * clump * smooth(0.2, 1, tt) + 0.02 * smooth(0.6, 1, tt) * Math.sin(th * 31);
          }
          let x = Math.sin(ph) * rx * k, z = Math.cos(ph) * rz * k;
          if (walkOn) { z -= 0.03 * u * tt * tt; x += Math.sin(wph) * 0.012 * u * tt * tt; } // al andar, la melena se queda atrás
          pos.push(x, y, z);
          uv.push((j / nA) * 4, tt * 3);
          // raíces bajo el casquete más oscuras; mechones con tono algo distinto; puntas un poco más claras
          col.push(...Array(3).fill((0.8 + 0.2 * smooth(0, 0.3, tt)) * (0.92 + 0.08 * (0.5 + 0.5 * clump)) * (1 + 0.04 * smooth(0.7, 1, tt)) * (1 + 0.05 * Math.sin(th * 9.3 + 0.7))));
        }
      }
      for (let i = 0; i < nT; i++) for (let j = 0; j < nA; j++) {
        const a2 = i * (nA + 1) + j, b2 = a2 + nA + 1;
        idx.push(a2, b2, a2 + 1, b2, b2 + 1, a2 + 1);
      }
      const g = K.g(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      K.add(g, hm, head);
    }
    const tieMat = () => clothMat({ fabric: 'cotton', color: t.topColor === 'pink' ? 'purple' : hairColor === 'black' ? 'red' : 'black' });
    if (hs === 'ponytail') {
      // coleta: alta, media o baja; varios mechones trenzados entre sí que se afinan en punta, con goma
      const base = headPt(tieDir as THREE.Vector3, 1.0 + baseT);
      const scr = K.add(K.g(new THREE.TorusGeometry(0.042 * u, 0.018 * u, 6, 14)), tieMat(), head, base);
      scr.quaternion.setFromUnitVectors(Z, tieDir as THREE.Vector3);
      const sw2 = walkOn ? Math.sin(wph) * 0.05 * u : 0;
      const lift = cheer * 0.06 * u;
      const low = [0, 0.1, 0.22][hv] as number;
      const path = [
        base, base.clone().add(v3(B.hw * 0.3, B.hh * (0.1 - low * 0.5), -B.hd * 0.42)), v3(B.hw * 1.0 + sw2 * 0.4, B.hh * (0.22 - low) + lift, -B.hd * 1.15),
        v3(B.hw * 1.33 + sw2, -B.hh * (0.55 + low * 0.5) + lift, -B.hd * 0.82), v3(B.hw * 1.42 + sw2 * 1.4, -B.hh * (1.32 + low * 0.3) + lift, -B.hd * 0.55),
        v3(B.hw * 1.3 + sw2 * 1.8, B.shY - B.headC - (0.06 + low * 0.1) * u + lift, -B.hd * 0.4),
      ];
      const nC = LITE_HAIR ? 2 : 3;
      for (let k = 0; k < nC; k++) {
        const a0 = (k / nC) * Math.PI * 2;
        const R0 = 0.032 * u;
        const pts = path.map((p, i) => {
          const tt = i / (path.length - 1);
          const a = a0 + tt * 3.2; // mechones enroscados
          const rr = R0 * (1 - 0.5 * tt) * (i === 0 ? 0.2 : 1);
          return p.clone().add(v3(Math.cos(a) * rr, Math.sin(a) * rr * 0.6, Math.sin(a) * rr));
        });
        const g = sweep(pts, (tt) => {
          const r = 0.05 * u * (1 - tt * 0.82) + 0.016 * u * Math.sin(tt * Math.PI);
          return [r, r * 0.78];
        }, LITE_HAIR ? 18 : 26, 8);
        paint(g, (i, n) => { const tt = Math.floor(i / 9) / ((n / 9) - 1); return (0.78 + 0.22 * smooth(0, 0.2, tt)) * (1 + 0.04 * k); });
        K.add(K.g(g), hm, head);
      }
    }
    if (hs === 'bun') {
      // moño enroscado (espiral de un mechón grueso que se estrecha) + goma en la base
      const dir = tieDir as THREE.Vector3;
      const R = B.hh * (hv === 0 ? 0.36 : 0.32);
      const C = headPt(dir, 1.0 + baseT + 0.18);
      const ax = dir.clone(), bx = new THREE.Vector3().crossVectors(ax, Math.abs(ax.y) > 0.9 ? Z : Y).normalize(), cx = new THREE.Vector3().crossVectors(ax, bx);
      const pts: THREE.Vector3[] = [];
      const turns = 2.3, n = 22;
      for (let i = 0; i <= n; i++) {
        const s = i / n, a = s * turns * Math.PI * 2;
        const r = R * (0.95 - 0.62 * s);
        pts.push(C.clone().addScaledVector(bx, Math.cos(a) * r).addScaledVector(cx, Math.sin(a) * r).addScaledVector(ax, -R * 0.3 + s * R * 0.72));
      }
      const g = sweep(pts, (s) => { const r = R * 0.46 * (1 - 0.45 * s); return [r, r * 0.85]; }, LITE_HAIR ? 30 : 44, 9);
      paint(g, (i, nn) => { const s = Math.floor(i / 10) / ((nn / 10) - 1); return 0.8 + 0.25 * s; });
      K.add(K.g(g), hm, head);
      const tie = K.add(K.g(new THREE.TorusGeometry(R * 0.7, B.hh * 0.05, 6, 18)), tieMat(), head, headPt(dir, 1.0 + baseT + 0.04));
      tie.quaternion.setFromUnitVectors(Z, dir);
    }
    if (hs === 'spiky') {
      // puntas: mechones con gomina, cónicos y algo curvados, agrupados delante y arriba
      const parts: THREE.BufferGeometry[] = [];
      const n = LITE_HAIR ? 16 : 24;
      const lean = [v3(0, 1.2, 0.15), v3(0, 0.7, 0.9), v3(0.75, 0.8, 0.2)][hv] as THREE.Vector3;
      for (let i = 0; i < n; i++) {
        const el = 0.3 + hr() * 0.68, az = (i / n - 0.5) * Math.PI * 1.75 + (hr() - 0.5) * 0.3;
        const ce = Math.sqrt(1 - el * el);
        const d = v3(Math.sin(az) * ce, el, Math.cos(az) * ce).normalize();
        if (d.y < thrOf(d) + 0.08 || (hasHat && d.y > 0.1)) continue;
        const L = B.hh * (0.26 + hr() * 0.2) * (0.75 + 0.35 * Math.max(0, d.z));
        const p0 = headPt(d, 1 + thick(d) * 0.55);
        const out = v3(d.x / B.hw, (d.y / B.hh) * 1.4, d.z / B.hd).normalize().add(lean.clone().multiplyScalar(0.5)).normalize();
        const bend = v3(hr() - 0.5, 0.2, hr() - 0.5).multiplyScalar(0.25);
        const p1 = p0.clone().addScaledVector(out, L * 0.5);
        const p2 = p0.clone().addScaledVector(out.clone().add(bend).normalize(), L);
        const g = sweep([p0.clone().addScaledVector(out, -L * 0.15), p1, p2], (tt) => { const r = B.hh * 0.11 * Math.pow(1 - tt, 1.2) + 0.001; return [r, r * 0.7]; }, 6, 5);
        paint(g, (q, nn) => 0.82 + 0.25 * (Math.floor(q / 6) / ((nn / 6) - 1)));
        parts.push(g);
      }
      if (parts.length) {
        const g = K.g(mergeGeometries(parts));
        parts.forEach((p) => p.dispose());
        K.add(g, hm, head);
      }
    }
    if (hs === 'curly') {
      // rizos de verdad: muelles (hélices) con volumen sobre un casquete abultado; cuelgan algo en los lados
      const parts: THREE.BufferGeometry[] = [];
      const n = LITE_HAIR ? 40 : 84;
      const extra = hv === 2 ? 0.12 : 0;
      for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
        const d = v3(hr() * 2 - 1, hr() * 2 - 1, hr() * 2 - 1).normalize();
        const a = Math.abs(Math.atan2(d.x, d.z)) / Math.PI;
        const ok = d.y > thrOf(d) + 0.04 || (a > 0.4 && d.y > -0.55 - extra && d.y < 0.25);
        if (!ok || (hasHat && d.y > 0.12) || (a < 0.2 && d.y < 0.45)) continue;
        i++;
        const rc = B.hh * (0.038 + hr() * 0.026), tr = B.hh * (0.042 + hr() * 0.016);
        const L = B.hh * (0.12 + hr() * 0.11) * (hv === 1 && d.y > 0.3 ? 1.35 : 1) * (1 + 0.5 * smooth(0.2, -0.4, d.y));
        const p0 = headPt(d, (hasHat ? 1.0 : 1.04 + baseT * 0.7) + Math.max(0, d.y) * (hasHat ? 0 : 0.05));
        const droop = smooth(0.5, -0.3, d.y);
        const ax = v3(d.x / B.hw, d.y / B.hh, d.z / B.hd).normalize().lerp(v3(d.x * 0.3, -1, d.z * 0.3).normalize(), droop * 0.75).normalize();
        const bx = new THREE.Vector3().crossVectors(ax, Math.abs(ax.y) > 0.9 ? Z : Y).normalize(), cx = new THREE.Vector3().crossVectors(ax, bx);
        const turns = 1.6 + hr() * 0.8, ph0 = hr() * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        const m = 12;
        for (let q = 0; q <= m; q++) {
          const s = q / m, an = ph0 + s * turns * Math.PI * 2;
          pts.push(p0.clone().addScaledVector(ax, s * L).addScaledVector(bx, Math.cos(an) * rc * (0.6 + 0.4 * s)).addScaledVector(cx, Math.sin(an) * rc * (0.6 + 0.4 * s)));
        }
        const g = sweep(pts, (s) => { const r = tr * (1 - 0.35 * s); return [r, r]; }, LITE_HAIR ? 14 : 20, 5);
        paint(g, (q, nn) => { const s = Math.floor(q / 6) / ((nn / 6) - 1); return 0.74 + 0.32 * s; });
        parts.push(g);
      }
      if (parts.length) {
        const g = K.g(mergeGeometries(parts));
        parts.forEach((p) => p.dispose());
        K.add(g, hm, head);
      }
    }
  }

  // ── vello facial ──
  if (t.facialHair !== 'none' && t.beardColor) {
    const inBeard = (d: THREE.Vector3) => {
      const a = Math.abs(Math.atan2(d.x, d.z)) / Math.PI;
      if (a > 0.56) return 0;
      const thr = curve([[0, -0.38], [0.25, -0.28], [0.45, -0.05], [0.56, 0.05]], a);
      return smooth(0.04, -0.04, d.y - thr);
    };
    if (t.facialHair === 'beard') {
      const g = shell((d) => 0.93 + (0.08 + 0.015 * Math.sin(d.x * 40) * Math.sin(d.y * 30) + 0.93 * 0 + 0.07) * inBeard(d) * 1, 40, 30);
      K.add(g, hairMat(t.beardColor, 'beard'), head);
    }
    if (t.facialHair === 'stubble') {
      const g = shell((d) => 0.96 + 0.055 * inBeard(d), 40, 30);
      K.add(g, stubbleMat(t.beardColor), head, undefined, undefined, false);
    }
    if (t.facialHair === 'moustache' || t.facialHair === 'beard') {
      for (const sx of [-1, 1]) {
        // bigote poblado: legible a tamaño de multitud (más ancho y grueso que el labio)
        const pts = [face(sx * 0.02, -0.355, 0.07), face(sx * 0.2, -0.365, 0.09), face(sx * 0.38, -0.46, 0.07), face(sx * 0.45, -0.58, 0.03)];
        const g = sweep(pts, (tt) => [B.hh * 0.088 * (1 - tt * 0.55), B.hh * 0.06 * (1 - tt * 0.4)], 12, 8);
        K.add(K.g(g), hairMat(t.beardColor, 'beard'), head);
      }
    }
  }

  // ── gafas ──
  K.layer = 'glasses';
  if (t.glasses !== 'none') {
    const fm = t.glasses === 'round' ? metalMat('gold') : acetateMat();
    const glass = new THREE.Group();
    head.add(glass);
    const gz = B.hd * 1.12;
    const lensR = eyeW * 1.5;
    const tube = t.glasses === 'round' ? B.hh * 0.034 : B.hh * 0.042;
    for (const sx of [-1, 1]) {
      const cx = sx * B.hw * eyeX * 1.02, cy = eyeY * B.hh;
      const ring = new THREE.Group();
      ring.position.set(cx, cy, gz * 0.98);
      ring.rotation.y = sx * 0.16;
      glass.add(ring);
      if (t.glasses === 'round') {
        K.add(K.g(new THREE.TorusGeometry(lensR, tube, 8, 28)), fm, ring);
        K.add(K.g(new THREE.CircleGeometry(lensR, 24)), lensMat(false), ring, undefined, undefined, false);
      } else {
        const w = lensR * (t.glasses === 'sun' ? 1.12 : 1.08), h = lensR * (t.glasses === 'sun' ? 0.82 : 0.78), rr = h * (t.glasses === 'sun' ? 0.55 : 0.35);
        const rect = (W: number, H: number, R: number) => {
          const s = new THREE.Shape();
          s.moveTo(-W + R, -H); s.lineTo(W - R, -H); s.quadraticCurveTo(W, -H, W, -H + R); s.lineTo(W, H - R);
          s.quadraticCurveTo(W, H, W - R, H); s.lineTo(-W + R, H); s.quadraticCurveTo(-W, H, -W, H - R);
          s.lineTo(-W, -H + R); s.quadraticCurveTo(-W, -H, -W + R, -H);
          return s;
        };
        const outer = rect(w + tube, h + tube, rr + tube);
        outer.holes.push(rect(w - tube * 0.2, h - tube * 0.2, rr) as unknown as THREE.Path);
        const fg = K.g(new THREE.ExtrudeGeometry(outer, { depth: tube * 0.9, bevelEnabled: false, curveSegments: 6 }));
        K.add(fg, fm, ring);
        const lg = K.g(new THREE.ShapeGeometry(rect(w, h, rr), 6));
        K.add(lg, lensMat(t.glasses === 'sun'), ring, v3(0, 0, tube * 0.4), undefined, false);
      }
      // patilla: del borde exterior de la montura hasta la oreja (se abre hacia atrás, nunca hacia fuera)
      const outerX = sx * (B.hw * eyeX * 1.02 + (t.glasses === 'round' ? lensR : lensR * (t.glasses === 'sun' ? 1.12 : 1.08)) + tube * 0.5);
      const pa = v3(outerX, cy + B.hh * 0.02, gz * 0.98 - tube), pb = v3(sx * B.hw * 0.99, cy + B.hh * 0.05, gz - B.hd * 0.95);
      const dir = pb.clone().sub(pa);
      const temple = K.add(sg('templebox', () => new THREE.BoxGeometry(1, 1, 1)), fm, glass, pa.clone().add(pb).multiplyScalar(0.5), v3(tube * 1.1, tube * 1.3, dir.length()));
      temple.quaternion.setFromUnitVectors(Z, dir.normalize());
    }
    const bridge = K.add(K.g(new THREE.TorusGeometry(B.hw * 0.08, tube * 0.8, 6, 10, Math.PI)), fm, glass, v3(0, eyeY * B.hh + lensR * 0.15, gz + 0.002));
    bridge.rotation.z = 0;
  }

  // ── pendientes ──
  K.layer = 'earrings';
  if (t.earrings) {
    for (const sx of [-1, 1]) {
      const hoop = K.add(K.g(new THREE.TorusGeometry(B.hh * 0.1, B.hh * 0.02, 8, 20)), metalMat('gold'), head, v3(sx * B.hw * 1.0, -B.hh * 0.42, B.hd * 0.02));
      hoop.rotation.y = sx * 0.7;
      K.add(SPH_LO(), metalMat('gold'), head, v3(sx * B.hw * 1.0, -B.hh * 0.31, B.hd * 0.04), B.hh * 0.03);
    }
  }

  // ── sombreros ──
  K.layer = 'hat';
  if (t.hat !== 'none' && t.hatColor) {
    const hc = t.hatColor;
    if (t.hat === 'cap') {
      const m = clothMat({ fabric: 'twill', color: hc });
      const crown = K.g(new THREE.SphereGeometry(1, 32, 14, -Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.5));
      K.add(crown, m, head, v3(0, B.hh * 0.12, -B.hd * 0.02), v3(B.hw * 1.13, B.hh * 0.98, B.hd * 1.12));
      const vs = new THREE.Shape();
      vs.absellipse(0, 0, B.hw * 0.95, B.hd * 0.75, 0, Math.PI, false, 0);
      const visor = K.add(K.g(new THREE.ExtrudeGeometry(vs, { depth: 0.012 * u, bevelEnabled: true, bevelThickness: 0.004 * u, bevelSize: 0.004 * u, bevelSegments: 2, curveSegments: 16 })), clothMat({ fabric: 'twill', color: hc, shade: 0.12 }), head, v3(0, B.hh * 0.2, B.hd * 0.82));
      visor.rotation.x = -Math.PI / 2 + 0.2;
      visor.rotation.z = Math.PI;
      visor.rotation.set(Math.PI / 2 + 0.16, 0, 0);
      K.add(SPH_LO(), m, head, v3(0, B.hh * 1.1, -B.hd * 0.02), B.hh * 0.06);
    } else if (t.hat === 'beanie') {
      const m = clothMat({ fabric: 'knit', color: hc });
      const crown = K.g(new THREE.SphereGeometry(1, 32, 14, -Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.52));
      K.add(crown, m, head, v3(0, B.hh * 0.14, -B.hd * 0.02), v3(B.hw * 1.15, B.hh * 1.12, B.hd * 1.14));
      const cuff = K.g(new THREE.CylinderGeometry(1, 1.02, 1, 32, 1, true));
      K.add(cuff, clothMat({ fabric: 'rib', color: hc, shade: 0.12 }), head, v3(0, B.hh * 0.27, -B.hd * 0.02), v3(B.hw * 1.19, B.hh * 0.3, B.hd * 1.17));
      K.add(SPH(), clothMat({ fabric: 'fleece', color: hc }), head, v3(0, B.hh * 1.3, -B.hd * 0.05), B.hh * 0.2);
    } else {
      const m = clothMat({ fabric: 'straw', color: hc });
      const crownG = K.g(lathe([[B.hw * 1.14, 0], [B.hw * 1.1, B.hh * 0.4], [B.hw * 0.95, B.hh * 0.68], [B.hw * 0.5, B.hh * 0.8], [0.001, B.hh * 0.82]], 32, 16));
      K.add(crownG, m, head, v3(0, B.hh * 0.32, -B.hd * 0.02), v3(1, 1, B.hd / B.hw));
      const brimG = K.g(lathe([[B.hw * 2.45, -B.hh * 0.14], [B.hw * 1.9, -B.hh * 0.02], [B.hw * 1.3, B.hh * 0.03], [B.hw * 1.12, B.hh * 0.05]], 40, 10));
      K.add(brimG, m, head, v3(0, B.hh * 0.3, -B.hd * 0.02), v3(1, 1, 0.92));
      const bandG = K.g(new THREE.CylinderGeometry(1, 1.02, 1, 32, 1, true));
      const band = hc === 'white' || hc === 'yellow' || hc === 'pink' ? 'black' : 'white';
      K.add(bandG, clothMat({ fabric: 'cotton', color: band }), head, v3(0, B.hh * 0.42, -B.hd * 0.02), v3(B.hw * 1.135, B.hh * 0.14, B.hd * 1.135 * 0.92 / 0.92));
    }
  }

  // ── orejeras (Wear Them!): diadema sobre la cabeza y dos almohadillas de borreguito ──
  if (t.earmuffs) {
    K.layer = 'ears';
    const yc = -B.hh * 0.1;
    const R = B.hw * 1.2;
    const topY = B.hh * (t.hairStyle === 'curly' || t.hairStyle === 'spiky' ? 1.24 : 1.13);
    const bandM = flatMat(mixHex(wearHex(t.earmuffs), '#000000', 0.45), 0.35);
    const band = K.add(K.g(new THREE.TorusGeometry(R, 0.016 * u, 8, 40, Math.PI)), bandM, head, v3(0, yc, -B.hd * 0.08));
    band.scale.set(1, (topY - yc) / R, 1.6);
    const padM = wearMat('fleece', t.earmuffs);
    for (const sx of [-1, 1]) {
      K.add(SPH(), padM, head, v3(sx * R * 1.02, yc, -B.hd * 0.06), v3(B.hw * 0.22, B.hh * 0.33, B.hd * 0.3));
    }
  }
  K.layer = 'body';

  // ── brazos: IK de dos huesos (hombro → codo → muñeca), perfiles anatómicos ──
  const fz = (y: number, lift = 0.006) => frontZ(y) + lift * u;
  const Lu = (B.shY - B.crotchY) * 0.52, Lf = Lu * 0.9;
  const jointX = B.sw - B.armR * 0.8;
  // separación: la mano libra la cadera/barriga (o la falda del vestido)
  const wideBottom = dress || t.bottoms === 'skirt';
  const clearR = outer === 'coat' || outer === 'raincoat'
    ? (wideBottom ? B.hipW * 1.72 : B.hipW * 1.36 + B.belly * 0.6) + B.armR * 1.75
    : outer === 'puffer' ? (dress ? B.hipW * 1.4 : B.hipW * 1.18 + B.belly * 0.75) + B.armR * 1.9
      : (dress ? B.hipW * 1.32 : B.hipW * 1.05 + B.belly * 0.75) + B.armR * 1.3;
  const handR = B.armR * (t.age === 'child' ? 1.3 : 1.12);
  const handPos: Record<number, THREE.Object3D> = {};
  let fingers = 0;
  const sleeveK = t.top === 'hoodie' || t.top === 'sweater' ? 1.3 : t.top === 'jacket' ? 1.34 : 1.22;
  const upR = B.armR * (t.build === 'muscular' ? 1.1 : 1);
  const foreR = B.armR * 0.9;
  // pose determinista sin ocultar rasgos: el lado derecho de la imagen queda libre salvo tatuaje visible
  const pockets = (t.bottoms === 'jeans' || t.bottoms === 'trousers' || t.bottoms === 'shorts') && !outer && !t.handwear;
  const rightFree = !(t.tattoo && !longSleeve);
  const roll = rng();
  let poseR: 'relaxed' | 'pocket' | 'strap' = 'relaxed';
  if (rightFree && !t.handbag && t.age !== 'child' && t.age !== 'senior') {
    if (t.accessories.includes('backpack') && roll < 0.55) poseR = 'strap';
    else if (pockets && roll < 0.3) poseR = 'pocket';
  }
  const ik = (S: THREE.Vector3, T0: THREE.Vector3, pole: THREE.Vector3) => {
    const d = T0.clone().sub(S);
    const maxL = (Lu + Lf) * 0.995;
    if (d.length() > maxL) d.setLength(maxL);
    const T = S.clone().add(d);
    const len = d.length();
    const dir = d.clone().normalize();
    const a = (Lu * Lu - Lf * Lf + len * len) / (2 * len);
    const h = Math.sqrt(Math.max(0, Lu * Lu - a * a));
    const perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return { E: S.clone().addScaledVector(dir, a).addScaledVector(perp, h), T };
  };
  const seg = (from: THREE.Vector3, to: THREE.Vector3) => {
    const g = new THREE.Group();
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(DOWN, to.clone().sub(from).normalize());
    upper.add(g);
    return g;
  };
  const muscular = t.build === 'muscular';
  for (const sx of [-1, 1]) {
    const S = U(sx * jointX, B.shY - B.armR * 0.95 - 0.01 * u, -0.012 * u);
    let T: THREE.Vector3, pole: THREE.Vector3;
    const pose = sitting ? 'lap' : sx > 0 ? poseR : 'relaxed';
    if (pose === 'lap') {
      // manos sobre los muslos, cerca de las rodillas
      rng();
      T = U(sx * (B.legX + B.thighR * 0.3), hipH + B.thighR * 1.05 + handR * 0.35 + drop, (hipStand - B.kneeY) * 0.62);
      pole = v3(sx * 0.7, 0, -0.7);
    } else if (pose === 'pocket') {
      T = U(sx * (B.hipW * 0.96 + B.belly * 0.4), B.hipY - 0.07 * u, B.hipW * B.dz * 0.5);
      pole = v3(sx, 0.15, -0.55);
    } else if (pose === 'strap') {
      T = U(sx * B.sw * 0.5, B.chestY - 0.035 * u, fz(B.chestY - 0.035 * u, 0.05));
      pole = v3(sx * 0.8, -0.7, -0.2);
    } else {
      const reach = (Lu + Lf) * (t.age === 'senior' ? 0.93 : 0.962);
      const tx = sx * (Math.max(clearR + handR * 0.15, jointX + 0.025 * u) + (sx > 0 && t.handbag ? 0.04 * u : 0)) + sx * (rng() - 0.5) * 0.012 * u;
      const tz = (t.age === 'senior' ? 0.06 : 0.03) * u;
      const dx = tx - S.x;
      T = v3(tx, S.y - Math.sqrt(Math.max(0.0001, reach * reach - dx * dx - tz * tz)), tz);
      pole = v3(sx * 0.3, 0, -1);
    }
    // caminata: el brazo oscila al revés que la pierna de su lado (codo algo más doblado al ir delante)
    if (walkOn && (pose === 'relaxed' || pose === 'lap')) {
      const k = sx < 0 && t.accessories.includes('umbrella') ? 0.35 : 1;
      const b = -1.05 * k * legAngles(wph, sx, gait.amp).th;
      const R0 = T.clone().sub(S);
      const rr = R0.length() * (1 - 0.12 * Math.max(0, b) / 0.36);
      R0.applyAxisAngle(v3(1, 0, 0), -b).setLength(rr);
      T = S.clone().add(R0);
    }
    // celebración: el brazo gira en el plano frontal hasta quedar arriba y abierto (el paraguas no se suelta)
    const armCheer = sx < 0 && t.accessories.includes('umbrella') ? 0 : cheer;
    if (armCheer > 0) {
      const R0 = T.clone().sub(S);
      const reach = (Lu + Lf) * 0.95;
      const a0 = Math.atan2(Math.abs(R0.x), -R0.y);
      const a1 = 2.55 - (sx > 0 ? 0 : 0.12);
      const a = a0 + (a1 - a0) * armCheer;
      const rr = reach * (1 - 0.42 * Math.sin(Math.PI * armCheer)); // a media altura, codos doblados
      T = S.clone().add(v3(sx * Math.sin(a) * rr, -Math.cos(a) * rr, (0.03 + 0.05 * armCheer) * u));
      pole = v3(sx * 0.3, 0, -1).lerp(v3(sx, -0.6, -0.25), armCheer);
    }
    const { E, T: W } = ik(S, T, pole);
    const ua = seg(S, E), fa = seg(E, W);
    // brazo (piel) y manga
    if (longSleeve && outer) {
      // manga del abrigo / impermeable / chaqueta de plumas (encima de todo)
      K.layer = 'outer';
      const sk = outer === 'puffer' ? 1.8 : 1.5;
      const R = B.armR * sk;
      const nq = outer === 'puffer' ? 48 : 22;
      const ugL = folds(lathe(upperArmProfile(R, Lu, muscular ? 1.04 : 1), 18, nq), -Lu * 0.62, -Lu * 1.05, outer === 'puffer' ? 0.012 : 0.04, 3);
      if (outer === 'puffer') quilt(ugL, Lu / 3.1, 0.075, 0);
      K.add(K.g(cylUV(ugL, R)), outerMat, ua);
      const Rw = foreR * sk * 0.98;
      const fgL = folds(lathe([[Rw * 0.92, -Lf * 0.95], [Rw, -Lf * 0.88], [Rw * 1.02, -Lf * 0.45], [Rw * 1.06, -Lf * 0.12], [Rw * 0.98, R * 0.1], [Rw * 0.6, R * 0.55], [0.001, R * 0.7]], 18, outer === 'puffer' ? 44 : 20), -Lf * 0.55, -Lf * 0.95, outer === 'puffer' ? 0.012 : 0.05, 2.5);
      if (outer === 'puffer') quilt(fgL, Lf / 3, 0.075, -Lf * 0.95);
      K.add(K.g(cylUV(fgL, R)), outerMat, fa);
      // puño: tira del mismo paño (abrigo), puño elástico (plumas) o ribete con broche (impermeable)
      const cuff = outer === 'puffer'
        ? K.g(new THREE.CylinderGeometry(Rw * 0.66, Rw * 0.62, 0.07 * u, 18, 1, true))
        : K.g(new THREE.CylinderGeometry(Rw * 0.98, Rw * 0.95, 0.055 * u, 18, 1, true));
      K.add(cuff, outerTrim, fa, v3(0, -Lf * 0.93, 0));
      if (outer === 'coat') for (const k of [0, 1]) K.add(SPH_LO(), flatMat('#2a211b', 0.35), fa, v3(sx * Rw * 0.62, -Lf * (0.9 - k * 0.045), Rw * 0.75), 0.009 * u);
      K.layer = 'body';
      K.add(K.g(lathe([[0.001, -Lf - foreR * 0.2], [foreR * 0.66, -Lf * 1.0], [foreR * 0.7, -Lf * 0.85], [0.001, -Lf * 0.75]], 12, 8)), skin, fa);
    } else if (longSleeve) {
      K.layer = 'top';
      const R = B.armR * sleeveK;
      const ug = K.g(cylUV(folds(lathe(upperArmProfile(R, Lu, muscular ? 1.04 : 1), 18, 22), -Lu * 0.62, -Lu * 1.05, 0.045, 3), R));
      K.add(ug, topMat, ua);
      const Rw = foreR * sleeveK * 0.98;
      const fg = K.g(cylUV(folds(lathe([[Rw * 0.9, -Lf * 0.93], [Rw, -Lf * 0.86], [Rw * 1.02, -Lf * 0.45], [Rw * 1.06, -Lf * 0.12], [Rw * 0.98, R * 0.1], [Rw * 0.6, R * 0.55], [0.001, R * 0.7]], 18, 20), -Lf * 0.55, -Lf * 0.95, 0.05, 2.5), R));
      K.add(fg, topMat, fa);
      if (t.top !== 'shirt') K.add(K.g(new THREE.CylinderGeometry(Rw * 0.94, Rw * 0.9, 0.045 * u, 16, 1, true)), trimMat, fa, v3(0, -Lf * 0.91, 0));
      else K.add(K.g(new THREE.CylinderGeometry(Rw * 0.96, Rw * 0.94, 0.05 * u, 16, 1, true)), clothMat({ ...topSpec, shade: 0.06 }), fa, v3(0, -Lf * 0.89, 0));
      K.layer = 'body';
      K.add(K.g(lathe([[0.001, -Lf - foreR * 0.2], [foreR * 0.66, -Lf * 1.0], [foreR * 0.7, -Lf * 0.85], [0.001, -Lf * 0.75]], 12, 8)), skin, fa);
    } else {
      K.add(K.g(lathe(upperArmProfile(upR, Lu, muscular ? 1.08 : 1), 18, 22)), skin, ua);
      K.add(K.g(lathe(foreArmProfile(foreR, Lf, muscular ? 1.06 : 1), 18, 22)), skin, fa);
    }
    if (!longSleeve && !tank) {
      K.layer = 'top';
      const R = B.armR * sleeveK;
      const sl = dress ? 0.3 : 0.5;
      const sg2 = K.g(cylUV(folds(lathe([[R * 1.1, -Lu * sl], [R * 1.06, -Lu * sl * 0.55], [R * 1.03, -Lu * 0.05], [R * 0.82, R * 0.55], [0.001, R * 0.82]], 18, 16), -Lu * sl * 0.3, -Lu * sl, 0.035, 1.5), R));
      K.add(sg2, topMat, ua);
      K.add(K.g(new THREE.TorusGeometry(R * 1.1, 0.008 * u, 5, 18)), trimMat, ua, v3(0, -Lu * sl, 0)).rotation.x = Math.PI / 2;
      K.layer = 'body';
    }
    // mano con dedos: orientada en el espacio del torso (dorso hacia fuera/delante; en la celebración, palma al frente)
    const fdir = W.clone().sub(E).normalize();
    const hand = new THREE.Group();
    hand.position.copy(W).addScaledVector(fdir, -handR * 0.12);
    upper.add(hand);
    const holdsUmbrella = (sx < 0 && t.accessories.includes('umbrella')) || (sx > 0 && !!t.handbag);
    const kind: HandKind = armCheer > 0.5 && !(sx > 0 && t.handbag) ? 'open' : pose === 'strap' || holdsUmbrella ? 'grip' : 'relaxed';
    const th = pose === 'strap' ? Math.PI / 2 : pose === 'pocket' ? 0.55 : 0.8;
    const back = armCheer > 0.5 ? v3(sx * 0.25, 0.1, -1) : pose === 'lap' ? v3(sx * 0.3, 1, 0.2) : v3(sx * Math.cos(th), 0, Math.sin(th));
    const Yh = fdir.clone().negate();
    const Xh = back.addScaledVector(Yh, -back.dot(Yh)).normalize().multiplyScalar(sx);
    const Zh = Xh.clone().cross(Yh).normalize();
    const hs = handR * 1.02;
    if (opts.hands !== false) {
      const basis = new THREE.Matrix4().makeBasis(Xh, Yh, Zh);
      if (t.handwear) {
        // guantes de cuero (mano con dedos un poco más gruesa) o manoplas de punto, con puño
        K.layer = 'hands';
        const hc = t.handwearColor ?? 'black';
        const mitt = t.handwear === 'mittens';
        const gs = hs * (mitt ? 1.12 : 1.08);
        const gm = mitt ? wearMat('knit', hc) : leatherMat(mixHex(wearHex(hc), '#000000', 0.12));
        const hm = K.add(mitt ? MITTEN(kind) : HAND(kind), gm, hand, undefined, v3(sx * gs, gs, gs));
        hm.quaternion.setFromRotationMatrix(basis);
        const cr = (outer === 'puffer' ? foreR * 1.18 : foreR * 0.98);
        const cuffG = K.g(new THREE.CylinderGeometry(cr * 0.98, cr * 1.02, (mitt ? 0.11 : 0.07) * u, 18, 1, true));
        const cm = K.add(cuffG, mitt ? wearMat('rib', hc, 0.1) : gm, hand, v3(0, 0, 0).addScaledVector(Yh, -(mitt ? 0.045 : 0.025) * u));
        cm.quaternion.setFromRotationMatrix(basis);
        cm.scale.set(1, 1, 0.82);
        K.layer = 'body';
      } else {
        const hm = K.add(HAND(kind), skin, hand, undefined, v3(sx * hs, hs, hs));
        hm.quaternion.setFromRotationMatrix(basis);
        fingers += 5;
      }
    }
    handPos[sx] = hand;
    // reloj (izquierda de la imagen)
    if (t.watch && sx < 0 && !t.handwear) {
      // reloj de pulsera: correa de cuero cosida, caja con bisel, esfera con índices y agujas
      K.layer = 'watch';
      const wy = -Lf * (outer ? 0.985 : 0.84);
      const sk = outer === 'puffer' ? 0.68 : 1;
      const wr = (outer ? foreR * 0.78 * sk + 0.004 * u : longSleeve ? foreR * sleeveK * 0.98 : foreR * 0.74) * 1.1;
      const strapC = t.watchColor === 'gold' ? '#5a3a22' : '#2a2420';
      K.add(K.g(new THREE.CylinderGeometry(wr, wr * 0.97, 0.03 * u, 28, 1, true)), leatherMat(strapC), fa, v3(0, wy, 0));
      const face = new THREE.Group();
      face.position.set(-wr * 0.15, wy, wr * 0.96);
      face.rotation.y = -0.15;
      fa.add(face);
      const cm = metalMat(t.watchColor === 'gold' ? 'gold' : 'silver');
      const caseG = K.g(lathe([[0.001, -0.008 * u], [0.027 * u, -0.008 * u], [0.031 * u, -0.002 * u], [0.031 * u, 0.004 * u], [0.028 * u, 0.008 * u], [0.024 * u, 0.008 * u]], 40, 6));
      K.add(caseG, cm, face).rotation.x = Math.PI / 2;
      K.add(K.g(new THREE.CircleGeometry(0.0238 * u, 40)), flatMat(t.watchColor === 'gold' ? '#1d2a3a' : '#f5f3ec', 0.3), face, v3(0, 0, 0.0075 * u));
      const ink = flatMat(t.watchColor === 'gold' ? '#e8d6a0' : '#22252b', 0.4);
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2, rr = 0.019 * u;
        const tick = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), ink, face, v3(Math.sin(a) * rr, Math.cos(a) * rr, 0.0079 * u), v3(0.0016 * u, (h % 3 ? 0.003 : 0.005) * u, 0.0004 * u));
        tick.rotation.z = -a;
      }
      for (const [a, l] of [[-0.9, 0.013], [2.1, 0.018]] as const) {
        const hand = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), ink, face, v3(Math.sin(a) * l * 0.5 * u, Math.cos(a) * l * 0.5 * u, 0.0083 * u), v3(0.0015 * u, l * u, 0.0004 * u));
        hand.rotation.z = -a;
      }
      K.add(K.g(new THREE.CylinderGeometry(0.003 * u, 0.003 * u, 0.006 * u, 10)), cm, face, v3(0.032 * u, 0, 0.002 * u)).rotation.z = Math.PI / 2;
      K.layer = 'body';
    }
    // tatuaje (derecha de la imagen, solo manga corta)
    if (t.tattoo && !longSleeve && sx > 0) {
      const tg = K.g(new THREE.CylinderGeometry(foreR * 1.02, foreR * 0.92, Lf * 0.5, 16, 1, true, -0.9, 1.8));
      K.add(tg, tattooMat(), fa, v3(0, -Lf * 0.42, 0), undefined, false);
    }
  }

  // ── detalles de la prenda superior ──
  const topY = B.shY + 0.04 * u;
  K.layer = 'top';
  if (!outer && !tank) switch (t.top) {
    case 'tshirt':
    case 'dress': {
      const r = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.18, 0.012 * u, 6, 24)), trimMat, upper, U(0, topY, 0));
      r.rotation.x = Math.PI / 2;
      r.scale.set(1, B.dz + 0.25, 1);
      if (dress) {
        const sash = K.g(new THREE.CylinderGeometry(1, 1, 1, 36, 1, true));
        const m = K.add(sash, trimMat, K.root, v3(0, B.waistY, 0), v3(B.ww + B.belly * 0.6 + 0.008 * u, 0.04 * u, (B.ww + B.belly * 0.6) * B.dz + 0.012 * u));
        m.castShadow = false;
      }
      break;
    }
    case 'shirt': {
      // cuello de camisa: pie de cuello + dos alas apoyadas sobre el pecho
      const colM = clothMat({ ...topSpec, shade: 0.03 });
      const band = K.add(K.g(new THREE.CylinderGeometry(B.neckR * 1.22, B.neckR * 1.3, 0.04 * u, 24, 1, true, 0.25, Math.PI * 2 - 0.5)), colM, upper, U(0, topY - 0.002 * u, -0.004 * u), v3(1, 1, B.dz + 0.3));
      band.castShadow = false;
      for (const sx of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0); sh.lineTo(sx * 0.1 * u, 0.018 * u); sh.lineTo(sx * 0.082 * u, -0.088 * u); sh.lineTo(sx * 0.008 * u, -0.03 * u);
        const col = K.add(K.g(new THREE.ExtrudeGeometry(sh, { depth: 0.008 * u, bevelEnabled: true, bevelThickness: 0.003 * u, bevelSize: 0.003 * u, bevelSegments: 1 })), colM, upper, U(sx * 0.006 * u, topY - 0.006 * u, fz(B.shY, 0.012)));
        col.rotation.x = -0.75;
        col.rotation.y = sx * 0.25;
      }
      const top = B.shY - 0.05 * u, bot = B.hipY - 0.03 * u;
      for (let i = 0; i < 5; i++) {
        const y = top - ((top - bot) * i) / 4.4;
        K.add(SPH_LO(), flatMat('#f3f1ea', 0.35), upper, U(0, y, fz(y, 0.004)), 0.011 * u);
      }
      const pk = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), trimMat, upper, U(0, (top + bot) / 2, fz((top + bot) / 2, -0.004)), v3(0.034 * u, top - bot, 0.012 * u));
      pk.castShadow = false;
      break;
    }
    case 'hoodie': {
      // capucha: masa recogida detrás del cuello (asoma a los lados) + borde grueso alrededor del cuello
      K.add(SPH(), topMat, upper, U(0, B.shY + 0.045 * u, -B.cw * B.dz * 0.62), v3(B.neckR * 2.5, 0.12 * u, 0.13 * u));
      const hood = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.7, 0.065 * u, 10, 24, Math.PI * 1.25)), topMat, upper, U(0, B.shY + 0.035 * u, -0.02 * u));
      hood.rotation.x = Math.PI / 2;
      hood.rotation.z = -Math.PI * 1.125;
      hood.scale.set(1, 0.85, 1.15);
      for (const sx of [-1, 1]) {
        const y0 = B.shY + 0.01 * u, y1 = B.chestY - 0.03 * u;
        const cord = K.add(sg('cord', () => new THREE.CylinderGeometry(1, 1, 1, 6)), flatMat('#f2f1ec', 0.6), upper, U(sx * 0.04 * u, (y0 + y1) / 2, fz((y0 + y1) / 2, 0.012)), v3(0.006 * u, y0 - y1, 0.006 * u));
        cord.rotation.z = 0;
        K.add(SPH_LO(), metalMat('silver'), upper, U(sx * 0.04 * u, y1, fz(y1, 0.012)), 0.009 * u);
      }
      const py = (B.waistY + B.hipY) / 2 - 0.01 * u;
      const pocket = K.add(K.g(new RoundedBoxGeometry(B.ww * 1.25, 0.11 * u, 0.02 * u, 2, 0.008 * u)), trimMat, upper, U(0, py, fz(py, 0.002)));
      pocket.castShadow = false;
      break;
    }
    case 'jacket': {
      // cazadora con cremallera: cinta, dientes metálicos, tirador, cuello alto y bolsillos con solapa
      const top = B.shY + 0.02 * u, bot = B.hipY - 0.065 * u;
      const mid = (top + bot) / 2;
      const box = sg('box', () => new THREE.BoxGeometry(1, 1, 1));
      const tape = clothMat({ fabric: 'twill', color: t.topColor, shade: 0.35 });
      K.add(box, tape, upper, U(0, mid, fz(mid, 0.001)), v3(0.026 * u, top - bot, 0.012 * u)).castShadow = false;
      K.add(box, metalMat('silver'), upper, U(0, mid, fz(mid, 0.007)), v3(0.008 * u, top - bot, 0.006 * u)).castShadow = false;
      const py = B.chestY + 0.03 * u;
      K.add(box, metalMat('silver'), upper, U(0.006 * u, py, fz(py, 0.016)), v3(0.018 * u, 0.045 * u, 0.006 * u));
      const collar = K.add(K.g(new THREE.CylinderGeometry(B.neckR * 1.5, B.neckR * 1.62, 0.075 * u, 24, 1, true, 0.32, Math.PI * 2 - 0.64)), trimMat, upper, U(0, B.shY + 0.03 * u, -0.004 * u), v3(1, 1, B.dz + 0.32));
      collar.castShadow = true;
      for (const sx of [-1, 1]) {
        const yy = (B.waistY + B.hipY) / 2 - 0.005 * u;
        const xx = sx * B.ww * 0.62;
        const flap = K.add(K.g(new RoundedBoxGeometry(0.1 * u, 0.028 * u, 0.012 * u, 2, 0.004 * u)), trimMat, upper, U(xx, yy, fz(yy, 0.004) * Math.cos(Math.asin(Math.min(0.9, Math.abs(xx) / (B.ww + B.belly * 0.8 + 0.001)))) + 0.004 * u));
        flap.rotation.y = sx * 0.45;
      }
      break;
    }
    case 'sweater': {
      const r = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.22, 0.02 * u, 8, 24)), trimMat, upper, U(0, topY - 0.004 * u, 0));
      r.rotation.x = Math.PI / 2;
      r.scale.set(1, B.dz + 0.25, 1);
      break;
    }
  }
  // costuras laterales de la prenda superior
  if (!dress && !outer && !tank) {
    const radAt = (y: number) => {
      const pts = torsoProfile;
      for (let i = 1; i < pts.length; i++) {
        const a2 = pts[i - 1] as [number, number], b2 = pts[i] as [number, number];
        if (y >= a2[1] && y <= b2[1]) return a2[0] + ((b2[0] - a2[0]) * (y - a2[1])) / (b2[1] - a2[1]);
      }
      return B.cw;
    };
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 6; i++) {
        const y = B.hipY - 0.06 * u + ((B.chestY - (B.hipY - 0.06 * u)) * i) / 6;
        pts.push(U(sx * radAt(y) * 1.012, y, 0.004 * u));
      }
      const sm = K.add(K.g(sweep(pts, () => [0.003 * u, 0.004 * u], 10, 4)), trimMat, upper);
      sm.castShadow = false;
    }
  }
  if ((t.top === 'sweater' || t.top === 'hoodie' || t.top === 'jacket') && !outer) {
    const hy = B.hipY - 0.05 * u;
    const rr = B.hipW * 1.04 + B.belly * 0.5 + 0.006 * u;
    K.add(K.g(new THREE.CylinderGeometry(rr, rr * 0.98, 0.05 * u, 36, 1, true)), trimMat, upper, U(0, hy, 0), v3(1, 1, B.dz + 0.05));
  }

  K.layer = 'body';

  // ── detalles de la prenda exterior (Wear Them!) ──
  if (outer && outerProf) {
    K.layer = 'outer';
    const prof = outerProf;
    const hemY = (prof[0] as [number, number])[1];
    const box = sg('box', () => new THREE.BoxGeometry(1, 1, 1));
    // z de la superficie delantera en (x, y), sobre la sección elíptica de la prenda
    const oz = (x: number, y: number, lift = 0.004) => {
      const rr = profR(prof, y);
      return frontZ(y) * Math.sqrt(Math.max(0.05, 1 - (x / rr) ** 2)) + lift * u;
    };
    const dark = flatMat(mixHex(wearHex(outerC), '#000000', 0.55), 0.5);
    const yNeck = B.shY + 0.02 * u;
    if (outer === 'coat') {
      // abertura delantera cruzada: borde de la solapa en diagonal + costura hasta el bajo
      const edge: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const y = yNeck - (yNeck - hemY - 0.01 * u) * (i / 10);
        const x = y > B.waistY ? 0.05 * u * smooth(yNeck, B.chestY - 0.04 * u, y) + 0.035 * u : 0.035 * u;
        edge.push(U(x, y, oz(x, y, 0.003)));
      }
      K.add(K.g(sweep(edge, () => [0.004 * u, 0.004 * u], 24, 4)), dark, upper).castShadow = false;
      // solapas en pico (cuello de abrigo)
      for (const sx of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0); sh.lineTo(sx * 0.115 * u, 0.012 * u); sh.lineTo(sx * 0.09 * u, -0.05 * u); sh.lineTo(sx * 0.13 * u, -0.07 * u); sh.lineTo(sx * 0.03 * u, -0.2 * u);
        const lap = K.add(K.g(new THREE.ExtrudeGeometry(sh, { depth: 0.01 * u, bevelEnabled: true, bevelThickness: 0.004 * u, bevelSize: 0.004 * u, bevelSegments: 2 })), outerTrim, upper, U(sx * 0.022 * u, yNeck + 0.01 * u, oz(0.05 * u, yNeck - 0.08 * u, 0.006)));
        lap.rotation.x = -0.32;
        lap.rotation.y = sx * 0.18;
      }
      const col = K.add(K.g(new THREE.CylinderGeometry(B.neckR * 1.55, B.neckR * 1.75, 0.07 * u, 28, 1, true, 0.7, Math.PI * 2 - 1.4)), outerTrim, upper, U(0, yNeck + 0.03 * u, -0.006 * u), v3(1, 1, B.dz + 0.32));
      col.castShadow = true;
      // botonadura cruzada (2 × 3)
      const btn = flatMat(mixHex(wearHex(outerC), '#1a120c', 0.7), 0.3);
      for (let i = 0; i < 3; i++) {
        const y = B.chestY - 0.07 * u - i * 0.085 * u;
        for (const sx of [-1, 1]) {
          const x = sx * 0.065 * u + 0.02 * u;
          const b = K.add(K.g(new THREE.CylinderGeometry(0.013 * u, 0.013 * u, 0.008 * u, 14)), btn, upper, U(x, y, oz(x, y, 0.006)));
          b.rotation.x = Math.PI / 2;
        }
      }
      // cinturón con hebilla
      const by = B.waistY - 0.01 * u;
      const br = profR(prof, by);
      const belt = K.add(K.g(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)), outerTrim, upper, U(0, by, 0), v3(br + 0.006 * u, 0.045 * u, frontZ(by) + 0.006 * u));
      belt.castShadow = false;
      const buckle = K.add(K.g(new THREE.TorusGeometry(0.03 * u, 0.006 * u, 5, 4)), metalMat('gunmetal'), upper, U(0.015 * u, by, frontZ(by) + 0.012 * u));
      buckle.rotation.z = Math.PI / 4;
      buckle.scale.set(1.2, 0.85, 1);
      // bolsillos con tapeta
      for (const sx of [-1, 1]) {
        const y = B.hipY - 0.06 * u, x = sx * profR(prof, y) * 0.58;
        const fl = K.add(K.g(new RoundedBoxGeometry(0.13 * u, 0.035 * u, 0.012 * u, 2, 0.005 * u)), outerTrim, upper, U(x, y, oz(x, y, 0.006)));
        fl.rotation.y = sx * 0.5;
      }
    } else if (outer === 'raincoat') {
      // tapeta con cremallera y broches, capucha caída sobre la espalda, bolsillos con tapa
      const yTop = yNeck + 0.02 * u;
      const mid = (yTop + hemY) / 2;
      const zip: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) { const y = yTop - (yTop - hemY - 0.005 * u) * (i / 12); zip.push(U(0, y, oz(0, y, 0.004))); }
      K.add(K.g(sweep(zip, () => [0.02 * u, 0.006 * u], 30, 4)), outerTrim, upper).castShadow = false;
      for (let i = 0; i < 6; i++) {
        const y = yTop - 0.06 * u - i * ((yTop - hemY - 0.1 * u) / 5);
        const sn = K.add(K.g(new THREE.CylinderGeometry(0.009 * u, 0.009 * u, 0.006 * u, 12)), metalMat('silver'), upper, U(0, y, oz(0, y, 0.011)));
        sn.rotation.x = Math.PI / 2;
      }
      void mid;
      // capucha: casquete caído detrás del cuello
      const hood = K.add(K.g(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)), outerMat, upper, U(0, B.shY + 0.03 * u, -B.cw * B.dz * 0.55), v3(B.neckR * 2.5, 0.09 * u, B.neckR * 1.9));
      hood.rotation.x = -2.2;
      const rim = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.75, 0.014 * u, 6, 28)), outerTrim, upper, U(0, B.shY + 0.045 * u, -0.01 * u));
      rim.rotation.x = Math.PI / 2 - 0.25;
      rim.scale.set(1, B.dz + 0.4, 1);
      for (const sx of [-1, 1]) {
        K.add(K.g(new THREE.CylinderGeometry(0.004 * u, 0.004 * u, 0.09 * u, 6)), flatMat('#f2f0ea', 0.5), upper, U(sx * 0.04 * u, B.shY - 0.04 * u, oz(sx * 0.04 * u, B.shY - 0.04 * u, 0.012)));
        K.add(K.g(new THREE.CapsuleGeometry(0.01 * u, 0.018 * u, 3, 8)), flatMat('#1d1d1f', 0.4), upper, U(sx * 0.04 * u, B.shY - 0.095 * u, oz(sx * 0.04 * u, B.shY - 0.095 * u, 0.016)));
        const y = B.hipY - 0.07 * u, x = sx * profR(prof, y) * 0.56;
        const pk = K.add(K.g(new RoundedBoxGeometry(0.13 * u, 0.05 * u, 0.014 * u, 2, 0.006 * u)), outerTrim, upper, U(x, y, oz(x, y, 0.006)));
        pk.rotation.y = sx * 0.5;
      }
    } else {
      // chaqueta de plumas: cuello alto acolchado + cremallera
      const col = K.add(K.g(lathe([[B.neckR * 1.62, 0], [B.neckR * 1.72, 0.05 * u], [B.neckR * 1.6, 0.1 * u], [B.neckR * 1.5, 0.105 * u]], 28, 6)), outerMat, upper, U(0, B.shY + 0.01 * u, -0.004 * u), v3(1, 1, B.dz + 0.32));
      col.castShadow = true;
      const zip: THREE.Vector3[] = [];
      const yTop = B.shY + 0.1 * u;
      for (let i = 0; i <= 14; i++) {
        const y = yTop - (yTop - hemY - 0.005 * u) * (i / 14);
        const z = y > B.shY ? (B.neckR * 1.72) * (B.dz + 0.32) + 0.004 * u : oz(0, y, 0.006);
        zip.push(U(0, y, z));
      }
      K.add(K.g(sweep(zip, () => [0.007 * u, 0.006 * u], 34, 4)), metalMat('gunmetal'), upper).castShadow = false;
      K.add(box, metalMat('silver'), upper, U(0, yTop - 0.025 * u, (B.neckR * 1.72) * (B.dz + 0.32) + 0.012 * u), v3(0.014 * u, 0.038 * u, 0.006 * u));
      // bajo elástico
      const hr = profR(prof, hemY + 0.015 * u);
      K.add(K.g(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)), outerTrim, upper, U(0, hemY + 0.018 * u, 0), v3(hr + 0.002 * u, 0.04 * u, frontZ(hemY + 0.018 * u) + 0.002 * u)).castShadow = false;
    }
    K.layer = 'body';
  }

  // ── piernas y prenda inferior ──
  const Lt = B.crotchY + B.thighR * 0.4 - B.kneeY, Ls = B.kneeY - B.ankleY;
  const ankles: Record<number, THREE.Object3D> = {};
  const legParts = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * B.legX, hipH, 0);
    // pierna de apoyo casi vertical; la libre, algo abierta y adelantada
    const free = sx !== wSide;
    g.rotation.z = sx * (free ? 0.025 + 0.045 * shiftK : 0.012) + (t.age === 'child' ? sx * 0.02 : 0);
    g.rotation.x = free ? -0.035 * shiftK : 0.01;
    K.root.add(g);
    // rodilla: articulación para sentarse (muslo hacia delante, espinilla vertical)
    const kg = new THREE.Group();
    kg.position.set(0, -Lt, 0);
    g.add(kg);
    if (walkOn) {
      const a = legAngles(wph, sx, gait.amp);
      g.rotation.set(-a.th, 0, sx * 0.018);
      kg.rotation.x = a.kn;
    }
    if (sitting) {
      // si la pierna es larga, la rodilla sube un poco para que el pie llegue al suelo; si es corta, cuelga
      const a = Math.min(0.6, Math.max(0, Math.asin(Math.min(1, Math.max(-1, (Ls + B.ankleY - hipH) / Lt)))));
      g.rotation.set(-Math.PI / 2 - a, 0, sx * 0.07);
      kg.rotation.x = Math.PI / 2 + a;
    }
    const cl = t.bottoms === 'jeans' || t.bottoms === 'trousers';
    const k = cl ? 1.1 : 1;
    const thighM = cl ? botMat : skin;
    K.layer = cl ? 'bottoms' : 'body';
    const thigh = K.g(cylUV(new THREE.CylinderGeometry(B.thighR * k * 0.94, B.kneeR * k, Lt, 16, 4, !cl), B.thighR));
    if (cl) folds(thigh, Lt * 0.5, -Lt * 0.5, 0.025, 1.2);
    K.add(thigh, thighM, g, v3(0, -Lt / 2, 0));
    K.add(SPH(), cl ? botMat : skin, g, v3(0, -Lt, 0), B.kneeR * k);
    const shinBot = t.bottoms === 'trousers' ? B.kneeR * 1.06 : t.bottoms === 'jeans' ? B.kneeR * 0.98 : B.ankleR;
    if (cl) {
      const shin = K.g(cylUV(new THREE.CylinderGeometry(B.kneeR * k, shinBot, Ls, 16, 8, true), B.kneeR));
      folds(shin, -Ls * 0.15, -Ls * 0.5, 0.05, 2.2); // arrugas sobre el zapato
      K.add(shin, botMat, kg, v3(0, -Ls / 2, 0));
    } else {
      // pantorrilla con forma
      K.layer = 'body';
      const cg = K.g(lathe([[B.ankleR * 0.9, -Ls], [B.ankleR * 1.0, -Ls * 0.9], [B.kneeR * 1.02, -Ls * 0.45], [B.kneeR * 0.96, -Ls * 0.12], [B.kneeR * 0.9, 0.001]], 16, 14));
      K.add(cg, skin, kg);
    }
    K.layer = 'bottoms';
    if (t.bottoms === 'jeans') {
      // dobladillo vuelto, más claro (lado interior del vaquero) + costura lateral
      K.add(K.g(new THREE.CylinderGeometry(shinBot * 1.05, shinBot * 1.07, 0.04 * u, 16, 1, true)), flatMat(mixHex('#9fb6d6', '#ffffff', 0.1), 0.9), kg, v3(0, -Ls + 0.035 * u, 0));
      const stitch = flatMat(ACCENT.denimStitch, 0.7);
      const box = sg('box', () => new THREE.BoxGeometry(1, 1, 1));
      K.add(box, stitch, g, v3(sx * B.kneeR * 1.04, -Lt * 0.62, 0), v3(0.004 * u, Lt * 0.76, 0.006 * u)).castShadow = false;
      K.add(box, stitch, kg, v3(sx * B.kneeR * 1.04, -Ls * 0.3, 0), v3(0.004 * u, Ls * 0.6, 0.006 * u)).castShadow = false;
    }
    if (t.bottoms === 'trousers') {
      const cr = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), clothMat({ fabric: 'twill', color: botColor, bottom: true, shade: 0.18 }), kg, v3(0, -Ls * 0.45, B.kneeR * 1.04), v3(0.006 * u, Ls * 0.95, 0.004 * u));
      cr.castShadow = false;
    }
    if (t.bottoms === 'shorts') {
      const sl = Lt * 0.66;
      const g2 = K.g(cylUV(new THREE.CylinderGeometry(B.thighR * 1.2, B.thighR * 1.14, sl, 16, 3, true), B.thighR));
      folds(g2, sl * 0.5, -sl * 0.5, 0.04, 1);
      K.add(g2, botMat, g, v3(0, -sl / 2 + B.thighR * 0.2, 0));
      K.add(K.g(new THREE.TorusGeometry(B.thighR * 1.2, 0.006 * u, 4, 18)), clothMat({ fabric: 'cotton', color: botColor, bottom: true, shade: 0.22 }), g, v3(0, -sl + B.thighR * 0.2, 0)).rotation.x = Math.PI / 2;
    }
    K.layer = 'body';
    const ank = new THREE.Object3D();
    ank.position.set(0, -Ls, 0);
    kg.add(ank);
    ankles[sx] = ank;
    return g;
  };
  legParts(-1);
  legParts(1);
  // pelvis
  K.layer = 'bottoms';
  if (t.bottoms === 'jeans' || t.bottoms === 'trousers' || t.bottoms === 'shorts') {
    const pg = K.g(lathe([[0.002, B.crotchY - 0.03 * u], [B.hipW * 0.82, B.crotchY - 0.025 * u], [B.hipW * 0.98, B.crotchY + 0.05 * u], [B.hipW * 0.99 + B.belly * 0.3, B.hipY - 0.015 * u], [B.hipW * 0.95 + B.belly * 0.35, B.hipY + 0.01 * u]], 32, 14));
    cylUV(pg, B.hipW);
    K.add(pg, botMat, hips, undefined, v3(1, 1, B.dz - 0.01));
    // bolsillos delanteros: costura curva visible bajo el bajo de la prenda superior (nada va por dentro)
    const darkB = clothMat({ fabric: t.bottoms === 'jeans' ? 'denim' : 'twill', color: botColor, bottom: true, shade: 0.14 });
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 6; i++) {
        const tt = i / 6;
        const ang = sx * (0.55 + 0.45 * tt);
        const y = B.hipY - 0.068 * u - 0.07 * u * Math.sin(tt * Math.PI * 0.5);
        const rr = (B.hipW * 0.985 + B.belly * 0.3) * 1.012;
        pts.push(v3(Math.sin(ang) * rr, y, Math.cos(ang) * rr * (B.dz - 0.01)));
      }
      const pk = K.add(K.g(sweep(pts, () => [0.0045 * u, 0.0045 * u], 10, 5)), t.bottoms === 'jeans' ? flatMat(ACCENT.denimStitch, 0.7) : darkB, hips);
      pk.castShadow = false;
    }
  } else if (t.bottoms === 'skirt') {
    const sk = K.g(lathe([[B.hipW * 1.85, B.kneeY + 0.06 * u], [B.hipW * 1.5, B.crotchY], [B.hipW * 1.08, B.hipY], [B.hipW * 1.0, B.hipY + 0.05 * u]], 48, 18));
    const pos = sk.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ph = Math.atan2(x, z);
      const fl = smooth(B.hipY, B.kneeY, y);
      // bajo un abrigo, lo que tapa la prenda exterior se recoge para no atravesarla
      const cov = outerProf ? smooth((outerProf[0] as [number, number])[1] - 0.07 * u, (outerProf[0] as [number, number])[1] - 0.005 * u, y) : 0;
      const k2 = (1 + (0.07 * Math.sin(ph * 9) + 0.03 * Math.sin(ph * 4 + 1.3)) * fl * (1 - cov)) * (1 - 0.14 * cov);
      let xx = x * k2, yy = y + 0.012 * u * Math.sin(ph * 9) * fl * fl, zz = z * k2 * (B.dz + 0.12 - 0.1 * cov);
      if (sitting) [xx, yy, zz] = sitFold(xx, yy, zz);
      pos.setXYZ(i, xx, yy, zz);
    }
    sk.computeVertexNormals();
    cylUV(sk, B.hipW);
    K.add(sk, botMat, hips);
    K.add(K.g(new THREE.CylinderGeometry(B.hipW * 1.0, B.hipW * 1.0, 0.03 * u, 36, 1, true)), clothMat({ fabric: 'cotton', color: botColor, bottom: true, shade: 0.15 }), hips, v3(0, B.hipY + 0.035 * u, 0), v3(1, 1, B.dz + 0.12));
  }

  // ── calzado (horma con puntera, talón y cuello) ──
  K.layer = 'shoes';
  K.root.updateMatrixWorld(true);
  const fw = B.ankleR * 2.25, fl = Math.max(fw * 2.3, 0.2 * u);
  for (const sx of [-1, 1]) {
    const ap = new THREE.Vector3();
    (ankles[sx] as THREE.Object3D).getWorldPosition(ap);
    const f = new THREE.Group();
    f.position.set(ap.x + sx * 0.004 * u, Math.max(0, ap.y - B.ankleY), ap.z + 0.012 * u);
    f.rotation.y = sx * (sitting ? 0.08 : sx !== wSide ? 0.2 : 0.1);
    if (walkOn) {
      // pie libre: punta abajo al despegar y arriba antes de apoyar; el de apoyo, plano
      const a = legAngles(wph, sx, gait.amp);
      const lift = f.position.y;
      const pitch = -(a.th - a.kn) * 0.75 * Math.min(1, lift / (0.012 * u));
      f.rotation.set(pitch, sx * 0.07, 0);
      f.position.y = Math.max(lift, Math.abs(Math.sin(pitch)) * fl * 0.5);
    }
    K.root.add(f);
    if (t.shoes === 'sneakers') {
      const H = 0.1 * u;
      K.add(LAST(), sneakerMat(), f, v3(0, 0.026 * u, 0), v3(fw, H, fl));
      K.add(SOLE(), rubberMat(ACCENT.sole), f, v3(0, 0, 0), v3(fw * 1.06, 0.03 * u, fl * 1.04));
      const stripe = K.add(K.g(new THREE.TorusGeometry(fl * 0.22, 0.008 * u, 5, 12, Math.PI * 0.7)), flatMat(ACCENT.sneakerStripe, 0.5), f, v3(sx * fw * 0.47, 0.05 * u, fl * 0.12));
      stripe.rotation.y = Math.PI / 2;
      stripe.rotation.x = 0.3;
      for (let i = 0; i < 3; i++) {
        const zz = fl * (0.04 + i * 0.09);
        K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), flatMat('#dcdcdc', 0.7), f, v3(0, 0.026 * u + H * (0.95 - i * 0.12), zz), v3(fw * 0.42, 0.007 * u, 0.012 * u)).rotation.x = 0.35;
      }
    } else if (t.shoes === 'boots') {
      const bootHex = t.bootsColor ? wearHex(t.bootsColor) : ACCENT.leatherBrown;
      const lm = leatherMat(bootHex);
      K.add(LAST(), lm, f, v3(0, 0.03 * u, 0), v3(fw * 1.04, 0.1 * u, fl));
      K.add(K.g(new THREE.CylinderGeometry(B.ankleR * 1.42, B.ankleR * 1.5, 0.15 * u, 16)), lm, f, v3(0, 0.15 * u, -fl * 0.08));
      K.add(K.g(new THREE.TorusGeometry(B.ankleR * 1.42, 0.01 * u, 5, 16)), leatherMat(mixHex(bootHex, '#000000', 0.3)), f, v3(0, 0.225 * u, -fl * 0.08)).rotation.x = Math.PI / 2;
      if (t.winterBoots) {
        // bota de invierno: cuello de borreguito y cordones
        K.add(K.g(new THREE.TorusGeometry(B.ankleR * 1.5, 0.026 * u, 8, 20)), wearMat('fleece', 'white'), f, v3(0, 0.235 * u, -fl * 0.08)).rotation.x = Math.PI / 2;
        for (let i = 0; i < 4; i++) {
          K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), flatMat('#2a2420', 0.6), f, v3(0, 0.1 * u + i * 0.03 * u, -fl * 0.08 + B.ankleR * 1.42 - 0.002 * u), v3(B.ankleR * 1.1, 0.006 * u, 0.006 * u));
        }
      }
      K.add(SOLE(), rubberMat(ACCENT.bootSole), f, v3(0, 0, 0), v3(fw * 1.1, 0.034 * u, fl * 1.05));
    } else {
      K.layer = 'body';
      K.add(LAST(), skin, f, v3(0, 0.016 * u, 0), v3(fw * 0.95, 0.06 * u, fl * 0.98));
      K.layer = 'shoes';
      K.add(SOLE(), leatherMat(ACCENT.leatherTan), f, v3(0, 0, 0), v3(fw * 1.08, 0.018 * u, fl * 1.06));
      for (const zz of [0.32, 0.05]) {
        K.add(K.g(new THREE.TorusGeometry(fw * 0.46, 0.011 * u, 5, 12, Math.PI)), leatherMat(ACCENT.leatherTan), f, v3(0, 0.018 * u, fl * zz));
      }
      K.add(K.g(new THREE.TorusGeometry(B.ankleR * 1.1, 0.009 * u, 5, 14)), leatherMat(ACCENT.leatherTan), f, v3(0, 0.07 * u, -fl * 0.08)).rotation.x = Math.PI / 2;
    }
  }

  // ── accesorios ──
  K.layer = 'scarf';
  const acc = t.accessories;
  if (acc.includes('scarf')) {
    const striped = t.accessoryPattern === 'stripes';
    const sm = clothMat({ fabric: 'knit', color: t.accessoryColor, pattern: striped ? 'stripes' : 'plain' });
    const sR = B.neckR * (outer === 'puffer' ? 1.85 : outer ? 1.68 : 1.5);
    const ring = K.g(new THREE.TorusGeometry(sR, 0.042 * u, 10, 28));
    {
      const uvA = ring.getAttribute('uv') as THREE.BufferAttribute;
      const R = sR;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (uvA.getY(i) * 2 * Math.PI * 0.042 * u) / PATTERN_TILE, (uvA.getX(i) * 2 * Math.PI * R) / PATTERN_TILE);
    }
    const r = K.add(ring, sm, upper, U(0, B.shY + (outer === 'puffer' ? 0.06 : 0.025) * u, 0.005 * u));
    r.rotation.x = Math.PI / 2 - 0.15;
    r.scale.set(1, B.dz + 0.3, 1);
    const tl = 0.24 * u;
    for (const [sx, dy] of [[-1, 0], [-0.3, 0.03]] as const) {
      const g = K.g(planarUV(new RoundedBoxGeometry(0.085 * u, tl, 0.024 * u, 2, 0.01 * u)));
      const y = B.shY - tl / 2 + dy * u;
      const tail = K.add(g, sm, upper, U(sx * 0.07 * u, y, fz(y, 0.03)));
      tail.rotation.z = sx * 0.08;
      tail.rotation.x = -0.12;
    }
  }
  K.layer = 'backpack';
  if (acc.includes('backpack')) {
    const ac = t.accessoryColor;
    const bm = clothMat({ fabric: 'nylon', color: ac });
    const strapM = clothMat({ fabric: 'nylon', color: ac, shade: 0.28 });
    const h = (B.shY - B.waistY) * 1.05, d = 0.17 * u, w = B.sw * 1.7;
    const backZ = -(B.cw * (B.dz + 0.06));
    const cy = B.shY + 0.07 * u - h / 2;
    K.add(K.g(new RoundedBoxGeometry(w, h, d, 3, 0.05 * u)), bm, upper, U(0, cy, backZ - d / 2 + 0.01 * u));
    K.add(K.g(new RoundedBoxGeometry(w * 0.8, h * 0.45, d * 0.45, 2, 0.03 * u)), strapM, upper, U(0, cy - h * 0.2, backZ - d - 0.015 * u));
    const handle = K.add(K.g(new THREE.TorusGeometry(0.035 * u, 0.008 * u, 5, 12, Math.PI)), strapM, upper, U(0, B.shY + 0.07 * u, backZ - d / 2));
    handle.rotation.y = Math.PI / 2;
    for (const sx of [-1, 1]) {
      const x = sx * B.sw * 0.5;
      const pts = [
        v3(x, B.shY - 0.02 * u, backZ - 0.01 * u), v3(x, B.shY + 0.035 * u, -0.01 * u),
        v3(x * 1.02, B.shY - 0.04 * u, fz(B.shY - 0.05 * u, 0.01)), v3(x * 0.96, B.chestY - 0.03 * u, fz(B.chestY - 0.03 * u, 0.012)),
        v3(x * 0.92, B.waistY + 0.01 * u, fz(B.waistY, 0.012)),
      ].map((p) => p.add(v3(0, upperOff, 0)));
      const strap = sweep(pts, () => [0.028 * u, 0.008 * u], 22, 6);
      const sm = K.add(K.g(strap), strapM, upper);
      sm.castShadow = true;
      K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), metalMat('gunmetal'), upper, U(x * 0.97, B.chestY - 0.02 * u, fz(B.chestY - 0.02 * u, 0.022)), v3(0.05 * u, 0.025 * u, 0.012 * u));
    }
  }
  // posición de la mano (para el paraguas)
  K.root.updateMatrixWorld(true);
  K.layer = 'umbrella';
  if (acc.includes('umbrella')) {
    const hp = new THREE.Vector3();
    (handPos[-1] as THREE.Object3D).getWorldPosition(hp);
    const uc = t.umbrellaColor ?? t.accessoryColor;
    const um = clothMat({ fabric: 'nylon', color: uc });
    const ug = new THREE.Group();
    ug.position.set(hp.x - 0.005 * u, 0, hp.z + handR * 0.6);
    K.root.add(ug);
    const top = hp.y + 0.02 * u;
    const shaftL = top;
    K.add(sg('shaft', () => new THREE.CylinderGeometry(1, 1, 1, 8)), metalMat('silver'), ug, v3(0, shaftL / 2, 0), v3(0.007 * u, shaftL, 0.007 * u));
    const cBot = 0.07 * u, cTop = top - 0.1 * u;
    const cg = K.g(lathe([[0.006 * u, cBot], [0.03 * u, cBot + (cTop - cBot) * 0.2], [0.045 * u, cBot + (cTop - cBot) * 0.62], [0.03 * u, cTop - 0.015 * u], [0.008 * u, cTop]], 24, 16));
    const pos = cg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const k2 = 1 + 0.28 * Math.abs(Math.sin(Math.atan2(x, z) * 4));
      pos.setXYZ(i, x * k2, pos.getY(i), z * k2);
    }
    cg.computeVertexNormals();
    K.add(cg, um, ug);
    K.add(K.g(new THREE.CylinderGeometry(0.05 * u * 1.02, 0.05 * u, 0.018 * u, 16)), clothMat({ fabric: 'nylon', color: uc, shade: 0.3 }), ug, v3(0, cBot + (cTop - cBot) * 0.55, 0));
    K.add(K.g(new THREE.ConeGeometry(0.008 * u, 0.06 * u, 8)), metalMat('silver'), ug, v3(0, 0.035 * u, 0)).rotation.x = Math.PI;
    const hook = K.add(K.g(new THREE.TorusGeometry(0.035 * u, 0.011 * u, 6, 14, Math.PI)), leatherMat(ACCENT.umbrellaWood), ug, v3(0.035 * u, top + 0.005 * u, 0));
    hook.rotation.z = 0;
  }

  // ── collar: cadena fina que sigue la base del cuello y cae sobre el pecho, con un dije ──
  K.layer = 'necklace';
  if (t.necklace) {
    const gold = metalMat(t.necklace === 'silver' ? 'silver' : 'gold');
    const yb = B.shY + 0.04 * u, ys = B.shY + 0.028 * u, yf = B.shY - (fem ? 0.1 : 0.075) * u;
    const nz = B.neckR * 1.22 * (B.dz + 0.25);
    const pts = [
      v3(0, yb, -nz * 1.02), v3(B.neckR * 0.95, yb - 0.003 * u, -nz * 0.72), v3(B.neckR * 1.34, ys, -nz * 0.05),
      v3(B.neckR * 1.16, B.shY - 0.012 * u, fz(B.shY - 0.012 * u, 0.0)), v3(B.neckR * 0.62, yf + 0.022 * u, fz(yf + 0.022 * u, 0.004)),
      v3(0, yf, fz(yf, 0.005)), v3(-B.neckR * 0.62, yf + 0.022 * u, fz(yf + 0.022 * u, 0.004)), v3(-B.neckR * 1.16, B.shY - 0.012 * u, fz(B.shY - 0.012 * u, 0.0)),
      v3(-B.neckR * 1.34, ys, -nz * 0.05), v3(-B.neckR * 0.95, yb - 0.003 * u, -nz * 0.72),
    ].map((p) => p.add(v3(0, upperOff, 0)));
    const curveN = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    K.add(K.g(new THREE.TubeGeometry(curveN, 120, 0.0042 * u, 6, true)), gold, upper);
    // dije: gota con engaste y piedra
    const py = yf - 0.016 * u;
    K.add(K.g(new THREE.TorusGeometry(0.006 * u, 0.0018 * u, 6, 12)), gold, upper, U(0, yf - 0.004 * u, fz(yf, 0.008)));
    const drop = K.g(lathe([[0.001, -0.018 * u], [0.008 * u, -0.012 * u], [0.011 * u, -0.004 * u], [0.008 * u, 0.004 * u], [0.001, 0.008 * u]], 24, 8));
    K.add(drop, gold, upper, U(0, py, fz(py, 0.009)), v3(1, 1, 0.55));
    K.add(SPH_LO(), lensMat(false), upper, U(0, py - 0.002 * u, fz(py, 0.015)), 0.0055 * u);
  }

  // ── corbata (sobre la camisa): nudo + pala que sigue el pecho y termina en punta ──
  K.layer = 'tie';
  if (t.tie && t.top === 'shirt' && !outer) {
    const tm = clothMat({ fabric: 'twill', color: t.tie });
    const yK = B.shY + 0.012 * u, y0 = B.shY - 0.012 * u, y1 = B.waistY - 0.035 * u;
    const N = 30, half = (k: number) => (0.017 + 0.024 * k) * u;
    const posA: number[] = [], idx: number[] = [];
    const cols = [-1, -0.5, 0, 0.5, 1];
    for (let i = 0; i <= N; i++) {
      const k = i / N, y = y0 + (y1 - y0) * k;
      const tip = smooth(0.86, 1, k);
      const w = half(k);
      for (const c of cols) {
        const yy = y - (1 - Math.abs(c)) * tip * 0.055 * u * (k > 0.86 ? 1 : 0);
        const z = fz(yy, 0.011) + (1 - c * c) * 0.0035 * u;
        posA.push(c * w, yy + upperOff, z);
      }
    }
    const C = cols.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < C - 1; j++) {
      const a = i * C + j, b = a + 1, c2 = a + C, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    K.add(K.g(g), tm, upper);
    // borde (grosor) para que no se vea como una lámina
    const edge = clothMat({ fabric: 'twill', color: t.tie, shade: 0.3 });
    for (const c of [-1, 1]) {
      const ep: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i += 3) {
        const k = i / N, y = y0 + (y1 - y0) * k;
        ep.push(v3(c * half(k), y + upperOff, fz(y, 0.008)));
      }
      K.add(K.g(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ep), 24, 0.0028 * u, 4, false)), edge, upper);
    }
    const knot = K.g(lathe([[0.001, -0.022 * u], [0.012 * u, -0.02 * u], [0.02 * u, -0.004 * u], [0.022 * u, 0.012 * u], [0.018 * u, 0.02 * u], [0.001, 0.021 * u]], 18, 8));
    K.add(knot, tm, upper, U(0, yK - 0.006 * u, fz(yK - 0.006 * u, 0.012)), v3(1.15, 1, 0.6));
  }

  // ── bolso de mano (derecha de la imagen): cuerpo de cuero, solapa, broche y dos asas ──
  K.layer = 'bag';
  if (t.handbag) {
    K.root.updateMatrixWorld(true);
    const hp = new THREE.Vector3();
    (handPos[1] as THREE.Object3D).getWorldPosition(hp);
    const lm = leatherMat(mixHex(wearHex(t.handbag), '#000000', 0.06));
    const trimB = leatherMat(mixHex(wearHex(t.handbag), '#000000', 0.35));
    const bg = new THREE.Group();
    const bw = 0.25 * u, bh = 0.18 * u, bd = 0.085 * u;
    bg.position.set(hp.x + 0.035 * u, hp.y - 0.075 * u - bh / 2, hp.z);
    bg.rotation.y = -0.55;
    K.root.add(bg);
    // cuerpo trapezoidal (más ancho abajo)
    const body = K.g(new RoundedBoxGeometry(bw, bh, bd, 4, 0.022 * u));
    const bp = body.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i) / bh + 0.5; bp.setX(i, bp.getX(i) * (0.84 + 0.16 * (1 - y))); }
    body.computeVertexNormals();
    K.add(body, lm, bg);
    const flap = K.g(new RoundedBoxGeometry(bw * 0.86, bh * 0.42, 0.01 * u, 2, 0.006 * u));
    K.add(flap, lm, bg, v3(0, bh * 0.28, bd / 2 + 0.004 * u)).rotation.x = -0.06;
    K.add(K.g(new THREE.TorusGeometry(bw * 0.43, 0.0022 * u, 4, 40)), trimB, bg, v3(0, 0, bd / 2 + 0.001 * u), v3(1, bh / bw * 1.05, 1));
    K.add(K.g(new RoundedBoxGeometry(0.028 * u, 0.02 * u, 0.008 * u, 2, 0.003 * u)), metalMat('gold'), bg, v3(0, bh * 0.08, bd / 2 + 0.011 * u));
    for (const e of [-1, 1]) {
      const h2 = K.add(K.g(new THREE.TorusGeometry(0.07 * u, 0.0075 * u, 8, 24, Math.PI)), trimB, bg, v3(0, bh / 2 - 0.004 * u, e * bd * 0.22));
      h2.scale.set(1, 1.12, 1);
      for (const sx2 of [-1, 1]) K.add(K.g(new THREE.TorusGeometry(0.008 * u, 0.0026 * u, 5, 10)), metalMat('gold'), bg, v3(sx2 * 0.07 * u, bh / 2 + 0.002 * u, e * bd * 0.22));
    }
  }

  K.layer = 'body';
  // fusión por material: ~60 mallas → ~15 draw calls (y otras tantas en el pase de sombra)
  const merged = mergeByMaterial(K.root);
  K.own.forEach((g) => g.dispose());
  K.own.length = 0;
  return {
    root: merged.root,
    meshes: merged.count,
    parts: K.meshes,
    fingers,
    head: { y: B.headC - drop, h: B.headH },
    hairVariant,
    dispose: () => { merged.geos.forEach((g) => g.dispose()); merged.geos.length = 0; },
  };
}

/** Hornea las transformaciones y agrupa la geometría por (material, proyecta sombra). */
function mergeByMaterial(root: THREE.Object3D): { root: THREE.Group; geos: THREE.BufferGeometry[]; count: number } {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
  const m = new THREE.Matrix4();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.Material;
    const key = `${mat.uuid}${mesh.castShadow ? '+' : '-'}`;
    let b = buckets.get(key);
    if (!b) { b = { mat, cast: mesh.castShadow, geos: [] }; buckets.set(key, b); }
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const g = new THREE.BufferGeometry();
    const src = mesh.geometry;
    g.setAttribute('position', (src.getAttribute('position') as THREE.BufferAttribute).clone());
    const n = src.getAttribute('position').count;
    if (src.getAttribute('normal')) g.setAttribute('normal', (src.getAttribute('normal') as THREE.BufferAttribute).clone());
    g.setAttribute('uv', src.getAttribute('uv') ? (src.getAttribute('uv') as THREE.BufferAttribute).clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if ((mat as THREE.MeshStandardMaterial).vertexColors) {
      // color por vértice (pelo): las piezas sin color usan blanco (= sin cambio)
      const c = src.getAttribute('color') as THREE.BufferAttribute | undefined;
      g.setAttribute('color', c && c.itemSize === 3 ? c.clone() : new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    }
    if (src.index) g.setIndex(src.index.clone());
    else { const idx: number[] = []; for (let i = 0; i < n; i++) idx.push(i); g.setIndex(idx); }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    g.applyMatrix4(m);
    if (m.determinant() < 0) {
      const ia = g.index as THREE.BufferAttribute;
      for (let i = 0; i < ia.count; i += 3) { const a = ia.getX(i + 1); ia.setX(i + 1, ia.getX(i + 2)); ia.setX(i + 2, a); }
    }
    b.geos.push(g);
  });
  const out = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  buckets.forEach((b) => {
    const g = b.geos.length === 1 ? b.geos[0] as THREE.BufferGeometry : mergeGeometries(b.geos);
    if (b.geos.length > 1) b.geos.forEach((x) => x.dispose());
    if (!g) return;
    const mesh = new THREE.Mesh(g, b.mat);
    mesh.castShadow = b.cast && !(b.mat as THREE.MeshStandardMaterial).transparent;
    mesh.receiveShadow = true;
    out.add(mesh);
    geos.push(g);
  });
  return { root: out, geos, count: out.children.length };
}
