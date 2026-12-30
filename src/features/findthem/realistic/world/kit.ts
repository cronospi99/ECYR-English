/**
 * Kit para construir escenarios: materiales PBR compartidos (creados al pedirlos), un "batcher" que funde la
 * geometría estática por material (pocos draw calls aunque haya cientos de piezas) con UV en metros para que
 * las texturas tengan la misma densidad en todo, y la lista de obstáculos para las colisiones de la multitud.
 */
import * as T from 'three/webgpu';
import { bumpMap, float, mix, mx_noise_float, positionWorld, texture, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './tex';

export interface Quality {
  lite: boolean;
  /** Lado de las texturas procedurales (1024 / 512). */
  tex: number;
  aniso: number;
  shadows: boolean;
}

export type Obstacle =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'box'; x: number; z: number; hx: number; hz: number; rot: number };

/** Receta de material: textura procedural en metros (tile) o color liso. */
interface Recipe {
  make: (q: Quality, owned: T.Texture[]) => T.Material;
  /** Metros que cubre una repetición de la textura (UV del mundo). 0 = conservar UV de la geometría. */
  tile: number;
}

const solid = (color: number, roughness = 0.5, metalness = 0, extra: Partial<T.MeshStandardMaterialParameters> = {}): Recipe => ({
  tile: 0,
  make: () => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra }),
});

/** Material con texturas PBR procedurales y variación a gran escala (rompe la repetición visible). */
function pbr(surface: (n: number, seed: number) => TX.Surface, seed: number, tile: number, strength = 3, macro = 0.14): Recipe {
  return {
    tile,
    make: (q, owned) => {
      const set = TX.bake(surface(q.tex, seed), strength, 1, q.aniso);
      owned.push(set.map, set.normalMap, set.roughnessMap);
      const m = new T.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
      m.normalMap = set.normalMap;
      m.normalScale.set(1, 1);
      m.roughnessMap = set.roughnessMap;
      const n = mx_noise_float(positionWorld.xz.mul(0.09)).mul(0.5).add(0.5);
      const n2 = mx_noise_float(positionWorld.xz.mul(0.37).add(17.3)).mul(0.5).add(0.5);
      const k = mix(float(1 - macro), float(1 + macro * 0.6), n.mul(0.7).add(n2.mul(0.3)));
      m.colorNode = texture(set.map, uv()).rgb.mul(k);
      return m;
    },
  };
}

const RECIPES: Record<string, Recipe> = {
  pave: pbr((n, s) => TX.paving(n, s), 11, 2.4),
  paveWarm: pbr((n, s) => TX.paving(n, s, 0xc9a98a), 12, 2.0),
  paveGrey: pbr((n, s) => TX.paving(n, s, 0x9c9c98), 13, 2.2),
  grass: pbr((n, s) => TX.grass(n, s), 21, 3.5, 2, 0.2),
  asphalt: pbr((n, s) => TX.asphalt(n, s), 31, 4, 2.5),
  dirt: pbr((n, s) => TX.dirt(n, s), 41, 3, 3, 0.18),
  sand: pbr((n, s) => TX.dirt(n, s, 0xd8c08e), 42, 2.5, 2, 0.12),
  brick: pbr((n, s) => TX.brick(n, s), 51, 1.6, 3, 0.06),
  brickCream: pbr((n, s) => TX.brick(n, s, 0xd8c3a0), 52, 1.6, 3, 0.05),
  plasterWhite: pbr((n, s) => TX.plaster(n, s, 0xeeeae2), 61, 2, 1.5, 0.04),
  plasterCream: pbr((n, s) => TX.plaster(n, s, 0xe9dcc0), 62, 2, 1.5, 0.04),
  plasterBlue: pbr((n, s) => TX.plaster(n, s, 0x9fc3dd), 63, 2, 1.5, 0.04),
  concrete: pbr((n, s) => TX.concrete(n, s), 71, 3, 2, 0.08),
  rubberFloor: pbr((n, s) => TX.concrete(n, s, 0xa8453a, 1), 73, 2, 2, 0.06),
  courtGreen: pbr((n, s) => TX.concrete(n, s, 0x4e8a5a, 1), 72, 6, 1, 0.05),
  wood: pbr((n, s) => TX.wood(n, s), 81, 1.2, 2, 0.05),
  woodLight: pbr((n, s) => TX.wood(n, s, 0xb98a55), 82, 1.2, 2, 0.05),
  bark: pbr((n, s) => TX.bark(n, s), 91, 1.5, 3, 0.05),
  iron: solid(0x2b2f35, 0.42, 0.85),
  steel: solid(0xc9ccd1, 0.32, 0.9),
  chrome: solid(0xe8eaee, 0.12, 1),
  whitePaint: solid(0xf2f2ee, 0.45),
  redPaint: solid(0xc8262b, 0.38),
  yellowPaint: solid(0xf2b81c, 0.4),
  bluePaint: solid(0x2b62b8, 0.4),
  greenPaint: solid(0x2f8a4a, 0.42),
  orangePaint: solid(0xec7a1c, 0.4),
  pinkPaint: solid(0xe8729c, 0.42),
  purplePaint: solid(0x7d4cc0, 0.42),
  blackPlastic: solid(0x1b1c1f, 0.55),
  rubber: solid(0x141414, 0.85),
  stone: solid(0xd4cdbf, 0.72),
  glass: { tile: 0, make: () => new T.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45 }) },
  glassDark: solid(0x27394a, 0.08, 0.4),
  bulb: solid(0xfff3d0, 0.4, 0, { emissive: 0xffe2a0, emissiveIntensity: 1.2 }),
  bulbColor: solid(0xffffff, 0.4, 0, { emissive: 0xffffff, emissiveIntensity: 0.9 }),
  soil: solid(0x4a3626, 0.95),
  hedge: solid(0x3d6b2b, 0.9),
  hedgeLeaf: {
    tile: 0,
    make: () => {
      // follaje recortado: ruido 3D en color y relieve (sin textura), se ve como hojas pequeñas
      const m = new T.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
      const p = positionWorld.mul(9);
      const n = mx_noise_float(p).mul(0.5).add(0.5);
      const n2 = mx_noise_float(positionWorld.mul(2.1)).mul(0.5).add(0.5);
      m.colorNode = mix(vec3(0.13, 0.25, 0.09), vec3(0.3, 0.48, 0.17), n.mul(0.75).add(n2.mul(0.25)));
      m.normalNode = bumpMap(n, float(0.6));
      return m;
    },
  },
  hay: {
    tile: 0,
    make: () => {
      // paja: vetas finas a lo largo de la paca con relieve
      const m = new T.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
      const p = positionWorld.mul(vec3(3, 40, 40));
      const n = mx_noise_float(p).mul(0.5).add(0.5);
      const n2 = mx_noise_float(positionWorld.mul(3.3)).mul(0.5).add(0.5);
      m.colorNode = mix(vec3(0.55, 0.42, 0.18), vec3(0.86, 0.74, 0.42), n.mul(0.7).add(n2.mul(0.3)));
      m.normalNode = bumpMap(n, float(0.8));
      return m;
    },
  },
  canvasWhite: solid(0xf4f1ea, 0.8, 0, { side: T.DoubleSide }),
};

export class Kit {
  private mats = new Map<string, T.Material>();
  private extra: T.Material[] = [];
  /** Hojas del escenario. En un equipo que no alcanza 60 vuelven al recorte simple (ver simplifyLeaves). */
  readonly leaves = new Set<T.MeshStandardNodeMaterial>();
  plainLeaves = false;
  private extraGeo: T.BufferGeometry[] = [];
  private shared = new Map<string, T.BufferGeometry>();
  private derived = new Map<string, T.Material>();
  readonly textures: T.Texture[] = [];
  private extraTex: T.Texture[] = [];

  constructor(readonly q: Quality) {}

  tile(key: string): number { return RECIPES[key]?.tile ?? 0; }

  mat(key: string): T.Material {
    let m = this.mats.get(key);
    if (!m) {
      const r = RECIPES[key];
      if (!r) throw new Error(`material desconocido: ${key}`);
      m = r.make(this.q, this.textures);
      m.name = key;
      this.mats.set(key, m);
    }
    return m;
  }

  /** Vuelve las hojas al recorte simple, que cuesta menos. */
  simplifyLeaves() {
    this.plainLeaves = true;
    for (const m of this.leaves) { m.alphaToCoverage = false; m.opacityNode = null; m.alphaTest = 0.5; m.needsUpdate = true; }
  }
  /** Material propio (letreros, toldos): el kit lo libera al final. */
  own<M extends T.Material>(m: M): M { this.extra.push(m); return m; }
  /** Textura de un escenario (se libera al cambiar de escenario). */
  ownTex<X extends T.Texture>(t: X): X { this.extraTex.push(t); return t; }
  /** Geometría suelta de un escenario (mallas que no pasan por el Batch). */
  ownGeo<G extends T.BufferGeometry>(g: G): G { this.extraGeo.push(g); return g; }
  /** Geometría compartida entre escenarios (instancias). */
  sharedGeo(key: string, make: () => T.BufferGeometry): T.BufferGeometry {
    let g = this.shared.get(key);
    if (!g) { g = make(); this.shared.set(key, g); }
    return g;
  }
  /** Variante de doble cara de un material de receta (banderines, lonas). */
  doubleSided(key: string): T.Material {
    let m = this.derived.get(`ds:${key}`);
    if (!m) { m = this.mat(key).clone(); m.side = T.DoubleSide; this.derived.set(`ds:${key}`, m); }
    return m;
  }
  /** Pétalos: color por instancia, algo satinado. */
  flowerMat(): T.Material {
    let m = this.derived.get('flower');
    if (!m) { m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }); this.derived.set('flower', m); }
    return m;
  }

  /** Material con textura de canvas (letreros, rayas). */
  pictureMat(tex: T.Texture, o: Partial<T.MeshStandardMaterialParameters> = {}): T.MeshStandardMaterial {
    this.ownTex(tex);
    return this.own(new T.MeshStandardMaterial({ map: tex, roughness: 0.6, ...o }));
  }

  /** Libera materiales y texturas de UN escenario (los de receta se conservan entre escenarios). */
  disposeExtra() {
    this.leaves.clear();
    this.extra.forEach((m) => m.dispose());
    this.extra = [];
    this.extraGeo.forEach((g) => g.dispose());
    this.extraGeo = [];
    this.extraTex.forEach((t) => t.dispose());
    this.extraTex = [];
  }

  dispose() {
    this.disposeExtra();
    this.mats.forEach((m) => m.dispose());
    this.mats.clear();
    this.derived.forEach((m) => m.dispose());
    this.derived.clear();
    this.shared.forEach((g) => g.dispose());
    this.shared.clear();
    this.textures.forEach((t) => t.dispose());
    this.textures.length = 0;
  }
}

// ───────────────────────── batcher ─────────────────────────

const tmpN = new T.Vector3();

/** UV en metros: proyección por cara según la normal dominante (como un mapeo de caja). */
function worldUV(g: T.BufferGeometry, tile: number) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uvs = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    tmpN.set(n.getX(i), n.getY(i), n.getZ(i));
    const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = -p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i) * Math.sign(tmpN.x || 1); v = p.getY(i); }
    else { u = -p.getX(i) * Math.sign(tmpN.z || 1); v = p.getY(i); }
    uvs[i * 2] = u / tile; uvs[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
}

interface Piece { g: T.BufferGeometry; shadow: boolean }

export class Batch {
  private groups = new Map<string, { mat: T.Material; pieces: Piece[]; shadow: boolean; receive: boolean }>();
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private s = new T.Vector3();
  private v = new T.Vector3();

  constructor(private kit: Kit) {}

  /**
   * Añade una pieza. `at` = [x, y, z], `rot` = [rx, ry, rz] o solo ry, `scale` uniforme o [sx, sy, sz].
   * La geometría de entrada se descarta (se clona transformada).
   */
  add(geo: T.BufferGeometry, mat: string | T.Material, at: [number, number, number] = [0, 0, 0], rot: number | [number, number, number] = 0, scale: number | [number, number, number] = 1, o: { shadow?: boolean; receive?: boolean; keepUV?: boolean } = {}) {
    const r = typeof rot === 'number' ? [0, rot, 0] : rot;
    const sc = typeof scale === 'number' ? [scale, scale, scale] : scale;
    this.m4.compose(this.v.set(at[0], at[1], at[2]), this.q.setFromEuler(this.e.set(r[0], r[1], r[2])), this.s.set(sc[0], sc[1], sc[2]));
    this.addMatrix(geo, mat, this.m4, o);
  }

  addMatrix(geo: T.BufferGeometry, mat: string | T.Material, m: T.Matrix4, o: { shadow?: boolean; receive?: boolean; keepUV?: boolean } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const material = typeof mat === 'string' ? this.kit.mat(mat) : mat;
    const tile = typeof mat === 'string' ? this.kit.tile(mat) : 0;
    if (tile > 0 && !o.keepUV) worldUV(g, tile);
    else if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const shadow = o.shadow ?? true, receive = o.receive ?? true;
    const key = `${material.uuid}|${shadow ? 1 : 0}|${receive ? 1 : 0}`;
    let grp = this.groups.get(key);
    if (!grp) { grp = { mat: material, pieces: [], shadow, receive }; this.groups.set(key, grp); }
    grp.pieces.push({ g, shadow });
    g = null as unknown as T.BufferGeometry;
  }

  /** Funde por material y devuelve las mallas (añadidas a `parent`). */
  build(parent: T.Object3D, shadowsOn: boolean): T.Mesh[] {
    const out: T.Mesh[] = [];
    for (const grp of this.groups.values()) {
      const merged = mergeGeometries(grp.pieces.map((p) => p.g), false);
      grp.pieces.forEach((p) => p.g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new T.Mesh(merged, grp.mat);
      mesh.castShadow = shadowsOn && grp.shadow;
      mesh.receiveShadow = grp.receive;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
      out.push(mesh);
    }
    this.groups.clear();
    return out;
  }
}

// ───────────────────────── geometrías útiles ─────────────────────────

export const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const cyl = (rt: number, rb: number, h: number, seg = 16, open = false) => new T.CylinderGeometry(rt, rb, h, seg, 1, open).translate(0, h / 2, 0);

/** Caja con bordes redondeados (aspecto industrial, sin aristas perfectas). */
export function roundBox(w: number, h: number, d: number, r = 0.04, seg = 2): T.BufferGeometry {
  const shape = new T.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  shape.moveTo(-x, -h / 2);
  shape.lineTo(x, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -y);
  shape.lineTo(w / 2, y); shape.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  shape.lineTo(-x, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, y);
  shape.lineTo(-w / 2, -y); shape.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new T.ExtrudeGeometry(shape, { depth: d - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: seg, curveSegments: seg });
  g.translate(0, h / 2, -(d - r * 2) / 2);
  return g;
}

/** Barra entre dos puntos (cilindro orientado). */
export function bar(a: T.Vector3, b: T.Vector3, r: number, seg = 8, rTop = r): T.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new T.CylinderGeometry(rTop, r, len, seg, 1, false);
  g.translate(0, len / 2, 0);
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3().subVectors(b, a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g;
}

/** Disco plano en el suelo (zonas de pavimento) con borde suave en la geometría. */
export function groundDisc(r: number, y: number, seg = 64): T.BufferGeometry {
  return new T.CircleGeometry(r, seg).rotateX(-Math.PI / 2).translate(0, y, 0);
}
export function groundRect(w: number, d: number, y: number): T.BufferGeometry {
  return new T.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2).translate(0, y, 0);
}

/** Bordillo alrededor de un rectángulo o círculo de pavimento (separa el césped). */
export function curbRing(r: number, h = 0.12, w = 0.18, seg = 64): T.BufferGeometry {
  const g = new T.RingGeometry(r - w / 2, r + w / 2, seg, 1).rotateX(-Math.PI / 2).translate(0, h, 0);
  const side = new T.CylinderGeometry(r + w / 2, r + w / 2, h, seg, 1, true).translate(0, h / 2, 0);
  const sideIn = new T.CylinderGeometry(r - w / 2, r - w / 2, h, seg, 1, true).translate(0, h / 2, 0);
  sideIn.scale(-1, 1, 1);
  const m = mergeGeometries([g.toNonIndexed(), side.toNonIndexed(), sideIn.toNonIndexed()]);
  [g, side, sideIn].forEach((x) => x.dispose());
  return m!;
}

/** Plano vertical con textura (letrero), centrado en la base. */
export function signPlane(w: number, h: number): T.BufferGeometry {
  return new T.PlaneGeometry(w, h).translate(0, h / 2, 0);
}

export const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** Rota un punto local (x, z) por `rot` alrededor del eje Y y lo traslada. */
export function local(ox: number, oz: number, rot: number, x: number, z: number): [number, number] {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [ox + x * c + z * s, oz - x * s + z * c];
}

export { vec3 };
