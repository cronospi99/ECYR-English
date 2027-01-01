/* THE measures of the river, for the physics, the scene and the interface. Importing this
   file never loads Jolt. Where everything is for each state of the rules: the canonical poses.
   Pure functions of (state, time, water). Both engines end here, always. */
import type { State, Vars } from '../rules';
import { TUNING } from './tuning';

/* ---------- the shared table: one row of STRIDE numbers per body ---------- */

export const PLANKS = 14;
/** Points of a rope (16 stretches). */
export const NODES = 17;
/** x y z, qx qy qz qw, visible (0/1). */
export const STRIDE = 8;
export const BODY = {
  raft: 0,
  /** The planks of the rules (bridge, water, net, pile, raft). */
  plank: 1,
  /** Old deck: only seen while the bridge hangs and the planks of the rules are somewhere else. */
  deck: 1 + PLANKS,
  /** Ring that joins the raft to the guide rope. */
  ring: 1 + 2 * PLANKS,
  /** The rope of the rules. Points only: draw a tube through them. */
  rope: 2 + 2 * PLANKS,
  /** The bridge's other rope. When it falls it breaks between points BREAK-1 and BREAK. */
  spare: 2 + 2 * PLANKS + NODES,
  /** Where the short line from the ring is tied to the raft: draw ring -> cleat. */
  cleat: 2 + 2 * PLANKS + 2 * NODES,
} as const;
export const BODIES = 3 + 2 * PLANKS + 2 * NODES;
export const BREAK = 4;

/* ---------- places (common contract of the scene) ---------- */

export const PLANK_SIZE = [0.8, 0.08, 1.9] as const;
export const RAFT_SIZE = [3, 0.3, 3.4] as const;
export const WALL_X = 6;
export const NET_Z = 9;
/** What floats touches the net a little before its frame. */
export const NET_FACE = 8.9;
export const BRIDGE_Z = -8;
export const RAFT_X = 3.9;
export const RAFT_NET = [-3.6, 7.2, 0.12] as const;
export const POST_X = 6.2;
/** Guide rope: over the upstream edge of the raft, high at the posts and lower in the middle. */
export const GUIDE = { z: -1.95, end: 1.95, middle: 1.45 } as const;
/** Cleat of the raft (its own axes). */
export const CLEAT = [0, 0.18, -1.62] as const;
/** Rope coil and plank pile on the near quay. */
export const COIL = [-7.1, 1.27, -1.6] as const;
export const PILE = [-7.7, 1.2, 2.6] as const;
/** Places on the raft (its own x, z) for 0, 1, 2 and 3 people: SEATS[how many]. */
export const SEATS: readonly (readonly (readonly [x: number, z: number])[])[] = [
  [],
  [[0, 0.3]],
  [[-0.6, -0.35], [0.6, 0.45]],
  [[-0.6, -0.75], [0.6, -0.6], [0, 0.85]],
];
/** Height of the feet over the centre of the raft, bare or with the planks on it. */
export const FEET = { bare: 0.15, reinforced: 0.315 } as const;
/** Landing stage, the same on both banks (distances from the middle of the river): a flight cut into the quay, a low
 *  landing almost at the water and a small gangway that rests on the raft. Nothing of it reaches past `edge` while the
 *  gangway is up, so it never meets a raft that drifts. */
export const LANDING = {
  quay: 1.19, top: 7.9, tread: 0.3, treads: 4, edge: WALL_X, z0: -0.45, z1: 1.15,
  /** Height of the landing: one more step under the last tread. */
  y: 0.34,
  /** Which side each one keeps to: going down to the raft and coming up from it. */
  lanes: [0.05, 0.65],
  /** Hinge at `edge`; `rest` = how high its end stays over the deck, on its rollers. Angles and seconds to lift it. */
  ramp: { z: 0.35, length: 0.95, width: 1.12, rest: 0.06, up: 1.42, seconds: 0.55 },
} as const;
/** Height of each step of the flight: 0 = the first one under the quay, `treads` = the landing. */
export const treadY = (k: number) => LANDING.quay - ((LANDING.quay - LANDING.y) * (k + 1)) / (LANDING.treads + 1);
/** Height of the deck over the centre of the raft at its own x: with planks, one layer near the edges and two in the middle. */
export const deckAt = (x: number, planked: boolean) => (planked ? (Math.abs(x) < 0.82 ? FEET.reinforced : 0.23) : FEET.bare);
const SIDE = 0.95, SLUMP = 0.35;
/** Height of the hanging bridge along x. */
export const bridgeSag = (x: number) => 1.24 - 0.92 * Math.max(0, 1 - (x / 6) ** 2) ** 1.15;
/** Tops of the posts: the two of each bridge rope and the two of the guide rope. */
export const POSTS = {
  rope: [[-POST_X, 1.32, BRIDGE_Z - SIDE], [POST_X, 1.32, BRIDGE_Z - SIDE]],
  spare: [[-POST_X, 1.32, BRIDGE_Z + SIDE], [POST_X, 1.32, BRIDGE_Z + SIDE]],
  guide: [[-POST_X, GUIDE.end, GUIDE.z], [POST_X, GUIDE.end, GUIDE.z]],
} as const;

export type HeightAt = (x: number, z: number, t: number) => number;
export type Drift = 'net' | 'near' | 'none';
/** The state as the physics sees it. "spilled" is only a stop between bridgeFalls and planksDrift. */
export interface Phys {
  bridge: Vars['bridge'];
  rope: Vars['rope'];
  planks: 'bridge' | 'spilled' | 'near' | 'net' | 'hand' | 'raft' | 'none';
  drift: Drift;
  raft: Vars['raft'];
  side: 0 | 1;
}
export type Rider = readonly [x: number, z: number];

export const physOf = (s: Pick<State, 'vars' | 'raftSide'>): Phys => ({
  bridge: s.vars.bridge,
  rope: s.vars.rope,
  planks: s.vars.planks === 'floating' ? 'near' : s.vars.planks,
  drift: s.vars.planks === 'net' || s.vars.current === 'strong' ? 'net' : 'near',
  raft: s.vars.raft,
  side: s.raftSide,
});
export const samePhys = (a: Phys, b: Phys) =>
  a.bridge === b.bridge && a.rope === b.rope && a.planks === b.planks && a.raft === b.raft && a.side === b.side;

/* ---------- small maths, writing in place ---------- */

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth = (u: number) => { const x = clamp(u, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Fixed "random" number of an index, the same in every machine. */
export const hash = (i: number, salt: number) => { const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

/** Turn: yaw, then pitch about x, then roll about z. */
export function setTurn(out: Float32Array, o: number, yaw: number, pitch: number, roll: number) {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cz = Math.cos(roll / 2), sz = Math.sin(roll / 2);
  const w = cy * cx, x = cy * sx, y = sy * cx, z = -sy * sx;
  out[o + 3] = x * cz + y * sz;
  out[o + 4] = y * cz - x * sz;
  out[o + 5] = z * cz + w * sz;
  out[o + 6] = w * cz - z * sz;
}
export const yawOf = (a: Float32Array, o: number) => {
  const x = a[o + 3], y = a[o + 4], z = a[o + 5], w = a[o + 6];
  return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
};
/** out = a..b at u; positions straight, turns by the short way. */
export function mix(out: Float32Array, o: number, a: Float32Array, ao: number, b: Float32Array, bo: number, u: number) {
  for (let k = 0; k < 3; k++) out[o + k] = a[ao + k] + (b[bo + k] - a[ao + k]) * u;
  const s = a[ao + 3] * b[bo + 3] + a[ao + 4] * b[bo + 4] + a[ao + 5] * b[bo + 5] + a[ao + 6] * b[bo + 6] < 0 ? -u : u;
  const v = 1 - u;
  const x = a[ao + 3] * v + b[bo + 3] * s, y = a[ao + 4] * v + b[bo + 4] * s, z = a[ao + 5] * v + b[bo + 5] * s, w = a[ao + 6] * v + b[bo + 6] * s;
  const n = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  out[o + 3] = x * n; out[o + 4] = y * n; out[o + 5] = z * n; out[o + 6] = w * n;
}

function put(out: Float32Array, i: number, x: number, y: number, z: number, visible = 1) {
  const o = i * STRIDE;
  out[o] = x; out[o + 1] = y; out[o + 2] = z;
  out[o + 3] = 0; out[o + 4] = 0; out[o + 5] = 0; out[o + 6] = 1; out[o + 7] = visible;
  return o;
}
/** A point or a plank carried by the raft (its row must be up to date). */
function onRaft(out: Float32Array, i: number, x: number, y: number, z: number, yaw: number) {
  const o = put(out, i, 0, 0, 0);
  setTurn(out, o, yaw, 0, 0);
  const qx = out[3], qy = out[4], qz = out[5], qw = out[6];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out[o] = out[0] + x + qw * tx + qy * tz - qz * ty;
  out[o + 1] = out[1] + y + qw * ty + qz * tx - qx * tz;
  out[o + 2] = out[2] + z + qw * tz + qx * ty - qy * tx;
  const by = out[o + 4], bw = out[o + 6];
  out[o + 3] = qx * bw - qz * by;
  out[o + 4] = qw * by + qy * bw;
  out[o + 5] = qz * bw + qx * by;
  out[o + 6] = qw * bw - qy * by;
}

/* ---------- the raft ---------- */

/** The 9 points where the water pushes (local x and z). */
export const PUSH = [-1.2, 0, 1.2] as const;
export const PUSH_Z = [-1.4, 0, 1.4] as const;
const MEAN_X2 = (2 * 1.2 * 1.2) / 3, MEAN_Z2 = (2 * 1.4 * 1.4) / 3;
export const RAFT_K = (TUNING.raft.person * TUNING.gravity) / TUNING.raft.sink;

/** Where the raft rests: x, z, yaw. It breathes a little with the current. */
export function raftSpot(s: Phys, t: number, out: Float64Array) {
  const net = s.raft === 'net';
  out[0] = (net ? RAFT_NET[0] : s.side ? RAFT_X : -RAFT_X) + 0.02 * Math.sin(t * 0.8);
  out[1] = (net ? RAFT_NET[1] : 0) + 0.025 * Math.sin(t * 1.1 + 1);
  out[2] = (net ? RAFT_NET[2] : 0) + 0.012 * Math.sin(t * 0.9 + 2);
}
/** Full resting pose of a raft at that spot: height and tilt of the water under it, plus the riders. */
export function raftPose(out: Float32Array, spot: Float64Array, riders: readonly Rider[], t: number, heightAt: HeightAt) {
  const c = Math.cos(spot[2]), s = Math.sin(spot[2]);
  let mean = 0, sx = 0, sz = 0;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const lx = PUSH[a], lz = PUSH_Z[b];
    const h = heightAt(spot[0] + lx * c + lz * s, spot[1] - lx * s + lz * c, t);
    mean += h; sx += h * lx; sz += h * lz;
  }
  mean /= 9; sx /= 9 * MEAN_X2; sz /= 9 * MEAN_Z2;
  const g = (TUNING.raft.person * TUNING.gravity * TUNING.raft.tilt) / RAFT_K;
  for (let i = 0; i < riders.length; i++) { sx -= (riders[i][0] * g) / MEAN_X2; sz -= (riders[i][1] * g) / MEAN_Z2; }
  put(out, BODY.raft, spot[0], mean + TUNING.raft.freeboard - riders.length * TUNING.raft.sink, spot[1]);
  setTurn(out, 0, spot[2], -Math.atan(sz), Math.atan(sx));
}

/* ---------- planks ---------- */

/** Something flat floating at x, z: follows the height and the slope of the water. */
function float(out: Float32Array, i: number, x: number, z: number, yaw: number, lift: number, pitch: number, t: number, heightAt: HeightAt) {
  const px = x + 0.05 * Math.sin(t * 0.7 + i * 1.7), pz = z + 0.05 * Math.sin(t * 0.9 + i * 2.3), a = yaw + 0.03 * Math.sin(t * 0.6 + i);
  const c = Math.cos(a), s = Math.sin(a), h = heightAt(px, pz, t);
  const dx = (heightAt(px + 0.35 * c, pz - 0.35 * s, t) - h) / 0.35, dz = (heightAt(px + 0.8 * s, pz + 0.8 * c, t) - h) / 0.8;
  const o = put(out, i, px, h + TUNING.plank.freeboard + lift, pz);
  setTurn(out, o, a, pitch - Math.atan(dz), Math.atan(dx));
}
export const plankX = (k: number) => (k - (PLANKS - 1) / 2) * 0.845;

/** A plank on the hanging bridge; `slump` = the rope is gone and the deck leans. */
function onBridge(out: Float32Array, i: number, k: number, slump: boolean, t: number) {
  const x = plankX(k), sway = 0.018 * Math.sin(t * 1.3 + x * 0.4), lean = (slump ? -SLUMP : 0) + 0.025 * Math.sin(t * 1.1 + x * 0.3);
  const y = bridgeSag(x) + sway + (slump ? SIDE * Math.sin(lean) : 0);
  const o = put(out, i, x, y, BRIDGE_Z + (slump ? SIDE * (1 - Math.cos(lean)) : 0));
  setTurn(out, o, 0, lean, Math.atan((bridgeSag(x + 0.2) - bridgeSag(x - 0.2)) / 0.4));
}
/** Piled against the net, from its right end up to the place kept for the raft. */
const netX = (k: number) => { const row = k % 3, col = (k - row) / 3; return -0.6 + col * 1.3 + row * 0.5 + 0.12 * hash(k, 1); };
const netZ = (k: number) => 7.9 - (k % 3) * 1.05 + 0.1 * hash(k, 2);
/** Spread just below the bridge, outside the lane of the raft. */
const nearX = (k: number) => -4.4 + (k >> 1) * 1.4 + (k & 1) * 0.35 + 0.08 * hash(k, 3);
const nearZ = (k: number) => (k & 1 ? -3.3 : -5.6) + 0.15 * hash(k, 4);

function plank(out: Float32Array, i: number, k: number, s: Phys, t: number, heightAt: HeightAt) {
  switch (s.planks) {
    case 'bridge': return onBridge(out, i, k, s.rope !== 'bridge', t);
    case 'net': return float(out, i, netX(k), netZ(k), 0.4 * hash(k, 5), 0.05 + (k % 3) * 0.075, -0.05 * (k % 3), t, heightAt);
    case 'near': return float(out, i, nearX(k), nearZ(k), 0.26 * hash(k, 6), 0, 0, t, heightAt);
    case 'spilled': {
      const net = s.drift === 'net', u = net ? 0.6 : 0.5;
      // With the strong current they pass beside the raft, never through it.
      const x = net ? clamp(plankX(k) * 0.2 + netX(k) * 0.8, -1.4, 4.85) : (plankX(k) + nearX(k)) / 2, z = BRIDGE_Z * (1 - u) + (net ? netZ(k) : nearZ(k)) * u;
      return float(out, i, x, z, 0.5 * hash(k, 7), 0, 0, t, heightAt);
    }
    case 'hand': {
      const o = put(out, i, PILE[0] + (k & 1) * 0.86 + 0.03 * hash(k, 8), PILE[1] + 0.045 + (k >> 1) * 0.085, PILE[2] + 0.05 * hash(k, 9));
      return setTurn(out, o, 0.05 * hash(k, 10), 0, 0);
    }
    case 'raft': {
      // 6 on the deck, 4 over their joints and 2 floats on each side.
      if (k < 6) return onRaft(out, i, ((k % 3) - 1) * 1.02, 0.19, k < 3 ? -0.98 : 0.98, 0);
      if (k < 10) return onRaft(out, i, k & 1 ? 0.41 : -0.41, 0.275, k < 8 ? -0.97 : 0.97, 0);
      return onRaft(out, i, 0, k & 1 ? 0.06 : -0.03, k < 12 ? -2.05 : 2.05, Math.PI / 2);
    }
    default: put(out, i, plankX(k), -1.9, -6.5, 0);
  }
}

/* ---------- ropes ---------- */

const LASH = [-2, -0.9, 0.9, 2, 2, 0.9, -0.9, -2] as const;
const nodeX = (n: number) => -POST_X + (n * 2 * POST_X) / (NODES - 1);
function bridgeRope(out: Float32Array, i: number, n: number, z: number, t: number) {
  const x = nodeX(n), end = n === 0 || n === NODES - 1;
  put(out, i, x, bridgeSag(x) + 0.08 + (end ? 0 : 0.018 * Math.sin(t * 1.3 + x * 0.4)), z);
}
/** Height of the tight guide rope at x. */
export const guideY = (x: number) => GUIDE.end - (GUIDE.end - GUIDE.middle) * (1 - clamp((x / POST_X) ** 2, 0, 1));
/** The current pulls the guide rope downstream next to the raft. */
const guideZ = (x: number, raftX: number) => GUIDE.z + (Math.abs(x) >= POST_X ? 0 : 0.1 * Math.exp(-(((x - raftX) / 1.8) ** 2)));

function rope(out: Float32Array, n: number, s: Phys, t: number, heightAt: HeightAt) {
  const i = BODY.rope + n;
  switch (s.rope) {
    case 'bridge': return bridgeRope(out, i, n, BRIDGE_Z - SIDE, t);
    case 'water': {
      // Still tied to its near post: down the wall, then floating in curves along the bank.
      if (n === 0) { put(out, i, -POST_X, bridgeSag(-POST_X) + 0.08, BRIDGE_Z - SIDE); return; }
      if (n === 1) { put(out, i, -5.85, 0.62, BRIDGE_Z - SIDE + 0.12); return; }
      const u = (n - 2) / (NODES - 3), z = BRIDGE_Z - SIDE + 0.35 + u * 6.1, x = -5.45 + 0.3 * Math.sin(u * 13) + 0.03 * Math.sin(t * 0.9 + n);
      put(out, i, x, heightAt(x, z, t) + 0.02, z);
      return;
    }
    case 'hand': {
      const a = (n / (NODES - 1)) * Math.PI * 4;
      put(out, i, COIL[0] + 0.33 * Math.cos(a), COIL[1] + n * 0.007, COIL[2] + 0.33 * Math.sin(a));
      return;
    }
    case 'guide': { const x = nodeX(n); put(out, i, x, guideY(x), guideZ(x, out[0])); return; }
    default: {
      // Lashed over the planks of the raft, side to side.
      const z = LASH[n % 8];
      onRaft(out, i, -1.35 + (2.7 * n) / (NODES - 1), Math.abs(z) > 1 ? 0.12 : 0.34, z, 0);
    }
  }
}
function spare(out: Float32Array, n: number, s: Phys, t: number, heightAt: HeightAt) {
  const i = BODY.spare + n;
  if (s.bridge === 'hanging') return bridgeRope(out, i, n, BRIDGE_Z + SIDE, t);
  const left = n < BREAK, k = left ? n : NODES - 1 - n, side = left ? -1 : 1, z0 = BRIDGE_Z + SIDE;
  if (k === 0) { put(out, i, side * POST_X, bridgeSag(POST_X) + 0.08, z0); return; }
  if (k === 1) { put(out, i, side * 5.86, 0.6, z0 + 0.05); return; }
  const z = z0 + 0.2 + (k - 2) * 0.55, x = side * (5.6 + 0.12 * Math.sin(k * 1.3 + t * 0.8));
  put(out, i, x, heightAt(x, z, t) + 0.02, z);
}

/** Resting pose of everything except the raft, whose row must already be in `out`. */
export function restPose(out: Float32Array, s: Phys, t: number, heightAt: HeightAt) {
  const old = s.bridge === 'hanging' && s.planks !== 'bridge';
  for (let k = 0; k < PLANKS; k++) {
    plank(out, BODY.plank + k, k, s, t, heightAt);
    if (old) onBridge(out, BODY.deck + k, k, s.rope !== 'bridge', t);
    else put(out, BODY.deck + k, plankX(k), -1.9, -6.5, 0);
  }
  put(out, BODY.ring, out[0], guideY(out[0]), guideZ(out[0], out[0]), s.rope === 'guide' ? 1 : 0);
  onRaft(out, BODY.cleat, CLEAT[0], CLEAT[1], CLEAT[2], 0);
  out[BODY.cleat * STRIDE + 7] = s.rope === 'guide' ? 1 : 0;
  for (let n = 0; n < NODES; n++) { rope(out, n, s, t, heightAt); spare(out, n, s, t, heightAt); }
}

/** The whole table (BODIES rows of STRIDE) of a state at rest, without any engine: for loading, thumbnails or a still scene. */
export function canonicalPose(state: Pick<State, 'vars' | 'raftSide'>, riders = 0, t = 0, heightAt: HeightAt = () => 0, out = new Float32Array(BODIES * STRIDE)) {
  const s = physOf(state), spot = new Float64Array(3);
  raftSpot(s, t, spot);
  raftPose(out, spot, SEATS[clamp(riders, 0, 3)], t, heightAt);
  restPose(out, s, t, heightAt);
  return out;
}
