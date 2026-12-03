/**
 * "Find Them!" 3D — objetos de escena ligados a la lección (anclas de anchors.ts), modelados a la misma
 * escala que las personas (1 unidad = CHAR_H / 2,36 px del mundo a escala 1). Se renderizan como sprites
 * (igual que las personas) para poder ordenarlos por profundidad con la gente: quien se sienta en una banca
 * se dibuja encima de ella y quien está detrás de un árbol, debajo.
 *
 * Cada modelo ocupa exactamente `width × height` del ancla (ANCHOR_KINDS) y apoya en y = 0, centrado en x = 0.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ANCHOR_KINDS, type AnchorType } from '../anchors';
import { CHAR_H } from '../layout';
import { mulberry32 } from '../traits';
import { barkNormal, fbm, leafNormal, plankMap, stripeMap, woodMap } from './textures';
import { SEAT_H } from './person';

/** Px del mundo (a escala 1) por unidad 3D: el sprite de persona mide 2,36 unidades = CHAR_H px. */
export const PX_PER_UNIT = CHAR_H / 2.36;

export interface PropModel { root: THREE.Group; dispose(): void; meshes: number }

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Kit {
  root = new THREE.Group();
  geos: THREE.BufferGeometry[] = [];
  mats: THREE.Material[] = [];
  texs: THREE.Texture[] = [];
  meshes = 0;
  t<T extends THREE.Texture>(x: T): T { this.texs.push(x); return x; }
  g<T extends THREE.BufferGeometry>(x: T): T { this.geos.push(x); return x; }
  m<T extends THREE.Material>(x: T): T { this.mats.push(x); return x; }
  std(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial { return this.m(new THREE.MeshStandardMaterial({ roughness: 0.7, ...o })); }
  add(geo: THREE.BufferGeometry, mat: THREE.Material, p?: THREE.Vector3, r?: THREE.Euler | [number, number, number], s?: THREE.Vector3 | number, parent: THREE.Object3D = this.root): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    if (p) mesh.position.copy(p);
    if (r) Array.isArray(r) ? mesh.rotation.set(r[0], r[1], r[2]) : mesh.rotation.copy(r);
    if (s !== undefined) typeof s === 'number' ? mesh.scale.setScalar(s) : mesh.scale.copy(s);
    mesh.castShadow = !(mat as THREE.MeshStandardMaterial).transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
    this.meshes++;
    return mesh;
  }
  box(w: number, h: number, d: number, mat: THREE.Material, p: THREE.Vector3, r?: [number, number, number], rad = 0): THREE.Mesh {
    const geo = rad > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(rad, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    return this.add(this.g(geo), mat, p, r);
  }
  cyl(rt: number, rb: number, h: number, mat: THREE.Material, p: THREE.Vector3, seg = 16, r?: [number, number, number]): THREE.Mesh {
    return this.add(this.g(new THREE.CylinderGeometry(rt, rb, h, seg)), mat, p, r);
  }
  done(): PropModel {
    return { root: this.root, meshes: this.meshes, dispose: () => { this.geos.forEach((x) => x.dispose()); this.mats.forEach((x) => x.dispose()); this.texs.forEach((x) => x.dispose()); } };
  }
}

/** Copa de árbol: grumos de icosaedro deformados con ruido y oscurecidos abajo (color de vértice). */
function blobCanopy(rng: () => number, R: number, tint: [number, number, number], n = 7): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const ico = new THREE.IcosahedronGeometry(R * (0.5 + rng() * 0.25), 2);
    ico.deleteAttribute('normal');
    ico.deleteAttribute('uv');
    const s = mergeVertices(ico);
    ico.dispose();
    const pos = s.getAttribute('position') as THREE.BufferAttribute;
    const sd = rng() * 100;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const l = Math.hypot(x, y, z) || 1;
      const d = 1 + (fbm(x / l * 0.5 + 0.5, y / l * 0.5 + 0.5 + sd, 3, 7, 2) - 0.5) * 0.55;
      pos.setXYZ(k, x * d, y * d, z * d);
    }
    const a = (i / n) * Math.PI * 2 + rng();
    const rr = i === 0 ? 0 : R * (0.4 + rng() * 0.25);
    s.translate(Math.cos(a) * rr, (i === 0 ? 0.2 : rng() * 0.6 - 0.25) * R, Math.sin(a) * rr * 0.75);
    parts.push(s);
  }
  const g = mergeGeometries(parts) as THREE.BufferGeometry;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 0.55 + 0.6 * THREE.MathUtils.clamp((pos.getY(i) / R + 0.7) / 1.6, 0, 1);
    col.set([tint[0] * k, tint[1] * k, tint[2] * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Texto blanco sobre color (señal de la parada, rótulo del quiosco). */
export function labelTex(text: string, bg: string, fg = '#ffffff', w = 256, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `900 ${Math.round(h * 0.62)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + h * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const IRON = { color: '#26332e', metalness: 0.6, roughness: 0.45 };

function bench(K: Kit, W: number, H: number): void {
  const iron = K.std(IRON);
  const wood = K.std({ map: woodMap(), color: '#c58a55', roughness: 0.62 });
  const D = 0.5, L = W * 0.96;
  // tablas del asiento y del respaldo
  for (let i = 0; i < 3; i++) K.box(L, 0.05, 0.14, wood, V(0, SEAT_H - 0.025, -D / 2 + 0.09 + i * 0.16), undefined, 0.02);
  const backY0 = SEAT_H + 0.16, backY1 = H - 0.06;
  const n = 3;
  for (let i = 0; i < n; i++) {
    const y = backY0 + ((i + 0.5) / n) * (backY1 - backY0);
    K.box(L, 0.15, 0.045, wood, V(0, y, -D / 2 - 0.02 - (y - SEAT_H) * 0.12), [-0.12, 0, 0], 0.02);
  }
  // patas laterales de fundición con reposabrazos
  for (const sx of [-1, 1]) {
    const x = sx * (L / 2 - 0.12);
    K.box(0.07, SEAT_H, 0.07, iron, V(x, SEAT_H / 2, D / 2 - 0.06));
    K.box(0.07, H, 0.07, iron, V(x, H / 2, -D / 2 - 0.06 - 0.05), [-0.12, 0, 0]);
    K.box(0.07, 0.06, D + 0.08, iron, V(x, SEAT_H - 0.06, -0.02));
    K.box(0.06, 0.05, D * 0.85, iron, V(x, SEAT_H + 0.27, 0.02), undefined, 0.02);
    K.box(0.05, 0.27, 0.05, iron, V(x, SEAT_H + 0.13, D / 2 - 0.08));
  }
}

function sunLounger(K: Kit, W: number, H: number): void {
  // tumbona de lona a rayas (silla de playa): bastidor de madera, asiento y respaldo inclinado
  const wood = K.std({ map: plankMap([0.78, 0.62, 0.42]), roughness: 0.6 });
  const canvas = K.std({ map: stripeMap('#2f8fb8', '#f6efe2', 7), roughness: 0.85, side: THREE.DoubleSide });
  const L = W * 0.82;
  const seatD = 0.55;
  for (const sx of [-1, 1]) {
    const x = sx * L / 2;
    K.box(0.06, 0.06, seatD + 0.1, wood, V(x, SEAT_H, 0.05));
    K.box(0.06, SEAT_H, 0.06, wood, V(x, SEAT_H / 2, seatD / 2 + 0.05), [0.12, 0, 0]);
    K.box(0.06, H * 0.95, 0.06, wood, V(x, H * 0.47, -seatD / 2 - 0.12), [-0.32, 0, 0]);
    K.box(0.06, 0.05, 0.4, wood, V(x, SEAT_H + 0.22, 0.05), undefined, 0.02);
  }
  // lona: asiento combado + respaldo
  const seat = K.g(new THREE.PlaneGeometry(L, seatD + 0.1, 1, 6));
  const ps = seat.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ps.count; i++) ps.setZ(i, -0.06 * Math.cos((ps.getY(i) / (seatD + 0.1)) * Math.PI));
  seat.computeVertexNormals();
  K.add(seat, canvas, V(0, SEAT_H + 0.02, 0.05), [-Math.PI / 2, 0, 0]);
  const back = K.g(new THREE.PlaneGeometry(L, H - SEAT_H, 1, 6));
  K.add(back, canvas, V(0, SEAT_H + (H - SEAT_H) / 2, -seatD / 2 - 0.02 - (H - SEAT_H) * 0.16), [-0.32, 0, 0]);
  // toalla doblada en el respaldo
  K.box(L * 0.6, 0.06, 0.28, K.std({ map: stripeMap('#e8b43c', '#ffffff', 5), roughness: 0.95 }), V(0, H - 0.12, -seatD / 2 - (H - SEAT_H) * 0.3), [-0.32, 0, 0], 0.03);
}

function tree(K: Kit, W: number, H: number): void {
  const rng = mulberry32(17);
  const bark = K.std({ color: '#6e5136', roughness: 0.9, normalMap: barkNormal() });
  const R = W * 0.55;
  const cy = H - R * 1.2;
  const trunkH = cy + R * 0.2;
  const tg = K.g(new THREE.CylinderGeometry(0.08, 0.15, trunkH, 12, 4));
  K.add(tg, bark, V(0, trunkH / 2, 0));
  // raíces y ramas que entran en la copa
  for (const s of [-1, 1]) {
    K.add(K.g(new THREE.CylinderGeometry(0.03, 0.06, 0.7, 8)), bark, V(s * 0.17, cy - R * 0.35, 0.02), [0, 0, -s * 0.6]);
    K.add(K.g(new THREE.ConeGeometry(0.07, 0.25, 6)), bark, V(s * 0.12, 0.06, 0), [0, 0, s * 1.1]);
  }
  const leaf = K.std({ vertexColors: true, roughness: 0.85, normalMap: leafNormal(), normalScale: new THREE.Vector2(0.6, 0.6) });
  K.add(K.g(blobCanopy(rng, R, [0.07, 0.2, 0.045], 9)), leaf, V(0, cy, 0), undefined, V(1.05, 1.08, 0.85));
}

function palmTree(K: Kit, W: number, H: number): void {
  const rng = mulberry32(23);
  const trunkM = K.std({ color: '#9a7a55', roughness: 0.9, normalMap: barkNormal() });
  const top = V(W * 0.12, H - 0.32, 0.05);
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(-0.02, H * 0.35, 0), V(W * 0.06, H * 0.7, 0.02), top]);
  K.add(K.g(new THREE.TubeGeometry(curve, 16, 0.09, 10)), trunkM);
  // anillos del tronco
  for (let i = 1; i < 9; i++) {
    const p = curve.getPointAt(i / 9);
    K.add(K.g(new THREE.TorusGeometry(0.1, 0.022, 5, 12)), trunkM, p, [Math.PI / 2, 0, 0]);
  }
  const frondM = K.std({ color: '#3f8a3a', roughness: 0.75, side: THREE.DoubleSide });
  const fronds: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + rng() * 0.3;
    const f = new THREE.PlaneGeometry(0.3, 0.78, 6, 8);
    const pos = f.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 0.78 + 0.5; // 0..1
      const x = pos.getX(i);
      const w = Math.sin(y * Math.PI) * (0.6 + 0.4 * Math.abs(Math.sin(x * 40)));
      pos.setXYZ(i, x * w * 1.6, (-0.55 * y * y + 0.35 * y) * 0.85, y * 0.8);
    }
    f.rotateY(a);
    fronds.push(f);
  }
  const fg = mergeGeometries(fronds) as THREE.BufferGeometry;
  fronds.forEach((f) => f.dispose());
  fg.computeVertexNormals();
  K.add(K.g(fg), frondM, top);
  const coco = K.std({ color: '#5a3f22', roughness: 0.6 });
  for (let i = 0; i < 3; i++) K.add(K.g(new THREE.SphereGeometry(0.07, 10, 8)), coco, top.clone().add(V(Math.cos(i * 2.1) * 0.08, -0.08, Math.sin(i * 2.1) * 0.08)));
}

function lamppost(K: Kit, _W: number, H: number): void {
  const iron = K.std(IRON);
  K.cyl(0.11, 0.14, 0.35, iron, V(0, 0.175, 0), 12);
  K.cyl(0.045, 0.06, H - 0.55, iron, V(0, (H - 0.55) / 2 + 0.3, 0), 12);
  K.cyl(0.08, 0.06, 0.08, iron, V(0, H - 0.3, 0), 12);
  // farol: cristal emisivo con tejadillo
  const glass = K.std({ color: '#fff4cf', emissive: '#ffe7a6', emissiveIntensity: 0.9, roughness: 0.2 });
  K.add(K.g(new THREE.CylinderGeometry(0.11, 0.07, 0.24, 6)), glass, V(0, H - 0.15, 0));
  K.add(K.g(new THREE.ConeGeometry(0.17, 0.12, 6)), iron, V(0, H - 0.0 - 0.02, 0));
  K.add(K.g(new THREE.SphereGeometry(0.03, 8, 6)), iron, V(0, H + 0.04, 0));
  // brazos decorativos
  for (const s of [-1, 1]) K.add(K.g(new THREE.TorusGeometry(0.08, 0.012, 5, 10, Math.PI)), iron, V(s * 0.08, H - 0.42, 0), [0, 0, s > 0 ? 0 : Math.PI]);
}

function bin(K: Kit, W: number, H: number): void {
  // papelera de calle: cuerpo verde con nervios, aro y tapa con boca, pie
  const green = K.std({ color: '#2f6b4f', metalness: 0.35, roughness: 0.5 });
  const dark = K.std({ color: '#1d2421', metalness: 0.4, roughness: 0.5 });
  const R = W * 0.42;
  const body = K.g(new THREE.CylinderGeometry(R, R * 0.9, H * 0.78, 24, 1));
  const ps = body.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ps.count; i++) {
    const a = Math.atan2(ps.getX(i), ps.getZ(i));
    const k = 1 + 0.035 * Math.max(0, Math.cos(a * 12));
    ps.setXYZ(i, ps.getX(i) * k, ps.getY(i), ps.getZ(i) * k);
  }
  body.computeVertexNormals();
  K.add(body, green, V(0, H * 0.39 + 0.03, 0));
  K.cyl(R * 0.95, R * 0.95, 0.04, dark, V(0, 0.02, 0), 20);
  K.add(K.g(new THREE.TorusGeometry(R * 1.02, 0.025, 6, 24)), dark, V(0, H * 0.8, 0), [Math.PI / 2, 0, 0]);
  K.add(K.g(new THREE.SphereGeometry(R * 1.02, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), dark, V(0, H * 0.8, 0), undefined, V(1, 0.55, 1));
  // boca frontal y franja con el pictograma (blanco)
  K.box(R * 1.1, H * 0.07, 0.06, K.std({ color: '#0c0f0e', roughness: 0.9 }), V(0, H * 0.86, R * 0.72), [-0.5, 0, 0]);
  K.box(R * 0.5, R * 0.5, 0.01, K.std({ color: '#f3f1ea', roughness: 0.5 }), V(0, H * 0.48, R * 1.02));
  K.box(R * 0.32, R * 0.06, 0.012, K.std({ color: '#2f6b4f' }), V(0, H * 0.53, R * 1.03));
  K.box(R * 0.22, R * 0.22, 0.012, K.std({ color: '#2f6b4f' }), V(0, H * 0.45, R * 1.03));
}

function fountain(K: Kit, W: number, H: number): void {
  const stone = K.std({ color: '#cfc6b6', roughness: 0.8 });
  const water = K.m(new THREE.MeshPhysicalMaterial({ color: '#5fb6d8', roughness: 0.08, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1, envMapIntensity: 1.3 }));
  const R = W / 2;
  const rim = K.g(new THREE.LatheGeometry([new THREE.Vector2(R * 0.7, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R, 0.4), new THREE.Vector2(R * 0.93, 0.45), new THREE.Vector2(R * 0.9, 0.42), new THREE.Vector2(R * 0.88, 0.1)], 40));
  K.add(rim, stone);
  K.add(K.g(new THREE.CircleGeometry(R * 0.9, 40)), water, V(0, 0.36, 0), [-Math.PI / 2, 0, 0]);
  K.cyl(0.14, 0.2, H * 0.55, stone, V(0, H * 0.3, 0), 16);
  const bowl = K.g(new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(R * 0.45, 0.12), new THREE.Vector2(R * 0.5, 0.2), new THREE.Vector2(R * 0.44, 0.18)], 32));
  K.add(bowl, stone, V(0, H * 0.58, 0));
  K.add(K.g(new THREE.CircleGeometry(R * 0.44, 32)), water, V(0, H * 0.58 + 0.17, 0), [-Math.PI / 2, 0, 0]);
  K.cyl(0.06, 0.09, H * 0.25, stone, V(0, H * 0.72, 0), 12);
  // chorros: cascadas desde el cuenco y surtidor
  const spray = K.std({ color: '#e8f6ff', emissive: '#cfeeff', emissiveIntensity: 0.25, transparent: true, opacity: 0.75, roughness: 0.2 });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const p0 = V(Math.cos(a) * R * 0.48, H * 0.58 + 0.18, Math.sin(a) * R * 0.48);
    const p1 = V(Math.cos(a) * R * 0.62, 0.4, Math.sin(a) * R * 0.62);
    const mid = p0.clone().lerp(p1, 0.5).add(V(Math.cos(a) * 0.08, 0.05, Math.sin(a) * 0.08));
    K.add(K.g(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p1), 8, 0.02, 5)), spray);
  }
  K.add(K.g(new THREE.ConeGeometry(0.07, H * 0.22, 8, 1, true)), spray, V(0, H - H * 0.11, 0), [Math.PI, 0, 0]);
}

function busStop(K: Kit, W: number, H: number): void {
  const frame = K.std({ color: '#3a4652', metalness: 0.6, roughness: 0.4 });
  const glass = K.m(new THREE.MeshPhysicalMaterial({ color: '#d6f0fa', roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 0.8, depthWrite: false }));
  const L = W * 0.8, D = 0.6, Hs = H * 0.86;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.05, Hs, 0.05, frame, V(sx * L / 2, Hs / 2, sz * D / 2));
  K.box(L + 0.1, 0.07, D + 0.25, frame, V(0, Hs + 0.035, 0.05), [0.06, 0, 0]);
  K.box(L, Hs * 0.8, 0.02, glass, V(0, Hs * 0.45, -D / 2));
  for (const sx of [-1, 1]) K.box(0.02, Hs * 0.8, D * 0.9, glass, V(sx * L / 2, Hs * 0.45, 0));
  // anuncio iluminado en el lateral y franja azul en el tejado
  K.box(0.03, Hs * 0.55, D * 0.75, K.std({ color: '#f3f6f8', emissive: '#ffffff', emissiveIntensity: 0.35 }), V(L / 2 + 0.02, Hs * 0.5, 0));
  K.box(L + 0.1, 0.12, 0.03, K.std({ color: '#2f6fb6', roughness: 0.5 }), V(0, Hs - 0.02, D / 2 + 0.17));
  // poste con la señal BUS
  const px = -L / 2 - 0.2;
  K.cyl(0.03, 0.03, H, frame, V(px, H / 2, D / 2), 10);
  const sign = K.m(new THREE.MeshStandardMaterial({ map: K.t(labelTex('BUS', '#2f6fb6')), roughness: 0.5 }));
  K.add(K.g(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24)), K.std({ color: '#2f6fb6' }), V(px, H - 0.2, D / 2 + 0.06), [Math.PI / 2, 0, 0]);
  K.add(K.g(new THREE.PlaneGeometry(0.34, 0.17)), sign, V(px, H - 0.2, D / 2 + 0.085));
  // cartel publicitario en el panel trasero (se lee como marquesina, no como pared gris)
  K.box(L * 0.42, Hs * 0.5, 0.015, K.std({ color: '#ffffff', map: stripeMap('#f0a03c', '#ffd977', 4), emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.5 }), V(L * 0.2, Hs * 0.5, -D / 2 + 0.02));
  K.box(L * 0.9, 0.04, 0.3, frame, V(0, Hs * 0.32, -D / 2 + 0.16));
}

function ticketMachine(K: Kit, W: number, H: number): void {
  const body = K.std({ color: '#c8402e', metalness: 0.3, roughness: 0.45 });
  const grey = K.std({ color: '#2b3034', metalness: 0.5, roughness: 0.4 });
  const w = W * 0.82, d = 0.4;
  K.box(w, H * 0.94, d, body, V(0, H * 0.47, 0), undefined, 0.05);
  K.box(w + 0.04, 0.12, d + 0.04, grey, V(0, H - 0.04, 0), undefined, 0.03);
  K.box(w * 0.72, H * 0.2, 0.02, K.std({ color: '#7fd3ff', emissive: '#3fa8e8', emissiveIntensity: 0.9, roughness: 0.2 }), V(0, H * 0.7, d / 2 + 0.01));
  K.box(w * 0.82, H * 0.3, 0.03, grey, V(0, H * 0.42, d / 2 + 0.005));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) K.box(0.06, 0.05, 0.02, K.std({ color: '#e9eef2' }), V(-0.1 + j * 0.1, H * 0.48 - i * 0.07, d / 2 + 0.03));
  K.box(w * 0.5, 0.05, 0.04, K.std({ color: '#0d0f10' }), V(0, H * 0.2, d / 2 + 0.02));
  // icono de billete
  K.box(w * 0.4, H * 0.06, 0.012, K.std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.2 }), V(0, H * 0.87, d / 2 + 0.01));
}

function kiosk(K: Kit, W: number, H: number): void {
  const green = K.std({ color: '#2f6b4f', roughness: 0.55, metalness: 0.2 });
  const cream = K.std({ color: '#efe6cf', roughness: 0.7 });
  const w = W * 0.78, d = 0.9, h = H * 0.72;
  K.box(w, h, d, green, V(0, h / 2, 0), undefined, 0.04);
  K.box(w * 0.86, h * 0.4, 0.03, K.m(new THREE.MeshPhysicalMaterial({ color: '#33424d', roughness: 0.1, clearcoat: 1 })), V(0, h * 0.62, d / 2 + 0.01));
  K.box(w * 0.9, 0.06, 0.3, cream, V(0, h * 0.4, d / 2 + 0.15));
  // revistas y periódicos en el mostrador
  const cols = ['#d8553f', '#3d9ad1', '#f0c24c', '#5bb26a', '#e47bb0', '#ffffff'];
  for (let i = 0; i < 6; i++) K.box(0.16, 0.22, 0.02, K.std({ color: cols[i] as string, roughness: 0.6 }), V(-w * 0.38 + i * w * 0.15, h * 0.4 + 0.12, d / 2 + 0.2), [-0.35, 0, 0]);
  // toldo a rayas y tejadillo con rótulo
  const aw = K.g(new THREE.PlaneGeometry(w * 1.04, 0.45));
  K.add(aw, K.std({ map: stripeMap('#2f6b4f', '#efe6cf', 9), side: THREE.DoubleSide, roughness: 0.8 }), V(0, h + 0.02, d / 2 + 0.18), [-0.9, 0, 0]);
  K.box(w * 1.08, 0.12, d * 1.15, green, V(0, h + 0.18, 0), undefined, 0.03);
  K.box(w * 0.9, H - h - 0.3, 0.08, K.m(new THREE.MeshStandardMaterial({ map: K.t(labelTex('NEWS', '#efe6cf', '#2f6b4f', 320, 96)), roughness: 0.6 })), V(0, h + 0.24 + (H - h - 0.3) / 2, d * 0.3));
}

function stage(K: Kit, W: number, H: number): void {
  const black = K.std({ color: '#1f1d24', roughness: 0.6 });
  const deck = K.std({ map: plankMap([0.42, 0.32, 0.26]), roughness: 0.6 });
  const truss = K.std({ color: '#c7c9cc', metalness: 0.8, roughness: 0.35 });
  const w = W * 0.92, d = 1.3, dh = 0.55;
  K.box(w, dh, d, black, V(0, dh / 2, 0));
  K.box(w, 0.05, d, deck, V(0, dh + 0.025, 0));
  // faldón con flecos de luz y escalones
  K.box(w, 0.08, 0.02, K.std({ color: '#ffcf73', emissive: '#ffcf73', emissiveIntensity: 0.9 }), V(0, dh - 0.05, d / 2 + 0.01));
  for (let i = 0; i < 2; i++) K.box(0.5, dh * (1 - i * 0.5) / 1, 0.22, black, V(w / 2 - 0.4, dh * (1 - i * 0.5) / 2, d / 2 + 0.11 + i * 0.22));
  // marco de truss con focos de colores y telón
  for (const sx of [-1, 1]) K.box(0.1, H - dh, 0.1, truss, V(sx * (w / 2 - 0.1), dh + (H - dh) / 2, -d / 2 + 0.1));
  K.box(w, 0.1, 0.1, truss, V(0, H - 0.05, -d / 2 + 0.1));
  K.box(w - 0.3, H - dh - 0.15, 0.03, K.std({ color: '#5b3f7a', roughness: 0.8 }), V(0, dh + (H - dh - 0.15) / 2, -d / 2 + 0.05));
  const LC = ['#ff5fa2', '#4fd6ff', '#ffc14d', '#9d7bff'];
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.4 + i * ((w - 0.8) / 5);
    K.cyl(0.07, 0.06, 0.14, black, V(x, H - 0.16, -d / 2 + 0.18), 10, [0.5, 0, 0]);
    K.add(K.g(new THREE.CircleGeometry(0.055, 12)), K.std({ color: '#ffffff', emissive: LC[i % 4] as string, emissiveIntensity: 1.6 }), V(x, H - 0.2, -d / 2 + 0.25), [0.5 - Math.PI / 2 + Math.PI / 2, 0, 0]);
  }
  // altavoces, micrófono
  for (const sx of [-1, 1]) {
    K.box(0.34, 0.5, 0.3, black, V(sx * (w / 2 - 0.35), dh + 0.25, 0.2));
    K.add(K.g(new THREE.CircleGeometry(0.11, 16)), K.std({ color: '#3a3940' }), V(sx * (w / 2 - 0.35), dh + 0.3, 0.36));
  }
  K.cyl(0.012, 0.012, 0.6, truss, V(0, dh + 0.3, 0.2), 6);
  K.add(K.g(new THREE.SphereGeometry(0.03, 8, 6)), black, V(0, dh + 0.62, 0.2));
}

function flag(K: Kit, W: number, H: number): void {
  const pole = K.std({ color: '#e5e5e2', metalness: 0.6, roughness: 0.3 });
  K.cyl(0.03, 0.035, H, pole, V(0, H / 2, 0), 10);
  K.add(K.g(new THREE.SphereGeometry(0.05, 10, 8)), K.std({ color: '#e0b43a', metalness: 0.7, roughness: 0.3 }), V(0, H + 0.03, 0));
  K.cyl(0.12, 0.16, 0.12, K.std({ color: '#5a5d60', roughness: 0.6 }), V(0, 0.06, 0), 12);
  // bandera ondeante (tres franjas de color)
  const fw = Math.max(0.7, W * 1.6), fh = 0.5;
  const g = K.g(new THREE.PlaneGeometry(fw, fh, 12, 3));
  const ps = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ps.count; i++) {
    const x = ps.getX(i) + fw / 2;
    ps.setXYZ(i, x, ps.getY(i) - x * 0.06, Math.sin(x * 5) * 0.06 * (x / fw));
  }
  g.computeVertexNormals();
  K.add(g, K.std({ map: stripeMap('#d8553f', '#f0c24c', 3), roughness: 0.75, side: THREE.DoubleSide }), V(0.03, H - fh / 2 - 0.05, 0), [0, 0, Math.PI / 2], undefined).rotation.set(0, 0, 0);
}

function table(K: Kit, W: number, H: number): void {
  // mesa con mantel de cuadros, comida y sombrilla pequeña (se reconoce como mesa a tamaño de multitud)
  const wood = K.std({ map: woodMap(), color: '#b98a5c', roughness: 0.65 });
  const cloth = K.std({ map: stripeMap('#d8553f', '#fbf3e4', 10), roughness: 0.85 });
  const w = W * 0.82, d = 0.75, th = 0.8;
  K.box(w, 0.05, d, wood, V(0, th, 0));
  K.box(w + 0.04, 0.012, d + 0.04, cloth, V(0, th + 0.03, 0));
  K.box(w + 0.05, 0.16, 0.01, cloth, V(0, th - 0.05, d / 2 + 0.025));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.05, th, 0.05, wood, V(sx * (w / 2 - 0.08), th / 2, sz * (d / 2 - 0.08)));
  // platos, vasos y una tarta
  for (let i = 0; i < 3; i++) K.cyl(0.09, 0.07, 0.02, K.std({ color: '#ffffff', roughness: 0.3 }), V(-w * 0.3 + i * w * 0.3, th + 0.05, 0.15), 18);
  K.cyl(0.14, 0.14, 0.12, K.std({ color: '#f2d0e0', roughness: 0.5 }), V(w * 0.15, th + 0.1, -0.1), 20);
  K.cyl(0.04, 0.035, 0.12, K.std({ color: '#f0c24c', roughness: 0.3 }), V(-w * 0.15, th + 0.1, -0.12), 10);
  // sombrilla
  const top = H - 0.05;
  K.cyl(0.02, 0.02, top - th, K.std({ color: '#e5e5e2', metalness: 0.5 }), V(0, th + (top - th) / 2, 0), 8);
  const um = K.g(new THREE.ConeGeometry(Math.min(0.75, w * 0.48), 0.28, 12, 1, true));
  K.add(um, K.std({ map: stripeMap('#2f8f88', '#f6efe2', 6), roughness: 0.8, side: THREE.DoubleSide }), V(0, top - 0.14, 0));
}

function beachUmbrella(K: Kit, W: number, H: number): void {
  const pole = K.std({ color: '#f0ece4', roughness: 0.5 });
  const g = new THREE.Group();
  g.rotation.z = 0.08;
  K.root.add(g);
  K.add(K.g(new THREE.CylinderGeometry(0.035, 0.04, H * 0.98, 8)), pole, V(0, H * 0.49, 0), undefined, undefined, g);
  const R = W * 0.48;
  const can = K.g(new THREE.ConeGeometry(R, 0.42, 16, 2, true));
  const uv = can.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2);
  const ps = can.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ps.count; i++) {
    const a = Math.atan2(ps.getX(i), ps.getZ(i));
    const rr = Math.hypot(ps.getX(i), ps.getZ(i));
    const sag = rr > R * 0.9 ? 0.04 * Math.abs(Math.sin(a * 8)) : 0;
    ps.setY(i, ps.getY(i) - sag);
  }
  can.computeVertexNormals();
  K.add(can, K.std({ map: stripeMap('#d8553f', '#f6efe2', 8), roughness: 0.75, side: THREE.DoubleSide }), V(0, H - 0.21, 0), undefined, undefined, g);
  K.add(K.g(new THREE.SphereGeometry(0.04, 8, 6)), pole, V(0, H + 0.02, 0), undefined, undefined, g);
}

const BUILD: Record<AnchorType, (K: Kit, W: number, H: number) => void> = {
  bench, sun_lounger: sunLounger, tree, lamppost, bin, fountain, bus_stop: busStop, ticket_machine: ticketMachine,
  kiosk, stage, flag, table, beach_umbrella: beachUmbrella, palm_tree: palmTree,
};

/** Dimensiones en unidades 3D del ancla (ancho, alto) a escala 1. */
export function anchorUnits(type: AnchorType): { w: number; h: number } {
  const k = ANCHOR_KINDS[type];
  return { w: k.width / PX_PER_UNIT, h: k.height / PX_PER_UNIT };
}

/**
 * Encuadre del sprite de un ancla (unidades): ancho, alto y margen bajo la línea de suelo. El DOM coloca
 * la imagen con ese mismo encuadre para que el suelo del objeto coincida con su `y` de anchors.ts.
 */
export function anchorFrame(type: AnchorType): { w: number; h: number; m: number } {
  const { w, h } = anchorUnits(type);
  const extra = type === 'flag' ? Math.max(0.7, w * 1.6) : 0; // la bandera ondea hacia un lado
  const fw = type === 'palm_tree' ? Math.max(w * 1.12 + 0.35, 2.1) : type === 'tree' ? w * 1.6 + 0.3 : w * 1.12 + 0.35 + extra * 2;
  return { w: fw, h: h + 0.32, m: 0.12 };
}

export function buildAnchor(type: AnchorType): PropModel {
  const K = new Kit();
  const { w, h } = anchorUnits(type);
  BUILD[type](K, w, h);
  return K.done();
}
