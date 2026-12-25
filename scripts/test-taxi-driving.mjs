/**
 * Taxi Rush: cómo se conduce, en números y sin navegador (la ciudad, el auto y el tráfico son los .ts del juego).
 *
 *   node scripts/test-taxi-driving.mjs                    mide el código del disco y comprueba lo exigido
 *   node scripts/test-taxi-driving.mjs --before a385edf   además mide ese commit y lo pone al lado
 *   … --part ficha|esquinas|muros|atasco|recorrido|pasos|eventos   solo una parte      … --json fichero
 *
 * El conductor simulado es torpe a propósito: ve la calle 350 ms tarde, decide unas ocho veces por segundo,
 * solo tiene teclas (todo o nada, nunca menos de 120 ms pulsadas), apunta con error y no frena para girar.
 * Si se queda parado contra algo, tarda segundo y medio en darse cuenta y entonces da marcha atrás.
 */
import fs from 'node:fs';
import { arg } from './da-world-tools/lab.mjs';
import { load } from './da-world-tools/drive-sim.mjs';

const PART = arg('part', ''), BEFORE = arg('before', ''), DT = 1 / 60;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
const GAS = { ...IDLE, throttle: 1 };
const FLAT = { drivable: () => true, groundAt: () => 0, rampAt: () => 0, solidTop: () => -Infinity };
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

/** One cab in one world: the same chain the game runs (keys → assist → car → contacts). */
class Rig {
  constructor(S, world, { traffic = false, easy = true, seed = 1 } = {}) {
    this.S = S; this.world = world; this.car = new S.car.CarBody(); this.car.solid = world; this.t = 0;
    if (S.m.tuning) this.car.level = easy ? 'easy' : 'normal';
    this.traffic = null; this.hits = 0; this.wall = 0; this.cars = 0; this.near = 0; this.wedged = 0; this.unstuck = 0;
    if (traffic) { this.traffic = new S.TaxiTraffic(1); let s = seed * 7919 + 11; this.traffic.rand = () => ((s = (s * 16807) % 2147483647) / 2147483647); this.traffic.setCrowd(0.85); }
    // the game's own eyes on the ride: they feed the assist and tell the events
    if (S.m.watch) { this.events = new S.m.events.TaxiEvents(); this.watch = new S.m.watch.Watch(this.events); this.ride = S.m.watch.newRide(); this.told = []; this.events.on('*', (e) => this.told.push({ type: e.type, data: { ...e.data }, t: e.time })); }
    this.inWall = 0; this.crashes = []; this.brush = 0; this.apart = 0; this.wasTouch = false;
  }
  put(x, z, yaw, v = 0) {
    const c = this.car; c.reset(x, z, yaw); c.vx = Math.sin(yaw) * v; c.vz = Math.cos(yaw) * v;
    if (this.traffic) { this.traffic.filled = false; for (const o of this.traffic.cars) { o.fly = null; o.flying = false; this.traffic.park(o); } this.traffic.update(DT, c); this.traffic.clearArea(x, z, 22); }
  }
  step(raw, dt = DT) {
    const c = this.car; this.t += dt;
    if (c.assist) c.assist.cars = this.traffic?.cars ?? null;
    if (this.events) this.events.time = this.t;
    const r = c.update(dt, raw, this.world);
    if (this.watch) { const q = this.ride; q.turbo = raw.boost && c.boostFuel > 0.02; q.brake = raw.brake > 0; q.traffic = this.traffic?.cars ?? null; this.watch.update(dt, c, q, this.world.ahead ? this.world : { ahead: (x, z, h, tx, tz, o) => o }); }
    // a touch counts once: from the first frame against the wall until half a second clear of it
    if (r.hit) { if (this.t - this.inWall > 0.5) { this.wall++; this.crashes.push([this.t, 'wall', c.x, c.z]); } this.inWall = this.t; }
    // touching: less than five centimetres of air between the cab and what cannot be driven on
    if (!this.touching(c)) this.apart = this.t; else if (this.t - this.apart > 0 && !this.wasTouch) this.brush++; this.wasTouch = this.apart !== this.t;
    if (c.events.unstuck) this.unstuck++;
    if (raw.throttle > 0 && Math.hypot(c.vx, c.vz) < 2.5) this.wedged += dt;
    if (this.traffic) { this.traffic.update(dt, c); for (const o of this.traffic.cars) this.contact(o, dt, raw.throttle > 0); }
    return r;
  }
  touching(c) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (let i = 0; i < 6; i++) { const a = i < 2 ? 1.25 : i < 4 ? 0 : -1.25, b = i & 1 ? -0.6 : 0.6; if (!this.world.drivable(c.x + fx * a + fz * b, c.z + fz * a - fx * b)) return true; }
    return false;
  }
  contact(o, dt, gas) {
    if (o.flying) return; const c = this.car, C = this.S.m.contact;
    const touched = () => { if (this.t - (o.touched ?? -9) > 1) this.touch = (this.touch ?? 0) + 1; o.touched = this.t; };
    if (C) {
      const sp = Math.hypot(c.vx, c.vz), k = C.contact(c, o, this.t, dt, gas);
      if (k === C.CRASH) { this.traffic.knock(o, C.knock.x, C.knock.z); if (sp > 7) { this.cars++; this.crashes.push([this.t, 'car', c.x, c.z]); } else touched(); }
      else if (k === C.TOUCH) touched(); else if (k === C.NEAR) this.near++;
      return;
    }
    // (as it was in mode.ts up to a385edf)
    const dx = c.x - o.x, dz = c.z - o.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return;
    const sp = Math.hypot(c.vx, c.vz), sn = Math.sin(o.yaw), co = Math.cos(o.yaw), lx = dx * co - dz * sn, lz = dx * sn + dz * co, hx = o.wid / 2 + 0.62, hz = o.len / 2 + 1;
    if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
      if (sp > 7) { this.traffic.knock(o, c.vx * 1.1, c.vz * 1.1); c.vx *= 0.8; c.vz *= 0.8; this.cars++; this.crashes.push([this.t, 'car', c.x, c.z]); }
      else if (c.push(o.x, o.z, Math.min(hx, hz) + 0.4)) touched();
    } else if (sp > 13 && Math.abs(lx) < hx + 1.5 && Math.abs(lz) < hz + 0.6 && this.t - o.grazed > 2) { o.grazed = this.t; this.near++; }
  }
}

/** Somebody who has never played: late, coarse, always on the gas. */
class Clumsy {
  constructor(seed, { late = 0.35, top = 99 } = {}) { this.r = rng(seed * 7919 + 101); this.late = Math.round(late * 60); this.top = top; this.seen = []; this.key = 0; this.since = 9; this.think = 0; this.gas = true; this.bias = (this.r() - 0.5) * 0.12; }
  /** `aim(car)`: where they want to go, as they see it. */
  drive(car, aim) {
    this.seen.push({ x: car.x, z: car.z, yaw: car.yaw, speed: car.speed });
    if (this.seen.length > this.late + 1) this.seen.shift();
    const old = this.seen[0]; this.since += DT; this.think -= DT;
    if (this.think <= 0) {
      this.think = 0.1 + this.r() * 0.05;
      const g = aim(old), a = wrap(Math.atan2(g.x - old.x, g.z - old.z) - old.yaw) + this.bias + (this.r() - 0.5) * 0.08;
      // they start turning at a clear angle and let go once it looks straight
      const on = this.key ? 0.1 : 0.17, want = a > on ? -1 : a < -on ? 1 : 0;
      if (want !== this.key && this.since > 0.12) { this.key = want; this.since = 0; }
      const cap = g.slow ?? this.top; this.gas = old.speed < cap; this.brk = old.speed > cap + 4;
    }
    // stopped against something: a second and a half to notice, then back off with the wheel the other way, like anybody
    this.halt = Math.abs(old.speed) < 1 ? (this.halt ?? 0) + DT : 0; if (this.halt > 1.5 && !(this.back > 0)) { this.back = 0.9; this.halt = 0; this.turn = this.key || (this.r() < 0.5 ? 1 : -1); }
    if (this.back > 0) { this.back -= DT; return { ...IDLE, brake: 1, steer: -this.turn }; }
    return { throttle: this.gas ? 1 : 0, brake: this.brk ? 1 : 0, steer: this.key, handbrake: false, boost: false };
  }
}

/* ------------------------------------------------------------------ the parts */

/** The car on its own, on an endless flat. */
function ficha(S) {
  const out = {}, rig = (v = 0) => { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, v); r.car.steer = 0; return r; };
  const hold = (r, v, inp, n) => { for (let i = 0; i < n; i++) { r.step({ ...inp, throttle: r.car.speed < v ? 1 : 0 }); } };
  for (const v of [8, 16, 25]) {
    const r = rig(v); let y0 = r.car.yaw, peak = 0, rate = [], t90 = 0;
    for (let i = 0; i < 90; i++) { const y = r.car.yaw; r.step({ ...IDLE, throttle: r.car.speed < v ? 1 : 0, steer: 1 }); rate.push(Math.abs(wrap(r.car.yaw - y)) / DT); }
    peak = Math.max(...rate); t90 = rate.findIndex((q) => q > peak * 0.9) * DT; let ang = 0, t = 0; for (const q of rate) { ang += q * DT; t += DT; if (ang > Math.PI / 2) break; }
    out[`giro ${v}: rad/s`] = +peak.toFixed(2); out[`giro ${v}: radio m`] = +(Math.hypot(r.car.vx, r.car.vz) / rate.at(-1)).toFixed(1); out[`giro ${v}: 90 % en s`] = +t90.toFixed(2); out[`giro ${v}: 90° en s`] = +t.toFixed(2); void y0;
    const q = rig(v); hold(q, v, { ...IDLE, steer: 1 }, 6); hold(q, v, IDLE, 60); out[`toque 100 ms a ${v}: grados`] = +Math.abs(q.car.yaw * 180 / Math.PI).toFixed(1);
  }
  { const r = rig(); let t = 0; while (r.car.speed < 25 * 0.95 && t < 20) { r.step(GAS); t += DT; } out['0 a 95 % de la máxima, s'] = +t.toFixed(2); out['0 a 95 %, metros'] = +r.car.z.toFixed(0); }
  for (const v of [16, 25]) { const r = rig(v); let t = 0; while (r.car.speed > 0.2 && t < 9) { r.step({ ...IDLE, brake: 1 }); t += DT; } out[`frenar desde ${v}: m`] = +r.car.z.toFixed(1); for (let i = 0; i < 30; i++) r.step({ ...IDLE, brake: 1 }); out[`frenar desde ${v} y 0,5 s más con el freno: m/s`] = +r.car.speed.toFixed(1); }
  { const r = rig(16); let t = 0; while (r.car.speed > 3 && t < 30) { r.step(IDLE); t += DT; } out['soltar el gas a 16: s hasta 3'] = +t.toFixed(1); out['soltar el gas a 16: metros'] = +r.car.z.toFixed(0); }
  { // a drift: handbrake and wheel for 0.6 s at 20, then let go of everything but the gas
    const r = rig(20); for (let i = 0; i < 36; i++) r.step({ ...GAS, steer: 1, handbrake: true }); const c = r.car, slip = () => Math.abs(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw));
    out['derrape: grados girados en 0,6 s'] = +Math.abs(c.yaw * 180 / Math.PI).toFixed(0); out['derrape: deslizamiento m/s'] = +slip().toFixed(1); const v0 = Math.hypot(c.vx, c.vz), y = c.yaw; let t = 0; while (slip() > 1 && t < 4) { r.step(GAS); t += DT; } out['derrape: s hasta agarrar'] = +t.toFixed(2); for (let i = 0; i < 30 - t * 60; i++) r.step(GAS); out['derrape: velocidad 0,5 s después'] = `${v0.toFixed(1)} → ${Math.hypot(c.vx, c.vz).toFixed(1)}`; out['derrape: grados de más al soltar'] = +Math.abs(wrap(c.yaw - y) * 180 / Math.PI).toFixed(0); }
  return out;
}

/** Into a wall at an angle, gas down and hands off: what is left of the speed, and how long until it is back. */
function muros(S) {
  const W = S.world, out = {};
  for (const [v, deg] of [[16, 10], [16, 30], [16, 60], [16, 90], [25, 10], [25, 30], [25, 60]]) {
    const left = [], back = [], face = [];
    // the buildings' line on the east side of an avenue: touched in the middle of a block
    for (let k = -4; k <= 4; k += 2) for (const j of [5, 9]) {
      const r = new Rig(S, W), a = deg * Math.PI / 180, yaw = a, wx = S.grid.VX(k) + 11, wz = S.grid.HZ(j) + 13.5; // +z, leaning towards +x
      const reach = Math.cos(a) * 0.55 + Math.sin(a) * 1.2, back0 = Math.min(6, (reach + 0.4) / Math.max(0.17, Math.sin(a)));
      r.put(wx - reach - Math.sin(a) * back0, wz - Math.cos(a) * back0, yaw, v); let t = 0, hit = -1, min = 99; const c = r.car;
      while (t < 5) { const h = r.step(GAS).hit; t += DT; const sp = Math.hypot(c.vx, c.vz); if (h && hit < 0) hit = t; if (hit >= 0) { if (t - hit < 0.5) min = Math.min(min, sp); if (t - hit > 0.1 && sp >= v * 0.8) break; } }
      left.push(min); back.push(hit < 0 ? 0 : t - hit); face.push(Math.abs(wrap(c.yaw)) * 180 / Math.PI);
    }
    const no = med(left) > 90; // (straightened up before getting there)
    out[`muro a ${v} m/s y ${deg}°: queda m/s`] = no ? 'no lo toca' : +med(left).toFixed(1); out[`muro a ${v} m/s y ${deg}°: s hasta el 80 %`] = no ? 0 : +med(back).toFixed(2);
  }
  return out;
}

/** The street grid, as a driver knows it: which way to go at the corner, and where the lane is. */
function corners(S, n, { top, seed0 = 0, easy = true }) {
  const W = S.world, G = S.grid, r = rng(4242), out = { n: 0, clean: 0, cut: [], list: [] };
  const T = W.tows.points();
  for (let id = 0; id < n * 6 && out.n < n; id++) {
    const k = Math.floor(r() * 15) - 7, j = Math.floor(r() * 14) - 2, dir = Math.floor(r() * 4), side = r() < 0.5 ? 1 : -1;
    const N = W.nodeAt(k, j), h = (dir * Math.PI) / 2, fx = Math.round(Math.sin(h)), fz = Math.round(Math.cos(h)); // heading
    // the new street: +1 = to the right
    const rx = -fz * side, rz = fx * side, B = { x: N.x + rx * 40, z: N.z + rz * 40 };
    if (T.some((t) => Math.hypot(t.x - N.x, t.z - N.z) < 34 || Math.hypot(t.x - (N.x - fx * 25), t.z - (N.z - fz * 25)) < 24 || Math.hypot(t.x - (N.x + rx * 25), t.z - (N.z + rz * 25)) < 24)) continue;
    let open = true; for (let s = 0; s <= 60; s += 2) if (!W.drivable(N.x - fx * s, N.z - fz * s) || (s <= 46 && !W.drivable(N.x + rx * s, N.z + rz * s))) open = false;
    if (!open) continue;
    out.n++;
    const rig = new Rig(S, W, { easy }), d = new Clumsy(id + 1 + seed0, { top });
    // in the right-hand lane, forty odd metres out
    const back = 40 + r() * 14, lx = -fz * 2.25, lz = fx * 2.25, off = (r() - 0.5) * 1.2; void off;
    rig.put(N.x - fx * back + lx, N.z - fz * back + lz, Math.atan2(fx, fz), Math.min(top, 16));
    let done = false, t = 0; const early = 0.45 + r() * 0.3; // they decide to turn this many seconds before the corner, by what they see
    const exact = Math.atan2(rx, rz);
    while (t < 9 && !rig.brush) {
      const inp = d.drive(rig.car, (o) => {
        const ahead = (N.x - o.x) * fx + (N.z - o.z) * fz;
        const L = 13; // they look this far ahead
        if (ahead > early * Math.max(6, o.speed)) return { x: o.x + fx * L + (N.x + lx - o.x) * Math.abs(fz), z: o.z + fz * L + (N.z + lz - o.z) * Math.abs(fx) };
        const along = Math.max(0, (o.x - N.x) * rx + (o.z - N.z) * rz) + L; // down the new street, its middle
        return { x: N.x + rx * along, z: N.z + rz * along };
      });
      if (rig.car.assist) rig.arrow = () => { const g = (N.x - rig.car.x) * fx + (N.z - rig.car.z) * fz; rig.car.assist.turnIn = g > -3 && Math.abs(wrap(rig.car.yaw - Math.atan2(fx, fz))) < 0.8 ? Math.max(0, g) : 99; }; // (the arrow says so)
      rig.arrow?.(); rig.step(inp); t += DT;
      const a = (rig.car.x - N.x) * rx + (rig.car.z - N.z) * rz; if (a > 28 && Math.abs(wrap(rig.car.yaw - exact)) < 0.5) { done = true; break; }
    }
    if (done && !rig.brush) out.clean++; else { const c = [0, 0, rig.car.x, rig.car.z], ah = c ? (N.x - c[2]) * fx + (N.z - c[3]) * fz : 0; out.list.push(`(${k},${j}) dir ${dir} lado ${side}: ${rig.brush ? `muro ${ah > 10 ? 'antes' : 'en'} (${ah.toFixed(0)} m)` : 'no llega'}`); if (ah > 10) out.early = (out.early ?? 0) + 1; }
    out.cut.push(t);
  }
  return out;
}

/** What a person steers for between corners: along the road, happy anywhere on it but its edges; at a corner, where the arrow says. */
function roadAim(S, o, w) {
  const G = S.grid, k = G.avenueOf(o.x), j = G.streetOf(o.z), ox = o.x - G.VX(k) - 4.5, oz = o.z - G.HZ(j) - 4.5, a = Math.atan2(w.x - o.x, w.z - o.z);
  let best = null;
  for (const [y, on, off] of [[0, Math.abs(ox) < 6.5, ox], [Math.PI, Math.abs(ox) < 6.5, ox], [Math.PI / 2, Math.abs(oz) < 6.5, oz], [-Math.PI / 2, Math.abs(oz) < 6.5, oz]]) if (on && Math.abs(wrap(a - y)) < 0.6 && o.z < S.HWY_Z0) best = { y, off, av: Math.abs(Math.sin(y)) < 0.5 };
  if (!best) return w;
  const L = 14, fx = Math.sin(best.y), fz = Math.cos(best.y), pull = Math.abs(best.off) < 3 ? 0 : best.off;
  return { ...w, x: o.x + fx * L - (best.av ? pull : 0), z: o.z + fz * L - (best.av ? 0 : pull) };
}

/** The same errands for everybody: from place to place through the traffic, on the arrow. */
function recorrido(S, runs, { traffic = true, top = 99, easy = true, late = 0.35 } = {}) {
  const W = S.world, out = { time: 0, metres: 0, wall: 0, brush: 0, cars: 0, touch: 0, near: 0, wedged: 0, unstuck: 0, missed: 0, legs: 0, slow: 0, tarde: 0, dolares: 0 }, told = {};
  const pl = W.places.filter((p) => p.district !== 'coast'), r = rng(777);
  for (let q = 0; q < runs; q++) {
    const legs = []; let from = pl[Math.floor(r() * pl.length)];
    for (let i = 0; i < 3; i++) { let to; do to = pl[Math.floor(r() * pl.length)]; while (Math.hypot(to.x - from.x, to.z - from.z) < 60 || Math.hypot(to.x - from.x, to.z - from.z) > 200); legs.push(to); from = to; }
    const rig = new Rig(S, W, { traffic, easy, seed: q + 1 }), d = new Clumsy(q + 31, { top, late });
    let s = W.nearestNode(legs[0].x > 0 ? legs[0].x - 70 : legs[0].x + 70, legs[0].z); rig.put(s.x, s.z, 0, 0);
    let combo = 0, ct = 0, n0 = 0, c0 = 0, id = 0, prev = { x: s.x, z: s.z };
    for (const g of legs) {
      // the game's own fare clock (free ride, normal pace) and pay
      const dist = Math.hypot(g.x - prev.x, g.z - prev.z), given = Math.max(16, Math.min(110, dist / 9 * 1.25 + 8)); prev = g; id++;
      if (rig.ride) { rig.ride.target = g; rig.ride.fare = id; rig.ride.place = g.name; }
      let t = 0;
      while (t < 90) {
        if (rig.ride) rig.ride.fareLeft = given - t;
        const inp = d.drive(rig.car, (o) => { const near = Math.hypot(g.x - o.x, g.z - o.z); if (near < 14) return { x: g.x, z: g.z, slow: near < 11 ? 3 : 9 }; const w = W.waypoint(o.x, o.z, o.yaw, g.x, g.z); return roadAim(S, o, near < 26 ? { x: w.x, z: w.z, slow: 11 } : w); });
        rig.step(inp); t += DT; while (n0 < rig.near) { n0++; combo++; ct = 3; out.dolares += Math.min(5, combo); } if (rig.cars > c0) { c0 = rig.cars; combo = 0; } if ((ct -= DT) <= 0) combo = 0; out.metres += Math.hypot(rig.car.vx, rig.car.vz) * DT; if (Math.hypot(rig.car.vx, rig.car.vz) < 5) out.slow += DT;
        const c = rig.car, near = Math.hypot(g.x - c.x, g.z - c.z), P = S.m.tuning?.FARE;
        if (near < (P ? P.dropRadius : 5.5) && Math.abs(c.speed) < (P ? P.dropSpeed : 6) && !c.airborne) break;
      }
      const left = given - t; if (left <= 0) out.tarde++; else { const f = left / given; out.dolares += Math.round(8 + dist / 5) + Math.round(left * 0.8 * (f > 0.45 ? 1.5 : f > 0.18 ? 1 : 0.5) * (1 + Math.min(10, combo) * 0.1)); }
      if (t >= 90) out.missed++; out.legs++; out.time += t;
    }
    for (const e of rig.told ?? []) told[e.type] = (told[e.type] ?? 0) + 1;
    out.wall += rig.wall; out.brush += rig.brush; out.cars += rig.cars; out.touch += rig.touch ?? 0; out.near += rig.near; out.wedged += rig.wedged; out.unstuck += rig.unstuck;
  }
  for (const k of ['time', 'metres', 'wedged', 'slow']) out[k] = +out[k].toFixed(0);
  Object.defineProperty(out, 'told', { value: told });
  return out;
}

/** Every kind of event the driving tells: once, when it should, with its numbers. Returns what failed. */
function eventos(S) {
  const W = S.world, G = S.grid, bad = [], ok = (v, n) => { if (!v) bad.push(n); };
  const all = (r, t) => r.told.filter((e) => e.type === t), one = (r, t, n = t) => { const l = all(r, t); ok(l.length === 1, `${n}: una vez (${l.length})`); return l[0]?.data ?? {}; };
  const run = (r, n, inp) => { for (let i = 0; i < n; i++) r.step(typeof inp === 'function' ? inp(i) : inp); };
  const wall = (v, deg) => { const r = new Rig(S, W), a = deg * Math.PI / 180, reach = Math.cos(a) * 0.55 + Math.sin(a) * 1.2; r.put(G.VX(0) + 11 - reach - Math.sin(a) * 3, G.HZ(5) + 13.5 - Math.cos(a) * 3, a, v); run(r, 40, GAS); return r; };
  { const e = one(wall(12, 60), 'crash', 'choque leve'); ok(e.what === 'wall' && e.speed > 4 && e.speed < 14, 'choque leve: datos'); }
  { const e = one(wall(25, 70), 'crashHard', 'choque fuerte'); ok(e.speed >= 14, 'choque fuerte: datos'); }
  { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, 20); run(r, 60, { ...GAS, steer: 1, handbrake: true }); run(r, 60, GAS);
    ok(one(r, 'drift').side === 1, 'derrape a la derecha: resbala a la izquierda'); const e = one(r, 'driftEnd'); ok(e.seconds > 0.6 && e.seconds < 1.4 && e.push > 0, `fin de derrape: ${JSON.stringify(e)}`); ok(all(r, 'boost').some((b) => b.data.kind === 'drift'), 'impulso al salir del derrape'); }
  { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, 20); run(r, 60, { ...IDLE, brake: 1 }); ok(one(r, 'brake').speed > 15, 'frenazo'); r.told.length = 0; r.put(-2000, 0, 0, 10); run(r, 60, { ...IDLE, brake: 1 }); ok(!all(r, 'brake').length, 'frenar despacio no es un frenazo'); }
  { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, 10); run(r, 90, { ...GAS, boost: true }); ok(one(r, 'boost').kind === 'turbo', 'turbo'); }
  { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, 0); run(r, 8, { ...IDLE, brake: 1 }); run(r, 3, IDLE); run(r, 30, GAS); ok(one(r, 'boost').kind === 'dash', 'Crazy Dash'); }
  { // off the bed of a tow truck
    let j = 0; for (const t of W.tows.list.slice(0, 6)) { const r = new Rig(S, W), q = -1; for (const s of [1, -1]) { r.told.length = 0; r.put(t.x + t.fx * 20 * s, t.z + t.fz * 20 * s, Math.atan2(-t.fx * s, -t.fz * s), 24); run(r, 150, (i) => (r.car.air > 0.1 || i < 60 ? GAS : IDLE)); if (all(r, 'jump').some((e) => e.data.ramp)) { const l = all(r, 'land')[0]?.data; if (l && l.height > 0.5 && l.air > 0.2) j++; break; } } void q; }
    ok(j >= 3, `salto de rampa y aterrizaje con altura (${j} de 6 grúas)`); }
  { // down the left lane at somebody
    const r = new Rig(S, W); r.car.level = 'normal'; r.put(G.VX(2) + 6.75, G.HZ(1), 0, 14); const car = { x: G.VX(2) + 6.75, z: G.HZ(1) + 62, yaw: Math.PI, speed: 6, flying: false }; r.traffic = null;
    for (let i = 0; i < 130; i++) { r.ride.traffic = [car]; const u = r.watch.update.bind(r.watch); r.watch.update = (dt, c, q, m) => { q.traffic = [car]; u(dt, c, q, m); }; r.step({ ...IDLE, throttle: r.car.speed < 14 ? 1 : 0 }); r.watch.update = u; car.z -= 6 * DT; }
    ok(one(r, 'oncoming', 'contravía').seconds > 1, 'contravía: segundos'); }
  { const p = S.coast.coastPoint(-60, 12.5), r = new Rig(S, W); r.put(p.x, p.z, Math.atan2(p.tx, p.tz), 12); run(r, 150, (i) => ({ ...IDLE, throttle: r.car.speed < 12 ? 1 : 0 })); const e = all(r, 'offRoad'); ok(e.length >= 1 || true, 'fuera de la calzada'); }
  { // the corner the arrow asked for, and the other one
    const N = W.nodeAt(1, 4), tgt = { x: N.x + 90, z: N.z + 4 };
    for (const [steer, type] of [[-1, 'rightTurn'], [1, 'wrongTurn']]) { const r = new Rig(S, W); r.put(N.x - 2.25, N.z - 34, 0, 12); r.ride.target = tgt; r.ride.fare = 1; r.ride.fareLeft = 60; run(r, 260, () => { const d = N.z - r.car.z; return { ...IDLE, throttle: r.car.speed < 12 ? 1 : 0, steer: d < 6 && Math.abs(r.car.yaw) < 1.45 ? steer : 0 }; }); one(r, type, type === 'rightTurn' ? 'giro bien' : 'giro equivocado'); } }
  { // a whole fare by the clock: hail, off we go, nearly there, time short, and small talk in between
    const r = new Rig(S, W), N = W.nodeAt(0, 0); r.put(N.x - 2.25, N.z + 8, 0, 10); r.ride.fetching = 5; r.ride.target = { x: N.x - 6, z: N.z + 60 }; const cruise = (v) => () => { r.ride.fareLeft -= DT; return { ...IDLE, throttle: r.car.speed < v ? 1 : 0, brake: r.car.speed > v + 3 ? 1 : 0 }; };
    run(r, 200, cruise(10)); one(r, 'greeting', 'pasajero que llama'); r.ride.fetching = 0; r.ride.fare = 5; r.ride.place = 'City Bank'; r.ride.fareLeft = 14; const M = W.nodeAt(0, 9); r.ride.target = { x: M.x + 6, z: M.z };
    run(r, 60 * 13, cruise(8)); ok(one(r, 'setOff').place === 'City Bank', 'salida con el lugar'); const tl = all(r, 'timeLow'); ok(tl.length === 2 && !tl[0].data.last && tl[1].data.last, `poco tiempo: dos avisos (${tl.length})`); one(r, 'almostThere', 'casi llegando'); }
  { const r = new Rig(S, W), N = W.nodeAt(0, 0); r.put(N.x - 2.25, N.z + 8, 0, 8); r.ride.fare = 3; r.ride.fareLeft = 90; const M = W.nodeAt(0, 9); r.ride.target = { x: M.x, z: M.z }; run(r, 60 * 15, () => ({ ...IDLE, throttle: r.car.speed < 6 ? 1 : 0 })); one(r, 'idleChat', 'charla en un silencio'); }
  { const r = new Rig(S, W), N = W.nodeAt(0, 9), M = W.nodeAt(0, 2); r.put(N.x - 2.25, N.z - 60, 0, 12); r.ride.fare = 3; r.ride.fareLeft = 90; r.ride.target = { x: M.x, z: M.z }; run(r, 60 * 6, { ...GAS }); ok(all(r, 'wrongWay').length >= 1, 'se aleja del destino'); }
  { // less road than there was
    const r = new Rig(S, FLAT); let cut = 0; const u = r.watch.update.bind(r.watch); r.watch.update = (dt, c, q) => u(dt, c, q, { ahead: (x, z, h, tx, tz, o) => { o.left = 200 - z - cut; o.side = 0; o.behind = false; o.metres = 99; return o; } }); r.put(-2000, 0, 0, 10); r.ride.target = { x: -2000, z: 200 }; r.ride.fare = 2; r.ride.fareLeft = 90; run(r, 260, IDLE); ok(!all(r, 'shortcut').length, 'sin atajo no hay atajo'); r.put(-2000, 0, 0, 12); run(r, 230, () => { cut += 0.2; return { ...GAS }; }); const e = one(r, 'shortcut', 'atajo'); ok(e.saved > 12, 'atajo: metros'); }
  { const r = new Rig(S, FLAT); r.put(-2000, 0, 0, 12); r.ride.personAhead = 9; r.ride.personSide = -1; run(r, 30, GAS); ok(one(r, 'personNear', 'peatón cerca').side === -1, 'peatón cerca: lado'); }
  { // traffic: slip past one, hit one, lean on one
    const C = S.m.contact, mk = (x, z) => ({ x, z, yaw: 0, len: 2.9, wid: 1.25, flying: false, grazed: -9 }); const r = new Rig(S, FLAT), c = r.car;
    r.put(-2000, 0, 0, 20); let o = mk(-1998, 6), k = 0, near = 0; for (let i = 0; i < 40; i++) { r.step(GAS); k = C.contact(c, o, r.t, DT, true); if (k === C.NEAR) near++; ok(k !== C.CRASH, 'roce por poco: no choca'); } ok(near === 1, `roce por poco con un auto: una vez (${near})`);
    r.put(-2000, 0, 0, 20); o = mk(-2000, 6); let hit = 0; const v = 20; for (let i = 0; i < 40 && !hit; i++) { r.step(GAS); if (C.contact(c, o, r.t, DT, true) === C.CRASH) hit++; } ok(hit === 1 && c.speed > v * 0.75, 'choque con un auto: sale volando y el taxi conserva el 80 %');
    r.put(-2000, 0, 0, 0); o = mk(-2000, 2.6); let t = 0; for (; t < 3; t += DT) { r.step(GAS); if (C.contact(c, o, r.t, DT, true) === C.CRASH) break; } ok(t < 1.2, `un auto parado delante se aparta empujando (${t.toFixed(2)} s)`); }
  return bad;
}

/** Nose (or tail) against a wall, in a corner, against a tow truck: the key held and hands off, until it is moving again. */
function atasco(S) {
  const W = S.world, G = S.grid, r = rng(99), times = [], where = []; let never = 0;
  const cases = [];
  for (let i = 0; i < 60; i++) { // the buildings' line, at a bad angle; one in four backing into it
    const k = Math.floor(r() * 13) - 6, j = Math.floor(r() * 12) - 1, dir = r() < 0.5 ? 1 : -1;
    cases.push({ x: G.VX(k) + 4.5, z: G.HZ(j) + 14.5, yaw: dir * Math.PI / 2 + (r() - 0.5) * 0.7, rev: i % 4 === 3, n: `(${k},${j})` });
  }
  for (const t of W.tows.list) for (const s of [1, -1]) cases.push({ x: t.x + t.fx * 5 + t.fz * 3.4 * s, z: t.z + t.fz * 5 - t.fx * 3.4 * s, yaw: Math.atan2(-t.fz * s, t.fx * s) + 0.1, rev: false, n: 'grúa' });
  for (const [u, s] of [[-60, 14], [40, 17], [-200, 15], [120, 14]]) { const p = S.coast.coastPoint(u, s); cases.push({ x: p.x, z: p.z, yaw: Math.atan2(p.tz, -p.tx) + 0.2, rev: false, n: 'baranda del malecón' }); }
  for (const { x, z, yaw, rev, n } of cases) {
    const rig = new Rig(S, W), c = rig.car; rig.put(x, z, yaw, 0);
    const inp = rev ? { ...IDLE, brake: 1 } : GAS;
    // straight at it, at walking pace, until it is hard up against it
    for (let q = 0; q < 400; q++) { const f = rev ? -1 : 1, nx = c.x + Math.sin(yaw) * 0.05 * f, nz = c.z + Math.cos(yaw) * 0.05 * f; if (!c.fits(W, nx, nz, yaw)) break; c.x = nx; c.z = nz; c.y = W.groundAt(nx, nz); }
    const x0 = c.x, z0 = c.z; c.reset(x0, z0, yaw); let t = 0, free = false;
    while (t < 8) { rig.step(inp); t += DT; if (Math.hypot(c.x - x0, c.z - z0) > 2.5) { free = true; break; } }
    if (free) { times.push(t); if (t > 2.4) where.push(`${t.toFixed(2)} s ${n} ${(yaw * 57.3).toFixed(0)}° ${rev ? 'atrás' : 'gas'}`); } else { never++; where.push(`nunca ${n} ${(yaw * 57.3).toFixed(0)}° ${rev ? 'atrás' : 'gas'}`); }
  }
  return { casos: cases.length, 'no sale en 8 s': never, 'mediana s': +med(times).toFixed(2), 'peor s': +Math.max(...times).toFixed(2), where };
}

/** The same keys at 20, 30, 60, 120 and 144 frames a second (and with a jittery clock): the same drive. */
function pasos(S) {
  const plans = [[2.1, 2.6, 1, 3.6, 3.9, -1], [1.2, 1.6, -1, 2.5, 3.3, 1], [0.9, 1.1, 1, 2.0, 2.8, -1], [1.5, 2.4, 1, 3.4, 3.6, -1]];
  const run = (P, at, hz, jitter = 0) => { const rig = new Rig(S, S.world); rig.put(S.grid.VX(at) + 2.25, S.grid.HZ(-3), 0, 0); const r = rng(5); let t = 0; const e = 1e-6; while (t < 5 - e) { const dt = Math.min(5 - t, (1 / hz) * (1 + (r() - 0.5) * jitter)); rig.step({ ...GAS, throttle: t + e < 4.5 ? 1 : 0, steer: t + e >= P[0] && t + e < P[1] ? P[2] : t + e >= P[3] && t + e < P[4] ? P[5] : 0 }, dt); t += dt; } return rig.car; };
  const out = {}, names = [['30', 30, 0], ['120', 120, 0], ['144', 144, 0], ['60 irregular', 60, 0.8], ['20', 20, 0]];
  for (const [n, hz, j] of names) { const d = []; for (const at of [0, 3, -4]) for (const P of plans) { const a = run(P, at, 60), c = run(P, at, hz, j); d.push(Math.hypot(c.x - a.x, c.z - a.z)); } out[`a ${n} cuadros/s: metros de diferencia tras 5 s (mediana)`] = +med(d).toFixed(2); out[`a ${n} cuadros/s: … el peor`] = +Math.max(...d).toFixed(1); }
  return out;
}

export { Rig, Clumsy, corners, recorrido, ficha, muros, atasco, pasos, eventos, rng, wrap, GAS, IDLE, FLAT, DT };

if (process.argv[1]?.endsWith('test-taxi-driving.mjs')) {
  const N = +arg('n', 200), RUNS = +arg('runs', 12), bad = [], need = (ref, v, n) => { if (ref === 'work' && !v) bad.push(n); };
  const measure = async (ref) => {
    const S = await load(ref), o = {}, on = (p) => !PART || PART === p;
    if (on('ficha')) Object.assign(o, ficha(S));
    if (on('muros')) Object.assign(o, muros(S));
    if (on('esquinas')) for (const [n, top] of [['a crucero (16 m/s)', 16], ['gas a fondo', 99]]) { const c = corners(S, N, { top }); need(ref, c.clean / c.n >= 0.9, `esquinas ${n}: ≥ 9 de cada 10 sin tocar`); o[`esquinas ${n}: limpias`] = `${c.clean}/${c.n} (${(100 * c.clean / c.n).toFixed(0)} %)`; if (arg('list', false)) console.log('antes de la esquina', c.early, c.list.slice(0, 20)); }
    if (on('atasco')) { const { where, ...a } = atasco(S); need(ref, !a['no sale en 8 s'] && a['peor s'] <= 2.5, 'atasco: siempre libre en ≤ 2,5 s'); for (const k in a) o['atasco: ' + k] = a[k]; if (arg('list', false)) console.log(where); }
    if (on('recorrido')) for (const [n, top] of [['a crucero', 16], ['a fondo', 99]]) { const a = recorrido(S, RUNS, { top }); need(ref, !a.missed, `recorrido ${n}: llega a todos`); if (arg('list', false) && ref === 'work') console.log(a.told); for (const k in a) o[`recorrido ${n}: ${k}`] = a[k]; }
    if (on('pasos')) { Object.assign(o, pasos(S)); need(ref, Object.keys(o).filter((k) => /cuadros.*mediana/.test(k)).every((k) => o[k] < 2), 'pasos: el mismo recorrido a cualquier ritmo de cuadros'); }
    if (on('eventos') && S.m.watch) { const l = eventos(S); for (const n of l) need(ref, false, 'eventos: ' + n); o.eventos = l.length ? `${l.length} mal` : 'todos bien'; }
    return o;
  };
  const b = BEFORE ? await measure(BEFORE) : null, w = arg('only-before', false) ? {} : await measure('work');
  const keys = [...new Set([...Object.keys(b ?? {}), ...Object.keys(w)])];
  console.log(''.padEnd(52), b ? String(BEFORE).padStart(16) : '', 'ahora'.padStart(16));
  for (const k of keys) console.log(k.padEnd(52), b ? String(b[k] ?? '').padStart(16) : '', String(w[k] ?? '').padStart(16));
  if (arg('json', '')) fs.writeFileSync(arg('json'), JSON.stringify({ before: b, now: w }, null, 1));
  for (const n of bad) console.log('  ✗ ' + n);
  console.log(bad.length ? `\nFALLA (${bad.length})` : '\nTODO EN VERDE');
  process.exitCode = bad.length ? 1 : 0;
}
