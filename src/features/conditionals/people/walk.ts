/* Walking on real ground: steps, gangways and decks. The way is a list of footfalls; each foot stays on its own until
   it is its turn, the body goes over them, and the 'walk' clip only lends the style (arms, hips, how a foot rolls).
   Nothing here knows about rivers or lifts: a place says where a footfall is now, so it may move (a raft, a cabin). */
import * as THREE from 'three';
import type { ClipName, Person } from './index';

type XZ = readonly [x: number, z: number];

export interface Place {
  /** Point of the ground under a footfall, in the world, now; `up` = which way the ground looks there. */
  at(out: THREE.Vector3, up: THREE.Vector3): void;
  /** Uneven ground: moves `p`, the ankle of a shoe (world, looking to `yaw`), to the nearest firm spot and to its height. */
  lay?(p: THREE.Vector3, yaw: number, foot: number): void;
  /** How high a shoe has to go to pass over that point (world). */
  over?(p: THREE.Vector3, yaw: number): number;
}
export interface Footfall extends Place {
  /** Where the body looks when the foot is there (radians, 0 = +Z). */
  yaw: number;
  /** Seconds since the one before. */
  time: number;
  /** A step up or down comes before or after: the foot lifts first and lands flat. */
  stair?: boolean;
  /** Anything the caller wants to remember about it. */
  tag?: string;
}
/** Footfall on ground that does not move. */
export const still = (x: number, y: number, z: number): Place => ({ at(out, up) { out.set(x, y, z); up.set(0, 1, 0); } });

/** Footfalls along a way on still ground: even steps on the flat, one on each tread, and a small turn at the end.
 *  The first point is where the person is and gets no footfall. */
export function stroll(points: readonly (readonly [x: number, z: number])[], ground: (x: number, z: number) => number, o: { stride: number; beat: number; behind: number; end?: number }): Footfall[] {
  const legs = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1])), total = legs.reduce((a, b) => a + b, 0), out: Footfall[] = [];
  const at = (s: number): [number, number] => {
    let k = 0, r = THREE.MathUtils.clamp(s, 0, total);
    while (k < legs.length - 1 && r > legs[k]) r -= legs[k++];
    const t = legs[k] ? Math.min(1, r / legs[k]) : 0, p = points[k], q = points[k + 1];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  const look = (s: number) => { const p = at(s - 0.3), q = at(s + 0.3); return Math.atan2(q[0] - p[0], q[1] - p[1]); };
  if (total > 0.05) {
    // pieces of the same height
    const cuts = [0], tall: number[] = [], h = (s: number) => { const p = at(s); return ground(p[0], p[1]); };
    for (let s = 0, y = h(0); ; s += 0.01) { if (s >= total) { cuts.push(total); tall.push(y); break; } const q = h(s); if (Math.abs(q - y) > 0.03) { cuts.push(s); tall.push(y); y = q; } }
    let from = 0, was = tall[0];
    const put = (s: number, y: number, rough: boolean) => { const m = THREE.MathUtils.clamp(s - (rough && s < total - 0.01 ? o.behind : 0), 0, total), p = at(m), gap = m - from; out.push({ ...still(p[0], y, p[1]), yaw: look(m), time: o.beat * THREE.MathUtils.clamp(gap / o.stride, 0.72, 1.08), stair: rough && y !== was, tag: 'bank' }); from = m; was = y; };
    tall.forEach((y, i) => {
      const a = cuts[i], b = cuts[i + 1], size = b - a, last = i === tall.length - 1;
      if (i && size < 0.5 && !last) { put((a + b) / 2, y, true); return; }
      if (i) put(Math.min(b, a + 0.17), y, true);
      const end = last ? b : b - 0.17, n = Math.max(last && end - from < 0.12 ? 0 : 1, Math.round((end - from) / o.stride)), s0 = from;
      for (let k = 1; k <= n; k++) put(s0 + ((end - s0) * k) / n, y, k === n && !last);
    });
  }
  if (o.end !== undefined) finish(out, still(points.at(-1)![0], ground(...(points.at(-1)! as [number, number])), points.at(-1)![1]), out.at(-1)?.yaw, o.end, o.beat);
  return out;
}
/** Turns on the spot to `yaw`, a step for every sixty degrees, and brings the feet together. */
export function finish(out: Footfall[], place: Place, from: number | undefined, yaw: number, beat: number, tag = 'bank') {
  const a = from ?? yaw, d = wrap(yaw - a), n = Math.max(Math.abs(d) > 0.01 ? 1 : 0, Math.ceil(Math.abs(d) / 1.2 - 0.25));
  for (let k = 1; k <= n; k++) out.push({ ...place, yaw: a + (d * k) / n, time: beat * 0.72, tag });
  out.push({ ...place, yaw: a + d, time: beat * 0.72, tag });
}

const N = 48, HOLD = 0.36;
interface Foot { thigh: THREE.Object3D; shin: THREE.Object3D; ankle: THREE.Object3D; /** Phase of the clip with the foot flat under the body. */ mid: number; /** Ankle in the axes of the body. */ x: number; y: number; z: number; /** The same when standing still, in each pose that ends a walk. */ rest: Partial<Record<ClipName, XZ>>; /** And when this walk began. */ lead: XZ; /** Standing: how much higher its ground is than the body's. */ h: number; /** Where it landed, in the axes of the body. */ kept: THREE.Vector3; /** The clip's own turn of the three bones, while this changes them. */ own: THREE.Quaternion[]; lent: boolean; x1: Float32Array; y1: Float32Array; go: Float32Array; }
const P = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3() };
const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const Q = new THREE.Quaternion(), W = new THREE.Quaternion(), U = new THREE.Quaternion(), K = new THREE.Quaternion(), G = new THREE.Quaternion();
const ss = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** `a` has N + 1 numbers: one whole cycle, both ends included. */
const sample = (a: Float32Array, u: number) => { const f = THREE.MathUtils.clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return lerp(a[i], a[i + 1], f - i); };

function turnTo(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  Q.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(W).premultiply(Q);
  bone.parent!.getWorldQuaternion(U).invert();
  bone.quaternion.copy(U.multiply(W));
  bone.updateMatrixWorld(true);
}

export class Walk {
  /** Metres and seconds of a step of the clip on flat ground, at life speed. */
  readonly stride: number; readonly beat: number;
  /** How far before the middle of a tread the body has to be for the shoe to cover it. */
  readonly behind: number;
  private feet: Foot[] = [];
  private way: Footfall[] = [];
  /** Which foot goes on way[0]. */
  private first = 0;
  private end: ClipName = 'idle';
  private i = 0; private t = 0; private weight = 0; /** Seconds the feet still stay where they landed. */ private hold = 0; private leg = 1;
  /** For the tests: the sole of each foot, whether it carries weight, and how far it is from its ground. */
  readonly trace = [{ x: 0, y: 0, z: 0, yaw: 0, held: false }, { x: 0, y: 0, z: 0, yaw: 0, held: false }];

  constructor(private person: Person) {
    const info = person.info('walk'), root = person.root, k = root.scale.x, cycle = (info?.speed || 1.1) * (info?.duration || 1.2);
    this.stride = (cycle / 2) * k; this.beat = (info?.duration || 1.2) / 2;
    const phases = Array.from({ length: N }, (_, n) => n / N), was = root.position.clone(), turned = root.quaternion.clone();
    root.position.set(0, 0, 0); root.quaternion.identity();
    const raw = ['L', 'R'].map((s) => ({ thigh: person.bone(`Bip01 ${s} Thigh`)!, shin: person.bone(`Bip01 ${s} Calf`)!, ankle: person.bone(`Bip01 ${s} Foot`)!, p: [] as THREE.Vector3[] }));
    person.measure('walk', phases, () => { for (const f of raw) f.p.push(f.ankle.getWorldPosition(new THREE.Vector3())); });
    const ends = (['idle', 'rest', 'row'] as const).filter((c) => person.has(c)).map((c) => { let at: XZ[] = []; person.measure(c, [0], () => { at = raw.map((f) => { f.ankle.getWorldPosition(H); return [H.x, H.z] as const; }); }); return [c, at] as const; });
    root.position.copy(was); root.quaternion.copy(turned); root.updateMatrixWorld(true);
    for (const f of raw) {
      // along the ground, as if the body went on: flat while the foot is down
      const go = f.p.map((p, n) => p.z + (n / N) * cycle * k), at = (n: number) => go[((n % N) + N) % N] + Math.floor(n / N) * cycle * k;
      let mid = 0, least = Infinity;
      for (let n = 0; n < N; n++) { let lo = Infinity, hi = -Infinity, y = 0; for (let j = -7; j <= 7; j++) { const g = at(n + j); lo = Math.min(lo, g); hi = Math.max(hi, g); y += f.p[((n + j) % N + N) % N].y / 15; } const cost = hi - lo + y * 2; if (cost < least) { least = cost; mid = n; } }
      const m = f.p[mid], shift = (fn: (n: number) => number) => Float32Array.from({ length: N + 1 }, (_, n) => fn(mid + n));
      this.feet.push({ thigh: f.thigh, shin: f.shin, ankle: f.ankle, mid: mid / N, x: m.x, y: m.y, z: m.z, rest: {}, lead: [m.x, m.z], h: 0, kept: new THREE.Vector3(), own: [0, 1, 2].map(() => new THREE.Quaternion()), lent: false, x1: shift((n) => f.p[n % N].x - m.x), y1: shift((n) => Math.max(0, f.p[n % N].y - m.y)), go: shift((n) => (at(n) - at(mid)) / (cycle * k)) });
    }
    for (const [c, at] of ends) this.feet.forEach((f, n) => { f.rest[c] = at[n]; });
    this.behind = (this.feet[0].z + this.feet[1].z) / 2 + 0.05 * k;
    this.leg = raw[0].thigh.getWorldPosition(S).distanceTo(raw[0].shin.getWorldPosition(E)) + E.distanceTo(raw[0].ankle.getWorldPosition(H));
  }
  get busy() { return this.way.length > 0; }
  /** Middles of both shoes in the axes of the body, standing in that pose. */
  stance(pose: ClipName): XZ[] { return this.feet.map((f) => { const [x, z] = f.rest[pose] ?? [f.x, f.z]; return [x, z + 0.05]; }); }
  /** For the tests: the soles as they are drawn, whatever moves them. */
  soles() {
    this.person.root.updateMatrixWorld(true);
    if (!this.busy) this.feet.forEach((f, n) => { f.ankle.getWorldPosition(H); Object.assign(this.trace[n], { x: H.x, y: H.y - f.y, z: H.z, yaw: 2 * Math.atan2(this.person.root.quaternion.y, this.person.root.quaternion.w), held: true }); });
    return this.trace.map((t) => ({ ...t }));
  }
  /** The footfalls that cannot be changed any more: the foot on the ground and the one in the air. */
  get next() { return this.way[Math.min(this.i + 1, this.way.length - 1)]; }
  get left() { return this.way.slice(this.i + 1); }
  get passed() { return this.way.slice(0, this.i + 1); }
  /** Off it goes. The first footfall is where the person stands now; `end` = the pose that will follow. */
  start(way: Footfall[], end: ClipName = 'idle') {
    this.way = way; this.i = 0; this.t = 0; this.first = way.length % 2; this.end = end; this.weight = 1; this.hold = 0;
    way[0].at(P.a, P.up); this.person.root.updateMatrixWorld(true);
    const c = Math.cos(way[0].yaw), q = Math.sin(way[0].yaw);
    for (const f of this.feet) { f.ankle.getWorldPosition(H).sub(P.a); f.lead = [H.x * c - H.z * q, H.x * q + H.z * c]; f.h = 0; }
    this.person.play('walk', { fade: 0.18, speed: 0 });
  }
  /** Another way from the step that is being taken. */
  change(rest: Footfall[], end: ClipName = 'idle') { this.end = end; this.way = [...this.way.slice(0, this.i + 2), ...rest]; }
  /** The end. `soft` = the feet stay where they landed while the clip changes to the pose of somebody who stands. */
  stop(soft = false) {
    if (soft && this.busy) { this.person.root.updateMatrixWorld(true); for (const f of this.feet) { this.person.root.worldToLocal(f.ankle.getWorldPosition(f.kept)); } }
    this.hold = soft && this.busy ? HOLD : 0; this.way = [];
    for (const f of this.feet) f.h = 0;
  }
  /** Standing on something uneven: each shoe on what it has under it and the body as high as the lowest allows.
   *  `ground` = height of the ground over the feet of the body there (a point of the world, and where the shoe looks). */
  stand(dt: number, ground: (p: THREE.Vector3, yaw: number) => number) {
    if (this.busy) return;
    const { root } = this.person, yaw = 2 * Math.atan2(root.quaternion.y, root.quaternion.w);
    this.weight = 1;
    root.updateMatrixWorld(true);
    for (const f of this.feet) { const h = THREE.MathUtils.clamp(ground(f.ankle.getWorldPosition(H), yaw), -0.2, 0.2); f.h += (h - f.h) * Math.min(1, dt * 26); }
    const low = Math.min(...this.feet.map((f) => f.h));
    if (Math.max(...this.feet.map((f) => Math.abs(f.h))) < 0.004) return;
    const goals = this.feet.map((f) => { const at = f.ankle.getWorldPosition(new THREE.Vector3()); at.y += f.h; return at; });
    root.position.y += low;
    root.updateMatrixWorld(true);
    this.feet.forEach((f, n) => this.reach(f, goals[n], Y, 0, yaw));
  }

  private fall(k: number) { return this.way[Math.max(0, Math.min(this.way.length - 1, k))]; }
  /** Moves on; `rate` = how many times faster than the times of the footfalls. Returns true when the last one is reached. */
  advance(dt: number, rate = 1): boolean {
    this.t += dt * rate;
    while (this.i < this.way.length - 1 && this.t >= this.fall(this.i + 1).time) { this.t -= this.fall(this.i + 1).time; this.i++; }
    return this.i >= this.way.length - 1;
  }
  /** Where the body is, and the clip at its point. Call it before Person.update(); plant() goes after. */
  body() {
    const f = Math.min(1, this.t / (this.fall(this.i + 1).time || 1)), root = this.person.root, { a, b, c, d, up, v, w } = P;
    this.fall(this.i - 1).at(a, up); this.fall(this.i).at(b, up); this.fall(this.i + 1).at(c, up); this.fall(this.i + 2).at(d, up);
    // the smooth curve through the footfalls
    const f2 = f * f, f3 = f2 * f, h = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f2 + (3 * q - p - 3 * r + s) * f3);
    root.position.set(h(a.x, b.x, c.x, d.x), lerp(b.y, c.y, ss(f, 0.08, 0.92)), h(a.z, b.z, c.z, d.z));
    const y0 = this.fall(this.i).yaw, y1 = this.fall(this.i + 1).yaw, yaw = y0 + wrap(y1 - y0) * ss(f, 0, 1);
    root.quaternion.setFromAxisAngle(Y, yaw);
    // the clip follows the feet: half a cycle per step, each with its own foot down at the start
    const foot = this.feet[(this.i + this.first) % 2], other = this.feet[(this.i + this.first + 1) % 2], span = (((other.mid - foot.mid) % 1) + 1) % 1;
    this.person.seek(foot.mid + span * f);
    void v; void w;
    return f;
  }
  /** Gives the legs back to the clip. Call it before Person.update(): the mixer only writes the bones whose value changed. */
  free() { for (const f of this.feet) if (f.lent) { f.lent = false; [f.thigh, f.shin, f.ankle].forEach((b, k) => b.quaternion.copy(f.own[k])); } }
  /** Both feet on their footfalls, after the clip has posed the body. */
  plant(dt: number) {
    const on = this.way.length > 0;
    if (!on) {
      if (this.hold <= 0) return;
      const { root } = this.person;
      this.hold -= dt; this.weight = ss(this.hold, 0, 0.14);
      root.updateMatrixWorld(true);
      for (const g of this.feet) this.reach(g, root.localToWorld(P.c.copy(g.kept)), Y, 0, 2 * Math.atan2(root.quaternion.y, root.quaternion.w));
      return;
    }
    this.weight = 1;
    const f = Math.min(1, this.t / (this.fall(this.i + 1).time || 1)), root = this.person.root, yaw = 2 * Math.atan2(root.quaternion.y, root.quaternion.w), { a, b, up, v } = P;
    const goals: { foot: Foot; at: THREE.Vector3; tilt: THREE.Vector3; spin: number }[] = [];
    for (const back of [0, 1]) {
      // the foot of way[i] is on the ground and lifts at the end; the one of way[i - 1] is in the air, or about to land
      const k = this.i - back, u = back && !this.i ? lerp(0.27, 1, f) : (f + back) / 2, n = (((k + this.first) % 2) + 2) % 2, foot = this.feet[n];
      const from = this.fall(k), to = this.fall(k + 2), tr = this.trace[n];
      from.at(a, up); to.at(b, v);
      // each shoe beside the body, on what there is under it
      const beside = (p: THREE.Vector3, where: Footfall, j: number) => {
        const last = j >= this.way.length - 2, [x, z] = j <= 0 ? foot.lead : last ? foot.rest[this.end] ?? [foot.x, foot.z] : [foot.x, foot.z];
        p.addScaledVector(X.set(Math.cos(where.yaw), 0, -Math.sin(where.yaw)), x).addScaledVector(X.set(Math.sin(where.yaw), 0, Math.cos(where.yaw)), z);
        if (j <= 0 || last) p.y = where.over?.(p, where.yaw) ?? p.y; else where.lay?.(p, where.yaw, n);
      };
      beside(a, from, k); beside(b, to, k + 2);
      const moved = Math.abs(b.y - a.y) > 0.03 || from.stair || to.stair, same = Math.hypot(b.x - a.x, b.z - a.z) < 0.02 && Math.abs(wrap(to.yaw - from.yaw)) < 0.02;
      let go = sample(foot.go, u), lift = same ? 0 : sample(foot.y1, u), rise = ss(go, 0.15, 0.85);
      if (moved) { // up: first the knee, then forward; down: forward over the edge and then down
        const upwards = b.y > a.y;
        go = upwards ? ss(u, 0.33, 0.7) : ss(u, 0.28, 0.64); rise = upwards ? ss(u, 0.27, 0.48) : ss(u, 0.46, 0.73);
        lift = same ? 0 : lift * 0.35 * (1 - ss(u, 0.5, 0.7)) + 0.05 * Math.sin(Math.PI * THREE.MathUtils.clamp((u - 0.27) / 0.46, 0, 1));
      }
      // firm while it carries the weight: the clip, made shorter, would let it creep
      else { const firm = ss(u, 0.14, 0.34) * (1 - ss(u, 0.58, 0.74)); lift *= firm; go = lerp(u < 0.5 ? 0 : 1, go, firm); }
      const y = from.yaw + wrap(to.yaw - from.yaw) * go, at = new THREE.Vector3().lerpVectors(a, b, go);
      const ground = lerp(a.y, b.y, rise);
      at.y = ground + foot.y + lift;
      if (!same && to.over && from.over && go > 0 && go < 1) { // nor through what lies in between
        let ridge = -Infinity;
        for (const e of [0.15, 0.35, 0.55, 0.75, 0.92]) ridge = Math.max(ridge, to.over(X.lerpVectors(a, b, e), y));
        at.y = Math.max(at.y, lerp(ground, Math.max(ground, ridge + 0.025), ss(go, 0, 0.1) * (1 - ss(go, 0.92, 1))) + foot.y);
      }
      if (!moved && !same) at.addScaledVector(X.set(Math.cos(yaw), 0, -Math.sin(yaw)), sample(foot.x1, u));
      goals.push({ foot, at, tilt: up.clone().lerp(v, go).normalize(), spin: wrap(y - yaw) });
      tr.yaw = y; tr.held = u < 0.26 || u > 0.74;
    }
    // low enough for both legs to reach
    root.updateMatrixWorld(true);
    let drop = 0;
    for (const g of goals) {
      g.foot.thigh.getWorldPosition(S);
      const flat = Math.hypot(g.at.x - S.x, g.at.z - S.z), reach = this.leg * 0.992;
      drop = Math.max(drop, S.y - (g.at.y + Math.sqrt(Math.max(0, reach * reach - flat * flat))));
    }
    root.position.y -= Math.min(0.3, drop) * this.weight;
    root.updateMatrixWorld(true);
    for (const g of goals) this.reach(g.foot, g.at, g.tilt, g.spin, yaw);
    for (const g of goals) { const n = this.feet.indexOf(g.foot), tr = this.trace[n]; g.foot.ankle.getWorldPosition(H); tr.x = H.x; tr.z = H.z; tr.y = H.y - g.foot.y; }
  }
  /** Two bones to a point, with the knee where the clip has it; the foot keeps the turn of the clip, laid on its ground. */
  private reach(foot: Foot, at: THREE.Vector3, tilt: THREE.Vector3, spin: number, yaw: number) {
    const { thigh, shin, ankle } = foot;
    if (!foot.lent) { foot.lent = true; [thigh, shin, ankle].forEach((b, k) => foot.own[k].copy(b.quaternion)); }
    thigh.getWorldPosition(S); shin.getWorldPosition(E); ankle.getWorldPosition(H);
    ankle.getWorldQuaternion(K);
    const a = S.distanceTo(E), b = E.distanceTo(H);
    T.lerpVectors(H, at, this.weight);
    D.copy(T).sub(S);
    const d = Math.min(D.length(), (a + b) * 0.9995);
    D.normalize();
    B.copy(E).sub(S).addScaledVector(X.set(Math.sin(yaw), 0, Math.cos(yaw)), 0.12);
    B.addScaledVector(D, -B.dot(D)).normalize();
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
    B.multiplyScalar(out).addScaledVector(D, along); // from the hip to the knee
    turnTo(thigh, E.sub(S), B);
    shin.getWorldPosition(E); ankle.getWorldPosition(H);
    turnTo(shin, H.sub(E), D.copy(T).sub(E));
    G.setFromAxisAngle(Y, spin * this.weight); K.premultiply(G);
    G.setFromUnitVectors(Y, tilt); K.premultiply(G);
    ankle.parent!.getWorldQuaternion(U).invert();
    ankle.quaternion.copy(U.multiply(K));
    ankle.updateMatrixWorld(true);
  }
}
