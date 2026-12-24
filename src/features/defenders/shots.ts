/* Language Defenders — everything that flies or lies on the board as an object, modelled in 3D:
   chalk, markers, pencils, paper planes, volleyballs, flasks, arepas, binders, sound waves, the
   idea bulb and the winged books. Each kind is built once (one mesh with vertex colours, one for
   what shines) and its copies are reused, so a busy lane creates nothing while it is played. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type G = THREE.BufferGeometry;
type V = [number, number, number];

const PI = Math.PI;
/** A primitive with a flat colour, ready to merge. `gain` > 1 for pieces that shine. */
function part(g: G, color: number, p: V = [0, 0, 0], r: V = [0, 0, 0], s: V | number = 1, gain = 1): G {
  const o = g.index ? g.toNonIndexed() : g;
  if (o !== g) g.dispose();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
  o.applyMatrix4(m);
  const c = new THREE.Color(color).multiplyScalar(gain), n = o.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(col, 3));
  o.deleteAttribute('uv');
  return o;
}
const merge = (parts: G[]): G => { const g = mergeGeometries(parts, false)!; parts.forEach((p) => p.dispose()); return g; };
const cyl = (r0: number, r1: number, h: number, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n).rotateZ(-PI / 2);   // lies along +x, r0 = front
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const ball = (r: number, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

interface Model { solid?: G; shine?: G; trail?: number; trailLen?: number; spin?: 'x' | 'z' | 'tumble' | null }

/* All models are about 1 unit long and fly towards +x. */
const MODELS: Record<string, () => Model> = {
  fx_chalk: () => ({
    solid: merge([part(cyl(0.12, 0.13, 0.8), 0xffffff), part(cyl(0.135, 0.135, 0.3), 0x8fd0ff, [-0.2, 0, 0]), part(cyl(0.07, 0.12, 0.08), 0xf0f4ff, [0.44, 0, 0])]),
    trail: 0xdfe8ff, trailLen: 1.5, spin: 'x',
  }),
  fx_marker: () => ({
    solid: merge([part(cyl(0.14, 0.14, 0.62), 0xf4f4f8, [-0.06, 0, 0]), part(cyl(0.145, 0.145, 0.2), 0xe5333a, [-0.42, 0, 0]), part(cyl(0.1, 0.14, 0.12), 0x24202c, [0.31, 0, 0]), part(cyl(0.02, 0.075, 0.16), 0xe5333a, [0.45, 0, 0]),
      part(box(0.3, 0.02, 0.08), 0xe5333a, [-0.05, 0.14, 0])]),
    trail: 0xff3f6a, trailLen: 1.9, spin: 'x',
  }),
  fx_hl: () => ({
    solid: merge([part(box(0.66, 0.3, 0.2), 0xf6ff3a, [-0.08, 0, 0]), part(box(0.14, 0.34, 0.24), 0x2a2434, [-0.46, 0, 0]), part(box(0.14, 0.2, 0.15), 0x2a2434, [0.3, 0, 0]), part(box(0.12, 0.13, 0.09), 0xfaff8a, [0.42, 0, 0], [0, 0, 0.35])]),
    trail: 0xe6ff3a, trailLen: 1.3, spin: 'x',
  }),
  fx_bolt: () => ({ shine: merge([part(cyl(0.1, 0.03, 0.9, 8), 0x5cf2ff, [0, 0, 0], [0, 0, 0], 1, 2), part(cyl(0.05, 0.02, 0.98, 8), 0xffffff, [0.02, 0, 0], [0, 0, 0], 1, 2.6)]), trail: 0x5cf2ff, trailLen: 2.4, spin: null }),
  fx_beam: () => ({ shine: merge([part(cyl(0.13, 0.05, 1.1, 10), 0xffd86a, [0, 0, 0], [0, 0, 0], 1, 1.9), part(cyl(0.06, 0.03, 1.2, 8), 0xffffff, [0.03, 0, 0], [0, 0, 0], 1, 2.4)]), trail: 0xffe48a, trailLen: 2.8, spin: null }),
  // the turret fires what it sharpens: little pencils
  fx_tack: () => ({
    solid: merge([part(cyl(0.16, 0.16, 0.56, 6), 0xffb52a, [-0.12, 0, 0]), part(cyl(0.05, 0.16, 0.26, 6), 0xf0cf9a, [0.29, 0, 0]), part(cyl(0.004, 0.052, 0.1, 6), 0x24202c, [0.47, 0, 0]), part(cyl(0.16, 0.16, 0.09, 10), 0xc0c6d0, [-0.44, 0, 0]), part(cyl(0.15, 0.13, 0.12, 10), 0xff7f9a, [-0.54, 0, 0])]),
    trail: 0xffd86a, trailLen: 1.8, spin: 'x',
  }),
  fx_plane: () => {
    const g = new THREE.BufferGeometry();
    const T = (...v: number[]) => v;
    const nose = [0.55, 0, 0], tailL = [-0.45, 0.06, -0.36], tailR = [-0.45, 0.06, 0.36], inL = [-0.45, 0.02, -0.07], inR = [-0.45, 0.02, 0.07], keel = [-0.42, -0.2, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...T(...nose, ...inL, ...tailL), ...T(...nose, ...tailR, ...inR), ...T(...nose, ...keel, ...inL), ...T(...nose, ...inR, ...keel), ...T(...nose, ...tailL, ...inL), ...T(...nose, ...inR, ...tailR)], 3));
    g.computeVertexNormals();
    const s = part(g, 0xffffff), c = s.attributes.color as THREE.BufferAttribute;
    for (let i = 6; i < 12; i++) c.setXYZ(i, 0.55, 0.62, 0.78);       // the folded keel sits in shade
    return { solid: s, trail: 0xcfe4ff, trailLen: 1.6, spin: null };
  },
  fx_ball: () => {
    const p = [part(ball(0.5, 22, 16), 0xfdfdfd)];
    for (const [c, r] of [[0x3d7bd8, [0.5, 0.2, 0]], [0xf2b632, [1.6, 0.4, 0]], [0x3d7bd8, [0.4, 1.7, 0]], [0xf2b632, [2.4, 1.1, 0]]] as [number, V][]) p.push(part(new THREE.TorusGeometry(0.485, 0.035, 6, 30), c, [0, 0, 0], r));
    return { solid: merge(p), trail: 0xffc86a, trailLen: 1.1, spin: 'z' };
  },
  fx_flask: () => {
    const prof = (pts: number[][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18);
    return {
      solid: merge([part(prof([[0.14, 0.15], [0.1, 0.25], [0.11, 0.55], [0.14, 0.6], [0.11, 0.62]]), 0xdff6ff), part(new THREE.CylinderGeometry(0.1, 0.09, 0.14, 12), 0xa8703a, [0, 0.66, 0])]),
      shine: merge([part(prof([[0, -0.5], [0.4, -0.5], [0.46, -0.42], [0.15, 0.14], [0, 0.16]]), 0x7dff4a, [0, 0, 0], [0, 0, 0], 1, 1.25), part(ball(0.06, 8, 6), 0xf0ffe0, [0.1, -0.2, 0.26], [0, 0, 0], 1, 1.8), part(ball(0.04, 8, 6), 0xf0ffe0, [-0.08, -0.05, 0.2], [0, 0, 0], 1, 1.8)]),
      trail: 0x9dff4a, trailLen: 1.3, spin: 'z',
    };
  },
  fx_shh: () => ({ shine: merge([0.24, 0.42, 0.6].map((r, i) => part(new THREE.TorusGeometry(r, 0.045 - i * 0.006, 6, 18, 2.1), i ? 0x8fe8ff : 0xffffff, [-0.36, 0, 0], [0, 0, -1.05], 1, 1.9 - i * 0.4))), spin: null }),
  fx_paper: () => {
    const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position;
    const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.34 * h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k, z * k); }
    g.computeVertexNormals();
    return { solid: part(g, 0xf8f8ff), trail: 0xffffff, trailLen: 0.9, spin: 'tumble' };
  },
  fx_arepa: () => {
    const p = [part(new THREE.SphereGeometry(0.5, 22, 14), 0xf6d684, [0, 0, 0], [0, 0, 0], [1, 0.36, 1])];
    for (const [x, z, r] of [[0.12, 0.1, 0.13], [-0.18, -0.05, 0.1], [0.05, -0.24, 0.08], [0.28, -0.12, 0.07], [-0.12, 0.25, 0.09]]) for (const s of [-1, 1]) p.push(part(new THREE.SphereGeometry(r, 10, 6), 0xb8742a, [x, s * 0.155 * (1 - (x * x + z * z) * 1.4), z], [0, 0, 0], [1, 0.22, 1]));
    return { solid: merge(p), trail: 0xffb04a, trailLen: 1.1, spin: 'tumble' };
  },
  fx_binder: () => ({
    solid: merge([part(box(0.9, 0.05, 0.72), 0x2f5fa8, [0, 0.15, 0]), part(box(0.9, 0.05, 0.72), 0x2f5fa8, [0, -0.15, 0]), part(box(0.06, 0.34, 0.72), 0x244a86, [-0.44, 0, 0]), part(box(0.8, 0.25, 0.64), 0xf6ecd2, [0.02, 0, 0]), part(box(0.4, 0.01, 0.2), 0xf2b632, [0.05, 0.18, 0])]),
    trail: 0xb48cff, trailLen: 1.2, spin: 'tumble',
  }),
  // the principal's call: a wall of sound that sweeps the corridor
  fx_wave: () => ({ shine: merge([0.2, 0.4, 0.62, 0.85].map((r, i) => part(new THREE.TorusGeometry(r, 0.05 - i * 0.006, 6, 24, 2.3), [0xffffff, 0xffe08a, 0xffb84a, 0xff8a3a][i], [-0.35, 0.45, 0], [0, 0, -1.15], 1, 1.9 - i * 0.22))), trail: 0xffc04a, trailLen: 1.2, spin: null }),
};

const cache = new Map<string, Model>();
const model = (k: string): Model => { let m = cache.get(k); if (!m) { m = MODELS[k](); cache.set(k, m); } return m; };
export const isShot = (k: string) => k in MODELS;

const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.04, emissive: 0x282030, side: THREE.DoubleSide });
const SHINE = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
let trailTex: THREE.CanvasTexture | null = null;
const trailMats = new Map<number, THREE.MeshBasicMaterial>();
const TRAIL_GEO = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0);
function trailMat(c: number) {
  if (!trailTex) {
    const k = document.createElement('canvas'); k.width = 128; k.height = 32;
    const x = k.getContext('2d')!, d = x.createImageData(128, 32);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 128; i++) {
      const u = i / 127, v = Math.abs(j - 15.5) / 15.5, w = 0.25 + 0.75 * u, a = Math.max(0, 1 - v / w);
      const o = (j * 128 + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = 255 * a * a * u * u;
    }
    x.putImageData(d, 0, 0);
    trailTex = new THREE.CanvasTexture(k); trailTex.userData.shared = true;
  }
  let m = trailMats.get(c);
  if (!m) { m = new THREE.MeshBasicMaterial({ map: trailTex, color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }); trailMats.set(c, m); }
  return m;
}

const pools = new Map<string, THREE.Group[]>();
/** A projectile `size` units long, new or reused. `userData.spin(dt)` turns it the way it should. */
export function takeShot(kind: string, size: number): THREE.Group {
  const pool = pools.get(kind);
  let g = pool?.pop();
  if (!g) {
    const m = model(kind), body = new THREE.Group();
    g = new THREE.Group();
    if (m.solid) { const s = new THREE.Mesh(m.solid, SOLID); s.castShadow = true; body.add(s); }
    if (m.shine) body.add(new THREE.Mesh(m.shine, SHINE));
    g.add(body);
    let tail: THREE.Mesh | null = null;
    if (m.trail) { tail = new THREE.Mesh(TRAIL_GEO, trailMat(m.trail)); tail.rotation.x = -0.6; tail.renderOrder = 12; g.add(tail); }
    const spin = m.spin;
    g.userData = {
      kind, body, tail, plane: body, trailLen: m.trailLen ?? 1,
      spin: (dt: number) => {
        if (spin === 'x') body.rotation.x += dt * 11;
        else if (spin === 'z') body.rotation.z -= dt * 8;
        else if (spin === 'tumble') { body.rotation.z -= dt * 7; body.rotation.x += dt * 4; }
      },
    };
  }
  const u = g.userData;
  (u.body as THREE.Group).rotation.set(0, 0, 0); (u.body as THREE.Group).scale.setScalar(size);
  if (u.tail) (u.tail as THREE.Mesh).scale.set(size * (u.trailLen as number) * 1.3, size * 0.85, 1);
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.visible = true;
  return g;
}
export function dropShot(g: THREE.Object3D): void {
  g.parent?.remove(g);
  const k = g.userData.kind as string;
  let p = pools.get(k);
  if (!p) pools.set(k, (p = []));
  if (p.length < 40) p.push(g as THREE.Group);
}

/* ---------- the idea bulb: what the game is paid with ---------- */
let bulbGeo: { glass: G; base: G } | null = null;
let halo: THREE.CanvasTexture | null = null;
const ideas: THREE.Group[] = [];
const GLASS = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
export function takeIdea(): THREE.Group {
  const old = ideas.pop();
  if (old) { old.visible = true; old.rotation.set(0, 0, 0); old.scale.setScalar(1); return old; }
  if (!bulbGeo) {
    const prof = [[0.08, -0.15], [0.085, -0.12], [0.12, -0.05], [0.175, 0.04], [0.19, 0.12], [0.16, 0.2], [0.09, 0.255], [0, 0.27]].map(([x, y]) => new THREE.Vector2(x, y));
    const shell = part(new THREE.LatheGeometry(prof, 20), 0xffc93a, [0, 0, 0], [0, 0, 0], 1, 1.15);
    // hotter towards the filament: the glass is brightest in the middle
    const c = shell.attributes.color as THREE.BufferAttribute, p = shell.attributes.position;
    for (let i = 0; i < c.count; i++) { const k = 1 - Math.min(1, Math.abs(p.getY(i) - 0.1) / 0.24); c.setXYZ(i, 1.15 + k * 0.5, 0.66 + k * 0.6, 0.1 + k * 0.42); }
    bulbGeo = {
      glass: merge([shell, part(ball(0.035, 8, 6), 0xffffff, [0.07, 0.17, 0.125], [0, 0, 0], [1, 1.5, 0.6], 1.6)]),
      base: merge([0, 1, 2].map((i) => part(new THREE.CylinderGeometry(0.082 - i * 0.006, 0.08 - i * 0.006, 0.032, 14), i % 2 ? 0x8a93a6 : 0xc8cedb, [0, -0.165 - i * 0.032, 0])).concat(part(ball(0.045, 10, 6), 0x2b2b33, [0, -0.26, 0]))),
    };
    const k = document.createElement('canvas'); k.width = k.height = 128;
    const x = k.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,232,150,.95)'); g.addColorStop(0.35, 'rgba(255,205,80,.38)'); g.addColorStop(1, 'rgba(255,190,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'lighter'; x.translate(64, 64);       // eight soft rays
    for (let i = 0; i < 8; i++) { x.rotate(PI / 4); const r = x.createLinearGradient(0, 0, 0, -60); r.addColorStop(0, 'rgba(255,240,180,.35)'); r.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = r; x.beginPath(); x.moveTo(-5, 0); x.lineTo(0, -60); x.lineTo(5, 0); x.fill(); }
    halo = new THREE.CanvasTexture(k); halo.colorSpace = THREE.SRGBColorSpace; halo.userData.shared = true;
  }
  const g = new THREE.Group(), body = new THREE.Group();
  body.add(new THREE.Mesh(bulbGeo.glass, GLASS), new THREE.Mesh(bulbGeo.base, SOLID));
  body.position.y = 0.25; body.scale.setScalar(1.05);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  s.position.y = 0.32; s.scale.setScalar(1.35);       // also what a finger has to hit
  g.add(body, s);
  g.userData = { body, halo: s, idea: true };
  return g;
}
export function dropIdea(g: THREE.Object3D): void { g.parent?.remove(g); if (ideas.length < 30) ideas.push(g as THREE.Group); }

/* ---------- the winged books: the last line of defence ---------- */
let bookGeo: { half: G } | null = null;
export function makeWingedBook(): THREE.Group {
  if (!bookGeo) {
    const pages: G[] = [];
    // one half: cover, a swollen block of pages, lines of text; the other half is its mirror
    const W = 0.34, D = 0.46, N = 8;
    const sheet = new THREE.BoxGeometry(W, 0.06, D, N, 1, 1), p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + W / 2) / W; if (p.getY(i) > 0) p.setY(i, 0.03 + Math.sin(Math.min(1, u * 1.25) * PI) * 0.045); }
    sheet.computeVertexNormals();
    pages.push(part(sheet, 0xfff4d8, [W / 2, 0.02, 0]));
    pages.push(part(new THREE.BoxGeometry(W + 0.04, 0.025, D + 0.05), 0x7a2ad0, [W / 2 + 0.015, -0.025, 0]));
    for (let i = 0; i < 5; i++) pages.push(part(new THREE.BoxGeometry(W * 0.62, 0.006, 0.018), 0x6a5a86, [W * 0.52, 0.098 - Math.abs(i - 2) * 0.001, -0.15 + i * 0.075]));
    pages.push(part(new THREE.BoxGeometry(0.035, 0.008, D + 0.052), 0xf2b632, [W + 0.012, -0.012, 0]));
    bookGeo = { half: merge(pages) };
  }
  const g = new THREE.Group(), plane = new THREE.Group(), R = new THREE.Mesh(bookGeo.half, SOLID), L = new THREE.Mesh(bookGeo.half, SOLID);
  R.castShadow = L.castShadow = true;
  L.rotation.y = PI;
  const wr = new THREE.Group(), wl = new THREE.Group();
  wr.add(R); wl.add(L); plane.add(wr, wl);
  plane.position.y = 0.26; plane.rotation.x = 0.35; plane.scale.setScalar(0.95);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailGlow(), color: 0xb48cff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  s.position.y = 0.26; s.scale.setScalar(1.1);
  g.add(s, plane);
  g.userData = { plane, flap: (a: number) => { wr.rotation.z = a; wl.rotation.z = -a; } };
  g.userData.flap(0.25);
  return g;
}
let glowTex: THREE.CanvasTexture | null = null;
function trailGlow() {
  if (glowTex) return glowTex;
  const k = document.createElement('canvas'); k.width = k.height = 64;
  const x = k.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.5, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(k); glowTex.userData.shared = true;
  return glowTex;
}

/** Everything that can appear in a match, so its shaders and buffers are ready before it starts. */
export function warmShots(): THREE.Group {
  const g = new THREE.Group();
  for (const k of Object.keys(MODELS)) g.add(takeShot(k, 0.3));
  g.add(takeIdea());
  return g;
}
