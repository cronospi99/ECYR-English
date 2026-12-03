/**
 * "Find Them!" 3D — fondos de escenario horneados a imagen al tamaño del mundo (worldSize).
 *
 * Perspectiva coherente con las 3 bandas de layout.ts: una persona de pie en la fracción de alto
 * yf del mundo tiene escala s(yf) = (yf − YH) / (0,86 − YH) (escala 1 = CHAR_H px en la banda
 * cercana, centrada en 0,86). Con suelo plano eso fija la cámara: horizonte en YH, cabeceo θ y
 * altura c deducidos abajo. (YH = 0,12 deja ver cielo; las franjas lejanas quedan ~±10 % de la
 * escala geométrica exacta, imperceptible y necesario porque cada banda usa escala constante.)
 *
 * Render por teselas (setViewOffset) en el renderer compartido de engine.ts: lienzo GL ≤ 1024×800,
 * sin búferes gigantes; el resultado se compone en un canvas 2D, se apaga un poco (para que las
 * personas destaquen) y se guarda como JPEG. El primer plano (matas) va aparte, con alfa.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CHAR_H } from '../layout';
import { mulberry32 } from '../traits';
import type { SceneId } from '../sceneList';
import { acquire, release, withEngine } from './engine';
import { buildDecor, type DecorKind } from './decor';
import { RIG } from './ground';
import { buildAnchor } from './props';
import type { AnchorType } from '../anchors';
import {
  disposeSceneTextures, ballastMap, ballastNormal, barkNormal, fbm, grassMap, grassNormal, gravelMap, gravelNormal, leafNormal, plankMap, radialAlpha,
  sandMap, sandNormal, stripeMap, tactileMap, tactileNormal, tileMap, tileNormal, waterNormal, woodMap,
} from './textures';

// cámara compartida con ground.ts (escala continua de las personas según su línea de suelo)
export const YH = RIG.YH;
const Y_NEAR = RIG.Y_NEAR;
const FOV = RIG.FOV;
const BOX_UNITS = RIG.BOX_UNITS; // alto del encuadre del sprite en unidades de mundo

export interface BakedScene { bg: string; fg: string | null; fgTop: number; ms: number; tiles: number; calls: number; triangles: number }
const baked = new Map<string, Promise<BakedScene | null>>();
const done = new Map<string, BakedScene>();
/** Última medición de horneado (QA). */
export let lastBake: { scene: SceneId; ms: number; tiles: number; calls: number; triangles: number; w: number; h: number; bloom: BloomStats | null; decor?: { kinds: number; copies: number; meshes: number; calls: number } } | null = null;
/** Bloom real del horneado (solo fondo): resolución del pase, ms y umbral. */
export interface BloomStats { w: number; h: number; ms: number; threshold: number; strength: number }

if (typeof window !== 'undefined') {
  const w = window as unknown as { __ft3dBake?: unknown };
  // QA: hornea sin caché (para medir tiempo y fugas)
  // (keep = true devuelve las URLs de las imágenes para capturas; quien llama las revoca)
  w.__ft3dBake = (seed: number, W = 2900, H = 1450, scene: SceneId = 'park', keep = false) => doBake(scene, W, H, seed).then((r) => {
    if (r && !keep) { URL.revokeObjectURL(r.bg); if (r.fg) URL.revokeObjectURL(r.fg); }
    return r && { ms: r.ms, tiles: r.tiles, calls: r.calls, triangles: r.triangles, bloom: lastBake?.bloom ?? null, ...(keep ? { bg: r.bg, fg: r.fg, fgTop: r.fgTop } : {}) };
  });
}

export function has3DScene(scene: SceneId): boolean {
  return scene in BUILDERS;
}
export function peekScene(scene: SceneId, w: number, h: number, seed: number): BakedScene | undefined {
  return done.get(sceneKey(scene, w, h, seed));
}
const sceneKey = (scene: SceneId, w: number, h: number, seed: number) => `${scene}|${w}|${h}|${seed}|${quality()}`;
const isLite = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
/** Escala de resolución del horneado: en móvil, versión ligera (menos píxeles, sombras y props). */
const quality = () => (isLite() ? 0.6 : 1);

/** Hornea (o devuelve de caché) el fondo 3D. `null` si no hay WebGL o la escena aún no es 3D. */
export function bakeScene(scene: SceneId, w: number, h: number, seed: number): Promise<BakedScene | null> {
  if (!has3DScene(scene)) return Promise.resolve(null);
  const k = sceneKey(scene, w, h, seed);
  let p = baked.get(k);
  if (!p) {
    p = doBake(scene, w, h, seed).then((r) => {
      if (r) {
        done.set(k, r);
        if (done.size > 4) {
          const [k0, v0] = done.entries().next().value as [string, BakedScene];
          URL.revokeObjectURL(v0.bg);
          if (v0.fg) URL.revokeObjectURL(v0.fg);
          done.delete(k0);
          baked.delete(k0);
        }
      } else baked.delete(k);
      return r;
    }).catch((e) => { console.error('[findthem3d] escena', e); baked.delete(k); return null; });
    baked.set(k, p);
  }
  return p;
}

// ───────────────────────── cámara coherente con las bandas ─────────────────────────

interface Rig { cam: THREE.PerspectiveCamera; ground: (xf: number, yf: number) => THREE.Vector3; at: (xf: number, yf: number, dist: number) => THREE.Vector3 }

function makeRig(W: number, H: number): Rig {
  const F = H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180);
  const tanT = ((0.5 - YH) * H) / F;
  const th = Math.atan(tanT);
  const z1 = (BOX_UNITS * F) / CHAR_H;
  const c = (F * tanT + (Y_NEAR - 0.5) * H) * Math.cos(th) * (z1 / F);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.5, 2000);
  cam.position.set(0, c, 0);
  cam.rotation.set(-th, 0, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const ray = (xf: number, yf: number) => {
    const v = new THREE.Vector3(xf * 2 - 1, 1 - yf * 2, 0.5).unproject(cam);
    return v.sub(cam.position).normalize();
  };
  return {
    cam,
    ground: (xf, yf) => {
      const d = ray(xf, yf);
      const t = -cam.position.y / Math.min(-1e-4, d.y);
      return cam.position.clone().addScaledVector(d, t);
    },
    at: (xf, yf, dist) => cam.position.clone().addScaledVector(ray(xf, yf), dist),
  };
}

// ───────────────────────── kit de props del parque ─────────────────────────

class Bag {
  geos: THREE.BufferGeometry[] = [];
  mats: THREE.Material[] = [];
  g<T extends THREE.BufferGeometry>(x: T): T { this.geos.push(x); return x; }
  m<T extends THREE.Material>(x: T): T { this.mats.push(x); return x; }
  fns: (() => void)[] = [];
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.fns.forEach((f) => f()); }
}

/** Colorea vértices (oclusión falsa: más oscuro abajo, variación de tono). */
function vcolor(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => [number, number, number]): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const [r, gg, b] = f(p);
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function strip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  // mergeGeometries exige los mismos atributos
  const keep = new Set(['position', 'normal', 'uv', 'color']);
  Object.keys(g.attributes).forEach((k) => { if (!keep.has(k)) g.deleteAttribute(k); });
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((g.getAttribute('position') as THREE.BufferAttribute).count * 2), 2));
  if (!g.getAttribute('color')) vcolor(g, () => [1, 1, 1]);
  return g.index ? g.toNonIndexed() : g;
}
function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const ready = parts.map(strip);
  const m = mergeGeometries(ready, false);
  parts.forEach((p) => p.dispose());
  ready.forEach((p) => p.dispose());
  return m;
}

function canopy(rng: () => number, R: number, tone: number, detail = 2): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = 6 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const ico = new THREE.IcosahedronGeometry(R * (0.45 + rng() * 0.3), detail);
    ico.deleteAttribute('normal');
    ico.deleteAttribute('uv');
    const s = mergeVertices(ico);
    ico.dispose();
    const pos = s.getAttribute('position') as THREE.BufferAttribute;
    const seed = rng() * 100;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const l = Math.hypot(x, y, z);
      const d = 1 + (fbm(x / l * 0.5 + 0.5, y / l * 0.5 + 0.5 + seed, 3, 7, 2) - 0.5) * 0.5 + (fbm(z / l * 0.5 + 0.5, x / l * 0.5 + 0.5, 8, 9, 1) - 0.5) * 0.12;
      pos.setXYZ(k, x * d, y * d, z * d);
    }
    s.computeVertexNormals();
    const a = (i / n) * Math.PI * 2 + rng();
    const rr = i === 0 ? 0 : R * (0.35 + rng() * 0.25);
    s.translate(Math.cos(a) * rr, (i === 0 ? 0.15 : rng() * 0.5 - 0.15) * R, Math.sin(a) * rr * 0.8);
    parts.push(s);
  }
  const g = merged(parts);
  return vcolor(g, (p) => {
    const k = 0.62 + 0.5 * THREE.MathUtils.clamp((p.y / R + 0.6) / 1.4, 0, 1);
    const v = 0.9 + fbm(p.x * 0.3 + 3, p.z * 0.3 + p.y * 0.2, 4, 5, 2) * 0.2;
    return [0.3 * k * tone * v, 0.5 * k * tone * v, 0.22 * k * v];
  });
}

function bench(bag: Bag): { wood: THREE.BufferGeometry; iron: THREE.BufferGeometry } {
  const w: THREE.BufferGeometry[] = [], i: THREE.BufferGeometry[] = [];
  const L = 2.0;
  for (const z of [-0.12, 0.02, 0.16]) { const b = new RoundedBoxGeometry(L, 0.05, 0.12, 2, 0.02); b.translate(0, 0.5, z); w.push(b); }
  for (const y of [0.72, 0.88]) { const b = new RoundedBoxGeometry(L, 0.1, 0.04, 2, 0.015); b.translate(0, y, -0.2); b.rotateX(-0.08); w.push(b); }
  for (const x of [-0.8, 0.8]) {
    const leg = new THREE.BoxGeometry(0.06, 0.5, 0.06); leg.translate(x, 0.25, 0.14); i.push(leg);
    const back = new THREE.BoxGeometry(0.06, 0.95, 0.06); back.translate(x, 0.47, -0.2); i.push(back);
    const arm = new THREE.BoxGeometry(0.06, 0.05, 0.42); arm.translate(x, 0.66, -0.02); i.push(arm);
  }
  return { wood: bag.g(merged(w)), iron: bag.g(merged(i)) };
}

function lamp(): { pole: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const p: THREE.BufferGeometry[] = [];
  const base = new THREE.CylinderGeometry(0.16, 0.22, 0.35, 12); base.translate(0, 0.17, 0); p.push(base);
  const pole = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 10); pole.translate(0, 2.0, 0); p.push(pole);
  const cap = new THREE.ConeGeometry(0.32, 0.3, 8); cap.translate(0, 4.35, 0); p.push(cap);
  const ring = new THREE.CylinderGeometry(0.22, 0.18, 0.08, 8); ring.translate(0, 3.85, 0); p.push(ring);
  const finial = new THREE.SphereGeometry(0.06, 8, 6); finial.translate(0, 4.55, 0); p.push(finial);
  const glass = new THREE.CylinderGeometry(0.24, 0.18, 0.42, 8); glass.translate(0, 4.08, 0);
  return { pole: merged(p), glass: merged([glass]) };
}

/** Cinta sobre el suelo a lo largo de una curva (caminos). */
function ribbon(pts: THREE.Vector3[], width: (t: number) => number, y: number, tile = 2.5, steps = 80): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let acc = 0;
  let prev = c.getPointAt(0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = c.getPointAt(t);
    acc += p.distanceTo(prev);
    prev = p;
    const tg = c.getTangentAt(t);
    const n = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    const w = width(t) / 2;
    pos.push(p.x - n.x * w, y, p.z - n.z * w, p.x + n.x * w, y, p.z + n.z * w);
    uv.push(0, acc / tile, (w * 2) / tile, acc / tile);
  }
  for (let i = 0; i < steps; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface SkyOpts { top: string; horizon: string; sun: string; sunDir: [number, number, number]; glow?: number; ground?: string }
const PARK_SKY: SkyOpts = { top: '#5e9bd8', horizon: '#d6e8f2', sun: '#fff3d6', sunDir: [-0.5, 0.35, -0.8], ground: '#5d7a44' };

function skyDome(bag: Bag, o: SkyOpts = PARK_SKY): THREE.Mesh {
  const mat = bag.m(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(o.top) }, uHorizon: { value: new THREE.Color(o.horizon) },
      uSun: { value: new THREE.Color(o.sun) }, uSunDir: { value: new THREE.Vector3(...o.sunDir).normalize() },
      uGlow: { value: o.glow ?? 0.18 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uGlow;
      void main(){
        float h = clamp(vDir.y * 1.6 + 0.02, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(max(0.0001, h), 0.55));
        float d = clamp(dot(normalize(vDir + vec3(1e-5)), uSunDir), 0.0, 1.0);
        col += uSun * (pow(max(0.0001, d), 600.0) * 0.8 + pow(max(0.0001, d), 6.0) * uGlow);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const m = new THREE.Mesh(bag.g(new THREE.SphereGeometry(1500, 32, 16)), mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

// ───────────────────────── composición del parque ─────────────────────────

/** `bloom`: bloom real (umbral sobre HDR) solo para el fondo horneado; nunca toca los sprites de personas. */
interface BloomOpts { strength: number; radius: number; threshold: number }
interface Built { scene: THREE.Scene; sky: SkyOpts; post?: { sat: number; mul: number; add: number }; bloom?: BloomOpts }
type Builder = (rig: Rig, W: number, seed: number, bag: Bag, lite: boolean) => Built;

/** Sol direccional con sombra que cubre las tres bandas (mapa más pequeño en la versión ligera). */
function addSun(scene: THREE.Scene, rig: Rig, off: THREE.Vector3, color: string, intensity: number, lite: boolean): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(color, intensity);
  const mid = rig.ground(0.5, 0.3);
  sun.position.copy(mid).add(off);
  sun.target.position.copy(mid);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 420;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  return sun;
}

function buildPark(rig: Rig, W: number, seed: number, bag: Bag, lite: boolean): Built {
  const rng = mulberry32(seed * 31 + 7);
  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#cfe1ec');
  scene.background = null;
  scene.fog = new THREE.FogExp2(horizon, 0.0019);
  scene.add(skyDome(bag));

  // luz: sol cálido con sombras + cielo/suelo + relleno
  addSun(scene, rig, new THREE.Vector3(-60, 90, 30), '#fff0d8', 2.6, lite);
  scene.add(new THREE.HemisphereLight('#cfe6ff', '#5d7a44', 1.0));
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.4);
  fill.position.set(40, 30, 60);
  scene.add(fill);

  // suelo: césped con franjas de segado y manchas (color de vértice) + normal
  const grass = grassMap(); grass.repeat.set(1, 1);
  const groundG = bag.g(new THREE.PlaneGeometry(2400, 2400, 120, 120));
  groundG.rotateX(-Math.PI / 2);
  groundG.translate(0, 0, -1000);
  {
    const pos = groundG.getAttribute('position') as THREE.BufferAttribute;
    const uv = groundG.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 4, pos.getZ(i) / 4);
    vcolor(groundG, (p) => {
      const k = 0.85 + fbm(p.x / 120 + 5, p.z / 120 + 5, 4, 3, 3) * 0.3;
      return [k, k, k * 0.95];
    });
  }
  const groundM = bag.m(new THREE.MeshStandardMaterial({ map: grass, normalMap: grassNormal(), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, vertexColors: true, envMapIntensity: 0.4 }));
  (groundM.map as THREE.Texture).wrapS = (groundM.map as THREE.Texture).wrapT = THREE.RepeatWrapping;
  // franjas de segado en espacio de mundo (sin coste de geometría ni aliasing por vértice)
  groundM.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vFtW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFtW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vFtW;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.95 + 0.1 * smoothstep(-0.25, 0.25, sin(vFtW.x * 0.42));');
  };
  groundM.customProgramCacheKey = () => 'ft-lawn-stripes';
  const ground = new THREE.Mesh(groundG, groundM);
  ground.receiveShadow = true;
  scene.add(ground);

  // caminos de grava con bordillo
  const gravelM = bag.m(new THREE.MeshStandardMaterial({ map: gravelMap(), normalMap: gravelNormal(), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, envMapIntensity: 0.4 }));
  const curbM = bag.m(new THREE.MeshStandardMaterial({ color: '#b8b2a6', roughness: 0.85 }));
  const addPath = (pts: THREE.Vector3[], wd: (t: number) => number) => {
    const edge = new THREE.Mesh(bag.g(ribbon(pts, (t) => wd(t) + 0.35, 0.02)), curbM);
    edge.receiveShadow = true;
    const path = new THREE.Mesh(bag.g(ribbon(pts, wd, 0.04)), gravelM);
    path.receiveShadow = true;
    scene.add(edge, path);
  };
  const xm = 0.42 + rng() * 0.16;
  addPath([rig.ground(xm - 0.05, 1.12), rig.ground(xm, 0.86), rig.ground(xm + 0.06, 0.62), rig.ground(0.5, 0.42), rig.ground(0.5, 0.3), rig.ground(0.5, 0.24)], (t) => 3.2 - t * 0.6);
  addPath([rig.ground(-0.15, 0.552), rig.ground(0.3, 0.556), rig.ground(0.7, 0.548), rig.ground(1.15, 0.553)], () => 2.4);

  // fuente al fondo del camino
  {
    const p = rig.ground(0.5, 0.265);
    const stone = bag.m(new THREE.MeshStandardMaterial({ color: '#cfc7b8', roughness: 0.7 }));
    const basin = new THREE.Mesh(bag.g(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(4.2, 0), new THREE.Vector2(4.4, 0.7), new THREE.Vector2(4.0, 0.75), new THREE.Vector2(3.9, 0.45), new THREE.Vector2(0, 0.45)], 40)), stone);
    const column = new THREE.Mesh(bag.g(new THREE.LatheGeometry([new THREE.Vector2(0.6, 0.4), new THREE.Vector2(0.35, 1.6), new THREE.Vector2(1.6, 1.9), new THREE.Vector2(1.7, 2.2), new THREE.Vector2(0.3, 2.25), new THREE.Vector2(0.2, 3.0), new THREE.Vector2(0.45, 3.2), new THREE.Vector2(0, 3.3)], 28)), stone);
    const water = new THREE.Mesh(bag.g(new THREE.CircleGeometry(3.95, 40)), bag.m(new THREE.MeshPhysicalMaterial({ color: '#5b93b8', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4 })));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.6;
    for (const m of [basin, column, water]) { m.position.x += p.x; m.position.z += p.z; m.castShadow = m !== water; m.receiveShadow = true; scene.add(m); }
  }

  // árboles en dos filas + fila lejana (canopias y troncos fusionados por material)
  const canopies: THREE.BufferGeometry[] = [], trunks: THREE.BufferGeometry[] = [], conifers: THREE.BufferGeometry[] = [];
  const addTree = (xf: number, yf: number, size: number, detail = 2) => {
    const p = rig.ground(xf, yf);
    if (rng() < 0.22) {
      const parts: THREE.BufferGeometry[] = [];
      const Hh = size * 1.5;
      for (let k = 0; k < 4; k++) { const c = new THREE.ConeGeometry(size * (0.55 - k * 0.1), Hh * 0.42, 9); c.translate(0, Hh * (0.3 + k * 0.2), 0); parts.push(c); }
      const g = vcolor(merged(parts), (q) => { const k = 0.6 + 0.4 * THREE.MathUtils.clamp(q.y / Hh, 0, 1); return [0.2 * k, 0.42 * k, 0.26 * k]; });
      g.translate(p.x, 0, p.z);
      conifers.push(g);
    } else {
      const c = canopy(rng, size * 0.55, 0.9 + rng() * 0.25, detail);
      c.translate(p.x, size * 0.95, p.z);
      canopies.push(c);
    }
    const tr = new THREE.CylinderGeometry(size * 0.05, size * 0.09, size * 0.85, 9);
    tr.translate(p.x, size * 0.42, p.z);
    trunks.push(tr);
  };
  const N1 = Math.round(W / 120), N2 = Math.round(W / 250), N0 = Math.round(W / (lite ? 80 : 50));
  for (let i = 0; i < N0; i++) addTree((i + rng() * 0.8) / N0 - 0.05, 0.152 + rng() * 0.02, 14 + rng() * 7, 1);
  for (let i = 0; i < N1; i++) addTree((i + 0.2 + rng() * 0.6) / N1 - 0.02, 0.2 + rng() * 0.04, 10 + rng() * 4, lite ? 1 : 2);
  for (let i = 0; i < N2; i++) {
    const xf = (i + 0.15 + rng() * 0.7) / N2;
    if (Math.abs(xf - 0.5) < 0.07) continue; // deja ver la fuente
    addTree(xf, 0.29 + rng() * 0.04, 8 + rng() * 3);
  }
  const leafM = bag.m(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.5 }));
  const barkM = bag.m(new THREE.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.95, normalMap: barkNormal() }));
  for (const [list, mat] of [[canopies, leafM], [conifers, leafM], [trunks, barkM]] as const) {
    if (!list.length) continue;
    const m = new THREE.Mesh(bag.g(merged(list)), mat);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // setos, bancos y farolas en la fila trasera
  const hedgeM = bag.m(new THREE.MeshStandardMaterial({ color: '#3f6b33', roughness: 0.9, normalMap: leafNormal(), normalScale: new THREE.Vector2(1.2, 1.2) }));
  const hedges: THREE.BufferGeometry[] = [];
  for (let x = -0.1; x < 1.1; x += 0.11) {
    if (Math.abs(x + 0.05 - 0.5) < 0.06) continue;
    const a = rig.ground(x, 0.385), b = rig.ground(x + 0.1, 0.385);
    const len = a.distanceTo(b);
    const g = new RoundedBoxGeometry(len, 0.9, 1.0, 3, 0.4);
    g.translate((a.x + b.x) / 2, 0.45, a.z);
    hedges.push(g);
  }
  const hm = new THREE.Mesh(bag.g(merged(hedges)), hedgeM);
  hm.castShadow = true; hm.receiveShadow = true;
  scene.add(hm);

  const { wood, iron } = bench(bag);
  const woodM = bag.m(new THREE.MeshStandardMaterial({ map: woodMap(), roughness: 0.7 }));
  const ironM = bag.m(new THREE.MeshStandardMaterial({ color: '#2a2f2c', roughness: 0.45, metalness: 0.7 }));
  const nB = Math.max(2, Math.round(W / 650));
  const benchSpots: number[] = [];
  for (let i = 0; i < nB; i++) benchSpots.push((i + 0.5) / nB + (rng() - 0.5) * 0.08);
  const bw = new THREE.InstancedMesh(wood, woodM, benchSpots.length), bi = new THREE.InstancedMesh(iron, ironM, benchSpots.length);
  benchSpots.forEach((xf, i) => {
    const p = rig.ground(Math.abs(xf - 0.5) < 0.07 ? xf + 0.12 : xf, 0.37);
    const m = new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(1.1, 1.1, 1.1));
    bw.setMatrixAt(i, m); bi.setMatrixAt(i, m);
  });
  for (const m of [bw, bi]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

  const lp = lamp();
  bag.g(lp.pole); bag.g(lp.glass);
  const poleM = bag.m(new THREE.MeshStandardMaterial({ color: '#1f2a26', roughness: 0.4, metalness: 0.8 }));
  const glassM = bag.m(new THREE.MeshStandardMaterial({ color: '#fff4d8', emissive: '#ffd58a', emissiveIntensity: 0.6, roughness: 0.2 }));
  const nL = Math.max(3, Math.round(W / 480));
  const lpole = new THREE.InstancedMesh(lp.pole, poleM, nL), lglass = new THREE.InstancedMesh(lp.glass, glassM, nL);
  for (let i = 0; i < nL; i++) {
    const p = rig.ground((i + 0.5) / nL + 0.04, 0.375);
    const m = new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(1.15, 1.15, 1.15));
    lpole.setMatrixAt(i, m); lglass.setMatrixAt(i, m);
  }
  lpole.castShadow = true;
  scene.add(lpole, lglass);

  // colinas y ciudad lejanas (la niebla las funde con el cielo)
  const farM = bag.m(new THREE.MeshStandardMaterial({ color: '#6f9a63', roughness: 1 }));
  for (let i = 0; i < 6; i++) {
    const g = bag.g(new THREE.SphereGeometry(1, 24, 12));
    const hill = new THREE.Mesh(g, farM);
    const p = rig.ground(i / 5, 0.152);
    hill.position.set(p.x, -14, p.z - 60);
    hill.scale.set(160 + rng() * 80, 46 + rng() * 20, 60);
    scene.add(hill);
  }
  const cityM = bag.m(new THREE.MeshStandardMaterial({ color: '#9fb3c4', roughness: 0.8 }));
  const towers: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const p = rig.ground(rng() * 1.1 - 0.05, 0.146);
    const h = 30 + rng() * 60, w = 14 + rng() * 16;
    const b = new THREE.BoxGeometry(w, h, w);
    b.translate(p.x, h / 2 + 6, p.z - 60);
    towers.push(b);
  }
  scene.add(new THREE.Mesh(bag.g(merged(towers)), cityM));

  // nubes
  const cloudM = bag.m(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 0.55, roughness: 1, fog: false }));
  const clouds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const c = rig.at(rng(), 0.01 + rng() * 0.07, 900);
    for (let k = 0; k < 5; k++) {
      const s = new THREE.SphereGeometry(18 + rng() * 14, 12, 8);
      s.scale(1.6, 0.8, 1);
      s.translate(c.x + (k - 2) * 26 + rng() * 10, c.y + rng() * 8, c.z);
      clouds.push(s);
    }
  }
  scene.add(new THREE.Mesh(bag.g(merged(clouds)), cloudM));

  // detalle a ras de suelo en las bandas: matas de hierba y flores (instanciadas)
  const tuft = (() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const c = new THREE.ConeGeometry(0.035, 0.32 + k * 0.03, 3);
      c.translate(0, 0.16, 0);
      c.rotateZ((k - 2) * 0.22);
      c.rotateY(k * 1.3);
      parts.push(c);
    }
    return bag.g(merged(parts));
  })();
  const tuftM = bag.m(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
  const nT = Math.round(W / (lite ? 18 : 10));
  const tufts = new THREE.InstancedMesh(tuft, tuftM, nT);
  const col = new THREE.Color();
  for (let i = 0; i < nT; i++) {
    const p = rig.ground(rng(), 0.4 + rng() * 0.62);
    const s = 0.9 + rng() * 0.9;
    tufts.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * 6, 0)), new THREE.Vector3(s, s, s)));
    tufts.setColorAt(i, col.setRGB(0.22 + rng() * 0.08, 0.42 + rng() * 0.1, 0.17));
  }
  tufts.receiveShadow = true;
  scene.add(tufts);

  const flowerG = bag.g(new THREE.SphereGeometry(0.075, 8, 6));
  const flowerM = bag.m(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }));
  const FC = ['#f2efe6', '#efd36a', '#e79ab4', '#b49ad8'];
  const nF = Math.round(W / (lite ? 7 : 4));
  const flowers = new THREE.InstancedMesh(flowerG, flowerM, nF);
  let fi = 0;
  const clusters = Math.round(W / 120);
  for (let c = 0; c < clusters && fi < nF; c++) {
    const center = rig.ground(rng(), c < clusters * 0.4 ? 0.39 + rng() * 0.02 : 0.42 + rng() * 0.58);
    const hue = FC[Math.floor(rng() * FC.length)] as string;
    for (let k = 0; k < 12 && fi < nF; k++, fi++) {
      const p = center.clone().add(new THREE.Vector3((rng() - 0.5) * 1.6, 0.06 + rng() * 0.12, (rng() - 0.5) * 1.0));
      flowers.setMatrixAt(fi, new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(1, 0.7, 1)));
      flowers.setColorAt(fi, col.set(hue));
    }
  }
  flowers.count = fi;
  scene.add(flowers);

  // primer plano: matas en el borde inferior (capa 1, imagen aparte con alfa)
  const fg = new THREE.Group();
  const bushes: THREE.BufferGeometry[] = [];
  for (let x = -0.04; x < 1.04; x += 0.018 + rng() * 0.02) {
    const p = rig.ground(x, 1.012 + rng() * 0.01);
    const g = canopy(rng, 0.38 + rng() * 0.18, 0.85 + rng() * 0.2);
    g.translate(p.x, 0.12, p.z);
    bushes.push(g);
  }
  const fgM = bag.m(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: leafNormal() }));
  const fgMesh = new THREE.Mesh(bag.g(merged(bushes)), fgM);
  fgMesh.layers.set(1);
  fg.add(fgMesh);
  scene.add(fg);

  // atrezo del fondo (y < 0,4, detrás de la banda lejana): bicis, carrito de helados, bebederos, jardineras,
  // señales, columpios; papeleras solo aquí al fondo (tipo ancla)
  {
    const G = (xf: number, yf: number) => rig.ground(xf, yf);
    addDecor(scene, bag, [
      ['swings', G(0.2, 0.3), 1.2, 0.1], ['ice_cream_cart', G(0.62, 0.355), 1.1, -0.3], ['bike_rack', G(0.36, 0.36), 1.1, 0.2],
      ['bike_rack', G(0.86, 0.358), 1.1, -0.2], ['planter', G(0.45, 0.38), 1.2], ['planter', G(0.56, 0.38), 1.2], ['planter', G(0.08, 0.372), 1.2, 0.3],
      ['planter', G(0.94, 0.372), 1.2, -0.3], ['drinking_fountain', G(0.27, 0.375), 1.2], ['drinking_fountain', G(0.74, 0.37), 1.2],
      ['signpost', G(0.455, 0.33), 1.1, 0.3], ['signpost', G(0.13, 0.345), 1.1, -0.2], ['ice_cream_cart', G(0.04, 0.33), 1.1, 0.4],
      ['anchor:bin', G(0.31, 0.378), 1.0], ['anchor:bin', G(0.69, 0.376), 1.0], ['anchor:bin', G(0.98, 0.37), 1.0], ['swings', G(0.8, 0.29), 1.2, -0.15],
    ], lite);
  }

  return { scene, sky: PARK_SKY };
}

// ───────────────────────── utilidades comunes ─────────────────────────

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M4 = (p: THREE.Vector3, s: THREE.Vector3 | number = 1, ry = 0, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s);

/** Capa de las fuentes de luz que alimentan el bloom (el resto de la escena no brilla). */
const BLOOM_LAYER = 2;
const lit = <T extends THREE.Object3D>(o: T): T => { o.layers.enable(BLOOM_LAYER); return o; };
/** Malla instanciada a partir de matrices (y colores opcionales). */
function inst(geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], cols?: THREE.Color[], shadow = true): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, ms.length));
  ms.forEach((x, i) => m.setMatrixAt(i, x));
  if (cols) cols.forEach((c, i) => m.setColorAt(i, c));
  m.count = ms.length;
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
/**
 * Atrezo decorativo instanciado: cada modelo (decor.ts, o un ancla solo para el fondo lejano) se construye una
 * vez y cada una de sus mallas se convierte en una InstancedMesh con todas las copias (draw calls = mallas del
 * modelo, no copias). En móvil se coloca una de cada dos copias.
 */
type DecorItem = [kind: DecorKind | `anchor:${AnchorType}`, p: THREE.Vector3, s?: number, ry?: number];
let decorStats = { kinds: 0, copies: 0, meshes: 0, calls: 0 };
const isPlain = (m: THREE.Material): m is THREE.MeshStandardMaterial => {
  const x = m as THREE.MeshStandardMaterial;
  return !!x.isMeshStandardMaterial && !x.map && !x.transparent && !(x.emissiveIntensity > 0 && x.emissive.getHex() !== 0);
};
function addDecor(scene: THREE.Scene, bag: Bag, items: DecorItem[], lite: boolean) {
  const by = new Map<string, DecorItem[]>();
  items.forEach((it, i) => { if (lite && i % 2) return; const l = by.get(it[0]) ?? []; l.push(it); by.set(it[0], l); });
  // las piezas lisas (sin textura, opacas, sin emisión) de TODO el atrezo se funden en una sola malla con color
  // de vértice (1 draw call); el resto (lonas, rótulos, cristal, luces) va instanciado por malla del modelo
  const plain: { geo: THREE.BufferGeometry; rough: number; metal: number }[] = [];
  const col = new THREE.Color();
  for (const [kind, list] of by) {
    const model = kind.startsWith('anchor:') ? buildAnchor(kind.slice(7) as AnchorType) : buildDecor(kind as DecorKind);
    bag.fns.push(() => model.dispose());
    model.root.updateMatrixWorld(true);
    const place = list.map(([, p, sc = 1, ry = 0]) => M4(p, sc, ry));
    model.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      decorStats.meshes++;
      if (isPlain(mat)) {
        col.copy(mat.color);
        for (const P of place) {
          const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
          for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
          g.applyMatrix4(P.clone().multiply(m.matrixWorld));
          const n = g.getAttribute('position').count;
          const c = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
          g.setAttribute('color', new THREE.BufferAttribute(c, 3));
          plain.push({ geo: g, rough: mat.roughness, metal: mat.metalness });
        }
        return;
      }
      const im = inst(m.geometry, mat, place.map((P) => P.clone().multiply(m.matrixWorld)), undefined, m.castShadow);
      im.receiveShadow = true;
      scene.add(im);
      decorStats.calls++;
    });
    decorStats.kinds++;
    decorStats.copies += list.length;
  }
  if (plain.length) {
    // dos cubos de material: mate y metálico
    for (const metal of [false, true]) {
      const parts = plain.filter((x) => (x.metal > 0.45) === metal).map((x) => x.geo);
      if (!parts.length) continue;
      const g = bag.g(mergeGeometries(parts) as THREE.BufferGeometry);
      const mesh = new THREE.Mesh(g, std(bag, { vertexColors: true, roughness: metal ? 0.4 : 0.65, metalness: metal ? 0.6 : 0.05 }));
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      decorStats.calls++;
    }
    plain.forEach((x) => x.geo.dispose());
  }
}
/** Curva colgante entre dos puntos (cables, banderines, guirnaldas). */
function catenary(a: THREE.Vector3, b: THREE.Vector3, sag: number, n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)));
  }
  return out;
}
/** Plano de suelo grande con UV en unidades de mundo / tile. */
function groundPlane(bag: Bag, w: number, d: number, zc: number, tile: number, seg = 60): THREE.BufferGeometry {
  const g = bag.g(new THREE.PlaneGeometry(w, d, seg, seg));
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, zc);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile, pos.getZ(i) / tile);
  return g;
}
function std(bag: Bag, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return bag.m(new THREE.MeshStandardMaterial({ envMapIntensity: 0.5, ...o }));
}
/** Fila de árboles lejanos (silueta en la niebla). */
function farTrees(rig: Rig, W: number, rng: () => number, bag: Bag, yf: number, tone: [number, number, number], scene: THREE.Scene, every = 60) {
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.round(W / every);
  for (let i = 0; i < n; i++) {
    const p = rig.ground((i + rng()) / n - 0.05, yf + rng() * 0.01);
    const c = canopy(rng, 7 + rng() * 5, 0.8, 1);
    c.translate(p.x, 9 + rng() * 3, p.z);
    parts.push(c);
  }
  const g = bag.g(merged(parts));
  vcolor(g, (q) => { const k = 0.7 + 0.3 * THREE.MathUtils.clamp(q.y / 20, 0, 1); return [tone[0] * k, tone[1] * k, tone[2] * k]; });
  scene.add(new THREE.Mesh(g, std(bag, { vertexColors: true, roughness: 0.9 })));
}

// ───────────────────────── estación ─────────────────────────

function buildStation(rig: Rig, _W: number, seed: number, bag: Bag, lite: boolean): Built {
  const rng = mulberry32(seed * 31 + 11);
  const scene = new THREE.Scene();
  const sky: SkyOpts = { top: '#7ea6cc', horizon: '#dde6ec', sun: '#fff6e6', sunDir: [-0.35, 0.45, -0.8], ground: '#8a8378' };
  scene.fog = new THREE.FogExp2('#d8e1e7', 0.0026);
  scene.add(skyDome(bag, sky));
  addSun(scene, rig, V(-55, 95, 35), '#fff3e0', 2.3, lite);
  scene.add(new THREE.HemisphereLight('#e2ecff', '#8a8378', 1.05));
  const fill = new THREE.DirectionalLight('#d6e2ff', 0.45);
  fill.position.set(40, 30, 60);
  scene.add(fill);

  const zE = rig.ground(0.5, 0.385).z; // borde de nuestro andén
  const SPAN = 900;
  const RAIL_Y = -1.15;
  // andén: baldosa + banda táctil + bordillo blanco
  const tile = tileMap(), tileN = tileNormal();
  const plat = new THREE.Mesh(groundPlane(bag, SPAN, 140, zE + 70, 2.4), std(bag, { map: tile, normalMap: tileN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.62, envMapIntensity: 0.7 }));
  plat.receiveShadow = true;
  scene.add(plat);
  const tact = new THREE.Mesh(groundPlane(bag, SPAN, 0.75, zE + 0.95, 0.75, 1), std(bag, { map: tactileMap(), normalMap: tactileNormal(), roughness: 0.7 }));
  tact.position.y = 0.012;
  tact.receiveShadow = true;
  const coping = new THREE.Mesh(bag.g(new THREE.BoxGeometry(SPAN, 0.12, 0.5)), std(bag, { color: '#e9e6de', roughness: 0.6 }));
  coping.position.set(0, -0.05, zE + 0.25);
  const face = new THREE.Mesh(bag.g(new THREE.BoxGeometry(SPAN, -RAIL_Y, 0.4)), std(bag, { color: '#9a958c', roughness: 0.9 }));
  face.position.set(0, RAIL_Y / 2, zE + 0.1);
  scene.add(tact, coping, face);

  // vías: balasto, traviesas instanciadas, carriles
  const zT1 = zE - 2.7, zT2 = zE - 7.0, zF = zE - 9.6;
  const bed = new THREE.Mesh(groundPlane(bag, SPAN, zE - zF, (zE + zF) / 2, 1.6, 2), std(bag, { map: ballastMap(), normalMap: ballastNormal(), roughness: 0.95 }));
  bed.position.y = RAIL_Y;
  bed.receiveShadow = true;
  scene.add(bed);
  const sleeperG = bag.g(new THREE.BoxGeometry(0.28, 0.14, 2.5));
  const sleepers: THREE.Matrix4[] = [];
  const railX = 160;
  for (const zt of [zT1, zT2]) for (let x = -railX; x <= railX; x += 0.75) sleepers.push(M4(V(x, RAIL_Y + 0.07, zt)));
  scene.add(inst(sleeperG, std(bag, { color: '#8c877e', roughness: 0.85 }), sleepers, undefined, false));
  const railG = bag.g(new THREE.BoxGeometry(SPAN, 0.16, 0.1));
  const railM = std(bag, { color: '#b9bcc0', metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 });
  for (const zt of [zT1, zT2]) for (const dz of [-0.72, 0.72]) {
    const r = new THREE.Mesh(railG, railM);
    r.position.set(0, RAIL_Y + 0.22, zt + dz);
    r.receiveShadow = true;
    scene.add(r);
  }
  // catenaria: postes entre vías y dos hilos
  const mastG = bag.g(new THREE.BoxGeometry(0.22, 7.6, 0.22));
  const armG = bag.g(new THREE.BoxGeometry(0.12, 0.12, 6.2));
  const steel = std(bag, { color: '#6d7479', metalness: 0.6, roughness: 0.5 });
  const masts: THREE.Matrix4[] = [], arms: THREE.Matrix4[] = [];
  for (let x = -150; x <= 150; x += 32 + rng() * 4) { masts.push(M4(V(x, RAIL_Y + 3.8, (zT1 + zT2) / 2))); arms.push(M4(V(x, RAIL_Y + 7.1, (zT1 + zT2) / 2))); }
  scene.add(inst(mastG, steel, masts), inst(armG, steel, arms));
  const wireG = bag.g(new THREE.BoxGeometry(SPAN, 0.05, 0.05));
  for (const zt of [zT1, zT2]) { const wm = new THREE.Mesh(wireG, steel); wm.position.set(0, RAIL_Y + 6.7, zt); scene.add(wm); }

  // tren en la vía lejana: 3 coches que llegan hasta el centro (la otra mitad deja ver el andén y la marquesina)
  {
    const L = 22, Hh = 3.5, D = 2.9;
    const body = bag.g(new RoundedBoxGeometry(L, Hh, D, 3, 0.45));
    const band = bag.g(new THREE.BoxGeometry(L - 1.2, 1.05, D + 0.04));
    const stripe = bag.g(new THREE.BoxGeometry(L - 0.6, 0.32, D + 0.05));
    const skirt = bag.g(new THREE.BoxGeometry(L - 0.8, 0.6, D - 0.2));
    const door = bag.g(new THREE.BoxGeometry(1.3, 2.3, D + 0.07));
    const bm: THREE.Matrix4[] = [], wm: THREE.Matrix4[] = [], sm: THREE.Matrix4[] = [], km: THREE.Matrix4[] = [], dm: THREE.Matrix4[] = [];
    const y0 = RAIL_Y + 0.75;
    const nose = rig.ground(0.42 + rng() * 0.06, 0.3).x;
    for (let i = 0; i < 4; i++) {
      const x = nose - L / 2 - i * (L + 0.7);
      bm.push(M4(V(x, y0 + Hh / 2 + 0.25, zT2)));
      wm.push(M4(V(x - (i === 0 ? 0.8 : 0), y0 + Hh * 0.66, zT2), i === 0 ? V((L - 2.8) / (L - 1.2), 1, 1) : 1));
      sm.push(M4(V(x, y0 + Hh * 0.3, zT2)));
      km.push(M4(V(x, y0, zT2)));
      for (const dx of [-L * 0.3, L * 0.3]) dm.push(M4(V(x + dx, y0 + 1.5, zT2)));
    }
    const glass = bag.m(new THREE.MeshPhysicalMaterial({ color: '#1d2a33', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#2e3f4a', emissiveIntensity: 0.25, envMapIntensity: 1.3 }));
    scene.add(
      inst(body, std(bag, { color: '#dfe3e6', metalness: 0.35, roughness: 0.35, envMapIntensity: 0.9 }), bm),
      inst(band, glass, wm, undefined, false),
      inst(stripe, std(bag, { color: '#3f6d96', roughness: 0.4 }), sm, undefined, false),
      inst(skirt, std(bag, { color: '#33383c', roughness: 0.7 }), km),
      inst(door, std(bag, { color: '#a9b1b7', metalness: 0.3, roughness: 0.4 }), dm, undefined, false),
    );
    // cabina: frontal amarillo, parabrisas y faros
    const cab = new THREE.Group();
    cab.position.set(nose, y0, zT2);
    const yel = new THREE.Mesh(bag.g(new RoundedBoxGeometry(0.5, 2.2, D - 0.1, 2, 0.2)), std(bag, { color: '#f2c230', roughness: 0.45 }));
    yel.position.set(-0.05, 1.35, 0);
    const ws = new THREE.Mesh(bag.g(new THREE.BoxGeometry(0.3, 1.0, D - 0.5)), glass);
    ws.position.set(0.02, Hh * 0.68, 0);
    const lampG = bag.g(new THREE.CircleGeometry(0.16, 12));
    lampG.rotateY(Math.PI / 2);
    const lampM = std(bag, { color: '#fffbe8', emissive: '#fff4cc', emissiveIntensity: 1.2 });
    for (const dz of [-0.9, 0.9]) { const l = new THREE.Mesh(lampG, lampM); l.position.set(0.22, 0.85, dz); cab.add(l); }
    cab.add(yel, ws);
    scene.add(cab);
  }

  // andén lejano con marquesina, columnas, reloj, carteles en blanco y bancos
  {
    const fp = new THREE.Mesh(groundPlane(bag, SPAN, 9, zF - 4.5, 2.4, 2), std(bag, { map: tile, normalMap: tileN, roughness: 0.62 }));
    fp.receiveShadow = true;
    const fface = new THREE.Mesh(bag.g(new THREE.BoxGeometry(SPAN, -RAIL_Y, 0.4)), std(bag, { color: '#9a958c', roughness: 0.9 }));
    fface.position.set(0, RAIL_Y / 2, zF - 0.1);
    const ftact = new THREE.Mesh(groundPlane(bag, SPAN, 0.75, zF - 0.95, 0.75, 1), std(bag, { map: tactileMap(), roughness: 0.7 }));
    ftact.position.y = 0.012;
    scene.add(fp, fface, ftact);
    // marquesina: columnas de fundición con ménsulas, cubierta inclinada hacia la cámara (chapa
    // acanalada con franjas de vidrio y nervios), canalón y faldón dentado; proyecta sombra en el andén
    const XR = 72; // basta con cubrir el encuadre (±~50 a esta distancia)
    const green = std(bag, { color: '#2f5550', metalness: 0.5, roughness: 0.45 });
    const zc = zF - 4.0, zf0 = zF + 0.35, zb = zF - 8.6, yF = 6.0, yB = 9.4;
    const roofY = (z: number) => yF + ((zf0 - z) / (zf0 - zb)) * (yB - yF);
    const slope = Math.atan2(yB - yF, zf0 - zb);
    const depth = Math.hypot(yB - yF, zf0 - zb);
    const cols: THREE.Matrix4[] = [], bases: THREE.Matrix4[] = [], caps: THREE.Matrix4[] = [], brk: THREE.Matrix4[] = [];
    const ribs: THREE.Matrix4[] = [], metal: THREE.Matrix4[] = [], glazing: THREE.Matrix4[] = [], lamps: THREE.Matrix4[] = [];
    const colH = roofY(zc) - 0.35;
    for (let x = -XR; x <= XR; x += 9) {
      cols.push(M4(V(x, colH / 2, zc)));
      bases.push(M4(V(x, 0.3, zc)));
      caps.push(M4(V(x, colH - 0.15, zc)));
      for (const d of [-1, 1]) brk.push(M4(V(x, colH - 1.0, zc + d * 1.0), 1, d > 0 ? 0 : Math.PI));
      lamps.push(M4(V(x + 4.5, roofY(zF - 1) - 0.9, zF - 1)));
    }
    const mid = (zf0 + zb) / 2;
    for (let x = -XR; x <= XR; x += 4.5) {
      metal.push(M4(V(x + 1.1, roofY(mid) + 0.02, mid), 1, 0, -slope));
      glazing.push(M4(V(x - 1.15, roofY(mid) - 0.02, mid), 1, 0, -slope));
      for (const dx of [-2.25, 0]) ribs.push(M4(V(x + dx, roofY(mid) + 0.1, mid), 1, 0, -slope));
    }
    const colG = bag.g(new THREE.CylinderGeometry(0.17, 0.2, colH, 12));
    const baseG = bag.g(new THREE.CylinderGeometry(0.34, 0.4, 0.6, 12));
    const capG = bag.g(new THREE.CylinderGeometry(0.42, 0.2, 0.35, 12));
    const brG = bag.g(new THREE.TorusGeometry(1.0, 0.08, 6, 12, Math.PI / 2));
    brG.rotateY(Math.PI / 2);
    brG.translate(0, 0, -1.0);
    const corr = new THREE.BoxGeometry(2.25, 0.1, depth, 12, 1, 1);
    {
      const ps = corr.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < ps.count; i++) if (ps.getY(i) > 0) ps.setY(i, ps.getY(i) + 0.05 * Math.cos((ps.getX(i) / 2.25) * Math.PI * 12));
      corr.computeVertexNormals();
    }
    scene.add(
      inst(colG, green, cols), inst(baseG, green, bases), inst(capG, green, caps), inst(brG, green, brk),
      inst(bag.g(corr), std(bag, { color: '#b8c0c4', metalness: 0.55, roughness: 0.42, envMapIntensity: 1.1 }), metal),
      inst(bag.g(new THREE.BoxGeometry(2.25, 0.06, depth)), bag.m(new THREE.MeshPhysicalMaterial({ color: '#7fa3b4', roughness: 0.12, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.5, envMapIntensity: 1.4 })), glazing, undefined, false),
      inst(bag.g(new THREE.BoxGeometry(0.14, 0.18, depth + 0.1)), green, ribs),
    );
    // vigas bajo la cubierta (se ven a través del vidrio y bajo el alero)
    const beamF = new THREE.Mesh(bag.g(new THREE.BoxGeometry(XR * 2 + 4, 0.45, 0.3)), green);
    beamF.position.set(0, roofY(zc) - 0.45, zc);
    // canalón + faldón dentado (borde frontal bien visible) con remate verde
    const gutter = new THREE.Mesh(bag.g(new THREE.BoxGeometry(XR * 2 + 4, 0.32, 0.4)), green);
    gutter.position.set(0, yF + 0.05, zf0 + 0.1);
    const valH = 1.15;
    const val = new THREE.Mesh(bag.g(new THREE.BoxGeometry(XR * 2 + 4, valH, 0.08)), std(bag, { color: '#2c5a4f', roughness: 0.6 }));
    val.position.set(0, yF - valH / 2, zf0 + 0.2);
    const tooth = bag.g(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 3));
    tooth.rotateX(Math.PI / 2);
    tooth.rotateZ(Math.PI / 2);
    const teeth: THREE.Matrix4[] = [];
    for (let x = -XR - 2; x <= XR + 2; x += 0.38) teeth.push(M4(V(x, yF - valH - 0.06, zf0 + 0.2), V(1, 1.4, 1), 0, 0, Math.PI / 2));
    const trim = new THREE.Mesh(bag.g(new THREE.BoxGeometry(XR * 2 + 4, 0.14, 0.14)), std(bag, { color: '#efe6cf', roughness: 0.6 }));
    trim.position.set(0, yF - 0.3, zf0 + 0.26);
    for (const m of [beamF, gutter, val, trim]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
    scene.add(inst(tooth, std(bag, { color: '#f1ead8', roughness: 0.7 }), teeth));
    // lámparas colgantes bajo el alero
    scene.add(inst(bag.g(new THREE.CylinderGeometry(0.18, 0.32, 0.3, 10)), std(bag, { color: '#fff6dc', emissive: '#ffe9b0', emissiveIntensity: 0.8 }), lamps, undefined, false));
    // reloj colgante en el centro
    const cp = rig.ground(0.5, 0.3);
    const clock = new THREE.Group();
    clock.position.set(cp.x + (rng() - 0.5) * 6, 3.75, zF + 0.55);
    const faceM = std(bag, { color: '#fbfaf5', emissive: '#fffdf0', emissiveIntensity: 0.25, roughness: 0.3 });
    const rimM = std(bag, { color: '#1f2326', metalness: 0.7, roughness: 0.35 });
    const disc = new THREE.Mesh(bag.g(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 36)), faceM);
    clock.scale.setScalar(1.35);
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(bag.g(new THREE.TorusGeometry(0.88, 0.09, 8, 36)), rimM);
    const hm = std(bag, { color: '#16181a', roughness: 0.5 });
    const hourH = new THREE.Mesh(bag.g(new THREE.BoxGeometry(0.08, 0.45, 0.04)), hm);
    hourH.geometry.translate(0, 0.2, 0);
    hourH.position.z = 0.14; hourH.rotation.z = -(rng() * Math.PI * 2);
    const minH = new THREE.Mesh(bag.g(new THREE.BoxGeometry(0.05, 0.68, 0.04)), hm);
    minH.geometry.translate(0, 0.3, 0);
    minH.position.z = 0.16; minH.rotation.z = -(rng() * Math.PI * 2);
    const ticks: THREE.Matrix4[] = [];
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; ticks.push(M4(V(Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.12), 1, 0, 0, -a)); }
    const rod = new THREE.Mesh(bag.g(new THREE.BoxGeometry(0.08, 1.2, 0.08)), rimM);
    rod.position.y = 1.4;
    clock.add(disc, rim, hourH, minH, rod, inst(bag.g(new THREE.BoxGeometry(0.05, 0.16, 0.03)), hm, ticks, undefined, false));
    scene.add(clock);
    // carteles en blanco colgados de la marquesina
    const boardG = bag.g(new THREE.BoxGeometry(3.6, 0.85, 0.1));
    const frameG = bag.g(new THREE.BoxGeometry(3.8, 1.05, 0.08));
    const boards: THREE.Matrix4[] = [], frames: THREE.Matrix4[] = [];
    for (let x = cp.x - 60; x <= cp.x + 60; x += 20) {
      if (Math.abs(x - clock.position.x) < 6) continue;
      boards.push(M4(V(x, 4.2, zF + 0.5)));
      frames.push(M4(V(x, 4.2, zF + 0.44)));
    }
    scene.add(inst(boardG, std(bag, { color: '#24456b', roughness: 0.5 }), boards), inst(frameG, std(bag, { color: '#e8ecef', roughness: 0.5 }), frames));
    // bancos del andén lejano
    const { wood, iron } = bench(bag);
    const bms: THREE.Matrix4[] = [];
    for (let x = -120; x <= 120; x += 15 + rng() * 6) bms.push(M4(V(x, 0, zF - 2.0), 1.1));
    scene.add(inst(wood, std(bag, { map: woodMap(), roughness: 0.7 }), bms), inst(iron, std(bag, { color: '#2a2f2c', roughness: 0.45, metalness: 0.7 }), bms));
    // edificio de la estación: fachada con ventanas y carteles en blanco
    const wall = new THREE.Mesh(bag.g(new THREE.BoxGeometry(SPAN, 9, 1.2)), std(bag, { color: '#cdbba0', roughness: 0.85 }));
    wall.position.set(0, 4.5, zF - 9);
    wall.receiveShadow = true;
    const cornice = new THREE.Mesh(bag.g(new THREE.BoxGeometry(SPAN, 0.6, 1.8)), std(bag, { color: '#b9ab95', roughness: 0.8 }));
    cornice.position.set(0, 9.2, zF - 9);
    scene.add(wall, cornice);
    const winG = bag.g(new THREE.BoxGeometry(2.0, 3.2, 0.2));
    const wins: THREE.Matrix4[] = [], posters: THREE.Matrix4[] = [];
    for (let x = -150; x <= 150; x += 6) {
      wins.push(M4(V(x, 7.0, zF - 8.35)));
      if (Math.round(x / 6) % 3 === 0) posters.push(M4(V(x, 2.6, zF - 8.35)));
      else wins.push(M4(V(x, 2.8, zF - 8.35)));
    }
    scene.add(
      inst(winG, bag.m(new THREE.MeshPhysicalMaterial({ color: '#33424d', roughness: 0.1, clearcoat: 1, envMapIntensity: 1.2 })), wins, undefined, false),
      inst(bag.g(new THREE.BoxGeometry(2.2, 3.0, 0.15)), std(bag, { color: '#f1efe9', roughness: 0.6 }), posters, undefined, false),
    );
  }
  // ciudad lejana
  const towers: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (lite ? 16 : 26); i++) {
    const p = rig.ground(rng() * 1.1 - 0.05, 0.142);
    const h = 25 + rng() * 55, w = 12 + rng() * 16;
    const b = new THREE.BoxGeometry(w, h, w);
    b.translate(p.x, h / 2 + 6, p.z - 40);
    towers.push(b);
  }
  scene.add(new THREE.Mesh(bag.g(merged(towers)), std(bag, { color: '#a7b6c3', roughness: 0.8 })));
  // atrezo en el andén lejano (la mitad derecha, donde no tapa el tren): máquinas expendedoras, panel de salidas,
  // carritos de equipaje, extintores, señales de andén, jardineras y papeleras (tipo ancla, solo al fondo)
  {
    const X = (xf: number) => rig.ground(xf, 0.3).x;
    const P = (xf: number, dz: number) => V(X(xf), 0, zF - dz);
    addDecor(scene, bag, [
      ['vending', P(0.58, 3.2), 1.1], ['vending', P(0.97, 3.2), 1.1], ['departures', P(0.7, 3.6), 1.2], ['departures', P(0.3, 7.2), 1.2],
      ['luggage_cart', P(0.64, 2.6), 1.1, 0.3], ['luggage_cart', P(0.9, 2.8), 1.1, -0.4], ['extinguisher', P(0.53, 4.2), 1.1], ['extinguisher', P(0.83, 4.2), 1.1],
      ['platform_sign', P(0.76, 1.6), 1.1], ['platform_sign', P(1.02, 1.6), 1.1], ['planter', P(0.6, 5.0), 1.2], ['planter', P(0.88, 5.0), 1.2],
      ['anchor:bin', P(0.67, 3.0), 1.0], ['anchor:bin', P(0.94, 3.0), 1.0],
    ], lite);
  }

  return { scene, sky, post: { sat: 0.82, mul: 0.92, add: 14 } };
}

// ───────────────────────── festival al atardecer ─────────────────────────

function buildFestival(rig: Rig, W: number, seed: number, bag: Bag, lite: boolean): Built {
  const rng = mulberry32(seed * 31 + 13);
  const scene = new THREE.Scene();
  // con bloom real (escritorio) las luces son más intensas (HDR > umbral) y el halo falso se reduce
  const hot = !lite;
  const halo = hot ? 0.3 : 1;
  const sky: SkyOpts = { top: '#433f86', horizon: '#ffb06a', sun: '#ffd08c', sunDir: [-0.55, 0.07, -0.83], glow: 0.55, ground: '#4a3b42' };
  scene.fog = new THREE.FogExp2('#e9a47c', 0.0023);
  scene.add(skyDome(bag, sky));
  addSun(scene, rig, V(-110, 34, -60), '#ffc488', 2.4, lite);
  scene.add(new THREE.HemisphereLight('#ffd4a8', '#5a4752', 1.2));
  const fill = new THREE.DirectionalLight('#a9b6ff', 0.7);
  fill.position.set(30, 40, 80);
  scene.add(fill);

  // césped pisado con calvas de tierra (color de vértice)
  const gg = groundPlane(bag, 2400, 2400, -1000, 4, 120);
  vcolor(gg, (p) => {
    const n = fbm(p.x / 90 + 2, p.z / 90 + 7, 4, 3, 3);
    const dirt = THREE.MathUtils.smoothstep(n, 0.55, 0.75);
    const k = 0.9 + (fbm(p.x / 30, p.z / 30, 8, 5, 2) - 0.5) * 0.2;
    return [k * (0.95 + dirt * 0.5), k * (0.88 + dirt * 0.05), k * (0.78 - dirt * 0.2)];
  });
  const ground = new THREE.Mesh(gg, std(bag, { map: grassMap(), normalMap: grassNormal(), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, vertexColors: true, color: '#d9c9a8' }));
  ground.receiveShadow = true;
  scene.add(ground);

  // escenario al fondo: tarima, estructura de truss, techo, telón, altavoces y focos
  const sp = rig.ground(0.5, 0.29);
  {
    const g = new THREE.Group();
    g.position.copy(sp);
    const black = std(bag, { color: '#1c1b20', roughness: 0.6 });
    const truss = std(bag, { color: '#c7c9cc', metalness: 0.8, roughness: 0.35 });
    const deck = new THREE.Mesh(bag.g(new THREE.BoxGeometry(24, 1.5, 9)), black);
    deck.position.y = 0.75;
    const top = new THREE.Mesh(bag.g(new THREE.BoxGeometry(24, 0.12, 9)), std(bag, { map: plankMap([0.4, 0.3, 0.24]), roughness: 0.6 }));
    top.position.y = 1.56;
    const backdrop = new THREE.Mesh(bag.g(new THREE.BoxGeometry(20, 7.5, 0.2)), std(bag, { color: '#5b3f7a', roughness: 0.8, emissive: '#2a1838', emissiveIntensity: 0.3 }));
    backdrop.position.set(0, 5.3, -4.2);
    const banner = new THREE.Mesh(bag.g(new THREE.BoxGeometry(12, 1.6, 0.1)), std(bag, { color: '#f1dfc0', roughness: 0.6, emissive: '#ffd9a0', emissiveIntensity: 0.15 }));
    banner.position.set(0, 7.6, -4.0);
    g.add(deck, top, backdrop, banner);
    const towers: THREE.Matrix4[] = [];
    for (const x of [-12.2, 12.2]) for (const z of [-4.3, 4.3]) towers.push(M4(V(x, 5.4, z)));
    g.add(inst(bag.g(new THREE.BoxGeometry(0.5, 10.8, 0.5)), truss, towers));
    const beams: THREE.Matrix4[] = [M4(V(0, 10.8, 4.3)), M4(V(0, 10.8, -4.3))];
    g.add(inst(bag.g(new THREE.BoxGeometry(25, 0.55, 0.55)), truss, beams));
    const roof = new THREE.Mesh(bag.g(new THREE.BoxGeometry(26, 0.4, 10.5)), std(bag, { color: '#2a2833', roughness: 0.7 }));
    roof.position.y = 11.4;
    g.add(roof);
    const spk: THREE.Matrix4[] = [];
    for (const x of [-14.2, 14.2]) for (let k = 0; k < 3; k++) spk.push(M4(V(x, 1.1 + k * 2.05, 2.5)));
    g.add(inst(bag.g(new THREE.BoxGeometry(2.2, 2.0, 1.8)), black, spk));
    // focos con lente emisiva de colores + haces aditivos
    const lamps: THREE.Matrix4[] = [], lens: THREE.Matrix4[] = [], lc: THREE.Color[] = [];
    const LC = ['#ff5fa2', '#4fd6ff', '#ffc14d', '#9d7bff'];
    for (let i = 0; i < 8; i++) {
      const x = -10.5 + i * 3;
      lamps.push(M4(V(x, 10.2, 4.3), 1, 0, 0.5));
      lens.push(M4(V(x, 10.0, 4.75), 1, 0, 0.5 + Math.PI / 2));
      lc.push(new THREE.Color(LC[i % LC.length] as string));
    }
    g.add(inst(bag.g(new THREE.CylinderGeometry(0.35, 0.3, 0.8, 10)), black, lamps));
    g.add(lit(inst(bag.g(new THREE.CircleGeometry(0.3, 12)), std(bag, { color: '#ffffff', emissive: '#ffffff', emissiveIntensity: hot ? 4.5 : 1.4 }), lens, lc, false)));
    const beamG = bag.g(new THREE.ConeGeometry(1.6, 9, 16, 1, true));
    beamG.translate(0, -4.5, 0);
    const beamM = bag.m(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const bmM: THREE.Matrix4[] = [];
    for (let i = 0; i < 8; i++) bmM.push(M4(V(-10.5 + i * 3, 10.0, 4.6), 1, 0, 0.35, (i - 3.5) * 0.06));
    g.add(lit(inst(beamG, beamM, bmM, lc, false)));
    scene.add(g);
  }

  // puestos con toldos a rayas a los lados del escenario
  {
    const AW = [['#c8553d', '#f3e7d3'], ['#2f8f88', '#f3e7d3'], ['#e0a23a', '#f6eedb'], ['#6c5aa8', '#f3e7d3']] as const;
    const booth = bag.g(new THREE.BoxGeometry(5, 2.6, 3.2));
    const counter = bag.g(new THREE.BoxGeometry(5.2, 1.1, 0.5));
    const woodM = std(bag, { map: plankMap([0.62, 0.48, 0.34]), roughness: 0.75 });
    const awnG = bag.g(new THREE.PlaneGeometry(5.6, 2.4, 1, 1));
    awnG.translate(0, -1.2, 0);
    const n = Math.max(4, Math.round(W / 420));
    for (let i = 0; i < n; i++) {
      let xf = (i + 0.5) / n;
      if (Math.abs(xf - 0.5) < 0.16) xf += xf < 0.5 ? -0.1 : 0.1;
      const p = rig.ground(xf, 0.335 + rng() * 0.02);
      const c = AW[i % AW.length] as readonly [string, string];
      const b = new THREE.Mesh(booth, woodM);
      b.position.set(p.x, 1.3, p.z);
      const ct = new THREE.Mesh(counter, std(bag, { color: c[1], roughness: 0.7 }));
      ct.position.set(p.x, 0.55, p.z + 1.85);
      const awn = new THREE.Mesh(awnG, std(bag, { map: stripeMap(c[0], c[1], 10), roughness: 0.8, side: THREE.DoubleSide }));
      awn.position.set(p.x, 3.4, p.z + 1.5);
      awn.rotation.x = -1.0;
      const sign = new THREE.Mesh(bag.g(new THREE.BoxGeometry(3.4, 0.8, 0.12)), std(bag, { color: c[0], roughness: 0.6 }));
      sign.position.set(p.x, 3.65, p.z + 1.6);
      for (const m of [b, ct, awn, sign]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
    }
  }

  // postes con banderines y guirnaldas de bombillas (brillo aditivo suave)
  {
    const poleG = bag.g(new THREE.CylinderGeometry(0.1, 0.13, 7.2, 8));
    const poleM = std(bag, { color: '#5a4636', roughness: 0.8 });
    const poles: THREE.Vector3[] = [];
    const n = Math.round(W / 200) + 2;
    for (let i = 0; i < n; i++) poles.push(rig.ground(i / (n - 1) * 1.16 - 0.08, 0.387));
    scene.add(inst(poleG, poleM, poles.map((p) => M4(V(p.x, 3.6, p.z)))));
    const flagG = bag.g(new THREE.BufferGeometry());
    flagG.setAttribute('position', new THREE.Float32BufferAttribute([-0.32, 0, 0, 0.32, 0, 0, 0, -0.7, 0], 3));
    flagG.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const FC = ['#d8553f', '#f0c24c', '#3d9ad1', '#5bb26a', '#e47bb0', '#f3efe6'];
    const fms: THREE.Matrix4[] = [], fcs: THREE.Color[] = [];
    const bulbs: number[] = [];
    const lineG: THREE.BufferGeometry[] = [];
    for (let i = 0; i < poles.length - 1; i++) {
      const a = (poles[i] as THREE.Vector3).clone().setY(6.9), b = (poles[i + 1] as THREE.Vector3).clone().setY(6.9);
      const cat = catenary(a, b, 0.9, 24);
      cat.forEach((p, k) => { if (k % 2 === 1) { fms.push(M4(p, 1, (rng() - 0.5) * 0.3)); fcs.push(new THREE.Color(FC[(i * 13 + k) % FC.length] as string)); } });
      lineG.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cat), 24, 0.03, 4));
      const a2 = a.clone().setY(5.6), b2 = b.clone().setY(5.6);
      const cat2 = catenary(a2, b2, 0.7, 18);
      cat2.forEach((p, k) => { if (k > 0 && k < cat2.length - 1) bulbs.push(p.x, p.y - 0.12, p.z); });
      lineG.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cat2), 18, 0.025, 4));
    }
    scene.add(inst(flagG, std(bag, { color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }), fms, fcs, false));
    scene.add(new THREE.Mesh(bag.g(merged(lineG)), std(bag, { color: '#2b2523', roughness: 0.8 })));
    const bulbMs: THREE.Matrix4[] = [];
    for (let i = 0; i < bulbs.length; i += 3) bulbMs.push(M4(V(bulbs[i], bulbs[i + 1], bulbs[i + 2])));
    scene.add(lit(inst(bag.g(new THREE.SphereGeometry(0.11, 8, 6)), std(bag, { color: '#fff3cf', emissive: '#ffcf73', emissiveIntensity: hot ? 4.2 : 2.2 }), bulbMs, undefined, false)));
    // halo de cada bombilla: puntos aditivos con textura radial (bloom suave sin post)
    const glowG = bag.g(new THREE.BufferGeometry());
    glowG.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    const glow = new THREE.Points(glowG, bag.m(new THREE.PointsMaterial({ map: radialAlpha(), color: '#ffc061', size: hot ? 0.9 : 1.3, sizeAttenuation: true, transparent: true, opacity: 0.75 * halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    scene.add(glow);
  }

  // noria lejana (izquierda) y árboles al fondo
  {
    const c = rig.ground(0.13 + rng() * 0.05, 0.2);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z - 10);
    const R = 13;
    const steel = std(bag, { color: '#e8e1d8', metalness: 0.5, roughness: 0.4 });
    const rim = new THREE.Mesh(bag.g(new THREE.TorusGeometry(R, 0.22, 6, 64)), steel);
    rim.position.y = R + 2.5;
    const spokes: THREE.Matrix4[] = [], cars: THREE.Matrix4[] = [], cc: THREE.Color[] = [];
    const lights: number[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      spokes.push(M4(V(Math.sin(a) * R / 2, R + 2.5 + Math.cos(a) * R / 2, 0), 1, 0, 0, -a));
      cars.push(M4(V(Math.sin(a) * R, R + 2.5 + Math.cos(a) * R - 1.0, 0.4)));
      cc.push(new THREE.Color(['#d8553f', '#f0c24c', '#3d9ad1', '#5bb26a'][k % 4] as string));
      for (let j = 0; j < 3; j++) { const b = a + j * (Math.PI * 2 / 48); lights.push(c.x + Math.sin(b) * R, R + 2.5 + Math.cos(b) * R, c.z - 9.7); }
    }
    g.add(rim, inst(bag.g(new THREE.BoxGeometry(0.12, R, 0.12)), steel, spokes), inst(bag.g(new RoundedBoxGeometry(1.4, 1.3, 1.2, 2, 0.25)), std(bag, { color: '#ffffff', roughness: 0.5 }), cars, cc));
    const legs: THREE.Matrix4[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(M4(V(sx * 4.2, (R + 2.5) / 2, sz * 1.5), 1, 0, -sz * 0.08, sx * 0.3));
    g.add(inst(bag.g(new THREE.BoxGeometry(0.35, R + 3.5, 0.35)), steel, legs));
    scene.add(g);
    const lg = bag.g(new THREE.BufferGeometry());
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
    scene.add(new THREE.Points(lg, bag.m(new THREE.PointsMaterial({ map: radialAlpha(), color: '#ffd27a', size: hot ? 1.1 : 1.6, sizeAttenuation: true, transparent: true, opacity: 0.8 * halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
    // bombillas de la noria (núcleo emisivo que dispara el bloom)
    const lm: THREE.Matrix4[] = [];
    for (let i = 0; i < lights.length; i += 3) lm.push(M4(V(lights[i] as number, lights[i + 1] as number, (lights[i + 2] as number) + 0.3)));
    scene.add(lit(inst(bag.g(new THREE.SphereGeometry(0.2, 8, 6)), std(bag, { color: '#fff1c4', emissive: '#ffd27a', emissiveIntensity: hot ? 4 : 1.5 }), lm, undefined, false)));
  }
  farTrees(rig, W, rng, bag, 0.16, [0.24, 0.26, 0.2], scene, lite ? 90 : 55);
  // matas de hierba en las bandas
  addTufts(scene, rig, W, rng, bag, lite, [0.3, 0.38, 0.17]);
  // atrezo del recinto (detrás de la banda lejana): food trucks, contenedores de reciclaje, pacas de heno,
  // baños portátiles, arco de entrada, globos y torres de luz
  {
    const G = (xf: number, yf: number) => rig.ground(xf, yf);
    addDecor(scene, bag, [
      ['food_truck', G(0.07, 0.36), 1.0, 0.25], ['food_truck', G(0.93, 0.355), 1.0, -0.3], ['recycling', G(0.3, 0.378), 1.1], ['recycling', G(0.7, 0.378), 1.1],
      ['hay', G(0.4, 0.372), 1.1, 0.2], ['hay', G(0.6, 0.374), 1.1, -0.3], ['hay', G(0.18, 0.375), 1.1, 0.5], ['toilets', G(0.995, 0.31), 1.0, -0.4],
      ['arch', G(0.24, 0.31), 1.2, 0.15], ['balloons', G(0.36, 0.36), 1.1], ['balloons', G(0.64, 0.362), 1.1], ['balloons', G(0.82, 0.37), 1.1],
      ['light_tower', G(0.33, 0.3), 1.0], ['light_tower', G(0.67, 0.3), 1.0], ['recycling', G(0.88, 0.38), 1.1],
    ], lite);
  }

  return { scene, sky, post: { sat: 0.85, mul: 0.93, add: 10 }, bloom: hot ? { strength: 0.75, radius: 0.35, threshold: 0.6 } : undefined };
}

/** Matas de hierba instanciadas sobre la zona de las bandas. */
function addTufts(scene: THREE.Scene, rig: Rig, W: number, rng: () => number, bag: Bag, lite: boolean, tone: [number, number, number], yMin = 0.4) {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const c = new THREE.ConeGeometry(0.035, 0.32 + k * 0.03, 3);
    c.translate(0, 0.16, 0);
    c.rotateZ((k - 2) * 0.22);
    c.rotateY(k * 1.3);
    parts.push(c);
  }
  const tuft = bag.g(merged(parts));
  const n = Math.round(W / (lite ? 22 : 12));
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
  for (let i = 0; i < n; i++) {
    const s = 0.9 + rng() * 0.9;
    ms.push(M4(rig.ground(rng(), yMin + rng() * (1.02 - yMin)), s, rng() * 6));
    cs.push(new THREE.Color(tone[0] + rng() * 0.06, tone[1] + rng() * 0.08, tone[2]));
  }
  scene.add(inst(tuft, std(bag, { color: '#ffffff', roughness: 0.9 }), ms, cs, false));
}

// ───────────────────────── playa ─────────────────────────

/**
 * Huella unitaria (pie izquierdo/derecho indistinto): depresión en forma de suela de 0,3 × 0,13 con
 * borde levantado; color de vértice = oclusión (más oscuro en el fondo) y alfa que se funde en el borde.
 */
function footprintGeometry(): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, 1, 14, 3);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 4);
  const Lf = 0.3, Wf = 0.13;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const r = Math.min(1, Math.hypot(x, y));
    const t = (y + 1) / 2; // 0 talón → 1 punta
    const w = t < 0.45 ? 0.78 - 0.2 * THREE.MathUtils.smoothstep(t, 0.15, 0.45) : 0.58 + 0.42 * THREE.MathUtils.smoothstep(t, 0.45, 0.72) - 0.2 * THREE.MathUtils.smoothstep(t, 0.85, 1);
    const ball = Math.exp(-(((t - 0.75) / 0.12) ** 2)), heel = Math.exp(-(((t - 0.18) / 0.12) ** 2));
    const depth = -0.05 * (1 - r * r) * (0.75 + 0.35 * Math.max(ball, heel)) + 0.016 * Math.exp(-(((r - 0.92) / 0.08) ** 2));
    pos.setXYZ(i, x * w * Wf * 0.5 * 2, depth, -y * Lf * 0.5);
    const ao = 0.6 + 0.4 * THREE.MathUtils.smoothstep(r, 0.2, 0.85) + 0.1 * Math.exp(-(((r - 0.9) / 0.07) ** 2));
    col.set([ao * 0.93, ao * 0.9, ao * 0.86, 1 - THREE.MathUtils.smoothstep(r, 0.86, 1)], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.computeVertexNormals();
  // UV en metros para la textura de arena (se ve el mismo grano dentro de la huella)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getZ(i) / 3);
  return g;
}

function buildBeach(rig: Rig, W: number, seed: number, bag: Bag, lite: boolean): Built {
  const rng = mulberry32(seed * 31 + 17);
  const scene = new THREE.Scene();
  const sky: SkyOpts = { top: '#3f8fd8', horizon: '#d3ebf6', sun: '#fff7e2', sunDir: [-0.4, 0.55, -0.73], ground: '#d9c49a' };
  scene.fog = new THREE.FogExp2('#d4e8f2', 0.0017);
  scene.add(skyDome(bag, sky));
  addSun(scene, rig, V(-45, 110, 30), '#fff6e4', 2.8, lite);
  scene.add(new THREE.HemisphereLight('#d6ecff', '#d9c49a', 1.0));

  const zS = rig.ground(0.5, 0.325).z; // orilla
  // arena (seca → mojada cerca de la orilla) con ondas de viento
  const sg2 = groundPlane(bag, 2400, 260, zS + 130, 3, 140);
  vcolor(sg2, (p) => {
    const wet = 1 - THREE.MathUtils.smoothstep(p.z - zS, 0.0, 3.2 + fbm(p.x / 40, 1, 4, 3, 2) * 2);
    const n = 0.94 + (fbm(p.x / 60 + 3, p.z / 60, 4, 9, 3) - 0.5) * 0.12;
    return [n * (1 - wet * 0.3), n * (1 - wet * 0.3), n * (1 - wet * 0.22)];
  });
  const sand = new THREE.Mesh(sg2, std(bag, { map: sandMap(), normalMap: sandNormal(), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.95, vertexColors: true }));
  sand.receiveShadow = true;
  scene.add(sand);
  // mar: normal de olas, color por profundidad y reflejo del cielo
  const sea = groundPlane(bag, 2400, 1800, zS - 900, 9, 90);
  vcolor(sea, (p) => {
    const d = THREE.MathUtils.clamp((zS - p.z) / 60, 0, 1);
    return [0.55 - d * 0.35, 0.85 - d * 0.35, 0.82 - d * 0.12];
  });
  const water = new THREE.Mesh(sea, bag.m(new THREE.MeshPhysicalMaterial({ color: '#3f9bc0', vertexColors: true, roughness: 0.14, metalness: 0, normalMap: waterNormal(), normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.2 })));
  water.position.y = -0.04;
  water.receiveShadow = true;
  scene.add(water);
  // espuma: cintas onduladas paralelas a la orilla
  const foamM = std(bag, { color: '#ffffff', roughness: 0.6, transparent: true, opacity: 0.9, emissive: '#ffffff', emissiveIntensity: 0.12 });
  [[0.2, 0.9], [-2.6, 0.55], [-6.5, 0.4], [-12, 0.3]].forEach(([dz, wd], k) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const x = -260 + i * 13;
      pts.push(V(x, 0, zS + (dz as number) + Math.sin(x * 0.07 + k * 2) * 0.8 + Math.sin(x * 0.023 + k) * 1.2));
    }
    const m = new THREE.Mesh(bag.g(ribbon(pts, (t) => (wd as number) * (0.6 + 0.4 * Math.abs(Math.sin(t * 37 + k))), 0.02 + k * 0.005, 3, 200)), foamM);
    scene.add(m);
  });
  // sombrillas y toallas en la fila trasera (detrás de la banda lejana)
  const umbs: THREE.Vector3[] = [];
  {
    const UC = [['#d8553f', '#f6efe2'], ['#2f8fb8', '#f6efe2'], ['#e8b43c', '#f6efe2'], ['#4caf7d', '#f6efe2']] as const;
    const canopyG = bag.g(new THREE.ConeGeometry(1.9, 0.7, 16, 1, true));
    canopyG.translate(0, 2.55, 0);
    {
      const uv = canopyG.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2);
    }
    const poleG = bag.g(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6));
    poleG.translate(0, 1.3, 0);
    const towelG = bag.g(new THREE.BoxGeometry(1.0, 0.03, 1.9));
    const n = Math.max(5, Math.round(W / 260));
    const poleM = std(bag, { color: '#e9e5dc', roughness: 0.5 });
    for (let i = 0; i < n; i++) {
      const xf = (i + 0.2 + rng() * 0.6) / n;
      const p = rig.ground(xf, 0.35 + rng() * 0.03);
      const c = UC[i % UC.length] as readonly [string, string];
      const um = std(bag, { map: stripeMap(c[0], c[1], 8), roughness: 0.75, side: THREE.DoubleSide });
      const u = new THREE.Group();
      u.position.copy(p);
      umbs.push(p.clone());
      u.rotation.set((rng() - 0.5) * 0.25, rng() * 6, (rng() - 0.5) * 0.25);
      const can = new THREE.Mesh(canopyG, um);
      const pole = new THREE.Mesh(poleG, poleM);
      can.castShadow = pole.castShadow = true;
      u.add(can, pole);
      scene.add(u);
      const tw = new THREE.Mesh(towelG, std(bag, { map: stripeMap(UC[(i + 1) % UC.length]?.[0] ?? '#d8553f', '#f6efe2', 6), roughness: 0.9 }));
      tw.position.set(p.x + 1.6, 0.02, p.z + 0.6);
      tw.rotation.y = (rng() - 0.5) * 0.5;
      tw.receiveShadow = true;
      scene.add(tw);
    }
  }
  // torre de socorrista (madera, caseta, escalera y bandera)
  {
    const p = rig.ground(0.83 + rng() * 0.08, 0.305);
    const g = new THREE.Group();
    g.position.copy(p);
    const wood = std(bag, { map: plankMap([0.75, 0.62, 0.46]), roughness: 0.8 });
    const legs: THREE.Matrix4[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(M4(V(sx * 1.3, 1.8, sz * 1.1), 1, 0, -sz * 0.06, sx * 0.06));
    g.add(inst(bag.g(new THREE.BoxGeometry(0.22, 3.7, 0.22)), wood, legs));
    const deck = new THREE.Mesh(bag.g(new THREE.BoxGeometry(3.2, 0.25, 2.8)), wood);
    deck.position.y = 3.6;
    const hut = new THREE.Mesh(bag.g(new THREE.BoxGeometry(2.6, 2.0, 2.2)), std(bag, { color: '#f2efe8', roughness: 0.7 }));
    hut.position.set(0, 4.7, -0.2);
    const stripe = new THREE.Mesh(bag.g(new THREE.BoxGeometry(2.64, 0.4, 2.24)), std(bag, { color: '#d8553f', roughness: 0.6 }));
    stripe.position.set(0, 4.2, -0.2);
    const roof = new THREE.Mesh(bag.g(new THREE.ConeGeometry(2.3, 1.0, 4)), std(bag, { color: '#d8553f', roughness: 0.6 }));
    roof.position.y = 6.2;
    roof.rotation.y = Math.PI / 4;
    const win = new THREE.Mesh(bag.g(new THREE.BoxGeometry(1.6, 0.8, 0.05)), std(bag, { color: '#34505e', roughness: 0.2 }));
    win.position.set(0, 4.95, 0.92);
    const ladder = new THREE.Mesh(bag.g(new THREE.BoxGeometry(0.8, 4.0, 0.12)), wood);
    ladder.position.set(0.6, 1.9, 2.0);
    ladder.rotation.x = -0.35;
    const flagPole = new THREE.Mesh(bag.g(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6)), std(bag, { color: '#dddddd' }));
    flagPole.position.set(-1.1, 7.2, -0.2);
    const flag = new THREE.Mesh(bag.g(new THREE.PlaneGeometry(1.2, 0.8)), std(bag, { color: '#e2b43a', side: THREE.DoubleSide }));
    flag.position.set(-0.5, 8.3, -0.2);
    const flagR = new THREE.Mesh(bag.g(new THREE.PlaneGeometry(1.2, 0.4)), std(bag, { color: '#d8553f', side: THREE.DoubleSide }));
    flagR.position.set(-0.5, 8.1, -0.19);
    for (const m of [deck, hut, stripe, roof, win, ladder, flagPole, flag, flagR]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
    scene.add(g);
  }
  // paseo marítimo de tablones cruzando entre la banda lejana y la media
  {
    const pts = [rig.ground(-0.15, 0.553), rig.ground(0.3, 0.557), rig.ground(0.7, 0.55), rig.ground(1.15, 0.555)];
    const board = new THREE.Mesh(bag.g(ribbon(pts, () => 2.6, 0.08, 2.6)), std(bag, { map: plankMap([0.7, 0.55, 0.4]), roughness: 0.8 }));
    board.receiveShadow = true;
    const edge = new THREE.Mesh(bag.g(ribbon(pts, () => 2.9, 0.04, 2.9)), std(bag, { color: '#8a6c4f', roughness: 0.9 }));
    scene.add(edge, board);
  }
  // huellas en la arena: sendas que bajan hacia la orilla y rodean las sombrillas. Cada huella es una
  // pequeña depresión con borde (normales reales → la luz del sol la modela) y oclusión en el fondo,
  // con alfa por vértice para fundirse con la arena.
  {
    const fpG = bag.g(footprintGeometry());
    const ms: THREE.Matrix4[] = [];
    const walk = (pts: THREE.Vector3[], stride = 0.36) => {
      const c = new THREE.CatmullRomCurve3(pts);
      const L = c.getLength();
      const n = Math.floor(L / stride);
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const p = c.getPointAt(t), d = c.getTangentAt(t);
        const side = k % 2 ? 1 : -1;
        const a = Math.atan2(d.x, d.z);
        const q = p.clone().add(V(d.z * 0.13 * side, 0.012, -d.x * 0.13 * side));
        ms.push(M4(q, 1 + (rng() - 0.5) * 0.08, a + side * 0.12 + (rng() - 0.5) * 0.1));
      }
    };
    const toShore = (x0: number, y0: number) => {
      const pts: THREE.Vector3[] = [];
      const x1 = x0 + (rng() - 0.5) * 0.12;
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        pts.push(rig.ground(x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 2 + x0 * 9) * 0.02, y0 + (0.335 - y0) * t));
      }
      walk(pts);
    };
    const trails = lite ? 4 : 7;
    for (let t = 0; t < trails; t++) toShore((t + 0.25 + rng() * 0.5) / trails, 0.9 + rng() * 0.08);
    // alrededor de algunas sombrillas: media vuelta y bajada al agua
    umbs.filter((_, i) => i % 2 === 0).slice(0, lite ? 2 : 4).forEach((u) => {
      const pts: THREE.Vector3[] = [];
      const r = 2.6, a0 = rng() * Math.PI;
      for (let k = 0; k <= 6; k++) { const a = a0 + (k / 6) * Math.PI * 1.3; pts.push(V(u.x + Math.cos(a) * r, 0, u.z + Math.sin(a) * r)); }
      const last = pts[pts.length - 1] as THREE.Vector3;
      pts.push(V(last.x + 1.2, 0, zS + 2.4), V(last.x + 2.0, 0, zS + 0.2));
      walk(pts);
    });
    const fm = bag.m(new THREE.MeshStandardMaterial({ color: '#d6c6a8', map: sandMap(), vertexColors: true, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    scene.add(inst(fpG, fm, ms, undefined, false));
  }
  // palmeras y cabo lejano, velero
  {
    const trunkM = std(bag, { color: '#8a6a4c', roughness: 0.9, normalMap: barkNormal() });
    const frondM = std(bag, { color: '#3f7a3c', roughness: 0.8, side: THREE.DoubleSide });
    for (const [xf, yf] of [[0.04, 0.3], [0.1, 0.27], [0.95, 0.285]] as const) {
      const p = rig.ground(xf + (rng() - 0.5) * 0.03, yf);
      const lean = (rng() - 0.5) * 0.6;
      const pts = [V(0, 0, 0), V(lean * 0.4, 3, 0), V(lean * 1.2, 6, 0.3), V(lean * 2, 8.5, 0.5)];
      const tg = bag.g(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.28, 8));
      const tr = new THREE.Mesh(tg, trunkM);
      tr.position.copy(p);
      tr.castShadow = true;
      scene.add(tr);
      const top = p.clone().add(pts[3] as THREE.Vector3);
      const fronds: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + rng() * 0.3;
        const f = new THREE.PlaneGeometry(0.9, 4.2, 1, 6);
        const pos = f.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) + 2.1; // 0..4.2
          const w = Math.sin((y / 4.2) * Math.PI) * 1.0;
          pos.setXYZ(i, pos.getX(i) * w, -0.12 * y * y + 0.6 * y, y);
        }
        f.rotateY(a);
        f.translate(top.x, top.y, top.z);
        fronds.push(f);
      }
      const fm = new THREE.Mesh(bag.g(merged(fronds)), frondM);
      fm.castShadow = true;
      scene.add(fm);
    }
    const hill = new THREE.Mesh(bag.g(new THREE.SphereGeometry(1, 24, 12)), std(bag, { color: '#6d8c78', roughness: 1 }));
    const hp = rig.ground(0.05, 0.135);
    hill.position.set(hp.x - 120, -10, hp.z - 100);
    hill.scale.set(260, 45, 80);
    scene.add(hill);
    const boat = new THREE.Group();
    const bp = rig.ground(0.62 + rng() * 0.2, 0.15);
    boat.position.set(bp.x, 0, bp.z);
    const hull = new THREE.Mesh(bag.g(new THREE.BoxGeometry(5, 0.9, 1.6)), std(bag, { color: '#f4f4f0' }));
    hull.position.y = 0.4;
    const sail = new THREE.Mesh(bag.g(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0, 0, 7.5, 0, 3.2, 0.9, 0], 3))), std(bag, { color: '#ffffff', side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.2 }));
    sail.geometry.computeVertexNormals();
    boat.add(hull, sail);
    scene.add(boat);
  }
  // nubes altas
  {
    const clouds: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const c = rig.at(rng(), 0.01 + rng() * 0.06, 900);
      for (let k = 0; k < 5; k++) {
        const s = new THREE.SphereGeometry(18 + rng() * 14, 12, 8);
        s.scale(1.7, 0.7, 1);
        s.translate(c.x + (k - 2) * 26 + rng() * 10, c.y + rng() * 8, c.z);
        clouds.push(s);
      }
    }
    scene.add(new THREE.Mesh(bag.g(merged(clouds)), std(bag, { color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 0.6, roughness: 1, fog: false })));
  }
  // atrezo de playa (detrás de la banda lejana y en la orilla): duchas, torre de socorrista, red de vóley,
  // tablas de surf, castillos de arena, neveras con toalla y kayaks en la orilla
  {
    const G = (xf: number, yf: number) => rig.ground(xf, yf);
    addDecor(scene, bag, [
      ['shower', G(0.22, 0.385), 1.1], ['shower', G(0.68, 0.386), 1.1], ['lifeguard', G(0.16, 0.31), 1.1, 0.2], ['volley_net', G(0.45, 0.345), 1.0, 0.05],
      ['surfboards', G(0.3, 0.37), 1.1, 0.2], ['surfboards', G(0.78, 0.372), 1.1, -0.2], ['sandcastle', G(0.38, 0.388), 1.1], ['sandcastle', G(0.6, 0.39), 1.1, 0.5],
      ['sandcastle', G(0.92, 0.388), 1.1], ['cooler', G(0.12, 0.378), 1.1, 0.2], ['cooler', G(0.53, 0.38), 1.1, -0.4], ['cooler', G(0.86, 0.376), 1.1],
      ['kayak', G(0.58, 0.332), 1.0, 0.25], ['kayak', G(0.7, 0.333), 1.0, -0.2],
    ], lite);
  }

  return { scene, sky, post: { sat: 0.8, mul: 0.9, add: 18 } };
}

const BUILDERS: Partial<Record<SceneId, Builder>> = { park: buildPark, station: buildStation, festival: buildFestival, beach: buildBeach };

// ───────────────────────── horneado por teselas ─────────────────────────

const BLOOM_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BLOOM_FS = `uniform sampler2D tBloom; varying vec2 vUv;
void main() {
  vec3 b = texture2D(tBloom, vec2(vUv.x, 1.0 - vUv.y)).rgb;
  b = 1.0 - exp(-b * 1.2);
  gl_FragColor = vec4(pow(b, vec3(1.0 / 2.2)), 1.0);
}`;
/**
 * Bloom con umbral (UnrealBloomPass) sobre un render HDR lineal a media resolución de la escena
 * completa. Devuelve solo el brillo (en sRGB, para sumarlo con 'lighter' al fondo horneado).
 * Render targets sin MSAA (seguro en iOS) y liberados al terminar.
 */
function bakeBloom(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, W: number, H: number, o: BloomOpts): { canvas: HTMLCanvasElement; stats: BloomStats } | null {
  const t0 = performance.now();
  const bw = Math.round(W / 2), bh = Math.round(H / 2);
  const hdr = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, samples: 0 });
  const ldr = new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false });
  const pass = new UnrealBloomPass(new THREE.Vector2(bw, bh), o.strength, o.radius, o.threshold);
  const mat = new THREE.ShaderMaterial({ uniforms: { tBloom: { value: null } }, vertexShader: BLOOM_VS, fragmentShader: BLOOM_FS, depthTest: false, depthWrite: false });
  const quad = new FullScreenQuad(mat);
  const prev = r.getRenderTarget();
  try {
    // bloom selectivo: solo las fuentes de luz (capa BLOOM_LAYER) sobre negro; el umbral recorta su núcleo
    cam.clearViewOffset();
    cam.layers.set(BLOOM_LAYER);
    r.setRenderTarget(hdr);
    r.clear();
    r.render(scene, cam);
    pass.render(r, hdr, hdr, 0, false);
    cam.layers.set(0);
    (mat.uniforms.tBloom as THREE.IUniform).value = (pass.renderTargetsHorizontal[0] as THREE.WebGLRenderTarget).texture;
    r.setRenderTarget(ldr);
    quad.render(r);
    const px = new Uint8ClampedArray(bw * bh * 4);
    r.readRenderTargetPixels(ldr, 0, 0, bw, bh, px);
    const c = document.createElement('canvas');
    c.width = bw; c.height = bh;
    (c.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(px, bw, bh), 0, 0);
    return { canvas: c, stats: { w: bw, h: bh, ms: Math.round(performance.now() - t0), threshold: o.threshold, strength: o.strength } };
  } catch (e) {
    console.warn('[findthem3d] bloom no disponible', e);
    return null;
  } finally {
    r.setRenderTarget(prev);
    hdr.dispose(); ldr.dispose(); pass.dispose(); mat.dispose(); quad.dispose();
  }
}

async function doBake(sceneId: SceneId, w: number, h: number, seed: number): Promise<BakedScene | null> {
  const build = BUILDERS[sceneId];
  if (!build) return null;
  const t0 = performance.now();
  acquire();
  try {
    const q = quality();
    const W = Math.round(w * q), H = Math.round(h * q);
    const rig = makeRig(w, h);
    const bag = new Bag();
    const stats = { calls: 0, triangles: 0, tiles: 0 };
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const og = out.getContext('2d') as CanvasRenderingContext2D;
    const fgTopF = 0.94;
    const fgH = Math.round(H * (1 - fgTopF));
    const fgc = document.createElement('canvas');
    fgc.width = W; fgc.height = fgH;
    const fgg = fgc.getContext('2d') as CanvasRenderingContext2D;

    const res = withEngine((r, canvas) => {
      decorStats = { kinds: 0, copies: 0, meshes: 0, calls: 0 };
      const { scene, sky, post, bloom } = build(rig, w, seed, bag, isLite());
      const pm = new THREE.PMREMGenerator(r);
      const envScene = new THREE.Scene();
      envScene.add(skyDome(bag, sky));
      envScene.add(new THREE.HemisphereLight('#ffffff', sky.ground ?? '#5d7a44', 1));
      const envRT = pm.fromScene(envScene, 0.05);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.5;
      pm.dispose();
      const prevTM = r.toneMappingExposure;
      r.toneMappingExposure = 1.0;
      r.setClearColor(0x000000, 0);
      const TW = 1024, TH = 800;
      const cam = rig.cam;
      r.shadowMap.autoUpdate = false;
      r.shadowMap.needsUpdate = true;
      const tiles: [number, number, number, number][] = [];
      for (let y = 0; y < H; y += TH) for (let x = 0; x < W; x += TW) tiles.push([x, y, Math.min(TW, W - x), Math.min(TH, H - y)]);
      return { scene, envRT, prevTM, cam, tiles, canvas, r, post, bloom };
    });
    if (!res) { bag.dispose(); return null; }
    const { scene, envRT, prevTM, cam, tiles, canvas, r, post, bloom } = res;
    let glow: { canvas: HTMLCanvasElement; stats: BloomStats } | null = null;
    try {
      for (const [x, y, tw, th] of tiles) {
        r.setSize(tw, th, false);
        r.setViewport(0, 0, tw, th);
        cam.setViewOffset(W, H, x, y, tw, th);
        cam.layers.set(0);
        r.render(scene, cam);
        stats.calls += r.info.render.calls;
        stats.triangles += r.info.render.triangles;
        og.drawImage(canvas, 0, 0, tw, th, x, y, tw, th);
        // primer plano
        const fy0 = H - fgH;
        if (y + th > fy0) {
          cam.layers.set(1);
          r.setClearColor(0x000000, 0);
          r.clear();
          r.render(scene, cam);
          const sy = Math.max(0, fy0 - y);
          fgg.drawImage(canvas, 0, sy, tw, th - sy, x, y + sy - fy0, tw, th - sy);
        }
        stats.tiles++;
        await new Promise((rr) => setTimeout(rr, 0));
      }
      // bloom real de una pasada sobre toda la imagen (sin costuras entre teselas). En el horneado
      // ligero de móvil se queda el halo falso: evita render targets half-float y ~6 MB de GPU.
      if (bloom && !isLite() && !r.getContext().isContextLost()) glow = bakeBloom(r, scene, cam, W, H, bloom);
    } finally {
      cam.clearViewOffset();
      r.shadowMap.autoUpdate = true;
      r.toneMappingExposure = prevTM;
      envRT.dispose();
      scene.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
        if ((o as THREE.Light).isLight) (o as THREE.Light).dispose(); // libera el shadow map (2048²)
      });
      bag.dispose();
      disposeSceneTextures();
    }
    // el fondo, más apagado que las personas: −20 % saturación y contraste 0,9 con velo claro
    const img = og.getImageData(0, 0, W, H);
    const d = img.data;
    const { sat, mul, add } = post ?? { sat: 0.8, mul: 0.9, add: 18 };
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i] as number, G = d[i + 1] as number, B = d[i + 2] as number;
      const L = 0.299 * R + 0.587 * G + 0.114 * B;
      d[i] = (L + (R - L) * sat) * mul + add;
      d[i + 1] = (L + (G - L) * sat) * mul + add;
      d[i + 2] = (L + (B - L) * sat) * mul + add;
    }
    og.putImageData(img, 0, 0);
    if (glow) {
      // se suma después del apagado: las luces brillan aunque el fondo quede más tenue que las personas
      og.globalCompositeOperation = 'lighter';
      og.imageSmoothingQuality = 'high';
      og.drawImage(glow.canvas, 0, 0, W, H);
      og.globalCompositeOperation = 'source-over';
      glow.canvas.width = glow.canvas.height = 0;
    }
    const bgBlob = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/jpeg', 0.88));
    const fgBlob = await new Promise<Blob | null>((ok) => fgc.toBlob(ok, 'image/webp', 0.9));
    if (!bgBlob) return null;
    lastBake = { scene: sceneId, ms: Math.round(performance.now() - t0), ...stats, w: W, h: H, bloom: glow?.stats ?? null, decor: { ...decorStats } };
    if (typeof window !== 'undefined') (window as unknown as { __ft3dScene?: unknown }).__ft3dScene = lastBake;
    return {
      bg: URL.createObjectURL(bgBlob), fg: fgBlob ? URL.createObjectURL(fgBlob) : null, fgTop: fgTopF,
      ms: Math.round(performance.now() - t0), ...stats,
    };
  } finally {
    release();
  }
}
