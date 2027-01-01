#!/usr/bin/env node
/** Physics of the river map (Jolt and its fallback), without a browser: stability, floating, canonical
 *  poses, frame-rate independence, impacts, pause, memory and CPU per step. npm run test:conditionals-physics */
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const P = await jiti.import(path.join(ROOT, 'src/features/conditionals/physics/index.ts'));
const L = await jiti.import(path.join(ROOT, 'src/features/conditionals/physics/layout.ts'));
const { loadJolt } = await jiti.import(path.join(ROOT, 'src/features/conditionals/physics/loader.ts'));
const { createRules } = await jiti.import(path.join(ROOT, 'src/features/conditionals/rules.ts'));
const { RIVER } = await jiti.import(path.join(ROOT, 'src/features/conditionals/maps/river.ts'));
const wasm = path.join(ROOT, 'node_modules/jolt-physics/dist/jolt-physics.wasm.wasm');
const { BODY, BODIES, STRIDE, PLANKS, NODES, DURATION } = P;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL', m); } };
/** The very surface that the scene draws. */
const { waveHeight } = await jiti.import(path.join(ROOT, 'src/features/conditionals/scene/waves.ts'));
const water = (flow) => (x, z, t) => waveHeight(x, z, t, flow);
const S = (vars = {}, raftSide = 0) => ({ vars: { ...RIVER.start, ...vars }, raftSide });
const make = (o = {}) => P.createRiverPhysics({ heightAt: water(1), wasm, watchdog: false, ...o });
const tick = () => new Promise((r) => setImmediate(r));
/** Plays until the promise answers; returns the seconds shown. */
async function until(phys, promise, dt = 1 / 60, each) {
  let done = null, t = 0;
  promise.then((r) => { done = r; });
  await tick();
  while (!done && t < 20) { phys.update(dt); t += dt; each?.(phys, t); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); if (!phys.busy) await tick(); }
  return { t, done };
}
const rest = new Float32Array(BODIES * STRIDE), spot = new Float64Array(3);
/** Largest distance (m) and turn (rad) from the canonical pose; the raft is measured apart. */
function gap(phys, state, h, riders = []) {
  const a = phys.transforms(), s = L.physOf(state), t = phys.time;
  L.raftSpot(s, t, spot);
  L.raftPose(rest, spot, riders, t, h);
  const raftFlat = Math.hypot(a[0] - rest[0], a[2] - rest[2]), raftY = Math.abs(a[1] - rest[1]), raftYaw = Math.abs(L.yawOf(a, 0) - L.yawOf(rest, 0));
  rest.set(a.subarray(0, STRIDE));
  L.restPose(rest, s, t, h);
  let far = 0, turn = 0, seen = 0;
  for (let i = 1; i < BODIES; i++) {
    const o = i * STRIDE;
    if (a[o + 7] !== rest[o + 7]) seen++;
    far = Math.max(far, Math.hypot(a[o] - rest[o], a[o + 1] - rest[o + 1], a[o + 2] - rest[o + 2]));
    turn = Math.max(turn, 2 * Math.acos(Math.min(1, Math.abs(a[o + 3] * rest[o + 3] + a[o + 4] * rest[o + 4] + a[o + 5] * rest[o + 5] + a[o + 6] * rest[o + 6]))));
  }
  return { raftFlat, raftY, raftYaw, far, turn, seen };
}
const atHome = (g) => g.raftFlat < 0.03 && g.raftYaw < 0.03 && g.raftY < 0.08 && g.far < 0.02 && g.turn < 0.02 && g.seen === 0;
const show = (g) => JSON.stringify(g, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v));
/** Inside the river and its quays, and finite. */
function sane(a) {
  for (let i = 0; i < BODIES; i++) {
    const o = i * STRIDE;
    for (let k = 0; k < STRIDE; k++) if (!Number.isFinite(a[o + k])) return `NaN in ${i}`;
    if (Math.abs(a[o]) > 9 || a[o + 1] < -2.6 || a[o + 1] > 6 || a[o + 2] < -12 || a[o + 2] > 9.9) return `body ${i} at ${[a[o], a[o + 1], a[o + 2]].map((v) => v.toFixed(2))}`;
  }
  return '';
}

/** Mean water under the raft (whatever its yaw) to the height it should have with that load. */
function offWaterNow(a, t, h, load) {
  const yaw = L.yawOf(a, 0), c = Math.cos(yaw), s = Math.sin(yaw);
  let mean = 0;
  for (const x of L.PUSH) for (const z of L.PUSH_Z) mean += h(a[0] + x * c + z * s, a[2] - x * s + z * c, t) / 9;
  return a[1] - mean - P.TUNING.raft.freeboard + P.TUNING.raft.sink * load;
}
/** Half sides of a box seen from above, as two vectors. */
const sides = (a, i, [w, , d]) => {
  const o = i * STRIDE, x = a[o + 3], y = a[o + 4], z = a[o + 5], q = a[o + 6];
  return [[(1 - 2 * (y * y + z * z)) * w / 2, 2 * (x * z - q * y) * w / 2], [2 * (x * z + q * y) * d / 2, (1 - 2 * (x * x + y * y)) * d / 2]];
};
const reach = (s, nx, nz) => Math.abs(s[0][0] * nx + s[0][1] * nz) + Math.abs(s[1][0] * nx + s[1][1] * nz);
/** How deep (m, seen from above) a loose plank goes into the raft, and anything afloat into the quays. */
function crash(a, attached) {
  const r = sides(a, 0, P.RAFT_SIZE);
  let planks = 0, quay = Math.abs(a[0]) + reach(r, 1, 0) - 6, who = -1;
  for (let i = BODY.plank; i < BODY.ring; i++) {
    const o = i * STRIDE;
    if (!a[o + 7] || a[o + 1] > 0.5 || a[o + 1] < -0.6) continue;
    const p = sides(a, i, P.PLANK_SIZE);
    quay = Math.max(quay, Math.abs(a[o]) + reach(p, 1, 0) - 6);
    if (attached) continue;
    let least = Infinity;
    for (const [x, z] of [...r, ...p, ...p.map(([u, v]) => [-v, u])]) {
      const l = Math.hypot(x, z);
      if (l < 0.02) continue;
      least = Math.min(least, reach(r, x / l, z / l) + reach(p, x / l, z / l) - Math.abs((a[o] - a[0]) * x / l + (a[o + 2] - a[2]) * z / l));
    }
    if (least > planks) { planks = least; who = i; }
  }
  return { planks, quay, who };
}

/* ---------- 1. every event of both engines, 20 seeds ---------- */
const fallen = { bridge: 'fallen' };
const CASES = [
  ['bridge crossed, strong', S(), S({ ...fallen, rope: 'water', planks: 'net' })],
  ['bridge crossed, slow', S({ current: 'slow' }), S({ ...fallen, current: 'slow', rope: 'water', planks: 'floating' })],
  ['rope untied, strong', S(), S({ ...fallen, rope: 'hand', planks: 'net' })],
  ['rope untied, slow', S({ current: 'slow' }), S({ ...fallen, current: 'slow', rope: 'hand', planks: 'floating' })],
  ['bridge without planks', S({ planks: 'none' }), S({ ...fallen, rope: 'water', planks: 'none' })],
  ['bridge, planks in hand', S({ planks: 'hand' }), S({ ...fallen, rope: 'hand', planks: 'hand' })],
  ['rope recovered', S({ ...fallen, rope: 'water', planks: 'net' }), S({ ...fallen, rope: 'hand', planks: 'net' })],
  ['raft launched, strong', S(), S({ raft: 'net' })],
  ['raft launched with guide', S({ ...fallen, rope: 'guide', planks: 'raft' }), S({ ...fallen, rope: 'hand', planks: 'raft', raft: 'net' })],
  ['raft fetched', S({ raft: 'net' }), S()],
  ['planks from the net', S({ ...fallen, rope: 'hand', planks: 'net' }), S({ ...fallen, rope: 'hand', planks: 'hand' })],
  ['planks nearby', S({ ...fallen, current: 'slow', rope: 'hand', planks: 'floating' }), S({ ...fallen, current: 'slow', rope: 'hand', planks: 'hand' })],
  ['raft reinforced', S({ ...fallen, rope: 'hand', planks: 'hand' }), S({ ...fallen, rope: 'hand', planks: 'raft' })],
  ['raft lashed', S({ ...fallen, rope: 'hand', planks: 'hand' }), S({ ...fallen, rope: 'raft', planks: 'raft' })],
  ['raft untied', S({ ...fallen, rope: 'raft', planks: 'raft' }), S({ ...fallen, rope: 'hand', planks: 'hand' })],
  ['guide tied', S({ ...fallen, rope: 'hand', planks: 'none' }), S({ ...fallen, rope: 'guide', planks: 'none' })],
  ['guide untied', S({ ...fallen, rope: 'guide', planks: 'none' }), S({ ...fallen, rope: 'hand', planks: 'none' })],
  ['raft launched, planks in the net', S({ ...fallen, rope: 'hand', planks: 'net' }), S({ ...fallen, rope: 'hand', planks: 'net', raft: 'net' })],
  ['raft fetched, planks in the net', S({ ...fallen, rope: 'hand', planks: 'net', raft: 'net' }), S({ ...fallen, rope: 'hand', planks: 'net' })],
  ['bridge falls, raft in the net', S({ raft: 'net' }), S({ ...fallen, rope: 'water', planks: 'net', raft: 'net' })],
  ['rowing, planks nearby', S({ ...fallen, current: 'slow', rope: 'hand', planks: 'floating' }), S({ ...fallen, current: 'slow', rope: 'hand', planks: 'floating' }, 1)],
  ['crossing with guide', S({ ...fallen, current: 'slow', rope: 'guide', planks: 'raft' }), S({ ...fallen, current: 'slow', rope: 'guide', planks: 'raft' }, 1)],
  ['rowing back', S({ ...fallen, current: 'slow', rope: 'hand', planks: 'none' }, 1), S({ ...fallen, current: 'slow', rope: 'hand', planks: 'none' }, 0)],
];
const worst = {}, T_RAFT = (w) => w.jumps.raft?.[0] ?? 0;
for (const engine of ['jolt', 'kinematic']) {
  const w = (worst[engine] = { far: 0, raftFlat: 0, raftY: 0, wet: [0], intoPlanks: [0], intoQuay: [0], jumps: {} });
  for (const [name, from, to] of CASES) for (let seed = 1; seed <= 20; seed++) {
    const h = water(from.vars.current === 'strong' ? 1 : 0);
    const phys = await make({ engine, heightAt: h, seed, startTime: seed * 1.37 });
    ok(phys.engine === engine, `asked for ${engine}, got ${phys.engine}`);
    phys.applyState(from);
    for (let i = 0; i < 10; i++) phys.update(1 / 60);
    let bad = '', last = phys.transforms().slice(), jump = 0;
    const { t, done } = await until(phys, phys.playTo(to, { riders: 1 + (seed % 3) }), 1 / 60, (_, T) => {
      const a = phys.transforms();
      bad ||= sane(a);
      const moving = from.vars.raft !== to.vars.raft || from.raftSide !== to.raftSide;
      const load = from.raftSide !== to.raftSide && phys.busy ? 1 + (seed % 3) : 0, label = `${name} #${seed} ${T.toFixed(2)} s`;
      const wet = Math.abs(offWaterNow(a, phys.time, h, T < 0.25 || !phys.busy ? load / 2 : load));
      if (moving && wet > w.wet[0]) w.wet = [wet, label];
      const c = crash(a, from.vars.planks === 'raft' || to.vars.planks === 'raft' || to.vars.planks === 'hand');
      if (c.planks > w.intoPlanks[0]) w.intoPlanks = [c.planks, `${label}, body ${c.who}`];
      if (c.quay > w.intoQuay[0]) w.intoQuay = [c.quay, label];
      // Fastest thing on screen: a tug would show here as a leap from one frame to the next.
      for (let i = 0; i < BODIES; i++) for (let k = 0; k < 3; k++) {
        const v = (a[i * STRIDE + k] - last[i * STRIDE + k]) * 60;
        const kind = i >= BODY.rope ? 'rope' : i === BODY.ring ? 'ring' : i ? 'plank' : 'raft', d = Math.abs(v) / 60;
        if (a[i * STRIDE + 7] && d > (w.jumps[kind]?.[0] ?? 0)) w.jumps[kind] = [+d.toFixed(3), `${name}, body ${i}, #${seed}, ${T.toFixed(2)} s`];
        if (kind !== 'ring' && a[i * STRIDE + 7]) jump = Math.max(jump, kind === 'rope' ? d * 0.6 : d);
      }
      last = a.slice();
    });
    ok(done === 'done', `${engine} ${name} #${seed}: ended as ${done}`);
    ok(!bad, `${engine} ${name} #${seed}: ${bad}`);
    ok(jump < 0.5 && (T_RAFT(w) < 0.3), `${engine} ${name} #${seed}: jump of ${jump.toFixed(2)} m in one frame`);
    ok(t <= (from.raftSide !== to.raftSide ? 6.6 : 5), `${engine} ${name} lasts ${t.toFixed(2)} s`);
    phys.setRiders(0);
    for (let i = 0; i < 40; i++) phys.update(1 / 60);
    const g = gap(phys, to, h);
    ok(atHome(g), `${engine} ${name} #${seed}: ${show(g)}`);
    for (const k of ['far', 'raftFlat', 'raftY']) w[k] = Math.max(w[k], g[k]);
    phys.dispose();
  }
}

for (const [e, w] of Object.entries(worst)) {
  ok(w.wet[0] <= 0.15, `${e}: raft ${w.wet[0].toFixed(3)} m off the water while it travels, ${w.wet[1]}`);
  ok(w.intoPlanks[0] <= 0.1, `${e}: plank ${w.intoPlanks[0].toFixed(3)} m into the raft, ${w.intoPlanks[1]}`);
  ok(w.intoQuay[0] <= 0.05, `${e}: ${w.intoQuay[0].toFixed(3)} m into the quay, ${w.intoQuay[1]}`);
}
/* The measures, as anybody can import them: no engine and the same poses. */
for (const [name, , to] of CASES) {
  const a = L.canonicalPose(to, 0, 3, water(1));
  ok(a.length === BODIES * STRIDE && !sane(a), `canonicalPose ${name}: ${sane(a)}`);
  const c = crash(a, to.vars.planks === 'raft');
  ok(c.planks <= 0.02 && c.quay <= 0, `at rest, ${name}: ${JSON.stringify(c)}`);
}
ok(P.SEATS.every((s, n) => s.length === n && s.every(([x, z]) => Math.abs(x) <= 1.2 && Math.abs(z) <= 1.4)), 'seats on the deck');

/* ---------- 2. single events, their length, skip, haste, interruption ---------- */
for (const name of Object.keys(DURATION)) ok(DURATION[name] <= (name === 'bridgeFalls' || name === 'raftSwept' ? 2.5 : name === 'cross' ? 6.5 : 1.2), `${name} is too long`);
for (const engine of ['jolt', 'kinematic']) {
  const h = water(1);
  for (const at of [0, 0.02, 0.4, 1.3, 2.9]) {
    const phys = await make({ engine, heightAt: h });
    const to = CASES[0][2], p = phys.playTo(to);
    for (let t = 0; t < at; t += 1 / 60) phys.update(1 / 60);
    phys.skip();
    ok((await p) === 'skipped' && !phys.busy, `${engine}: skip at ${at}`);
    const g = gap(phys, to, h);
    ok(atHome(g), `${engine} skipped at ${at}: ${show(g)}`);
    phys.dispose();
  }
  for (const max of [0, 0.3, 1]) {
    const phys = await make({ engine, heightAt: h });
    const { t } = await until(phys, phys.playTo(CASES[0][2], { duracionMax: max }));
    ok(t <= max + 0.05, `${engine}: asked ${max} s, took ${t.toFixed(2)}`);
    for (let i = 0; i < 30; i++) phys.update(1 / 60);
    const g = gap(phys, CASES[0][2], h);
    ok(atHome(g), `${engine} in ${max} s: ${show(g)}`);
    phys.dispose();
  }
  // Another order arrives in the middle: the first one is answered and the second one wins.
  const phys = await make({ engine, heightAt: h });
  const first = phys.playTo(CASES[0][2]);
  for (let i = 0; i < 50; i++) phys.update(1 / 60);
  const second = phys.playTo(CASES[6][2]);
  ok((await first) === 'skipped', `${engine}: the interrupted one answers`);
  await until(phys, second);
  for (let i = 0; i < 30; i++) phys.update(1 / 60);
  ok(atHome(gap(phys, CASES[6][2], h)), `${engine}: interrupted chain ${show(gap(phys, CASES[6][2], h))}`);
  // Back in time, then an immediate jump.
  await until(phys, phys.reverse(1, CASES[0][2]), 1 / 60, () => ok(!sane(phys.transforms()), `${engine}: reverse ${sane(phys.transforms())}`));
  for (let i = 0; i < 30; i++) phys.update(1 / 60);
  ok(atHome(gap(phys, CASES[0][2], h)), `${engine}: reverse ends in its state ${show(gap(phys, CASES[0][2], h))}`);
  phys.applyState(S());
  phys.update(1 / 60);
  ok(atHome(gap(phys, S(), h)), `${engine}: applyState`);
  phys.dispose();
  ok(phys.busy === false, `${engine}: disposed`);
}

/* ---------- 3. a random walk through every rule, both engines ---------- */
for (const engine of ['jolt', 'kinematic']) for (const level of ['easy', 'medium', 'hard']) {
  const rules = createRules(RIVER, level);
  const phys = await make({ engine, heightAt: water(1), state: rules.initial() });
  let s = rules.initial(), seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) {
    const moves = rules.moves(s);
    if (!moves.length) { s = rules.initial(); phys.applyState(s, 0); continue; }
    s = moves[Math.floor(rnd() * moves.length)].to;
    const p = phys.playTo(s, { duracionMax: 0.6 });
    if (rnd() < 0.2) { phys.update(0.1); phys.skip(); }
    await until(phys, p, 1 / 30);
    for (let k = 0; k < 20; k++) phys.update(1 / 30);
    const g = gap(phys, s, water(1));
    ok(atHome(g), `${engine} ${level} step ${i}: ${show(g)}`);
  }
  phys.dispose();
}

/* ---------- 4. sixty seconds afloat with people getting on and off ---------- */
let offWater = 0, tilts = [];
for (const flow of [1, 0]) {
  const h = water(flow), phys = await make({ heightAt: h });
  const loads = [[], [[-0.75, -0.65]], [[-0.75, -0.65], [0.75, 0.65]], [[0.9, 0.9], [0.9, -0.9], [0.9, 0]]];
  for (let i = 0; i < 3600; i++) {
    const n = Math.floor(i / 300) % 4;
    if (i % 300 === 0) phys.setRiders(loads[n]);
    phys.update(1 / 60);
    const a = phys.transforms(), bad = sane(a);
    if (bad) { ok(false, `afloat: ${bad}`); break; }
    let mean = 0;
    for (const x of L.PUSH) for (const z of L.PUSH_Z) mean += h(a[0] + x, a[2] + z, phys.time) / 9;
    offWater = Math.max(offWater, Math.abs(a[1] - mean - P.TUNING.raft.freeboard + P.TUNING.raft.sink * loads[n].length * (i % 300 > 60 ? 1 : 0.5)));
    if (i % 300 === 299 && i < 1200) tilts.push((Math.asin(2 * (a[3] * a[4] + a[6] * a[5])) * 180) / Math.PI);
    ok(Math.hypot(a[0] + 3.9, a[2]) < 0.12, 'the raft stays at its mooring');
  }
  phys.dispose();
}
ok(offWater <= 0.08, `raft ${(offWater * 100).toFixed(1)} cm off the water`);

/* ---------- 5. same end at 60, 30 and 15 frames per second ---------- */
const ends = [];
for (const fps of [60, 30, 15]) {
  const phys = await make({ seed: 5 });
  let fed = 0;
  const go = async (p) => { let d = false; p.then(() => { d = true; }); await tick(); while (!d) { phys.update(1 / fps); fed += 1; if (!phys.busy) await tick(); } };
  await go(phys.playTo(CASES[0][2]));
  await go(phys.playTo({ ...CASES[0][2], vars: { ...CASES[0][2].vars, raft: 'net' } }));
  while (fed < 10 * fps) { phys.update(1 / fps); fed++; }
  phys.update(1e-7);
  ends.push({ fps, a: phys.transforms().slice(), t: phys.time });
  phys.dispose();
}
let apart = 0;
for (const e of ends.slice(1)) for (let i = 0; i < e.a.length; i++) apart = Math.max(apart, Math.abs(e.a[i] - ends[0].a[i]));
ok(apart < 0.002, `60/30/15 fps differ by ${apart} at t=${ends.map((e) => e.t.toFixed(4))}`);

const GUIDED = CASES.find((c) => c[0] === 'crossing with guide');
/* ---------- 6. impacts and pause ---------- */
const kinds = {}, busiest = {};
for (const engine of ['jolt', 'kinematic']) {
  const phys = await make({ engine }), when = [];
  let clock = 0, same = null, reused = true;
  kinds[engine] = {};
  const off = phys.onImpact((i) => {
    when.push(clock); reused &&= same === null || same === i; same = i;
    kinds[engine][i.tipo] = (kinds[engine][i.tipo] ?? 0) + 1;
    ok(i.fuerza > 0 && i.fuerza <= 1 && [i.x, i.y, i.z].every(Number.isFinite), `impact ${JSON.stringify(i)}`);
  });
  const each = () => { clock += 1 / 60; };
  await until(phys, phys.playTo(CASES[0][2]), 1 / 60, each);
  await until(phys, phys.playTo({ ...CASES[0][2], vars: { ...CASES[0][2].vars, raft: 'net' } }), 1 / 60, each);
  phys.applyState(GUIDED[1]);
  await until(phys, phys.playTo(GUIDED[2], { riders: 2 }), 1 / 60, each);
  busiest[engine] = Math.max(...when.map((t) => when.filter((x) => x >= t && x < t + 0.98).length));
  ok(busiest[engine] <= 12, `${engine}: ${busiest[engine]} impacts in one second`);
  ok(reused, 'the impact object is reused');
  for (const k of ['splash', 'wood', 'rope', 'net', 'dock']) ok(kinds[engine][k] > 0, `${engine}: no "${k}" impact`);
  off();
  phys.applyState(S());
  const p = phys.playTo(CASES[0][2]);
  for (let i = 0; i < 60; i++) phys.update(1 / 60);
  const before = phys.transforms().slice(), t0 = phys.time;
  phys.pause();
  for (let i = 0; i < 100; i++) phys.update(0.1);
  ok(phys.time === t0 && before.every((v, i) => v === phys.transforms()[i]), `${engine}: frozen while paused`);
  phys.resume();
  phys.update(30);
  let leap = 0;
  for (let i = 0; i < before.length; i++) if (i % STRIDE < 3) leap = Math.max(leap, Math.abs(phys.transforms()[i] - before[i]));
  ok(leap < 0.2 && phys.time - t0 < 0.02, `${engine}: jump of ${leap} m when it comes back`);
  phys.skip(); await p;
  phys.dispose();
}

/* ---------- 7. fallback when the wasm fails, memory, CPU ---------- */
const J = await loadJolt(wasm);
const freeNow = () => J.JoltInterface.prototype.sGetFreeMemory();
for (let i = 0; i < 3; i++) (await make()).dispose();
const free0 = freeNow();
for (let i = 0; i < 25; i++) { const phys = await make(); const p = phys.playTo(CASES[i % CASES.length][2]); for (let k = 0; k < 40; k++) phys.update(1 / 60); phys.dispose(); await p; }
const leaked = free0 - freeNow();
ok(leaked <= 4096, `${leaked} bytes of wasm memory lost after 25 games`);

function cost(phys, n) {
  const all = [];
  for (let i = 0; i < n; i++) { const t = performance.now(); phys.update(1 / 60); phys.transforms(); all.push(performance.now() - t); }
  return all;
}
const stats = (a) => { const b = [...a].sort((x, y) => x - y); return `mean ${(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3)} ms, p95 ${b[Math.floor(b.length * 0.95)].toFixed(3)} ms, max ${b.at(-1).toFixed(3)} ms`; };
const cpu = {};
for (const engine of ['jolt', 'kinematic']) {
  const phys = await make({ engine });
  cost(phys, 600);
  cpu[`${engine}, quiet river`] = cost(phys, 1200);
  let busy = [];
  for (let r = 0; r < 6; r++) { phys.applyState(S()); const p = phys.playTo(CASES[0][2]); const c = cost(phys, 215); if (r) busy = busy.concat(c); phys.skip(); await p; }
  cpu[`${engine}, bridge falling`] = busy;
  const mean = busy.reduce((s, v) => s + v, 0) / busy.length;
  ok(mean < 2, `${engine}: ${mean.toFixed(2)} ms per step`);
  phys.dispose();
}
const quiet = console.info; console.info = () => {};
const { createRiverPhysics } = await createJiti(import.meta.url, { moduleCache: false, fsCache: false }).import(path.join(ROOT, 'src/features/conditionals/physics/index.ts'));
const plan = await createRiverPhysics({ heightAt: water(1), wasm: '/does/not/exist.wasm', watchdog: false });
console.info = quiet;
ok(plan.engine === 'kinematic', 'without the wasm it goes on with the fallback');
await until(plan, plan.playTo(CASES[0][2]));
ok(atHome(gap(plan, CASES[0][2], water(1))), 'the fallback without wasm ends in place');
plan.dispose();

console.log("Worst distance to the canonical pose, and fastest frame (m) of each group:", JSON.stringify(worst, null, 1));
console.log(`Raft off the water: ${(offWater * 100).toFixed(1)} cm; roll with 0/1/2/3 people: ${tilts.map((t) => t.toFixed(1)).join(' / ')} degrees`);
console.log(`60/30/15 fps: ${apart} m apart; busiest second: ${JSON.stringify(busiest)}; impacts: ${JSON.stringify(kinds)}; wasm bytes lost: ${leaked}`);
console.log('CPU per step + read, measured on this server (not fps):');
for (const [k, v] of Object.entries(cpu)) console.log(`  ${k}: ${stats(v)}`);
console.log(`Bodies ${BODIES}, planks ${PLANKS}, rope points ${NODES}`);
console.log(`${pass} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
