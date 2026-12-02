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
import { mulberry32, type Traits } from '../traits';
import { ACCENT, mixHex, HAIR_ALBEDO } from './palette';
import {
  acetateMat, blushMat, clothMat, eyeWhiteMat, flatMat, glintMat, hairMat, irisMat, leatherMat, lensMat,
  metalMat, mouthMat, rubberMat, skinMat, skinShade, sneakerMat, stubbleMat, tattooMat, type ClothSpec,
} from './materials';
import { PATTERN_TILE } from './textures';

const H_SCALE = { short: 0.8, average: 0.9, tall: 0.99 } as const;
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
export function traitsSignature(t: Traits): string {
  const keys = Object.keys(t).sort() as (keyof Traits)[];
  return keys.map((k) => `${k}=${Array.isArray(t[k]) ? [...(t[k] as string[])].sort().join('+') : String(t[k])}`).join('|');
}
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

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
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

// ───────────────────────── cuerpo ─────────────────────────

interface Body {
  S: number; FH: number; headH: number; hw: number; hh: number; hd: number; headC: number;
  chinY: number; shY: number; chestY: number; waistY: number; hipY: number; crotchY: number; kneeY: number; ankleY: number;
  sw: number; cw: number; ww: number; hipW: number; belly: number; armR: number; neckR: number;
  thighR: number; kneeR: number; ankleR: number; legX: number; dz: number; fem: boolean; bust: number;
}

function bodyOf(t: Traits): Body {
  const fem = t.gender === 'female';
  const S = H_SCALE[t.height] * A_SCALE[t.age];
  const FH = 2.133 * S;
  const hr = HEAD_RATIO[t.age];
  const headH = FH * hr * (t.age === 'child' ? 1 : 1);
  const hh = headH / 2, hw = headH * 0.43, hd = headH * 0.46;
  const chinY = FH - headH;
  const headC = chinY + hh;
  const shY = chinY - headH * 0.1;
  const lanky = t.build === 'lanky';
  const crotchY = shY * (lanky ? 0.62 : 0.6);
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
    neckR: hw * (t.build === 'muscular' ? 0.45 : 0.38),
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
  meshes: number;
}

type Mat = THREE.Material;

class Kit {
  root = new THREE.Group();
  own: THREE.BufferGeometry[] = [];
  meshes = 0;
  add(geo: THREE.BufferGeometry, mat: Mat, parent: THREE.Object3D, p?: THREE.Vector3, s?: THREE.Vector3 | number, cast = true): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.copy(p);
    if (s !== undefined) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.copy(s);
    m.castShadow = cast && !(mat as THREE.MeshStandardMaterial).transparent;
    m.receiveShadow = true;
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

export function buildPerson(t: Traits): PersonModel {
  const sig = traitsSignature(t);
  const rng = mulberry32(hashStr(sig));
  const B = bodyOf(t);
  const K = new Kit();
  const { S } = B;
  const u = S; // unidad de detalle proporcional
  const skin = skinMat(t.skin);
  const fem = B.fem;
  const longSleeve = !(t.top === 'tshirt' || t.top === 'dress');

  // ── materiales de ropa ──
  const fabricOfTop = t.top === 'sweater' ? 'knit' : t.top === 'hoodie' ? 'fleece' : t.top === 'jacket' ? 'twill' : 'cotton';
  const topSpec: ClothSpec = { fabric: fabricOfTop, color: t.topColor, pattern: t.topPattern };
  const topMat = clothMat(topSpec);
  const trimMat = clothMat({ fabric: t.top === 'sweater' || t.top === 'hoodie' ? 'rib' : fabricOfTop, color: t.topColor, shade: 0.14 });
  const botColor = t.bottomsColor ?? 'blue';
  const botMat = t.bottoms === 'none' ? topMat
    : clothMat({ fabric: t.bottoms === 'jeans' ? 'denim' : t.bottoms === 'trousers' ? 'twill' : 'cotton', color: botColor, bottom: true });

  const upper = new THREE.Group(); // todo lo que se inclina con la edad
  K.root.add(upper);
  upper.position.y = B.hipY;
  const upperOff = -B.hipY; // los hijos usan y absoluta sumando este offset
  if (t.age === 'senior') upper.rotation.x = 0.07;
  else if (t.age === 'middle' && t.build === 'stocky') upper.rotation.x = 0.02;
  const U = (x: number, y: number, z: number) => v3(x, y + upperOff, z);

  // ── torso (prenda superior) ──
  const torsoProfile: [number, number][] = [];
  const dress = t.top === 'dress';
  if (dress) {
    torsoProfile.push(
      [B.hipW * 1.85, B.kneeY + 0.02 * u], [B.hipW * 1.52, B.crotchY - 0.02 * u], [B.hipW * 1.15, B.hipY],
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
      const x = pos.getX(i), y = pos.getY(i), z0 = pos.getZ(i);
      const r = Math.hypot(x, z0) || 1;
      const front = Math.max(0, z0 / r);
      let z = z0 * depthAt(y) + bulge(y, front) * (z0 > 0 ? 1 : 0);
      let xx = x;
      if (dress && y < B.waistY) {
        const ph = Math.atan2(x, z0);
        const k2 = 1 + 0.035 * Math.sin(ph * 11) * smooth(B.waistY, B.kneeY, y);
        xx *= k2; z *= k2;
      }
      pos.setXYZ(i, xx, y + upperOff * 0, z);
    }
    torsoG.computeVertexNormals();
    cylUV(torsoG, B.cw);
  }
  // el vestido baja por debajo de la cadera: va al grupo raíz; el resto, al superior
  const torsoParent = dress ? K.root : upper;
  const tm = K.add(torsoG, topMat, torsoParent);
  if (!dress) tm.position.y = upperOff;
  const frontZ = (y: number) => {
    // radio del perfil (aprox. lineal) × profundidad + bultos
    let r = 0;
    const pts = torsoProfile;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as [number, number], b = pts[i] as [number, number];
      if (y >= a[1] && y <= b[1]) { r = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); break; }
    }
    return r * depthAt(y) + bulge(y, 1);
  };

  // ── cuello y cabeza ──
  const neckG = sg(`neck`, () => new THREE.CylinderGeometry(1, 1.08, 1, 16, 1, true));
  K.add(neckG, skin, upper, U(0, (B.shY + B.chinY + B.hh * 0.5) / 2, -0.01 * u), v3(B.neckR, B.chinY + B.hh * 0.5 - B.shY, B.neckR * 0.95));

  const head = new THREE.Group();
  head.position.copy(U(0, B.headC, 0.01 * u));
  head.rotation.z = (rng() - 0.5) * 0.08;
  head.rotation.y = (rng() - 0.5) * 0.12;
  head.rotation.x = t.age === 'senior' ? 0.06 : (rng() - 0.5) * 0.04;
  upper.add(head);
  const jawK = t.age === 'child' ? 0.12 : fem ? 0.26 : t.build === 'stocky' ? 0.14 : 0.2;
  const headPt = (d: THREE.Vector3, r: number, out = new THREE.Vector3()) => {
    const jaw = d.y < 0 ? 1 - jawK * Math.pow(-d.y, 1.6) : 1;
    const back = d.z < 0 ? 0.96 : 1;
    const chin = d.y < -0.55 && d.z > 0 ? (-d.y - 0.55) * 0.12 : 0;
    return out.set(d.x * B.hw * jaw * r, d.y * B.hh * r, (d.z * B.hd * back + chin * B.hd) * r);
  };
  /** Punto de la superficie de la cara para coordenadas frontales (ux, uy). */
  const face = (ux: number, uy: number, lift = 0) => {
    const d = v3(ux, uy, Math.sqrt(Math.max(0.02, 1 - ux * ux - uy * uy)));
    return headPt(d, 1 + lift);
  };
  const faceN = (ux: number, uy: number) => {
    const d = v3(ux, uy, Math.sqrt(Math.max(0.02, 1 - ux * ux - uy * uy)));
    return v3(d.x / B.hw, d.y / B.hh, d.z / B.hd).normalize();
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
  const headG = shell(() => 1, 40, 30);
  K.add(headG, skin, head);

  // orejas
  for (const sx of [-1, 1]) {
    const ear = K.add(SPH(), skin, head, v3(sx * B.hw * 0.97, -B.hh * 0.1, -B.hd * 0.06), v3(B.hw * 0.11, B.hh * 0.21, B.hd * 0.17));
    ear.rotation.y = sx * 0.35;
  }
  const orient = (m: THREE.Object3D, n: THREE.Vector3) => m.quaternion.setFromUnitVectors(Z, n);

  // ojos
  const eyeY = -0.06, eyeX = 0.36;
  const eyeW = B.hw * 0.17, eyeH = B.hw * 0.2;
  for (const sx of [-1, 1]) {
    const c = face(sx * eyeX, eyeY, -0.02), n = faceN(sx * eyeX, eyeY);
    const w = K.add(SPH(), eyeWhiteMat(), head, c, v3(eyeW, eyeH, eyeW * 0.6));
    orient(w, n);
    const ir = K.add(SPH(), irisMat(), head, c.clone().addScaledVector(n, eyeW * 0.42), v3(eyeW * 0.72, eyeW * 0.8, eyeW * 0.32));
    orient(ir, n);
    K.add(SPH_LO(), glintMat(), head, c.clone().addScaledVector(n, eyeW * 0.62).add(v3(-eyeW * 0.25, eyeW * 0.3, 0)), eyeW * 0.2, false);
    // cejas
    const browC = face(sx * 0.37, 0.17, 0.01);
    const bl = eyeW * 2.0, br = B.hh * (fem ? 0.022 : 0.032);
    const brow = K.add(K.g(new THREE.CapsuleGeometry(br, bl, 3, 6)), flatMat(mixHex(HAIR_ALBEDO[t.hairColor ?? t.beardColor ?? 'brown'], '#000000', 0.35), 0.8), head, browC);
    brow.rotation.z = Math.PI / 2 - sx * (fem ? 0.12 : 0.05);
    brow.rotation.y = sx * 0.3;
    if (fem) {
      const lash = K.add(K.g(new THREE.CapsuleGeometry(B.hh * 0.012, eyeW * 0.6, 2, 4)), flatMat('#1a1412', 0.6), head, face(sx * (eyeX + 0.13), eyeY + 0.12, 0.02));
      lash.rotation.z = sx * -0.9;
    }
  }
  // nariz
  K.add(SPH(), skin, head, face(0, -0.3, 0.03), v3(B.hw * 0.11, B.hh * 0.1, B.hd * 0.11));
  // mejillas (niños y mujeres)
  if (t.age === 'child' || fem) {
    for (const sx of [-1, 1]) {
      const m = K.add(K.g(new THREE.CircleGeometry(B.hw * 0.17, 16)), blushMat(), head, face(sx * 0.55, -0.32, 0.03), undefined, false);
      orient(m, faceN(sx * 0.55, -0.32));
    }
  }
  // boca: sonrisa
  const beardLift = t.facialHair === 'beard' ? 0.1 : 0.015;
  {
    const arc = Math.PI * 0.72;
    const mouth = K.add(K.g(new THREE.TorusGeometry(B.hw * 0.2, B.hh * (fem ? 0.034 : 0.03), 6, 18, arc)), fem && t.age !== 'child' ? flatMat(ACCENT.lips, 0.4) : mouthMat(), head, face(0, -0.4, beardLift));
    const n = faceN(0, -0.4);
    orient(mouth, n);
    mouth.rotateZ(-Math.PI / 2 - arc / 2);
  }
  // arrugas por edad
  if (t.age === 'middle' || t.age === 'senior') {
    const wm = skinShade(t.skin, t.age === 'senior' ? 0.32 : 0.22, 'wrinkle');
    const lines: [number, number, number, number][] = [[0.27, -0.42, 0.5, 0.9]]; // nasolabial
    if (t.age === 'senior') lines.push([0.0, 0.42, 0.0, 1.6], [0.0, 0.53, 0.0, 1.3], [0.62, -0.03, 0.35, 0.5]);
    else lines.push([0.0, 0.45, 0.0, 1.2]);
    for (const [x, y, rot, len] of lines) {
      for (const sx of x === 0 ? [0] : [-1, 1]) {
        const g = K.g(new THREE.CapsuleGeometry(B.hh * 0.012, B.hw * 0.2 * len, 2, 4));
        const m = K.add(g, wm, head, face(sx * x, y, 0.008), undefined, false);
        orient(m, faceN(sx * x, y));
        m.rotateZ(x === 0 ? Math.PI / 2 : sx * rot);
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
  const hairColor = t.hairColor;
  const hs = t.hairStyle;
  const hasHat = t.hat !== 'none';
  if (hairColor && hs !== 'bald') {
    const hm = hairMat(hairColor);
    const sleek = hs === 'long' || hs === 'wavy' || hs === 'ponytail' || hs === 'bun';
    const ctrl: Record<string, number[]> = {
      short: [0.5, 0.42, 0.2, -0.12, -0.45],
      sleek: [0.5, 0.4, 0.18, -0.1, -0.5],
      straight: [0.2, 0.22, 0.16, -0.1, -0.5],
      receding: [0.74, 0.8, 0.24, -0.05, -0.42],
      curly: [0.46, 0.34, 0.12, -0.2, -0.55],
      spiky: [0.5, 0.4, 0.18, -0.1, -0.45],
    };
    const c = ctrl[sleek ? 'sleek' : hs in ctrl ? hs : 'short'] as number[];
    const thrOf = (d: THREE.Vector3) => {
      const a = Math.abs(Math.atan2(d.x, d.z)) / Math.PI;
      let thr = curve([[0, c[0] as number], [0.22, c[1] as number], [0.5, c[2] as number], [0.68, c[3] as number], [1, c[4] as number]], a);
      if (!fem && hs === 'short' && a > 0.36 && a < 0.48) thr -= 0.18 * Math.sin(((a - 0.36) / 0.12) * Math.PI); // patillas
      if (hs !== 'straight' && hs !== 'receding' && d.z > 0) thr += 0.12 * d.x * d.z - 0.04 * Math.abs(d.x) * d.z; // raya al lado
      return thr;
    };
    const baseT = hs === 'curly' ? 0.1 : hs === 'short' ? 0.07 : hs === 'receding' ? 0.04 : 0.055;
    const thick = (d: THREE.Vector3) => {
      let tk = baseT + (hs === 'short' || hs === 'spiky' ? 0.07 : 0.03) * Math.max(0, d.y);
      if (hs === 'short' && d.z > 0 && d.y > 0.3) tk += 0.04 * d.z; // tupé
      if (hasHat) tk = Math.min(tk, 0.035);
      return tk;
    };
    const capG = shell((d) => {
      const m = smooth(-0.1, 0.08, d.y - thrOf(d));
      return 0.92 + (1 + thick(d) - 0.92) * m;
    }, 48, 36);
    K.add(capG, hm, head);

    // melena trasera (long / wavy / straight)
    if (hs === 'long' || hs === 'wavy' || hs === 'straight') {
      const yTop = B.hh * 0.25;
      const yBot = (hs === 'long' ? B.chestY - 0.01 * u : hs === 'wavy' ? B.shY - 0.05 * u : B.chinY - 0.03 * u) - B.headC;
      const spreadX = hs === 'straight' ? B.hw * 1.16 : B.sw * (hs === 'long' ? 0.86 : 0.8);
      const backZ = -Math.max(B.hd * 0.9, B.cw * B.dz + 0.035 * u);
      const nT = 14, nA = 26;
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let i = 0; i <= nT; i++) {
        const tt = i / nT;
        const y = yTop + (yBot - yTop) * tt;
        const amax = Math.PI * (0.45 + 0.07 * smooth(0.3, 1, tt));
        for (let j = 0; j <= nA; j++) {
          const th = -amax + (2 * amax * j) / nA;
          const ph = Math.PI + th;
          const st = smooth(0, 0.6, tt);
          let rx = B.hw * 1.08 + (spreadX - B.hw * 1.08) * st;
          let rz = B.hd * 1.08 + (-backZ - B.hd * 1.08) * st;
          if (hs === 'wavy') { const k2 = 1 + 0.06 * Math.sin(th * 9 + tt * 8) * tt; rx *= k2; rz *= k2; }
          if (hs === 'straight') { rx = B.hw * 1.1 + (spreadX - B.hw * 1.1) * smooth(0, 0.5, tt); rz = B.hd * 1.08; }
          const yy = y + (hs === 'wavy' ? Math.sin(th * 7) * 0.02 * u * tt : 0);
          pos.push(Math.sin(ph) * rx, yy, Math.cos(ph) * rz);
          uv.push(j / nA * 3, tt * 2.5);
        }
      }
      for (let i = 0; i < nT; i++) for (let j = 0; j < nA; j++) {
        const a = i * (nA + 1) + j, b2 = a + nA + 1;
        idx.push(a, b2, a + 1, b2, b2 + 1, a + 1);
      }
      const g = K.g(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      K.add(g, hm, head);
      if (hs !== 'straight') {
        // mechones delanteros por detrás de la oreja y sobre los hombros
        for (const sx of [-1, 1]) {
          const end = hs === 'long' ? B.chestY + 0.01 * u : B.shY - 0.02 * u;
          const pts = [
            v3(sx * B.hw * 0.92, B.hh * 0.05, -B.hd * 0.35),
            v3(sx * B.hw * 1.06, -B.hh * 0.7, -B.hd * 0.2),
            v3(sx * B.sw * 0.66, B.shY + 0.03 * u - B.headC, frontZ(B.shY - 0.03 * u) * 0.4),
            v3(sx * B.sw * 0.56, end - B.headC, frontZ(Math.max(B.chestY, end)) + 0.015 * u),
          ];
          if (hs === 'wavy') pts.splice(2, 0, v3(sx * B.hw * 1.2, -B.hh * 1.2, -B.hd * 0.1));
          const lock = sweep(pts, (tt) => [0.05 * u * (1 - tt * 0.55), 0.022 * u * (1 - tt * 0.4)], 22, 10);
          K.add(K.g(lock), hm, head);
        }
      }
    }
    if (hs === 'ponytail') {
      const base = v3(B.hw * 0.25, B.hh * 0.42, -B.hd * 0.92);
      const scr = K.add(K.g(new THREE.TorusGeometry(0.035 * u, 0.014 * u, 6, 14)), clothMat({ fabric: 'cotton', color: 'pink' }), head, base);
      scr.lookAt(base.clone().add(v3(0.3, 0.2, -1)).add(head.position));
      const tail = sweep([
        base, v3(B.hw * 0.7, B.hh * 0.3, -B.hd * 1.3), v3(B.hw * 1.2, -B.hh * 0.35, -B.hd * 1.05),
        v3(B.hw * 1.32, -B.hh * 1.05, -B.hd * 0.7), v3(B.hw * 1.2, B.shY - B.headC - 0.02 * u, -B.hd * 0.45),
      ], (tt) => [0.055 * u * (1 - tt * 0.6) + 0.01 * u * Math.sin(tt * Math.PI), 0.045 * u * (1 - tt * 0.6)], 24, 10);
      K.add(K.g(tail), hm, head);
    }
    if (hs === 'bun') {
      K.add(SPH(), hm, head, v3(0, B.hh * 0.98, -B.hd * 0.3), v3(B.hh * 0.36, B.hh * 0.32, B.hh * 0.36));
      const scr = K.add(K.g(new THREE.TorusGeometry(B.hh * 0.25, B.hh * 0.05, 6, 14)), clothMat({ fabric: 'cotton', color: 'black' }), head, v3(0, B.hh * 0.78, -B.hd * 0.26));
      scr.rotation.x = Math.PI / 2 - 0.4;
    }
    if (hs === 'spiky') {
      const parts: THREE.BufferGeometry[] = [];
      const n = 15;
      for (let i = 0; i < n; i++) {
        const el = 0.35 + rng() * 0.6, az = (i / n - 0.5) * Math.PI * 1.7 + (rng() - 0.5) * 0.3;
        const ce = Math.sqrt(1 - el * el);
        const d = v3(Math.sin(az) * ce, el, Math.cos(az) * ce).normalize();
        if (d.y < thrOf(d) + 0.08) continue;
        const L = B.hh * (0.32 + rng() * 0.2);
        const cone = new THREE.ConeGeometry(B.hh * 0.13, L, 6);
        cone.translate(0, L / 2, 0);
        const p = headPt(d, 1 + thick(d) * 0.6);
        const dirOut = v3(d.x / B.hw, d.y / B.hh * 1.6, d.z / B.hd).normalize();
        cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, dirOut));
        cone.translate(p.x, p.y, p.z);
        parts.push(cone);
      }
      if (parts.length) {
        const g = K.g(mergeGeometries(parts));
        parts.forEach((p) => p.dispose());
        K.add(g, hm, head);
      }
    }
    if (hs === 'curly') {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 70; i++) {
        const d = v3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
        const a = Math.abs(Math.atan2(d.x, d.z)) / Math.PI;
        const ok = d.y > thrOf(d) + 0.05 || (a > 0.42 && d.y > -0.45 && d.y < 0.2);
        if (!ok || (hasHat && d.y > 0.2)) continue;
        const r = B.hh * (0.17 + rng() * 0.08);
        const sph = new THREE.SphereGeometry(r, 10, 8);
        const p = headPt(d, 1.06 + rng() * 0.08);
        sph.translate(p.x, p.y, p.z);
        parts.push(sph);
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
        const pts = [face(0, -0.39, 0.07), face(sx * 0.2, -0.4, 0.07), face(sx * 0.36, -0.5, 0.05)];
        const g = sweep(pts, (tt) => [B.hh * 0.06 * (1 - tt * 0.5), B.hh * 0.04 * (1 - tt * 0.4)], 10, 8);
        K.add(K.g(g), hairMat(t.beardColor, 'beard'), head);
      }
    }
  }

  // ── gafas ──
  if (t.glasses !== 'none') {
    const fm = t.glasses === 'round' ? metalMat('gold') : acetateMat();
    const glass = new THREE.Group();
    head.add(glass);
    const gz = B.hd * 1.0 + B.hd * 0.08;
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
      // patilla
      const tl = B.hd * 0.95;
      const temple = K.add(sg('templebox', () => new THREE.BoxGeometry(1, 1, 1)), fm, glass, v3(sx * B.hw * 0.97, cy + B.hh * 0.03, gz - tl / 2 - 0.01 * u), v3(tube * 1.1, tube * 1.3, tl));
      temple.rotation.y = sx * 0.12;
    }
    const bridge = K.add(K.g(new THREE.TorusGeometry(B.hw * 0.08, tube * 0.8, 6, 10, Math.PI)), fm, glass, v3(0, eyeY * B.hh + lensR * 0.15, gz + 0.002));
    bridge.rotation.z = 0;
  }

  // ── pendientes ──
  if (t.earrings) {
    for (const sx of [-1, 1]) {
      const hoop = K.add(K.g(new THREE.TorusGeometry(B.hh * 0.1, B.hh * 0.02, 8, 20)), metalMat('gold'), head, v3(sx * B.hw * 1.0, -B.hh * 0.42, B.hd * 0.02));
      hoop.rotation.y = sx * 0.7;
      K.add(SPH_LO(), metalMat('gold'), head, v3(sx * B.hw * 1.0, -B.hh * 0.31, B.hd * 0.04), B.hh * 0.03);
    }
  }

  // ── sombreros ──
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

  // ── brazos ──
  const Lu = (B.shY - B.crotchY) * 0.52, Lf = Lu * 0.9;
  // separación del brazo: la mano debe librar la cadera/barriga (o la falda del vestido)
  const jointX = B.sw - B.armR * 0.75;
  const clearR = (dress ? B.hipW * 1.3 : B.hipW * 1.05 + B.belly * 0.9) + B.armR * 1.25;
  const needed = Math.asin(Math.min(0.6, Math.max(0, (clearR - jointX) / (Lu + Lf))));
  const armOut = Math.min(0.45, Math.max((t.build === 'muscular' ? 0.2 : 0.11), needed + 0.03)) + (rng() - 0.5) * 0.04;
  const handR = B.armR * (t.age === 'child' ? 1.35 : 1.15);
  const handPos: Record<number, THREE.Object3D> = {};
  const sleeveR = B.armR * (t.top === 'hoodie' || t.top === 'sweater' ? 1.32 : t.top === 'jacket' ? 1.34 : 1.24);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.copy(U(sx * (B.sw - B.armR * 0.75), B.shY - B.armR * 0.9 - 0.01 * u, -0.005 * u));
    sh.rotation.z = sx * armOut;
    upper.add(sh);
    // hombro de tela
    K.add(SPH(), topMat, sh, v3(0, -B.armR * 0.1, 0), sleeveR * 1.06);
    const upR = B.armR * (t.build === 'muscular' ? 1.12 : 1);
    if (longSleeve) {
      const g = K.g(cylUV(new THREE.CapsuleGeometry(sleeveR, Lu, 4, 14), sleeveR));
      K.add(g, topMat, sh, v3(0, -Lu / 2, 0));
    } else {
      K.add(K.g(new THREE.CapsuleGeometry(upR, Lu, 4, 12)), skin, sh, v3(0, -Lu / 2, 0));
      const sl = dress ? 0.3 : 0.52;
      const g = K.g(cylUV(new THREE.CylinderGeometry(sleeveR * 1.04, sleeveR * 1.1, Lu * sl, 16, 1, true), sleeveR));
      K.add(g, topMat, sh, v3(0, -Lu * sl / 2 + B.armR * 0.1, 0));
      K.add(K.g(new THREE.TorusGeometry(sleeveR * 1.08, 0.008 * u, 5, 16)), trimMat, sh, v3(0, -Lu * sl + B.armR * 0.1, 0)).rotation.x = Math.PI / 2;
    }
    const el = new THREE.Group();
    el.position.set(0, -Lu, 0);
    el.rotation.x = -0.14;
    el.rotation.z = -sx * (armOut * 0.45);
    sh.add(el);
    const foreR = B.armR * 0.88;
    if (longSleeve) {
      const g = K.g(cylUV(new THREE.CapsuleGeometry(sleeveR * 0.94, Lf * 0.92, 4, 14), sleeveR));
      K.add(g, topMat, el, v3(0, -Lf * 0.46, 0));
      if (t.top !== 'shirt') {
        K.add(K.g(new THREE.CylinderGeometry(sleeveR * 0.9, sleeveR * 0.86, 0.045 * u, 16, 1, true)), trimMat, el, v3(0, -Lf * 0.93, 0));
      }
    } else {
      K.add(K.g(new THREE.CapsuleGeometry(foreR, Lf, 4, 12)), skin, el, v3(0, -Lf / 2, 0));
    }
    // mano
    const hand = new THREE.Group();
    hand.position.set(0, -Lf - handR * 0.55, 0.004 * u);
    el.add(hand);
    K.add(SPH(), skin, hand, v3(0, 0, 0), v3(handR * 0.85, handR * 1.08, handR * 0.72));
    const thumb = K.add(K.g(new THREE.CapsuleGeometry(handR * 0.28, handR * 0.6, 3, 6)), skin, hand, v3(-sx * handR * 0.2, handR * 0.1, handR * 0.55));
    thumb.rotation.x = 0.5;
    handPos[sx] = hand;
    // reloj (izquierda de la imagen)
    if (t.watch && sx < 0) {
      const wy = -Lf * 0.86;
      const wr = (longSleeve ? sleeveR * 0.92 : foreR) * 1.08;
      K.add(K.g(new THREE.CylinderGeometry(wr, wr, 0.032 * u, 16, 1, true)), leatherMat('#2a2420'), el, v3(0, wy, 0));
      const caseM = K.add(K.g(new THREE.CylinderGeometry(0.03 * u, 0.03 * u, 0.014 * u, 18)), metalMat('silver'), el, v3(-wr * 0.15, wy, wr * 0.95));
      caseM.rotation.x = Math.PI / 2;
      const dial = K.add(K.g(new THREE.CircleGeometry(0.024 * u, 18)), flatMat('#f7f6f0', 0.3), el, v3(-wr * 0.15, wy, wr * 0.95 + 0.0075 * u));
      dial.rotation.y = 0;
    }
    // tatuaje (derecha de la imagen, solo manga corta)
    if (t.tattoo && !longSleeve && sx > 0) {
      const tg = K.g(new THREE.CylinderGeometry(foreR * 1.04, foreR * 1.04, Lf * 0.5, 16, 1, true, -0.9, 1.8));
      K.add(tg, tattooMat(), el, v3(0, -Lf * 0.45, 0), undefined, false);
    }
  }

  // ── detalles de la prenda superior ──
  const topY = B.shY + 0.04 * u;
  const fz = (y: number, lift = 0.006) => frontZ(y) + lift * u;
  switch (t.top) {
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
      for (const sx of [-1, 1]) {
        const s = new THREE.Shape();
        s.moveTo(0, 0); s.lineTo(sx * 0.085 * u, 0.012 * u); s.lineTo(sx * 0.05 * u, -0.075 * u); s.lineTo(0, -0.02 * u);
        const col = K.add(K.g(new THREE.ExtrudeGeometry(s, { depth: 0.008 * u, bevelEnabled: false })), clothMat({ fabric: 'cotton', color: t.topColor, shade: 0.04 }), upper, U(sx * 0.012 * u, topY - 0.005 * u, fz(B.shY) + 0.02 * u));
        col.rotation.x = -0.5;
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
      const hood = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.65, 0.055 * u, 10, 24, Math.PI * 1.25)), topMat, upper, U(0, B.shY + 0.03 * u, -0.02 * u));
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
      const top = B.shY + 0.03 * u, bot = B.hipY - 0.065 * u;
      const mid = (top + bot) / 2;
      K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), clothMat({ fabric: 'cotton', color: t.topColor === 'white' ? 'black' : 'white' }), upper, U(0, mid, fz(mid, -0.002)), v3(0.07 * u, top - bot, 0.02 * u));
      for (const sx of [-1, 1]) {
        K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), trimMat, upper, U(sx * 0.042 * u, mid, fz(mid, 0.003)), v3(0.016 * u, top - bot, 0.016 * u));
        const s = new THREE.Shape();
        s.moveTo(0, 0); s.lineTo(sx * 0.1 * u, 0.0); s.lineTo(sx * 0.035 * u, -0.15 * u);
        const lap = K.add(K.g(new THREE.ExtrudeGeometry(s, { depth: 0.01 * u, bevelEnabled: false })), trimMat, upper, U(sx * 0.03 * u, B.shY + 0.02 * u, fz(B.shY - 0.04 * u, 0.008)));
        lap.rotation.x = -0.25;
      }
      K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), metalMat('silver'), upper, U(0.042 * u, mid, fz(mid, 0.013)), v3(0.006 * u, top - bot, 0.004 * u));
      break;
    }
    case 'sweater': {
      const r = K.add(K.g(new THREE.TorusGeometry(B.neckR * 1.22, 0.02 * u, 8, 24)), trimMat, upper, U(0, topY - 0.004 * u, 0));
      r.rotation.x = Math.PI / 2;
      r.scale.set(1, B.dz + 0.25, 1);
      break;
    }
  }
  if (t.top === 'sweater' || t.top === 'hoodie') {
    const hy = B.hipY - 0.05 * u;
    const rr = B.hipW * 1.04 + B.belly * 0.5 + 0.006 * u;
    K.add(K.g(new THREE.CylinderGeometry(rr, rr * 0.98, 0.05 * u, 36, 1, true)), trimMat, upper, U(0, hy, 0), v3(1, 1, B.dz + 0.05));
  }

  // ── piernas y prenda inferior ──
  const Lt = B.crotchY + B.thighR * 0.4 - B.kneeY, Ls = B.kneeY - B.ankleY;
  const legParts = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * B.legX, B.crotchY + B.thighR * 0.4, 0);
    g.rotation.z = sx * 0.025;
    K.root.add(g);
    const cl = t.bottoms === 'jeans' || t.bottoms === 'trousers';
    const k = cl ? 1.1 : 1;
    const thighM = cl ? botMat : skin;
    const thigh = K.g(cylUV(new THREE.CylinderGeometry(B.thighR * k, B.kneeR * k, Lt, 16, 1, !cl), B.thighR));
    K.add(thigh, thighM, g, v3(0, -Lt / 2, 0));
    K.add(SPH(), cl ? botMat : skin, g, v3(0, -Lt, 0), B.kneeR * k);
    const shinBot = t.bottoms === 'trousers' ? B.kneeR * 1.06 : t.bottoms === 'jeans' ? B.kneeR * 0.98 : B.ankleR;
    const shin = K.g(cylUV(new THREE.CylinderGeometry(B.kneeR * k, shinBot, Ls, 16, 1, true), B.kneeR));
    K.add(shin, cl ? botMat : skin, g, v3(0, -Lt - Ls / 2, 0));
    if (t.bottoms === 'jeans') {
      // dobladillo vuelto, más claro (lado interior del vaquero) + costura lateral
      K.add(K.g(new THREE.CylinderGeometry(shinBot * 1.05, shinBot * 1.06, 0.04 * u, 16, 1, true)), flatMat(mixHex('#9fb6d6', '#ffffff', 0.1), 0.9), g, v3(0, -Lt - Ls + 0.035 * u, 0));
      const seam = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), flatMat(ACCENT.denimStitch, 0.7), g, v3(sx * B.kneeR * 1.02, -Lt * 0.75 - Ls * 0.3, 0), v3(0.004 * u, Lt * 0.7 + Ls * 0.6, 0.006 * u));
      seam.castShadow = false;
    }
    if (t.bottoms === 'trousers') {
      const cr = K.add(sg('box', () => new THREE.BoxGeometry(1, 1, 1)), clothMat({ fabric: 'twill', color: botColor, bottom: true, shade: 0.18 }), g, v3(0, -Lt - Ls * 0.45, B.kneeR * 1.04), v3(0.006 * u, Ls * 0.95, 0.004 * u));
      cr.castShadow = false;
    }
    if (t.bottoms === 'shorts') {
      const sl = Lt * 0.66;
      const g2 = K.g(cylUV(new THREE.CylinderGeometry(B.thighR * 1.18, B.thighR * 1.14, sl, 16, 1, true), B.thighR));
      K.add(g2, botMat, g, v3(0, -sl / 2 + B.thighR * 0.2, 0));
    }
    return g;
  };
  legParts(-1);
  legParts(1);
  // pelvis
  if (t.bottoms === 'jeans' || t.bottoms === 'trousers' || t.bottoms === 'shorts') {
    const pg = K.g(lathe([[0.002, B.crotchY - 0.03 * u], [B.hipW * 0.82, B.crotchY - 0.025 * u], [B.hipW * 0.98, B.crotchY + 0.05 * u], [B.hipW * 0.99 + B.belly * 0.3, B.hipY - 0.015 * u], [B.hipW * 0.95 + B.belly * 0.35, B.hipY + 0.01 * u]], 32, 14));
    cylUV(pg, B.hipW);
    K.add(pg, botMat, K.root, undefined, v3(1, 1, B.dz - 0.01));
  } else if (t.bottoms === 'skirt') {
    const sk = K.g(lathe([[B.hipW * 1.56, B.kneeY + 0.07 * u], [B.hipW * 1.32, B.crotchY], [B.hipW * 1.06, B.hipY], [B.hipW * 1.0, B.hipY + 0.05 * u]], 40, 16));
    const pos = sk.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const k2 = 1 + 0.045 * Math.sin(Math.atan2(x, z) * 12) * smooth(B.hipY, B.kneeY, y);
      pos.setXYZ(i, x * k2, y, z * k2 * (B.dz + 0.12));
    }
    sk.computeVertexNormals();
    cylUV(sk, B.hipW);
    K.add(sk, botMat, K.root);
  }

  // ── calzado ──
  const fw = B.ankleR * 2.3, fl = Math.max(fw * 2.2, 0.2 * u);
  for (const sx of [-1, 1]) {
    const f = new THREE.Group();
    f.position.set(sx * (B.legX + 0.012 * u), 0, 0.01 * u);
    f.rotation.y = sx * 0.12;
    K.root.add(f);
    if (t.shoes === 'sneakers') {
      K.add(SPH(), sneakerMat(), f, v3(0, 0.05 * u, fl * 0.15), v3(fw * 0.55, 0.06 * u, fl * 0.5));
      K.add(K.g(new RoundedBoxGeometry(fw * 1.12, 0.032 * u, fl * 1.05, 2, 0.012 * u)), rubberMat(ACCENT.sole), f, v3(0, 0.016 * u, fl * 0.15));
      const stripe = K.add(K.g(new THREE.TorusGeometry(fl * 0.25, 0.008 * u, 5, 12, Math.PI * 0.7)), flatMat(ACCENT.sneakerStripe, 0.5), f, v3(sx * fw * 0.54, 0.04 * u, fl * 0.12));
      stripe.rotation.y = Math.PI / 2;
      stripe.rotation.x = 0.3;
      K.add(K.g(new THREE.CylinderGeometry(B.ankleR * 1.15, B.ankleR * 1.25, 0.05 * u, 14)), sneakerMat(), f, v3(0, 0.075 * u, -fl * 0.08));
    } else if (t.shoes === 'boots') {
      const lm = leatherMat(ACCENT.leatherBrown);
      K.add(SPH(), lm, f, v3(0, 0.05 * u, fl * 0.14), v3(fw * 0.56, 0.065 * u, fl * 0.5));
      K.add(K.g(new THREE.CylinderGeometry(B.ankleR * 1.5, B.ankleR * 1.45, 0.17 * u, 16)), lm, f, v3(0, 0.12 * u, -fl * 0.06));
      K.add(K.g(new RoundedBoxGeometry(fw * 1.14, 0.03 * u, fl * 1.06, 2, 0.01 * u)), rubberMat(ACCENT.bootSole), f, v3(0, 0.015 * u, fl * 0.14));
    } else {
      K.add(SPH(), skin, f, v3(0, 0.035 * u, fl * 0.12), v3(fw * 0.48, 0.04 * u, fl * 0.48));
      K.add(K.g(new RoundedBoxGeometry(fw * 1.1, 0.02 * u, fl * 1.08, 2, 0.008 * u)), leatherMat(ACCENT.leatherTan), f, v3(0, 0.01 * u, fl * 0.12));
      for (const zz of [0.3, 0.0]) {
        K.add(K.g(new THREE.TorusGeometry(fw * 0.5, 0.01 * u, 5, 12, Math.PI)), leatherMat(ACCENT.leatherTan), f, v3(0, 0.02 * u, fl * zz));
      }
      K.add(K.g(new THREE.TorusGeometry(B.ankleR * 1.1, 0.009 * u, 5, 14)), leatherMat(ACCENT.leatherTan), f, v3(0, 0.07 * u, -fl * 0.06)).rotation.x = Math.PI / 2;
    }
  }

  // ── accesorios ──
  const acc = t.accessories;
  if (acc.includes('scarf')) {
    const striped = t.accessoryPattern === 'stripes';
    const sm = clothMat({ fabric: 'knit', color: t.accessoryColor, pattern: striped ? 'stripes' : 'plain' });
    const ring = K.g(new THREE.TorusGeometry(B.neckR * 1.5, 0.042 * u, 10, 28));
    {
      const uvA = ring.getAttribute('uv') as THREE.BufferAttribute;
      const R = B.neckR * 1.5;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (uvA.getY(i) * 2 * Math.PI * 0.042 * u) / PATTERN_TILE, (uvA.getX(i) * 2 * Math.PI * R) / PATTERN_TILE);
    }
    const r = K.add(ring, sm, upper, U(0, B.shY + 0.025 * u, 0.005 * u));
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
  if (acc.includes('umbrella')) {
    const hp = new THREE.Vector3();
    (handPos[-1] as THREE.Object3D).getWorldPosition(hp);
    const um = clothMat({ fabric: 'nylon', color: t.accessoryColor });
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
    K.add(K.g(new THREE.CylinderGeometry(0.05 * u * 1.02, 0.05 * u, 0.018 * u, 16)), clothMat({ fabric: 'nylon', color: t.accessoryColor, shade: 0.3 }), ug, v3(0, cBot + (cTop - cBot) * 0.55, 0));
    K.add(K.g(new THREE.ConeGeometry(0.008 * u, 0.06 * u, 8)), metalMat('silver'), ug, v3(0, 0.035 * u, 0)).rotation.x = Math.PI;
    const hook = K.add(K.g(new THREE.TorusGeometry(0.035 * u, 0.011 * u, 6, 14, Math.PI)), leatherMat(ACCENT.umbrellaWood), ug, v3(0.035 * u, top + 0.005 * u, 0));
    hook.rotation.z = 0;
  }

  return {
    root: K.root,
    meshes: K.meshes,
    dispose: () => { K.own.forEach((g) => g.dispose()); K.own.length = 0; },
  };
}
