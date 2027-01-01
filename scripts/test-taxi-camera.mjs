/**
 * Taxi Rush: el auto siempre se ve. En cada lugar de la ciudad se deja al pasajero y se vuelve a arrancar,
 * y se cuenta qué parte del taxi queda a la vista (píxeles que cambian al quitarlo de la escena, contra los
 * que cambian sin nada delante). También que la cámara no dé tirones al acercarse y alejarse.
 *   node scripts/test-taxi-camera.mjs [--n 16] [--dir <build>] [--shots dir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5411), N = +arg('n', 16), SHOTS = arg('shots', '');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ok  ' : '  FALLA', m); };
const server = await serve(DIR, PORT), browser = await launch(), errors = [], ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort()); await ctx.addInitScript(() => { localStorage.setItem('da-world:quality', 'low'); localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })); });
const p = await ctx.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 300)));
await p.goto(`http://localhost:${PORT}/modules/da-world/taxi.html`); await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
await p.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 1; t.start(); }); await p.waitForFunction(() => window.__taxi().active && window.__taxi().street);
await p.evaluate(() => {
  const e = window.__engine, t = window.__taxi(); e.stop(); e.start = () => {}; e.post.setTransition(1); t.countdown = 0; t.checkLights = () => {}; t.tryPickup = () => {}; t.modal = null; t.settings.goal = t.shift.goal = 999; if (t.street) t.street.cars.length = 0; let el = 9;
  const cv = document.createElement('canvas'), W = (cv.width = 320), H = (cv.height = 180), c = cv.getContext('2d', { willReadFrequently: true });
  const take = () => { e.post.prepare(1 / 60); e.post.render(); c.drawImage(e.canvas, 0, 0, W, H); return c.getImageData(0, 0, W, H).data; };
  /** Share of the cab in sight, and how big it is on the screen: with it, without it, and alone. */
  window.__seen = () => {
    const car = t.model.root ?? t.model.group, hidden = [], scene = e.scene, a = take(); car.visible = false; const b = take(); car.visible = true;
    let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
    let top = car; while (top.parent && top.parent !== scene) top = top.parent;
    const keep = new Set(); for (let o = car; o; o = o.parent) keep.add(o); const inside = (o) => { for (let q = o; q; q = q.parent) if (q === car) return true; return false; };
    scene.traverse((o) => { if (o.visible && (o.isMesh || o.isPoints || o.isSprite) && !inside(o)) { hidden.push(o); o.visible = false; } });
    const x = take(); car.visible = false; const y = take(); car.visible = true; for (const o of hidden) o.visible = true;
    let m = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 24) m++;
    return { seen: n / Math.max(1, m), size: m / (W * H) };
  };
  const cam = e.camera.position, q = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: 0 }; window.__jerk = { v: 0, d: 0 };
  window.__go = (n) => { for (let i = 0; i < n; i++) { el += 1 / 60; for (const f of e.updates) f(1 / 60, el);
    const r = q, vx = (cam.x - r.x) * 60, vy = (cam.y - r.y) * 60, vz = (cam.z - r.z) * 60; if (r.on > 1) { window.__jerk.d = Math.max(window.__jerk.d, Math.hypot(vx - r.vx, vy - r.vy, vz - r.vz)); window.__jerk.v = Math.max(window.__jerk.v, Math.hypot(vx, vy, vz)); } r.on++; r.x = cam.x; r.y = cam.y; r.z = cam.z; r.vx = vx; r.vy = vy; r.vz = vz; } };
  window.__cut = () => { q.on = 0; window.__jerk = { v: 0, d: 0 }; };
});
const run = await p.evaluate(() => ({ n: window.__taxi().world.places.length })), rows = [];
for (let k = 0; k < Math.min(N, run.n); k++) {
  const i = Math.floor((k * run.n) / Math.min(N, run.n));
  for (const how of ['acera', 'puerta']) {
    // «acera»: like a player, along the street until it is near enough; «puerta»: right at the point, against the front
    const r = await p.evaluate(([i, how, side]) => {
      const e2 = () => { window.__engine.post.prepare(1 / 60); window.__engine.post.render(); }, t = window.__taxi(), w = t.world, pl = w.places[i], n = w.nearestNode(pl.x, pl.z); let x = pl.x, z = pl.z, yaw = 0;
      if (how === 'acera') { const d = Math.hypot(n.x - pl.x, n.z - pl.z) || 1, s = Math.min(1, 5.5 / d); x = pl.x + (n.x - pl.x) * s; z = pl.z + (n.z - pl.z) * s; yaw = (Math.abs(n.x - pl.x) > Math.abs(n.z - pl.z) ? 0 : Math.PI / 2) + (side ? Math.PI : 0); } else yaw = Math.atan2(n.x - pl.x, n.z - pl.z); // (its back to the house: the camera would be inside)
      t.passengers.push({ id: 8000 + i, x: x - 60, z, dest: i, clue: 'x', taker: 'me', look: 1 }); t.carrying = t.passengers.at(-1); t.destKnown = true; t.fareGiven = 60; t.fareTime = 40; t.model.boardPassengers([t.castOf(t.carrying)]); t.reactions.riding = true; t.car.reset(x, z, yaw); t.camYaw = yaw; t.camBoom = 1; t.camPos.set(x - Math.sin(yaw) * 7.5, 3.4, z - Math.cos(yaw) * 7.5); t.camLook.set(x, 1, z);
      if (t.carrying) t.deliver(); window.__cut(); window.__go(70); const still = window.__seen(), jerk = { ...window.__jerk }, boom = t.camBoom ?? 1; window.__cut(); t.hands.keys.add('w'); const on = []; const bad = []; if (still.seen < 0.5) { e2(); bad.push(['parado', still.seen, window.__engine.canvas.toDataURL('image/jpeg', 0.8)]); } for (let s = 0; s < 4; s++) { window.__go(24); const v = window.__seen().seen; on.push(v); if (v < 0.5) { e2(); bad.push([s, v, window.__engine.canvas.toDataURL('image/jpeg', 0.8)]); } } t.hands.keys.delete('w'); return { name: pl.name, still, jerk, go: { ...window.__jerk }, on, bad, boom };
    }, [i, how, k % 2]);
    rows.push({ how, ...r }); if (SHOTS) for (const [n, v, d] of r.bad) fs.writeFileSync(path.join(SHOTS, `cam-${k}-${how}-${n}-${(v * 100).toFixed(0)}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
    console.log(`     ${r.name.padEnd(24)} ${how.padEnd(7)} parado ${(r.still.seen * 100).toFixed(0).padStart(3)} % (cámara ${r.boom.toFixed(2)})  al arrancar ${r.on.map((v) => (v * 100).toFixed(0)).join(' ')} %  tirón ${r.jerk.d.toFixed(1)} / ${r.go.d.toFixed(1)} m/s por cuadro`);
  }
}
const st = rows.map((r) => r.still.seen), on = rows.flatMap((r) => r.on), low = (a, v) => a.filter((q) => q < v).length;
ok(!low(st.filter((_, i) => rows[i].how === 'acera'), 0.6), `parado junto a la acera el taxi se ve siempre (mínimo ${(Math.min(...rows.filter((r) => r.how === 'acera').map((r) => r.still.seen)) * 100).toFixed(0)} %)`);
// on the pavement, its middle 1.6 m from the front, the cab is under the shop's awning, and at a hotel or a hospital right
// under the porch: no camera sees through that. What is asked is that it is rare, and that the first metres solve it
const door = rows.filter((r) => r.how === 'puerta'); ok(low(door.map((r) => r.still.seen), 0.45) <= Math.ceil(door.length * 0.2) && !door.some((r) => r.on[1] < 0.5), `subido a la acera contra la fachada: ${low(door.map((r) => r.still.seen), 0.45)} de ${door.length} con menos del 45 % a la vista (bajo una marquesina), y todos se ven al avanzar`);
ok(low(on, 0.4) <= on.length * 0.03, `al volver a arrancar: ${low(on, 0.4)} de ${on.length} vistas con menos del 40 %`);
const J = (how) => Math.max(...rows.filter((r) => r.how === how).map((r) => r.go.d)); // (the first cut to the door is a jump of the test's own)
ok(J('acera') < 5 && J('puerta') < 10, `sin tirones al arrancar: la velocidad de la cámara cambia como mucho ${J('acera').toFixed(1)} m/s en un cuadro (saliendo de una puerta, ${J('puerta').toFixed(1)})`); ok(!errors.length, `errores ${errors.length} ${errors.slice(0, 2)}`);
console.log(`${pass} bien, ${fail} mal`); await browser.close(); server.close(); process.exitCode = fail ? 1 : 0;
