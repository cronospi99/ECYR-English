/* The river simulated with Jolt. The raft is always simulated; planks and ropes only
   during the events that need them, so a quiet river costs one body per step. */
import type { Engine, EngineOptions, Run } from './engine';
import {
  BODIES, BODY, BREAK, clamp, NET_FACE, NODES, PLANK_SIZE, PLANKS, PUSH, PUSH_Z, RAFT_K, RAFT_SIZE, smooth, STRIDE, WALL_X, yawOf,
} from './layout';
import type { Jolt } from './loader';
import { TUNING as T } from './tuning';

const LAYER = { still: 0, raft: 1, plank: 2, rope: 3 } as const;
const G = T.gravity;

export function joltEngine(J: Jolt, { heightAt }: EngineOptions): Engine {
  const sim = new Uint8Array(BODIES), raw = new Float32Array(BODIES * STRIDE);

  /* world */
  const pairs = new J.ObjectLayerPairFilterTable(4);
  pairs.EnableCollision(LAYER.still, LAYER.plank);
  pairs.EnableCollision(LAYER.raft, LAYER.plank);
  pairs.EnableCollision(LAYER.plank, LAYER.plank);
  const zones = new J.BroadPhaseLayerInterfaceTable(4, 2);
  const zoneStill = new J.BroadPhaseLayer(0), zoneMoving = new J.BroadPhaseLayer(1);
  zones.MapObjectToBroadPhaseLayer(LAYER.still, zoneStill);
  for (const l of [LAYER.raft, LAYER.plank, LAYER.rope]) zones.MapObjectToBroadPhaseLayer(l, zoneMoving);
  const settings = new J.JoltSettings();
  settings.mMaxBodies = 96;
  settings.mMaxBodyPairs = 512;
  settings.mMaxContactConstraints = 256;
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = zones;
  settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(zones, 2, pairs, 4);
  const world = new J.JoltInterface(settings); // it owns the three filters from here on
  J.destroy(settings); J.destroy(zoneStill); J.destroy(zoneMoving);
  const system = world.GetPhysicsSystem(), bodies = system.GetBodyInterfaceNoLock();

  /* reused vectors, read and written straight in the wasm memory */
  const P = new J.RVec3(0, 0, 0), Q = new J.Quat(0, 0, 0, 1), V = new J.Vec3(0, 0, 0), W = new J.Vec3(0, 0, 0);
  const at = (v: unknown) => J.getPointer(v) >> 2;
  const p = at(P), q = at(Q), v = at(V), w = at(W);

  type Body = InstanceType<Jolt['Body']>;
  type Link = InstanceType<Jolt['DistanceConstraint']>;
  type Shape = InstanceType<Jolt['Shape']>;
  const all: Body[] = [], links: Link[] = [];

  function make(shape: Shape, layer: number, mass: number, x = 0, y = -5, z = 0): Body {
    const pos = new J.RVec3(x, y, z), turn = new J.Quat(0, 0, 0, 1);
    const c = new J.BodyCreationSettings(shape, pos, turn, mass ? J.EMotionType_Dynamic : J.EMotionType_Static, layer);
    c.mFriction = 0.35;
    c.mRestitution = 0.1;
    if (mass) {
      c.mAllowSleeping = false;
      c.mLinearDamping = 0;
      c.mAngularDamping = 0.05;
      c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
      c.mMassPropertiesOverride.mMass = mass;
    }
    const b = bodies.CreateBody(c);
    J.destroy(c); J.destroy(pos); J.destroy(turn);
    all.push(b);
    return b;
  }
  function box(hx: number, hy: number, hz: number): Shape {
    const half = new J.Vec3(hx, hy, hz), s = new J.BoxShape(half, 0.01);
    J.destroy(half);
    return s;
  }
  const wall = (hx: number, hy: number, hz: number, x: number, y: number, z: number) =>
    bodies.AddBody(make(box(hx, hy, hz), LAYER.still, 0, x, y, z).GetID(), J.EActivation_DontActivate);
  wall(1, 2, 20, -WALL_X - 1, -0.8, 0);
  wall(1, 2, 20, WALL_X + 1, -0.8, 0);
  wall(WALL_X, 0.5, 20, 0, -2.8, 0);
  wall(WALL_X, 2, 0.5, 0, 0, NET_FACE + 0.75); // behind the soft net, so that nothing can get past it

  const raft = make(box(RAFT_SIZE[0] / 2, RAFT_SIZE[1] / 2, RAFT_SIZE[2] / 2), LAYER.raft, T.raft.mass);
  bodies.AddBody(raft.GetID(), J.EActivation_Activate);
  const plankShape = box(PLANK_SIZE[0] / 2, PLANK_SIZE[1] / 2, PLANK_SIZE[2] / 2);
  const planks = Array.from({ length: PLANKS }, () => make(plankShape, LAYER.plank, T.plank.mass));
  const bead = new J.SphereShape(0.05);
  const beads = () => Array.from({ length: NODES }, () => make(bead, LAYER.rope, T.rope.mass));
  const rope = beads(), spare = beads();

  function link(a: Body, b: Body, x = 0, z = 0): Link {
    const s = new J.DistanceConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    s.mPoint1.Set(x, 0, z);
    s.mMinDistance = 0;
    s.mMaxDistance = 1;
    const c = J.castObject(s.Create(a, b), J.DistanceConstraint);
    J.destroy(s);
    c.SetEnabled(false);
    system.AddConstraint(c);
    links.push(c);
    return c;
  }
  const ropeLinks = Array.from({ length: NODES - 1 }, (_, n) => link(rope[n], rope[n + 1]));
  const spareLinks = Array.from({ length: NODES - 1 }, (_, n) => link(spare[n], spare[n + 1]));
  /** Four ties per plank: two on the rope (0, 1) and two on the spare one (2, 3). */
  const ties = planks.map((b, k) => [0, 1, 2, 3].map((j) => {
    const x = j & 1 ? 0.38 : -0.38, z = j < 2 ? -0.95 : 0.95;
    const n = clamp(Math.round(((k - (PLANKS - 1) / 2) * 0.845 + x + 6.2) / 0.775), 0, NODES - 1);
    return { c: link(b, (j < 2 ? rope : spare)[n], x, z), n, x, z };
  }));

  /* bodies in and out of the world */
  const inside = new Set<Body>();
  function enter(b: Body, pose: Float32Array, o: number, kinematic = false) {
    const H = J.HEAPF32;
    for (let k = 0; k < 3; k++) { H[p + k] = pose[o + k]; H[v + k] = 0; H[w + k] = 0; }
    for (let k = 0; k < 4; k++) H[q + k] = pose[o + 3 + k];
    const id = b.GetID();
    bodies.SetPositionAndRotation(id, P, Q, J.EActivation_DontActivate);
    if (!inside.has(b)) { bodies.AddBody(id, J.EActivation_Activate); inside.add(b); }
    bodies.SetMotionType(id, kinematic ? J.EMotionType_Kinematic : J.EMotionType_Dynamic, J.EActivation_Activate);
    bodies.SetLinearAndAngularVelocity(id, V, W);
  }
  function leave(b: Body) {
    if (inside.delete(b)) bodies.RemoveBody(b.GetID());
  }
  const read = (b: Body) => { const id = b.GetID(); bodies.GetPositionAndRotation(id, P, Q); bodies.GetLinearAndAngularVelocity(id, V, W); };
  function write(b: Body, row: number) {
    bodies.GetPositionAndRotation(b.GetID(), P, Q);
    const H = J.HEAPF32, o = row * STRIDE;
    for (let k = 0; k < 3; k++) raw[o + k] = H[p + k];
    for (let k = 0; k < 4; k++) raw[o + 3 + k] = H[q + k];
    raw[o + 7] = 1;
  }

  /* ---------- raft: nine push points, a rail in the plane and a soft net ---------- */
  const R = T.raft, m = R.mass;
  const ix = (m / 12) * (RAFT_SIZE[1] ** 2 + RAFT_SIZE[2] ** 2), iz = (m / 12) * (RAFT_SIZE[1] ** 2 + RAFT_SIZE[0] ** 2);
  const depth0 = (m * G) / RAFT_K, kPoint = RAFT_K / 9, cPoint = (2 * R.damping * Math.sqrt(RAFT_K * m)) / 9;
  const waterWas = new Float64Array(9);
  let fresh = true;

  function pushRaft(dt: number, t: number, aim: Float64Array, riders: readonly (readonly [number, number])[], run: Run | null) {
    read(raft);
    const H = J.HEAPF32;
    const x = H[p], y = H[p + 1], z = H[p + 2], qx = H[q], qy = H[q + 1], qz = H[q + 2], qw = H[q + 3];
    let vx = H[v], vy = H[v + 1], vz = H[v + 2], wx = H[w], wy = H[w + 1], wz = H[w + 2];
    // Local axes in the world.
    const ax = 1 - 2 * (qy * qy + qz * qz), ay = 2 * (qx * qy + qw * qz), az = 2 * (qx * qz - qw * qy);
    const cx = 2 * (qx * qz + qw * qy), cy = 2 * (qy * qz - qw * qx), cz = 1 - 2 * (qx * qx + qy * qy);
    let force = 0, tx = 0, tz = 0;
    for (let a = 0, i = 0; a < 3; a++) for (let b = 0; b < 3; b++, i++) {
      const lx = PUSH[a], lz = PUSH_Z[b], rx = lx * ax + lz * cx, ry = lx * ay + lz * cy, rz = lx * az + lz * cz;
      const h = heightAt(x + rx, z + rz, t), rise = fresh ? 0 : clamp((h - waterWas[i]) / dt, -1.5, 1.5);
      waterWas[i] = h;
      const under = clamp(h + R.freeboard + depth0 - (y + ry), 0, depth0 * 3);
      const f = under > 0 ? kPoint * under + cPoint * (rise - (vy + wz * rx - wx * rz)) : 0;
      force += f; tx -= rz * f; tz += rx * f;
    }
    fresh = false;
    const g = R.person * G;
    for (let i = 0; i < riders.length; i++) {
      const lx = riders[i][0] * R.tilt, lz = riders[i][1] * R.tilt;
      force -= g; tx += (lx * az + lz * cz) * g; tz -= (lx * ax + lz * cx) * g;
    }
    const swept = run?.name === 'raftSwept' && run.to.raft === 'net';
    let fx: number, fz: number;
    if (swept) {
      // The current takes it, the net stops it and gives it back a little.
      fx = clamp((aim[0] - x) * 3 + aim[3] - vx, -4, 4) * 4;
      fz = (T.sweep.speed * smooth(run.time / 0.5 + 0.2) - vz) * T.sweep.grab;
      const deep = z + RAFT_SIZE[2] / 2 - NET_FACE + 0.02;
      if (deep > 0) fz -= deep * T.sweep.netSpring + Math.max(-2, vz) * T.sweep.netDamping;
    } else {
      fx = (aim[3] + (aim[0] - x) * R.follow - vx) * R.follow * 2;
      fz = (aim[4] + (aim[1] - z) * R.follow - vz) * R.follow * 2;
    }
    const lean = R.leanMax * RAFT_K * 1.1;
    tz += clamp(fx * R.lean * RAFT_K, -lean, lean);
    tx -= clamp(fz * R.lean * RAFT_K, -lean, lean);
    let turn = aim[2] - yawOf(raw, 0);
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    vx += fx * dt; vz += fz * dt; vy += (force / m) * dt;
    wx += (tx / ix) * dt; wz += (tz / iz) * dt;
    wy += (aim[5] + turn * R.followYaw - wy) * Math.min(1, R.followYaw * 2 * dt);
    H[v] = vx; H[v + 1] = vy; H[v + 2] = vz; H[w] = wx; H[w + 1] = wy; H[w + 2] = wz;
    bodies.SetLinearAndAngularVelocity(raft.GetID(), V, W);
  }

  /* ---------- planks ---------- */
  const K = T.plank, kPlank = K.float ** 2, sunk = G / kPlank, cPlank = 2 * K.damping * K.float;
  let base = -1; // first row of the planks being simulated, -1 = none
  let sinking = false;

  function pushPlank(b: Body, k: number, dt: number, t: number, run: Run, goal: Float32Array) {
    read(b);
    const H = J.HEAPF32, o = (base + k) * STRIDE;
    const x = H[p], y = H[p + 1], z = H[p + 2], qx = H[q], qy = H[q + 1], qz = H[q + 2], qw = H[q + 3];
    const h = heightAt(x, z, t);
    if (y > h + 0.6) return; // in the air: gravity and the ropes do it all
    const ax = 1 - 2 * (qy * qy + qz * qz), ay = 2 * (qx * qy + qw * qz), az = 2 * (qx * qz - qw * qy);
    const cx = 2 * (qx * qz + qw * qy), cy = 2 * (qy * qz - qw * qx), cz = 1 - 2 * (qx * qx + qy * qy);
    const dx = (heightAt(x + 0.35, z, t) - h) / 0.35, dz = (heightAt(x, z + 0.6, t) - h) / 0.6;
    let vx = H[v], vy = H[v + 1], vz = H[v + 2], wx = H[w], wy = H[w + 1], wz = H[w + 2];
    const lift = sinking && run.p > 0.45 ? 0.3 : 1;
    let up = 0, wet = 0, tx = 0, tz = 0;
    for (let c = 0; c < 4; c++) {
      const lx = c & 1 ? 0.3 : -0.3, lz = c & 2 ? 0.75 : -0.75, rx = lx * ax + lz * cx, ry = lx * ay + lz * cy, rz = lx * az + lz * cz;
      const under = clamp(h + dx * rx + dz * rz + K.freeboard + sunk - (y + ry), 0, 0.35);
      if (under <= 0) continue;
      wet += 0.25;
      const f = (kPlank * lift * under - cPlank * (vy + wz * rx - wx * rz)) / 4;
      up += f; tx -= rz * f; tz += rx * f;
    }
    if (!wet) return;
    vy += up * dt;
    // Same turning inertia for both flat axes: planks are light and it looks right.
    wx += (tx / 0.32) * dt; wz += (tz / 0.32) * dt;
    // The current takes it where the rules say, arriving on time.
    const left = Math.max(0.3, run.length - run.time - 0.2);
    const grab = Math.min(1, K.drag * wet * dt);
    let goX = (goal[o] - x) / left, goZ = (goal[o + 2] - z) / left;
    const clear = raw[0] + 2.2 - x; // still to go to get past the side of the raft
    if (goal[o + 2] > raw[2] && z < raw[2] + 1.5 && clear > 0) {
      // First around the raft, then downstream.
      goX = Math.max(goX, clear * 3 + 1);
      goZ = Math.min(goZ, Math.max(0.3, (raw[2] - 3 - z) * 3));
    }
    vx += (clamp(goX, -K.maxDrift, K.maxDrift) - vx) * grab;
    vz += (clamp(goZ, -K.maxDrift, K.maxDrift) - vz) * grab;
    const deep = z + 0.6 - NET_FACE;
    if (deep > 0) vz -= (deep * T.sweep.netSpring + Math.max(0, vz) * T.sweep.netDamping) * dt;
    // The quays and the raft push back softly before the solid contact: nothing climbs or digs in.
    const ex = (Math.abs(ax) * PLANK_SIZE[0] + Math.abs(cx) * PLANK_SIZE[2]) / 2, ez = (Math.abs(az) * PLANK_SIZE[0] + Math.abs(cz) * PLANK_SIZE[2]) / 2;
    const quay = Math.abs(x) + ex - WALL_X + 0.04, sx = Math.sign(x);
    if (quay > 0) vx = sx * Math.min(sx * vx, 0) - sx * quay * 6;
    const rx = x - raw[0], rz = z - raw[2];
    const inX = RAFT_SIZE[0] / 2 + ex + 0.08 - Math.abs(rx), inZ = RAFT_SIZE[2] / 2 + ez + 0.08 - Math.abs(rz);
    if (inX > 0 && inZ > 0) {
      if (inX < inZ) vx = Math.sign(rx) * Math.max(Math.sign(rx) * vx, inX * 8);
      else vz = Math.sign(rz) * Math.max(Math.sign(rz) * vz, inZ * 8);
    }
    // Turn slowly to the resting angle: error = goal * conjugate(now).
    const gx = goal[o + 3], gy = goal[o + 4], gz = goal[o + 5], gw = goal[o + 6];
    const ew = gw * qw + gx * qx + gy * qy + gz * qz, s = (ew < 0 ? -2 : 2) * K.align * wet * dt, slow = 1 - Math.min(1, K.spinDrag * wet * dt);
    wx = (wx + (-gw * qx + gx * qw - gy * qz + gz * qy) * s) * slow;
    wy = (wy + (-gw * qy + gy * qw - gz * qx + gx * qz) * s) * slow;
    wz = (wz + (-gw * qz + gz * qw - gx * qy + gy * qx) * s) * slow;
    H[v] = vx; H[v + 1] = clamp(vy, -9, 4); H[v + 2] = vz;
    H[w] = clamp(wx, -9, 9); H[w + 1] = clamp(wy, -9, 9); H[w + 2] = clamp(wz, -9, 9);
    bodies.SetLinearAndAngularVelocity(b.GetID(), V, W);
  }

  /* ---------- ropes ---------- */
  function pushRope(list: Body[], first: number, dt: number, t: number, run: Run, haul: boolean, goal: Float32Array) {
    for (let n = 0; n < NODES; n++) {
      const b = list[n];
      if (pinned.has(b)) continue;
      read(b);
      const H = J.HEAPF32, x = H[p], y = H[p + 1], z = H[p + 2], h = heightAt(x, z, t);
      const under = clamp(h + 0.1 - y, 0, 0.3);
      if (under > 0) H[v + 1] += (under * 100 - H[v + 1] * 8) * dt;
      const slow = 1 - (under > 0 ? T.rope.waterDrag : T.rope.airDrag) * dt;
      H[v] *= slow; H[v + 1] = clamp(H[v + 1] * slow, -9, 9); H[v + 2] *= slow;
      if ((haul && run.p > 0.25) || (under > 0 && first === BODY.rope && run.to.rope === 'water')) {
        const o = (first + n) * STRIDE;
        H[v] += clamp((goal[o] - x) * 6, -20, 20) * dt * 2;
        H[v + 2] += clamp((goal[o + 2] - z) * 6, -20, 20) * dt * 2;
      }
      H[w] = 0; H[w + 1] = 0; H[w + 2] = 0;
      bodies.SetLinearAndAngularVelocity(b.GetID(), V, W);
    }
  }
  const pinned = new Set<Body>();
  /** Takes a pinned point to a place in this step. */
  function drag(b: Body, x: number, y: number, z: number, dt: number) {
    const H = J.HEAPF32;
    H[p] = x; H[p + 1] = y; H[p + 2] = z; H[q] = 0; H[q + 1] = 0; H[q + 2] = 0; H[q + 3] = 1;
    bodies.MoveKinematic(b.GetID(), P, Q, dt);
  }
  const free = (b: Body) => { if (pinned.delete(b)) bodies.SetMotionType(b.GetID(), J.EMotionType_Dynamic, J.EActivation_Activate); };

  function enterRope(list: Body[], first: number, chain: Link[], pose: Float32Array, pins: number[], reach: (n: number) => number) {
    list.forEach((b, n) => {
      const pin = pins.includes(n);
      enter(b, pose, (first + n) * STRIDE, pin);
      if (pin) pinned.add(b);
      sim[first + n] = 1;
    });
    chain.forEach((c, n) => { c.SetDistance(0, reach(n)); c.ResetWarmStart(); c.SetEnabled(true); });
  }
  function leaveRope(list: Body[], first: number, chain: Link[]) {
    for (const c of chain) c.SetEnabled(false);
    list.forEach((b, n) => { pinned.delete(b); leave(b); sim[first + n] = 0; });
  }
  function leavePlanks() {
    if (base < 0) return;
    for (const row of ties) for (const tie of row) tie.c.SetEnabled(false);
    planks.forEach((b, k) => { leave(b); sim[base + k] = 0; });
    base = -1;
  }
  const gap = (pose: Float32Array, a: number, b: number) =>
    Math.hypot(pose[a * STRIDE] - pose[b * STRIDE], pose[a * STRIDE + 1] - pose[b * STRIDE + 1], pose[a * STRIDE + 2] - pose[b * STRIDE + 2]);
  const SLACK = 0.86, TAUT = 0.786;
  let ropeOn = false, spareOn = false;

  function enterPlanks(first: number, pose: Float32Array) {
    if (base === first) return;
    leavePlanks();
    base = first;
    planks.forEach((b, k) => { enter(b, pose, (first + k) * STRIDE); sim[first + k] = 1; });
  }

  return {
    kind: 'jolt', sim, raw,
    place(pose) {
      enter(raft, pose, 0);
      raw.set(pose.subarray(0, STRIDE));
      fresh = true;
    },
    begin(run, pose) {
      const { from, to, name } = run;
      if (name === 'bridgeFalls') {
        sinking = from.planks !== 'bridge';
        enterPlanks(sinking ? BODY.deck : BODY.plank, pose);
        const whole = from.rope === 'bridge';
        if (whole) { ropeOn = true; enterRope(rope, BODY.rope, ropeLinks, pose, [0, NODES - 1], (n) => gap(pose, BODY.rope + n, BODY.rope + n + 1) * 1.01); }
        spareOn = true;
        enterRope(spare, BODY.spare, spareLinks, pose, [0, NODES - 1], (n) => gap(pose, BODY.spare + n, BODY.spare + n + 1) * 1.01);
        ties.forEach((row, k) => row.forEach((tie, j) => {
          if (j < 2 && !whole) return;
          const o = (base + k) * STRIDE, r = ((j < 2 ? BODY.rope : BODY.spare) + tie.n) * STRIDE;
          const a = Math.atan2(2 * (pose[o + 3] * pose[o + 6]), 1 - 2 * pose[o + 3] ** 2); // it only leans about x here
          const reach = Math.hypot(pose[o] + tie.x - pose[r], pose[o + 1] - tie.z * Math.sin(a) - pose[r + 1], pose[o + 2] + tie.z * Math.cos(a) - pose[r + 2]);
          tie.c.SetDistance(0, reach * 1.03 + 0.01);
          tie.c.ResetWarmStart();
          tie.c.SetEnabled(true);
        }));
      }
      if (name === 'planksDrift') { sinking = false; enterPlanks(BODY.plank, pose); }
      if (from.rope !== to.rope && (to.rope === 'guide' || (to.rope === 'hand' && (from.rope === 'guide' || from.rope === 'bridge')))) {
        ropeOn = true;
        enterRope(rope, BODY.rope, ropeLinks, pose, [0, ...(to.rope === 'guide' ? [NODES - 1] : [])], () => SLACK);
      }
    },
    step(dt, t, aim, riders, run, goal) {
      pushRaft(dt, t, aim, riders, run);
      if (run && base >= 0) {
        for (let k = 0; k < PLANKS; k++) {
          pushPlank(planks[k], k, dt, t, run, goal);
          if (run.name !== 'bridgeFalls') continue;
          const late = run.time - run.loose[k], row = ties[k];
          if (late >= 0 && row[0].c.GetEnabled()) { row[0].c.SetEnabled(false); row[1].c.SetEnabled(false); }
          if (late >= 0.08 && row[2].c.GetEnabled()) { row[2].c.SetEnabled(false); row[3].c.SetEnabled(false); }
        }
      }
      if (run && spareOn) {
        if (run.time >= 0.28 && spareLinks[BREAK - 1].GetEnabled()) spareLinks[BREAK - 1].SetEnabled(false);
        pushRope(spare, BODY.spare, dt, t, run, false, goal);
      }
      if (run && ropeOn) {
        const far = rope[NODES - 1], s = run.start, o = BODY.rope * STRIDE, e = (BODY.rope + NODES - 1) * STRIDE;
        if (run.name === 'bridgeFalls') { if (run.time > 0.5) free(far); }
        else if (run.to.rope === 'guide') {
          // The near end to its post; the far end thrown across; then it is pulled tight.
          const a = smooth(run.p / 0.3), b = clamp(run.p / 0.5, 0, 1);
          drag(rope[0], s[o] + (goal[o] - s[o]) * a, s[o + 1] + (goal[o + 1] - s[o + 1]) * a, s[o + 2] + (goal[o + 2] - s[o + 2]) * a, dt);
          drag(far, s[e] + (goal[e] - s[e]) * b, s[e + 1] + (goal[e + 1] - s[e + 1]) * b + 6 * b * (1 - b), s[e + 2] + (goal[e + 2] - s[e + 2]) * b, dt);
          const tight = clamp((run.p - 0.45) / 0.2, 0, 1), reach = SLACK + (TAUT - SLACK) * tight;
          for (const c of ropeLinks) c.SetDistance(0, reach);
        } else {
          const a = smooth((run.p - 0.15) / 0.5);
          drag(rope[0], s[o] + (goal[o] - s[o]) * a, s[o + 1] + (goal[o + 1] - s[o + 1]) * a + 0.8 * a * (1 - a), s[o + 2] + (goal[o + 2] - s[o + 2]) * a, dt);
        }
        pushRope(rope, BODY.rope, dt, t, run, run.to.rope === 'hand', goal);
      }
      world.Step(dt, 1);
      write(raft, 0);
      if (base >= 0) for (let k = 0; k < PLANKS; k++) write(planks[k], base + k);
      if (ropeOn) for (let n = 0; n < NODES; n++) write(rope[n], BODY.rope + n);
      if (spareOn) for (let n = 0; n < NODES; n++) write(spare[n], BODY.spare + n);
    },
    end(run, pose) {
      if (!run.planksGoOn) leavePlanks();
      if (ropeOn) { leaveRope(rope, BODY.rope, ropeLinks); ropeOn = false; }
      if (spareOn) { leaveRope(spare, BODY.spare, spareLinks); spareOn = false; }
      // The landing moved the raft on screen a hair: the body goes there and keeps its speed.
      read(raft);
      const H = J.HEAPF32;
      for (let k = 0; k < 3; k++) H[p + k] = pose[k];
      for (let k = 0; k < 4; k++) H[q + k] = pose[3 + k];
      bodies.SetPositionAndRotation(raft.GetID(), P, Q, J.EActivation_Activate);
      raw.set(pose.subarray(0, STRIDE));
    },
    dispose() {
      for (const c of links) system.RemoveConstraint(c);
      for (const b of all) {
        const id = b.GetID();
        if (bodies.IsAdded(id)) bodies.RemoveBody(id);
        bodies.DestroyBody(id);
      }
      for (const x of [world, P, Q, V, W]) J.destroy(x);
    },
  };
}
