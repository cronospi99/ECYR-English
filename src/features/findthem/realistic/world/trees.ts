/**
 * Árboles procedurales con ramas de verdad (tronco y ramas cónicas que se bifurcan) y follaje en tarjetas
 * de hojas con alfa, normales esféricas (luz suave y volumen) y vaivén con el viento en la GPU.
 * Variantes: frondoso, alto, guayacán (amarillo o rosado, muy colombiano), palma y ciprés.
 * Cada variante es geometría única instanciada: 2 draw calls por variante, haya 2 o 40 árboles.
 */
import * as T from 'three/webgpu';
import { abs, cross, dFdx, dFdy, dot, float, hash, instanceIndex, positionLocal, positionView, sin, smoothstep, cos, time, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, type Kit, type Obstacle } from './kit';
import { leafCluster, palmFrond, rng } from './tex';

export type TreeKind = 'oak' | 'tall' | 'guayacanYellow' | 'guayacanPink' | 'palm' | 'cypress';

interface Variant { bark: T.BufferGeometry; leaves: T.BufferGeometry; leafMat: string; height: number; trunkR: number }

const PAL: Record<string, number[]> = {
  green: [0x3f6f2a, 0x4d7f30, 0x5b8f38, 0x35612a, 0x6a9a3e],
  yellow: [0xe8c22a, 0xf2d13a, 0xd9a91e, 0xf5dc5a, 0xc89a1a],
  pink: [0xe58fb5, 0xd46a9a, 0xf0a8c6, 0xc95488, 0xf4bfd5],
  dark: [0x2c4f24, 0x35592a, 0x274822, 0x3d6430],
};

/** Una rama (cilindro cónico) por segmento; recursiva. */
function grow(out: T.BufferGeometry[], tips: T.Vector3[], R: () => number, from: T.Vector3, dir: T.Vector3, len: number, r: number, depth: number, seg: number) {
  const steps = depth === 0 ? 3 : 2;
  let p = from.clone(), d = dir.clone(), rr = r;
  for (let s = 0; s < steps; s++) {
    const q = p.clone().addScaledVector(d, len / steps);
    const rEnd = rr * (depth === 0 ? 0.82 : 0.7);
    out.push(bar(p, q, rr, seg, rEnd));
    p = q; rr = rEnd;
    d.add(new T.Vector3((R() - 0.5) * 0.25, 0.04, (R() - 0.5) * 0.25)).normalize();
  }
  if (depth >= 3 || rr < 0.012) { tips.push(p); return; }
  const kids = depth === 0 ? 4 + Math.floor(R() * 2) : 2 + Math.floor(R() * 2);
  for (let k = 0; k < kids; k++) {
    const a = (k / kids) * Math.PI * 2 + R() * 0.8;
    const tilt = depth === 0 ? 0.55 + R() * 0.35 : 0.35 + R() * 0.4;
    const nd = new T.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).lerp(d, 0.35).normalize();
    grow(out, tips, R, p, nd, len * (0.62 + R() * 0.15), rr * 0.9, depth + 1, Math.max(5, seg - 2));
  }
  if (depth > 0) tips.push(p);
}

/** Tarjetas de hojas alrededor de las puntas, con normales que salen del centro de la copa. */
function foliage(tips: T.Vector3[], R: () => number, cards: number, size: number, center: T.Vector3, squash = 1): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [];
  const q = new T.Quaternion(), e = new T.Euler();
  const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const cuv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  const v = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < cards; i++) {
    const tip = tips[Math.floor(R() * tips.length)];
    const c = tip.clone().add(new T.Vector3((R() - 0.5) * size * 0.9, (R() - 0.3) * size * 0.6 * squash, (R() - 0.5) * size * 0.9));
    const s = size * (0.75 + R() * 0.5);
    q.setFromEuler(e.set(R() * Math.PI, R() * Math.PI * 2, R() * Math.PI));
    for (let k = 0; k < 6; k++) {
      v.set(corners[k][0] * s, corners[k][1] * s, 0).applyQuaternion(q).add(c);
      n.copy(v).sub(center);
      n.y *= 1.4; // normales algo hacia arriba: copas iluminadas desde el cielo
      n.normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uvs.push(cuv[k][0], cuv[k][1]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return g;
}

function merge(parts: T.BufferGeometry[]): T.BufferGeometry {
  const ni = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const m = mergeGeometries(ni.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }))!;
  parts.forEach((p) => p.dispose());
  ni.forEach((p) => p.dispose());
  return m;
}

/** UV de corteza: u alrededor, v a lo largo (cilindros de three ya los traen así). */
function broadleaf(seed: number, height: number, crownW: number, lite: boolean, leafMat: string, cards: number): Variant {
  const R = rng(seed);
  const parts: T.BufferGeometry[] = [];
  const tips: T.Vector3[] = [];
  const trunkH = height * 0.42;
  const r0 = 0.11 + height * 0.025;
  // raíces: pequeño ensanche en la base
  parts.push(new T.CylinderGeometry(r0 * 1.05, r0 * 1.6, 0.35, 10).translate(0, 0.175, 0));
  grow(parts, tips, R, new T.Vector3(0, 0.3, 0), new T.Vector3((R() - 0.5) * 0.1, 1, (R() - 0.5) * 0.1).normalize(), trunkH, r0, 0, lite ? 7 : 10);
  const center = new T.Vector3(0, height * 0.68, 0);
  // escalar puntas al ancho de copa deseado (más redonda)
  for (const t of tips) { t.x *= crownW / 2.6; t.z *= crownW / 2.6; }
  const leaves = foliage(tips, R, lite ? Math.round(cards * 0.55) : cards, 0.95 + crownW * 0.12, center, 0.8);
  return { bark: merge(parts), leaves, leafMat, height, trunkR: r0 };
}

function palm(seed: number, lite: boolean): Variant {
  const R = rng(seed);
  const parts: T.BufferGeometry[] = [];
  const H = 6.5 + R() * 1.5;
  const lean = new T.Vector3((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5);
  const segs = lite ? 8 : 14;
  let prev = new T.Vector3(0, 0, 0);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const p = new T.Vector3(lean.x * t * t * H * 0.3, t * H, lean.z * t * t * H * 0.3);
    const r = 0.2 - t * 0.06;
    parts.push(bar(prev, p, r + 0.012, 9, r));
    // anillos del tronco
    if (!lite && i % 1 === 0) parts.push(new T.TorusGeometry(r + 0.01, 0.018, 4, 10).rotateX(Math.PI / 2).translate(p.x, p.y - 0.05, p.z));
    prev = p;
  }
  const top = prev;
  // frondas: tiras arqueadas de 5 tramos con la textura de fronda
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [];
  const fronds = lite ? 10 : 16;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + R() * 0.3;
    const len = 2.6 + R() * 0.8, w = 1.1;
    const lift = 0.5 + R() * 0.4;
    const pts: T.Vector3[] = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      pts.push(new T.Vector3(Math.cos(a) * t * len, lift * Math.sin(t * Math.PI * 0.7) - t * t * 1.4, Math.sin(a) * t * len).add(top));
    }
    const side = new T.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w / 2);
    for (let k = 0; k < 5; k++) {
      const p0 = pts[k], p1 = pts[k + 1];
      const quad = [p0.clone().sub(side), p0.clone().add(side), p1.clone().add(side), p0.clone().sub(side), p1.clone().add(side), p1.clone().sub(side)];
      const uv = [[0, k / 5], [1, k / 5], [1, (k + 1) / 5], [0, k / 5], [1, (k + 1) / 5], [0, (k + 1) / 5]];
      const n = new T.Vector3().subVectors(p1, p0).cross(side).normalize();
      if (n.y < 0) n.negate();
      quad.forEach((q, j) => { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); uvs.push(uv[j][0], uv[j][1]); });
    }
  }
  const leaves = new T.BufferGeometry();
  leaves.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  leaves.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  leaves.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return { bark: merge(parts), leaves, leafMat: 'frond', height: H, trunkR: 0.22 };
}

function cypress(seed: number, lite: boolean): Variant {
  const R = rng(seed);
  const H = 5.5 + R();
  const parts: T.BufferGeometry[] = [new T.CylinderGeometry(0.07, 0.13, H * 0.5, 8).translate(0, H * 0.25, 0)];
  const tips: T.Vector3[] = [];
  for (let i = 0; i < 40; i++) {
    const t = i / 40, y = 0.6 + t * (H - 0.6), r = (1 - t) * 1.05 + 0.15;
    const a = R() * Math.PI * 2;
    tips.push(new T.Vector3(Math.cos(a) * r * 0.6, y, Math.sin(a) * r * 0.6));
  }
  const leaves = foliage(tips, R, lite ? 70 : 140, 0.75, new T.Vector3(0, H * 0.45, 0), 1);
  return { bark: merge(parts), leaves, leafMat: 'leafDark', height: H, trunkR: 0.14 };
}

export class Trees {
  private items: { kind: TreeKind; x: number; z: number; s: number; r: number }[] = [];
  constructor(private kit: Kit, private q: { lite: boolean; shadows: boolean }) {}

  add(kind: TreeKind, x: number, z: number, s = 1, rotY = 0): Obstacle {
    this.items.push({ kind, x, z, s, r: rotY });
    const trunkR = kind === 'palm' ? 0.24 : kind === 'cypress' ? 0.2 : 0.28;
    return { kind: 'circle', x, z, r: trunkR * s + 0.05 };
  }

  private leafMaterial(key: string, owned: T.Material[], tex: T.Texture[]): T.Material {
    const n = this.q.lite ? 256 : 1024;
    const cv = key === 'frond' ? palmFrond(n, 5) : leafCluster(n, key.length * 31, key === 'leafYellow' ? PAL.yellow : key === 'leafPink' ? PAL.pink : key === 'leafDark' ? PAL.dark : PAL.green);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = this.q.lite ? 4 : 8;
    tex.push(t);
    const soft = !this.q.lite && !this.kit.plainLeaves;
    const m = new T.MeshStandardNodeMaterial({ map: t, alphaTest: soft ? 0.24 : 0.5, side: T.DoubleSide, roughness: 0.78, metalness: 0 });
    this.kit.leaves.add(m);
    m.alphaToCoverage = soft; // con MSAA, el filo de cada hoja queda liso (con recorte solo, se ve en escalones); el umbral bajo deja la copa llena de lejos
    // un racimo visto de canto se nota como una lámina: se deshace a medida que se pone de lado
    if (soft) m.opacityNode = smoothstep(0.04, 0.24, abs(dot(cross(dFdx(positionView), dFdy(positionView)).normalize(), positionView.normalize())));
    // viento: vaivén proporcional a la altura, con fase distinta por árbol
    const ph = hash(instanceIndex).mul(6.28);
    const h = positionLocal.y.mul(0.12).max(0);
    const sway = vec3(sin(time.mul(1.3).add(ph).add(positionLocal.x.mul(0.6))).mul(0.06), float(0), cos(time.mul(1.1).add(ph).add(positionLocal.z.mul(0.6))).mul(0.05)).mul(h);
    m.positionNode = positionLocal.add(sway);
    owned.push(m);
    return m;
  }

  /** Construye las mallas instanciadas. Devuelve lo que hay que liberar al cambiar de escenario. */
  build(parent: T.Object3D): { geos: T.BufferGeometry[]; mats: T.Material[]; tex: T.Texture[] } {
    const geos: T.BufferGeometry[] = [], mats: T.Material[] = [], tex: T.Texture[] = [];
    const kinds = [...new Set(this.items.map((i) => i.kind))];
    const leafMats = new Map<string, T.Material>();
    const lite = this.q.lite;
    for (const kind of kinds) {
      const list = this.items.filter((i) => i.kind === kind);
      // dos formas por tipo (alternadas) para que no se vean clonados
      const forms = [0, 1].map((f) => {
        const seed = kind.length * 97 + f * 13;
        switch (kind) {
          case 'oak': return broadleaf(seed, 5.6 + f * 0.6, 4.6 + f * 0.5, lite, 'leafGreen', 220);
          case 'tall': return broadleaf(seed, 7.8 + f * 0.8, 4.2, lite, 'leafGreen', 230);
          case 'guayacanYellow': return broadleaf(seed, 5.2 + f * 0.5, 5.2, lite, 'leafYellow', 200);
          case 'guayacanPink': return broadleaf(seed, 5.2 + f * 0.5, 5.0, lite, 'leafPink', 200);
          case 'palm': return palm(seed, lite);
          default: return cypress(seed, lite);
        }
      });
      forms.forEach((form, f) => {
        const mine = list.filter((_, i) => i % 2 === f);
        if (!mine.length) { form.bark.dispose(); form.leaves.dispose(); return; }
        let lm = leafMats.get(form.leafMat);
        if (!lm) { lm = this.leafMaterial(form.leafMat, mats, tex); leafMats.set(form.leafMat, lm); }
        const barkMesh = new T.InstancedMesh(form.bark, this.kit.mat('bark'), mine.length);
        const leafMesh = new T.InstancedMesh(form.leaves, lm, mine.length);
        const m4 = new T.Matrix4(), qq = new T.Quaternion(), sc = new T.Vector3(), p = new T.Vector3();
        mine.forEach((it, i) => {
          m4.compose(p.set(it.x, 0, it.z), qq.setFromAxisAngle(new T.Vector3(0, 1, 0), it.r + i * 1.7), sc.setScalar(it.s));
          barkMesh.setMatrixAt(i, m4);
          leafMesh.setMatrixAt(i, m4);
        });
        for (const m of [barkMesh, leafMesh]) {
          m.castShadow = this.q.shadows;
          m.receiveShadow = true;
          m.computeBoundingSphere();
          parent.add(m);
        }
        geos.push(form.bark, form.leaves);
      });
    }
    this.items = [];
    return { geos, mats, tex };
  }
}
