/**
 * Prendas 3D para personajes Rocketbox (Wear Them!).
 *
 * Las prendas de tela son "cáscaras" hechas con la propia malla del cuerpo: se eligen las zonas con campos
 * por vértice (altura, posición a lo largo del brazo y de la pierna), se recortan los triángulos por la línea
 * exacta del dobladillo (no en escalera), se separan del cuerpo a lo largo de la normal soldada y se les añade
 * el canto (grosor de la tela). Conservan los pesos de piel del cuerpo, así que se mueven con el esqueleto en
 * cualquier animación sin atravesarlo. Faldas y bajos de abrigo son conos con pliegues, pesados a cadera y
 * muslos. Gorros, gafas, reloj… son piezas rígidas colgadas de un hueso; bolso y paraguas cuelgan de la mano.
 *
 * Todo se calcula en la pose de reposo (A-pose) de la plantilla y en coordenadas de mundo de esa pose
 * (metros, Y arriba, el personaje mira a +Z); la geometría final vuelve al espacio (cuantizado) de la malla
 * para compartir esqueleto y matrices inversas de unión. Este módulo no depende del renderer: se prueba en Node.
 */
import * as T from 'three';

// ───────────────────────────── índice del cuerpo ─────────────────────────────

const ARM = { L: ['L_UpperArm', 'L_Forearm', 'L_Hand', 'L_Finger0', 'L_Finger1', 'L_Finger2', 'L_Finger3', 'L_Finger4'], R: ['R_UpperArm', 'R_Forearm', 'R_Hand', 'R_Finger0', 'R_Finger1', 'R_Finger2', 'R_Finger3', 'R_Finger4'] } as const;
const LEG = { L: ['L_Thigh', 'L_Calf', 'L_Foot', 'L_Toe0'], R: ['R_Thigh', 'R_Calf', 'R_Foot', 'R_Toe0'] } as const;

export interface Ellipse { cx: number; cz: number; rx: number; rz: number }

/** Medidas en la pose de reposo (mundo): todo lo que necesitan las prendas para ajustarse a este personaje. */
export interface BodyMarks {
  height: number;
  pelvisY: number; waistY: number; hipY: number; crotchY: number; chestY: number;
  neckY: number; neckZ: number; shoulderY: number;
  kneeY: number; ankleY: number;
  headTop: number; headCenter: T.Vector3; headRadius: T.Vector3;
  eyeY: number; eyeZ: number; eyeX: number; noseZ: number;
  earX: number; earY: number; earZ: number;
  /** Puntos del brazo izquierdo/derecho: hombro, codo, muñeca, punta de los dedos. */
  arm: { L: T.Vector3[]; R: T.Vector3[] };
  leg: { L: T.Vector3[]; R: T.Vector3[] };
  wristRadius: number;
}

export interface BodyIndex {
  id: string;
  n: number;
  /** Posición y normal (soldada) en mundo, pose de reposo. */
  pos: Float32Array;
  nrm: Float32Array;
  /** Pesos densos por articulación (n × J). */
  w: Float32Array;
  J: number;
  jointNames: string[];
  /** Campos: s del brazo (0 hombro, 1 codo, 2 muñeca, 3 dedos; < 0 fuera del brazo), s de la pierna (0 cadera … 3 punta). */
  armS: Float32Array;
  legS: Float32Array;
  /** Lado: +1 izquierda (x > 0), −1 derecha. */
  index: Uint32Array;
  /** Mundo (reposo) → espacio de la geometría de la malla. */
  toRaw: T.Matrix4;
  toRawN: T.Matrix3;
  marks: BodyMarks;
  /** UV de piel (dorso de las manos) para muestrear el tono de piel en la textura del cuerpo. */
  skinUV: [number, number][];
  /** Pelo en la pose de reposo (mundo) y su paso al espacio de su geometría (para aplastarlo bajo un gorro). */
  hair: { pos: Float32Array; toRaw: T.Matrix4 } | null;
}

const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();

/** Busca un hueso por nombre corto ("L_Hand") en el esqueleto (los nombres son "Bip01_L_Hand"). */
export function jointIndex(names: string[], short: string): number {
  return names.findIndex((n) => n === `Bip01_${short}` || n === `Bip01 ${short.replace(/_/g, ' ')}`);
}

/**
 * Prepara el índice a partir de la malla del cuerpo (LOD0) de la plantilla y su malla de pelo (opcional).
 * La plantilla debe estar tal como se cargó (pose de unión, sin animar): no se llama a `skeleton.pose()`, que
 * en estos GLB coloca los huesos sin la rotación del nodo de la malla.
 */
export function indexBody(id: string, body: T.SkinnedMesh, hair?: T.SkinnedMesh | null): BodyIndex {
  const sk = body.skeleton;
  let top: T.Object3D = body;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  const geo = body.geometry;
  const P = geo.attributes.position as T.BufferAttribute;
  const N = geo.attributes.normal as T.BufferAttribute;
  const SI = geo.attributes.skinIndex as T.BufferAttribute;
  const SW = geo.attributes.skinWeight as T.BufferAttribute;
  const UV = geo.attributes.uv as T.BufferAttribute | undefined;
  const n = P.count;
  const names = sk.bones.map((b) => b.name);
  const J = names.length;
  // mundo de reposo = matrixWorld · bindMatrixInverse · (hueso·inversa) · bindMatrix (igual para todos los huesos en
  // la pose de unión; se toma la pelvis)
  const j0 = Math.max(0, jointIndex(sk.bones.map((b) => b.name), 'Pelvis'));
  const D = new T.Matrix4().multiplyMatrices(sk.bones[j0]!.matrixWorld, sk.boneInverses[j0]!);
  const toWorld = new T.Matrix4().copy(body.matrixWorld).multiply(body.bindMatrixInverse).multiply(D).multiply(body.bindMatrix);
  const toRaw = toWorld.clone().invert();
  const nWorld = new T.Matrix3().getNormalMatrix(toWorld);
  const toRawN = new T.Matrix3().getNormalMatrix(toRaw);

  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    v1.fromBufferAttribute(P, i).applyMatrix4(toWorld);
    pos.set([v1.x, v1.y, v1.z], i * 3);
    v2.fromBufferAttribute(N, i).applyMatrix3(nWorld).normalize();
    nrm.set([v2.x, v2.y, v2.z], i * 3);
  }
  // normales soldadas por posición (las costuras de UV parten la malla: sin soldar, la cáscara se abriría)
  weldNormals(pos, nrm, n);

  const w = new Float32Array(n * J);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const wt = SW.getComponent(i, k);
    if (wt > 0) w[i * J + SI.getComponent(i, k)]! += wt;
  }
  const bonePos = (short: string) => {
    const j = jointIndex(names, short);
    return j < 0 ? new T.Vector3() : sk.bones[j]!.getWorldPosition(new T.Vector3());
  };
  const sumW = (i: number, list: readonly string[]) => { let s = 0; for (const b of list) { const j = jointIndex(names, b); if (j >= 0) s += w[i * J + j]!; } return s; };

  // cadenas de brazo y pierna (hombro → codo → muñeca → punta)
  const chainArm = (side: 'L' | 'R') => {
    const a = bonePos(`${side}_UpperArm`), b = bonePos(`${side}_Forearm`), c = bonePos(`${side}_Hand`), f = bonePos(`${side}_Finger2`);
    const d = f.clone().add(f.clone().sub(c).multiplyScalar(0.9));
    return [a, b, c, d];
  };
  const chainLeg = (side: 'L' | 'R') => {
    const a = bonePos(`${side}_Thigh`), b = bonePos(`${side}_Calf`), c = bonePos(`${side}_Foot`), t = bonePos(`${side}_Toe0`);
    const d = t.clone().add(new T.Vector3(0, 0, 0.07));
    return [a, b, c, d];
  };
  const arm = { L: chainArm('L'), R: chainArm('R') }, leg = { L: chainLeg('L'), R: chainLeg('R') };
  const armS = new Float32Array(n), legS = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    v1.set(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
    const wl = sumW(i, ARM.L), wr = sumW(i, ARM.R);
    const wa = Math.max(wl, wr);
    armS[i] = wa >= 0.5 ? polyParam(v1, wl >= wr ? arm.L : arm.R) : wa - 1;
    const gl = sumW(i, LEG.L), gr = sumW(i, LEG.R);
    const wg = Math.max(gl, gr);
    legS[i] = wg >= 0.5 ? polyParam(v1, gl >= gr ? leg.L : leg.R) : wg - 1;
  }

  const index = geo.index ? Uint32Array.from(geo.index.array as ArrayLike<number>) : Uint32Array.from({ length: n }, (_, i) => i);

  // ── medidas ──
  const pelvis = bonePos('Pelvis'), neck = bonePos('Neck'), head = bonePos('Head'), spine2 = bonePos('Spine2');
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1]!; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const jHead = jointIndex(names, 'Head');
  const headBox = new T.Box3();
  let nose = -Infinity, noseY = head.y + 0.08;
  for (let i = 0; i < n; i++) {
    if (jHead < 0 || w[i * J + jHead]! < 0.6) continue;
    v1.set(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
    headBox.expandByPoint(v1);
    if (Math.abs(v1.x) < 0.012 && v1.y > head.y + 0.03 && v1.z > nose) { nose = v1.z; noseY = v1.y; }
  }
  // pelo por encima de los ojos (para gorros que lo cubran)
  const eyeY = noseY + 0.032;
  const hairBox = headBox.clone();
  if (hair) {
    const hp = hair.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      hair.getVertexPosition(i, v1).applyMatrix4(hair.matrixWorld);
      if (v1.y > eyeY - 0.01) hairBox.expandByPoint(v1);
    }
  }
  // orejas: los vértices de cabeza más laterales a la altura de los ojos
  let earX = 0, earZ = head.z, earY = eyeY - 0.015;
  for (let i = 0; i < n; i++) {
    if (jHead < 0 || w[i * J + jHead]! < 0.6) continue;
    const y = pos[i * 3 + 1]!;
    if (Math.abs(y - (eyeY - 0.015)) > 0.025) continue;
    const x = Math.abs(pos[i * 3]!);
    if (x > earX) { earX = x; earZ = pos[i * 3 + 2]!; earY = y; }
  }
  const headCenter = new T.Vector3(); hairBox.getCenter(headCenter);
  const headRadius = new T.Vector3(); hairBox.getSize(headRadius).multiplyScalar(0.5);
  // muñeca: radio medio de los vértices del antebrazo izquierdo junto a la muñeca
  let wr = 0, wc = 0;
  {
    const a = arm.L[1]!, b = arm.L[2]!;
    const axis = v2.copy(b).sub(a).normalize();
    for (let i = 0; i < n; i++) {
      if (Math.abs(armS[i]! - 1.9) > 0.05 || pos[i * 3]! < 0) continue;
      v1.set(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!).sub(a);
      const along = v1.dot(axis);
      v3.copy(axis).multiplyScalar(along);
      wr += v1.sub(v3).length(); wc++;
    }
  }
  const skinUV: [number, number][] = [];
  if (UV) {
    const jh = [jointIndex(names, 'L_Hand'), jointIndex(names, 'R_Hand')];
    const cand: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!jh.some((j) => j >= 0 && w[i * J + j]! > 0.85)) continue;
      // dorso: normal hacia fuera (el lado contrario a la palma no importa: ambos son piel)
      cand.push(i);
    }
    for (let k = 0; k < 6 && cand.length; k++) {
      const i = cand[Math.floor(((k + 0.5) / 6) * cand.length)]!;
      skinUV.push([UV.getX(i), UV.getY(i)]);
    }
  }
  const marks: BodyMarks = {
    height: maxY - minY,
    pelvisY: pelvis.y, waistY: pelvis.y + 0.07, hipY: pelvis.y - 0.06, crotchY: pelvis.y - 0.1, chestY: spine2.y,
    neckY: neck.y, neckZ: neck.z, shoulderY: arm.L[0]!.y,
    kneeY: leg.L[1]!.y, ankleY: leg.L[2]!.y,
    headTop: hairBox.max.y, headCenter, headRadius,
    eyeY, eyeZ: nose - 0.018, eyeX: Math.max(0.028, earX * 0.42), noseZ: nose,
    earX, earY, earZ,
    arm, leg,
    wristRadius: wc ? wr / wc : 0.03,
  };
  let hairIx: BodyIndex['hair'] = null;
  if (hair) {
    const hsk = hair.skeleton, hj = Math.max(0, jointIndex(hsk.bones.map((b) => b.name), 'Pelvis'));
    const hD = new T.Matrix4().multiplyMatrices(hsk.bones[hj]!.matrixWorld, hsk.boneInverses[hj]!);
    const hW = new T.Matrix4().copy(hair.matrixWorld).multiply(hair.bindMatrixInverse).multiply(hD).multiply(hair.bindMatrix);
    const hp = hair.geometry.attributes.position as T.BufferAttribute;
    const hpos = new Float32Array(hp.count * 3);
    for (let i = 0; i < hp.count; i++) { v1.fromBufferAttribute(hp, i).applyMatrix4(hW); hpos.set([v1.x, v1.y, v1.z], i * 3); }
    hairIx = { pos: hpos, toRaw: hW.clone().invert() };
  }
  return { id, n, pos, nrm, w, J, jointNames: names, armS, legS, index, toRaw, toRawN, marks, skinUV, hair: hairIx };
}

function weldNormals(pos: Float32Array, nrm: Float32Array, n: number) {
  const key = (i: number) => `${Math.round(pos[i * 3]! * 2e3)},${Math.round(pos[i * 3 + 1]! * 2e3)},${Math.round(pos[i * 3 + 2]! * 2e3)}`;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) { const k = key(i); const g = groups.get(k); if (g) g.push(i); else groups.set(k, [i]); }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    let x = 0, y = 0, z = 0;
    for (const i of g) { x += nrm[i * 3]!; y += nrm[i * 3 + 1]!; z += nrm[i * 3 + 2]!; }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of g) nrm.set([x / l, y / l, z / l], i * 3);
  }
}

/** Parámetro a lo largo de una polilínea de 4 puntos (0…3), por el punto más cercano. */
function polyParam(p: T.Vector3, pts: T.Vector3[]): number {
  let best = Infinity, s = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k]!, b = pts[k + 1]!;
    v2.copy(b).sub(a);
    const len2 = v2.lengthSq() || 1e-9;
    let t = v3.copy(p).sub(a).dot(v2) / len2;
    // el primer tramo se prolonga hacia dentro (hombro/cadera negativos) y el último hacia fuera
    if (k > 0) t = Math.max(0, t);
    if (k < pts.length - 2) t = Math.min(1, t);
    const d = v3.copy(a).addScaledVector(v2, t).distanceToSquared(p);
    if (d < best) { best = d; s = k + t; }
  }
  return s;
}

// ───────────────────────────── recorte por campos ─────────────────────────────

/** Vértice de trabajo: posición/normal de mundo, pesos densos y campos. */
export interface WV { p: T.Vector3; n: T.Vector3; w: Float32Array; arm: number; leg: number }

/** Restricción: se conserva donde f(v) ≤ 0. */
export type Constraint = (v: WV) => number;

export interface ShellSpec {
  keep: Constraint[];
  /** Separación del cuerpo (m); puede variar por vértice (acolchado, puños). */
  offset: number | ((v: WV, edge: number) => number);
  /** Grosor del canto en los bordes. */
  thick?: number;
  /** Subdivide la malla una vez (tela más lisa: el cuerpo tiene pocos triángulos). */
  subdiv?: boolean;
  /** Pasadas de suavizado (borra músculos, ombligo, dedos de los pies…: la tela no se pega a todo). */
  smooth?: number;
  /** Separación mínima con el cuerpo tras caer y suavizar (m). */
  minGap?: number;
  /**
   * Caída: por debajo de `from`, la tela no entra en las concavidades (cintura, entre las piernas): cuelga
   * desde lo más ancho de arriba y solo se estrecha `slope` m por metro. `torso` gira alrededor del tronco;
   * `legs`, alrededor de cada pierna (perneras rectas desde la rodilla).
   */
  drape?: { kind: 'torso' | 'legs'; from: number; slope?: number; fromFront?: number };
  /** Pasadas de suavizado de la superficie de apoyo (ver `baseSurface`). */
  base?: { passes: number; where?: (v: WV) => number; /** cuánto puede hundirse hacia el cuerpo (m) */ hold?: (v: WV) => number };
  /** Margen (m al borde) a partir del cual la prenda oculta el cuerpo que tapa. */
  hideMargin?: number;
  /** Último retoque de la forma (p. ej. suela plana), en el espacio del cuerpo. */
  shape?: (p: T.Vector3, v: WV) => void;
}

const lerpW = (a: WV, b: WV, t: number): WV => {
  const w = new Float32Array(a.w.length);
  for (let k = 0; k < w.length; k++) w[k] = a.w[k]! + (b.w[k]! - a.w[k]!) * t;
  return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), w, arm: a.arm + (b.arm - a.arm) * t, leg: a.leg + (b.leg - a.leg) * t };
};

/** Malla de trabajo: vértices + triángulos, ya recortada. */
interface Work { v: WV[]; tri: number[] }

function clip(body: BodyIndex, keep: Constraint[]): Work {
  const J = body.J;
  const base: WV[] = [];
  for (let i = 0; i < body.n; i++) {
    base.push({
      p: new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!),
      n: new T.Vector3(body.nrm[i * 3]!, body.nrm[i * 3 + 1]!, body.nrm[i * 3 + 2]!),
      w: body.w.subarray(i * J, i * J + J),
      arm: body.armS[i]!, leg: body.legS[i]!,
    });
  }
  const v: WV[] = base.slice();
  const f = (i: number, k: number) => keep[k]!(v[i]!);
  const cache = new Map<string, number>();
  const cut = (a: number, b: number, k: number) => {
    const key = a < b ? `${a}|${b}|${k}` : `${b}|${a}|${k}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const fa = f(a, k), fb = f(b, k);
    const t = fa / (fa - fb);
    v.push(lerpW(v[a]!, v[b]!, Math.min(1, Math.max(0, t))));
    cache.set(key, v.length - 1);
    return v.length - 1;
  };
  const tri: number[] = [];
  const I = body.index;
  for (let q = 0; q < I.length; q += 3) {
    let poly = [I[q]!, I[q + 1]!, I[q + 2]!];
    for (let k = 0; k < keep.length && poly.length; k++) {
      const vals = poly.map((i) => f(i, k));
      if (vals.every((x) => x <= 0)) continue;
      if (vals.every((x) => x > 0)) { poly = []; break; }
      const out: number[] = [];
      for (let e = 0; e < poly.length; e++) {
        const a = poly[e]!, b = poly[(e + 1) % poly.length]!;
        const fa = vals[e]!, fb = vals[(e + 1) % poly.length]!;
        if (fa <= 0) out.push(a);
        if ((fa <= 0) !== (fb <= 0)) out.push(cut(a, b, k));
      }
      poly = out;
    }
    for (let e = 1; e + 1 < poly.length; e++) tri.push(poly[0]!, poly[e]!, poly[e + 1]!);
  }
  return { v, tri };
}

/** Suelda por posición, calcula distancia al borde (m, por saltos de arista) y bordes. */
function weld(work: Work) {
  const key = (p: T.Vector3) => `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
  const map = new Map<string, number>();
  const remap = new Int32Array(work.v.length).fill(-1);
  const verts: WV[] = [];
  const used = new Uint8Array(work.v.length);
  for (const i of work.tri) used[i] = 1;
  for (let i = 0; i < work.v.length; i++) {
    if (!used[i]) continue;
    const k = key(work.v[i]!.p);
    let j = map.get(k);
    if (j === undefined) { j = verts.length; verts.push(work.v[i]!); map.set(k, j); }
    remap[i] = j;
  }
  const tri: number[] = [];
  for (let q = 0; q < work.tri.length; q += 3) {
    const a = remap[work.tri[q]!]!, b = remap[work.tri[q + 1]!]!, c = remap[work.tri[q + 2]!]!;
    if (a === b || b === c || a === c) continue;
    tri.push(a, b, c);
  }
  // aristas de borde (usadas por un solo triángulo), con su orientación
  const edges = new Map<string, [number, number, number]>();
  for (let q = 0; q < tri.length; q += 3) for (let e = 0; e < 3; e++) {
    const a = tri[q + e]!, b = tri[q + ((e + 1) % 3)]!;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    const hit = edges.get(k);
    if (hit) hit[2]++; else edges.set(k, [a, b, 1]);
  }
  const border: [number, number][] = [];
  for (const [a, b, c] of edges.values()) if (c === 1) border.push([a, b]);
  // distancia al borde (Dijkstra simple por aristas)
  const nv = verts.length;
  const adj: number[][] = Array.from({ length: nv }, () => []);
  for (const [a, b] of edges.values()) { adj[a]!.push(b); adj[b]!.push(a); }
  const dist = new Float32Array(nv).fill(Infinity);
  const queue: number[] = [];
  for (const [a, b] of border) { dist[a] = 0; dist[b] = 0; queue.push(a, b); }
  // relajación por capas (suficiente para mallas de ~5k vértices)
  for (let it = 0; it < 40 && queue.length; it++) {
    const next: number[] = [];
    for (const a of queue) for (const b of adj[a]!) {
      const d = dist[a]! + verts[a]!.p.distanceTo(verts[b]!.p);
      if (d < dist[b]! - 1e-6) { dist[b] = d; next.push(b); }
    }
    queue.length = 0; queue.push(...new Set(next));
  }
  for (let i = 0; i < nv; i++) if (!Number.isFinite(dist[i]!)) dist[i] = 1;
  return { verts, tri, border, dist };
}

/** Geometría de salida: posición en espacio de malla, pesos (4 mayores), "bind" (mundo reposo) y "edge" (m al borde). */
function emit(body: BodyIndex, verts: { p: T.Vector3; w: Float32Array }[], tri: number[], edge: Float32Array): T.BufferGeometry {
  const n = verts.length;
  const position = new Float32Array(n * 3), bind = new Float32Array(n * 3);
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const { p, w } = verts[i]!;
    bind.set([p.x, p.y, p.z], i * 3);
    v1.copy(p).applyMatrix4(body.toRaw);
    position.set([v1.x, v1.y, v1.z], i * 3);
    // los 4 pesos mayores, normalizados
    const top: [number, number][] = [];
    for (let j = 0; j < w.length; j++) if (w[j]! > 1e-4) top.push([j, w[j]!]);
    top.sort((a, b) => b[1] - a[1]);
    const t4 = top.slice(0, 4);
    const s = t4.reduce((acc, x) => acc + x[1], 0) || 1;
    t4.forEach(([j, x], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = x / s; });
    if (!t4.length) sw[i * 4] = 1;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(position, 3));
  g.setAttribute('bind', new T.BufferAttribute(bind, 3));
  g.setAttribute('edge', new T.BufferAttribute(edge, 1));
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
  g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(tri), 1) : new T.BufferAttribute(new Uint16Array(tri), 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Una subdivisión por punto medio (cada triángulo en cuatro), con pesos y distancias interpoladas. */
function subdivide(verts: WV[], tri: number[], dist: Float32Array, border: [number, number][], body: number[]) {
  const v = verts.slice();
  const d = Array.from(dist);
  const src = body.slice();
  const mid = new Map<string, number>();
  const m = (a: number, b: number) => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    let i = mid.get(k);
    if (i === undefined) { i = v.length; v.push(lerpW(v[a]!, v[b]!, 0.5)); d.push((d[a]! + d[b]!) / 2); src.push(-1); mid.set(k, i); }
    return i;
  };
  const t: number[] = [];
  for (let q = 0; q < tri.length; q += 3) {
    const a = tri[q]!, b = tri[q + 1]!, c = tri[q + 2]!;
    const ab = m(a, b), bc = m(b, c), ca = m(c, a);
    t.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const bd: [number, number][] = [];
  for (const [a, b] of border) { const x = m(a, b); bd.push([a, x], [x, b]); }
  return { verts: v, tri: t, dist: Float32Array.from(d), border: bd, body: src };
}

/** Vecinos por arista. */
function neighbours(n: number, tri: number[]) {
  const sets: Set<number>[] = Array.from({ length: n }, () => new Set());
  for (let q = 0; q < tri.length; q += 3) for (let e = 0; e < 3; e++) {
    const a = tri[q + e]!, b = tri[q + ((e + 1) % 3)]!;
    sets[a]!.add(b); sets[b]!.add(a);
  }
  return sets.map((x) => Array.from(x));
}

/**
 * Caída de la tela: envolvente radial que solo se estrecha `slope` m/m hacia abajo. `axisOf` da, para cada
 * vértice, su posición a lo largo del eje (0 arriba, crece hacia abajo, m), el ángulo y el centro del eje.
 */
function drapeShell(out: T.Vector3[], verts: WV[], body: BodyIndex, o: NonNullable<ShellSpec['drape']>, nb: number[][], pinned: Uint8Array): { draped: Uint8Array; normals: Map<number, [T.Vector3, number]> } {
  const draped = new Uint8Array(out.length);
  const normals = new Map<number, [T.Vector3, number]>();
  const slope = o.slope ?? 0.12;
  const A = 48, STEP = 0.01;
  const BL = 0.04;
  const groups: { key: string; ids: number[]; frame: (p: T.Vector3) => { s: number; th: number; c: T.Vector3; r: number } }[] = [];
  if (o.kind === 'torso') {
    const e = section(body, Math.min(o.from, body.marks.chestY), 0.03, false);
    const fromFront = Math.max(o.from, o.fromFront ?? o.from);
    const ids: number[] = [];
    for (let i = 0; i < verts.length; i++) if (verts[i]!.arm < -0.5) ids.push(i);
    groups.push({
      key: 't', ids,
      frame: (p) => {
        const dx = p.x - e.cx, dz = p.z - e.cz;
        const th = Math.atan2(dx, dz), w = Math.max(0, Math.cos(th)) ** 2;
        // por delante la tela cae desde más arriba (de la clavícula al pecho): así no copia el escote ni las copas
        return { s: o.from + (fromFront - o.from) * w - p.y, th, c: new T.Vector3(e.cx, p.y, e.cz), r: Math.hypot(dx, dz) };
      },
    });
  } else {
    for (const side of ['L', 'R'] as const) {
      const pts = body.marks.leg[side];
      const len = [0];
      for (let k = 1; k < pts.length; k++) len.push(len[k - 1]! + pts[k]!.distanceTo(pts[k - 1]!));
      const ids: number[] = [];
      for (let i = 0; i < verts.length; i++) {
        const v = verts[i]!;
        if (v.leg < 0) continue;
        if ((v.p.x >= 0 ? 'L' : 'R') !== side) continue;
        ids.push(i);
      }
      const fwd = new T.Vector3(0, 0, 1);
      groups.push({
        key: side, ids,
        frame: (p) => {
          // punto más cercano de la polilínea
          let best = Infinity, sBest = 0, cBest = new T.Vector3(), tan = new T.Vector3(0, -1, 0);
          for (let k = 0; k < pts.length - 1; k++) {
            const a = pts[k]!, b = pts[k + 1]!;
            const ab = b.clone().sub(a), l2 = ab.lengthSq() || 1e-9;
            const t = Math.min(1, Math.max(k === 0 ? -0.5 : 0, p.clone().sub(a).dot(ab) / l2));
            const c = a.clone().addScaledVector(ab, t);
            const dd = c.distanceToSquared(p);
            if (dd < best) { best = dd; sBest = len[k]! + t * Math.sqrt(l2); cBest = c; tan = ab.normalize(); }
          }
          const d = p.clone().sub(cBest);
          const side2 = new T.Vector3().crossVectors(tan, fwd).normalize();
          const f2 = new T.Vector3().crossVectors(side2, tan).normalize();
          // s relativo a la altura `from` (medida a lo largo de la pierna desde la cadera)
          const sFrom = (() => { let bs = 0, bd = Infinity; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k]!, b = pts[k + 1]!; if ((a.y - o.from) * (b.y - o.from) <= 0) { const t = (a.y - o.from) / (a.y - b.y || 1e-9); const sl = len[k]! + t * a.distanceTo(b); if (Math.abs(t - 0.5) < bd) { bd = Math.abs(t - 0.5); bs = sl; } } } return bs; })();
          return { s: sBest - sFrom, th: Math.atan2(d.dot(side2), d.dot(f2)), c: cBest, r: d.length() };
        },
      });
    }
  }
  for (const g of groups) {
    const fr = g.ids.map((i) => g.frame(out[i]!));
    let sMax = 0;
    for (const f of fr) sMax = Math.max(sMax, f.s);
    const S = Math.max(1, Math.ceil(sMax / STEP) + 1);
    const R = new Float32Array(A * S).fill(-1);
    const bin = (th: number) => ((Math.round((th / (Math.PI * 2)) * A) % A) + A) % A;
    fr.forEach((f) => {
      if (f.s < 0) return;
      const k = bin(f.th), j = Math.min(S - 1, Math.floor(f.s / STEP));
      R[j * A + k] = Math.max(R[j * A + k]!, f.r);
    });
    if (o.kind === 'torso') {
      // mediana en ángulo (±15°): quita bultos pequeños (un nudo, un broche) y tiende la tela sobre el escote
      for (let j = 0; j < S; j++) {
        const row = R.slice(j * A, j * A + A);
        for (let k = 0; k < A; k++) {
          if (row[k]! < 0) continue;
          const w: number[] = [];
          for (let d = -2; d <= 2; d++) { const r = row[(k + d + A) % A]!; if (r > 0) w.push(r); }
          w.sort((a, b) => a - b);
          R[j * A + k] = w[w.length >> 1]!;
        }
      }
      // y en altura (±2 cm): sin las bandas de un bañador (cintura, bajo del pecho)
      const R2 = R.slice();
      for (let k = 0; k < A; k++) for (let j = 0; j < S; j++) {
        if (R2[j * A + k]! < 0) continue;
        const w: number[] = [];
        for (let d = -2; d <= 2; d++) { const jj = j + d; if (jj >= 0 && jj < S && R2[jj * A + k]! > 0) w.push(R2[jj * A + k]!); }
        w.sort((a, b) => a - b);
        R[j * A + k] = w[w.length >> 1]!;
      }
    }
    // envolvente: de arriba (s = 0) hacia abajo, solo se estrecha `slope`
    const top = new Float32Array(A).fill(-1);
    for (const [ix, f] of fr.entries()) {
      void ix;
      if (f.s >= -0.02 && f.s < 0) { const k = bin(f.th); top[k] = Math.max(top[k]!, f.r); }
    }
    const E = new Float32Array(A * S);
    for (let k = 0; k < A; k++) {
      let prev = top[k]!;
      for (let j = 0; j < S; j++) {
        const r = R[j * A + k]!;
        const carried = prev > 0 ? prev - slope * STEP : -1;
        const e = Math.max(r, carried);
        E[j * A + k] = e;
        prev = e;
      }
    }
    // huecos de la envolvente (ángulos sin ningún vértice por encima, como la costura de la espalda): se llenan
    // con los ángulos vecinos de la misma altura; si no, el radio quedaba en −1 y la tela saltaba al otro lado
    for (let j = 0; j < S; j++) {
      const row = E.slice(j * A, j * A + A);
      if (!row.some((r) => r > 0)) continue;
      for (let k = 0; k < A; k++) {
        if (row[k]! > 0) continue;
        let a = 1, b = 1;
        while (row[(k - a + A * 4) % A]! <= 0) a++;
        while (row[(k + b) % A]! <= 0) b++;
        E[j * A + k] = (row[(k - a + A * 4) % A]! * b + row[(k + b) % A]! * a) / (a + b);
      }
    }
    for (let j = 1; j < S; j++) for (let k = 0; k < A; k++) if (E[j * A + k]! <= 0 && E[(j - 1) * A + k]! > 0) E[j * A + k] = E[(j - 1) * A + k]!;
    for (let j = S - 2; j >= 0; j--) for (let k = 0; k < A; k++) if (E[j * A + k]! <= 0 && E[(j + 1) * A + k]! > 0) E[j * A + k] = E[(j + 1) * A + k]!;
    // suavizado circular y vertical de la envolvente (sin bajar de ella: la tela no entra en los huecos)
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 0; j < S; j++) {
        const row = E.slice(j * A, j * A + A);
        for (let k = 0; k < A; k++) {
          const a = row[(k + A - 1) % A]!, b = row[k]!, c = row[(k + 1) % A]!;
          if (b > 0) E[j * A + k] = Math.max(b, (a + 2 * b + c) / 4);
        }
      }
      for (let j = 1; j < S - 1; j++) for (let k = 0; k < A; k++) {
        const a = E[(j - 1) * A + k]!, b = E[j * A + k]!, c = E[(j + 1) * A + k]!;
        if (a > 0 && b > 0 && c > 0) E[j * A + k] = Math.max(b, (a + 2 * b + c) / 4);
      }
    }
    const eAt = (th: number, sv: number) => {
      const fk = (((th / (Math.PI * 2)) * A) % A + A) % A, k0 = Math.floor(fk) % A, k1 = (k0 + 1) % A, tk = fk - Math.floor(fk);
      // bilineal también en altura (fila j centrada en (j + ½)·STEP): sin escalones de 1 cm
      const fj = Math.min(S - 1, Math.max(0, sv / STEP - 0.5)), j0 = Math.floor(fj), j1 = Math.min(S - 1, j0 + 1), tj = fj - j0;
      const row = (j: number) => E[j * A + k0]! * (1 - tk) + E[j * A + k1]! * tk;
      return row(j0) * (1 - tj) + row(j1) * tj;
    };
    fr.forEach((f, n) => {
      if (f.s <= 0 || f.r < 1e-4) return;
      const e = eAt(f.th, f.s);
      const i = g.ids[n]!;
      // hacia la sisa (pesos del brazo) la tela vuelve poco a poco al cuerpo: sin escalón entre manga y pecho
      const aw = o.kind === 'torso' ? Math.min(1, Math.max(0, (-verts[i]!.arm - 0.5) / 0.4)) : 1;
      const blend = Math.min(1, f.s / BL) * aw;
      const target = f.r + Math.max(0, e - f.r) * blend;
      if (blend >= 1) draped[i] = 1;
      const p = out[i]!;
      const dir = p.clone().sub(f.c);
      if (o.kind === 'torso') dir.y = 0;
      if (dir.lengthSq() < 1e-10) return;
      dir.normalize();
      p.copy(f.c).addScaledVector(dir, target).setY(o.kind === 'torso' ? p.y : p.y + 0 * dir.y);
      if (o.kind === 'legs') p.copy(f.c).addScaledVector(dir, target);
    });
    // relajación sobre la envolvente: los pliegues de la malla del cuerpo (bordes de copas, tirantes) quedarían
    // como triángulos doblados; se reparten los vértices sobre la superficie de la tela
    const mine = g.ids.filter((i) => draped[i] && !pinned[i]);
    if (mine.length && o.kind === 'torso') {
      // en coordenadas de la tela (ángulo, altura): media de los vecinos (Gauss-Seidel), que deshace los pliegues
      const th = new Map<number, number>(), yy = new Map<number, number>();
      const look = (j: number) => {
        let t = th.get(j);
        if (t === undefined) { const f = g.frame(out[j]!); t = f.th; th.set(j, t); yy.set(j, out[j]!.y); }
        return t;
      };
      const iters = 300;
      for (let it = 0; it < iters; it++) {
        for (const i of mine) {
          const ns = nb[i]!;
          if (!ns.length) continue;
          const t0 = look(i);
          let st = 0, sy = 0;
          for (const j of ns) {
            let d = look(j) - t0;
            if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
            st += d; sy += yy.get(j)!;
          }
          let t = t0 + st / ns.length;
          if (t > Math.PI) t -= Math.PI * 2; else if (t < -Math.PI) t += Math.PI * 2;
          th.set(i, t); yy.set(i, sy / ns.length);
        }
      }
      for (const i of mine) {
        const p = out[i]!;
        p.y = yy.get(i)!;
        const f = g.frame(p);
        if (f.s < BL) continue;
        const t = th.get(i)!;
        const dir = o.kind === 'torso'
          ? new T.Vector3(Math.sin(t), 0, Math.cos(t))
          : null;
        if (!dir) continue;
        const E0 = eAt(t, f.s);
        if (!(E0 > 0.02)) continue;
        p.copy(f.c).addScaledVector(dir, E0);
        // normal de la superficie de la tela (no de la malla): los nudos y pliegues de la malla original quedan
        // apretados en triángulos diminutos cuya normal calculada dibujaría una arruga
        const dT = 0.03, dS = 0.01;
        const eT = (eAt(t + dT, f.s) - eAt(t - dT, f.s)) / (2 * dT);
        const eS = (eAt(t, f.s + dS) - eAt(t, Math.max(0, f.s - dS))) / (f.s - dS > 0 ? 2 * dS : dS + f.s);
        const tg = new T.Vector3(Math.cos(t), 0, -Math.sin(t));
        const pT = dir.clone().multiplyScalar(eT).addScaledVector(tg, E0);
        const pY = dir.clone().multiplyScalar(-eS).add(new T.Vector3(0, 1, 0));
        const k = Math.min(1, Math.max(0, (f.s - BL) / 0.03));
        normals.set(i, [pT.cross(pY).normalize(), k * k * (3 - 2 * k)]);
      }
    }
  }
  return { draped, normals };
}

/**
 * Superficie de apoyo de la prenda: el cuerpo suavizado (Taubin, sin encoger), para que la tela no copie
 * relieves pequeños de la malla (tirantes, bordes de copas o de un bañador modelados sobre la piel). Lo que
 * queda debajo de la prenda se oculta, así que el cuerpo nunca asoma por esos relieves.
 */
function baseSurface(verts: WV[], tri: number[], border: [number, number][], passes: number, wt?: (v: WV) => number, hold?: (v: WV) => number): WV[] {
  const lim = verts.map((v) => (hold ? hold(v) : Infinity));
  const nb = neighbours(verts.length, tri);
  const fixed = new Uint8Array(verts.length);
  for (const [a, b] of border) { fixed[a] = 1; fixed[b] = 1; }
  const kw = verts.map((v) => (wt ? Math.min(1, Math.max(0, wt(v))) : 1));
  let cur = verts.map((v) => v.p.clone());
  const step = (k0: number) => {
    const nxt = cur.map((p) => p.clone());
    for (let i = 0; i < cur.length; i++) {
      const ns = nb[i]!;
      if (fixed[i] || !ns.length) continue;
      let x = 0, y = 0, z = 0;
      for (const j of ns) { x += cur[j]!.x; y += cur[j]!.y; z += cur[j]!.z; }
      const m = 1 / ns.length, k = k0 * kw[i]!;
      nxt[i]!.x += (x * m - cur[i]!.x) * k; nxt[i]!.y += (y * m - cur[i]!.y) * k; nxt[i]!.z += (z * m - cur[i]!.z) * k;
    }
    // la tela tapa los huecos pero no se hunde: hacia dentro solo baja el relieve fino (tirantes, costuras)
    const d = new T.Vector3();
    for (let i = 0; i < nxt.length; i++) {
      const sink = d.subVectors(nxt[i]!, verts[i]!.p).dot(verts[i]!.n);
      if (sink < -lim[i]!) nxt[i]!.addScaledVector(verts[i]!.n, -lim[i]! - sink);
    }
    cur = nxt;
  };
  for (let it = 0; it < passes; it++) { step(0.55); step(-0.58); }
  const n = cur.map(() => new T.Vector3());
  const ab = new T.Vector3(), ac = new T.Vector3(), fn = new T.Vector3();
  for (let q = 0; q < tri.length; q += 3) {
    const a = tri[q]!, b = tri[q + 1]!, c = tri[q + 2]!;
    fn.crossVectors(ab.subVectors(cur[b]!, cur[a]!), ac.subVectors(cur[c]!, cur[a]!));
    n[a]!.add(fn); n[b]!.add(fn); n[c]!.add(fn);
  }
  return verts.map((v, i) => {
    const nn = n[i]!.lengthSq() > 1e-14 ? n[i]!.normalize() : v.n.clone();
    if (nn.dot(v.n) < 0) nn.negate();
    // en los bordes se queda la normal del cuerpo (el canto y el corte la usan)
    return fixed[i] ? v : { ...v, p: cur[i]!, n: nn };
  });
}

/** Suavizado de Taubin (sin encoger) con separación mínima del cuerpo a lo largo de su normal. */
function smoothShell(out: T.Vector3[], verts: WV[], tri: number[], passes: number, gap: number[]) {
  const nb = neighbours(out.length, tri);
  const tmp = out.map((p) => p.clone());
  const step = (lambda: number) => {
    for (let i = 0; i < out.length; i++) {
      const ns = nb[i]!;
      if (!ns.length) { tmp[i]!.copy(out[i]!); continue; }
      let x = 0, y = 0, z = 0;
      for (const j of ns) { x += out[j]!.x; y += out[j]!.y; z += out[j]!.z; }
      const k = 1 / ns.length;
      tmp[i]!.set(out[i]!.x + lambda * (x * k - out[i]!.x), out[i]!.y + lambda * (y * k - out[i]!.y), out[i]!.z + lambda * (z * k - out[i]!.z));
    }
    for (let i = 0; i < out.length; i++) out[i]!.copy(tmp[i]!);
  };
  const clampGap = () => {
    for (let i = 0; i < out.length; i++) {
      const v = verts[i]!;
      const d = v1.copy(out[i]!).sub(v.p).dot(v.n);
      if (d < gap[i]!) out[i]!.addScaledVector(v.n, gap[i]! - d);
    }
  };
  for (let k = 0; k < passes; k++) { step(0.55); step(-0.58); clampGap(); }
}

/** Cáscara ajustada al cuerpo, con canto. `userData.cover`: vértices del cuerpo que tapa del todo. */
export function shell(body: BodyIndex, spec: ShellSpec): T.BufferGeometry | null {
  const work = clip(body, spec.keep);
  if (!work.tri.length) return null;
  const welded = weld(work);
  let { verts, tri, border, dist } = welded;
  // piezas sueltas pequeñas (un bañador modelado encima de la piel): fuera, o la tela tendría dos capas;
  // esas piezas del cuerpo quedan bajo la prenda y también se ocultan
  const overlay: number[] = [];
  {
    const parent = Int32Array.from({ length: verts.length }, (_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
    for (let q = 0; q < tri.length; q += 3) {
      const a = find(tri[q]!), b = find(tri[q + 1]!), c = find(tri[q + 2]!);
      parent[b] = a; parent[find(c)] = a;
    }
    const size = new Map<number, number>();
    for (let q = 0; q < tri.length; q += 3) { const r = find(tri[q]!); size.set(r, (size.get(r) ?? 0) + 1); }
    const big = Math.max(0, ...size.values());
    const keepT: number[] = [];
    for (let q = 0; q < tri.length; q += 3) if (size.get(find(tri[q]!))! >= big * 0.12) keepT.push(tri[q]!, tri[q + 1]!, tri[q + 2]!);
    if (keepT.length < tri.length) {
      const used = new Uint8Array(verts.length);
      for (const i of keepT) used[i] = 1;
      for (const i of tri) if (!used[i]) overlay.push(i);
      tri = keepT;
      border = border.filter(([a, b]) => used[a] && used[b]);
    }
  }
  // qué vértice del cuerpo es cada vértice soldado (-1: punto de corte)
  const at = new Map(work.v.map((v, i) => [v, i] as const));
  let src = verts.map((v) => { const i = at.get(v) ?? -1; return i >= 0 && i < body.n ? i : -1; });
  // canto solo en los bordes del corte; los bordes propios de la malla (capas sueltas, como un bañador
  // modelado encima de la piel) no son bordes de la prenda
  border = border.filter(([a, b]) => src[a]! < 0 || src[b]! < 0);
  const overlaySrc = src.slice();
  if (spec.base) {
    // cerca del borde el cuerpo no se oculta: ahí la tela sigue al cuerpo real para que no asome
    const w = spec.base.where, dd = dist;
    const near = new Map(verts.map((v, i) => [v, Math.min(1, Math.max(0, (dd[i]! - 0.006) / 0.03))] as const));
    verts = baseSurface(verts, tri, border, spec.base.passes, (v) => (w ? w(v) : 1) * near.get(v)!, spec.base.hold);
  }
  if (spec.subdiv) ({ verts, tri, dist, border, body: src } = subdivide(verts, tri, dist, border, src));
  const off = (i: number) => (typeof spec.offset === 'number' ? spec.offset : spec.offset(verts[i]!, dist[i]!));
  const outP = verts.map((v, i) => v.p.clone().addScaledVector(v.n, off(i)));
  let draped: Uint8Array | null = null;
  let drapeNormals: Map<number, [T.Vector3, number]> | null = null;
  if (spec.drape) {
    const pinned = new Uint8Array(verts.length);
    for (const [a, b] of border) { pinned[a] = 1; pinned[b] = 1; }
    const d = drapeShell(outP, verts, body, spec.drape, neighbours(verts.length, tri), pinned);
    draped = d.draped; drapeNormals = d.normals;
  }
  if (spec.smooth) {
    // lo que cae (ya por fuera del cuerpo) no se empuja con la normal del cuerpo: en los pliegues de la malla
    // (copas, bordes de un bañador) esa normal apunta a cualquier lado y dejaría arrugas
    const gap = verts.map((_, i) => (draped?.[i] ? -1 : Math.min(off(i), spec.minGap ?? off(i))));
    smoothShell(outP, verts, tri, spec.smooth, gap);
  }
  if (spec.shape) outP.forEach((p, i) => spec.shape!(p, verts[i]!));
  {
    // bordes sin dientes: los cortes siguen las aristas de la malla del cuerpo; se suavizan a lo largo del borde
    const prevOf = new Map<number, number>(), nextOf = new Map<number, number>();
    for (const [a, b] of border) { nextOf.set(a, b); prevOf.set(b, a); }
    const ids = [...nextOf.keys()].filter((i) => prevOf.has(i));
    for (let it = 0; it < 8; it++) for (const k of [0.5, -0.52]) {
      const nx = ids.map((i) => outP[prevOf.get(i)!]!.clone().add(outP[nextOf.get(i)!]!).multiplyScalar(0.5).sub(outP[i]!).multiplyScalar(k));
      ids.forEach((i, q) => outP[i]!.add(nx[q]!));
    }
  }
  const out: { p: T.Vector3; w: Float32Array }[] = verts.map((v, i) => ({ p: outP[i]!, w: v.w }));
  const edge = Array.from(dist);
  const allTri = tri.slice();
  const thick = spec.thick ?? 0;
  if (thick > 0 && border.length) {
    // canto: una tira desde el borde exterior hacia dentro (lo que se ve en puños, cuello y bajos)
    const inner = new Map<number, number>();
    const innerOf = (i: number) => {
      let j = inner.get(i);
      if (j === undefined) {
        const v = verts[i]!;
        j = out.length;
        const depth = Math.min(thick, Math.max(0.0005, v1.copy(outP[i]!).sub(v.p).dot(v.n) - 0.0005));
        out.push({ p: outP[i]!.clone().addScaledVector(v.n, -depth), w: v.w });
        edge.push(0);
        inner.set(i, j);
      }
      return j;
    };
    for (const [a, b] of border) {
      const ia = innerOf(a), ib = innerOf(b);
      // la arista de borde va a→b en el triángulo; la tira se cierra hacia dentro con la orientación contraria
      allTri.push(b, a, ia, b, ia, ib);
    }
  }
  const g = emit(body, out, allTri, Float32Array.from(edge));
  if (drapeNormals?.size) {
    const nm = new T.Matrix3().getNormalMatrix(body.toRaw);
    const na = g.getAttribute('normal') as T.BufferAttribute;
    const v = new T.Vector3(), c = new T.Vector3();
    for (const [i, [n, k]] of drapeNormals) {
      v.copy(n).applyMatrix3(nm).normalize();
      c.fromBufferAttribute(na, i).lerp(v, k).normalize();
      na.setXYZ(i, c.x, c.y, c.z);
    }
    na.needsUpdate = true;
  }
  // cuerpo tapado: vértices originales lejos del borde (por posición: las costuras de UV duplican vértices)
  const margin = spec.hideMargin ?? 0.02;
  const keyOf = (i: number) => `${Math.round(body.pos[i * 3]! * 2e3)},${Math.round(body.pos[i * 3 + 1]! * 2e3)},${Math.round(body.pos[i * 3 + 2]! * 2e3)}`;
  const coveredKeys = new Set<string>();
  const usedV = new Uint8Array(src.length);
  for (const i of tri) usedV[i] = 1;
  src.forEach((b, i) => { if (b >= 0 && usedV[i] && dist[i]! > margin) coveredKeys.add(keyOf(b)); });
  for (const i of overlay) { const b = overlaySrc[i]; if (b !== undefined && b >= 0) coveredKeys.add(keyOf(b)); }
  const cover: number[] = [];
  for (let i = 0; i < body.n; i++) if (coveredKeys.has(keyOf(i))) cover.push(i);
  g.userData.cover = Uint32Array.from(cover);
  // bordes cerrados (cuello, puños, bajo) para los ribetes que los siguen
  {
    const nextOf = new Map<number, number>();
    for (const [a, b] of border) nextOf.set(a, b);
    const seen = new Set<number>();
    const loops: { p: T.Vector3[]; n: T.Vector3[]; w: Float32Array[] }[] = [];
    for (const [a0] of border) {
      if (seen.has(a0)) continue;
      const ids: number[] = [];
      let a: number | undefined = a0;
      while (a !== undefined && !seen.has(a)) { seen.add(a); ids.push(a); a = nextOf.get(a); }
      if (a !== a0 || ids.length < 8) continue;
      loops.push({ p: ids.map((i) => outP[i]!.clone()), n: ids.map((i) => verts[i]!.n.clone()), w: ids.map((i) => verts[i]!.w) });
    }
    g.userData.loops = loops;
  }
  return g;
}

// ───────────────────────────── conos (faldas, bajos de abrigo) ─────────────────────────────

/** Sección del tronco/piernas a una altura: elipse que envuelve todo salvo los brazos. */
export function section(body: BodyIndex, y: number, band = 0.02, legsToo = true): Ellipse {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < body.n; i++) {
    const py = body.pos[i * 3 + 1]!;
    if (Math.abs(py - y) > band || body.armS[i]! > -0.5) continue;
    if (!legsToo && body.legS[i]! >= 0) continue;
    const x = body.pos[i * 3]!, z = body.pos[i * 3 + 2]!;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  if (!Number.isFinite(minX)) return { cx: 0, cz: 0, rx: 0.15, rz: 0.11 };
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, rx: (maxX - minX) / 2, rz: (maxZ - minZ) / 2 };
}

/**
 * Perfil radial de la sección a una altura alrededor de un centro: radio máximo del cuerpo en 72 direcciones
 * (sin brazos ni piernas), limitado a `maxR` para que en la base del cuello no cuenten los hombros.
 * Sirve para que cuellos, collares y cadenas se ciñan al cuello real y no a una elipse que abarca los hombros.
 */
export function radialProfile(body: BodyIndex, y: number, band: number, maxR: number, center?: { x: number; z: number }): { cx: number; cz: number; r: (th: number) => number } {
  let cx = center?.x, cz = center?.z;
  if (cx === undefined || cz === undefined) {
    // centro del cuello: vértices pesados al cuello/cabeza algo por encima de su base
    const jn = jointIndex(body.jointNames, 'Neck'), jh = jointIndex(body.jointNames, 'Head');
    let sx = 0, sz = 0, c = 0;
    for (let i = 0; i < body.n; i++) {
      const py = body.pos[i * 3 + 1]!;
      if (Math.abs(py - (body.marks.neckY + 0.04)) > 0.02) continue;
      const wn = (jn >= 0 ? body.w[i * body.J + jn]! : 0) + (jh >= 0 ? body.w[i * body.J + jh]! : 0);
      if (wn < 0.5) continue;
      sx += body.pos[i * 3]!; sz += body.pos[i * 3 + 2]!; c++;
    }
    cx = c ? sx / c : 0; cz = c ? sz / c : body.marks.neckZ;
  }
  const B = 72, bins = new Float32Array(B).fill(-1);
  for (let i = 0; i < body.n; i++) {
    const py = body.pos[i * 3 + 1]!;
    if (Math.abs(py - y) > band || body.armS[i]! > -0.5 || body.legS[i]! >= 0) continue;
    const dx = body.pos[i * 3]! - cx, dz = body.pos[i * 3 + 2]! - cz;
    const r = Math.hypot(dx, dz);
    if (r > maxR) continue;
    const k = ((Math.round((Math.atan2(dx, dz) / (Math.PI * 2)) * B) % B) + B) % B;
    if (r > bins[k]!) bins[k] = r;
  }
  // huecos: interpolar entre vecinos con dato; sin datos, un cuello medio
  if (!bins.some((b) => b > 0)) bins.fill(Math.min(maxR, 0.065));
  for (let k = 0; k < B; k++) if (bins[k]! < 0) {
    let a = 1, b = 1;
    while (bins[(k - a + B) % B]! < 0) a++;
    while (bins[(k + b) % B]! < 0) b++;
    const ra = bins[(k - a + B) % B]!, rb = bins[(k + b) % B]!;
    bins[k] = ra + ((rb - ra) * a) / (a + b);
  }
  // apertura (mínimo y luego máximo en ±5°): sin los picos estrechos de la malla (tirantes de un bañador)
  const ero = new Float32Array(B), med = new Float32Array(B);
  for (let k = 0; k < B; k++) ero[k] = Math.min(bins[(k + B - 1) % B]!, bins[k]!, bins[(k + 1) % B]!);
  for (let k = 0; k < B; k++) med[k] = Math.max(ero[(k + B - 1) % B]!, ero[k]!, ero[(k + 1) % B]!);
  // los huecos interiores (entre dos lados) también se rellenan por el máximo con sus vecinos y se suaviza
  let sm = med;
  for (let pass = 0; pass < 3; pass++) {
    const nx = new Float32Array(B);
    for (let k = 0; k < B; k++) nx[k] = Math.max(sm[k]!, (sm[(k + B - 1) % B]! + 2 * sm[k]! + sm[(k + 1) % B]!) / 4);
    sm = nx;
  }
  const cxx = cx, czz = cz;
  return {
    cx: cxx, cz: czz,
    r: (th) => {
      const f = (((th / (Math.PI * 2)) * B) % B + B) % B;
      const k0 = Math.floor(f), t = f - k0;
      return sm[k0 % B]! * (1 - t) + sm[(k0 + 1) % B]! * t;
    },
  };
}

export interface SkirtSpec {
  top: number;
  bottom: number;
  /** Holgura extra en la cintura (m) y vuelo en el bajo (proporción). */
  ease: number;
  flare: number;
  /** Profundidad de los pliegues (proporción del radio) y número de pliegues. */
  folds?: number;
  foldCount?: number;
  thick?: number;
  /** Abertura delantera (abrigo): ancho en radianes. */
  openFront?: number;
  /** Prenda de arriba (abrigo) cuyo bajo tapa el arranque de la falda. */
  over?: T.BufferGeometry | null;
  /** La falda arranca por fuera del cuerpo del abrigo (tapando su bajo) en vez de por dentro: costura limpia. */
  overOutside?: boolean;
  /** Prendas de debajo (falda, bajo de la camiseta): la falda queda siempre por fuera de ellas, pliegues incluidos. */
  under?: T.BufferGeometry[];
}

/** Radio del contorno convexo de unos puntos (x, z) en cada dirección θ (θ = 0 hacia +z). */
function polarHull(pts: [number, number][], seg: number, thOf: (k: number) => number): Float32Array {
  const out = new Float32Array(seg + 1);
  if (pts.length < 3) { out.fill(0.12); return out; }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]!; while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1));
  for (let k = 0; k <= seg; k++) out[k] = rayHit(hull, thOf(k));
  return out;
}

/** Distancia desde el origen hasta el polígono cerrado en la dirección θ (la intersección más lejana). */
function rayHit(poly: [number, number][], th: number): number {
  const dx = Math.sin(th), dz = Math.cos(th);
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const tt = (a[0] * ez - a[1] * ex) / den;
    const u = (a[0] * dz - a[1] * dx) / den;
    if (tt > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, tt);
  }
  return best || 0.12;
}

/** Bajo de una prenda de concha (el lazo de borde más bajo): su altura media y su radio en cada dirección. */
function loopUnder(g: T.BufferGeometry, cx: number, cz: number, seg: number, thOf: (k: number) => number): { y: number; r: Float32Array; w: Float32Array[] } | null {
  const loops = g.userData.loops as { p: T.Vector3[]; w: Float32Array[] }[] | undefined;
  if (!loops?.length) return null;
  let lp: { p: T.Vector3[]; w: Float32Array[] } | null = null, ly = Infinity;
  for (const l of loops) { const y = l.p.reduce((a, p) => a + p.y, 0) / l.p.length; if (y < ly) { ly = y; lp = l; } }
  if (!lp) return null;
  const poly = lp.p.map((p) => [p.x - cx, p.z - cz] as [number, number]);
  const ang = lp.p.map((p) => Math.atan2(p.x - cx, p.z - cz));
  const r = new Float32Array(seg + 1);
  const w: Float32Array[] = [];
  for (let k = 0; k <= seg; k++) {
    const th = thOf(k);
    r[k] = rayHit(poly, th);
    // pesos del punto del bajo en esa dirección: la falda se mueve igual que el bajo que la tapa
    let bi = 0, bd = Infinity;
    for (let i = 0; i < ang.length; i++) { const d = Math.abs(Math.atan2(Math.sin(ang[i]! - th), Math.cos(ang[i]! - th))); if (d < bd) { bd = d; bi = i; } }
    w.push(lp.w[bi]!);
  }
  return { y: ly, r, w };
}

export function skirt(body: BodyIndex, s: SkirtSpec): T.BufferGeometry {
  const seg = 56, rings = 14;
  const m = body.marks;
  const jP = jointIndex(body.jointNames, 'Pelvis'), jL = jointIndex(body.jointNames, 'L_Thigh'), jR = jointIndex(body.jointNames, 'R_Thigh');
  const jLC = jointIndex(body.jointNames, 'L_Calf'), jRC = jointIndex(body.jointNames, 'R_Calf');
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  const open = s.openFront ?? 0;
  // θ = 0 delante (+z); con abertura se reparte el resto del círculo
  const thOf = (k: number) => (open ? open / 2 + (k / seg) * (Math.PI * 2 - open) : (k / seg) * Math.PI * 2);
  const hip = section(body, Math.min(s.top, m.hipY), 0.03);
  const cx = hip.cx, cz = hip.cz;
  // radio en cada dirección: el contorno convexo del cuerpo a esa altura (las dos piernas juntas, como cae la tela),
  // más holgura y vuelo. Una elipse deja fuera las esquinas de los muslos y el pantalón la atravesaba.
  const hullAt = (y: number, band: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < body.n; i++) {
      if (Math.abs(body.pos[i * 3 + 1]! - y) > band || body.armS[i]! > -0.5) continue;
      pts.push([body.pos[i * 3]! - cx, body.pos[i * 3 + 2]! - cz]);
    }
    return polarHull(pts, seg, thOf);
  };
  const hipR = hullAt(Math.min(s.top, m.hipY), 0.03);
  // por debajo de una prenda (abrigo): arranca dentro de su bajo y luego nunca queda por dentro de él
  const over = s.over ? loopUnder(s.over, cx, cz, seg, thOf) : null;
  const folds = s.folds ?? 0.03, fc = s.foldCount ?? 9;
  // radio máximo de lo que va debajo, por anillo y dirección (cada vértice cuenta en sus dos anillos vecinos)
  // huesos del brazo: las mangas que cuelgan junto a la cadera no cuentan como cuerpo del abrigo
  const armJ = new Set(body.jointNames.map((nm, j) => (/Clavicle|UpperArm|Forearm|Hand|Finger/i.test(nm) ? j : -1)).filter((j) => j >= 0));
  const field = (gs: T.BufferGeometry[], noArms = false) => {
    const U = Array.from({ length: rings + 1 }, () => new Float32Array(seg + 1));
    for (const g of gs) {
      const a = (g.getAttribute('bind') ?? g.getAttribute('position')) as T.BufferAttribute | undefined;
      if (!a) continue;
      const si = g.getAttribute('skinIndex') as T.BufferAttribute | undefined, sw = g.getAttribute('skinWeight') as T.BufferAttribute | undefined;
      for (let i = 0; i < a.count; i++) {
        if (noArms && si && sw) {
          let aw = 0;
          for (let c = 0; c < 4; c++) if (armJ.has(si.getComponent(i, c))) aw += sw.getComponent(i, c);
          if (aw > 0.2) continue;
        }
        const rf = ((a.getY(i) - s.top) / (s.bottom - s.top)) * rings;
        if (rf < -1 || rf > rings + 1) continue;
        const x = a.getX(i) - cx, z = a.getZ(i) - cz, rr = Math.hypot(x, z);
        let th = Math.atan2(x, z); if (th < 0) th += Math.PI * 2;
        const k0 = Math.round((th / (Math.PI * 2)) * seg);
        for (const r of [Math.floor(rf), Math.ceil(rf)]) {
          if (r < 0 || r > rings) continue;
          for (let dk = -1; dk <= 1; dk++) { const k = (k0 + dk + seg) % seg; if (rr > U[r]![k]!) U[r]![k] = rr; }
        }
      }
    }
    for (const row of U) row[seg] = row[0]!;
    return U;
  };
  const U = s.under?.length && !open ? field(s.under) : null;
  const Uo = s.over && s.overOutside && !open ? field([s.over], true) : null;
  const rad: Float32Array[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = s.top + (s.bottom - s.top) * t;
    const h = hullAt(y, 0.025);
    const fl = 1 + s.flare * t * t;
    const row = new Float32Array(seg + 1);
    for (let k = 0; k <= seg; k++) {
      let v = (Math.max(h[k]!, r === 0 ? 0 : hipR[k]! * 0.98) + s.ease) * fl;
      if (over) {
        const d = over.y - y, lr = over.r[k]!;
        // dentro del bajo del abrigo; por debajo sigue su línea y se abre poco a poco (sin escalón en la unión)
        const ss = Math.min(1, Math.max(0, d / 0.1)), sm = ss * ss * (3 - 2 * ss);
        v = d < -0.012 ? (Uo && Uo[r]![k]! > 0 ? Math.max(Uo[r]![k]! + 0.004, lr + 0.004) : lr - 0.008) : Math.max(lr + (Uo ? 0.004 : 0.002), lr + (v - lr) * sm, h[k]! + 0.02);
      }
      // por fuera de lo de debajo, también en el fondo de cada pliegue (lo que queda dentro del abrigo no se ve)
      // (bajo el borde del abrigo entra poco a poco: en la unión manda el propio abrigo y no sale un reborde)
      if (U && U[r]![k]! > 0) {
        const need = (U[r]![k]! + 0.007) / (1 - folds * t);
        const f = over ? Math.min(1, Math.max(0, Uo ? (over.y - y + 0.012) / 0.02 : (over.y - y - 0.02) / 0.04)) : 1;
        if (need > v) v += (need - v) * f * f * (3 - 2 * f);
      }
      row[k] = v;
    }
    rad.push(row);
  }
  // el radio nunca disminuye hacia abajo (la tela cae, no se mete); dentro del bajo de la otra prenda no cuenta
  for (let r = 1; r <= rings; r++) {
    const y = s.top + (s.bottom - s.top) * (r / rings);
    if (over && y > over.y + 0.012) continue;
    const prevY = s.top + (s.bottom - s.top) * ((r - 1) / rings);
    if (over && prevY > over.y + 0.012) continue;
    for (let k = 0; k <= seg; k++) rad[r]![k] = Math.max(rad[r]![k]!, rad[r - 1]![k]!);
  }
  // un poco de suavizado alrededor (el contorno convexo tiene tramos rectos)
  for (const row of rad) for (let pass = 0; pass < 2; pass++) {
    const c = row.slice();
    for (let k = 0; k <= seg; k++) {
      const a = c[open ? Math.max(0, k - 1) : (k - 1 + seg) % seg]!, b = c[open ? Math.min(seg, k + 1) : (k + 1) % seg]!;
      row[k] = Math.max(c[k]!, (a + 2 * c[k]! + b) / 4);
    }
    if (!open) row[seg] = row[0]!;
  }
  const addRing = (r: number, inset: number) => {
    const t = r / rings;
    const y = s.top + (s.bottom - s.top) * t;
    for (let k = 0; k <= seg; k++) {
      const th = thOf(k);
      const fold = 1 + folds * t * Math.sin(th * fc + t * 1.3);
      const R = rad[r]![k]! * fold - inset;
      const x = cx + Math.sin(th) * R;
      const z = cz + Math.cos(th) * R;
      const w = new Float32Array(body.J);
      // arriba, todo cadera; abajo, se reparte con el muslo del lado (y la pantorrilla en los largos)
      const side = Math.sin(th);
      const legW = Math.min(0.7, Math.max(0, t * 1.3)) * Math.min(1, Math.abs(side) * 1.6 + 0.35);
      const calfW = y < m.kneeY + 0.05 ? Math.min(0.4, (m.kneeY + 0.05 - y) * 4) * legW : 0;
      const thighW = legW - calfW;
      if (jP >= 0) w[jP] = 1 - legW;
      // delante y detrás (lado ≈ 0) se reparte entre las dos piernas sin salto: si no, la costura de θ = 0 se abría
      const sL = Math.min(1, Math.max(0, 0.5 + side * 2.5));
      if (jL >= 0) w[jL] = thighW * sL; if (jLC >= 0) w[jLC] = calfW * sL;
      if (jR >= 0) w[jR] = thighW * (1 - sL); if (jRC >= 0) w[jRC] = calfW * (1 - sL);
      if (over) {
        // arriba, los pesos del bajo del abrigo (que sigue al muslo); se pasa al reparto propio hacia la mitad
        const a = Math.min(1, t / 0.3), b = over.w[k]!;
        for (let j = 0; j < body.J; j++) w[j] = w[j]! * a + b[j]! * (1 - a);
      }
      verts.push({ p: new T.Vector3(x, y, z), w });
      edge.push(Math.min(Math.abs(y - s.bottom), Math.abs(y - s.top) * 3));
    }
  };
  for (let r = 0; r <= rings; r++) addRing(r, 0);
  const row = seg + 1;
  for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) {
    const a = r * row + k, b = a + 1, c = a + row, d = c + 1;
    tri.push(a, c, b, b, c, d);
  }
  // canto del bajo (y de la abertura, si la hay): anillo interior
  const th = s.thick ?? 0.006;
  const base = verts.length;
  addRing(rings, th);
  for (let k = 0; k < seg; k++) {
    const a = rings * row + k, b = a + 1, c = base + k, d = c + 1;
    tri.push(a, b, c, b, d, c);
  }
  // interior visible por debajo: la misma superficie hacia dentro, algo más oscura por sombra
  const inBase = verts.length;
  for (let r = 0; r <= rings; r++) addRing(r, th);
  for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) {
    const a = inBase + r * row + k, b = a + 1, c = a + row, d = c + 1;
    tri.push(a, b, c, b, d, c);
  }
  return emit(body, verts, tri, Float32Array.from(edge));
}

// ───────────────────────────── anillos (cuellos, bufanda, collar) ─────────────────────────────

/** Tubo cerrado que rodea el cuello (o la cintura) a la altura y, siguiendo la elipse de la sección. */
export function ring(body: BodyIndex, o: { y: number; tube: number; ease: number; frontDrop?: number; tilt?: number; ell?: Ellipse; bones: [string, number][]; segs?: number; neck?: number }): T.BufferGeometry {
  const e = o.ell ?? section(body, o.y, 0.015, false);
  const prof = o.neck ? radialProfile(body, o.y, 0.014, o.neck) : null;
  const seg = o.segs ?? 48, tubeSeg = 10;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  const w = new Float32Array(body.J);
  for (const [b, x] of o.bones) { const j = jointIndex(body.jointNames, b); if (j >= 0) w[j] = x; }
  for (let k = 0; k <= seg; k++) {
    const th = (k / seg) * Math.PI * 2;
    const front = Math.max(0, Math.cos(th));
    const cy = o.y - (o.frontDrop ?? 0) * front * front + (o.tilt ?? 0) * Math.cos(th);
    let cx: number, cz: number, radial: T.Vector3;
    if (prof) {
      const r = prof.r(th) + o.ease + o.tube;
      cx = prof.cx + Math.sin(th) * r; cz = prof.cz + Math.cos(th) * r;
      radial = new T.Vector3(Math.sin(th), 0, Math.cos(th));
    } else {
      const rx = e.rx + o.ease + o.tube, rz = e.rz + o.ease + o.tube;
      cx = e.cx + Math.sin(th) * rx; cz = e.cz + Math.cos(th) * rz;
      radial = new T.Vector3(Math.sin(th) * rz, 0, Math.cos(th) * rx).normalize();
    }
    for (let q = 0; q <= tubeSeg; q++) {
      const ph = (q / tubeSeg) * Math.PI * 2;
      const p = new T.Vector3(cx, cy, cz).addScaledVector(radial, Math.cos(ph) * o.tube).add(new T.Vector3(0, Math.sin(ph) * o.tube * 1.15, 0));
      verts.push({ p, w });
      edge.push(1);
    }
  }
  const row = tubeSeg + 1;
  for (let k = 0; k < seg; k++) for (let q = 0; q < tubeSeg; q++) {
    const a = k * row + q, b = a + 1, c = a + row, d = c + 1;
    tri.push(a, b, c, b, d, c);
  }
  return emit(body, verts, tri, Float32Array.from(edge));
}

/**
 * Ribete que sigue un borde de una cáscara (el cuello de una camiseta): un tubo apoyado sobre la tela, justo en
 * el corte, para que el ribete y el escote coincidan siempre.
 */
export function edgeRib(body: BodyIndex, shellGeo: T.BufferGeometry, o: { pick: 'top' | 'bottom'; tube: number; lift?: number }): T.BufferGeometry | null {
  const loops = (shellGeo.userData.loops ?? []) as { p: T.Vector3[]; n: T.Vector3[]; w: Float32Array[] }[];
  if (!loops.length) return null;
  const avgY = (l: { p: T.Vector3[] }) => l.p.reduce((a, p) => a + p.y, 0) / l.p.length;
  const L = loops.slice().sort((a, b) => (o.pick === 'top' ? avgY(b) - avgY(a) : avgY(a) - avgY(b)))[0]!;
  const n = L.p.length;
  // suavizado del recorrido (sin encoger) para que el tubo no copie los dientes de la malla
  let P = L.p.map((p) => p.clone());
  for (let it = 0; it < 12; it++) for (const k of [0.5, -0.52]) {
    P = P.map((p, i) => p.clone().addScaledVector(P[(i + n - 1) % n]!.clone().add(P[(i + 1) % n]!).multiplyScalar(0.5).sub(p), k));
  }
  const N = L.n.map((x, i) => x.clone().add(L.n[(i + n - 1) % n]!).add(L.n[(i + 1) % n]!).normalize());
  const seg = 10;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  const lift = o.lift ?? o.tube * 0.5;
  for (let i = 0; i < n; i++) {
    const t = P[(i + 1) % n]!.clone().sub(P[(i + n - 1) % n]!).normalize();
    const nn = N[i]!.clone().addScaledVector(t, -N[i]!.dot(t)).normalize();
    const b = t.clone().cross(nn).normalize();
    const c = P[i]!.clone().addScaledVector(nn, lift);
    for (let q = 0; q < seg; q++) {
      const ph = (q / seg) * Math.PI * 2;
      verts.push({ p: c.clone().addScaledVector(nn, Math.cos(ph) * o.tube).addScaledVector(b, Math.sin(ph) * o.tube * 1.2), w: L.w[i]! });
      edge.push(1);
    }
  }
  for (let i = 0; i < n; i++) for (let q = 0; q < seg; q++) {
    const a = i * seg + q, a2 = i * seg + ((q + 1) % seg), c = ((i + 1) % n) * seg + q, d = ((i + 1) % n) * seg + ((q + 1) % seg);
    tri.push(a, c, a2, a2, c, d);
  }
  // caras hacia fuera del tubo
  {
    const A0 = verts[tri[0]!]!.p, B0 = verts[tri[1]!]!.p, C0 = verts[tri[2]!]!.p;
    const fn = B0.clone().sub(A0).cross(C0.clone().sub(A0));
    const ctr = P[0]!.clone().addScaledVector(N[0]!, lift);
    if (fn.dot(A0.clone().add(B0).add(C0).multiplyScalar(1 / 3).sub(ctr)) < 0) for (let q = 0; q < tri.length; q += 3) { const x = tri[q + 1]!; tri[q + 1] = tri[q + 2]!; tri[q + 2] = x; }
  }
  return emit(body, verts, tri, Float32Array.from(edge));
}

/** Banda (cuello de camisa / chaqueta): superficie que sube desde la base del cuello, abierta delante. */
export function collar(body: BodyIndex, o: { y: number; height: number; ease: number; open: number; flare: number; bones: [string, number][]; neck?: number }): T.BufferGeometry {
  const prof = radialProfile(body, o.y, 0.014, o.neck ?? 0.1);
  const seg = 44, rows = 4;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  const w = new Float32Array(body.J);
  for (const [b, x] of o.bones) { const j = jointIndex(body.jointNames, b); if (j >= 0) w[j] = x; }
  for (const inset of [0, 0.003]) for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    for (let k = 0; k <= seg; k++) {
      const th = o.open / 2 + (k / seg) * (Math.PI * 2 - o.open);
      const front = Math.max(0, Math.cos(th));
      const grow = 1 + o.flare * t;
      const rr = (prof.r(th) + o.ease) * grow - inset;
      const y = o.y - 0.012 * front + o.height * t * (1 - 0.45 * front);
      verts.push({ p: new T.Vector3(prof.cx + Math.sin(th) * rr, y, prof.cz + Math.cos(th) * rr), w });
      edge.push(Math.min(t, 1 - t) * o.height);
    }
  }
  const row = seg + 1, half = (rows + 1) * row;
  for (let r = 0; r < rows; r++) for (let k = 0; k < seg; k++) {
    const a = r * row + k, b = a + 1, c = a + row, d = c + 1;
    tri.push(a, c, b, b, c, d);
    tri.push(half + a, half + b, half + c, half + b, half + d, half + c);
  }
  const out = emit(body, verts, tri, Float32Array.from(edge));
  out.userData.collar = true;
  return out;
}

// ───────────────────────────── utilidades de zona ─────────────────────────────

const y = (v: WV) => v.p.y;
/** Zonas típicas, como restricciones (f ≤ 0 se conserva). */
/**
 * Pelo bajo un gorro: los vértices del pelo que quedan por encima del borde (`inside`) se pegan al cuero
 * cabelludo, a `thick` de él como mucho (el moño y el volumen desaparecen dentro del gorro). Devuelve los
 * índices del pelo y sus posiciones nuevas en el espacio de su geometría.
 */
export function squashHair(body: BodyIndex, inside: (p: T.Vector3) => boolean, thick: number): { idx: Uint32Array; raw: Float32Array } | null {
  const h = body.hair;
  if (!h) return null;
  const jHead = jointIndex(body.jointNames, 'Head');
  const scalp: number[] = [];
  const p = new T.Vector3();
  for (let i = 0; i < body.n; i++) {
    if (jHead < 0 || body.w[i * body.J + jHead]! < 0.6) continue;
    p.set(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
    if (p.y > body.marks.eyeY - 0.05) scalp.push(i);
  }
  const idx: number[] = [], raw: number[] = [];
  const q = new T.Vector3(), nn = new T.Vector3();
  const nh = h.pos.length / 3;
  for (let i = 0; i < nh; i++) {
    p.set(h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!);
    if (!inside(p)) continue;
    let best = Infinity, bi = -1;
    for (const k of scalp) {
      const dx = body.pos[k * 3]! - p.x, dy = body.pos[k * 3 + 1]! - p.y, dz = body.pos[k * 3 + 2]! - p.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bi = k; }
    }
    if (bi < 0) continue;
    q.set(body.pos[bi * 3]!, body.pos[bi * 3 + 1]!, body.pos[bi * 3 + 2]!);
    nn.set(body.nrm[bi * 3]!, body.nrm[bi * 3 + 1]!, body.nrm[bi * 3 + 2]!).normalize();
    const along = p.clone().sub(q).dot(nn);
    if (along <= thick) continue;
    // a lo largo de la normal del cuero cabelludo, hasta `thick`; lo de los lados se conserva
    p.addScaledVector(nn, thick - along).applyMatrix4(h.toRaw);
    idx.push(i); raw.push(p.x, p.y, p.z);
  }
  return idx.length ? { idx: Uint32Array.from(idx), raw: Float32Array.from(raw) } : null;
}

export const Z = {
  below: (yy: number): Constraint => (v) => y(v) - yy,
  above: (yy: number): Constraint => (v) => yy - y(v),
  armUpTo: (s: number): Constraint => (v) => v.arm - s,
  armFrom: (s: number): Constraint => (v) => s - v.arm,
  legUpTo: (s: number): Constraint => (v) => v.leg - s,
  legFrom: (s: number): Constraint => (v) => s - v.leg,
  noArms: (): Constraint => (v) => v.arm + 0.5,
  /** Escote: baja `drop` m por delante (z mayor que el cuello). */
  neckline: (m: BodyMarks, gap: number, drop: number, width = 0.07): Constraint => (v) => {
    // escote en U (como el ribete, que baja con cos²): sin pico en el centro
    const dz = v.p.z - m.neckZ;
    const c = dz > 0 ? dz / Math.hypot(v.p.x, dz) : 0;
    const f = Math.pow(c, 2 * (0.07 / width));
    return y(v) - (m.neckY - gap - drop * Math.max(0, f));
  },
  /** Franja delantera (corbata): ancho variable con la altura. */
  strip: (m: BodyMarks, w0: number, w1: number): Constraint => (v) => {
    const t = Math.min(1, Math.max(0, (m.neckY - y(v)) / Math.max(0.1, m.neckY - m.waistY)));
    return Math.abs(v.p.x) - (w0 + (w1 - w0) * t);
  },
  /** Solo la mitad delantera (z mayor que cz). */
  front: (cz: number): Constraint => (v) => cz - v.p.z,
  /** Bandas: se conserva cerca de alguno de los valores de s de la pierna (tiras de sandalia). */
  legBands: (bands: [number, number][]): Constraint => (v) => Math.min(...bands.map(([s, h]) => Math.abs(v.leg - s) - h)),
};

/**
 * Pieza rígida modelada en mundo (pose de reposo) convertida en malla con piel de pesos fijos: se mueve con
 * esos huesos (la cabeza para gorros y gafas, el antebrazo para el reloj…).
 */
export function rigid(body: BodyIndex, geo: T.BufferGeometry, bones: [string, number][]): T.BufferGeometry {
  const g = geo.index ? geo : geo;
  const P = g.attributes.position as T.BufferAttribute;
  const w = new Float32Array(body.J);
  for (const [b, x] of bones) { const j = jointIndex(body.jointNames, b); if (j >= 0) w[j] = x; }
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  for (let i = 0; i < P.count; i++) verts.push({ p: new T.Vector3().fromBufferAttribute(P, i), w });
  const tri: number[] = [];
  if (g.index) for (let i = 0; i < g.index.count; i++) tri.push(g.index.getX(i));
  else for (let i = 0; i < P.count; i++) tri.push(i);
  const out = emit(body, verts, tri, new Float32Array(P.count).fill(1));
  // conserva las normales propias de la pieza (en espacio de malla)
  const Nsrc = g.attributes.normal as T.BufferAttribute | undefined;
  if (Nsrc) {
    const nn = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v1.fromBufferAttribute(Nsrc, i).applyMatrix3(body.toRawN).normalize(); nn.set([v1.x, v1.y, v1.z], i * 3); }
    out.setAttribute('normal', new T.BufferAttribute(nn, 3));
  }
  geo.dispose();
  return out;
}

/**
 * Malla modelada a mano (posiciones en mundo, pose de reposo) que se mueve como el cuerpo de debajo: cada vértice
 * toma los pesos de los vértices del cuerpo más cercanos (entre `near`), así una bota se dobla con el tobillo.
 */
export function skinnedFromBody(body: BodyIndex, pos: ArrayLike<number>, tri: number[], near: number[], k = 6): T.BufferGeometry {
  const n = pos.length / 3, J = body.J;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const best: number[] = [], bd: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    best.length = 0; bd.length = 0;
    for (const j of near) {
      const dx = body.pos[j * 3]! - x, dy = body.pos[j * 3 + 1]! - y, dz = body.pos[j * 3 + 2]! - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (best.length < k || d < bd[best.length - 1]!) {
        let q = Math.min(best.length, k - 1);
        if (best.length < k) { best.push(j); bd.push(d); }
        while (q > 0 && bd[q - 1]! > d) { best[q] = best[q - 1]!; bd[q] = bd[q - 1]!; q--; }
        best[q] = j; bd[q] = d;
      }
    }
    const w = new Float32Array(J);
    let tot = 0;
    for (let q = 0; q < best.length; q++) {
      const f = 1 / (Math.sqrt(bd[q]!) + 0.004);
      tot += f;
      for (let jj = 0; jj < J; jj++) w[jj] += body.w[best[q]! * J + jj]! * f;
    }
    if (tot > 0) for (let jj = 0; jj < J; jj++) w[jj] /= tot;
    verts.push({ p: new T.Vector3(x, y, z), w });
  }
  return emit(body, verts, tri, new Float32Array(n).fill(1));
}

/** Une varias geometrías (sin índice o con él) en una sola, conservando posición y normal. */
export function merge(geos: T.BufferGeometry[]): T.BufferGeometry {
  const parts = geos.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
    if (!x.attributes.normal) x.computeVertexNormals();
    return x;
  });
  let n = 0; for (const p of parts) n += p.attributes.position!.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position!.array as Float32Array, o * 3);
    nrm.set(p.attributes.normal!.array as Float32Array, o * 3);
    o += p.attributes.position!.count;
  }
  for (const g of geos) g.dispose();
  for (const p of parts) p.dispose();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  return g;
}

// ───────────────────────────── piezas rígidas ─────────────────────────────

/** Matriz que lleva una pieza modelada en mundo (pose de reposo) al espacio local de un hueso. */
export function boneLocal(boneWorld: T.Matrix4, world: T.Matrix4): T.Matrix4 {
  return new T.Matrix4().copy(boneWorld).invert().multiply(world);
}

/** Casquete elipsoidal (gorro de lana, copa de gorra): de arriba hasta `cut` (0…π) de ángulo polar. */
export function cap(rx: number, ry: number, rz: number, cut: number, seg = 48): T.BufferGeometry {
  const g = new T.SphereGeometry(1, seg, Math.round(seg / 2), 0, Math.PI * 2, 0, cut);
  g.scale(rx, ry, rz);
  return g;
}

/** Tubo a lo largo de una curva (tiras, asas, patillas). */
export function tube(points: T.Vector3[], r: number, seg = 24, radial = 8, closed = false): T.BufferGeometry {
  const curve = new T.CatmullRomCurve3(points, closed);
  return new T.TubeGeometry(curve, seg, r, radial, closed);
}

/** Torno: perfil (r, y) girado (copa de sombrero, varillas del paraguas). */
export function lathe(profile: [number, number][], seg = 40): T.BufferGeometry {
  return new T.LatheGeometry(profile.map(([r, yy]) => new T.Vector2(r, yy)), seg);
}

/** Caja redondeada simple (bolso, esfera del reloj). */
export function roundedBox(w: number, h: number, d: number, r: number, seg = 3): T.BufferGeometry {
  const shape = new T.Shape();
  const x = -w / 2, yy = -h / 2;
  shape.moveTo(x + r, yy);
  shape.lineTo(x + w - r, yy); shape.quadraticCurveTo(x + w, yy, x + w, yy + r);
  shape.lineTo(x + w, yy + h - r); shape.quadraticCurveTo(x + w, yy + h, x + w - r, yy + h);
  shape.lineTo(x + r, yy + h); shape.quadraticCurveTo(x, yy + h, x, yy + h - r);
  shape.lineTo(x, yy + r); shape.quadraticCurveTo(x, yy, x + r, yy);
  const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * r * 0.6), bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.6, bevelSegments: seg, curveSegments: seg * 2 });
  g.translate(0, 0, -(d - 2 * r * 0.6) / 2);
  g.computeVertexNormals();
  return g;
}

// ───────────────────────────── gorro de punto ─────────────────────────────

/**
 * Gorro de punto a la medida del cráneo. El perfil radial del cuero cabelludo (alrededor de un centro a la
 * altura de los ojos) pasa por una apertura morfológica ancha: así un moño u otro bulto del pelo no se marca.
 * Devuelve la copa, la vuelta doblada, los vértices del cuerpo que tapa y el pelo aplastado por dentro.
 */
export function beanie(body: BodyIndex, o: { front: number; back: number; earLift: number; off: number; top: number; cuffH: number; cuffOff: number }) {
  const m = body.marks;
  const jHead = jointIndex(body.jointNames, 'Head');
  const C = new T.Vector3(0, m.eyeY, m.earZ);
  {
    // centro en x: media de la cabeza a la altura de los ojos
    let sx = 0, c = 0;
    for (let i = 0; i < body.n; i++) {
      if (jHead < 0 || body.w[i * body.J + jHead]! < 0.6 || Math.abs(body.pos[i * 3 + 1]! - m.eyeY) > 0.02) continue;
      sx += body.pos[i * 3]!; c++;
    }
    if (c) C.x = sx / c;
  }
  const A = 72, PH = 36; // azimut (5°) y elevación (de −50° a 90°, 3.9°)
  const ph0 = -50 * (Math.PI / 180), phS = (Math.PI / 2 - ph0) / (PH - 1);
  const dirOf = (th: number, ph: number) => new T.Vector3(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  const polar = (p: T.Vector3) => {
    const d = p.clone().sub(C);
    const r = d.length();
    return { th: Math.atan2(d.x, d.z), ph: Math.asin(Math.max(-1, Math.min(1, d.y / (r || 1)))), r };
  };
  const R = new Float32Array(A * PH).fill(-1);
  for (let i = 0; i < body.n; i++) {
    if (jHead < 0 || body.w[i * body.J + jHead]! < 0.5) continue;
    const p = new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
    if (p.y < m.eyeY - 0.09) continue;
    const q = polar(p);
    const a = ((Math.round((q.th / (Math.PI * 2)) * A) % A) + A) % A;
    const b = Math.round((q.ph - ph0) / phS);
    if (b < 0 || b >= PH) continue;
    R[b * A + a] = Math.max(R[b * A + a]!, q.r);
  }
  // huecos: el vecino con dato más cercano en la fila; filas vacías, la de abajo
  for (let b = 0; b < PH; b++) {
    const row = R.subarray(b * A, b * A + A);
    if (!row.some((x) => x > 0)) { if (b > 0) row.set(R.subarray((b - 1) * A, b * A)); else row.fill(0.1); continue; }
    const src = row.slice();
    for (let a = 0; a < A; a++) if (src[a]! < 0) {
      for (let d = 1; d < A; d++) { const l = src[(a - d + A) % A]!, r = src[(a + d) % A]!; if (l > 0 || r > 0) { row[a] = Math.max(l, r); break; } }
    }
  }
  // apertura (mínimo y luego máximo en ±25°): fuera moños, orejas y relieves; luego suavizado
  const filt = (src: Float32Array, wa: number, wb: number, f: (x: number[]) => number) => {
    const out = new Float32Array(src.length);
    for (let b = 0; b < PH; b++) for (let a = 0; a < A; a++) {
      const xs: number[] = [];
      for (let db = -wb; db <= wb; db++) { const bb = b + db; if (bb < 0 || bb >= PH) continue; for (let da = -wa; da <= wa; da++) xs.push(src[bb * A + ((a + da + A) % A)]!); }
      out[b * A + a] = f(xs);
    }
    return out;
  };
  let S = filt(R, 5, 6, (x) => Math.min(...x));
  S = filt(S, 5, 6, (x) => Math.max(...x));
  // solo se quitan los bultos grandes (moño): lo demás, la frente incluida, se queda como es
  const K = R.map((r, i) => (Math.cos(((i % A) / A) * Math.PI * 2) < -0.2 && r - S[i]! > 0.014 ? S[i]! : r));
  S = K;
  for (let k = 0; k < 3; k++) { const b = filt(S, 1, 1, (x) => x.reduce((s, v) => s + v, 0) / x.length); S = b.map((v, i) => Math.max(v, K[i]!)); }
  for (let k = 0; k < 2; k++) S = filt(S, 1, 1, (x) => x.reduce((s, v) => s + v, 0) / x.length);
  // hacia la coronilla, la media de la fila (sin pellizco en el polo)
  for (let b = 0; b < PH; b++) {
    const ph = ph0 + b * phS, k = Math.max(0, (ph - 1.1) / (Math.PI / 2 - 1.1));
    if (k <= 0) continue;
    let mean = 0; for (let a = 0; a < A; a++) mean += S[b * A + a]!; mean /= A;
    for (let a = 0; a < A; a++) S[b * A + a] = S[b * A + a]! * (1 - k) + Math.max(mean, S[b * A + a]!) * k;
  }
  const rAt = (th: number, ph: number) => {
    const fa = ((th / (Math.PI * 2)) * A % A + A) % A, fb = Math.min(PH - 1.001, Math.max(0, (ph - ph0) / phS));
    const a0 = Math.floor(fa), b0 = Math.floor(fb), ta = fa - a0, tb = fb - b0, a1 = (a0 + 1) % A;
    const g = (a: number, b: number) => S[b * A + a]!;
    return (g(a0, b0) * (1 - ta) + g(a1, b0) * ta) * (1 - tb) + (g(a0, b0 + 1) * (1 - ta) + g(a1, b0 + 1) * ta) * tb;
  };
  // borde: más alto en la frente que en la nuca, y por encima de las orejas
  const cutY = (th: number) => {
    const c = Math.cos(th);
    const lift = o.earLift * Math.exp(-Math.pow((Math.abs(th) - Math.PI / 2) / 0.45, 2));
    return m.eyeY + (c > 0 ? o.front * c : o.back * -c) + lift;
  };
  const phAt = (th: number, y: number, extra: number) => {
    let lo = ph0, hi = Math.PI / 2 - 0.05;
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; const yy = C.y + (rAt(th, mid) + extra) * Math.sin(mid); if (yy < y) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const NA = 96;
  const thOf = (k: number) => ((k / NA) * Math.PI * 2) - Math.PI;
  // copa: de la línea del borde a la coronilla
  const ROWS = 26;
  const crownP: number[] = [], crownI: number[] = [];
  const offAt = (h: number) => o.off + o.top * Math.min(1, Math.max(0, h / 0.12)) ** 1.5;
  for (let j = 0; j < ROWS; j++) for (let k = 0; k < NA; k++) {
    const th = thOf(k), p0 = phAt(th, cutY(th) - 0.004, o.off);
    const u = j / (ROWS - 1), ph = p0 + (Math.PI / 2 - 0.02 - p0) * (1 - (1 - u) * (1 - u) * 0.15 - 0.85 * (1 - u)) ;
    const base = C.clone().addScaledVector(dirOf(th, ph), rAt(th, ph));
    const h = base.y - cutY(th);
    const p = C.clone().addScaledVector(dirOf(th, ph), rAt(th, ph) + offAt(h));
    crownP.push(p.x, p.y, p.z);
  }
  // coronilla
  let tx = 0, ty = 0, tz = 0;
  for (let k = 0; k < NA; k++) { const q = (ROWS - 1) * NA + k; tx += crownP[q * 3]!; ty += crownP[q * 3 + 1]!; tz += crownP[q * 3 + 2]!; }
  const pole = crownP.length / 3;
  crownP.push(tx / NA, ty / NA + 0.002, tz / NA);
  for (let j = 0; j < ROWS - 1; j++) for (let k = 0; k < NA; k++) {
    const a = j * NA + k, b = j * NA + ((k + 1) % NA), c = a + NA, d = b + NA;
    crownI.push(a, b, c, b, d, c);
  }
  for (let k = 0; k < NA; k++) crownI.push((ROWS - 1) * NA + k, (ROWS - 1) * NA + ((k + 1) % NA), pole);
  const crown = new T.BufferGeometry();
  crown.setAttribute('position', new T.BufferAttribute(Float32Array.from(crownP), 3));
  crown.setIndex(crownI);
  crown.computeVertexNormals();
  // vuelta: perfil (altura sobre el borde, separación del cráneo) que sube por fuera, se redondea arriba y vuelve
  const prof: [number, number][] = [];
  const t0 = -0.006, t1 = o.cuffH, rr = (o.cuffOff - o.off) / 2;
  prof.push([t0, o.off - 0.001], [t0 + 0.002, o.cuffOff - 0.002], [t0 + 0.006, o.cuffOff]);
  for (let q = 1; q <= 8; q++) prof.push([t0 + 0.006 + ((t1 - t0 - 0.006 - rr) * q) / 8, o.cuffOff]);
  for (let q = 1; q <= 6; q++) { const a = (q / 6) * Math.PI; prof.push([t1 - rr + Math.sin(a) * rr, o.off + rr + Math.cos(a) * rr]); }
  const cuffP: number[] = [], cuffI: number[] = [];
  const NP = prof.length;
  for (let j = 0; j < NP; j++) for (let k = 0; k < NA; k++) {
    const th = thOf(k), [hh, ex] = prof[j]!;
    const ph = phAt(th, cutY(th) + hh, ex);
    const p = C.clone().addScaledVector(dirOf(th, ph), rAt(th, ph) + ex);
    cuffP.push(p.x, p.y, p.z);
  }
  for (let j = 0; j < NP - 1; j++) for (let k = 0; k < NA; k++) {
    const a = j * NA + k, b = j * NA + ((k + 1) % NA), c = a + NA, d = b + NA;
    cuffI.push(a, c, b, b, c, d);
  }
  const cuff = new T.BufferGeometry();
  cuff.setAttribute('position', new T.BufferAttribute(Float32Array.from(cuffP), 3));
  cuff.setIndex(cuffI);
  cuff.computeVertexNormals();
  // orientación: normales hacia fuera
  for (const g of [crown, cuff]) {
    const P = g.attributes.position as T.BufferAttribute, N = g.attributes.normal as T.BufferAttribute;
    let s = 0;
    for (let i = 0; i < P.count; i++) s += (P.getX(i) - C.x) * N.getX(i) + (P.getY(i) - C.y) * N.getY(i) + (P.getZ(i) - C.z) * N.getZ(i);
    if (s < 0) {
      const ix = g.index!;
      for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); }
      g.computeVertexNormals();
    }
  }
  // lo que tapa: cabeza por encima del borde y por dentro de la copa (las orejas, que salen, no)
  const inside = (p: T.Vector3, margin: number) => {
    const q = polar(p);
    return p.y > cutY(q.th) - 0.002 && q.r < rAt(q.th, q.ph) + o.off + margin;
  };
  const cover: number[] = [];
  for (let i = 0; i < body.n; i++) {
    if (jHead < 0 || body.w[i * body.J + jHead]! < 0.3) continue;
    const p = new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
    const q = polar(p);
    // moño modelado en el cuerpo (detrás, por encima del borde): queda dentro del gorro
    if (Math.cos(q.th) < -0.3 && (p.y > cutY(q.th) + 0.01 || (p.y > cutY(q.th) - 0.004 && q.r > rAt(q.th, q.ph) + o.off - 0.004))) { cover.push(i); continue; }
    if (inside(p, 0)) cover.push(i);
  }
  // pelo: lo que queda por encima del borde se recoge dentro de la copa
  let hair: { idx: Uint32Array; raw: Float32Array } | null = null;
  if (body.hair) {
    const idx: number[] = [], raw: number[] = [];
    const hp = body.hair.pos, p = new T.Vector3();
    for (let i = 0; i < hp.length / 3; i++) {
      p.set(hp[i * 3]!, hp[i * 3 + 1]!, hp[i * 3 + 2]!);
      const q = polar(p);
      // por encima del borde, del todo; en los 3 cm de debajo, cada vez menos (sin mechones estirados)
      const below = cutY(q.th) - 0.004 - p.y;
      const lim = rAt(q.th, q.ph) + o.off - 0.004;
      if (q.r <= lim) continue;
      // lo que sobresale mucho justo debajo (la base de un moño) también se recoge
      const k = below <= 0 || (below < 0.06 && q.r > lim + 0.012) ? 1 : Math.max(0, 1 - below / 0.03);
      if (k <= 0) continue;
      const r = q.r + (lim - q.r) * k * k * (3 - 2 * k);
      p.copy(C).addScaledVector(dirOf(q.th, q.ph), r).applyMatrix4(body.hair.toRaw);
      idx.push(i); raw.push(p.x, p.y, p.z);
    }
    if (idx.length) hair = { idx: Uint32Array.from(idx), raw: Float32Array.from(raw) };
  }
  return { crown, cuff, cover: Uint32Array.from(cover), hair };
}

// ───────────────────────────── bufanda ─────────────────────────────

/** Perfil "rectángulo blando" (superelipse): x hacia fuera, y hacia arriba, en [-1, 1]. */
function softRect(q: number, Q: number, e = 3.2): [number, number] {
  const ph = (q / Q) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph);
  return [Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)];
}

/** Gira los triángulos para que miren hacia fuera de `ctr` (se mira el primero). */
function faceOut(verts: { p: T.Vector3 }[], tri: number[], from: number, ctr: T.Vector3, probe = from) {
  const A = verts[tri[probe]!]!.p, B = verts[tri[probe + 1]!]!.p, C = verts[tri[probe + 2]!]!.p;
  const fn = B.clone().sub(A).cross(C.clone().sub(A));
  if (fn.dot(A.clone().add(B).add(C).multiplyScalar(1 / 3).sub(ctr)) >= 0) return;
  for (let q = from; q < tri.length; q += 3) { const x = tri[q + 1]!; tri[q + 1] = tri[q + 2]!; tri[q + 2] = x; }
}

/**
 * Bufanda de punto enrollada: dos vueltas planas y blandas (la de arriba monta sobre la de abajo y se ciñe al
 * cuello), un nudo delante a un lado y dos caídas de distinto largo que bajan pegadas al pecho, con flecos.
 */
export function scarf(body: BodyIndex, o: { outer: boolean; under?: T.BufferGeometry[]; inside?: T.BufferGeometry[]; /** grosor del punto (1 = el de siempre) */ bulk?: number }): { wraps: T.BufferGeometry; ends: T.BufferGeometry } {
  const m = body.marks;
  // superficie de lo que va debajo (abrigo, jersey): radio máximo por ángulo y altura, alrededor del cuello
  const UB = 72, UY0 = m.neckY - 0.42, UY1 = m.neckY + 0.04, UYS = 0.006, UNY = Math.ceil((UY1 - UY0) / UYS) + 1;
  const under = new Float32Array(UB * UNY).fill(-1);
  let ucx = 0, ucz = 0;
  const wOf = (pairs: [string, number][]) => {
    const w = new Float32Array(body.J);
    for (const [b, x] of pairs) { const j = jointIndex(body.jointNames, b); if (j >= 0) w[j] = x; }
    return w;
  };
  const SEG = 128, Q = 22;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const tri: number[] = [];
  const yLow = m.neckY - 0.06, yHigh = m.neckY - 0.016;
  const pLow = radialProfile(body, m.neckY - 0.03, 0.012, 0.095), pHigh = radialProfile(body, yHigh, 0.014, 0.1, { x: pLow.cx, z: pLow.cz });
  const pTop = radialProfile(body, m.neckY + 0.02, 0.012, 0.11, { x: pHigh.cx, z: pHigh.cz });
  ucx = pLow.cx; ucz = pLow.cz;
  for (const g of o.under ?? []) {
    const B = g.attributes.bind as T.BufferAttribute | undefined;
    if (!B) continue;
    for (let i = 0; i < B.count; i++) {
      const y = B.getY(i);
      if (y < UY0 - UYS || y > UY1 + UYS) continue;
      const dx = B.getX(i) - ucx, dz = B.getZ(i) - ucz, r = Math.hypot(dx, dz);
      if (r > 0.22) continue;
      const k = ((Math.round((Math.atan2(dx, dz) / (Math.PI * 2)) * UB) % UB) + UB) % UB;
      const j = Math.round((y - UY0) / UYS);
      for (const jj of [j - 1, j, j + 1]) if (jj >= 0 && jj < UNY && r > under[jj * UB + k]!) under[jj * UB + k] = r;
    }
  }
  // huecos entre ángulos: el máximo de los vecinos cercanos
  {
    const src = under.slice();
    for (let j = 0; j < UNY; j++) for (let k = 0; k < UB; k++) {
      let v = src[j * UB + k]!;
      for (let d = 1; d <= 2; d++) v = Math.max(v, src[j * UB + (k + d) % UB]!, src[j * UB + (k - d + UB) % UB]!);
      under[j * UB + k] = v;
    }
  }
  // y del techo de lo de debajo por columna (x, z): sobre los hombros la superficie es casi horizontal
  const HG = 0.006, HN = 90, H = new Float32Array(HN * HN).fill(-Infinity);
  for (const g of o.under ?? []) {
    const B = g.attributes.bind as T.BufferAttribute | undefined;
    if (!B) continue;
    for (let i = 0; i < B.count; i++) {
      const y = B.getY(i);
      if (y < m.neckY - 0.2 || y > m.neckY + 0.06) continue;
      const gx = Math.round((B.getX(i) - ucx) / HG) + HN / 2, gz = Math.round((B.getZ(i) - ucz) / HG) + HN / 2;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const xx = gx + dx, zz = gz + dz;
        if (xx >= 0 && zz >= 0 && xx < HN && zz < HN && y > H[zz * HN + xx]!) H[zz * HN + xx] = y;
      }
    }
  }
  const hAt = (x: number, z: number) => {
    const gx = Math.round((x - ucx) / HG) + HN / 2, gz = Math.round((z - ucz) / HG) + HN / 2;
    return gx >= 0 && gz >= 0 && gx < HN && gz < HN ? H[gz * HN + gx]! : -Infinity;
  };
  // cuello alzado del abrigo: la bufanda va por dentro de él (radio mínimo de la tela del cuello)
  const cap = new Float32Array(UB * UNY).fill(Infinity);
  for (const g of o.inside ?? []) {
    const B = g.attributes.bind as T.BufferAttribute | undefined;
    if (!B) continue;
    for (let i = 0; i < B.count; i++) {
      const y = B.getY(i);
      if (y < UY0 || y > UY1) continue;
      const dx = B.getX(i) - ucx, dz = B.getZ(i) - ucz, r = Math.hypot(dx, dz);
      const k = ((Math.round((Math.atan2(dx, dz) / (Math.PI * 2)) * UB) % UB) + UB) % UB;
      const j = Math.round((y - UY0) / UYS);
      for (const jj of [j - 1, j, j + 1]) for (const kk of [k - 1, k, k + 1]) {
        const id = jj * UB + ((kk + UB) % UB);
        if (jj >= 0 && jj < UNY && r < cap[id]!) cap[id] = r;
      }
    }
  }
  const capAt = (x: number, y: number, z: number) => {
    const dx = x - ucx, dz = z - ucz;
    const k = ((Math.round((Math.atan2(dx, dz) / (Math.PI * 2)) * UB) % UB) + UB) % UB;
    const j = Math.min(UNY - 1, Math.max(0, Math.round((y - UY0) / UYS)));
    return cap[j * UB + k]!;
  };
  const uAt = (x: number, y: number, z: number) => {
    const dx = x - ucx, dz = z - ucz;
    const f = ((Math.atan2(dx, dz) / (Math.PI * 2)) * UB + UB) % UB, k0 = Math.floor(f), a = f - k0;
    const fy = Math.min(UNY - 1, Math.max(0, (y - UY0) / UYS)), j0 = Math.floor(fy), b = fy - j0, j1 = Math.min(UNY - 1, j0 + 1);
    const g = (j: number, k: number) => under[j * UB + (k % UB)]!;
    const v00 = g(j0, k0), v01 = g(j0, k0 + 1), v10 = g(j1, k0), v11 = g(j1, k0 + 1);
    if (Math.min(v00, v01, v10, v11) < 0) return Math.max(v00, v01, v10, v11);
    return (v00 * (1 - a) + v01 * a) * (1 - b) + (v10 * (1 - a) + v11 * a) * b;
  };
  const easeLow = o.outer ? 0.034 : 0.014, easeHigh = o.outer ? 0.016 : 0.006;
  // tela de punto gruesa: vueltas con cuerpo (no una cinta plana)
  const bk = o.bulk ?? 1;
  const tL = 0.018 * bk, tH = 0.016 * bk, hL = 0.034 * (0.6 + 0.4 * bk), hH = 0.032 * (0.6 + 0.4 * bk);
  const lowR = new Float32Array(SEG);
  type Wrap = { y: number; h: number; t: number; drop: number; tilt: number; flare: number; tuck: (k: number) => number; r0: (k: number, th: number) => number; prof: typeof pLow; phase: number; w: Float32Array; rest?: boolean };
  const lift = new Float32Array(SEG);
  const wrap = (W: Wrap) => {
    const base = verts.length;
    if (W.rest && o.under?.length) {
      // la vuelta se apoya encima del hombro (o del abrigo) en vez de atravesarlo: sube hasta donde la
      // superficie de debajo alcanza su canto interior
      for (let k = 0; k < SEG; k++) {
        const th = (k / SEG) * Math.PI * 2, front = Math.max(0, Math.cos(th));
        const cy = W.y - W.drop * front * front, hh = W.h * (1 - 0.22 * Math.sin(th) ** 2), ri = W.r0(k, th) - W.t;
        // el canto de abajo (por dentro y por fuera, con su vuelo) queda encima del techo de lo de debajo
        let up = 0;
        for (const rr of [ri, ri + W.t, ri + 2 * W.t + W.flare]) {
          const top = hAt(W.prof.cx + Math.sin(th) * rr, W.prof.cz + Math.cos(th) * rr);
          if (top > -Infinity) up = Math.max(up, top + 0.004 - (cy - hh));
        }
        lift[k] = Math.min(0.06, up);
      }
      for (let it = 0; it < 8; it++) { const s0 = lift.slice(); for (let k = 0; k < SEG; k++) lift[k] = (s0[(k + SEG - 1) % SEG]! + 2 * s0[k]! + s0[(k + 1) % SEG]!) / 4; }
    }
    for (let k = 0; k < SEG; k++) {
      const th = (k / SEG) * Math.PI * 2;
      const front = Math.max(0, Math.cos(th));
      // pliegues suaves de la tela a lo largo de la vuelta
      const wave = Math.sin(3 * th + W.phase) * 0.55 + Math.sin(7 * th + W.phase * 2.3) * 0.25;
      // a los lados, sobre el hombro, la tela se pliega y la vuelta queda más estrecha
      const hh = W.h * (1 + 0.08 * wave) * (W.rest ? 1 - 0.22 * Math.sin(th) ** 2 : 1);
      let cy = W.y - W.drop * front * front + W.tilt * Math.cos(th) + 0.003 * wave;
      const r0 = W.r0(k, th);
      cy += W.rest ? lift[k]! : lift[k]! * 0.75;
      const rad = new T.Vector3(Math.sin(th), 0, Math.cos(th));
      const ctr = new T.Vector3(W.prof.cx, cy, W.prof.cz).addScaledVector(rad, r0);
      const tk = W.tuck(k);
      for (let q = 0; q < Q; q++) {
        const [a, b] = softRect(q, Q, 2.3);
        // canto de abajo hacia fuera (se apoya en la vuelta o el hombro), canto de arriba hacia el cuello
        const out = a * W.t * (1 + 0.22 * wave) + W.flare * Math.max(0, -b) ** 1.5 - tk * Math.max(0, b) ** 1.5;
        verts.push({ p: ctr.clone().addScaledVector(rad, out).add(new T.Vector3(0, b * hh, 0)), w: W.w });
      }
    }
    // nada de lo de debajo asoma: cada punto queda por fuera de su superficie (más su grosor hacia dentro)
    if (o.under?.length) {
      const push = new Float32Array(SEG * Q);
      for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) {
        const v = verts[base + k * Q + q]!.p;
        const ru = uAt(v.x, v.y, v.z);
        if (ru < 0) continue;
        const [a] = softRect(q, Q);
        const r = Math.hypot(v.x - ucx, v.z - ucz), need = ru + 0.004 + (a + 1) * W.t - r;
        if (need <= 0) continue;
        push[k * Q + q] = Math.min(0.03, need);
      }
      // suave a lo largo y alrededor del perfil, sin bajar del mínimo necesario
      for (let it = 0; it < 4; it++) {
        const src = push.slice();
        for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) {
          const nb = (src[((k + 1) % SEG) * Q + q]! + src[((k + SEG - 1) % SEG) * Q + q]! + src[k * Q + (q + 1) % Q]! + src[k * Q + (q + Q - 1) % Q]!) / 4;
          push[k * Q + q] = Math.max(src[k * Q + q]!, nb * 0.9);
        }
      }
      const need0 = push.slice();
      // por dentro del cuello alzado: lo que lo pasaría se recoge (sin meterse en lo de debajo)
      if (o.inside?.length) for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) {
        const v = verts[base + k * Q + q]!.p;
        const cp = capAt(v.x, v.y, v.z);
        if (cp === Infinity) continue;
        const [a] = softRect(q, Q);
        const r = Math.hypot(v.x - ucx, v.z - ucz) + push[k * Q + q]!;
        const over = r - (cp - 0.004 - (1 - a) * W.t * 0.8);
        if (over > 0) push[k * Q + q] = push[k * Q + q]! - Math.min(0.035, over);
      }
      for (let it = 0; it < 3; it++) {
        const src = push.slice();
        for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) push[k * Q + q] = Math.max(need0[k * Q + q]!, (src[k * Q + q]! * 2 + src[((k + 1) % SEG) * Q + q]! + src[((k + SEG - 1) % SEG) * Q + q]!) / 4);
      }
      for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) {
        const v = verts[base + k * Q + q]!.p;
        const dx = v.x - ucx, dz = v.z - ucz, r = Math.hypot(dx, dz) || 1;
        const pp = push[k * Q + q]!;
        v.x += (dx / r) * pp; v.z += (dz / r) * pp;
      }
    }
    const from = tri.length;
    for (let k = 0; k < SEG; k++) for (let q = 0; q < Q; q++) {
      const a = base + k * Q + q, a2 = base + k * Q + ((q + 1) % Q);
      const c = base + ((k + 1) % SEG) * Q + q, d = base + ((k + 1) % SEG) * Q + ((q + 1) % Q);
      tri.push(a, c, a2, a2, c, d);
    }
    const th0 = 0, r00 = W.r0(0, th0);
    faceOut(verts, tri, from, new T.Vector3(W.prof.cx, W.y, W.prof.cz + r00));
  };
  // vuelta de abajo: cae un poco delante y se apoya en los hombros
  wrap({ y: yLow, h: hL, t: tL, drop: 0.018, tilt: 0, flare: 0.012, tuck: () => 0.004, prof: pLow, phase: 0.4, rest: true, w: wOf([['Spine2', 0.6], ['Neck', 0.4]]),
    r0: (k, th) => { const r = pLow.r(th) + easeLow + tL; lowR[k] = r; return r; } });
  // vuelta de arriba: su canto de abajo monta por fuera de la de abajo; el de arriba se ciñe al cuello
  wrap({ y: yHigh, h: hH, t: tH, drop: 0.008, tilt: 0.005, flare: 0.01, prof: pHigh, phase: 2.1, w: wOf([['Spine2', 0.3], ['Neck', 0.7]]),
    r0: (k, th) => Math.max(pHigh.r(th) + easeHigh + tH, lowR[k]! + (pLow.cx - pHigh.cx) * Math.sin(th) + (pLow.cz - pHigh.cz) * Math.cos(th) + tL * 0.7 + tH * 0.4 - 0.01),
    tuck: (k) => {
      const th = (k / SEG) * Math.PI * 2;
      const r0 = Math.max(pHigh.r(th) + easeHigh + tH, lowR[k]! + tL * 0.7 + tH * 0.4 - 0.01);
      return Math.max(0, Math.min(0.03, r0 - tH - (pTop.r(th) + 0.007)));
    } });
  const wraps = emit(body, verts, tri, new Float32Array(verts.length).fill(1));
  // con la bufanda puesta, el cuello alzado del abrigo no se dibuja (queda debajo de las vueltas)
  wraps.userData.hidesCollar = true;

  // ── nudo y caídas (rígidas al pecho) ──
  const ev: { p: T.Vector3; w: Float32Array }[] = [];
  const et: number[] = [];
  const wE = wOf([['Spine2', 1]]);
  const clear = o.outer ? 0.043 : 0.022;
  const zAt = (x: number, y: number) => {
    const e = section(body, y, 0.02, false);
    const u = Math.min(0.95, Math.abs(x - e.cx) / e.rx);
    const zb = e.cz + e.rz * Math.sqrt(1 - u * u) + clear;
    // por fuera de lo de debajo (la solapa del abrigo, el jersey)
    let zu = -Infinity;
    for (let it = 0, z = zb; it < 3; it++) {
      const ru = uAt(x, y, z);
      if (ru < 0) break;
      const dx = x - ucx;
      z = ucz + Math.sqrt(Math.max(0, ru * ru - dx * dx));
      zu = z + 0.004;
    }
    return Math.max(zb - clear + 0.012, zu === -Infinity ? zb : zu + 0.006);
  };
  // delante de las vueltas, donde está el nudo
  let zKnot = -Infinity; // (se reasigna abajo)
  for (const v of verts) if (Math.abs(v.p.x - 0.03) < 0.02 && v.p.y > m.neckY - 0.09 && v.p.y < m.neckY - 0.01 && v.p.z > zKnot) zKnot = v.p.z;
  zKnot += 0.004;
  const ribbon = (x0: number, y0: number, y1: number, dz: number, hw: number, ht: number, sway: number, phase: number, fringe: boolean) => {
    const N = 44, RQ = 18;
    const base = ev.length;
    const P: T.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, y = y0 + (y1 - y0) * s;
      const x = x0 + sway * Math.sin(s * 2.2 + phase) * s + 0.012 * s;
      const z = Math.max(zKnot - 0.012 * s * 4, zAt(x, y)) * Math.min(1, s * 5) + zKnot * Math.max(0, 1 - s * 5) + dz;
      P.push(new T.Vector3(x, y, z));
    }
    // suavizado del recorrido
    for (let it = 0; it < 6; it++) for (let i = 1; i < N; i++) P[i]!.lerp(P[i - 1]!.clone().add(P[i + 1]!).multiplyScalar(0.5), 0.5);
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const tg = P[Math.min(N, i + 1)]!.clone().sub(P[Math.max(0, i - 1)]!).normalize();
      // la tela mira hacia delante, con un leve giro a lo largo
      const tw = 0.25 * Math.sin(s * 3.1 + phase);
      const side = new T.Vector3(Math.cos(tw), 0, Math.sin(tw)).addScaledVector(tg, -new T.Vector3(Math.cos(tw), 0, Math.sin(tw)).dot(tg)).normalize();
      const nrm = side.clone().cross(tg).normalize();
      if (nrm.z < 0) nrm.negate();
      const w = hw * (0.82 + 0.18 * Math.min(1, s * 4)) * (1 + 0.05 * Math.sin(s * 9 + phase));
      for (let q = 0; q < RQ; q++) {
        const [a, b] = softRect(q, RQ, 2.4);
        // la cara de delante abombada (punto grueso), la de atrás casi plana sobre el pecho; pliegues a lo largo
        const bulge = (a > 0 ? 1 + 0.55 * (1 - Math.abs(b) ** 2) : 0.8) * (1 + 0.18 * Math.sin(s * 17 + phase * 3) * Math.sin(b * 2.4 + s * 5));
        ev.push({ p: P[i]!.clone().addScaledVector(side, b * w).addScaledVector(nrm, a * ht * bulge), w: wE });
      }
    }
    const from = et.length;
    for (let i = 0; i < N; i++) for (let q = 0; q < RQ; q++) {
      const a = base + i * RQ + q, a2 = base + i * RQ + ((q + 1) % RQ), c = a + RQ, d = a2 + RQ;
      et.push(a, c, a2, a2, c, d);
    }
    faceOut(ev, et, from, P[0]!.clone().addScaledVector(new T.Vector3(0, 0, -1), 0.0001).add(new T.Vector3(0, 0, 0)));
    // tapa de abajo
    const bc = ev.length; ev.push({ p: P[N]!.clone(), w: wE });
    const last = base + N * RQ;
    const capFrom = et.length;
    for (let q = 0; q < RQ; q++) et.push(bc, last + q, last + ((q + 1) % RQ));
    faceOut(ev, et, capFrom, P[N]!.clone().add(P[N - 1]!.clone().sub(P[N]!).normalize().multiplyScalar(0.01)));
    if (!fringe) return;
    // flecos: hebras cortas bajo la tapa
    const tg = P[N]!.clone().sub(P[N - 1]!).normalize();
    const side = new T.Vector3(1, 0, 0).addScaledVector(tg, -tg.x).normalize();
    const F = 11;
    for (let f = 0; f < F; f++) {
      const u = (f / (F - 1)) * 2 - 1;
      const len = 0.03 + 0.008 * Math.sin(f * 2.7 + phase);
      const st = P[N]!.clone().addScaledVector(side, u * hw * 0.82);
      const pts = [st, st.clone().addScaledVector(tg, len * 0.5).add(new T.Vector3(0.002 * Math.sin(f), 0, 0.002)), st.clone().addScaledVector(tg, len).add(new T.Vector3(0.004 * Math.sin(f * 1.7), 0, 0.003))];
      const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 6, 0.0026, 5, false);
      const gp = g.attributes.position as T.BufferAttribute;
      const off = ev.length;
      for (let i = 0; i < gp.count; i++) ev.push({ p: new T.Vector3().fromBufferAttribute(gp, i), w: wE });
      const gi = g.index!;
      for (let i = 0; i < gi.count; i++) et.push(off + gi.getX(i));
      g.dispose();
    }
  };
  // las caídas salen de debajo de la vuelta de arriba (el arranque queda escondido dentro)
  zKnot -= 0.016;
  const x0 = 0.026;
  ribbon(x0 + 0.03, m.neckY - 0.03, m.neckY - 0.3, -0.008, 0.031, 0.0125 * bk, 0.012, 1.3, true);
  ribbon(x0, m.neckY - 0.025, m.neckY - 0.37, 0, 0.033, 0.0135 * bk, 0.008, 0.2, true);
  const ends = emit(body, ev, et, new Float32Array(ev.length).fill(1));
  return { wraps, ends };
}

// ───────────────────────────── mitones ─────────────────────────────

/**
 * Mitón de punto de una mano: una bolsa para los cuatro dedos juntos (sigue el ancho y el grosor de la mano a lo
 * largo, con la punta redondeada), el pulgar aparte y un puño de canalé que entra bajo la manga. Lo tapado del
 * cuerpo se oculta.
 */
export function mitten(body: BodyIndex, side: 'L' | 'R', o: { off: number; cuffLen: number }): T.BufferGeometry | null {
  const J = body.J;
  const jn = (s: string) => jointIndex(body.jointNames, `${side}_${s}`);
  const jH = jn('Hand'), jT = jn('Finger0'), jF = [1, 2, 3, 4].map((k) => jn(`Finger${k}`));
  const chain = new Set([jn('UpperArm'), jn('Forearm'), jH, jT, ...jF].filter((j) => j >= 0));
  if (jH < 0) return null;
  const P = (i: number) => new T.Vector3(body.pos[i * 3]!, body.pos[i * 3 + 1]!, body.pos[i * 3 + 2]!);
  const W = (i: number, j: number) => (j >= 0 ? body.w[i * J + j]! : 0);
  const mine: number[] = [];
  for (let i = 0; i < body.n; i++) {
    if (body.armS[i]! < 1.75) continue;
    let s = 0;
    for (const j of chain) s += W(i, j);
    if (s >= 0.5) mine.push(i);
  }
  const thumb = mine.filter((i) => W(i, jT) >= 0.5);
  const hand = mine.filter((i) => W(i, jT) < 0.5 && body.armS[i]! >= 1.97);
  const cuffSrc = mine.filter((i) => body.armS[i]! < 2.02);
  if (hand.length < 20) return null;
  const mean = (ids: number[]) => ids.reduce((a, i) => a.add(P(i)), new T.Vector3()).multiplyScalar(1 / Math.max(1, ids.length));
  const wrist = mean(mine.filter((i) => Math.abs(body.armS[i]! - 2) < 0.025));
  const fing = (k: number) => hand.filter((i) => W(i, jF[k]!) >= 0.5);
  const tipIds = hand.slice().sort((a, b) => body.armS[b]! - body.armS[a]!).slice(0, Math.max(4, Math.round(hand.length * 0.04)));
  const A = mean(tipIds).sub(wrist).normalize();
  const L = mean(fing(0)).sub(mean(fing(3)));
  L.addScaledVector(A, -L.dot(A)).normalize();
  const N = A.clone().cross(L).normalize();
  const loc = (p: T.Vector3) => { const d = p.clone().sub(wrist); return [d.dot(A), d.dot(L), d.dot(N)] as const; };
  const glob = (a: number, l: number, n: number) => wrist.clone().addScaledVector(A, a).addScaledVector(L, l).addScaledVector(N, n);

  // ── bolsa y puño: secciones a lo largo del eje de la mano ──
  const src = [...new Set([...hand, ...cuffSrc])];
  const pts = src.map((i) => ({ i, q: loc(P(i)) }));
  const amax = Math.max(...hand.map((i) => loc(P(i))[0]));
  const a0 = -o.cuffLen;
  const S = 30;
  type Sec = { a: number; lc: number; nc: number; hl: number; hn: number };
  const secs: (Sec | null)[] = [];
  const da = (amax - a0) / (S - 1);
  for (let s = 0; s < S; s++) {
    const a = a0 + s * da;
    let lmin = Infinity, lmax = -Infinity, nmin = Infinity, nmax = -Infinity, c = 0;
    for (const { q } of pts) {
      if (Math.abs(q[0] - a) > da * 0.9) continue;
      lmin = Math.min(lmin, q[1]); lmax = Math.max(lmax, q[1]); nmin = Math.min(nmin, q[2]); nmax = Math.max(nmax, q[2]); c++;
    }
    secs.push(c >= 3 ? { a, lc: (lmin + lmax) / 2, nc: (nmin + nmax) / 2, hl: (lmax - lmin) / 2, hn: (nmax - nmin) / 2 } : null);
  }
  for (let s = 0; s < S; s++) if (!secs[s]) {
    let a = s - 1, b = s + 1;
    while (a >= 0 && !secs[a]) a--;
    while (b < S && !secs[b]) b++;
    const A0 = a >= 0 ? secs[a] : null, B0 = b < S ? secs[b] : null;
    const pick = A0 ?? B0!;
    const t = A0 && B0 ? (s - a) / (b - a) : 0;
    secs[s] = A0 && B0 ? { a: a0 + s * da, lc: A0.lc + (B0.lc - A0.lc) * t, nc: A0.nc + (B0.nc - A0.nc) * t, hl: A0.hl + (B0.hl - A0.hl) * t, hn: A0.hn + (B0.hn - A0.hn) * t } : { ...pick, a: a0 + s * da };
  }
  let sec = secs as Sec[];
  // el ancho nunca encoge hacia la punta antes de redondearla (los dedos van juntos dentro)
  const sMid = Math.round(S * 0.55);
  for (let s = sMid + 1; s < S; s++) { sec[s]!.hl = Math.max(sec[s]!.hl, sec[s - 1]!.hl * 0.985); sec[s]!.hn = Math.max(sec[s]!.hn, sec[s - 1]!.hn * 0.97); }
  for (let it = 0; it < 4; it++) sec = sec.map((x, s) => {
    const p = sec[Math.max(0, s - 1)]!, n = sec[Math.min(S - 1, s + 1)]!;
    return { a: x.a, lc: (p.lc + 2 * x.lc + n.lc) / 4, nc: (p.nc + 2 * x.nc + n.nc) / 4, hl: Math.max(x.hl, (p.hl + 2 * x.hl + n.hl) / 4), hn: Math.max(x.hn, (p.hn + 2 * x.hn + n.hn) / 4) };
  });
  const Q = 28;
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  const rings: number[] = [];
  const ringAt = (a: number, lc: number, nc: number, hl: number, hn: number, e: number, puff: number) => {
    rings.push(verts.length);
    for (let q = 0; q < Q; q++) {
      const [x, y] = softRect(q, Q, 2.6);
      verts.push({ p: glob(a, lc + x * hl * puff, nc + y * hn * puff), w: new Float32Array(J) });
      edge.push(e);
    }
  };
  // labio del puño (grosor en la boca) y luego el puño hacia la mano
  const s0 = sec[0]!;
  ringAt(a0 + 0.003, s0.lc, s0.nc, s0.hl + o.off * 0.6, s0.hn + o.off * 0.6, 0.0, 1);
  for (let s = 0; s < S; s++) {
    const x = sec[s]!;
    const inCuff = x.a < 0.012;
    // el puño, algo más holgado y recto; la bolsa, mullida
    const off = inCuff ? o.off + 0.003 : o.off + 0.002 * Math.min(1, (x.a - 0.012) / 0.03);
    ringAt(x.a, x.lc, x.nc, x.hl + off, x.hn + off * 0.9, x.a - a0, inCuff ? 1 : 1.03);
  }
  // punta redondeada: la bolsa se cierra en arco (más ancha que gruesa)
  const last = sec[S - 1]!;
  const R = (last.hn + o.off) * 1.25;
  const C = 7;
  for (let k = 1; k <= C; k++) {
    const ph = (k / (C + 1)) * (Math.PI / 2);
    ringAt(last.a + R * Math.sin(ph), last.lc, last.nc, (last.hl + o.off) * Math.cos(ph) ** 0.45, (last.hn + o.off * 0.9) * Math.cos(ph), last.a - a0 + 0.01, 1.03);
  }
  const pole = verts.length;
  verts.push({ p: glob(last.a + R, last.lc, last.nc), w: new Float32Array(J) }); edge.push(1);
  for (let r = 0; r < rings.length - 1; r++) for (let q = 0; q < Q; q++) {
    const a = rings[r]! + q, b = rings[r]! + (q + 1) % Q, c = rings[r + 1]! + q, d = rings[r + 1]! + (q + 1) % Q;
    tri.push(a, c, b, b, c, d);
  }
  const lr = rings[rings.length - 1]!;
  for (let q = 0; q < Q; q++) tri.push(lr + q, pole, lr + (q + 1) % Q);
  // se mira un triángulo de la bolsa (a media mano) contra el eje de esa sección
  const sm = Math.round(S * 0.7), mid = sec[sm]!;
  faceOut(verts, tri, 0, glob(mid.a, mid.lc, mid.nc), (sm + 1) * Q * 6);
  // la boca del puño: el primer anillo (labio) hacia dentro
  const pouchEnd = verts.length;

  // ── pulgar ──
  if (thumb.length >= 6) {
    const tp = thumb.map((i) => P(i));
    const c0 = tp.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / tp.length);
    // eje principal (iteración de potencia sobre la covarianza)
    let ax = A.clone();
    for (let it = 0; it < 12; it++) {
      const nx = new T.Vector3();
      for (const p of tp) { const d = p.clone().sub(c0); nx.addScaledVector(d, d.dot(ax)); }
      ax = nx.normalize();
    }
    if (ax.dot(c0.clone().sub(wrist)) < 0) ax.negate();
    const v = N.clone().addScaledVector(ax, -N.dot(ax)).normalize(), u = ax.clone().cross(v).normalize();
    const tq = tp.map((p) => { const d = p.clone().sub(c0); return [d.dot(ax), d.dot(u), d.dot(v)] as const; });
    const tmin = Math.min(...tq.map((q) => q[0])), tmax = Math.max(...tq.map((q) => q[0]));
    const TS = 12, base = verts.length;
    const trings: number[] = [];
    const tsec: { t: number; uc: number; vc: number; hu: number; hv: number }[] = [];
    const dt = (tmax - tmin) / (TS - 1);
    for (let s = 0; s < TS; s++) {
      const t = tmin + s * dt;
      let umin = Infinity, umax = -Infinity, vmin = Infinity, vmax = -Infinity, c = 0;
      for (const q of tq) if (Math.abs(q[0] - t) < dt * 1.2) { umin = Math.min(umin, q[1]); umax = Math.max(umax, q[1]); vmin = Math.min(vmin, q[2]); vmax = Math.max(vmax, q[2]); c++; }
      if (c >= 2) tsec.push({ t, uc: (umin + umax) / 2, vc: (vmin + vmax) / 2, hu: (umax - umin) / 2, hv: (vmax - vmin) / 2 });
    }
    if (tsec.length >= 3) {
      for (let it = 0; it < 3; it++) for (let s = 1; s < tsec.length - 1; s++) {
        const a = tsec[s - 1]!, b = tsec[s]!, c = tsec[s + 1]!;
        b.uc = (a.uc + 2 * b.uc + c.uc) / 4; b.vc = (a.vc + 2 * b.vc + c.vc) / 4;
        b.hu = Math.max(b.hu, (a.hu + c.hu) / 2); b.hv = Math.max(b.hv, (a.hv + c.hv) / 2);
      }
      const tg = (t: number, uu: number, vv: number) => c0.clone().addScaledVector(ax, t).addScaledVector(u, uu).addScaledVector(v, vv);
      const TQ = 18, off = o.off * 0.9;
      const tring = (t: number, uc: number, vc: number, hu: number, hv: number) => {
        trings.push(verts.length);
        for (let q = 0; q < TQ; q++) {
          const ph = (q / TQ) * Math.PI * 2;
          verts.push({ p: tg(t, uc + Math.cos(ph) * hu, vc + Math.sin(ph) * hv), w: new Float32Array(J) });
          edge.push(1);
        }
      };
      // la base entra en la bolsa
      const f0 = tsec[0]!;
      tring(f0.t - 0.012, f0.uc, f0.vc, f0.hu + off * 0.8, f0.hv + off * 0.8);
      for (const x of tsec) tring(x.t, x.uc, x.vc, x.hu + off, x.hv + off);
      const tl = tsec[tsec.length - 1]!;
      const TR = Math.min(tl.hu, tl.hv) + off;
      for (let k = 1; k <= 5; k++) {
        const ph = (k / 6) * (Math.PI / 2);
        tring(tl.t + TR * Math.sin(ph), tl.uc, tl.vc, (tl.hu + off) * Math.cos(ph), (tl.hv + off) * Math.cos(ph));
      }
      const tpole = verts.length;
      verts.push({ p: tg(tl.t + TR, tl.uc, tl.vc), w: new Float32Array(J) }); edge.push(1);
      const from = tri.length;
      for (let r = 0; r < trings.length - 1; r++) for (let q = 0; q < TQ; q++) {
        const a = trings[r]! + q, b = trings[r]! + (q + 1) % TQ, c = trings[r + 1]! + q, d = trings[r + 1]! + (q + 1) % TQ;
        tri.push(a, c, b, b, c, d);
      }
      const ltr = trings[trings.length - 1]!;
      for (let q = 0; q < TQ; q++) tri.push(ltr + q, tpole, ltr + (q + 1) % TQ);
      const tm = tsec[Math.floor(tsec.length / 2)]!;
      faceOut(verts, tri, from, tg(tm.t, tm.uc, tm.vc));
      void base;
    }
  }

  // ── pesos: los del cuerpo más cercano; en la bolsa, los dedos repartidos por igual (se mueven juntos) ──
  const near = (p: T.Vector3, ids: number[]) => {
    let best = ids[0]!, bd = Infinity;
    for (const i of ids) { const d = (body.pos[i * 3]! - p.x) ** 2 + (body.pos[i * 3 + 1]! - p.y) ** 2 + (body.pos[i * 3 + 2]! - p.z) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  for (let k = 0; k < verts.length; k++) {
    const v = verts[k]!;
    const i = near(v.p, k < pouchEnd ? src : thumb.length ? thumb : src);
    for (let j = 0; j < J; j++) v.w[j] = W(i, j);
    if (k < pouchEnd) {
      let f = 0;
      for (const j of jF) if (j >= 0) { f += v.w[j]!; v.w[j] = 0; }
      const live = jF.filter((j) => j >= 0);
      for (const j of live) v.w[j] = f / live.length;
      if (W(i, jT) > 0) { v.w[jH] = v.w[jH]! + v.w[jT]!; v.w[jT] = 0; }
    }
  }
  const g = emit(body, verts, tri, Float32Array.from(edge));
  // tapa la mano entera y la muñeca dentro del puño
  const cover: number[] = [];
  for (const i of mine) if (body.armS[i]! >= 1.97 || loc(P(i))[0] > a0 + 0.008) cover.push(i);
  g.userData.cover = Uint32Array.from(cover);
  return g;
}

// ───────────────────────────── capas: lo de encima siempre por fuera ─────────────────────────────

const bodyGrid = new WeakMap<BodyIndex, Map<string, number[]>>();
const CELL = 0.035;
const ck = (x: number, y: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
function gridOf(pos: ArrayLike<number>, n: number) {
  const m = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const k = ck(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
    let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(i);
  }
  return m;
}
function near(grid: Map<string, number[]>, x: number, y: number, z: number, f: (i: number) => void) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const l = grid.get(`${cx + a},${cy + b},${cz + c}`);
    if (l) for (const i of l) f(i);
  }
}

/**
 * Empuja hacia fuera una prenda (abrigo, chaqueta, pantalón sobre la bota) donde la de debajo se le acercaría a menos
 * de `margin`: en cada punto se mira hacia fuera del cuerpo (normal de la piel más cercana) y se separa lo justo; el
 * empuje se suaviza para que no salgan bultos. La capa interior de la tela conserva su grosor.
 */
export function clearOver(body: BodyIndex, g: T.BufferGeometry, under: T.BufferGeometry[], o: { margin: number; thick?: number; max?: number; lateral?: number; edgeFade?: number; fadeAbove?: number }): T.BufferGeometry {
  const bind = g.getAttribute('bind') as T.BufferAttribute | undefined;
  if (!bind || !under.length) return g;
  const n = bind.count, thick = o.thick ?? 0.004, max = o.max ?? 0.03, lat = o.lateral ?? 0.014;
  let bg = bodyGrid.get(body);
  if (!bg) { bg = gridOf(body.pos, body.n); bodyGrid.set(body, bg); }
  // lo de debajo, todo junto
  const up: number[] = [];
  for (const u of under) {
    const a = (u.getAttribute('bind') ?? u.getAttribute('position')) as T.BufferAttribute | undefined;
    if (a) for (let i = 0; i < a.count; i++) up.push(a.getX(i), a.getY(i), a.getZ(i));
  }
  const un = up.length / 3;
  if (!un) return g;
  const ug = gridOf(up, un);
  // normales de la propia prenda (en reposo), para saber qué vértices son la cara interior
  const idx = g.getIndex();
  const vn = new Float32Array(n * 3);
  const P = bind.array as Float32Array;
  const tc = idx ? idx.count / 3 : n / 3;
  const I = (t: number) => (idx ? idx.getX(t) : t);
  const nb: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  for (let t = 0; t < tc; t++) {
    const a = I(t * 3), b = I(t * 3 + 1), c = I(t * 3 + 2);
    v1.set(P[b * 3]! - P[a * 3]!, P[b * 3 + 1]! - P[a * 3 + 1]!, P[b * 3 + 2]! - P[a * 3 + 2]!);
    v2.set(P[c * 3]! - P[a * 3]!, P[c * 3 + 1]! - P[a * 3 + 1]!, P[c * 3 + 2]! - P[a * 3 + 2]!);
    v1.cross(v2);
    for (const k of [a, b, c]) { vn[k * 3] += v1.x; vn[k * 3 + 1] += v1.y; vn[k * 3 + 2] += v1.z; }
    nb[a]!.add(b).add(c); nb[b]!.add(a).add(c); nb[c]!.add(a).add(b);
  }
  const dir = new Float32Array(n * 3);
  const push = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!;
    let bi = -1, bd = Infinity;
    near(bg, x, y, z, (j) => { const d = (body.pos[j * 3]! - x) ** 2 + (body.pos[j * 3 + 1]! - y) ** 2 + (body.pos[j * 3 + 2]! - z) ** 2; if (d < bd) { bd = d; bi = j; } });
    if (bi < 0) continue;
    const nx = body.nrm[bi * 3]!, ny = body.nrm[bi * 3 + 1]!, nz = body.nrm[bi * 3 + 2]!;
    dir[i * 3] = nx; dir[i * 3 + 1] = ny; dir[i * 3 + 2] = nz;
    const inner = vn[i * 3]! * nx + vn[i * 3 + 1]! * ny + vn[i * 3 + 2]! * nz < 0;
    const mg = inner ? o.margin - thick : o.margin;
    let p = 0;
    near(ug, x, y, z, (j) => {
      const dx = up[j * 3]! - x, dy = up[j * 3 + 1]! - y, dz = up[j * 3 + 2]! - z;
      const along = dx * nx + dy * ny + dz * nz;
      const need = along + mg;
      if (need <= p || need > max) return;
      const l2 = dx * dx + dy * dy + dz * dz - along * along;
      if (l2 < lat * lat) p = need;
    });
    push[i] = p;
  }
  // suavizado: el empuje se reparte a los vecinos (nunca baja), así la tela se abomba en vez de hacer un escalón
  for (let pass = 0; pass < 8; pass++) {
    const c = push.slice();
    for (let i = 0; i < n; i++) {
      let s = 0, k = 0;
      for (const j of nb[i]!) { s += c[j]!; k++; }
      if (k) push[i] = Math.max(c[i]!, 0.45 * c[i]! + 0.55 * (s / k));
    }
  }
  // junto al borde (bajo, puños) no se empuja: ahí la tela cae libre y otra pieza la tapa; si no, el bajo salía mellado
  const ed = g.getAttribute('edge') as T.BufferAttribute | undefined;
  if (o.edgeFade && ed) for (let i = 0; i < n; i++) {
    if (o.fadeAbove !== undefined && P[i * 3 + 1]! < o.fadeAbove) continue;
    const f = Math.min(1, Math.max(0, (ed.getX(i) - 0.012) / o.edgeFade));
    push[i] = push[i]! * f * f * (3 - 2 * f);
  }
  // el bajo guardado (para la falda del abrigo) se mueve con la tela
  const loops = g.userData.loops as { p: T.Vector3[] }[] | undefined;
  if (loops?.length) {
    const vg = gridOf(P, n);
    for (const l of loops) for (const q of l.p) {
      let bi = -1, bd = 1e-8;
      near(vg, q.x, q.y, q.z, (j) => { const d = (P[j * 3]! - q.x) ** 2 + (P[j * 3 + 1]! - q.y) ** 2 + (P[j * 3 + 2]! - q.z) ** 2; if (d < bd) { bd = d; bi = j; } });
      if (bi >= 0) q.set(q.x + dir[bi * 3]! * push[bi]!, q.y + dir[bi * 3 + 1]! * push[bi]!, q.z + dir[bi * 3 + 2]! * push[bi]!);
    }
  }
  const pos = g.getAttribute('position') as T.BufferAttribute;
  for (let i = 0; i < n; i++) {
    if (push[i]! < 1e-5) continue;
    v1.set(P[i * 3]! + dir[i * 3]! * push[i]!, P[i * 3 + 1]! + dir[i * 3 + 1]! * push[i]!, P[i * 3 + 2]! + dir[i * 3 + 2]! * push[i]!);
    bind.setXYZ(i, v1.x, v1.y, v1.z);
    v1.applyMatrix4(body.toRaw);
    pos.setXYZ(i, v1.x, v1.y, v1.z);
  }
  bind.needsUpdate = true; pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Alisa la franja junto al borde de una prenda por debajo de `maxY` (el bajo de un abrigo que luego tapa su falda):
 * promedia cada vértice con sus vecinos para quitar arrugas y triángulos vueltos. Las mangas no se tocan.
 */
export function relaxEdge(body: BodyIndex, g: T.BufferGeometry, o: { maxY: number; edge: number; passes?: number }): T.BufferGeometry {
  const bind = g.getAttribute('bind') as T.BufferAttribute | undefined, ed = g.getAttribute('edge') as T.BufferAttribute | undefined;
  const si = g.getAttribute('skinIndex') as T.BufferAttribute | undefined, sw = g.getAttribute('skinWeight') as T.BufferAttribute | undefined;
  if (!bind || !ed) return g;
  const n = bind.count;
  const armJ = new Set(body.jointNames.map((nm, j) => (/Clavicle|UpperArm|Forearm|Hand|Finger/i.test(nm) ? j : -1)).filter((j) => j >= 0));
  const wgt = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (bind.getY(i) > o.maxY + 0.03) continue;
    let aw = 0;
    if (si && sw) for (let c = 0; c < 4; c++) if (armJ.has(si.getComponent(i, c))) aw += sw.getComponent(i, c);
    if (aw > 0.2) continue;
    const fy = Math.min(1, Math.max(0, (o.maxY + 0.03 - bind.getY(i)) / 0.03));
    const fe = Math.min(1, Math.max(0, 1 - ed.getX(i) / o.edge));
    wgt[i] = Math.min(fy, Math.sqrt(fe));
  }
  const idx = g.getIndex();
  const nb: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  const tc = idx ? idx.count / 3 : n / 3;
  const I = (t: number) => (idx ? idx.getX(t) : t);
  for (let t = 0; t < tc; t++) { const a = I(t * 3), b = I(t * 3 + 1), c = I(t * 3 + 2); nb[a]!.add(b).add(c); nb[b]!.add(a).add(c); nb[c]!.add(a).add(b); }
  const P = Float32Array.from(bind.array as Float32Array);
  for (let pass = 0; pass < (o.passes ?? 12); pass++) {
    const C = P.slice();
    for (let i = 0; i < n; i++) {
      const w = wgt[i]!;
      if (!w) continue;
      let x = 0, y = 0, z = 0, k = 0;
      for (const j of nb[i]!) { x += C[j * 3]!; y += C[j * 3 + 1]!; z += C[j * 3 + 2]!; k++; }
      if (!k) continue;
      const a = 0.6 * w;
      P[i * 3] = C[i * 3]! * (1 - a) + (x / k) * a;
      P[i * 3 + 1] = C[i * 3 + 1]! * (1 - a) + (y / k) * a;
      P[i * 3 + 2] = C[i * 3 + 2]! * (1 - a) + (z / k) * a;
    }
  }
  const loops = g.userData.loops as { p: T.Vector3[] }[] | undefined;
  if (loops?.length) {
    const P0 = bind.array as Float32Array, vg = gridOf(P0, n);
    for (const l of loops) for (const q of l.p) {
      let bi = -1, bd = 1e-8;
      near(vg, q.x, q.y, q.z, (jj) => { const d = (P0[jj * 3]! - q.x) ** 2 + (P0[jj * 3 + 1]! - q.y) ** 2 + (P0[jj * 3 + 2]! - q.z) ** 2; if (d < bd) { bd = d; bi = jj; } });
      if (bi >= 0) q.set(P[bi * 3]!, P[bi * 3 + 1]!, P[bi * 3 + 2]!);
    }
  }
  const pos = g.getAttribute('position') as T.BufferAttribute;
  for (let i = 0; i < n; i++) {
    if (!wgt[i]) continue;
    v1.set(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!);
    bind.setXYZ(i, v1.x, v1.y, v1.z);
    v1.applyMatrix4(body.toRaw);
    pos.setXYZ(i, v1.x, v1.y, v1.z);
  }
  bind.needsUpdate = true; pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Lo que una prenda de encima tapa del todo no se dibuja: devuelve una copia de `g` (mismos atributos) sin los
 * triángulos que quedan bajo `over` lejos de sus aberturas. Así una camiseta bajo un abrigo no puede asomar en las
 * axilas al bajar los brazos; el cuello y los puños, que sí se ven, se quedan.
 */
export function trimHidden(body: BodyIndex, g: T.BufferGeometry, over: T.BufferGeometry[], o: { reach?: number; lateral?: number; edgeKeep?: number } = {}): T.BufferGeometry {
  const bind = g.getAttribute('bind') as T.BufferAttribute | undefined, idx = g.getIndex();
  if (!bind || !idx || !over.length) return g;
  const reach = o.reach ?? 0.06, lat = o.lateral ?? 0.02, keep = o.edgeKeep ?? 0.05;
  let bg = bodyGrid.get(body);
  if (!bg) { bg = gridOf(body.pos, body.n); bodyGrid.set(body, bg); }
  const up: number[] = [], ue: number[] = [];
  for (const u of over) {
    const a = u.getAttribute('bind') as T.BufferAttribute | undefined, e = u.getAttribute('edge') as T.BufferAttribute | undefined;
    if (a) for (let i = 0; i < a.count; i++) { up.push(a.getX(i), a.getY(i), a.getZ(i)); ue.push(e ? e.getX(i) : 1); }
  }
  const ug = gridOf(up, up.length / 3);
  const n = bind.count;
  const hid = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = bind.getX(i), y = bind.getY(i), z = bind.getZ(i);
    let bi = -1, bd = Infinity;
    near(bg, x, y, z, (j) => { const d = (body.pos[j * 3]! - x) ** 2 + (body.pos[j * 3 + 1]! - y) ** 2 + (body.pos[j * 3 + 2]! - z) ** 2; if (d < bd) { bd = d; bi = j; } });
    if (bi < 0) continue;
    const nx = body.nrm[bi * 3]!, ny = body.nrm[bi * 3 + 1]!, nz = body.nrm[bi * 3 + 2]!;
    // tapado: hay tela de encima justo por fuera, y ninguna de esa tela está cerca de un borde (cuello, puño, bajo)
    let cov = false, open = false;
    near(ug, x, y, z, (j) => {
      if (open) return;
      const dx = up[j * 3]! - x, dy = up[j * 3 + 1]! - y, dz = up[j * 3 + 2]! - z;
      const along = dx * nx + dy * ny + dz * nz;
      if (along < -0.004 || along > reach) return;
      if (dx * dx + dy * dy + dz * dz - along * along > lat * lat) return;
      if (ue[j]! < keep) open = true; else cov = true;
    });
    hid[i] = cov && !open ? 1 : 0;
  }
  const out: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (hid[a] && hid[b] && hid[c]) continue;
    out.push(a, b, c);
  }
  const r = new T.BufferGeometry();
  for (const [k, v] of Object.entries(g.attributes)) r.setAttribute(k, v);
  r.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(out), 1) : new T.BufferAttribute(new Uint16Array(out), 1));
  r.userData = { ...g.userData };
  r.boundingSphere = g.boundingSphere?.clone() ?? null;
  if (!r.boundingSphere) r.computeBoundingSphere();
  return r;
}
