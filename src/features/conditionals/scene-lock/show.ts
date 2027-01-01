/* The show: what every piece does at each moment, between one picture of the reel and the next. The reel says where the
   lock is; here it gets weight and time: gates that pull their chains, water that falls, loads that swing, instruments
   that speak once, and the accidents (acts.ts). It has its own clocks, and they start again when the reel goes back. */
import * as THREE from 'three';
import type { Fault, Plant, SignalId, StepId } from '../modes/sequence/machine';
import type { Moment } from '../modes/sequence/reel';
import { ADRIFT, BELL, CHAMBER, CRADLE, CRAFT, CRANE, EBB, GATE, GAUGE, HOSE_REEL, INLET, LOADS, MOUTH, NETTED, PUMP, SEA_Y, SPRING_MARK, TIDE_MARK, TOPPLED, VENT_MOUTH, atGate, heightOf, loadY, type Side } from '../physics/lock/layout';
import { waveHeight } from '../scene/waves';
import { actOf, CALM, ramp, type Act, type Before } from './acts';
import type { LockFx } from './fx';
import { HOLE, createPing } from './details';
import type { CrewCue } from './crew';
import { PILOT, PILOT_R } from './gates';
import { LIT } from './layout';
import { Crates, Hose, PILE } from './loads';
import type { Chains } from './moving';
import { PISTONS, SIGNAL, WHEELS, gaugeAngle } from './plant';
import { poseOf, type Pose } from './pose';
import { AWAY, HOME, SUNK, swept, towed } from './ways';
import { FRONT, frontArc, type LockWater } from './water';

export type LockImpact = { tipo: 'splash' | 'wood' | 'rope' | 'net' | 'dock' | 'metal' | 'steam'; x: number; y: number; z: number; fuerza: number };
export interface Cast {
  craft: THREE.Group; hole: THREE.Object3D; beams: THREE.Object3D; cabin: THREE.Group; crates: Crates; cradle: THREE.Group; hook: THREE.Group;
  chains: Chains; leaves: THREE.Group[]; weights: THREE.Group[][]; sheaves: THREE.Group[][]; wheels: Record<'fill' | 'vent' | 'outer', THREE.Group>;
  pistons: THREE.Group[]; fly: THREE.Group; needle: THREE.Group; mark: THREE.Group; signal: THREE.Group; bell: THREE.Group; gag: THREE.Object3D; lid: THREE.Group;
  lamps: THREE.InstancedMesh; ropes: [Hose, Hose]; hose: Hose; boats: THREE.Group[]; net: THREE.Mesh; spill: THREE.Mesh; pane: THREE.Mesh;
  ping: ReturnType<typeof createPing>; fx: LockFx; water: LockWater; level: { tower: { value: number }; sea: { value: number } };
  u: Record<'warm' | 'smoke' | 'flow' | 'open' | 'full' | 'out' | 'beam', { value: number }>; gain: number[];
}
const SIDES: readonly Side[] = ['inner', 'outer'];
/** Lamps in one draw: two big ones over the gates, six beats of tide, five turns of spring. */
export const LAMP_COUNT = 13;
const OPEN = new THREE.Color(0.06, 1.9, 0.65), SHUT = new THREE.Color(0.55, 0.11, 0.02), DARK = new THREE.Color(0.012, 0.016, 0.014), TIDE = new THREE.Color(0.12, 1.25, 1.1), HURRY = new THREE.Color(2.6, 0.95, 0.12), OVER = new THREE.Color(1.5, 0.10, 0.03);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), EU = new THREE.Euler(), C = new THREE.Color();
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Height over its rest of something that falls `h` metres and bounces twice; `hit` = when it lands. */
function bounce(h: number, t: number, back = 0.3) {
  const T = Math.sqrt(h / 4.9); if (t < T) return h - 4.9 * t * t;
  let v = 9.8 * T * back, s = t - T;
  for (let k = 0; k < 2; k++) { const d = (2 * v) / 9.8; if (s < d) return v * s - 4.9 * s * s; s -= d; v *= back; }
  return 0;
}

export function createShow(c: Cast, onImpact: (i: LockImpact) => void) {
  let plant: Plant | undefined, load: Plant['load'] = 'bathyscaphe', moment: Moment | null = null, pose: Pose | null = null, before: Before = { water: 0, inner: 1, outer: 0, held: 1, vent: 0, step: null };
  let fault: Fault | undefined, faultT = 0, act: Act = { ...CALM };
  let time = 0, calm = false, flow = 0, turned = 0, awayT = -1, homeT = -1, cradleK = 0, hoseK = 0, charge = 0, warmth = 0, netK = 0, whirled = 0, needleA = gaugeAngle(0), needleV = 0, bellT = 99, lampT = 99, swingV = 0, swing = 0, steamK = 0, lidK = 0, won = -1;
  const free = PILE.map(() => 0), told = new Set<SignalId>(), rang = new Set<string>(), starts = PILE.map(() => new THREE.Vector3()), paths: (THREE.CatmullRomCurve3 | null)[] = PILE.map(() => null), ropePts = [0, 1].map(() => Array.from({ length: 6 }, () => new THREE.Vector3())), hosePts = Array.from({ length: 6 }, () => new THREE.Vector3());
  const rim = frontArc(FRONT + 0.06, 10), impact: LockImpact = { tipo: 'splash', x: 0, y: 0, z: 0, fuerza: 0 };
  const hit = (key: string, tipo: LockImpact['tipo'], x: number, y: number, z: number, fuerza: number) => { if (rang.has(key)) return false; rang.add(key); Object.assign(impact, { tipo, x, y, z, fuerza }); onImpact(impact); return true; };
  const lamp = (i: number, x: number, y: number, z: number, r: number, color: THREE.Color) => { c.lamps.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z)); c.lamps.setColorAt(i, color); };
  const out = { craft: new THREE.Vector3(), leaving: 0, homing: 0, shake: new THREE.Vector3() };
  /** Everything back to the first picture. */
  function rewind() {
    fault = undefined; faultT = 0; awayT = homeT = -1; cradleK = hoseK = netK = whirled = swing = swingV = 0; bellT = lampT = 99; won = -1; told.clear(); rang.clear(); free.fill(0); paths.fill(null);
  }

  function setPlant(p: Plant) {
    plant = p; load = p.load; rewind(); warmth = 0; charge = p.start.charge ?? 0; if (p.start.held === 0) free.fill(1);
    c.craft.visible = load === 'bathyscaphe'; c.cabin.visible = load === 'divers'; c.crates.group.visible = c.net.visible = load === 'cargo'; c.hook.visible = load !== 'cargo';
    for (const r of c.ropes) r.mesh.visible = load === 'cargo'; c.boats.forEach((b) => { b.visible = load === 'cargo'; });
    c.hole.visible = load === 'bathyscaphe' && p.way === 'in'; c.gag.visible = !!p.mute; c.mark.visible = p.needle !== undefined; if (p.needle !== undefined) c.mark.rotation.z = gaugeAngle(p.needle);
    c.cradle.visible = false; c.hose.mesh.visible = p.start.charge !== undefined;
  }
  /** One instant of the reel. Going back in time, or to another plan, starts the clocks again. */
  function setMoment(m: Moment) {
    const next = poseOf(m), back = (!!fault && !m.fault) || (awayT >= 0 && !next.out) || (homeT >= 0 && !next.home) || (!m.told.length && told.size > 0) || (!!pose && !m.fault && m.done.length < (moment?.done.length ?? 0));
    if (back) rewind();
    if (m.fault && m.fault !== fault) { fault = m.fault; faultT = 0; if (!pose) before = { water: next.water, inner: next.inner, outer: next.outer, held: next.held, vent: next.vent, step: null }; }
    if (!m.fault) before = { water: next.water, inner: next.inner, outer: next.outer, held: next.held, vent: next.vent, step: m.hand?.step ?? null };
    // what the instruments say, once each
    for (const s of m.told) if (!told.has(s)) {
      told.add(s);
      if (s === 'bell') { bellT = 0; c.ping.fire([BELL.x, BELL.y - 0.45, BELL.z + 0.5], 1.9, [1.5, 0.95, 0.35]); }
      if (s === 'light') { lampT = 0; c.ping.fire(SIGNAL, 1.5, [0.2, 1.5, 0.65]); }
      if (s === 'needle') { lampT = 0; const a = gaugeAngle(plant?.needle ?? 2); c.ping.fire([GAUGE.x - Math.sin(a) * GAUGE.r * 0.8, GAUGE.y + Math.cos(a) * GAUGE.r * 0.8, GAUGE.z + 0.2], 1.3, [0.2, 1.5, 0.65]); }
      if (s === 'tide') c.ping.fire([TIDE_MARK.x + TIDE_MARK.step * 2.5, TIDE_MARK.y, TIDE_MARK.z], 1.5, [1.6, 0.35, 0.12]);
      if (s === 'valve') c.ping.fire([SPRING_MARK.x, SPRING_MARK.y + SPRING_MARK.step * 2, SPRING_MARK.z], 1.3, [1.6, 0.35, 0.12]);
    }
    moment = m; pose = next;
  }

  // ---------------------------------------------------------------- crates
  function crates(dt: number, p: Pose, lv: number) {
    const top = heightOf(lv), tide = c.level.sea.value, loose = p.held < 0.5 || fault === 'snap', falling = fault === 'drop', leaving = awayT >= 0, netted = netK > 0.5;
    const up = loadY('cargo', { held: 1, charge: 0 }, lv) - CHAMBER.floor, strain = loose ? 0 : clamp(up / 0.28);
    let inNet = 0;
    PILE.forEach(([px, py, pz, pa], k) => {
      const wet = clamp((top - CHAMBER.floor - 0.55) / 0.9);
      free[k] = loose && !falling && wet > 0 ? Math.min(1, free[k] + (dt * (fault === 'snap' ? 1.9 : 0.85)) / (1 + k * 0.08)) : loose ? free[k] : 0;
      const shaky = calm ? 0 : strain * Math.sin(time * 9 + k) * 0.006, f = smooth(free[k]) * wet, [fx, fz] = ADRIFT[k], a = whirled + (calm ? 0 : Math.sin(time * 0.23 + k) * 0.06);
      const x1 = Math.cos(a) * fx + Math.sin(a) * fz, z1 = -Math.sin(a) * fx + Math.cos(a) * fz, pop = fault === 'snap' ? 0.7 * Math.exp(-faultT * 1.8) * Math.abs(Math.sin(faultT * 5 - k * 0.5)) * ramp(faultT, 0, 0.3) : 0;
      const bob = calm ? 0 : (waveHeight(x1, z1, time, 0) + Math.sin(time * 1.3 + k * 2) * 0.03) * (1 + act.stir * 3);
      V.set(mix(px, x1, f), mix(CHAMBER.floor + py + up * (1 - f), Math.max(CHAMBER.floor + 0.43, top + 0.10 + bob + pop), f), mix(pz, z1, f));
      EU.set((calm ? 0 : Math.sin(time * 0.9 + k) * 0.10 * f * (1 + act.stir)) + shaky, pa + f * (0.5 - (k % 3) * 0.5) + whirled * 0.8, (calm ? 0 : Math.cos(time * 0.8 + k * 1.7) * 0.10 * f * (1 + act.stir)) + shaky);
      if (falling) { // the pile comes down: the three on top roll off, the others shift
        const [tx, ty, tz, ta] = TOPPLED[k], t = Math.max(0, faultT - 0.1 - (k > 2 ? (k - 3) * 0.16 : 0)), T = k > 2 ? 0.62 : 0.45, q = clamp(t / T), h = py - ty;
        V.set(mix(px, tx, q), CHAMBER.floor + ty + (k > 2 ? (q < 1 ? h * (1 - q * q) + 0.35 * 4 * q * (1 - q) : bounce(0.1, t - T, 0.35) * (t - T < 0.6 ? 1 : 0)) : 0), mix(pz, tz, q));
        EU.set(k > 2 ? (Math.PI / 2) * q * (k === 5 ? 1 : 0) : 0, mix(pa, ta, q), k === 3 ? (Math.PI / 2) * q : k === 4 ? (-Math.PI / 2) * q : 0);
        if (q >= 1 && k > 2 && hit(`crate${k}`, 'wood', V.x, V.y, V.z, 0.8)) c.fx.fire(lv > 0.3 ? 'splash' : 'dust', V.x, CHAMBER.floor + 0.05, V.z, 0.8);
      }
      if (leaving) {
        if (!paths[k]) { starts[k].copy(V); const end = new THREE.Vector3(NETTED[k][0], SEA_Y + 0.02, NETTED[k][1]); paths[k] = netted ? towed(starts[k].clone(), end) : swept(starts[k].clone(), k); }
        const t = clamp((awayT - k * 0.42) / (netted ? 3.9 : 6.2)), q = smooth(t);
        paths[k]!.getPoint(q, V); if (t >= 1 && netted) V.y += calm ? 0 : waveHeight(V.x, V.z, time, 0) * 1.3 + Math.sin(time * 1.1 + k) * 0.02;
        EU.set(Math.sin(t * 7 + k) * 0.35 * (1 - t) + (calm ? 0 : Math.sin(time + k) * 0.06), pa + t * (2 + (k % 3)), Math.cos(t * 6 + k) * 0.35 * (1 - t) + (calm ? 0 : Math.cos(time * 0.9 + k) * 0.06));
        if (netted && t > 0.9) { inNet += 1 / 6; if (t >= 1 && hit(`net${k}`, 'net', V.x, V.y, V.z, 0.5)) c.fx.fire('splash', V.x, tide, V.z, 0.5); }
      }
      c.crates.put(k, V, Q.setFromEuler(EU));
    });
    c.u.full.value += (inNet - c.u.full.value) * (1 - Math.exp(-dt * 3));
    // ropes: over the pile while it is tied, on the floor when it is let go, in two whips when they snap
    const slack = falling ? ramp(faultT, 0, 0.5) : Math.max(1 - p.held, free[0] ? smooth(clamp(free[0] * 1.6)) : 0), snapped = fault === 'snap';
    c.ropes.forEach((rope, j) => {
      const z = j ? 0.47 : -0.34, hum = calm || loose ? 0 : strain * Math.sin(time * 38 + j) * 0.012, pts = ropePts[j], f0 = CHAMBER.floor;
      const tied = [[-1.95, 0.14], [-1.50, 1.05], [-0.62, 2.50], [0.62, 2.50], [1.50, 1.05], [1.95, 0.14]] as const;
      tied.forEach(([x, y], n) => {
        const q = pts[n].set(x + hum, f0 + y + (n === 0 || n === 5 ? 0 : up + hum), z);
        if (n === 2 || n === 3) q.y += 0.26;
        if (snapped) { // each rope keeps one of its ends
          const side = j ? 1 : -1, far = side < 0 ? n / 5 : 1 - n / 5, w = ramp(faultT, 0, 0.22), lash = Math.exp(-faultT * 0.9), b = calm ? 0 : Math.sin(faultT * 11 - far * 4) * lash;
          V.set(side * (1.95 + far * 0.75 - far * far * 0.5) + b * far * 0.7, f0 + 0.14 + far * 1.9 * (0.55 + 0.45 * Math.cos(faultT * 0.8)) * mix(1, 0.72, ramp(faultT, 2, 5)), z + Math.cos(faultT * 9 - far * 3) * lash * far * 0.6 + far * 0.3 * (j ? 1 : -1));
          q.lerp(V, w);
        } else if (slack > 0) { const e = Math.abs(n - 2.5) / 2.5; V.set(x * (0.9 + 0.35 * (1 - e)) * (n < 3 ? 1 : 1.02), f0 + 0.07 + 0.05 * (n % 2), z + (j ? 1 : -1) * (0.55 + 0.5 * (1 - e)) + Math.sin(n * 2.1 + j) * 0.22); if (n > 0 && n < 5) q.lerp(V, smooth(clamp(slack))); }
      });
      rope.set(pts);
    });
    if (snapped && hit('snap', 'rope', 0, top, 0, 1)) { c.fx.fire('splash', 0, top, 0.2, 1.3); c.water.uRing.value.set(0, 0, 0, 1.2); }
    out.craft.copy(c.crates.middle); out.leaving = leaving ? clamp(awayT / 6) : 0;
  }

  // ---------------------------------------------------------------- bathyscaphe and cabin
  function hull(dt: number, p: Pose, lv: number) {
    const g = load === 'divers' ? c.cabin : c.craft, q0 = LOADS[load], charged = plant?.start.charge !== undefined, low = Math.max(CHAMBER.floor + q0.keel, loadY(load, { held: 0, charge }, lv, charged) - (c.hole.visible ? 0.62 : 0)), high = loadY(load, { held: 1, charge }, lv, charged), hand = moment?.hand?.step, afloat = low > CHAMBER.floor + q0.keel + 0.02, bare = low < high - 0.3; // `bare` = no water holds it yet
    let y = hand === 'hook' || !bare ? mix(low, high, p.held) : hand === 'release' || p.held > 0.5 ? high : low, tilt = 0;
    if (fault === 'drop') { // it was hanging, or the water went from under it: it lands on its rubber feet
      const from = before.step === 'release' ? high : low, h = Math.max(0, from - low), T = Math.sqrt(h / 4.9);
      if (h > 0.05) { y = low + bounce(h, faultT, 0.27); if (faultT >= T && hit('drop', 'metal', 0, CHAMBER.floor, 0.5, 1)) { c.fx.fire(lv > 0.3 ? 'splash' : 'dust', 0, lv > 0.3 ? heightOf(lv) : CHAMBER.floor + 0.05, 0.6, 1.5); c.water.uRing.value.set(0, 0, 0, 1.4); } tilt = faultT > T ? 0.055 * (1 - Math.exp(-(faultT - T) * 5)) * (1 + 1.4 * Math.exp(-(faultT - T) * 3) * Math.cos((faultT - T) * 12)) : 0; }
      else { tilt = 0.05 * ramp(faultT, 0.5, 1.1); if (faultT > 0.9 && hit('drop', 'metal', 0, CHAMBER.floor, 0.5, 0.6)) c.fx.fire('splash', 0.3, heightOf(lv), 0.9, 0.9); }
    }
    // a pendulum when it hangs, a cork when it floats
    const push = act.swing * (calm ? 0.25 : 1); swingV += (-swing * (p.held > 0.5 ? 9 : 14) - swingV * 1.3) * dt + push * Math.sin(faultT * (p.held > 0.5 ? 3.0 : 4.2) + 1.2) * dt * 3.4; swing = clamp(swing + swingV * dt, -0.34, 0.34);
    const idle = calm ? 0 : p.held > 0.5 ? Math.sin(time * 0.7) * 0.012 : 0, bob = calm || !afloat || p.held > 0.5 ? 0 : waveHeight(0, 0, time, 0) * 0.9 + Math.sin(time * 1.1) * 0.03 + act.stir * Math.sin(time * 5.1) * 0.05;
    const roll = swing + idle, yaw0 = load === 'divers' ? 0 : CRAFT.yaw, spin = whirled * (p.held > 0.5 ? 0.35 : 1);
    let yaw = yaw0 + spin, sunk = 0; out.leaving = out.homing = 0;
    g.position.set(p.held > 0.5 ? -roll * 2.2 : Math.sin(whirled) * 0.35 * act.whirl, y + bob, 0);
    EU.set(load === 'divers' ? roll * 0.6 : roll * 0.55 + tilt * 0.4, yaw, roll + tilt);
    if (awayT >= 0) {
      const sinks = fault === 'sinks', way = sinks ? SUNK : AWAY, span = sinks ? 5.2 : 7.6, k = clamp(awayT / span), t = sinks ? smooth(k) * 0.35 + k * 0.65 : k * k * (1.9 - 0.9 * k) * 0.9 + k * 0.1, soft = smooth(clamp(t * 9));
      way.getPoint(t, g.position); way.getTangent(t, V); g.position.y += (1 - smooth(clamp(t * 7))) * (y - 2.5) + (calm ? 0 : Math.sin(time * 1.1) * 0.035 * (1 - k));
      yaw = yaw0 + (Math.atan2(-V.z, V.x) - yaw0) * soft; sunk = sinks ? ramp(k, 0.45, 0.8) : 0; const landed = sinks ? ramp(awayT, span - 0.5, span + 0.25) : 0;
      EU.set(-0.14 * landed, yaw, -0.30 * sunk + 0.17 * landed + (sinks ? 0 : clamp(V.y * 0.5, -0.1, 0.12)), 'YXZ'); out.leaving = k;
      if (sinks && awayT > span - 0.15 && hit('sand', 'dock', g.position.x, 0.4, g.position.z, 0.9)) { c.fx.fire('dust', g.position.x + 0.9, 0.5, g.position.z + 0.6, 2.2); c.fx.fire('dust', g.position.x - 1.1, 0.5, g.position.z + 0.6, 1.8); }
    }
    // home: down on the cradle, and along the rails to the hall
    const rest = CRADLE.top + q0.keel; let base = CRADLE.step + 0.02;
    c.cradle.visible = plant?.way === 'in' && cradleK > 0;
    if (c.cradle.visible) { const t = 1 - smooth(cradleK); HOME.getPoint(t, c.cradle.position); HOME.getTangent(t, V); c.cradle.rotation.y = Math.atan2(V.z, -V.x); base = CRADLE.step * (1 - clamp(t * 4)) + 0.02; c.cradle.position.y = base; }
    if (homeT >= 0) {
      const down = smooth(clamp(homeT / 0.9)), k = clamp((homeT - 1.3) / 5.2), t = smooth(k); HOME.getPoint(t, V); base = CRADLE.step * (1 - clamp(t * 4)) + 0.02;
      g.position.set(V.x, mix(y, rest + base, down), V.z); HOME.getTangent(t, V); const to = Math.atan2(V.z, -V.x); yaw = yaw0 + (to - yaw0) * down; EU.set(0, yaw, 0, 'YXZ');
      c.cradle.position.set(g.position.x, base, g.position.z); c.cradle.rotation.y = mix(c.cradle.rotation.y, yaw, down); out.homing = k;
      if (k >= 1 && hit('home', 'dock', g.position.x, 0.5, g.position.z, 0.7)) c.fx.fire('spark', g.position.x - 1.2, 0.3, g.position.z + 0.7, 1);
    }
    g.quaternion.setFromEuler(EU); EU.order = 'XYZ';
    out.craft.copy(g.position);
    // the spreader and its chains
    const ride = homeT >= 0 ? smooth(clamp((homeT - 0.9) / 0.5)) : awayT >= 0 ? 1 : p.held > 0.5 || (hand === 'release' && bare) ? 0 : 1 - p.held, fell = fault === 'drop' && before.step === 'release' ? ramp(faultT, 0, 0.5) : 0, grip = mix((homeT >= 0 ? g.position.y : y) + q0.eye, 8.0, Math.max(smooth(ride), fell)), co = Math.cos(yaw0), si = Math.sin(yaw0), jig = fell ? Math.sin(faultT * 9) * 0.10 * Math.exp(-faultT * 1.4) : 0;
    c.hook.rotation.set(ride > 0.5 ? jig : roll * 0.5, yaw0, ride > 0.5 ? jig * 0.6 : roll); c.hook.position.set(ride > 0.5 ? jig : -roll * 1.7, grip, 0);
    return { runs: (load === 'cargo' ? [] : [-q0.eyes, q0.eyes]).map((x) => [x * co + c.hook.position.x, -x * si, CRANE.y - 0.2, grip + 0.78] as [number, number, number, number]), sunk };
  }

  // ---------------------------------------------------------------- one frame
  /** `clock` runs with the waves. Returns what the lens and the people need. */
  function step(dt: number, clock: number, still: boolean) {
    time = clock; calm = still;
    if (!pose || !moment) return out;
    const p = pose, l = moment.lock;
    if (fault) faultT += dt;
    act = fault ? actOf(fault, faultT, before) : { ...CALM, water: p.water };
    const gone = p.out && (!fault || fault === 'adrift' || fault === 'sinks');
    if (gone) awayT = awayT < 0 ? 0 : awayT + dt;
    const dry = plant?.way === 'in' && p.water < 0.05 && p.inner > 0.6 && !fault; cradleK = clamp(cradleK + (dry ? dt / 1.5 : -dt * 3)); if (p.home) cradleK = 1;
    if (p.home) { homeT = homeT < 0 ? 0 : homeT + dt; }
    netK += ((p.net > 0 ? p.net : 0) - netK) * (1 - Math.exp(-dt * 8)); if (p.net >= 1 && netK > 0.97) netK = 1;
    const ease1 = 1 - Math.exp(-dt * 1.5); charge += (Math.min(3, l.charge + (p.charge ? 0.9 : 0)) - charge) * ease1; warmth += (Math.min(3, l.warmth + (p.heat && !fault ? 0.9 : 0)) - warmth) * ease1;
    const lv = act.water, top = heightOf(lv), busy = (p.fill || p.drain) && act.pump > 0 ? act.pump : 0; flow += (busy - flow) * (1 - Math.exp(-dt * 4)); turned += dt * flow;
    whirled += act.whirl * dt * (calm ? 0.5 : 2.3);
    c.level.tower.value = top; c.level.sea.value = SEA_Y - act.ebb * EBB;
    const W = c.water; W.uStir.value = Math.max(flow * 0.7, act.stir); W.uWhirl.value = Math.max(act.whirl, p.drain && !fault ? 0.16 * flow : 0); W.uRing.value.z += dt;

    // gates, with their lamps and counterweights
    SIDES.forEach((s, i) => {
      const open = p[s], rise = open * GATE.lift, judder = calm || open <= 0.01 || open >= 0.99 ? 0 : Math.sin(time * 41 + i) * 0.006;
      c.leaves[i].position.set(...atGate(s, 0, GATE.sill - 0.08 + rise + judder, 0));
      for (const k of [0, 1]) { const q = k ? 1 : -1; c.weights[i][k].position.set(...atGate(s, q * 2.07, 8.3 - open * 3.4, -0.05)); c.sheaves[i][k].rotation.z = -q * rise * 2; }
      lamp(i, ...PILOT[s], PILOT_R, C.lerpColors(SHUT, OPEN, open));
    });
    // beats of tide that are left; turns of spring that are left
    const left = plant?.tide !== undefined ? plant.tide - l.clock : 0, blink = calm ? 1 : 0.6 + 0.4 * Math.sin(time * 9);
    for (let k = 0; k < 6; k++) lamp(2 + k, TIDE_MARK.x + TIDE_MARK.step * k, TIDE_MARK.y, TIDE_MARK.z, 0.078, plant?.tide === undefined ? DARK : left <= 0 ? C.copy(OVER).multiplyScalar(blink) : k < left ? (left <= 2 ? C.copy(HURRY).multiplyScalar(blink) : TIDE) : DARK);
    const coil = plant?.valve === undefined ? -1 : l.vent === 2 ? 0 : l.vent === 1 ? l.valve : plant.valve;
    for (let k = 0; k < 5; k++) lamp(8 + k, SPRING_MARK.x, SPRING_MARK.y + SPRING_MARK.step * k, SPRING_MARK.z, 0.07, coil < 0 ? DARK : coil === 0 ? OVER : k < coil ? (l.vent === 1 && coil <= 2 ? C.copy(HURRY).multiplyScalar(blink) : l.vent === 1 ? HURRY : TIDE) : DARK);
    c.lamps.instanceMatrix.needsUpdate = true; c.lamps.instanceColor!.needsUpdate = true;

    // the load
    let runs: [number, number, number, number][] = [], sunk = 0;
    if (load === 'cargo') crates(dt, p, lv); else ({ runs, sunk } = hull(dt, p, lv));
    c.craft.userData.screw.rotation.x = awayT >= 0 && fault !== 'sinks' ? time * 15 : awayT >= 0 ? Math.min(awayT, 3) * 5 : 0;
    SIDES.forEach((s, i) => { for (const q of [-1, 1]) { const [x, , z] = atGate(s, q * 1.05, 0, 0), a = atGate(s, q * 2.07, 0, -0.05); runs.push([x, z, GATE.head - 0.1, c.leaves[i].position.y + GATE.height + 0.6], [a[0], a[2], GATE.head + 0.1, c.weights[i][0].position.y + 1.3]); } });
    c.chains.set(runs);

    // instruments
    const want = gaugeAngle(lv) + (calm ? 0 : Math.sin(time * 23) * 0.012 * flow + Math.sin(time * 31) * 0.16 * act.tremble); // a needle with weight: it overshoots and settles
    for (let n = 0; n < 3; n++) { const d = dt / 3; needleV += ((want - needleA) * 90 - needleV * 11) * d; needleA += needleV * d; } if (calm || dt <= 0 || Math.abs(want - needleA) > 2.5) { needleA = want; needleV = 0; }
    c.needle.rotation.z = needleA;
    bellT += dt; lampT += dt; const ring = Math.exp(-bellT * 0.55) * 0.5; c.bell.rotation.z = plant?.mute ? 0.16 : calm ? 0 : Math.sin(bellT * 7.4) * ring; c.bell.rotation.x = plant?.mute ? 0.12 : 0;
    c.mark.scale.setScalar(1 + 0.10 * Math.exp(-lampT * 2.2) * (calm ? 0 : Math.abs(Math.sin(lampT * 9)))); c.signal.scale.setScalar(1 + 0.45 * Math.exp(-lampT * 3));
    c.wheels.fill.rotation.z = p.fill ? turned * 1.4 : c.wheels.fill.rotation.z; c.wheels.vent.rotation.z = p.vent * 5; c.wheels.outer.rotation.z = -p.outer * 7;
    const limp = act.pump < 1 && !calm ? Math.sin(time * 27) * 0.03 * act.pump * (1 - act.pump) * 4 : 0; c.fly.rotation.z = -turned * 5 + limp; c.pistons.forEach((g, k) => { const [x, y, z] = PISTONS[k]; g.position.set(x, y + 0.24 + Math.sin(turned * 5 + k * Math.PI) * 0.24 + limp, z); });
    lidK += (p.vent * (p.fill || act.geyser ? 1 : 0.8) - lidK) * (1 - Math.exp(-dt * 7)); c.lid.rotation.x = -1.25 * lidK - (calm ? 0 : act.geyser * Math.abs(Math.sin(time * 13)) * 0.4) * (p.vent > 0.5 ? 0 : 1);

    // light: stove, cabin, portholes, headlamps
    const g = c.gain, flicker = calm ? 1 : 0.86 + 0.14 * Math.sin(time * 11 + Math.sin(time * 7) * 2), lit = clamp(awayT * 0.8);
    g[LIT.signal] = p.green ? 1 + 1.6 * Math.exp(-lampT * 2.4) : 0.03;
    g[LIT.craft] = load === 'divers' ? (0.22 + (p.heat ? 0.75 : 0) * flicker + 0.16 * warmth) * (1 - 0.75 * act.smoke) : awayT >= 0 ? (1 + 1.1 * lit) * (fault === 'sinks' ? (faultT > 2.2 && !calm ? 0.45 + 0.35 * Math.sign(Math.sin(time * 17) * Math.sin(time * 3.1)) * Math.exp(-(faultT - 2.2) * 0.5) : 1) : 1) : 1 + 0.25 * clamp(charge / 3);
    c.u.warm.value = clamp(warmth / 3); c.u.smoke.value = act.smoke; c.u.beam.value = load === 'bathyscaphe' ? lit * (fault === 'sinks' ? 1 - 0.8 * sunk : 1) : 0; c.beams.visible = c.u.beam.value > 0.01; c.u.out.value = Math.min(1, lit);
    const current = fault === 'late' ? 0.5 - 1.3 * act.ebb : fault === 'adrift' ? 1 : 0.5; c.u.flow.value += (current - c.u.flow.value) * (1 - Math.exp(-dt * 1.5)); c.u.open.value = netK;
    c.boats.forEach((b, i) => { b.position.y = SEA_Y + (calm ? 0 : waveHeight(b.position.x, b.position.z, time, 0) * 1.2); b.rotation.x = calm ? 0 : Math.sin(time * 0.9 + i * 2) * 0.05; });
    const walls = 1 - 0.012 * act.creak; c.pane.scale.x = c.pane.scale.z = 1.004 * walls;
    hoses(dt, p, lv); effects(p, lv, l.vent);
    c.ping.step(dt); c.fx.step(dt);
    if (fault && hit('fault', fault === 'surge' || fault === 'spill' || fault === 'whirl' || fault === 'overflow' ? 'splash' : fault === 'vacuum' || fault === 'strain' || fault === 'dry-pump' ? 'metal' : fault === 'bubbles' || fault === 'hose' || fault === 'smoke' ? 'steam' : fault === 'snap' ? 'rope' : 'dock', 0, top, 0, 0.6) && (fault === 'strain' || fault === 'dry-pump' || fault === 'vacuum')) c.fx.fire('spark', PUMP.x - 0.4, 1.7, PUMP.z + 0.4, 1);
    if ((fault === 'strain' || fault === 'dry-pump') && faultT > 0.9 && hit('spark2', 'metal', PUMP.x, 1.6, PUMP.z, 0.5)) c.fx.fire('spark', PUMP.x + 0.4, 1.7, PUMP.z + 0.4, 1);
    if (fault === 'vacuum' && faultT > 0.95 && hit('creak2', 'metal', 0, 5, 0, 0.7)) { c.fx.fire('dust', -1.2, 6.3, -2.2, 1); c.fx.fire('dust', 1.4, 6.3, -2.0, 1); }
    const s = calm ? 0 : act.shake * 0.11; out.shake.set(Math.sin(time * 47) * s, Math.sin(time * 53 + 1) * s * 0.8, 0);
    return out;
  }
  // ---------------------------------------------------------------- air hose
  function hoses(dt: number, p: Pose, lv: number) {
    if (!c.hose.mesh.visible) return;
    const off = fault === 'hose', on = !off && plant?.start.charge !== undefined && (p.charge || (moment!.lock.charge < 3 && !moment!.done.includes('charge') && p.held > 0.5 && !p.out));
    hoseK += ((on ? 1 : off ? 0.55 : 0) - hoseK) * (1 - Math.exp(-dt * 4));
    const a = V.set(HOSE_REEL.x, HOSE_REEL.y, HOSE_REEL.z), craft = c.craft, e = hosePts[5].set(-1.45, 1.02, 0.18).applyMatrix4(craft.matrix.compose(craft.position, craft.quaternion, craft.scale)), home = new THREE.Vector3(-2.75, 5.55, 1.25);
    if (off) { const w = calm ? 0.15 : Math.exp(-faultT * 0.33), q = faultT * 7.5; home.set(-1.0 + Math.sin(q) * 1.5 * w, mix(4.3, 3.3, ramp(faultT, 3, 6)) + Math.cos(q * 1.31) * 1.0 * w, 1.7 + Math.sin(q * 0.77 + 1) * 1.0 * w); e.lerp(home, ramp(faultT, 0, 0.18)); } else e.lerp(home, 1 - smooth(clamp(hoseK)));
    hosePts[0].copy(a); hosePts[1].set(a.x + 0.16, a.y - 0.5, a.z + 0.1);
    for (let n = 2; n < 5; n++) { const k = (n - 1) / 4; hosePts[n].lerpVectors(hosePts[1], e, k); hosePts[n].y -= Math.sin(k * Math.PI) * (off ? 0.1 : 0.42); hosePts[n].z += Math.sin(k * Math.PI) * 0.42; if (!calm && (p.charge || off)) hosePts[n].x += Math.sin(time * 15 + n) * 0.012; }
    c.hose.set(hosePts);
    const top = heightOf(lv); c.fx.bubbles('hose', e.x, Math.min(e.y, top - 0.2), e.z, off ? 0.35 : 0.08, top, off ? act.bubbles : p.charge && e.y < top ? 0.35 : 0, off ? 1.4 : 0.8);
  }
  // ---------------------------------------------------------------- water, bubbles and smoke
  function effects(p: Pose, lv: number, vent: number) {
    const fx = c.fx, top = heightOf(lv), W = c.water, white = [0.42, 0.46, 0.40] as const, grey = [0.085, 0.078, 0.07] as const;
    for (let i = 0; i < 10; i++) fx.hush(i);
    // filling: a jet while the mouth is in the air, bubbles when it is covered
    const filling = p.fill ? flow : 0;
    if (filling > 0.05 && top < INLET.y + 0.15) fx.stream(0, INLET.x, INLET.y + 0.12, INLET.z, 0.34, INLET.x - 1.5 * filling, Math.max(CHAMBER.floor + 0.02, top - 0.03), INLET.z - 0.55, filling);
    fx.bubbles('inlet', INLET.x - 0.55, INLET.y - 0.1, INLET.z - 0.2, 0.55, top, top > INLET.y + 0.2 ? filling * 0.95 : 0, 1.05);
    fx.bubbles('mouth', MOUTH.x + 0.5, MOUTH.y - 0.35, MOUTH.z + 0.1, 0.5, c.level.sea.value - 0.1, filling * 0.4, 0.8);
    // torrents: the sea gate into the tower, the city gate into the hall, over the rim
    const sheet = (from: number, n: number, side: Side, inward: number, head: number, power: number) => { for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n - 0.5) * 2.5, w = 1.45 / n + 0.34, h = head - 0.12 * Math.abs(a), A = atGate(side, a, h, inward > 0 ? 0.1 : -0.1), b = atGate(side, a * 0.8, inward > 0 ? Math.max(top - 0.05, CHAMBER.floor + 0.02) : 0.05, -inward); fx.stream(from + k, A[0], A[1], A[2], w, b[0], Math.min(b[1], A[1] - 0.35), b[2], power); } };
    if (act.pour > 0.02) sheet(2, 4, 'outer', 1.75 + 0.5 * act.pour, 3.55, act.pour);
    if (act.run > 0.02) sheet(6, 3, 'inner', -1.9 - 0.5 * act.run, clamp(top - 0.1, 0.85, 3.3), act.run);
    if (act.brim > 0.02) for (let k = 0; k < 7; k++) { const [x, z] = rim[k + 2] ?? rim[k]; fx.stream(2 + k, x, CHAMBER.top + 0.02, z, 0.5, x * 1.07, 0.06, z * 1.07, act.brim * (0.75 + 0.25 * Math.sin(k * 2.3))); }
    // an old seam that drips, and the torn hull as it comes out of the water
    const seam = plant?.leak && p.inner < 0.05 && lv > 0.05 && !act.run;
    if (seam) { const A = atGate('inner', 0.95, Math.min(1.5, top - 0.1), 0.42), b = atGate('inner', 1.0, 0.04, 0.95); fx.stream(1, A[0], A[1], A[2], 0.13, b[0], b[1], b[2], 0.55); const d = atGate('outer', -1.1, 2.6, -0.34); if (top < 2.3) fx.stream(9, d[0], d[1], d[2], 0.08, d[0] - 0.05, top, d[2] + 0.05, 0.3); }
    if (c.hole.visible && awayT < 0) { const q = V.copy(HOLE); q.z += 0.05; q.y -= 0.12; q.applyMatrix4(c.craft.matrix.compose(c.craft.position, c.craft.quaternion, c.craft.scale)); const high = q.y - top, drip = homeT >= 0 ? Math.max(0, 0.3 - homeT * 0.06) : p.held > 0.5 && high > 0.1 ? 0.9 : 0; if (drip > 0.02) fx.stream(1, q.x, q.y, q.z, 0.24 * drip + 0.05, q.x + 0.05, homeT >= 0 ? 0.3 : Math.max(top, CHAMBER.floor + 0.03), q.z + 0.28, drip); }
    // wet floor
    const S = W.uSpill.value, gate = atGate('inner', 0, 0, 0.7), lk = atGate('inner', 1.0, 0, 1.0); c.spill.visible = act.spill > 0.05 || !!seam;
    if (act.spill > 0.05) { if (act.from === 'gate') S.set(gate[0], gate[2], act.spill); else S.set(0, 3.5, act.spill); } else if (seam) S.set(lk[0], lk[2], 1.5);
    // bubbles of the accidents, of a hull that goes away, of a stove under water
    fx.bubbles('tower', 0, CHAMBER.floor + 0.1, 0.9, 2.5, top, Math.max(act.bubbles, p.drain && !fault ? 0.12 : 0), 1.2 + act.bubbles * 0.5);
    if (awayT >= 0 && load === 'bathyscaphe') { const s = fault === 'sinks'; c.craft.updateMatrix(); V.set(s ? -0.3 : -2.9, s ? 0.9 : 0, 0).applyMatrix4(c.craft.matrix); fx.bubbles('craft', V.x, V.y, V.z, s ? 0.55 : 0.34, Math.min(c.level.sea.value - 0.05, V.y + 3.4), s ? Math.max(0.25, 1 - Math.max(0, faultT - 4) * 0.2) : Math.min(1, awayT * 2), s ? 1.35 : 1.0); }
    else fx.bubbles('craft', 0, 1, 0, 0.3, top, 0);
    // air pipe: steam while the water pushes the air out, a geyser when the sea gets in
    const puff = Math.max(vent === 1 && p.fill ? 0.75 : 0, vent === 1 && p.heat ? 0.35 : 0, act.geyser); steamK += (puff - steamK) * 0.12;
    fx.smoke('vent', VENT_MOUTH.x, VENT_MOUTH.y + 0.1, VENT_MOUTH.z, 0.75 + act.geyser * 0.75, white, steamK);
    fx.smoke('pump', PUMP.x, 1.9, PUMP.z + 0.1, 0.8 + act.burnt * 1.15, act.burnt > 0.05 ? grey : white, Math.max(act.burnt * 1.25, flow * (p.drain ? 0.28 : 0)));
    if (load === 'divers' && homeT < 0) { const y = c.cabin.position.y + 1.4; fx.smoke('stove', c.cabin.position.x + 0.05, y, c.cabin.position.z - 0.2, 0.55 + act.smoke * 0.75, act.smoke > 0.05 ? grey : white, y < top ? 0 : Math.max(act.smoke, p.heat ? 0.4 : 0)); } else fx.smoke('stove', 0, -5, 0, 0.1, grey, 0);
    const breath = calm ? 0.25 : 0.25 + 0.2 * Math.sin(time * 0.31); fx.smoke('left', -8.6, 0.05, -0.6, 0.9, white, breath); fx.smoke('right', 7.4, 6.95, -0.4, 0.6, white, breath * 0.8);
    if (fault === 'bubbles' && !calm && Math.floor(faultT * 1.6) < 7 && hit(`geyser${Math.floor(faultT * 1.6)}`, 'steam', VENT_MOUTH.x, VENT_MOUTH.y, VENT_MOUTH.z, 0.4)) fx.fire('splash', VENT_MOUTH.x, VENT_MOUTH.y + 0.1, VENT_MOUTH.z, 0.75);
    if (fault === 'surge' && faultT < 2.4 && !calm && hit(`surge${Math.floor(faultT * 1.5)}`, 'splash', 1.2, top, -1.2, 0.9)) { fx.fire('splash', 1.3, top, -1.1, 1.5); W.uRing.value.set(1.2, -1.2, 0, 1.3); }
  }
  /** What the operators look at while that manoeuvre goes on. */
  function look(step: StepId | null, to: THREE.Vector3) {
    if (step === 'set-net') return to.set(12, SEA_Y, -2); if (step === 'fill') return to.set(WHEELS.fill[0], 2, 2.3); if (step === 'drain') return to.set(PUMP.x, 1.5, PUMP.z); if (fault === 'adrift' || fault === 'sinks') return to.set(10, 3, -3);
    return to.copy(out.craft).setY(Math.max(1.5, out.craft.y));
  }
  const cue: CrewCue = { step: null, target: new THREE.Vector3(), hold: 0, clock: 0 };
  return {
    setPlant, setMoment, step, rewind,
    get fault() { return fault; }, get faultTime() { return faultT; }, get act() { return act; }, get leaving() { return awayT; }, get coming() { return homeT; }, get warmth() { return clamp(warmth / 3); },
    /** The load is where it had to get, and the trip has been seen: true once. */
    arrived() { const t = awayT >= 0 && !fault ? awayT - (load === 'cargo' ? 6.2 : 5.6) : homeT >= 0 && !fault ? homeT - 6.6 : -1; if (t >= 0 && won < 0) { won = 0; return true; } return false; },
    cue(): CrewCue { cue.step = moment?.hand?.step ?? null; cue.hold = act.shake + (fault === 'surge' || fault === 'vacuum' ? 0.5 * ramp(faultT, 0, 0.2) * (1 - ramp(faultT, 2.6, 3.6)) : 0); cue.clock = time; look(cue.step, cue.target); return cue; },
  };
}
export type LockShow = ReturnType<typeof createShow>;
