/**
 * Objetos en la mano: quien "is taking a photo" sostiene una cámara de verdad (cuerpo, lente, flash), quien "is
 * looking at a phone" un celular con pantalla encendida, y las acciones con objeto propio (café, helado, paraguas,
 * libro, globos) llevan el objeto con el brazo puesto por IK sobre la pose de reposo.
 *
 * - Geometrías low-poly fundidas por objeto con colores por vértice y UN material compartido: 1 draw call por
 *   objeto (sin sombra, salvo la tela del paraguas en calidad normal).
 * - Cámara y celular siguen al clip de Rocketbox ("take_picture", "cell_phone_textmessage"): se calibran una vez
 *   por tipo de personaje buscando el fotograma donde la mano está arriba y midiendo dónde deben quedar respecto
 *   del hueso de la mano (entre las dos palmas frente a la cara / sobre la palma mirando a los ojos). Así encajan
 *   en hombres, mujeres y niños sin números a mano.
 * - Café, helado, paraguas, globos y libro: IK analítica de dos huesos (brazo y antebrazo) hacia un punto relativo
 *   al cuello (sigue el balanceo del cuerpo), con la orientación de la mano fijada para que el objeto quede derecho.
 *   Café y helado alternan sostener ↔ llevar a la boca. El IK solo se aplica en los fotogramas en que el mezclador
 *   de animación sí actualizó la pose (lejos se anima a medio ritmo).
 */
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Character } from '@/lib/characters';
import type { Action, Agent } from './crowd';

export type PropKind = 'phone' | 'camera' | 'cup' | 'cone' | 'umbrella' | 'book' | 'balloons';

/** Qué objeto lleva cada acción. */
export const ACTION_PROP: Partial<Record<Action, PropKind>> = {
  phone: 'phone', photo: 'camera', coffee: 'cup', iceCream: 'cone', umbrella: 'umbrella', reading: 'book', balloons: 'balloons',
};

/** Acciones cuyo brazo pone el IK (no se interrumpen con el gesto de celebrar). */
export const IK_ACTIONS = new Set<Action>(['coffee', 'iceCream', 'umbrella', 'reading', 'balloons']);

// ───────────────────────────── geometrías ─────────────────────────────

const col = new T.Color();
/** Pinta una geometría con un color por vértice y la deja en su sitio. */
function part(g: T.BufferGeometry, hex: number, m?: T.Matrix4): T.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  if (geo !== g) g.dispose();
  if (m) geo.applyMatrix4(m);
  col.set(hex).convertSRGBToLinear();
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new T.BufferAttribute(c, 3));
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') geo.deleteAttribute(k);
  return geo;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
function merge(parts: T.BufferGeometry[]): T.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
}

/**
 * Convención: cada objeto se modela con su eje principal en +Y y el punto de agarre en el origen.
 * Cámara y celular: +Z = hacia donde apunta la lente / lado de la pantalla.
 */
function buildGeometries(): Record<PropKind, T.BufferGeometry> {
  const H = Math.PI / 2;
  // celular: cuerpo oscuro con bordes, pantalla clara encendida, cámara trasera
  const phone = merge([
    part(new T.BoxGeometry(0.07, 0.145, 0.009), 0x1d1f24),
    part(new T.BoxGeometry(0.062, 0.128, 0.002), 0x8fd3ff, M(0, 0.002, 0.0048)),
    part(new T.BoxGeometry(0.03, 0.05, 0.0015), 0xe8f6ff, M(-0.008, 0.02, 0.006)),
    part(new T.BoxGeometry(0.066, 0.14, 0.002), 0x3f7fe0, M(0, 0, -0.0048)),
    part(new T.CylinderGeometry(0.007, 0.007, 0.004, 10), 0x0b0b0e, M(0.018, 0.052, -0.006, H)),
  ]);
  // cámara compacta: cuerpo negro con empuñadura, lente al frente (+Z), flash y visor arriba, botón de disparo
  const camera = merge([
    part(new T.BoxGeometry(0.13, 0.08, 0.055), 0x22252b),
    part(new T.BoxGeometry(0.03, 0.074, 0.02), 0x15171b, M(-0.052, -0.002, 0.03)),
    part(new T.CylinderGeometry(0.031, 0.034, 0.045, 18), 0x30343b, M(0.012, -0.004, 0.048, H)),
    part(new T.CylinderGeometry(0.022, 0.022, 0.004, 18), 0x2a4a78, M(0.012, -0.004, 0.071, H)),
    part(new T.BoxGeometry(0.028, 0.014, 0.006), 0xfdfcf0, M(0.042, 0.026, 0.029)),
    part(new T.BoxGeometry(0.034, 0.018, 0.03), 0x22252b, M(0.0, 0.048, -0.004)),
    part(new T.CylinderGeometry(0.008, 0.008, 0.008, 10), 0xc9ccd1, M(-0.044, 0.044, 0)),
    part(new T.BoxGeometry(0.1, 0.06, 0.002), 0x3a6f9c, M(0.004, 0.0, -0.0285)),
  ]);
  // taza de café para llevar: vaso de papel, faja de cartón y tapa
  const cup = merge([
    part(new T.CylinderGeometry(0.041, 0.031, 0.12, 16, 1, true), 0xf4efe6),
    part(new T.CylinderGeometry(0.031, 0.031, 0.004, 16), 0xf4efe6, M(0, -0.06, 0)),
    part(new T.CylinderGeometry(0.039, 0.035, 0.045, 16, 1, true), 0x9b6a3f, M(0, 0.0, 0)),
    part(new T.CylinderGeometry(0.044, 0.044, 0.014, 16), 0x2b2b2e, M(0, 0.066, 0)),
    part(new T.CylinderGeometry(0.03, 0.038, 0.01, 16), 0x2b2b2e, M(0, 0.077, 0)),
  ]);
  // helado: barquillo cuadriculado y dos bolas (fresa y vainilla)
  const cone = merge([
    part(new T.ConeGeometry(0.032, 0.13, 12, 1, true).rotateX(Math.PI), 0xd39a52, M(0, 0.0, 0)),
    part(new T.SphereGeometry(0.036, 14, 10), 0xf6a8c0, M(0, 0.075, 0)),
    part(new T.SphereGeometry(0.03, 14, 10), 0xfdf3d6, M(0.004, 0.118, 0.002)),
  ]);
  // paraguas abierto: mango curvo, varilla y tela de 8 gajos (rojo y blanco), punta
  const canopy = new T.ConeGeometry(0.62, 0.24, 16, 1, true);
  const cc = canopy.toNonIndexed(); canopy.dispose();
  {
    const n = cc.attributes.position.count, c = new Float32Array(n * 3);
    const red = new T.Color(0xd8343c).convertSRGBToLinear(), white = new T.Color(0xf4f1ea).convertSRGBToLinear();
    for (let t = 0; t < n / 3; t++) {
      let ax = 0, az = 0;
      for (let k = 0; k < 3; k++) { ax += cc.attributes.position.getX(t * 3 + k); az += cc.attributes.position.getZ(t * 3 + k); }
      const seg = Math.floor(((Math.atan2(az, ax) + Math.PI) / (Math.PI * 2)) * 8) % 2;
      const cl = seg ? red : white;
      for (let k = 0; k < 3; k++) { c[(t * 3 + k) * 3] = cl.r; c[(t * 3 + k) * 3 + 1] = cl.g; c[(t * 3 + k) * 3 + 2] = cl.b; }
    }
    cc.setAttribute('color', new T.BufferAttribute(c, 3));
    cc.deleteAttribute('uv');
    cc.translate(0, 0.98, 0);
  }
  const umbrella = merge([
    part(new T.TorusGeometry(0.035, 0.009, 6, 10, Math.PI), 0x5a3a22, M(0.035, -0.06, 0, 0, 0, Math.PI)),
    part(new T.CylinderGeometry(0.012, 0.012, 0.12, 8), 0x5a3a22, M(0, 0, 0)),
    part(new T.CylinderGeometry(0.006, 0.006, 1.0, 6), 0x9aa0a8, M(0, 0.55, 0)),
    cc,
    part(new T.CylinderGeometry(0.004, 0.008, 0.08, 6), 0x9aa0a8, M(0, 1.13, 0)),
  ]);
  // libro abierto: tapas (azul), dos bloques de páginas en V suave; +Y = hacia arriba del libro, +Z = hacia el lector
  const book = merge([
    part(new T.BoxGeometry(0.15, 0.21, 0.006), 0x2a4f8a, M(-0.074, 0, -0.012, 0, 0.16, 0)),
    part(new T.BoxGeometry(0.15, 0.21, 0.006), 0x2a4f8a, M(0.074, 0, -0.012, 0, -0.16, 0)),
    part(new T.BoxGeometry(0.14, 0.2, 0.014), 0xf7f3e8, M(-0.07, 0, 0.0, 0, 0.16, 0)),
    part(new T.BoxGeometry(0.14, 0.2, 0.014), 0xf7f3e8, M(0.07, 0, 0.0, 0, -0.16, 0)),
    part(new T.BoxGeometry(0.1, 0.006, 0.002), 0x555b66, M(-0.07, 0.05, 0.009, 0, 0.16, 0)),
    part(new T.BoxGeometry(0.1, 0.006, 0.002), 0x555b66, M(0.07, 0.03, 0.009, 0, -0.16, 0)),
  ]);
  // globos: tres de colores con su nudo y cuerdas que se juntan en la mano
  const tops: [number, number, number, number][] = [[-0.16, 1.05, 0.02, 0xe63946], [0.12, 1.12, -0.04, 0xffc93c], [0.0, 1.28, 0.06, 0x3a86ff]];
  const bal: T.BufferGeometry[] = [];
  for (const [x, y, z, hex] of tops) {
    bal.push(part(new T.SphereGeometry(0.15, 14, 10).scale(1, 1.18, 1), hex, M(x, y, z)));
    bal.push(part(new T.ConeGeometry(0.018, 0.03, 6), hex, M(x, y - 0.18, z)));
    const len = Math.hypot(x, y - 0.19, z);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y - 0.19, z).normalize());
    const m = new T.Matrix4().compose(new T.Vector3(x / 2, (y - 0.19) / 2, z / 2), q, new T.Vector3(1, 1, 1));
    bal.push(part(new T.CylinderGeometry(0.0025, 0.0025, len, 4, 1, true), 0xf2f2f2, m));
  }
  const balloons = merge(bal);
  return { phone, camera, cup, cone, umbrella, book, balloons };
}

// ───────────────────────────── IK de dos huesos ─────────────────────────────

interface Arm { up: T.Object3D; fore: T.Object3D; hand: T.Object3D; l1: number; l2: number }
interface Rig {
  agent: Agent;
  kind: PropKind;
  mesh: T.Mesh;
  arms: { R: Arm | null; L: Arm | null };
  neck: T.Object3D | null;
  head: T.Object3D | null;
  /** Escala del cuerpo (niños más chicos). */
  k: number;
  /** Agarre en la mano (hueso), en el espacio local de la mano. */
  grip: T.Vector3;
  phase: number;
}

const V = () => new T.Vector3();
const vS = V(), vE = V(), vW = V(), vP = V(), vD = V(), vB = V(), vE2 = V(), vTmp = V(), vTmp2 = V();
const qA = new T.Quaternion(), qB = new T.Quaternion(), qC = new T.Quaternion(), qD = new T.Quaternion();
const mA = new T.Matrix4();
const UP = new T.Vector3(0, 1, 0);
/** Vectores de trabajo del IK por fotograma (sin reservar memoria en el bucle). */
const SCR = {
  F: V(), Lf: V(), base: V(), pole: V(), a: V(), b: V(), c: V(), x: V(), y: V(), z: V(), n: V(), bx: V(), by: V(),
  handQ: new T.Quaternion(),
};

function findArm(model: T.Object3D, side: 'R' | 'L'): Arm | null {
  const up = model.getObjectByName(`Bip01_${side}_UpperArm`), fore = model.getObjectByName(`Bip01_${side}_Forearm`), hand = model.getObjectByName(`Bip01_${side}_Hand`);
  if (!up || !fore || !hand) return null;
  return { up, fore, hand, l1: fore.position.length(), l2: hand.position.length() };
}

/** Rota un hueso (en el mundo) con `q`, conservando su padre. */
function rotateWorld(bone: T.Object3D, q: T.Quaternion) {
  bone.getWorldQuaternion(qC);
  qC.premultiply(q);
  bone.parent!.getWorldQuaternion(qD);
  bone.quaternion.copy(qD.invert().multiply(qC));
  bone.updateWorldMatrix(false, true);
}

/** Pone la muñeca en `target` con el codo hacia `pole` y la mano con orientación de mundo `handQ`. */
function solveArm(arm: Arm, target: T.Vector3, pole: T.Vector3, handQ: T.Quaternion) {
  const { up, fore, hand, l1, l2 } = arm;
  hand.updateWorldMatrix(true, false);
  up.getWorldPosition(vS); fore.getWorldPosition(vE); hand.getWorldPosition(vW);
  vD.subVectors(target, vS);
  const d = Math.min(Math.max(vD.length(), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.999);
  vD.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  vB.subVectors(pole, vS);
  vB.addScaledVector(vD, -vB.dot(vD));
  if (vB.lengthSq() < 1e-8) vB.set(0, -1, 0);
  vB.normalize();
  vE2.copy(vS).addScaledVector(vD, a).addScaledVector(vB, h);
  // brazo: del codo actual al codo deseado
  qA.setFromUnitVectors(vTmp.subVectors(vE, vS).normalize(), vTmp2.subVectors(vE2, vS).normalize());
  rotateWorld(up, qA);
  // antebrazo: de la muñeca actual a la meta (ya alcanzable)
  hand.getWorldPosition(vW);
  fore.getWorldPosition(vE);
  vP.copy(vS).addScaledVector(vD, d);
  qA.setFromUnitVectors(vTmp.subVectors(vW, vE).normalize(), vTmp2.subVectors(vP, vE).normalize());
  rotateWorld(fore, qA);
  // mano: orientación de mundo pedida
  fore.getWorldQuaternion(qB);
  hand.quaternion.copy(qB.invert().multiply(handQ));
  hand.updateWorldMatrix(false, true);
}

/** Orientación de mundo desde una base (columnas x, y, z ortonormales). */
function basisQ(x: T.Vector3, y: T.Vector3, z: T.Vector3, out: T.Quaternion) {
  mA.makeBasis(x, y, z);
  return out.setFromRotationMatrix(mA);
}

// ───────────────────────────── calibración (cámara y celular) ─────────────────────────────

interface Calib { pos: T.Vector3; quat: T.Quaternion }
const calibCache = new Map<string, Calib>();

/** Busca el fotograma con la mano (o las dos) más alta y mide dónde debe ir el objeto respecto del hueso de la mano. */
function calibrate(c: Character, kind: 'phone' | 'camera', clipName: string): Calib | null {
  const key = `${c.template.id}|${kind}`;
  const hit = calibCache.get(key);
  if (hit) return hit;
  const clip = c.template.clips.get(clipName);
  const R = findArm(c.model, 'R'), L = findArm(c.model, 'L');
  const head = c.model.getObjectByName('Bip01_Head');
  if (!clip || !R || !L || !head) return null;
  const act = c.mixer.clipAction(clip);
  const saved = act.time;
  const fR = R.hand.children.find((o) => /Finger2$/.test(o.name)) ?? R.hand.children[0];
  const fL = L.hand.children.find((o) => /Finger2$/.test(o.name)) ?? L.hand.children[0];
  const pose = (t: number) => { act.time = t; c.mixer.update(0); c.root.updateMatrixWorld(true); };
  let best = 0, bestS = -Infinity;
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * clip.duration;
    pose(t);
    const yr = R.hand.getWorldPosition(vTmp).y, yl = L.hand.getWorldPosition(vTmp2).y;
    const s = kind === 'camera' ? Math.min(yr, yl) : yr;
    if (s > bestS) { bestS = s; best = t; }
  }
  pose(best);
  const root = c.root;
  const fwd = V().set(0, 0, 1).applyQuaternion(root.getWorldQuaternion(qA)).setY(0).normalize();
  const pos = V(), q = new T.Quaternion();
  const palm = (arm: Arm, f: T.Object3D, out: T.Vector3, along: number) => out.copy(arm.hand.getWorldPosition(vTmp)).lerp(f.getWorldPosition(vTmp2), along);
  if (kind === 'camera') {
    // entre las dos palmas, un poco hacia adelante; lente hacia donde mira la persona, derecha
    const pr = palm(R, fR, V(), 0.8), pl = palm(L, fL, V(), 0.8);
    pos.addVectors(pr, pl).multiplyScalar(0.5).addScaledVector(fwd, 0.02).addScaledVector(UP, 0.02);
    const z = fwd, y = UP.clone(), x = V().crossVectors(y, z).normalize();
    basisQ(x, y, z, q);
  } else {
    // sobre la palma derecha, con la pantalla mirando a los ojos y el largo a lo largo de los dedos
    // del talón de la mano hacia los dedos: el celular apoya en la palma y asoma por arriba
    const p = palm(R, fR, V(), 1.1);
    const eye = head.getWorldPosition(V()).addScaledVector(UP, 0.07).addScaledVector(fwd, 0.08);
    const z = V().subVectors(eye, p).normalize();
    const y = V().subVectors(fR.getWorldPosition(vTmp), R.hand.getWorldPosition(vTmp2));
    y.addScaledVector(z, -y.dot(z)).normalize();
    const x = V().crossVectors(y, z).normalize();
    basisQ(x, y, z, q);
    pos.copy(p).addScaledVector(z, 0.024);
  }
  // a espacio local de la mano
  R.hand.updateWorldMatrix(true, false);
  mA.copy(R.hand.matrixWorld).invert();
  const local = pos.applyMatrix4(mA);
  R.hand.getWorldQuaternion(qB);
  const lq = qB.invert().multiply(q);
  act.time = saved; c.mixer.update(0);
  const out = { pos: local, quat: lq };
  calibCache.set(key, out);
  return out;
}

// ───────────────────────────── el administrador ─────────────────────────────

export class HandProps {
  private geos: Record<PropKind, T.BufferGeometry>;
  private mat: T.MeshStandardMaterial;
  private rigs: Rig[] = [];

  constructor(private shadows: boolean) {
    this.geos = buildGeometries();
    this.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: T.DoubleSide });
    this.mat.name = 'handProps';
  }

  /** Le da su objeto a una persona (si su acción lleva uno). */
  attach(a: Agent): T.Mesh | null {
    const kind = ACTION_PROP[a.action];
    if (!kind) return null;
    const c = a.c;
    const R = findArm(c.model, 'R'), L = findArm(c.model, 'L');
    if (!R) return null;
    const mesh = new T.Mesh(this.geos[kind], this.mat);
    mesh.name = `prop:${kind}`;
    mesh.castShadow = this.shadows && kind === 'umbrella';
    const fR = R.hand.children.find((o) => /Finger2$/.test(o.name));
    // agarre en el puño: hacia los dedos y un poco hacia la palma (escala con el tamaño de la mano)
    const fx = fR ? fR.position.x : 0.09;
    const grip = new T.Vector3(fx * 0.72, fx * 0.32, 0);
    if (kind === 'camera' || kind === 'phone') {
      const cal = calibrate(c, kind, kind === 'camera' ? 'photo' : 'phone');
      if (!cal) return null;
      mesh.position.copy(cal.pos);
      mesh.quaternion.copy(cal.quat);
      R.hand.add(mesh);
    } else if (kind === 'book') {
      c.root.add(mesh); // el libro se ubica frente al pecho y las manos lo toman
    } else {
      // el eje del objeto (+Y) a lo largo del pulgar (+Z de la mano derecha)
      mesh.position.copy(grip);
      mesh.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
      R.hand.add(mesh);
    }
    // talla: la del modelo y la de esta copia (modo apariencia: más alta o más baja)
    const k = Math.max(0.7, Math.min(1.1, c.template.hipsY / 0.91)) * c.heightScale;
    this.rigs.push({ agent: a, kind, mesh, arms: { R, L }, neck: c.model.getObjectByName('Bip01_Neck') ?? null, head: c.model.getObjectByName('Bip01_Head') ?? null, k, grip, phase: Math.random() * 10 });
    return mesh;
  }

  clear() {
    for (const r of this.rigs) r.mesh.removeFromParent();
    this.rigs = [];
  }

  /**
   * Por fotograma, después de animar a cada persona. `animated(agent)` dice si su mezclador actualizó la pose en
   * este fotograma (si no, la pose con IK del fotograma anterior sigue puesta y no se toca).
   */
  update(time: number, animated: (a: Agent) => boolean) {
    for (const r of this.rigs) {
      if (r.kind === 'camera' || r.kind === 'phone' || !r.agent.c.onScreen || !animated(r.agent)) continue;
      this.pose(r, time);
    }
  }

  private pose(r: Rig, time: number) {
    const { agent: a, k } = r;
    const R = r.arms.R!, neck = r.neck;
    if (!neck) return;
    const S = SCR, handQ = S.handQ;
    const yaw = a.c.root.rotation.y;
    S.F.set(Math.sin(yaw), 0, Math.cos(yaw));
    S.Lf.crossVectors(UP, S.F); // izquierda de la persona
    neck.getWorldPosition(S.base);
    /** Punto relativo al cuello en metros del cuerpo (izquierda, arriba, adelante), escalado por la talla. */
    const at = (l: number, u: number, f: number, out: T.Vector3) => out.copy(S.base).addScaledVector(S.Lf, l * k).addScaledVector(UP, u * k).addScaledVector(S.F, f * k);
    const t = time + r.phase;
    // codo hacia abajo, afuera y un poco atrás
    R.up.getWorldPosition(S.pole).addScaledVector(UP, -1).addScaledVector(S.Lf, -0.35).addScaledVector(S.F, -0.25);
    if (r.kind === 'cup' || r.kind === 'cone') {
      // sostener ↔ a la boca: 0 = abajo, 1 = en la boca (ciclo de 6,5 s / 4,2 s con 1,4 s / 1,1 s bebiendo o lamiendo)
      const cup = r.kind === 'cup';
      const period = cup ? 6.5 : 4.2, cyc = ((t % period) + period) % period;
      const up = cup ? 1.4 : 1.1, ramp = 0.55, start = period - up - ramp * 2;
      let s = 0;
      if (cyc > start) {
        const u = cyc - start;
        s = u < ramp ? u / ramp : u < ramp + up ? 1 : Math.max(0, 1 - (u - ramp - up) / ramp);
        s = s * s * (3 - 2 * s);
      }
      if (cup) { at(-0.13, -0.33, 0.21, S.a); at(-0.015, 0.06, 0.15, S.b); } else { at(-0.1, -0.3, 0.22, S.a); at(-0.01, 0.03, 0.17, S.b); }
      S.a.lerp(S.b, s);
      // el objeto derecho; al beber se inclina hacia la cara; dedos hacia adelante y un poco adentro
      const tilt = (cup ? 1.0 : 0.35) * s;
      S.z.copy(UP).applyAxisAngle(S.Lf, -tilt);
      S.x.copy(S.F).applyAxisAngle(UP, -0.5).applyAxisAngle(S.Lf, -tilt);
      S.y.crossVectors(S.z, S.x).normalize();
      S.x.crossVectors(S.y, S.z).normalize();
      basisQ(S.x, S.y, S.z, handQ);
      S.a.sub(S.c.copy(r.grip).applyQuaternion(handQ));
      solveArm(R, S.a, S.pole, handQ);
    } else if (r.kind === 'umbrella' || r.kind === 'balloons') {
      // varilla hacia un punto sobre la cabeza (tela centrada encima) / cuerdas hacia arriba con un vaivén suave
      if (r.kind === 'umbrella') { at(-0.1, -0.3, 0.2, S.a); at(-0.11, 0.62, 0.03, S.b); }
      else { at(-0.24, -0.42, 0.12, S.a); at(-0.3 + 0.06 * Math.sin(t * 0.9), 1.3, 0.04 * Math.sin(t * 0.7), S.b); }
      S.z.subVectors(S.b, S.a).normalize();
      S.x.copy(S.F).applyAxisAngle(UP, -0.4);
      S.x.addScaledVector(S.z, -S.x.dot(S.z)).normalize();
      S.y.crossVectors(S.z, S.x).normalize();
      basisQ(S.x, S.y, S.z, handQ);
      S.a.sub(S.c.copy(r.grip).applyQuaternion(handQ));
      solveArm(R, S.a, S.pole, handQ);
    } else if (r.kind === 'book') {
      // libro frente al pecho, inclinado hacia la cara; las dos manos lo sostienen por abajo de los lados
      at(0, -0.3, 0.28, S.a); // centro
      at(0, 0.12, 0.08, S.b); // ojos
      S.n.subVectors(S.b, S.a).normalize(); // cara del libro hacia los ojos
      S.bx.crossVectors(UP, S.n).normalize();
      S.by.crossVectors(S.n, S.bx).normalize();
      // en espacio local de la raíz (el libro es hijo de la raíz, que solo gira en Y)
      a.c.root.updateWorldMatrix(true, false);
      mA.copy(a.c.root.matrixWorld).invert();
      r.mesh.position.copy(S.a).applyMatrix4(mA);
      basisQ(S.bx, S.by, S.n, qB); // base derecha: bx × by = n
      a.c.root.getWorldQuaternion(qA);
      r.mesh.quaternion.copy(qA.invert().multiply(qB));
      this.bookHand(R, -1, k);
      if (r.arms.L) this.bookHand(r.arms.L, 1, k);
      // cabeza inclinada hacia el libro (la cabeza, no el cuello: en el esqueleto Biped las clavículas cuelgan del cuello)
      if (r.head) { qA.setFromAxisAngle(S.Lf, 0.42); rotateWorld(r.head, qA); }
    }
  }

  /** Una mano bajo la esquina inferior de su lado del libro: dedos hacia arriba por detrás, palma hacia el libro. */
  private bookHand(arm: Arm, side: -1 | 1, k: number) {
    const S = SCR;
    S.c.copy(S.a).addScaledVector(S.Lf, side * 0.13 * k).addScaledVector(S.by, -0.09 * k).addScaledVector(S.n, -0.03 * k);
    S.x.copy(S.by).addScaledVector(S.Lf, -side * 0.5).normalize();
    S.y.copy(S.n).multiplyScalar(side < 0 ? 1 : -1);
    S.y.addScaledVector(S.x, -S.y.dot(S.x)).normalize();
    S.z.crossVectors(S.x, S.y);
    basisQ(S.x, S.y, S.z, S.handQ);
    arm.up.getWorldPosition(S.pole).addScaledVector(UP, -1).addScaledVector(S.Lf, side * 0.4).addScaledVector(S.F, -0.2);
    solveArm(arm, S.c, S.pole, S.handQ);
  }

  dispose() {
    this.clear();
    Object.values(this.geos).forEach((g) => g.dispose());
    this.mat.dispose();
  }
}
