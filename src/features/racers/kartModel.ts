/* English Racers — the kart, built in code with the same soft PBR "vinyl toy" material as the
   teachers (the material class rides in the vertex colour's alpha: glossy paint with a clear
   coat, plastic, fabric, rubber, chrome, metal). Body in the teacher's colour, big rear tyres,
   twin exhausts (the turbo flames come out of them), a wing, fenders and a working steering
   wheel; the teacher sits in it with a driving pose that leans into the turns. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeToonMaterial, type ToonActor, type Face } from '@/features/toons3d/runtime';
import { Afar } from '@/lib/gfx/simple';
import { RIM_COLORS, type KartStyle } from './garage';
import type { Kart } from './kart';
import type { KartBody } from './karts';

/** Body proportions (length, width, height of the shell), wheel radius front / rear and tyre width
    front / rear multipliers, and how far the body rides up (offroad). 'balanced' is the original kart. */
const BODY: Record<KartBody, { L: number; W: number; H: number; rf: number; rr: number; wf: number; wr: number; lift: number }> = {
  balanced: { L: 1, W: 1, H: 1, rf: 1, rr: 1, wf: 1, wr: 1, lift: 0 },
  speedster: { L: 1.18, W: 0.92, H: 0.82, rf: 0.9, rr: 0.9, wf: 0.75, wr: 0.78, lift: 0.02 },
  drifter: { L: 1, W: 1.18, H: 0.95, rf: 1, rr: 1.04, wf: 1, wr: 1.4, lift: 0 },
  tank: { L: 1.05, W: 1.15, H: 1.12, rf: 1.1, rr: 1.1, wf: 1.12, wr: 1.12, lift: 0 },
  rocket: { L: 0.85, W: 0.9, H: 0.95, rf: 0.95, rr: 1, wf: 1, wr: 1.05, lift: 0 },
  offroad: { L: 1.05, W: 1.1, H: 1.2, rf: 1.25, rr: 1.25, wf: 1.15, wr: 1.1, lift: 0.08 },
};

/** Material classes (alpha): < .5 non-metal with roughness a·2; ≥ .5 metal with roughness (a−.5)·2. */
const A = { paint: 0.07, plastic: 0.2, fabric: 0.42, rubber: 0.45, chrome: 0.52, metal: 0.62 } as const;
type Cls = keyof typeof A;

/** A kart seen from 13 m is under 70 pixels wide, from 30 m under 30. */
const AFAR = [{ at: 13, cell: 0.03 }, { at: 30, cell: 0.07 }], FACE = /^(eye|mouth)/;

class KGeo {
  parts: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, cls: Cls, p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    this.m.compose(new THREE.Vector3(...p), this.q.setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
    geo.applyMatrix4(this.m);
    this.c.set(color);
    const n = geo.getAttribute('position').count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([this.c.r, this.c.g, this.c.b, A[cls]], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 4));
    this.parts.push(geo);
    return this;
  }
  build() { const g = mergeGeometries(this.parts, false); this.parts.forEach((p) => p.dispose()); this.parts = []; return g; }
}

/** Rounded box; small radii get fewer segments (a 3-segment box is ~1.7k vertices). */
const RB = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, r < 0.025 ? 1 : r < 0.06 ? 2 : 3, r);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPH = new THREE.SphereGeometry(1, 28, 18);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 22);

function tyre(R: number, W: number) {
  const pts: THREE.Vector2[] = [];
  const r0 = R * 0.6, b = Math.min(0.05, W * 0.22);
  pts.push(new THREE.Vector2(r0, -W / 2));
  for (let k = 0; k <= 4; k++) { const a = -Math.PI / 2 + (k / 4) * (Math.PI / 2); pts.push(new THREE.Vector2(R - b + Math.cos(a) * b, -W / 2 + b + Math.sin(a) * b)); }
  for (let k = 0; k <= 4; k++) { const a = (k / 4) * (Math.PI / 2); pts.push(new THREE.Vector2(R - b + Math.cos(a) * b, W / 2 - b + Math.sin(a) * b)); }
  pts.push(new THREE.Vector2(r0, W / 2));
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** A round number plate: white disc, coloured ring, the driver's initial. */
function roundel(label: string, color: string) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fillStyle = '#10204a'; c.fill();
  c.beginPath(); c.arc(64, 64, 53, 0, 7); c.fillStyle = color; c.fill();
  c.beginPath(); c.arc(64, 64, 44, 0, 7); c.fillStyle = '#ffffff'; c.fill();
  c.fillStyle = '#10204a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'italic 900 62px Inter, system-ui, sans-serif';
  c.fillText((label || '★').slice(0, 1).toUpperCase(), 66, 69);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A line of lettering (the driver's name on the wing, the strip on the pods). */
function banner(text: string, fg: string, bg: string, small = false) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = small ? 76 : 108;
  const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  let px = small ? 54 : 84;
  c.font = `italic 900 ${px}px Inter, system-ui, sans-serif`;
  while (c.measureText(text).width > 480 && px > 20) { px -= 4; c.font = `italic 900 ${px}px Inter, system-ui, sans-serif`; }
  c.lineJoin = 'round'; c.lineWidth = px * 0.16; c.strokeStyle = '#10204a';
  c.strokeText(text, 256, cv.height / 2 + 3);
  c.fillStyle = fg; c.fillText(text, 256, cv.height / 2 + 3);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Radial falloff for the contact shadow. */
function blobTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export interface Wheel { pivot: THREE.Object3D; spin: THREE.Object3D; r: number; w: number; front: boolean; base: THREE.Vector3 }

export class KartView {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly wheels: Wheel[] = [];
  private steering = new THREE.Group();
  readonly exhaust = [new THREE.Vector3(-0.2, 0.48, -1.2), new THREE.Vector3(0.2, 0.48, -1.2)];
  private tail: THREE.MeshBasicMaterial;
  private decal: THREE.MeshStandardMaterial;
  private blob: THREE.Mesh;
  private driver: ToonActor | null = null;
  private legLen = 0.4;
  private parts: Record<string, THREE.Object3D> = {};
  private mat: THREE.MeshPhysicalMaterial;
  private squash = 0; private squashV = 0;
  private driftYaw = 0; private roll = 0; private pitch = 0; private trickA = 0;
  /** A barrel roll after a big hit (progress 0..1 over `tumble0` seconds) and the dizzy stars. */
  private tumbleA = 0; private tumble0 = 0; private wasTumble = 0;
  private lean = 0; private surge = 0; private glowK = 0.4;
  private glow!: THREE.MeshBasicMaterial; private under!: THREE.Mesh;
  private extra: THREE.Material[] = []; private extraTex: THREE.Texture[] = [];
  private scarf: THREE.Mesh;
  private stars = new THREE.Group(); private starMat: THREE.MeshBasicMaterial; private dizzy = 0;
  face: Face = 'smile';
  cheer = false;

  /** Body shape (see BODY): the seat, the rear contact patches and the wheel anchors follow it. */
  readonly bodyKind: KartBody;
  private seat = new THREE.Vector3(0, 0.42, -0.16);
  private rear = [0.69, -0.62];

  constructor(color0: string, label = '', style?: Partial<KartStyle>, body: KartBody = 'balanced') {
    this.mat = makeToonMaterial();
    this.bodyKind = body;
    const B = BODY[body] ?? BODY.balanced, S = new THREE.Vector3(B.W, B.H, B.L), lift = B.lift;
    // the drifter always carries a big wing, the rocket a twin one (unless the garage gave it more)
    const wing0 = style?.wing ?? 'std';
    const wing = body === 'drifter' && (wing0 === 'std' || wing0 === 'none') ? 'big' : body === 'rocket' && (wing0 === 'std' || wing0 === 'none') ? 'twin' : wing0;
    const color = style?.paint ?? color0, [rim, rim2] = RIM_COLORS[style?.rim ?? 'chrome'];
    const paint = new THREE.Color(color), dark = '#1d2230', accent = new THREE.Color(color).offsetHSL(0, 0.05, 0.22), deep = new THREE.Color(color).offsetHSL(0, 0, -0.16), seat = '#2a2f3d';
    const g = new KGeo();
    // chassis tray, side pods with intakes and stripes
    g.add(RB(1.02, 0.1, 1.95, 0.04), '#2b303b', 'metal', [0, 0.17, 0]);
    for (const sx of [-1, 1]) {
      g.add(RB(0.34, 0.28, 1.08, 0.12), paint, 'paint', [sx * 0.44, 0.33, -0.02]);
      g.add(RB(0.3, 0.08, 1.0, 0.035), deep, 'paint', [sx * 0.45, 0.215, -0.02]);
      g.add(RB(0.07, 0.02, 0.86, 0.008), '#ffffff', 'paint', [sx * 0.4, 0.473, -0.02]);
      g.add(RB(0.04, 0.02, 0.86, 0.008), accent, 'paint', [sx * 0.48, 0.47, -0.02]);
      g.add(RB(0.2, 0.16, 0.06, 0.03), '#14161c', 'plastic', [sx * 0.47, 0.34, 0.52]);
      for (const dy of [-0.04, 0, 0.04]) g.add(RB(0.17, 0.012, 0.02, 0.005), '#3a404c', 'metal', [sx * 0.47, 0.34 + dy, 0.555]);
      // front suspension arm, fender and wing end plates
      g.add(CYL, '#9aa1ab', 'metal', [sx * 0.43, 0.22, 0.62], [0, 0, Math.PI / 2], [0.025, 0.42, 0.025]);
      g.add(CYL, '#9aa1ab', 'metal', [sx * 0.43, 0.27, 0.62], [0, 0, Math.PI / 2 + sx * 0.18], [0.018, 0.4, 0.018]);
      g.add(new THREE.TorusGeometry(0.29, 0.05, 10, 18, Math.PI), paint, 'paint', [sx * 0.64, 0.23, 0.62], [0, Math.PI / 2, 0]);
      g.add(new THREE.TorusGeometry(0.29, 0.016, 6, 18, Math.PI), '#ffffff', 'paint', [sx * 0.64, 0.23, 0.62], [0, Math.PI / 2, 0], [1.02, 1.02, 1.6]);
      g.add(RB(0.05, 0.17, 0.32, 0.02), paint, 'paint', [sx * 0.63, 0.24, 1.02]);
      // rear axle stub and fender lip over the big tyres
      g.add(CYL, '#9aa1ab', 'metal', [sx * 0.5, 0.28, -0.62], [0, 0, Math.PI / 2], [0.035, 0.3, 0.035]);
      g.add(RB(0.36, 0.05, 0.62, 0.02), paint, 'paint', [sx * 0.69, 0.6, -0.62]);
      g.add(RB(0.37, 0.02, 0.2, 0.008), '#ffffff', 'paint', [sx * 0.69, 0.628, -0.62]);
      g.add(RB(0.04, 0.1, 0.5, 0.015), deep, 'paint', [sx * 0.52, 0.55, -0.62]);
      // exhausts
      g.add(CYL, '#d7dce3', 'chrome', [sx * 0.2, 0.44, -1.0], [-1.3, 0, 0], [0.058, 0.44, 0.058]);
      g.add(CYL, '#30343c', 'metal', [sx * 0.2, 0.478, -1.205], [-1.3, 0, 0], [0.045, 0.02, 0.045]);
      g.add(new THREE.TorusGeometry(0.058, 0.012, 6, 14), '#eef1f5', 'chrome', [sx * 0.2, 0.48, -1.21], [-1.3 + Math.PI / 2, 0, 0]);
      // wing struts and end plates
      if (wing !== 'none') {
        const ws = wing === 'big' ? 1.22 : 1, wh = wing === 'big' ? 0.16 : wing === 'twin' ? 0.1 : 0;
        this.wingTip = [0.64 * ws, 0.98 + wh * 1.3, -0.92];
        g.add(RB(0.05, 0.38 + wh, 0.09, 0.015), dark, 'plastic', [sx * 0.3, 0.68 + wh / 2, -0.9]);
        g.add(RB(0.04, 0.26 + wh * 1.4, 0.38 * ws, 0.015), paint, 'paint', [sx * 0.61 * ws, 0.85 + wh * 0.6, -0.92]);
        g.add(RB(0.045, 0.06, 0.39 * ws, 0.012), '#ffffff', 'paint', [sx * 0.61 * ws, 0.95 + wh * 1.3, -0.92]);
      }
      // rear lamp housings (the lamps themselves glow, see below)
      g.add(RB(0.2, 0.12, 0.05, 0.03), '#14161c', 'plastic', [sx * 0.34, 0.25, -1.1]);
    }
    // nose with a white racing stripe, front bumper and splitter
    g.add(SPH, paint, 'paint', [0, 0.3, 0.6], [0, 0, 0], [0.35, 0.17, 0.58]);
    g.add(SPH, '#ffffff', 'paint', [0, 0.306, 0.61], [0, 0, 0], [0.12, 0.172, 0.56]);
    g.add(SPH, '#14161c', 'plastic', [0, 0.25, 1.06], [0, 0, 0], [0.2, 0.06, 0.08]);
    g.add(RB(1.26, 0.07, 0.24, 0.03), dark, 'plastic', [0, 0.19, 1.03]);
    g.add(RB(1.28, 0.02, 0.06, 0.01), accent, 'paint', [0, 0.226, 1.12]);
    // cockpit tub, dash, seat with a painted headrest and a roll hoop
    g.add(RB(0.62, 0.25, 0.88, 0.09), dark, 'plastic', [0, 0.32, 0]);
    g.add(RB(0.56, 0.12, 0.2, 0.05), paint, 'paint', [0, 0.46, 0.34], [0.35, 0, 0]);
    g.add(RB(0.5, 0.5, 0.12, 0.05), seat, 'fabric', [0, 0.57, -0.36], [-0.24, 0, 0]);
    g.add(RB(0.46, 0.22, 0.13, 0.05), paint, 'paint', [0, 0.82, -0.43], [-0.24, 0, 0]);
    g.add(RB(0.48, 0.1, 0.44, 0.04), seat, 'fabric', [0, 0.38, -0.14]);
    g.add(new THREE.TorusGeometry(0.21, 0.035, 8, 20, Math.PI), '#d7dce3', 'chrome', [0, 0.71, -0.53]);
    g.add(CYL, '#9aa1ab', 'metal', [0, 0.47, 0.36], [0.95, 0, 0], [0.025, 0.36, 0.025]);
    // engine: painted cover with vents, chrome intakes, block underneath
    g.add(RB(0.58, 0.26, 0.38, 0.06), '#3a404c', 'metal', [0, 0.33, -0.75]);
    g.add(RB(0.62, 0.2, 0.42, 0.08), paint, 'paint', [0, 0.5, -0.76]);
    for (const x of [-0.18, 0.18]) for (const dz of [-0.08, 0, 0.08]) g.add(RB(0.14, 0.012, 0.035, 0.006), '#14161c', 'plastic', [x, 0.603, -0.76 + dz]);
    for (const x of [-0.07, 0.07]) {
      g.add(CYL, '#cfd5dd', 'chrome', [x, 0.63, -0.72], [0, 0, 0], [0.05, 0.1, 0.05]);
      g.add(CYL, '#14161c', 'plastic', [x, 0.682, -0.72], [0, 0, 0], [0.036, 0.008, 0.036]);
    }
    if (wing !== 'none') {
      const ws = wing === 'big' ? 1.22 : 1, y = wing === 'big' ? 1.04 : 0.88;
      g.add(RB(1.2 * ws, 0.05, 0.32 * (wing === 'big' ? 1.2 : 1), 0.02), paint, 'paint', [0, y, -0.93], [0.12, 0, 0]);
      g.add(RB(1.12 * ws, 0.012, 0.08, 0.006), '#ffffff', 'paint', [0, y + 0.027, -0.9], [0.12, 0, 0]);
      g.add(RB(1.12 * ws, 0.03, 0.08, 0.01), dark, 'plastic', [0, y - 0.04, -1.07], [0.5, 0, 0]);
      // the twin wing: a second element above, in the accent colour
      if (wing === 'twin') { g.add(RB(1.22, 0.04, 0.24, 0.02), accent, 'paint', [0, 1.06, -0.98], [0.2, 0, 0]); g.add(RB(1.14, 0.012, 0.06, 0.006), '#ffffff', 'paint', [0, 1.083, -0.96], [0.2, 0, 0]); }
    }
    // rear bumper in the body colour with a diffuser below
    g.add(RB(1.12, 0.12, 0.13, 0.045), paint, 'paint', [0, 0.2, -1.03]);
    g.add(RB(0.8, 0.06, 0.14, 0.02), dark, 'plastic', [0, 0.12, -1.02]);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) g.add(RB(0.015, 0.07, 0.12, 0.005), '#3a404c', 'metal', [x, 0.12, -1.04]);
    /* ---- fine detail: front wing, bargeboards, mirrors, suspension, engine dress-up, harness ---- */
    const carbon = '#191b21', steel = '#9aa1ab', red = '#e23a24', gold = '#e8b93c';
    // front wing: main plane, two flaps, end plates with a coloured edge, nose pylons
    g.add(RB(1.36, 0.025, 0.2, 0.01), carbon, 'plastic', [0, 0.115, 1.2]);
    g.add(RB(1.3, 0.02, 0.12, 0.008), paint, 'paint', [0, 0.15, 1.16], [-0.22, 0, 0]);
    g.add(RB(1.24, 0.016, 0.08, 0.006), '#ffffff', 'paint', [0, 0.185, 1.1], [-0.42, 0, 0]);
    for (const sx of [-1, 1]) {
      g.add(RB(0.025, 0.15, 0.3, 0.01), carbon, 'plastic', [sx * 0.68, 0.165, 1.17]);
      g.add(RB(0.03, 0.03, 0.3, 0.01), accent, 'paint', [sx * 0.68, 0.245, 1.17]);
      g.add(RB(0.03, 0.09, 0.14, 0.01), carbon, 'plastic', [sx * 0.1, 0.17, 1.12], [0.35, 0, 0]);
      // bargeboard and side skirt with a coloured lip
      g.add(RB(0.025, 0.15, 0.3, 0.01), carbon, 'plastic', [sx * 0.58, 0.25, 0.47], [0, sx * 0.3, 0]);
      g.add(RB(0.04, 0.05, 1.06, 0.015), carbon, 'plastic', [sx * 0.63, 0.17, -0.02]);
      g.add(RB(0.012, 0.014, 1.02, 0.004), accent, 'paint', [sx * 0.652, 0.198, -0.02]);
      // mirror on a stalk (chrome glass, painted shell)
      g.add(CYL, steel, 'metal', [sx * 0.37, 0.56, 0.36], [0, 0, sx * -0.7], [0.012, 0.16, 0.012]);
      g.add(RB(0.13, 0.075, 0.05, 0.02), paint, 'paint', [sx * 0.45, 0.63, 0.37], [0, sx * -0.25, 0]);
      g.add(RB(0.105, 0.052, 0.012, 0.004), '#e6edf5', 'chrome', [sx * 0.447, 0.63, 0.343], [0, sx * -0.25, 0]);
      // front coil-over: yellow spring round a damper, pushrod to the upright
      for (let k = 0; k < 6; k++) g.add(new THREE.TorusGeometry(0.032, 0.008, 5, 12), gold, 'paint', [sx * (0.3 + k * 0.02), 0.34 - k * 0.012, 0.62], [0, Math.PI / 2, 0.5 * sx]);
      g.add(CYL, '#30343c', 'metal', [sx * 0.35, 0.31, 0.62], [0, 0, sx * 1.05], [0.016, 0.2, 0.016]);
      g.add(CYL, steel, 'metal', [sx * 0.5, 0.2, 0.7], [0.3, 0, Math.PI / 2], [0.012, 0.3, 0.012]);
      // rear coil-over beside the engine
      for (let k = 0; k < 6; k++) g.add(new THREE.TorusGeometry(0.036, 0.009, 5, 12), red, 'paint', [sx * 0.37, 0.3 + k * 0.022, -0.5 - k * 0.012], [Math.PI / 2 - 0.5, 0, 0]);
      g.add(CYL, '#30343c', 'metal', [sx * 0.37, 0.36, -0.53], [-0.5, 0, 0], [0.018, 0.22, 0.018]);
      // exhaust heat bands and a bracket
      for (const dz of [-0.9, -1.0, -1.1]) g.add(new THREE.TorusGeometry(0.06, 0.008, 5, 14), '#7d6a52', 'metal', [sx * 0.2, 0.44 + (dz + 1) * -0.27, dz], [-1.3 + Math.PI / 2, 0, 0]);
      g.add(RB(0.02, 0.1, 0.02, 0.006), steel, 'metal', [sx * 0.2, 0.37, -0.98]);
      // harness: two red belts over the seat back down to the buckle
      g.add(RB(0.055, 0.5, 0.012, 0.004), red, 'fabric', [sx * 0.11, 0.6, -0.295], [-0.24, 0, sx * 0.06]);
      g.add(RB(0.05, 0.012, 0.3, 0.004), red, 'fabric', [sx * 0.12, 0.436, -0.1], [0, sx * 0.2, 0]);
      // tow eyes, body fasteners
      g.add(new THREE.TorusGeometry(0.035, 0.01, 5, 12), red, 'paint', [sx * 0.42, 0.14, -1.1]);
      for (const z of [-0.42, -0.14, 0.14, 0.42]) g.add(SPH, '#dfe4ea', 'chrome', [sx * 0.615, 0.4, z - 0.02], [0, 0, 0], [0.011, 0.011, 0.011]);
      // roll hoop braces
      g.add(CYL, '#d7dce3', 'chrome', [sx * 0.2, 0.66, -0.66], [-0.75, 0, sx * 0.12], [0.016, 0.34, 0.016]);
    }
    g.add(RB(0.07, 0.03, 0.05, 0.01), '#d7dce3', 'chrome', [0, 0.44, 0.04]);
    // brake calipers (they stay put while the discs turn)
    for (const sx of [-1, 1]) { g.add(RB(0.03, 0.07, 0.11, 0.012), red, 'paint', [sx * 0.555, 0.31, -0.62 - 0.1]); }
    // dash: a little screen and three switches
    g.add(RB(0.2, 0.09, 0.02, 0.008), '#0c1420', 'plastic', [0, 0.535, 0.31], [0.35, 0, 0]);
    for (const x of [-0.16, 0.16]) g.add(CYL, x < 0 ? red : '#2fd27a', 'plastic', [x, 0.525, 0.31], [0.35 + Math.PI / 2, 0, 0], [0.014, 0.02, 0.014]);
    // engine dress-up: finned cam covers, pulley and belt, air filter, plug leads, fuel cap
    for (const x of [-0.19, 0.19]) for (let k = 0; k < 5; k++) g.add(RB(0.16, 0.035, 0.018, 0.004), '#b9c0ca', 'chrome', [x, 0.615, -0.9 + k * 0.03]);
    g.add(CYL, steel, 'metal', [0.31, 0.36, -0.75], [0, 0, Math.PI / 2], [0.07, 0.03, 0.07]);
    g.add(CYL, steel, 'metal', [0.31, 0.24, -0.86], [0, 0, Math.PI / 2], [0.045, 0.03, 0.045]);
    g.add(RB(0.012, 0.05, 0.2, 0.004), '#14161c', 'rubber', [0.325, 0.3, -0.81], [0.82, 0, 0]);
    g.add(new THREE.ConeGeometry(0.075, 0.13, 16, 1, true), '#c94f3a', 'fabric', [0, 0.68, -0.6], [-Math.PI / 2, 0, 0]);
    g.add(CYL, '#d7dce3', 'chrome', [0, 0.68, -0.665], [Math.PI / 2, 0, 0], [0.078, 0.014, 0.078]);
    for (const x of [-0.07, 0.07]) g.add(new THREE.TorusGeometry(0.06, 0.006, 4, 10, Math.PI), red, 'rubber', [x * 1.9, 0.64, -0.72], [0, Math.PI / 2, 0]);
    g.add(CYL, '#d7dce3', 'chrome', [-0.24, 0.61, -0.62], [0, 0, 0], [0.03, 0.02, 0.03]);
    // aerial with a pennant
    g.add(CYL, '#30343c', 'metal', [-0.27, 0.9, -1.0], [-0.12, 0, 0], [0.006, 0.7, 0.006]);
    g.add(new THREE.ConeGeometry(0.05, 0.16, 3), accent, 'paint', [-0.27, 1.21, -1.12], [-Math.PI / 2, 0, Math.PI / 2], [1, 1, 0.25]);
    // number-plate holder and a fine pinstripe round the nose
    g.add(RB(0.3, 0.1, 0.012, 0.004), '#f4f4f2', 'plastic', [0, 0.335, -1.098]);
    g.add(new THREE.TorusGeometry(0.33, 0.006, 4, 28, Math.PI), accent, 'paint', [0, 0.31, 0.62], [Math.PI / 2 - 0.02, 0, 0], [1, 1.72, 1]);
    const lamps: THREE.BufferGeometry[] = [];
    if (body !== 'balanced') this.bodyKit(g, body, paint, deep, accent, lamps, S, lift);
    const shell = new THREE.Mesh(g.build(), this.mat);
    shell.castShadow = true;
    this.body.add(shell);

    // steering wheel
    const sw = new KGeo();
    sw.add(new THREE.TorusGeometry(0.14, 0.024, 8, 24), '#1b1d22', 'rubber', [0, 0, 0]);
    sw.add(CYL, paint, 'paint', [0, 0, 0], [Math.PI / 2, 0, 0], [0.05, 0.04, 0.05]);
    for (const a of [0, Math.PI * 0.75, Math.PI * 1.25]) sw.add(RB(0.022, 0.13, 0.02, 0.008), '#9aa1ab', 'metal', [Math.sin(a) * 0.065, -Math.cos(a) * 0.065, 0], [0, 0, a]);
    const swm = new THREE.Mesh(sw.build(), this.mat);
    swm.castShadow = true;
    this.steering.add(swm);
    this.steering.position.set(0, 0.62, 0.24);
    this.steering.rotation.x = -0.95;
    this.body.add(this.steering);

    // lights: headlights, and two round tail lamps that flare when braking
    const lights = new THREE.Mesh(
      mergeGeometries([new THREE.SphereGeometry(0.05, 12, 8).translate(-0.16, 0.33, 1.08), new THREE.SphereGeometry(0.05, 12, 8).translate(0.16, 0.33, 1.08), ...lamps]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.2), toneMapped: false }),
    );
    this.body.add(lights);
    // LED rings round the headlights, light strips along the pods and a glow under the floor
    this.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).offsetHSL(0, 0.2, 0.1).multiplyScalar(1.9), toneMapped: false });
    const leds: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      leds.push(new THREE.TorusGeometry(0.066, 0.01, 6, 20).translate(sx * 0.16, 0.33, 1.075));
      leds.push(new THREE.BoxGeometry(0.012, 0.016, 0.9).translate(sx * 0.615, 0.265, -0.02));
      leds.push(new THREE.BoxGeometry(0.2, 0.012, 0.012).translate(sx * 0.4, 0.165, 1.135));
    }
    const ledM = new THREE.Mesh(mergeGeometries(leds), this.glow);
    this.body.add(ledM);
    leds.forEach((l) => l.dispose());
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), color: new THREE.Color(color).offsetHSL(0, 0.2, 0.08), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.under.renderOrder = 2;
    this.root.add(this.under);
    // a tinted wind deflector in front of the wheel
    const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.16, 20, 1, true, -0.9, 1.8).translate(0, 0.6, 0.12), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).offsetHSL(0, -0.2, 0.25), roughness: 0.08, metalness: 0, transparent: true, opacity: 0.38, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }));
    screen.renderOrder = 3;
    this.body.add(screen);
    this.extra.push(screen.material as THREE.Material);
    // the driver's name across the rear wing and a sponsor strip on each pod
    if (wing !== 'none') {
      const ws = wing === 'big' ? 1.22 : 1, y = wing === 'big' ? 1.04 : 0.88;
      const nm = new THREE.MeshStandardMaterial({ map: banner((label || 'ENGLISH').toUpperCase(), '#ffffff', 'rgba(0,0,0,0)'), transparent: true, alphaTest: 0.35, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.95 * ws, 0.2), nm);
      pl.position.set(0, y + 0.03, -0.935); pl.rotation.set(-Math.PI / 2 + 0.12, 0, Math.PI);
      this.body.add(pl);
      this.extra.push(nm); this.extraTex.push(nm.map!);
    }
    {
      const sm = new THREE.MeshStandardMaterial({ map: banner('ENGLISH RACERS', '#ffffff', 'rgba(0,0,0,0)', true), transparent: true, alphaTest: 0.35, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const sx of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.075), sm); pl.position.set(sx * 0.613, 0.4, -0.3); pl.rotation.y = sx * Math.PI / 2; this.body.add(pl); }
      this.extra.push(sm); this.extraTex.push(sm.map!);
    }
    this.tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.05, 0.05), toneMapped: false });
    const tl = new THREE.Mesh(mergeGeometries(([-0.34, 0.34].flatMap((x) => [-0.045, 0.045].map((dx) => new THREE.CylinderGeometry(0.04, 0.04, 0.03, 14).rotateX(Math.PI / 2).translate(x + dx, 0.25, -1.13))) as THREE.BufferGeometry[]).concat([new THREE.BoxGeometry(0.4, 0.014, 0.014).translate(0, 0.255, -1.1), new THREE.BoxGeometry(0.03, 0.05, 0.02).translate(0, 0.7, -0.5)])), this.tail);
    this.body.add(tl);

    // number roundels with the driver's initial (nose, both pods, rear)
    this.decal = new THREE.MeshStandardMaterial({ map: roundel(label, color), transparent: true, alphaTest: 0.4, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    const disc = new THREE.PlaneGeometry(1, 1);
    for (const [p, r, s] of [
      [[0, 0.483, 0.6], [-Math.PI / 2 + 0.06, 0, 0], 0.2],
      [[-0.614, 0.33, 0.06], [0, -Math.PI / 2, 0], 0.18],
      [[0.614, 0.33, 0.06], [0, Math.PI / 2, 0], 0.18],
      [[0, 0.5, -0.975], [0, Math.PI, 0], 0.15],
    ] as [[number, number, number], [number, number, number], number][]) {
      const m = new THREE.Mesh(disc, this.decal);
      m.position.set(...p); m.rotation.set(...r); m.scale.setScalar(s);
      this.body.add(m);
    }

    // wheels: rubber tyres with a fine tread and a white sidewall band, chrome rims
    // (scaled with the body: radius = height of the axle, so the tyres stay on the ground)
    const fr = 0.22 * B.rf, rr = 0.28 * B.rr, fw = 0.2 * B.wf, rw = 0.3 * B.wr, fx = 0.64 * B.W + (fw - 0.2) / 2, rx = 0.69 * B.W + (rw - 0.3) / 2;
    this.rear = [rx, -0.62 * B.L];
    for (const [x, y, z, r, w, front] of [[-fx, fr, 0.62 * B.L, fr, fw, true], [fx, fr, 0.62 * B.L, fr, fw, true], [-rx, rr, -0.62 * B.L, rr, rw, false], [rx, rr, -0.62 * B.L, rr, rw, false]] as const) {
      const wg = new KGeo();
      const sx = Math.sign(x);
      wg.add(tyre(r, w), '#202228', 'rubber', [0, 0, 0]);
      wg.add(new THREE.TorusGeometry(r * 0.8, r * 0.035, 6, 32), '#e9ecef', 'rubber', [sx * w * 0.5, 0, 0], [0, Math.PI / 2, 0]);
      wg.add(CYL, rim, 'chrome', [0, 0, 0], [0, 0, Math.PI / 2], [r * 0.6, w * 0.82, r * 0.6]);
      wg.add(CYL, '#8d949e', 'metal', [sx * w * 0.42, 0, 0], [0, 0, Math.PI / 2], [r * 0.5, 0.02, r * 0.5]);
      wg.add(CYL, paint, 'paint', [sx * w * 0.45, 0, 0], [0, 0, Math.PI / 2], [r * 0.2, 0.03, r * 0.2]);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; wg.add(RB(0.02, r * 0.5, r * 0.12, 0.01), rim2, 'chrome', [sx * w * 0.44, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3], [a, 0, 0]); }
      // rim lip, ten thin spokes behind the five, centre lock nut, valve; brake disc and caliper
      wg.add(new THREE.TorusGeometry(r * 0.6, r * 0.03, 6, 28), rim, 'chrome', [sx * w * 0.42, 0, 0], [0, Math.PI / 2, 0]);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.31; wg.add(RB(0.012, r * 0.52, r * 0.045, 0.004), rim, 'chrome', [sx * w * 0.4, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3], [a, 0, 0]); }
      wg.add(new THREE.CylinderGeometry(r * 0.11, r * 0.11, 0.03, 6), '#e23a24', 'paint', [sx * (w * 0.45 + 0.022), 0, 0], [0, 0, Math.PI / 2]);
      wg.add(CYL, '#14161c', 'rubber', [sx * w * 0.4, r * 0.52, 0], [0, 0, Math.PI / 2], [0.008, 0.03, 0.008]);
      wg.add(CYL, '#8d949e', 'metal', [-sx * w * 0.36, 0, 0], [0, 0, Math.PI / 2], [r * 0.5, 0.012, r * 0.5]);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; wg.add(CYL, '#3a404c', 'metal', [-sx * (w * 0.36 + 0.007), Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36], [0, 0, Math.PI / 2], [r * 0.035, 0.004, r * 0.035]); }
      const nT = front ? 22 : 26;
      for (let k = 0; k < nT; k++) {
        const a = (k / nT) * Math.PI * 2;
        // (offroad: chunky knobs instead of a fine tread)
        const knob = body === 'offroad' ? 0.045 : 0.016;
        for (const side of [-1, 1]) wg.add(BOX, '#26282e', 'rubber', [side * w * 0.22, Math.cos(a + side * 0.07) * (r + knob / 4), Math.sin(a + side * 0.07) * (r + knob / 4)], [a + side * 0.07, side * 0.35, 0], [w * 0.4, knob, body === 'offroad' ? 0.07 : 0.045]);
      }
      const pivot = new THREE.Group(), spin = new THREE.Group();
      pivot.position.set(x, y, z);
      const m = new THREE.Mesh(wg.build(), this.mat);
      m.castShadow = true;
      spin.add(m); pivot.add(spin);
      this.body.add(pivot);
      this.wheels.push({ pivot, spin, r, w, front, base: new THREE.Vector3(x, y, z) });
    }
    this.root.add(this.body);
    if (body !== 'balanced') this.fitBody(S, lift, B.W, B.L);

    // the driver's scarf (placed when a driver sits down)
    {
      const sg = new THREE.PlaneGeometry(0.15, 1, 2, 8);
      const sm = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).offsetHSL(0.5, 0.1, 0.12), roughness: 0.8, side: THREE.DoubleSide });
      this.scarf = new THREE.Mesh(sg, sm);
      this.scarf.visible = false;
      this.scarf.castShadow = true;
      this.scarf.frustumCulled = false;
      this.body.add(this.scarf);
      this.extra.push(sm);
    }

    // dizzy stars that circle over the driver's head after a hit
    const shape = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + Math.PI / 2, r = k % 2 ? 0.07 : 0.17; if (k) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }).translate(0, 0, -0.02);
    this.starMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 0.4), toneMapped: false });
    for (let k = 0; k < 4; k++) this.stars.add(new THREE.Mesh(sg, this.starMat));
    this.stars.visible = false;
    this.body.add(this.stars);

    // soft contact shadow that stays on the ground (grounds the kart even with blurry shadow maps)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    this.blob.renderOrder = 1;
    this.root.add(this.blob);
  }

  /** Stretch the shell and everything fixed to it to the body's proportions (the wheels were already
      built in place); the anchors (exhaust, wing tips, seat, tail lamps) move with it. */
  private fitBody(S: THREE.Vector3, lift: number, W: number, L: number) {
    for (const c of this.body.children) {
      if (c === this.steering || c === this.stars || c === this.scarf || this.wheels.some((w) => w.pivot === c)) continue;
      const m = c as THREE.Mesh;
      const flat = m.geometry && (m.geometry as THREE.PlaneGeometry).type === 'PlaneGeometry';
      // decals and name plates keep their shape and just move; everything else stretches
      if (flat) { c.position.multiply(S); c.position.y += lift; c.scale.x *= c.position.z < -0.5 ? W : 1; }
      else { c.scale.multiply(S); c.position.multiply(S); c.position.y += lift; }
    }
    this.steering.position.multiply(S); this.steering.position.y += lift;
    for (const e of this.exhaust) { e.multiply(S); e.y += lift; }
    this.wingTip = [this.wingTip[0] * S.x, this.wingTip[1] * S.y + lift, this.wingTip[2] * S.z];
    this.seat.multiply(S); this.seat.y += lift;
    if (this.bodyKind === 'speedster') this.seat.z -= 0.1;
    this.under.scale.set(W, 1, L);
  }

  /** The traits of each body (in the original kart's coordinates: they stretch with it). */
  private bodyKit(g: KGeo, body: KartBody, paint: THREE.Color, deep: THREE.Color, accent: THREE.Color, lamps: THREE.BufferGeometry[], S: THREE.Vector3, lift: number) {
    const carbon = '#191b21', steel = '#9aa1ab', chrome = '#d7dce3';
    // (lamps are given in final coordinates: they join the unlit headlight mesh, which also stretches)
    const lamp = (x: number, y: number, z: number, r: number) => lamps.push(new THREE.SphereGeometry(r, 10, 6).scale(1 / S.x, 1 / S.y, 1 / S.z).translate(x / S.x, (y - lift) / S.y, z / S.z));
    if (body === 'speedster') {
      // long wedge nose with a sharp tip, a dorsal fin behind the driver, low side blades
      g.add(new THREE.ConeGeometry(0.34, 0.75, 4), paint, 'paint', [0, 0.24, 1.2], [Math.PI / 2, Math.PI / 4, 0], [1.25, 1, 0.42]);
      g.add(new THREE.ConeGeometry(0.1, 0.5, 4), '#ffffff', 'paint', [0, 0.335, 1.12], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 0.3]);
      g.add(RB(0.035, 0.42, 0.62, 0.015), paint, 'paint', [0, 0.84, -0.78], [-0.42, 0, 0]);
      g.add(RB(0.04, 0.05, 0.6, 0.012), '#ffffff', 'paint', [0, 1.02, -0.86], [-0.42, 0, 0]);
      for (const sx of [-1, 1]) g.add(RB(0.05, 0.06, 1.3, 0.02), accent, 'paint', [sx * 0.6, 0.27, 0.05]);
    } else if (body === 'drifter') {
      // flared arches over every wheel, a wide splitter and canards
      for (const sx of [-1, 1]) {
        g.add(RB(0.2, 0.09, 0.62, 0.035), paint, 'paint', [sx * 0.66, 0.47, 0.62]);
        g.add(RB(0.3, 0.1, 0.78, 0.04), paint, 'paint', [sx * 0.72, 0.66, -0.62]);
        g.add(RB(0.31, 0.025, 0.7, 0.01), '#ffffff', 'paint', [sx * 0.72, 0.715, -0.62]);
        g.add(RB(0.18, 0.02, 0.12, 0.008), carbon, 'plastic', [sx * 0.55, 0.3, 1.12], [0, sx * -0.4, 0.25 * sx]);
      }
      g.add(RB(1.56, 0.03, 0.3, 0.012), carbon, 'plastic', [0, 0.08, 1.24]);
      g.add(RB(1.5, 0.02, 0.05, 0.008), accent, 'paint', [0, 0.1, 1.38]);
    } else if (body === 'tank') {
      // square bumpers, a roll bar over the driver, two thick exhausts, armour on the pods
      g.add(RB(1.42, 0.22, 0.2, 0.04), '#3a404c', 'metal', [0, 0.26, 1.22]);
      g.add(RB(1.44, 0.05, 0.21, 0.015), '#ffd23f', 'paint', [0, 0.3, 1.23]);
      g.add(RB(1.3, 0.2, 0.18, 0.04), '#3a404c', 'metal', [0, 0.24, -1.15]);
      for (const sx of [-1, 1]) {
        g.add(CYL, chrome, 'chrome', [sx * 0.27, 0.82, -0.52], [0, 0, 0], [0.04, 0.62, 0.04]);
        g.add(RB(0.36, 0.3, 0.9, 0.05), deep, 'paint', [sx * 0.5, 0.38, -0.02]);
        g.add(CYL, '#4a505c', 'metal', [sx * 0.34, 0.5, -1.12], [Math.PI / 2, 0, 0], [0.1, 0.36, 0.1]);
        g.add(CYL, '#14161c', 'metal', [sx * 0.34, 0.5, -1.305], [Math.PI / 2, 0, 0], [0.075, 0.02, 0.075]);
      }
      g.add(CYL, chrome, 'chrome', [0, 1.12, -0.52], [0, 0, Math.PI / 2], [0.04, 0.58, 0.04]);
      g.add(CYL, chrome, 'chrome', [0, 0.98, -0.8], [0.95, 0, 0], [0.03, 0.62, 0.03]);
      this.exhaust[0].set(-0.34, 0.5, -1.33); this.exhaust[1].set(0.34, 0.5, -1.33);
    } else if (body === 'rocket') {
      // two big rocket nozzles, an exposed tube frame along the sides
      for (const sx of [-1, 1]) {
        g.add(CYL, '#3a404c', 'metal', [sx * 0.24, 0.55, -1.02], [Math.PI / 2, 0, 0], [0.15, 0.5, 0.15]);
        g.add(CYL, paint, 'paint', [sx * 0.24, 0.55, -0.92], [Math.PI / 2, 0, 0], [0.16, 0.1, 0.16]);
        g.add(new THREE.CylinderGeometry(0.13, 0.2, 0.22, 16, 1, true), chrome, 'chrome', [sx * 0.24, 0.55, -1.36], [Math.PI / 2, 0, 0]);
        g.add(CYL, '#ff8a3d', 'plastic', [sx * 0.24, 0.55, -1.29], [Math.PI / 2, 0, 0], [0.11, 0.02, 0.11]);
        g.add(CYL, chrome, 'chrome', [sx * 0.58, 0.14, 0], [Math.PI / 2, 0, 0], [0.028, 1.9, 0.028]);
        g.add(CYL, chrome, 'chrome', [sx * 0.58, 0.42, 0.05], [Math.PI / 2, 0, 0], [0.022, 1.1, 0.022]);
        for (const z of [-0.45, 0.05, 0.55]) g.add(CYL, chrome, 'chrome', [sx * 0.58, 0.28, z], [0, 0, 0], [0.02, 0.28, 0.02]);
      }
      this.exhaust[0].set(-0.24, 0.55, -1.47); this.exhaust[1].set(0.24, 0.55, -1.47);
    } else if (body === 'offroad') {
      // roll cage with a light bar on the roof, a bull bar, skid plate and mud flaps
      for (const sx of [-1, 1]) {
        g.add(CYL, '#30343c', 'metal', [sx * 0.34, 0.86, -0.2], [0.18, 0, 0], [0.03, 0.82, 0.03]);
        g.add(CYL, '#30343c', 'metal', [sx * 0.34, 0.86, -0.72], [-0.12, 0, 0], [0.03, 0.82, 0.03]);
        g.add(CYL, '#30343c', 'metal', [sx * 0.34, 1.26, -0.45], [Math.PI / 2, 0, 0], [0.03, 0.62, 0.03]);
        g.add(CYL, chrome, 'chrome', [sx * 0.3, 0.32, 1.28], [0, 0, 0], [0.03, 0.3, 0.03]);
        g.add(RB(0.3, 0.26, 0.03, 0.01), '#14161c', 'rubber', [sx * 0.69, 0.18, -0.98]);
        g.add(RB(0.38, 0.06, 0.66, 0.02), deep, 'paint', [sx * 0.66, 0.5, 0.62]);
      }
      g.add(RB(0.78, 0.06, 0.12, 0.02), '#30343c', 'metal', [0, 1.28, -0.16]);
      g.add(CYL, chrome, 'chrome', [0, 0.46, 1.28], [0, 0, Math.PI / 2], [0.03, 0.62, 0.03]);
      g.add(CYL, chrome, 'chrome', [0, 0.2, 1.28], [0, 0, Math.PI / 2], [0.03, 0.62, 0.03]);
      g.add(RB(0.9, 0.04, 0.5, 0.015), steel, 'metal', [0, 0.08, 0.95], [0.25, 0, 0]);
      for (const x of [-0.27, -0.09, 0.09, 0.27]) {
        g.add(CYL, '#14161c', 'plastic', [x, 1.33, -0.14], [Math.PI / 2, 0, 0], [0.06, 0.06, 0.06]);
        lamp(x * S.x, 1.33 * S.y + lift, -0.105 * S.z, 0.045);
      }
    }
  }

  /** Take the driver out (to seat them in a new kart: the garage). */
  takeDriver() { const d = this.driver; if (d) d.object.removeFromParent(); this.driver = null; return d; }

  /** Seat a teacher in the kart. */
  setDriver(actor: ToonActor) {
    if (this.driver) this.driver.object.removeFromParent();
    this.driver = actor;
    const o = actor.object;
    o.scale.setScalar(1);
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o);
    const s = 1.12 / Math.max(0.2, box.max.y - box.min.y);
    o.scale.setScalar(s);
    this.parts = {};
    for (const n of ['hips', 'legL', 'legR', 'chest', 'armL', 'armR', 'head']) { const p = o.getObjectByName(n); if (p) this.parts[n] = p; }
    this.legLen = this.parts.hips?.position.y ?? 0.4;
    o.position.set(this.seat.x, this.seat.y - this.legLen * s, this.seat.z);
    o.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = !FACE.test(m.name); }); // (eyes and mouths lie on the head: their shadow is the head's)
    this.body.add(o);
    this.afar[1]?.dispose(); this.afar[1] = null;
    actor.play('idle', 0);
    // a racing scarf tied round the neck: it streams out behind with the speed
    if (this.parts.head) {
      this.body.updateWorldMatrix(true, true);
      const neck = this.body.worldToLocal(this.parts.head.getWorldPosition(new THREE.Vector3()));
      this.scarf.position.set(neck.x, neck.y + 0.02, neck.z - 0.13);
      this.scarf.visible = true;
    }
  }

  private afar: (Afar | null)[] = [null, null];
  /** Once a frame, how far the camera is: from 13 m on it is drawn without its smallest pieces. (Karts nobody races, like
      the ones in the garage, never ask.) */
  look(eye: THREE.Vector3, light = false) {
    // (phones: half as many pixels, so half as far)
    const d = eye.distanceTo(this.root.position) * (light ? 2 : 1), man = this.driver?.object;
    if (!this.afar[0]) { const own = new Set<THREE.Object3D>(); man?.traverse((o) => own.add(o)); this.afar[0] = new Afar(this.body, AFAR, 0.045, (m) => m === this.scarf || own.has(m)); }
    if (man && !this.afar[1]) this.afar[1] = new Afar(man, AFAR, 0.045, (m) => FACE.test(m.name)); // (the face is thin layers: it stays as it is)
    for (const a of this.afar) a?.look(d);
  }
  shade(on: boolean) { for (const a of this.afar) a?.shade(on); }

  bump(impact: number) { this.squashV -= Math.min(5, impact * 0.5); }

  private qa = new THREE.Quaternion(); private qb = new THREE.Quaternion(); private qc = new THREE.Quaternion();
  private n = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private ax = new THREE.Vector3(1, 0, 0);

  update(dt: number, k: Kart, t: number, braking: boolean) {
    const q = k.q;
    this.root.position.copy(k.pos);
    // align to the road surface (or pitch with the jump in the air)
    this.qa.setFromAxisAngle(this.up, k.yaw);
    if (k.grounded && q) {
      this.n.set(-(q.slope * q.t.x + q.bank * q.r.x), 1, -(q.slope * q.t.z + q.bank * q.r.z)).normalize();
      this.qb.setFromUnitVectors(this.up, this.n);
      this.qc.copy(this.qb).multiply(this.qa);
    } else {
      const pitch = -Math.atan2(k.vel.y, Math.max(6, k.speed)) * 0.55;
      this.qc.copy(this.qa).multiply(this.qb.setFromAxisAngle(this.ax, pitch));
    }
    if (k.orient) this.qc.copy(k.orient); // riding a loop: the ribbon decides
    this.root.quaternion.slerp(this.qc, 1 - Math.exp(-dt * (k.orient ? 40 : k.grounded ? 16 : 5)));

    // body: drift angle, lean, pitch, squash, kerb rumble, trick roll
    this.driftYaw += (-k.drift * 0.38 - this.driftYaw) * Math.min(1, dt * 7);
    this.roll += (THREE.MathUtils.clamp(k.yawRate * k.speed * 0.0045, -0.08, 0.08) - this.roll) * Math.min(1, dt * 8);
    this.pitch += (-THREE.MathUtils.clamp(k.accelNow * 0.0028, -0.05, 0.07) - this.pitch) * Math.min(1, dt * 6);
    this.squashV += (-this.squash * 220 - this.squashV * 14) * dt;
    this.squash += this.squashV * dt;
    if (k.trick) this.trickA = Math.min(1, k.trickT / 0.36);
    else if (this.trickA > 0) this.trickA = this.trickA >= 1 ? 0 : Math.min(1, this.trickA + dt / 0.36);
    const rumble = k.grounded && k.speed > 4 ? (k.surface === 'kerb' ? Math.sin(t * 75) * 0.012 : k.surface === 'grass' ? (Math.random() - 0.5) * 0.03 : 0) : 0;
    const suspY = rumble + this.squash * 0.3;
    this.body.position.y = suspY;
    this.body.scale.set(1 - this.squash * 0.25, 1 + this.squash, 1 - this.squash * 0.25);
    // contact shadow on the ground under the kart (fades and spreads with height)
    const h = k.q && k.q.ground !== null ? Math.max(0, k.pos.y - k.q.ground) : 8;
    this.blob.position.y = 0.03 - h;
    const bo = Math.max(0, 1 - h / 5);
    (this.blob.material as THREE.MeshBasicMaterial).opacity = 0.5 * bo;
    this.blob.scale.setScalar(1 + h * 0.12);
    this.blob.visible = bo > 0.02;
    // the glow under the floor follows the ground too and flares with a turbo
    this.under.position.y = 0.05 - h;
    this.under.visible = bo > 0.02;
    const um = this.under.material as THREE.MeshBasicMaterial;
    this.glowK += ((k.boostT > 0 ? 1 : k.drift ? 0.75 : 0.4) - this.glowK) * Math.min(1, dt * 6);
    um.opacity = bo * this.glowK * (0.75 + 0.1 * Math.sin(t * 9));
    // thrown by a hit: one full barrel roll while in the air, lifted so the driver clears the road
    if (k.tumbleT > 0 && this.wasTumble <= 0) { this.tumble0 = k.tumbleT; this.tumbleA = 0; }
    this.wasTumble = k.tumbleT;
    if (k.tumbleT > 0) this.tumbleA = 1 - k.tumbleT / Math.max(0.05, this.tumble0);
    else if (this.tumbleA > 0) this.tumbleA = this.tumbleA >= 1 ? 0 : Math.min(1, this.tumbleA + dt * 3);
    const tum = this.tumbleA > 0 ? (1 - Math.pow(1 - this.tumbleA, 2)) * Math.PI * 2 * k.tumbleDir : 0;
    if (this.tumbleA > 0) this.body.position.y += Math.sin(this.tumbleA * Math.PI) * 0.95;
    this.body.rotation.set(this.pitch, this.driftYaw + (k.drift ? Math.sin(t * 22) * 0.012 : 0), this.roll + this.trickA * Math.PI * 2 + tum, 'YXZ');
    // dizzy stars while spinning out (and a moment after)
    this.dizzy = k.spinT > 0 ? 1 : Math.max(0, this.dizzy - dt * 1.4);
    this.stars.visible = this.dizzy > 0.02;
    if (this.stars.visible) {
      this.stars.position.set(0, 1.62, -0.16);
      this.stars.children.forEach((m, i) => {
        const a = t * 7 + (i / 4) * Math.PI * 2;
        m.position.set(Math.cos(a) * 0.42, Math.sin(t * 9 + i * 1.7) * 0.06, Math.sin(a) * 0.42);
        m.rotation.set(0, -a + Math.PI / 2, 0);
        m.scale.setScalar(Math.min(1, this.dizzy * 1.5));
      });
    }
    // suspension: the chassis squashes and rumbles, the wheels keep their size and stay down
    const sy = 1 + this.squash, sxz = 1 - this.squash * 0.25;
    for (const w of this.wheels) {
      w.pivot.scale.set(1 / sxz, 1 / sy, 1 / sxz);
      w.pivot.position.set(w.base.x / sxz, (w.base.y - suspY) / sy, w.base.z / sxz);
    }
    if (!k.orient && this.tumbleA <= 0) this.keepOnRoad(k);

    // wheels and steering wheel
    for (const w of this.wheels) {
      w.spin.rotation.x += (k.fwd * dt) / w.r;
      if (w.front) w.pivot.rotation.y = -k.steer * 0.42 + (k.drift ? k.drift * 0.25 : 0);
    }
    this.steering.rotation.z = k.steer * 1.6 - k.drift * 0.5;
    this.tail.color.setRGB(braking ? 2.4 : 0.8, 0.06, 0.06);

    if (this.scarf.visible) {
      const P = this.scarf.geometry.getAttribute('position') as THREE.BufferAttribute, v = Math.min(1, Math.abs(k.speed) / 24);
      for (let r = 0; r <= 8; r++) {
        const u = r / 8, wave = Math.sin(t * (9 + v * 9) - r * 0.9) * u;
        const y = -u * 0.5 * (1 - v) + wave * 0.05 * v + u * 0.1 * v, z = -u * (0.12 + 0.75 * v), x = Math.sin(t * 7 - r * 0.7) * 0.05 * u * v + this.lean * 0.5 * u - k.yawRate * 0.12 * u * v;
        for (let cI = 0; cI < 3; cI++) P.setXYZ(r * 3 + cI, x + (cI - 1) * 0.075 * (1 - u * 0.3), y + (cI - 1) * 0.02 * wave, z);
      }
      P.needsUpdate = true;
    }
    // the driver: sitting, hands on the wheel, leaning into turns
    const d = this.driver;
    if (d) {
      d.setFace(this.face);
      d.update(dt);
      const P = this.parts, st = k.steer;
      // the driver rides the kart: leans hard into turns (more in a drift), is pushed back by a
      // boost and forward by the brakes, bobs with the suspension, flails when thrown
      const leanT = THREE.MathUtils.clamp(st * 0.3 + k.drift * 0.22, -0.5, 0.5);
      this.lean += (leanT - this.lean) * Math.min(1, dt * 7);
      const gT = k.boostT > 0 ? 0.28 : THREE.MathUtils.clamp(-k.accelNow * 0.012, -0.18, 0.22);
      this.surge += (gT - this.surge) * Math.min(1, dt * 5);
      const flail = this.tumbleA > 0 || (k.spinT > 0 && !k.grounded);
      P.hips?.rotation.set(0, 0, this.lean * 0.3);
      P.legL?.rotation.set(-1.42, 0, -0.07);
      P.legR?.rotation.set(-1.42, 0, 0.07);
      P.chest?.rotation.set(-0.06 + this.surge - this.squash * 1.2, -st * 0.2 - k.drift * 0.12, this.lean - this.roll * 1.5);
      if (this.cheer) {
        const w = Math.sin(t * 9) * 0.25;
        P.armL?.rotation.set(0, 0, 2.5 + w);
        P.armR?.rotation.set(0, 0, -2.5 + w);
      } else if (flail) {
        P.armL?.rotation.set(Math.sin(t * 26) * 0.6, 0, 2.2 + Math.sin(t * 31) * 0.5);
        P.armR?.rotation.set(Math.cos(t * 27) * 0.6, 0, -2.2 + Math.cos(t * 29) * 0.5);
      } else if (!k.grounded && k.airT > 0.35 && k.speed > 8) {
        // big air: one fist up
        P.armL?.rotation.set(-1.12 + st * 0.28, 0, 0.3);
        P.armR?.rotation.set(0, 0, -2.6 + Math.sin(t * 12) * 0.15);
      } else {
        P.armL?.rotation.set(-1.12 + st * 0.34, 0, 0.3 + Math.max(0, st) * 0.2);
        P.armR?.rotation.set(-1.12 - st * 0.34, 0, -0.3 - Math.max(0, -st) * 0.2);
      }
      P.head?.rotation.set(0.06 - this.surge * 0.8, -st * 0.45 - k.drift * 0.25, -this.lean * 0.5);
    }
  }

  private _w = new THREE.Vector3(); private _m = new THREE.Matrix4(); private _n = new THREE.Vector3();
  /** Never let a tyre dip into the road: lean, pitch, squash or the body catching up with a bank
      can push one below the surface, so lift the whole kart by the deepest one. */
  private keepOnRoad(k: Kart) {
    const q = k.q;
    if (!q || q.ground === null) return;
    const n = this._n.set(-(q.slope * q.t.x + q.bank * q.r.x), 1, -(q.slope * q.t.z + q.bank * q.r.z)).normalize();
    const above = (k.pos.y - q.ground) * n.y;
    if (above > 1.2) return;
    this.body.updateMatrix();
    let low = Infinity;
    for (const w of this.wheels) {
      w.pivot.updateMatrix();
      this._m.multiplyMatrices(this.body.matrix, w.pivot.matrix);
      for (const ex of [-w.w * 0.5, 0, w.w * 0.5]) for (const ez of [-0.35, 0, 0.35]) {
        this._w.set(ex, -w.r * Math.cos(ez * 2), w.r * Math.sin(ez * 2)).applyMatrix4(this._m).applyQuaternion(this.root.quaternion);
        low = Math.min(low, this._w.dot(n));
      }
    }
    const pen = -(low + above);
    if (pen > 0) this.root.position.addScaledVector(n, pen);
  }

  /** World positions of the exhaust tips. */
  exhaustWorld(out: THREE.Vector3[]) {
    this.body.updateWorldMatrix(true, false);
    for (let i = 0; i < 2; i++) out[i].copy(this.exhaust[i]).applyMatrix4(this.body.matrixWorld);
    return out;
  }
  /** World positions of the rear wing's tips (where the wind ribbons stream from). */
  private wingTip: [number, number, number] = [0.66, 0.98, -0.95];
  wingWorld(out: THREE.Vector3[]) {
    this.body.updateWorldMatrix(true, false);
    for (let i = 0; i < 2; i++) out[i].set((i ? 1 : -1) * this.wingTip[0], this.wingTip[1], this.wingTip[2]).applyMatrix4(this.body.matrixWorld);
    return out;
  }
  /** World position of a rear tyre's contact patch (side −1 / +1). */
  rearContact(side: number, out: THREE.Vector3) {
    out.set(side * this.rear[0], 0.02, this.rear[1]).applyMatrix4(this.body.matrixWorld);
    return out;
  }

  dispose() {
    this.driver?.object.removeFromParent();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !o.name.startsWith('toon')) m.geometry.dispose(); });
    for (const a of this.afar) a?.dispose();
    this.mat.dispose(); this.starMat.dispose(); this.glow.dispose();
    this.extra.forEach((m) => m.dispose()); this.extraTex.forEach((x) => x.dispose());
    { const um = this.under.material as THREE.MeshBasicMaterial; um.map?.dispose(); um.dispose(); }
    this.decal.map?.dispose(); this.decal.dispose();
    const bm = this.blob.material as THREE.MeshBasicMaterial; bm.map?.dispose(); bm.dispose();
    this.root.removeFromParent();
  }
}
