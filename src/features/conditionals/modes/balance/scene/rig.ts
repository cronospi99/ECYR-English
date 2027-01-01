/* The bathyscaphe seen from its bow, with the frame that carries the load: a tray on each side, one under the keel, and two
   shelves on the roof when the case has them. The hull is the one of The Tidal Lock. */
import * as THREE from 'three';
import { Builder, lathe, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, type P3 } from '../../../scene/kit';
import { assemble, type Mats } from '../../../scene/props';
import { buildCraft } from '../../../scene-lock/craft';
import { plate } from '../../../vault/solids';
import { SUB, type Berth } from './layout';
import { digits } from './pieces';

const WOOD: RGB = [0.25, 0.14, 0.07], D = 1.28;
export function buildSub(mats: Mats, fine: boolean) {
  const g = new THREE.Group(), craft = buildCraft(mats, fine); craft.scale.setScalar(SUB.scale); craft.rotation.y = -Math.PI / 2; g.add(craft); g.name = 'sub'; g.userData.anchor = new THREE.Vector3(0, 0, 1.3); return g;
}
/** A tray with a rim. Origin: the middle of its top. */
export function buildTray(mats: Mats, fine: boolean, w: number, plateText = '') {
  const b = new Builder(fine), d = D; b.board('wood', 0, -0.04, 0, w, 0.07, d, w * 7, { color: WOOD, b: 0.012 });
  for (const z of [-1, 1]) b.box('metal', 0, -0.035, (z * d) / 2, w + 0.08, 0.13, 0.05, { color: BRASS, b: 0.015, solid: false }); for (const x of [-1, 1]) b.box('metal', (x * w) / 2, -0.035, 0, 0.05, 0.13, d, { color: BRASS, b: 0.015, solid: false });
  if (plateText) { b.box('metal', 0, -0.2, d / 2 + 0.01, 0.62, 0.24, 0.04, { color: [0.05, 0.13, 0.098], kind: -0.7, b: 0.015, solid: false }); digits(b, plateText, 0, -0.2, d / 2 + 0.035, 0.085); }
  return assemble(b, mats);
}
/** The bars that hold the trays. */
export function buildFrame(mats: Mats, fine: boolean, list: readonly Berth[]) {
  const b = new Builder(fine), rod = (a: P3, c: P3, r = 0.032, color: RGB = BRASS) => b.add('metal', tube([a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c], r, 2, fine ? 8 : 5), { color }), z = D / 2 - 0.03, top = 1.0;
  const left = list.find((q) => q.x < 0), right = list.find((q) => q.x > 0);
  if (left && right) {
    b.box('metal', (left.x + right.x) / 2, top, -0.1, right.x - left.x + 0.3, 0.13, 0.15, { color: BRONZE, kind: 0.03, b: 0.03, solid: false }); b.box('metal', (left.x + right.x) / 2, top + 0.09, -0.1, right.x - left.x + 0.1, 0.05, 0.1, { color: BRASS, b: 0.015, solid: false });
    for (const q of [left, right]) { for (const s of [-1, 1]) for (const e of [-1, 1]) rod([q.x + s * 0.06, top, -0.1], [q.x + (s * q.w) / 2, q.y, q.z + e * z], 0.022); b.add('metal', lathe([[0, -0.16], [0.09, -0.1], [0.11, 0], [0.09, 0.1], [0.03, 0.16], [0, 0.24]], 12), { at: [q.x, top, -0.1], color: COPPER }); }
    for (const s of [-1, 1]) b.add('metal', plate([[0, 0], [0.5, 0], [0, 0.34]], 0.05, 0.012), { at: [s * 0.16, top + 0.06, -0.12], rot: [0, s > 0 ? 0 : Math.PI, 0], color: BRONZE });
  }
  for (const q of list) if (!q.x) {
    if (q.y < 0) for (const s of [-1, 1]) for (const e of [-1, 1]) rod([s * 0.6, -0.55, q.z * 0.4 + e * 0.3], [s * Math.max(0.56, q.w / 2 - 0.02), q.y, q.z + e * z], 0.028, BRONZE);
    else for (const s of [-1, 1]) for (const e of [-1, 1]) rod([s * (q.w / 2 - 0.03), q.y - 1.0, q.z + e * z], [s * (q.w / 2 - 0.03), q.y + 0.42, q.z + e * z], 0.026);
  }
  else b.box('metal', 0, 1.0, -0.1, 2.2, 0.13, 0.15, { color: BRONZE, kind: 0.03, b: 0.03, solid: false });
  const roof = list.filter((q) => !q.x && q.y > 0); if (roof.length) for (const e of [-1, 1]) b.box('metal', 0, 0.3, 0.05 + e * z, 1.9, 0.08, 0.08, { color: BRONZE, b: 0.02, solid: false });
  return assemble(b, mats);
}
