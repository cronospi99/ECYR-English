#!/usr/bin/env node
/** The Pressure Lift: puzzle (every state of every level) and movement, without a browser. npm run test:conditionals-lift */
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const { createRules, stateKey, KINDS, total } = await at('rules.ts');
const { LIFT, liftWhatIfs, balance } = await at('maps/lift.ts');
const P = await at('physics/lift/index.ts');
const { BODY, BODIES, STRIDE, LEVEL, LEVELS, TUNING } = P;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL', m); } };
const began = performance.now();
const text = (l) => KINDS.map((k) => k.repeat(l[k])).join('');
const C = (X, Y, Z) => ({ X, Y, Z });

/* ---------- 1. the puzzle ---------- */
const TARGET = { easy: { ways: 2, trips: [3, 5] }, medium: { ways: 3, trips: [7, 11] }, hard: { ways: 5, trips: [7, 13] } };
const LEVELS_TO_TEST = [['easy', 0], ['medium', 0], ['hard', 0], ['hard', 1], ['hard', 2]];
const without = (d, v, ids) => {
  const L = LIFT.difficulties[d];
  return createRules({ ...LIFT, difficulties: { ...LIFT.difficulties, [d]: { ...L, without: [...(L.without ?? []), ...ids] } } }, d, v);
};
const matters = new Map(), plans = [], all = [];
for (const [d, v] of LEVELS_TO_TEST) {
  const r = createRules(LIFT, d, v), name = d + v, states = r.states(), T = TARGET[d];
  all.push([name, r]);
  const refusals = new Set();
  for (const s of states) {
    ok(Number.isFinite(r.togo(s)), `${name} dead end ${stateKey(s)}`);
    if (r.isWon(s)) continue;
    const acts = r.offer(s), shown = [...acts, ...(r.canBoard(s) ? ['board'] : [])], useful = r.useful(s);
    ok(shown.length >= 2 && shown.length <= 4, `${name} ${shown.length} options at ${stateKey(s)}`);
    ok(shown.some((o) => useful.includes(o)), `${name} nothing useful at ${stateKey(s)}`);
    ok(shown.some((o) => !useful.includes(o)), `${name} no temptation at ${stateKey(s)}`);
    for (const w of liftWhatIfs(r, s)) ok(Number.isFinite(w.saves) && w.saves >= 0, `${name} what if ${w.id}`);
    if (!r.canBoard(s)) continue;
    const here = r.here(s);
    for (let X = 0; X <= here.X; X++) for (let Y = 0; Y <= here.Y; Y++) for (let Z = 0; Z <= here.Z; Z++) {
      const load = C(X, Y, Z), t = r.trip(s, load);
      refusals.add(t.kind);
      if (t.kind === 'ok') {
        const b = balance(s, load, r.def);
        ok(b.pull > 0 && b.pull <= b.limit, `${name} moves against the scales`);
        const near = C(r.def.people.X - t.state.far.X, r.def.people.Y - t.state.far.Y, r.def.people.Z - t.state.far.Z);
        ok(!r.def.lever || total(near) === 0 || near[r.def.lever] > 0, `${name} nobody at the lever`);
      } else if (t.kind === 'runaway') ok(t.cost === 1 && stateKey(t.state) === stateKey(s), `${name} runaway costs one tide only`);
      else ok(t.cost === 0, `${name} refusal ${t.kind} is free`);
    }
  }
  for (const k of ['level', 'too-heavy', 'runaway', ...(r.def.lever ? ['no-lever'] : [])]) ok(refusals.has(k), `${name} never shows ${k}`);
  // With an empty tank of 1 the lightest person balances it: going down fails as 'level', never as 'too-light'.
  ok(!refusals.has('too-light'), `${name} needs a sentence for too-light`);
  // The graph of what is really offered also leads everywhere to the goal.
  const key = stateKey, seen = new Map([[key(r.initial()), r.initial()]]), queue = [r.initial()], back = new Map();
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i];
    if (r.isWon(s)) continue;
    const o = r.offer(s);
    for (const m of r.moves(s)) if (m.load || o.includes(m.action)) {
      const k = key(m.to);
      if (!back.has(k)) back.set(k, []);
      back.get(k).push(key(s));
      if (!seen.has(k)) { seen.set(k, m.to); queue.push(m.to); }
    }
  }
  const good = new Set([...seen].filter(([, s]) => r.isWon(s)).map(([k]) => k)), todo = [...good];
  while (todo.length) for (const k of back.get(todo.pop()) ?? []) if (!good.has(k)) { good.add(k); todo.push(k); }
  ok(good.size === seen.size, `${name} offered options lead to a dead end`);
  // Every best solution: how many trips, and that it is not just one.
  const memo = new Map();
  const best = (s) => {
    if (r.isWon(s)) return new Set(['']);
    if (memo.has(key(s))) return memo.get(key(s));
    const out = new Set();
    for (const m of r.moves(s)) if (m.cost + r.togo(m.to) === r.togo(s)) for (const q of best(m.to)) if (out.size < 300) out.add((m.load ? text(m.load) + ' ' : '') + q);
    memo.set(key(s), out);
    return out;
  };
  const solutions = [...best(r.initial())], trips = new Set(solutions.map((q) => q.trim().split(' ').length));
  ok(solutions.length > 1, `${name} only one best solution`);
  for (const n of trips) ok(n >= T.trips[0] && n <= T.trips[1], `${name} ${n} trips`);
  ok(r.ways().length >= T.ways, `${name} ways ${r.ways().length}`);
  ok(r.togo(r.initial()) === r.optimum && r.route(r.initial()).reduce((n, m) => n + m.cost, 0) === r.optimum, `${name} route = optimum`);
  for (const a of LIFT.actions) {
    if (LIFT.difficulties[d].without?.includes(a.id)) continue;
    const x = without(d, v, [a.id]), dead = x.states().some((s) => x.togo(s) === Infinity);
    const why = x.optimum !== r.optimum ? 'optimum' : dead ? 'rescue' : null;
    if (why) matters.set(a.id, new Set([...(matters.get(a.id) ?? []), why]));
  }
  const costOf = new Map([[key(r.initial()), 0]]), buckets = [[r.initial()]], perWay = {};
  for (let c = 0; c < buckets.length; c++) for (const s of buckets[c] ?? []) {
    if (costOf.get(key(s)) < c) continue;
    if (r.isWon(s)) { perWay[r.wayOf(s)] ??= c; continue; }
    for (const m of r.moves(s)) { const n = c + m.cost; if (n < (costOf.get(key(m.to)) ?? Infinity)) { costOf.set(key(m.to), n); (buckets[n] ??= []).push(m.to); } }
  }
  if (d === 'hard') plans.push(Object.entries(perWay).filter(([, c]) => c === r.optimum).map(([w]) => w).sort().join());
  console.log(`${name}: ${states.length} states, optimum ${r.optimum}, trips ${[...trips].join('/')}, ways ${JSON.stringify(perWay)}, best loads ${solutions.length}${solutions.length === 300 ? '+' : ''}`);
  console.log(`   ${r.route(r.initial()).map((m) => m.action ?? text(m.load)).join(' > ')}`);
}
for (const id of ['free-cable', 'start-generator', 'drain-lobby', 'close-top', 'open-bottom', 'fill-full', 'tighten-brake', 'feed-pump-brake']) ok(matters.get(id)?.has('optimum'), `${id} does not change any optimum`);
for (const id of ['bail-cabin', 'winch-down']) ok(matters.get(id)?.has('rescue'), `${id} rescues nobody`);
ok(new Set(plans).size === 3, `Hard plans ${plans.join(' | ')}`);
console.log('pieces:', [...matters].map(([k, v]) => `${k}=${[...v].join('+')}`).join(', '), '\nneither:', LIFT.actions.map((a) => a.id).filter((a) => !matters.has(a)).join(', '));
{
  // Stumbles, one by one.
  const r = createRules(LIFT, 'hard', 0), s = r.initial(), put = (vars, side = 0, far = C(0, 0, 0)) => ({ ...s, vars: { ...s.vars, ...vars }, raftSide: side, far });
  const res = (st, a) => { const x = r.apply(st, a); return `${x.outcome}/${x.stumble}`; };
  ok(res(s, 'open-bottom') === 'both/both-doors', 'both doors');
  ok(res(put({ doors: 'closed' }), 'open-bottom') === 'flood/cabin-flood', 'cabin flood');
  ok(res(put({ doors: 'closed', lobby: 'low' }), 'open-bottom') === 'main/undefined', 'good opening');
  ok(res(put({ power: 'pump-light' }), 'feed-all') === 'main/fuse', 'fuse');
  const ready = { cable: 'free', power: 'pump-light', lobby: 'low', doors: 'bottom', tank: 'full' };
  ok(res(put(ready, 1, C(1, 0, 0)), 'winch-down') === 'stranded/stranded', 'stranded');
  ok(res(put(ready, 1, C(0, 1, 1)), 'winch-down') === 'main/undefined', 'winch by choice');
}

/* ---------- 2. the movement ---------- */
const make = (state, o = {}) => P.createLift({ state, watchdog: false, ...o });
const tick = () => new Promise((r) => setImmediate(r));
const same = (a, b, e = 1e-5) => a.every((v, i) => Math.abs(v - b[i]) <= e);
const resting = (ph, s) => { const c = P.canonicalPose(s), l = Float32Array.from(ph.levels()); l[LEVEL.speed] = 0; return same(ph.transforms(), c.transforms) && same(l, c.levels); };
const y = (ph, b) => ph.transforms()[b * STRIDE + 1];
const ROPE = y(make(all[0][1].initial()), BODY.cabin) + y(make(all[0][1].initial()), BODY.tank);
/** Runs to the end checking that nothing jumps and that the cable keeps its length. */
function run(ph, name, dt = 1 / 120, hurry = 1) {
  const before = Float32Array.from(ph.transforms()), lv = Float32Array.from(ph.levels());
  let t = 0, top = 0;
  while (ph.busy && t < 8) {
    ph.update(dt); t += dt;
    const a = ph.transforms(), l = ph.levels();
    for (let i = 0; i < BODIES; i++) {
      const o = i * STRIDE, m = Math.hypot(a[o] - before[o], a[o + 1] - before[o + 1], a[o + 2] - before[o + 2]);
      const q = Math.abs(a[o + 3] * before[o + 3] + a[o + 4] * before[o + 4] + a[o + 5] * before[o + 5] + a[o + 6] * before[o + 6]);
      top = Math.max(top, m / dt);
      if (!(m / dt < 11 * hurry)) ok(false, `${name} body ${i} jumps ${m.toFixed(3)} m at ${t.toFixed(2)}`);
      if (!(2 * Math.acos(Math.min(1, q)) < 0.35 * hurry)) ok(false, `${name} body ${i} turns at once at ${t.toFixed(2)}`);
    }
    for (let i = 0; i < LEVELS - 1; i++) if (!(Math.abs(l[i] - lv[i]) < 0.25 * hurry)) ok(false, `${name} level ${i} jumps ${Math.abs(l[i] - lv[i]).toFixed(2)} at ${t.toFixed(2)}`);
    if (!(Math.abs(a[1] + a[STRIDE + 1] - ROPE) < 0.2)) ok(false, `${name} the cable stretches`);
    if (!(a[1] > -0.15 && a[1] < P.FLOOR.deck + 0.15 && a.every(Number.isFinite))) ok(false, `${name} the cabin leaves its shaft (${a[1].toFixed(2)})`);
    before.set(a); lv.set(l);
  }
  pass++;
  return { t, top };
}
let played = 0, longest = 0, fastest = 0;
const done = new Set();
for (const [name, r] of all) for (const s of r.states()) for (const m of r.moves(s)) {
  const b = m.load ? balance(s, m.load, r.def) : null, id = `${Object.values(s.vars)}|${s.raftSide}|${m.action ?? `${b.cabin}/${b.limit}`}`;
  if (done.has(id)) continue;
  done.add(id);
  const ph = make(s), p = ph.playTo(m.to, m.load ? P.rideOf(s, m.load, r.def) : {});
  const { t, top } = run(ph, `${name} ${id}`);
  played++; longest = Math.max(longest, t); fastest = Math.max(fastest, top);
  ok(!ph.busy && resting(ph, m.to), `${name} ${id} does not end in its pose`);
  if (played % 40 === 0) ok((await p) === 'done', 'answers done');
  // Cut in the middle: straight to the same pose.
  const cut = make(s), q = cut.playTo(m.to, { weight: b?.cabin });
  for (let i = 0; i < 3 + (played % 50); i++) cut.update(1 / 60);
  cut.skip();
  ok(resting(cut, m.to), `${name} ${id} skip`);
  if (played % 40 === 0) await q;
}
ok(longest < 6.9, `longest event ${longest.toFixed(2)} s`);
console.log(`movement: ${played} different moves, longest ${longest.toFixed(2)} s, fastest body ${fastest.toFixed(1)} m/s`);

const [, hard] = all[2];
const ready = { ...hard.initial(), vars: { ...hard.initial().vars, cable: 'free', power: 'pump-light', lobby: 'low', doors: 'bottom', tank: 'full' } };
const above = { ...ready, raftSide: 1 };
for (const [s, n] of [[ready, 'down'], [above, 'up']]) for (const e of ['runaway', 'level', 'too-heavy', 'too-light', 'no-lever']) {
  const ph = make(s), kinds = [];
  ph.onImpact((i) => kinds.push(i.tipo));
  ph.play(e);
  let sparks = 0, move = 0;
  const y0 = y(ph, BODY.cabin), u = ph.update;
  ph.update = (dt) => { u(dt); sparks = Math.max(sparks, ph.levels()[LEVEL.sparks]); move = Math.max(move, Math.abs(y(ph, BODY.cabin) - y0)); };
  run(ph, `${e} ${n}`);
  ok(resting(ph, s), `${e} ${n} leaves everything as it was`);
  ok(e === 'runaway' ? sparks > 0.9 && move > 3 && kinds.includes('spark') : sparks === 0 && move < 0.06, `${e} ${n} sparks ${sparks.toFixed(2)} move ${move.toFixed(2)}`);
}
// No automatic picture looks past the hotel: from side to side there is a wall, above a frieze and below the floor.
{
  const { Shot, solveShot } = await at('scene/camera.ts'), { look, freeArea } = await at('scene-lift/camera.ts'), { CEILING, FLANK, SLAB } = await at('scene-lift/layout.ts');
  const THREE = await jiti.import('three'), places = { cabin: [0, 0, 0], panel: [-4.6, 2, -2.4], generator: [-7.5, 2.2, -1], pump: [6.5, 1.9, 0], sea: [6.9, 1.5, -1], cable: [-2, 7, 0], exit: [6.4, 7.9, -3], winch: [-9, 1, 0] };
  for (const [w, heights] of [[1024, [300, 354, 420, 600]], [1280, [380, 430, 540, 720]], [1366, [361, 433, 546, 768]], [1920, [520, 640, 790, 1080]], [390, [183, 264, 436, 620]], [844 * 0.49, [390]]]) for (const h of heights) for (const name of ['all', 'bottom', 'top', ...Object.keys(places)]) for (const y of name === 'cabin' ? [0, 3, 6] : [0]) {
    const f = { width: w, height: h }, c = places[name], s = solveShot({ ...f, safe: freeArea(f) }, look(name, f, () => c && new THREE.Vector3(c[0], c[1] + y, c[2])), new Shot());
    const ray = (i, j) => new THREE.Vector3(s.ox + (i * w * s.perPx) / 2, s.oy + (j * h * s.perPx) / 2, -1).applyQuaternion(s.quat), wall = (d) => s.pos.clone().addScaledVector(d, (d.x < 0 ? -SLAB.side - s.pos.x : SLAB.side - s.pos.x) / d.x);
    const open = [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]].filter(([i, j]) => { const d = ray(i, j), back = s.pos.z + (d.z * (-3.2 - s.pos.z)) / d.z, t = (back - s.pos.z) / d.z; return Math.abs(s.pos.x + d.x * t) > SLAB.side && wall(d).z > FLANK && (d.y > 0 || s.pos.y + d.y * ((SLAB.side - Math.abs(s.pos.x)) / Math.abs(d.x)) > 0); });
    const up = ray(0, 1), t = (4.75 - s.pos.z) / up.z;
    ok(!open.length && (s.pos.y + up.y * t < CEILING + 10.6), `${name} at ${Math.round(w)}x${h} looks past the hotel ${JSON.stringify(open)}`);
  }
}
// A ride is there to be watched: 4 to 5 seconds on the way, and neither the speed nor the push ever leap.
for (const [from, to, o, what] of [[ready, above, { weight: 5, force: 1 }, 'up, lively'], [ready, above, { weight: 3, force: 0 }, 'up, gentle'], [above, ready, { weight: 2, force: 0.5 }, 'down'], [above, ready, {}, 'by the winch']]) {
  const ph = make(from), at = [], dt = 1 / 60;
  ph.playTo(to, o);
  while (ph.busy) { at.push(y(ph, BODY.cabin)); ph.update(dt); }
  const v = at.slice(1).map((q, i) => (q - at[i]) / dt), a = v.slice(1).map((q, i) => (q - v[i]) / dt), most = (l) => Math.max(...l.map(Math.abs));
  const seconds = v.filter((q) => Math.abs(q) > 0.05).length * dt, jerk = most(a.slice(1).map((q, i) => q - a[i]));
  ok(seconds > 3.5 && seconds < 5.2 && most(v) < 2.6 && most(a) < 3 && jerk < 0.6, `${what}: ${seconds.toFixed(2)} s, ${most(v).toFixed(2)} m/s, ${most(a).toFixed(2)} m/s2, jerk ${jerk.toFixed(2)}`);
  console.log(`ride ${what}: ${(at.length * dt).toFixed(1)} s, ${seconds.toFixed(1)} s moving, at most ${most(v).toFixed(2)} m/s and ${most(a).toFixed(2)} m/s2`);
}
{
  // Same picture at the same moment with any frame rate, and twice the same.
  const shots = [30, 60, 144, 60].map((fps) => {
    const ph = make(ready), list = [];
    ph.playTo(above, { weight: 5, force: 1 });
    for (let i = 1; i <= fps; i++) { ph.update(1 / fps); if (i % (fps / 6) === 0) list.push(Float32Array.from(ph.transforms())); }
    return list;
  });
  for (const list of shots) ok(list.every((a, i) => same(a, shots[1][i], 2e-4)), 'depends on the frame rate');
  ok(shots[1].every((a, i) => same(a, shots[3][i], 0)), 'not deterministic');
  // Pause: nothing moves and nobody is answered; then it goes on without a jump.
  const ph = make(ready), p = ph.playTo(above);
  for (let i = 0; i < 40; i++) ph.update(1 / 60);
  ph.pause();
  const a = Float32Array.from(ph.transforms()), t = ph.time;
  for (let i = 0; i < 200; i++) ph.update(1 / 60);
  ok(ph.busy && ph.time === t && same(ph.transforms(), a, 0), 'pause');
  ph.resume(); ph.update(3);
  ok(Math.abs(ph.transforms()[1] - a[1]) < 0.2, 'jump after the pause');
  run(ph, 'after pause');
  ok((await p) === 'done' && resting(ph, above), 'ends after the pause');
  // A new order cuts the previous one; short limits are respected; dispose answers.
  const one = ph.playTo(ready), two = ph.playTo(above, { duracionMax: 0.3 });
  ok((await one) === 'skipped', 'cut by the next one');
  ok(run(ph, 'short', 1 / 240, TUNING.ride.slow / 0.3).t < 0.32, 'duracionMax'); await two;
  ok((await ph.playTo(ready, { duracionMax: 0 })) === 'skipped' && resting(ph, ready), 'without animation');
  ph.reverse(1, above); run(ph, 'reverse'); ok(resting(ph, above), 'reverse');
  const last = ph.playTo(ready); ph.dispose(); ok((await last) === 'skipped', 'dispose');
  ok((await ph.playTo(above)) === 'skipped', 'after dispose');
  // The clock ends it if nobody draws.
  const alone = P.createLift({ state: ready }), z = alone.playTo(above, { duracionMax: 0.1 });
  ok((await z) === 'skipped' && resting(alone, above), 'watchdog');
}
{
  // Impacts: never more than 12 a second, and the object is reused.
  const ph = make(ready), when = [], objects = new Set();
  ph.onImpact((i) => { when.push(ph.time); objects.add(i); ok(i.fuerza > 0 && i.fuerza <= 1 && Number.isFinite(i.x + i.y + i.z), 'impact'); });
  for (let k = 0; k < 30; k++) { ph.playTo(k % 2 ? ready : above, { duracionMax: 0.2 }); while (ph.busy) ph.update(1 / 60); await tick(); }
  const most = Math.max(...when.map((t) => when.filter((u) => u >= t && u < t + 1).length));
  ok(most <= TUNING.impacts.perSecond && objects.size === 1, `impacts ${most}/s`);
  // Time per frame on this machine.
  ph.applyState(ready); const t0 = performance.now(); let n = 0;
  for (let k = 0; k < 200; k++) { ph.playTo(k % 2 ? ready : above); while (ph.busy) { ph.update(1 / 60); n++; } }
  const ms = (performance.now() - t0) / n;
  ok(ms < 0.2, `${ms.toFixed(4)} ms per frame`);
  console.log(`impacts: at most ${most} a second; ${(ms * 1000).toFixed(1)} us per update on this machine`);
}

/* ---------- 3. the measures ---------- */
{
  const { CABIN, TANK, SHAFT, SEATS, PEOPLE, ROOM, FLOOR, DOOR, WHEEL } = P;
  ok(CABIN.x + CABIN.width / 2 < TANK.x - TANK.width / 2 && TANK.x + TANK.width / 2 < SHAFT.x1 && CABIN.x - CABIN.width / 2 > SHAFT.x0, 'cabin and tank fit side by side');
  ok(Math.abs(WHEEL.x - WHEEL.radius - CABIN.x) < 1e-9 && Math.abs(WHEEL.x + WHEEL.radius - TANK.x) < 1e-9, 'the cable falls straight');
  ok(FLOOR.deck + CABIN.hook < WHEEL.y - WHEEL.radius + 0.1 && FLOOR.deck + TANK.base + TANK.hook < WHEEL.y - 0.5, 'room under the wheel');
  ok(DOOR.leaf + DOOR.slide * 2 < CABIN.width + 0.6, 'doors slide beside the cabin');
  for (const spots of SEATS) for (const [i, a] of spots.entries()) {
    ok(Math.abs(a[0]) + 0.3 <= CABIN.width / 2 && Math.abs(a[1]) + 0.3 <= CABIN.depth / 2, 'seat inside');
    for (const b of spots.slice(i + 1)) ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 0.9, 'seats apart');
  }
  ok(SEATS.every((s, i) => s.length === i), 'SEATS[n]');
  for (const floor of ['lobby', 'deck']) {
    const spots = KINDS.flatMap((k) => PEOPLE[floor][k]);
    ok(spots.length === 6, 'six places');
    for (const [i, a] of spots.entries()) {
      ok(a[1] === FLOOR[floor] && a[0] > ROOM.x0 && a[0] < ROOM.x1 && a[2] > DOOR.z + 0.5 && a[2] < ROOM.z1, `${floor} place ${i}`);
      for (const b of spots.slice(i + 1)) ok(Math.hypot(a[0] - b[0], a[2] - b[2]) >= 0.9, `${floor} places ${i} too close`);
    }
  }
}
console.log(`conditionals lift: ${pass} passed, ${fail} failed, ${((performance.now() - began) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
