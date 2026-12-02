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
import { CHAR_H } from '../layout';
import { mulberry32 } from '../traits';
import type { SceneId } from '../sceneList';
import { acquire, release, withEngine } from './engine';
import {
  barkNormal, fbm, grassMap, grassNormal, gravelMap, gravelNormal, leafNormal, woodMap,
} from './textures';

export const YH = 0.12;
const Y_NEAR = 0.86;
const FOV = 35;
const BOX_UNITS = 2.36; // alto del encuadre del sprite en unidades de mundo

export interface BakedScene { bg: string; fg: string | null; fgTop: number; ms: number; tiles: number; calls: number; triangles: number }
const baked = new Map<string, Promise<BakedScene | null>>();
const done = new Map<string, BakedScene>();
/** Última medición de horneado (QA). */
export let lastBake: { ms: number; tiles: number; calls: number; triangles: number; w: number; h: number } | null = null;

if (typeof window !== 'undefined') {
  const w = window as unknown as { __ft3dBake?: unknown };
  // QA: hornea sin caché (para medir tiempo y fugas)
  w.__ft3dBake = (seed: number, W = 2900, H = 1450) => doBake('park', W, H, seed).then((r) => { if (r) { URL.revokeObjectURL(r.bg); if (r.fg) URL.revokeObjectURL(r.fg); } return r && { ms: r.ms, tiles: r.tiles, calls: r.calls, triangles: r.triangles }; });
}

export function has3DScene(scene: SceneId): boolean {
  return scene === 'park';
}
export function peekScene(scene: SceneId, w: number, h: number, seed: number): BakedScene | undefined {
  return done.get(sceneKey(scene, w, h, seed));
}
const sceneKey = (scene: SceneId, w: number, h: number, seed: number) => `${scene}|${w}|${h}|${seed}|${quality()}`;
const quality = () => (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? 0.7 : 1);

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
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); }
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

function skyDome(bag: Bag): THREE.Mesh {
  const mat = bag.m(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#5e9bd8') }, uHorizon: { value: new THREE.Color('#d6e8f2') },
      uSun: { value: new THREE.Color('#fff3d6') }, uSunDir: { value: new THREE.Vector3(-0.5, 0.35, -0.8).normalize() },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHorizon, uSun, uSunDir;
      void main(){
        float h = clamp(vDir.y * 1.6 + 0.02, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(max(0.0001, h), 0.55));
        float d = clamp(dot(normalize(vDir + vec3(1e-5)), uSunDir), 0.0, 1.0);
        col += uSun * (pow(max(0.0001, d), 600.0) * 0.8 + pow(max(0.0001, d), 6.0) * 0.18);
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

function buildPark(rig: Rig, W: number, seed: number, bag: Bag): { scene: THREE.Scene; fg: THREE.Object3D; env: THREE.Texture | null } {
  const rng = mulberry32(seed * 31 + 7);
  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#cfe1ec');
  scene.background = null;
  scene.fog = new THREE.FogExp2(horizon, 0.0019);
  scene.add(skyDome(bag));

  // luz: sol cálido con sombras + cielo/suelo + relleno
  const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
  const mid = rig.ground(0.5, 0.3);
  sun.position.copy(mid).add(new THREE.Vector3(-60, 90, 30));
  sun.target.position.copy(mid);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 400;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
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
  const N1 = Math.round(W / 120), N2 = Math.round(W / 250), N0 = Math.round(W / 50);
  for (let i = 0; i < N0; i++) addTree((i + rng() * 0.8) / N0 - 0.05, 0.152 + rng() * 0.02, 14 + rng() * 7, 1);
  for (let i = 0; i < N1; i++) addTree((i + 0.2 + rng() * 0.6) / N1 - 0.02, 0.2 + rng() * 0.04, 10 + rng() * 4);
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
  const nT = Math.round(W / 10);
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
  const nF = Math.round(W / 4);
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

  return { scene, fg, env: null };
}

// ───────────────────────── horneado por teselas ─────────────────────────

async function doBake(_scene: SceneId, w: number, h: number, seed: number): Promise<BakedScene | null> {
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
      const { scene } = buildPark(rig, w, seed, bag);
      const pm = new THREE.PMREMGenerator(r);
      const envScene = new THREE.Scene();
      envScene.add(skyDome(bag));
      envScene.add(new THREE.HemisphereLight('#ffffff', '#5d7a44', 1));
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
      return { scene, envRT, prevTM, cam, tiles, canvas, r };
    });
    if (!res) { bag.dispose(); return null; }
    const { scene, envRT, prevTM, cam, tiles, canvas, r } = res;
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
    }
    // el fondo, más apagado que las personas: −20 % saturación y contraste 0,9 con velo claro
    const img = og.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i] as number, G = d[i + 1] as number, B = d[i + 2] as number;
      const L = 0.299 * R + 0.587 * G + 0.114 * B;
      d[i] = (L + (R - L) * 0.8) * 0.9 + 18;
      d[i + 1] = (L + (G - L) * 0.8) * 0.9 + 18;
      d[i + 2] = (L + (B - L) * 0.8) * 0.9 + 18;
    }
    og.putImageData(img, 0, 0);
    const bgBlob = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/jpeg', 0.88));
    const fgBlob = await new Promise<Blob | null>((ok) => fgc.toBlob(ok, 'image/webp', 0.9));
    if (!bgBlob) return null;
    lastBake = { ms: Math.round(performance.now() - t0), ...stats, w: W, h: H };
    if (typeof window !== 'undefined') (window as unknown as { __ft3dScene?: unknown }).__ft3dScene = lastBake;
    return {
      bg: URL.createObjectURL(bgBlob), fg: fgBlob ? URL.createObjectURL(fgBlob) : null, fgTop: fgTopF,
      ms: Math.round(performance.now() - t0), ...stats,
    };
  } finally {
    release();
  }
}
