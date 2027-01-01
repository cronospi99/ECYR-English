/* The bathyscaphe seen from its bow, with the yoke that carries the load: a tray on each side, one under the keel, and two
   shelves on the roof when the case has them. The hull is the one of The Tidal Lock; here its great eye is opened, so that
   one sees into the lit cabin. The chains are drawn apart (links.ts). */
import * as THREE from 'three';
import { Builder, lathe, raw, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, type P3 } from '../../../scene/kit';
import type { Uniforms } from '../../../scene/materials';
import { assemble, type Mats } from '../../../scene/props';
import { buildCraft } from '../../../scene-lock/craft';
import { CRAFT } from '../../../physics/lock/layout';
import { along, plate, strip, turned } from '../../../vault/solids';
import { LIT, SUB, type Berth } from './layout';
import { ribbon, signPlate, write } from './letters';
import { digits } from './pieces';
import { bolt, bolts, cog, disc, ngon, skin } from './solids';

const WOOD: RGB = [0.25, 0.14, 0.07], GOLD: RGB = [0.66, 0.40, 0.145], STEEL: RGB = [0.44, 0.42, 0.37], LEAD: RGB = [0.10, 0.105, 0.11], D = 1.28, K = SUB.scale, R = CRAFT.radius * K, BOW = 0.92 * K, FRONT: P3 = [0, 0, 1], TAU = Math.PI * 2;
/** Depth of the yoke, behind whatever is piled on the trays, and how high its top is. */
export const YOKE = { z: -0.4, y: 1.0 } as const;
/** Radius of the great eye, and of the opening behind it. */
const EYE = 0.38 * K;

/** The hull of the lock with the plate and the lamp glass of its great eye taken out. */
function opened(mats: Mats, fine: boolean) {
  const craft = buildCraft(mats, fine), r0 = CRAFT.radius, out = fine ? 0.51 : 0.35;
  for (const m of craft.children as THREE.Mesh[]) {
    if (m.name !== 'metal' && m.name !== 'glow') continue; const p = m.geometry.attributes.position, i = m.geometry.index!, keep: number[] = [];
    const gone = (v: number) => { const x = p.getX(v) - 0.92, r = Math.hypot(p.getY(v), p.getZ(v)); return m.name === 'glow' ? x > r0 * 0.9 && r < 0.41 : x > 0 && r < r0 * out && Math.abs(Math.hypot(x, r) - r0) < 0.004; };
    for (let k = 0; k < i.count; k += 3) { const t = [i.getX(k), i.getX(k + 1), i.getX(k + 2)]; if (!t.every(gone)) keep.push(...t); } m.geometry.setIndex(keep);
  }
  return craft;
}
/** What one sees through the eye: a lit cabin with its ribs, dials, pipes and the wheel of the pilot. */
function cabin(b: Builder, fine: boolean) {
  const n = fine ? 28 : 14, back = BOW - 0.16, lit = (g: ReturnType<typeof lathe>, at: P3, color: RGB, rot: P3 = [0, 0, 0]) => b.add('glow', g, { at, rot, color, kind: LIT.craft }), front = BOW + R * 0.93;
  lit(turned([[EYE + 0.005, front + 0.02], [EYE + 0.16, back + 0.3], [EYE + 0.16, back], [0, back]], n, 0), [0, 0, 0], [0.24, 0.062, 0.006]);
  for (const z of [0.2, 0.42]) lit(turned([[EYE + 0.15 - z * 0.1, back + z + 0.05], [EYE + 0.07 - z * 0.1, back + z + 0.05], [EYE + 0.07 - z * 0.1, back + z]], n, 0), [0, 0, 0], [0.50, 0.19, 0.03]);
  // the bulkhead at the back: a round door between two bands of brass, a shelf of instruments on one side, pipes on the other
  const f = back + 0.02, amber: RGB = [0.74, 0.20, 0.014], deep: RGB = [0.05, 0.014, 0.002], rim: RGB = [0.62, 0.24, 0.04]; for (let k = -3; k <= 3; k++) lit(plate([[-0.007, -0.45], [0.007, -0.45], [0.007, 0.45], [-0.007, 0.45]], 0.01, 0), [k * 0.125, 0, f], deep);
  lit(turned([[0.19, 0], [0.19, 0.03], [0.155, 0.04], [0.15, 0.01], [0, 0.01]], n, 0.006), [0.055, 0.02, f], rim); lit(disc(0.15, n), [0.055, 0.02, f + 0.015], amber); lit(raw(new THREE.TorusGeometry(0.062, 0.01, 5, n / 2)), [0.055, 0.02, f + 0.05], deep); for (let k = 0; k < 3; k++) lit(strip([-0.06, 0], [0.06, 0], 0.012, 0.01, 0), [0.055, 0.02, f + 0.045], deep, [0, 0, (k * Math.PI) / 3]);
  for (const [x, y, r, t] of [[-0.225, 0.13, 0.058, -0.7], [-0.235, -0.01, 0.045, 0.9]] as const) { lit(disc(r * 1.25, n / 2), [x, y, f + 0.035], deep); lit(disc(r, n / 2), [x, y, f + 0.04], [0.95, 0.52, 0.16]); lit(strip([0, 0], [Math.sin(t) * r * 0.85, Math.cos(t) * r * 0.85], 0.012, 0.004, 0), [x, y, f + 0.044], deep); }
  lit(lathe([[0.06, -0.01], [0.05, -0.05], [0, -0.07]], n / 2), [0.1, 0.27, f + 0.2], [3.0, 1.7, 0.6]); lit(lathe([[0.085, -0.01], [0.04, 0.03], [0.012, 0.03], [0.012, 0.2]], n / 2), [0.1, 0.27, f + 0.2], deep);
  for (const x of [0.285, 0.325]) lit(tube([[x, -0.35, f + 0.05], [x, 0.0, f + 0.05], [x - 0.04, 0.3, f + 0.05]], 0.015, 8, 5), [0, 0, 0], [0.8, 0.30, 0.09]);
  // the wheel of the pilot and its column stand against the light, low and to one side
  const wx = -0.07, wy = -0.2, wz = f + 0.32, dark: RGB = [0.014, 0.005, 0.001]; lit(raw(new THREE.TorusGeometry(0.105, 0.013, 5, n)), [wx, wy, wz], dark); for (let k = 0; k < 6; k++) lit(strip([0, 0.02], [0, 0.135], 0.012, 0.012, 0), [wx, wy, wz], dark, [0, 0, (k * TAU) / 6]); lit(disc(0.026, 8), [wx, wy, wz + 0.02], rim);
}
/** Fittings of the bow: clamps of the eye, straps of the shell, grab rails, cages of the headlamps, a plate with the name. */
function fittings(b: Builder, fine: boolean) {
  const z = BOW + R * 0.93, n = fine ? 32 : 16; b.add('metal', turned([[EYE * 1.5, z + 0.09], [EYE * 1.5, z + 0.115], [EYE * 1.36, z + 0.13], [EYE * 1.33, z + 0.115]], n, 0.006), { color: COPPER, kind: -0.1 }); b.add('metal', turned([[EYE * 1.1, z + 0.145], [EYE * 1.1, z + 0.175], [EYE * 0.98, z + 0.185], [EYE * 0.95, z + 0.03]], n, 0.008), { color: BRASS, kind: -0.2 });
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) * (TAU / 6), s = Math.sin(a), c = Math.cos(a), q = EYE * 1.52; if (fine || k % 2) { b.add('metal', plate([[-0.05, -0.1], [0.05, -0.1], [0.035, 0.06], [-0.035, 0.06]], 0.05, 0.012), { at: [s * q, c * q, z + 0.085], rot: [0, 0, -a], color: GOLD, kind: -0.1 }); b.add('metal', turned([[0.028, 0], [0.028, 0.06], [0.018, 0.075], [0, 0.08]], 8, 0.005), { at: [s * q, c * q, z + 0.13], color: STEEL, kind: -0.4 }); b.add('metal', strip([-0.06, 0], [0.06, 0], 0.026, 0.02, 0.005), { at: [s * q, c * q, z + 0.17], rot: [0, 0, -a + 0.5], color: BRASS, kind: -0.2 }); } }
  b.box('metal', -EYE * 1.62, 0, z + 0.05, 0.1, 0.26, 0.1, { color: BRONZE, b: 0.02, solid: false }); b.add('metal', along('y', turned([[0.03, -0.16], [0.03, 0.16], [0, 0.17]], 8, 0.006)), { at: [-EYE * 1.7, 0, z + 0.09], color: STEEL, kind: -0.4 });
  // straps over the shell, from the eye to the first hoop, with their rivets
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * (TAU / 8), e0 = 0.68, e1 = 1.2, at = (e: number, off: number, r: number): P3 => { const q = Math.sin(e) * r, t = off / q; return [Math.sin(a + t) * q, Math.cos(a + t) * q, BOW + Math.cos(e) * r]; }; b.add('metal', skin(fine ? 2 : 1, fine ? 5 : 3, (u, v) => at(e0 + (e1 - e0) * v, (0.5 - u) * 0.075, R + 0.014)), { color: GOLD, kind: -0.05 }); if (fine) for (let i = 0; i < 4; i++) { const p = at(e0 + 0.05 + i * 0.14, 0, R + 0.014); bolt(b, 'trim', p, [p[0], p[1], p[2] - BOW], 0.019, COPPER, false); } }
  for (const s of [-1, 1]) { b.add('metal', tube([[s * 0.58, 0.42, BOW + 0.34], [s * 0.65, 0.34, BOW + 0.46], [s * 0.69, 0, BOW + 0.52], [s * 0.65, -0.34, BOW + 0.46], [s * 0.58, -0.42, BOW + 0.34]], 0.02, fine ? 16 : 8, 6), { color: BRASS, kind: -0.2 });
    const lx = s * 0.62 * K, ly = 0.72 * K, lz = 1.5 * K + 0.085; for (const q of [-0.07, 0, 0.07]) b.add('trim', tube([[lx + q, ly - 0.14, lz], [lx + q * 1.1, ly, lz + 0.06], [lx + q, ly + 0.14, lz]], 0.009, 6, 4), { color: BRONZE }); b.add('metal', skin(fine ? 9 : 5, 1, (u, v) => { const t = (u - 0.5) * 2.5; return [lx - Math.sin(t) * 0.175, ly + Math.cos(t) * 0.175, lz - 0.05 + v * 0.16]; }, true), { color: GOLD }); b.add('metal', raw(new THREE.TorusGeometry(0.165, 0.014, 5, n / 2)), { at: [lx, ly, lz], color: BRASS, kind: -0.2 }); }
  signPlate(b, 0, -0.74, BOW + 0.62, 1.02, 0.19, { name: 'metal', rim: 0.025 }); write(b, 'PATIENCE', 0, -0.74, BOW + 0.675, 0.115, { w: 0.15 }); for (const s of [-1, 1]) b.add('metal', tube([[s * 0.34, -0.72, BOW + 0.62], [s * 0.34, -0.62, BOW + 0.45]], 0.02, 2, 5), { color: BRONZE });
  // pigs of lead strapped between the shoes
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.add('metal', plate([[-0.11, 0], [0.11, 0], [0.085, 0.13], [-0.085, 0.13]], 0.3, 0.02), { at: [s * 0.13, -0.93 - 0.14 * k, 0.35 - k * 0.06], color: LEAD, kind: -0.45 }); b.add('metal', strip([-0.27, -0.85], [0.27, -0.85], 0.03, 0.02, 0.005), { at: [0, 0, 0.64], color: BRASS });
}
/** Glass of the great eye: a dome that is seen for what it mirrors. It writes depth, so the water takes it for what it is. */
export function buildEye(u: Uniforms) {
  const m = new THREE.Mesh(eyeShape(), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: u.uTime }, vertexShader: 'varying vec3 vN,vV; varying vec2 q; void main(){ q=position.xy/' + EYE.toFixed(4) + '; vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*m; }',
    fragmentShader: `varying vec3 vN,vV; varying vec2 q; void main(){ float r=length(q), f=1.-max(dot(normalize(vN),normalize(vV)),0.); vec3 c=vec3(.10,.22,.20)*smoothstep(.62,1.,r)*.5+vec3(.10,.22,.20)*f*f;
      float ring=smoothstep(.055,.02,abs(r-.80)), a=atan(q.y,q.x); c+=vec3(.42,.62,.56)*ring*smoothstep(.62,.20,abs(a-2.2))*.55+vec3(.60,.36,.14)*ring*smoothstep(.34,.10,abs(a+.75))*.45; // a window of the hall and a lamp, bent by the dome
      c+=vec3(.30,.44,.40)*smoothstep(.085,.05,length((q-vec2(-.34,.44))*vec2(1.,1.7)))*.35; gl_FragColor=vec4(c,.05+.55*smoothstep(.80,1.,r)); }`,
  }));
  m.position.z = BOW + R * 0.93 + 0.11; m.userData.skin = true; m.name = 'eye'; m.renderOrder = 2; return m;
}
function eyeShape() { const n = 28, rows = 4, r = turned(Array.from({ length: rows + 1 }, (_, k) => { const t = k / rows; return [EYE * 1.02 * (1 - t), 0.075 * (1 - (1 - t) ** 2)] as const; }), n, 0), g = new THREE.BufferGeometry(); for (let k = 0; k < r.p.length; k += 3) { const [x, y] = [r.p[k] / EYE, r.p[k + 1] / EYE], l = Math.hypot(x * 0.42, y * 0.42, 1); r.n[k] = (x * 0.42) / l; r.n[k + 1] = (y * 0.42) / l; r.n[k + 2] = 1 / l; } g.setAttribute('position', new THREE.Float32BufferAttribute(r.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(r.n, 3)); g.setIndex(r.i); return g; }

export function buildSub(mats: Mats, fine: boolean) {
  const g = new THREE.Group(), craft = opened(mats, fine); craft.scale.setScalar(K); craft.rotation.y = -Math.PI / 2; g.add(craft);
  const b = new Builder(fine); cabin(b, fine); fittings(b, fine); const bow = assemble(b, mats); bow.name = 'bow'; g.add(bow); g.name = 'sub'; g.userData.anchor = new THREE.Vector3(0, 0, 1.3); return g;
}
/** Corners of a tray where a chain takes hold, from the middle of its top. */
export const corners = (w: number) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => new THREE.Vector3((x * w) / 2, 0.06, z * (D / 2 - 0.03)));
/** A tray of planks in a frame of brass. Origin: the middle of its top. */
export function buildTray(mats: Mats, fine: boolean, w: number, plateText = '') {
  const b = new Builder(fine), d = D, n = Math.max(3, Math.round(w / 0.3)); for (let k = 0; k < n; k++) b.board('wood', (k + 0.5) * (w / n) - w / 2, -0.035, 0, w / n - 0.012, 0.06, d - 0.02, w * 7 + k, { color: [WOOD[0] * (0.9 + 0.2 * (k & 1)), WOOD[1] * (0.9 + 0.2 * (k & 1)), WOOD[2]], b: 0.008 });
  b.box('metal', 0, -0.085, 0, w - 0.04, 0.03, d - 0.04, { color: BRONZE, kind: 0.1, b: 0, solid: false });
  for (const z of [-1, 1]) { b.box('metal', 0, -0.04, (z * d) / 2, w + 0.1, 0.12, 0.055, { color: GOLD, kind: -0.12, b: 0.016, solid: false }); b.box('metal', 0, 0.022, (z * d) / 2, w + 0.06, 0.022, 0.08, { color: BRASS, kind: -0.2, b: 0.008, solid: false }); }
  for (const x of [-1, 1]) { b.box('metal', (x * w) / 2, -0.04, 0, 0.055, 0.12, d, { color: GOLD, kind: -0.12, b: 0.016, solid: false }); for (const z of [-1, 1]) { b.box('metal', (x * w) / 2, -0.04, (z * d) / 2, 0.15, 0.17, 0.12, { color: BRASS, kind: -0.15, b: 0.025, solid: false }); b.add('metal', raw(new THREE.TorusGeometry(0.035, 0.012, 5, fine ? 10 : 7)), { at: [(x * w) / 2, 0.06, z * (d / 2 - 0.03)], rot: [0, Math.PI / 2, 0], color: STEEL, kind: -0.4 }); } }
  if (fine) bolts(b, 'trim', [-w / 2 + 0.2, -0.04, d / 2 + 0.028], [w / 2 - 0.2, -0.04, d / 2 + 0.028], Math.max(3, Math.round(w / 0.28)), FRONT, 0.018, COPPER);
  if (plateText) { signPlate(b, 0, -0.22, d / 2 - 0.005, 0.6, 0.23, { name: 'metal', rim: 0.022 }); digits(b, plateText, 0, -0.22, d / 2 + 0.048, 0.085); }
  return assemble(b, mats);
}
/** The yoke and the bars that hold the trays. */
export function buildFrame(mats: Mats, fine: boolean, list: readonly Berth[]) {
  const b = new Builder(fine), rod = (a: P3, c: P3, r = 0.032, color: RGB = BRASS) => b.add('metal', tube([a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c], r, 2, fine ? 8 : 5), { color, kind: -0.1 }), z = D / 2 - 0.03, { y: top, z: yz } = YOKE;
  const left = list.find((q) => q.x < 0), right = list.find((q) => q.x > 0), x0 = left ? left.x - left.w / 2 : -1.15, x1 = right ? right.x + right.w / 2 : 1.15, mid = (x0 + x1) / 2, l = x1 - x0;
  // a beam of two flanges and a web, riveted, with a nose at each end
  b.box('metal', mid, top, yz, l + 0.1, 0.2, 0.06, { color: GOLD, kind: -0.05, b: 0.01, solid: false }); for (const e of [-1, 1]) { b.box('metal', mid, top + e * 0.105, yz, l + 0.16, 0.035, 0.17, { color: BRASS, kind: -0.15, b: 0.01, solid: false }); b.add('metal', along('x', turned([[0.06, 0], [0.13, 0.01], [0.13, 0.05], [0.07, 0.07], [0.05, 0.12], [0, 0.13]], fine ? 14 : 8, 0.01)), { at: [e > 0 ? x1 + 0.06 : x0 - 0.06, top, yz], rot: [0, e > 0 ? 0 : Math.PI, 0], color: COPPER, kind: -0.1 }); }
  b.add('trim', ribbon([[x0 + 0.05, -0.055], [x1 - 0.05, -0.055], [x1 - 0.05, 0.055], [x0 + 0.05, 0.055], [x0 + 0.05, -0.055]], 0.014, 0.01), { at: [0, top, yz + 0.03], color: BRONZE, kind: 0.2 }); if (fine) bolts(b, 'trim', [x0 + 0.1, top, yz + 0.032], [x1 - 0.1, top, yz + 0.032], Math.round(l / 0.3), FRONT, 0.022, COPPER);
  for (const q of [left, right]) if (q) for (const s of [-1, 1]) { const x = q.x + (s * q.w) / 2; b.add('metal', plate([[-0.07, 0.15], [0.07, 0.15], [0.07, -0.1], [0.03, -0.17], [-0.03, -0.17], [-0.07, -0.1]], 0.05, 0.012), { at: [x, top, yz + 0.05], color: GOLD, kind: -0.12 }); bolt(b, 'metal', [x, top - 0.07, yz + 0.1], FRONT, 0.035, STEEL); }
  for (const s of [-1, 1]) b.add('metal', plate([[0, 0], [0.42, 0], [0.42, -0.05], [0.1, -0.36], [0, -0.36]], 0.06, 0.012), { at: [s * 0.3, top - 0.1, yz - 0.03 + (s > 0 ? 0 : 0.06)], rot: [0, s > 0 ? 0 : Math.PI, 0], color: BRONZE }); // it stands on the hull
  for (const q of list) if (!q.x) {
    if (q.y < 0) for (const s of [-1, 1]) for (const e of [-1, 1]) { const a: P3 = [s * 0.6, -0.55, q.z * 0.4 + e * 0.3], c: P3 = [s * Math.max(0.56, q.w / 2 - 0.02), q.y, q.z + e * z]; rod(a, c, 0.026, GOLD); const m = new THREE.Vector3(...a).lerp(new THREE.Vector3(...c), 0.5), t = new THREE.Vector3(...c).sub(new THREE.Vector3(...a)).normalize(); b.add('metal', along('y', turned([[0.026, -0.11], [0.05, -0.1], [0.05, -0.06], [0.036, -0.05], [0.036, 0.05], [0.05, 0.06], [0.05, 0.1], [0.026, 0.11]], 8, 0.005)), { matrix: new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t)).setPosition(m), color: COPPER }); }
    else { for (const s of [-1, 1]) for (const e of [-1, 1]) { const x = s * (q.w / 2 - 0.03); rod([x, q.y - 1.0, q.z + e * z], [x, q.y + 0.42, q.z + e * z], 0.026); b.add('metal', lathe([[0.026, 0.42], [0.05, 0.45], [0.05, 0.5], [0, 0.56]], 8), { at: [x, q.y, q.z + e * z], color: COPPER }); } for (const s of [-1, 1]) b.add('metal', strip([-s * (q.w / 2 - 0.05), -0.9], [s * (q.w / 2 - 0.05), 0.35], 0.03, 0.016, 0.004), { at: [0, q.y, q.z - z + 0.01 * s], color: BRONZE }); }
  }
  const roof = list.filter((q) => !q.x && q.y > 0); if (roof.length) for (const e of [-1, 1]) b.box('metal', 0, 0.3, 0.05 + e * z, 1.9, 0.08, 0.08, { color: BRONZE, b: 0.02, solid: false });
  return assemble(b, mats);
}
/** Where the hoist holds the sub, from the middle of the hull: half the distance of its two chains, height and depth. */
export const hoistOf = (roof: boolean) => (roof ? { x: 0.62, y: 2.66, z: 0.05 - (D / 2 - 0.03) } : { x: 0.13, y: 1.95, z: YOKE.z });
/** Block between the hoist and the sling, in the frame of the sub. */
export function buildBlock(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 24 : 12, { y, z } = hoistOf(false); for (const s of [-1, 1]) b.add('metal', plate([[-0.3, 0.02], [-0.22, 0.12], [0.22, 0.12], [0.3, 0.02], [0.24, -0.16], [0.1, -0.26], [-0.1, -0.26], [-0.24, -0.16]], 0.035, 0.012), { at: [0, y - 0.02, z + (s > 0 ? 0.06 : -0.095)], color: s > 0 ? GOLD : BRONZE, kind: -0.1 });
  for (const s of [-1, 1]) { b.add('metal', turned([[0.13, -0.05], [0.13, -0.03], [0.1, 0], [0.13, 0.03], [0.13, 0.05]], n, 0.006), { at: [s * 0.13, y - 0.02, z], color: COPPER }); bolt(b, 'metal', [s * 0.13, y - 0.02, z + 0.095], FRONT, 0.045, STEEL); } b.add('metal', ribbon([[-0.07, -0.12], [0, 0.02], [0.07, -0.12]], 0.03, 0.01), { at: [0, y - 0.05, z + 0.095], color: BRASS, kind: -0.2 });
  b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.024, 6, fine ? 16 : 10)), { at: [0, y - 0.33, z], color: STEEL, kind: -0.4 }); return assemble(b, mats);
}
/** Trolley under the runway of the crane. Origin: between its two wheels of chain. */
export function buildTrolley(mats: Mats, fine: boolean, x: number) {
  const b = new Builder(fine); for (const z of [-0.14, 0.1]) b.add('metal', plate([[-x - 0.16, -0.1], [x + 0.16, -0.1], [x + 0.16, 0.02], [0.34, 0.2], [0.3, 0.3], [-0.3, 0.3], [-0.34, 0.2], [-x - 0.16, 0.02]], 0.04, 0.012), { at: [0, 0, z], color: z > 0 ? GOLD : BRONZE, kind: -0.05 }); for (const s of [-1, 1]) { b.add('metal', turned([[0.1, -0.16], [0.1, 0.16], [0, 0.17]], fine ? 16 : 9, 0.01), { at: [s * 0.16, 0.34, 0], color: IRON, kind: -0.2 }); bolt(b, 'metal', [s * 0.24, 0.2, 0.14], FRONT, 0.03, COPPER); } return assemble(b, mats);
}
export const SHEAVE = 0.3;
/** Pocketed wheel that the chain goes over. Axis +Z. */
export function buildSheave(mats: Mats, fine: boolean) {
  const b = new Builder(fine); b.add('metal', cog(SHEAVE - 0.03, 14, 0.05, fine ? 5 : 0), { at: [0, 0, -0.025], color: COPPER, kind: -0.1 }); b.add('metal', turned([[0.1, -0.07], [0.1, 0.16], [0.06, 0.18], [0, 0.18]], 12, 0.01), { color: BRASS, kind: -0.15 }); b.add('metal', plate(ngon(0.03, 6), 0.03, 0.004), { at: [0.17, 0, 0.02], color: STEEL, kind: -0.4 }); return assemble(b, mats);
}
