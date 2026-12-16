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
  return { id, n, pos, nrm, w, J, jointNames: names, armS, legS, index, toRaw, toRawN, marks, skinUV };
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
interface WV { p: T.Vector3; n: T.Vector3; w: Float32Array; arm: number; leg: number }

/** Restricción: se conserva donde f(v) ≤ 0. */
export type Constraint = (v: WV) => number;

export interface ShellSpec {
  keep: Constraint[];
  /** Separación del cuerpo (m); puede variar por vértice (acolchado, puños). */
  offset: number | ((v: WV, edge: number) => number);
  /** Grosor del canto en los bordes. */
  thick?: number;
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

/** Cáscara ajustada al cuerpo, con canto. */
export function shell(body: BodyIndex, spec: ShellSpec): T.BufferGeometry | null {
  const work = clip(body, spec.keep);
  if (!work.tri.length) return null;
  const { verts, tri, border, dist } = weld(work);
  const off = (i: number) => (typeof spec.offset === 'number' ? spec.offset : spec.offset(verts[i]!, dist[i]!));
  const out: { p: T.Vector3; w: Float32Array }[] = verts.map((v, i) => ({ p: v.p.clone().addScaledVector(v.n, off(i)), w: v.w }));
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
        out.push({ p: v.p.clone().addScaledVector(v.n, Math.max(0.0005, off(i) - thick)), w: v.w });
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
  return emit(body, out, allTri, Float32Array.from(edge));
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
  // los huecos interiores (entre dos lados) también se rellenan por el máximo con sus vecinos y se suaviza
  let sm = bins;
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
}

export function skirt(body: BodyIndex, s: SkirtSpec): T.BufferGeometry {
  const seg = 56, rings = 14;
  const m = body.marks;
  const jP = jointIndex(body.jointNames, 'Pelvis'), jL = jointIndex(body.jointNames, 'L_Thigh'), jR = jointIndex(body.jointNames, 'R_Thigh');
  const jLC = jointIndex(body.jointNames, 'L_Calf'), jRC = jointIndex(body.jointNames, 'R_Calf');
  const verts: { p: T.Vector3; w: Float32Array }[] = [];
  const edge: number[] = [];
  const tri: number[] = [];
  // radio en cada anillo: lo que haga falta para envolver el cuerpo a esa altura, más holgura y vuelo
  const hip = section(body, Math.min(s.top, m.hipY), 0.03);
  const ell: Ellipse[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = s.top + (s.bottom - s.top) * t;
    const e = section(body, y, 0.025);
    const rx = Math.max(e.rx, hip.rx * (r === 0 ? 1 : 0.98)) + s.ease;
    const rz = Math.max(e.rz, hip.rz * (r === 0 ? 1 : 0.98)) + s.ease;
    const fl = 1 + s.flare * t * t;
    ell.push({ cx: r === 0 ? e.cx : hip.cx, cz: r === 0 ? e.cz : hip.cz, rx: rx * fl, rz: rz * fl });
  }
  // el radio nunca disminuye hacia abajo (la tela cae, no se mete)
  for (let r = 1; r <= rings; r++) { ell[r]!.rx = Math.max(ell[r]!.rx, ell[r - 1]!.rx); ell[r]!.rz = Math.max(ell[r]!.rz, ell[r - 1]!.rz); }
  const folds = s.folds ?? 0.03, fc = s.foldCount ?? 9;
  const open = s.openFront ?? 0;
  const addRing = (r: number, inset: number) => {
    const t = r / rings;
    const e = ell[r]!;
    const y = s.top + (s.bottom - s.top) * t;
    for (let k = 0; k <= seg; k++) {
      // θ = 0 delante (+z); con abertura se reparte el resto del círculo
      const th = open ? open / 2 + (k / seg) * (Math.PI * 2 - open) : (k / seg) * Math.PI * 2;
      const fold = 1 + folds * t * Math.sin(th * fc + t * 1.3);
      const x = e.cx + Math.sin(th) * (e.rx * fold - inset);
      const z = e.cz + Math.cos(th) * (e.rz * fold - inset);
      const w = new Float32Array(body.J);
      // arriba, todo cadera; abajo, se reparte con el muslo del lado (y la pantorrilla en los largos)
      const side = Math.sin(th);
      const legW = Math.min(0.7, Math.max(0, (t - 0.1) * 0.9)) * Math.min(1, Math.abs(side) * 1.6 + 0.35);
      const calfW = y < m.kneeY + 0.05 ? Math.min(0.4, (m.kneeY + 0.05 - y) * 4) * legW : 0;
      const thighW = legW - calfW;
      if (jP >= 0) w[jP] = 1 - legW;
      if (side >= 0) { if (jL >= 0) w[jL] = thighW; if (jLC >= 0) w[jLC] = calfW; } else { if (jR >= 0) w[jR] = thighW; if (jRC >= 0) w[jRC] = calfW; }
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
  return emit(body, verts, tri, Float32Array.from(edge));
}

// ───────────────────────────── utilidades de zona ─────────────────────────────

const y = (v: WV) => v.p.y;
/** Zonas típicas, como restricciones (f ≤ 0 se conserva). */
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
    const front = Math.max(0, v.p.z - m.neckZ);
    const side = Math.max(0, 1 - Math.abs(v.p.x) / width);
    return y(v) - (m.neckY - gap - drop * Math.min(1, front / 0.08) * side);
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
