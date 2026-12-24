/**
 * Referencia de jugabilidad de Da World y Taxi Rush: lo que ninguna optimización puede mover.
 * Vuelca colisionadores, alturas, rampas, semáforos, calles y zonas de recogida/entrega (conteo y
 * hash) y repite recorridos con las mismas entradas y el mismo azar (trayectoria, choques, saltos,
 * recogidas, entregas).
 *
 *   node scripts/ref-da-world.mjs --out ref.json [--dir <build>] [--quality medium] [--game taxi|walk]
 *   node scripts/ref-da-world.mjs --compare ref.json   (falla si algo cambió)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5405);
const quality = arg('quality', 'medium'), GAMES = arg('game', null) ? [arg('game')] : ['taxi', 'walk'];

const prelude = (q) => {
  const lcg = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  Math.random = lcg(20261224); window.__seed = (n) => { Math.random = lcg((n * 7919 + 13) % 2147483646 + 1); };
  try { localStorage.setItem('da-world:quality', q); } catch { /* */ }
  window.__hash = (list) => { let h = 2166136261; for (const v of list) { const s = typeof v === 'number' ? v.toFixed(3) : String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ 59, 16777619); } return (h >>> 0).toString(16); };
};

const taxi = () => {
  const t = window.__taxi(), e = window.__engine, w = t.world, H = window.__hash, out = {};
  const put = (name, list, f) => { out[name] = { n: list.length, hash: H(list.flatMap(f)) }; };
  // 1. what stops, lifts or launches the cab, metre by metre
  const road = [], height = [], ramp = [], top = [];
  let drivable = 0;
  for (let x = -260; x <= 380; x += 1) for (let z = -260; z <= 380; z += 1) {
    const d = w.drivable(x, z); if (d) drivable++; road.push(d ? 1 : 0); height.push(w.groundAt(x, z)); ramp.push(w.rampAt(x, z)); top.push(w.solidTop(x, z));
  }
  out.road = { n: drivable, hash: H(road) }; out.height = { n: height.filter((v) => v !== 0).length, hash: H(height) };
  out.ramp = { n: ramp.filter((v) => v > 0).length, hash: H(ramp) }; out.solids = { n: top.filter((v) => v > -1e6).length, hash: H(top) };
  put('places', w.places, (p) => [p.id, p.name, p.x, p.z]); put('lights', w.lights, (l) => [l.id, l.x, l.z, l.y]);
  put('nodes', w.nodes, (n) => [n.k, n.j, n.x, n.z]); put('walks', w.walks, (q) => [q.x0, q.x1, q.z0, q.z1]);
  put('passengers', t.passengers, (p) => [p.x ?? p.at?.x ?? 0, p.z ?? p.at?.z ?? 0, p.dest ?? 0]);
  // 2. the same drive twice as long as a real try: gas, turbo, drifts, brakes; then an autopilot that does fares
  const seen = {}, log = [], fares = [];
  t.reactions?.on?.('*', (r) => { seen[r.type] = (seen[r.type] || 0) + 1; });
  const raw = { pick: t.board, drop: t.deliver };
  t.board = function (...a) { fares.push('pick', this.car.x, this.car.z); return raw.pick.apply(this, a); };
  t.deliver = function (...a) { fares.push('drop', this.car.x, this.car.z); return raw.drop.apply(this, a); };
  t.ask = () => {}; t.governor.tick = () => {};
  let el = 5, hits = 0, inp = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  t.input = () => inp;
  const cu = t.car.update; t.car.update = function (...a) { const r = cu.apply(this, a); if (r.hit) hits++; return r; };
  // the look of things may not touch the dice of the street: each gets its own, frame by frame
  let f = 0;
  const die = (o, k, n) => { const g = o?.[k]; if (g) o[k] = function (...a) { window.__seed(f * 11 + n); const r = g.apply(this, a); window.__seed(f * 11 + n + 1); return r; }; };
  die(t.street, 'update', 1); die(t, 'trafficChaos', 3); die(t, 'tryPickup', 5); die(t, 'checkLights', 7);
  const go = (n, pilot) => { for (let i = 0; i < n; i++, f++) { window.__seed(f * 11); el += 1 / 60; t.countdown = 0; t.paused = false; inp = pilot(i); t.update(1 / 60, el); if (f % 15 === 0) log.push(t.car.x, t.car.z, t.car.y, t.car.yaw); } };
  go(60 * 60, (i) => ({ throttle: i % 400 < 340 ? 1 : 0, brake: i % 400 >= 372 ? 1 : 0, steer: Math.abs(Math.sin(i / 97)) > 0.72 ? Math.sign(Math.sin(i / 97)) : 0, handbrake: i % 610 > 560, boost: i % 700 > 420 }));
  out.drive = { hash: H(log), hits, end: [t.car.x, t.car.z, t.car.yaw].map((v) => +v.toFixed(3)), events: { ...seen } };
  // cars in the street at the end of it
  log.length = 0; hits = 0;
  go(60 * 100, () => {
    const c = t.car; let g = t.carrying ? w.places[t.carrying.dest] : t.nearestWaiting(); t.destKnown = true; if (t.carrying) t.fareTime = 99;
    if (!g) return { throttle: 0, brake: 1, steer: 0, handbrake: false, boost: false };
    const near = Math.hypot(g.x - c.x, g.z - c.z), p = near < 14 ? g : w.waypoint(c.x, c.z, c.yaw, g.x, g.z);
    let a = Math.atan2(p.x - c.x, p.z - c.z) - c.yaw; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    const top = near < 12 ? 3 : Math.abs(a) > 0.5 ? 7 : 16;
    return { throttle: c.speed < top ? 1 : 0, brake: c.speed > top + 3 ? 1 : 0, steer: a > 0.06 ? -1 : a < -0.06 ? 1 : 0, handbrake: false, boost: false };
  });
  const cars = t.street?.carPositions?.() ?? t.street?.cars ?? [];
  out.fares = { hash: H(log), hits, picks: fares.filter((v) => v === 'pick').length, drops: fares.filter((v) => v === 'drop').length, where: H(fares), events: { ...seen } };
  out.traffic = { n: cars.length, hash: H([...cars].flatMap((c) => [c.x ?? c.px ?? 0, c.z ?? c.pz ?? 0])) };
  return out;
};

const walk = () => {
  const w = window.__world, H = window.__hash, out = {}, b = w.player.body;
  const Dir = b.direction?.constructor ?? w.player.heldDirection.constructor;
  // 1. what stops a pedestrian: from every point of a grid, push four ways and see how far it lets go
  const crowd = b.crowd; b.crowd = null; // (the citizens stroll: only what is built counts)
  const ends = []; let moved = 0, n = 0;
  for (let x = 1; x < 78; x += 1.7) for (let z = 1; z < 78; z += 1.7) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    b.teleport(x, z); const d = new Dir(dx, dz), x0 = b.position.x, z0 = b.position.z;
    for (let i = 0; i < 60; i++) b.update(1 / 60, d, false);
    ends.push(b.position.x, b.position.z, b.position.y); n++; if (Math.hypot(b.position.x - x0, b.position.z - z0) > 1.5) moved++;
  }
  out.solids = { n, free: moved, hash: H(ends) };
  // 2. a long walk with the same keys (turns, jumps)
  b.teleport(w.npcs.npcs[0].x + 1.4, w.npcs.npcs[0].y + 2.2); const log = [], d = new Dir(0, 1);
  for (let i = 0; i < 60 * 180; i++) { const a = Math.floor(i / 260) * 2.1 + Math.sin(i / 90) * 0.5; d.set(Math.sin(a), Math.cos(a)); b.update(1 / 60, d, i % 420 === 0); if (i % 20 === 0) log.push(b.position.x, b.position.y, b.position.z); }
  out.walk = { hash: H(log), end: [b.position.x, b.position.z].map((v) => +v.toFixed(3)) };
  // 3. who stands where, and what they ask
  out.citizens = { n: w.npcs.npcs.length, hash: H(w.npcs.npcs.flatMap((p) => [p.name, JSON.stringify(p.quest ?? '')])) };
  out.trees = w.treesOnPavement(); b.crowd = crowd;
  return out;
};

// three.js names every object it makes with Math.random: one more mesh would shift the dice of the
// game itself. Its names get dice of their own, so what is compared is the play and nothing else.
let uuids = 0;
const server = await serve(DIR, PORT, (js) => js.replace(/Math\.random\(\)\*4294967295\|0/g, () => (uuids++, '(window.__uuid??=(()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647})())()*4294967295|0'))), res = {};
for (const g of GAMES) {
  const browser = await launch();
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); page.setDefaultTimeout(180000);
  await page.addInitScript(prelude, quality);
  await page.goto(`http://localhost:${PORT}/modules/da-world/${g === 'taxi' ? 'taxi' : 'index'}.html`);
  if (g === 'taxi') {
    await page.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
    await page.evaluate(() => { const t = window.__taxi(), e = window.__engine; t.closePreview(); t.settings.shift = 0; t.settings.goal = 20; e.start = () => {}; e.stop(); window.__seed(1); t.start(); });
    await page.waitForFunction(() => window.__taxi().active && window.__taxi().street);
  } else {
    await page.waitForFunction(() => window.__world);
    await page.evaluate(() => { const e = window.__engine; e.start = () => {}; e.stop(); window.__seed(1); });
  }
  await page.waitForTimeout(1500);
  res[g] = await page.evaluate(g === 'taxi' ? taxi : walk);
  await browser.close();
}
server.close();
if (!uuids) throw new Error('no encuentro generateUUID en el build: la referencia no sería fiable');
const out = arg('out', null), cmp = arg('compare', null);
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
if (!cmp) console.log(JSON.stringify(res, null, 1));
else {
  const ref = JSON.parse(fs.readFileSync(cmp, 'utf8')); let bad = 0;
  for (const g of GAMES) for (const k of Object.keys(ref[g])) { const same = JSON.stringify(ref[g][k]) === JSON.stringify(res[g][k]); if (!same) bad++; console.log(same ? 'igual   ' : 'DISTINTO', g, k, same ? JSON.stringify(ref[g][k]).slice(0, 110) : JSON.stringify(ref[g][k]) + ' -> ' + JSON.stringify(res[g][k])); }
  process.exitCode = bad ? 1 : 0;
}
