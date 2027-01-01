#!/usr/bin/env node
/** The Tidal Lock in 3D: every case played to its end and every accident that can happen, in `low` and `medium`, with no
 *  console or shader errors, inside the limits of draws and triangles, each accident with its own picture, and all of it
 *  gone when the reel goes back. Also pick, labels, impacts, less motion, pause, quality, lost context and dispose.
 *  Without arguments it runs every part, three at a time; with the name of a part, only that one.
 *    NODE_PATH=$(npm root -g) node scripts/test-conditionals-lock-scene.mjs [acts | life | low:crates | medium:maiden ...] */
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..');
const IDS = ['maiden', 'homecoming', 'crates', 'silent', 'high-water', 'one-breath'];
const PARTS = ['acts', 'life', ...IDS.flatMap((id) => [`low:${id}`, `medium:${id}`])];
const LIMIT = { low: [75, 120e3], medium: [120, 300e3] };
const part = process.argv[2];
if (!part) {
  const t0 = Date.now(), left = [...PARTS]; let bad = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (left.length) {
      const p = left.shift();
      const r = await new Promise((done) => { let out = ''; const c = spawn(process.execPath, [FILE, p], { cwd: ROOT }); c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (code) => done({ code, out })); });
      process.stdout.write(r.out); if (r.code) bad++;
    }
  }));
  console.log(`\n${PARTS.length} parts, ${bad} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
}
let checks = 0, failed = 0;
const ok = (yes, what) => { checks++; if (!yes) { failed++; console.log(`  FAIL ${part}: ${what}`); } };
const end = () => { console.log(`${failed ? 'BAD ' : 'ok  '} ${part}: ${checks - failed}/${checks}`); process.exit(failed ? 1 : 0); };

if (part === 'acts') { // the accidents as plain numbers
  const { createJiti } = await import('jiti'), jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
  const S = await jiti.import(path.join(ROOT, 'src/features/conditionals/modes/sequence/index.ts')), { actOf } = await jiti.import(path.join(ROOT, 'src/features/conditionals/scene-lock/acts.ts'));
  const met = new Set();
  for (const c of S.CASES) {
    const lock = S.createLock(c.plant, c.steps), seen = lock.explore([]);
    for (const f of seen.faults) {
      met.add(f.fault);
      const l = seen.nodes[f.node].lock, was = { water: l.water, inner: l.inner, outer: l.outer, held: l.held, vent: l.vent, step: f.move.step ?? null }, name = `${c.id} ${f.fault}`;
      let last = actOf(f.fault, 0, was), jump = 0;
      for (let t = 1 / 30; t < 14; t += 1 / 30) {
        const a = actOf(f.fault, t, was);
        for (const [k, v] of Object.entries(a)) if (typeof v === 'number' && !Number.isFinite(v)) ok(false, `${name}: ${k} is ${v}`);
        if (a.water < -0.01 || a.water > 5.3) ok(false, `${name}: water ${a.water}`);
        jump = Math.max(jump, Math.abs(a.water - last.water)); last = a;
      }
      const a = actOf(f.fault, 14, was), b = actOf(f.fault, 15, was);
      ok(jump < 0.16, `${name}: the water jumps ${jump.toFixed(2)}`);
      ok(Math.abs(a.water - b.water) < 0.01 && a.shake < 0.02 && Math.abs(a.burnt - b.burnt) < 0.01, `${name}: does not come to rest`);
    }
  }
  ok(met.size === 15, `accidents that can happen: ${met.size}, ${[...met]}`);
  end();
}

const { createServer } = await import('vite');
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
const server = await createServer({ configFile: false, root: ROOT, logLevel: 'error', cacheDir: path.join(os.tmpdir(), `lock-scene-${part.replace(':', '-')}`), server: { port: 0, hmr: false }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { entries: ['scripts/conditionals-lock-lab.html'], include: ['three'] } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(query, w = 480, h = 270) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }), bad = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|does not belong to this context|CONTEXT_LOST|Context Lost|loseContext/i.test(m.text())) bad.push(m.text().slice(0, 600)); });
  page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 600)));
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lock-lab.html?still&${query}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  return { page, bad };
}
try {
  if (part === 'life') {
    { // what can be touched, labels, less motion, pause, quality and dispose
      const { page, bad } = await open('q=medium&case=crates');
      const r = await page.evaluate(async () => {
        const { world } = lab, out = {}; await lab.still(0.016, 2);
        out.label = ['load', 'hook', 'inner', 'outer', 'bell', 'gauge', 'signal', 'fill', 'vent', 'pump', 'net'].filter((n) => !world.project(n)); out.pick = [];
        for (const n of ['load', 'inner', 'outer', 'bell', 'gauge', 'signal', 'fill', 'vent', 'pump']) { const p = world.project(n); if (!p.visible || !world.pick(p.x, p.y).includes(n)) out.pick.push(n); }
        out.none = world.pick(2, 268);
        for (const n of Object.keys(world.objects)) { world.highlight(n); world.react('select', n); world.react('success', n); await lab.still(1 / 30, 1); }
        world.highlight(null); for (const e of ['error', 'win']) world.react(e); await lab.still(1 / 30, 2);
        world.setPaused(true); world.render(0.1); out.idle = world.render(0.1) === false; world.setPaused(false);
        world.setReducedMotion(true); lab.play(lab.film(), 99, 8); await lab.still(0, 1); out.calm = world.since > 5;
        world.setReducedMotion(false); const swap = async () => { for (const q of ['low', 'medium']) { world.setQuality(q); await lab.still(0.016, 2); } }; await swap(); const a = world.stats(); await swap(); out.grown = world.stats().geometries - a.geometries;
        world.dispose(); out.left = [world.renderer.info.memory.geometries, world.renderer.info.memory.textures]; out.after = world.render(0.016) === false;
        return out;
      });
      ok(!r.label.length, `no label for ${r.label}`); ok(!r.pick.length, `cannot be picked: ${r.pick}`); ok(!r.none.length, `the floor is ${r.none}`); ok(r.idle, 'draws while paused'); ok(r.calm, 'with less motion the trip does not end');
      ok(r.grown === 0, `changing quality leaves ${r.grown} geometries`); ok(r.left[0] === 0 && r.left[1] <= 1, `left after dispose: ${r.left}`); ok(r.after, 'draws after dispose');
      ok(!bad.length, [...new Set(bad)].join('\n')); await page.close();
    }
    { // the context is lost and comes back
      const { page, bad } = await open('q=low&case=maiden');
      const back = await page.evaluate(async () => { await lab.still(0.016, 1); const e = lab.world.renderer.getContext().getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise((r) => setTimeout(r, 200)); const off = lab.world.render(0.016) === false; e.restoreContext(); await new Promise((r) => setTimeout(r, 400)); return [off, lab.world.render(0.016)]; });
      ok(back[0] && back[1] && !bad.length, `context: ${back} ${bad}`); await page.close();
    }
    for (const [name, w, h, least] of [['1080p', 1920, 1080, 90], ['phone', 390, 440, 40], ['phone on its side', 844, 390, 30]]) { // the two operators can be seen
      const { page } = await open('q=low&case=maiden', w, h);
      const size = await page.evaluate(async () => { await lab.still(0, 1); return [-5.15, 5.15].map((x) => { const a = lab.world.project({ x, y: 6.9, z: 0.95 }), b = lab.world.project({ x, y: 6.9 + 1.75 * 1.24, z: 0.95 }); return [a.y - b.y, a.visible && b.visible]; }); });
      console.log(`     operators, ${name}: ${size.map((s) => s[0].toFixed(0)).join(' / ')} px`);
      ok(size.every((s) => s[0] >= least && s[1]), `operators ${name}: ${JSON.stringify(size)}`); await page.close();
    }
  } else {
    const [q, id] = part.split(':'), { page, bad } = await open(`q=${q}&case=${id}`);
    const r = await page.evaluate(async () => {
      const { world, film, play, faults, hits, plant } = lab, W = 240, H = 135, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true }), out = { calls: 0, tris: 0, at: '', quiet: [], won: 0, back: 0 };
      const look = async (name) => { await world.loading; world.setPaused(false); world.render(0, 50); const s = world.stats(); if (s.calls > out.calls) out.at = name; out.calls = Math.max(out.calls, s.calls); out.tris = Math.max(out.tris, s.triangles); g.drawImage(world.renderer.domElement, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
      const apart = (a, b) => { let n = 0; for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 40) n++; return +((n / (W * H)) * 100).toFixed(1); };
      await world.loading; world.setReducedMotion(true);
      const start = () => { world.setPlant(plant); world.advance(6); }; start(); const first = await look('start');
      // the whole case, looked at in the middle of every beat and through the trip
      const good = film(), pictures = []; world.setReducedMotion(false); for (let t = 0; t < good.length; t += 1) { play(good, t + 0.6, 0, 0.9, 1 / 15); await look(`beat ${t}`); } play(good, 99, 0, 0.9, 1 / 15);
      for (const s of [1, 1.5, 2, 3]) { world.advance(s); await look('trip'); } out.won = world.since; world.setReducedMotion(true); pictures.push(['good', await look('end')]);
      for (const f of faults) {
        hits.length = 0; const reel = film(f); play(reel, 99, 0.6, 0.9, 1 / 15); await look(f); world.advance(5); pictures.push([f, await look(f)]);
        if (!hits.some((h) => Number.isFinite(h.x + h.y + h.z + h.fuerza))) out.quiet.push(f);
        start(); out.back = Math.max(out.back, apart(first, await look('start')));
      }
      out.same = pictures.flatMap(([n, a], i) => pictures.slice(0, i).map(([m, b]) => [`${m}/${n}`, apart(a, b)])).sort((a, b) => a[1] - b[1]); out.faults = faults;
      return out;
    });
    console.log(`     ${part}: ${r.faults.length} accidents; ${r.calls} draws (${r.at}), ${r.tris} triangles at most; closest pictures ${r.same.slice(0, 3).map((x) => x.join(' ') + '%').join(', ')}; after going back ${r.back}%`);
    ok(r.calls <= LIMIT[q][0], `${r.calls} draws in ${r.at}`); ok(r.tris <= LIMIT[q][1], `${r.tris} triangles`);
    ok(r.same.every((x) => x[1] >= 1), `accidents that look the same: ${JSON.stringify(r.same.filter((x) => x[1] < 1))}`);
    ok(r.back < 0.6, `something stays after going back: ${r.back}%`); ok(!r.quiet.length, `no impact for ${r.quiet}`); ok(r.won > 6, `the trip lasts ${r.won}`);
    ok(!bad.length, [...new Set(bad)].join('\n')); await page.close();
  }
} finally { await browser.close(); await server.close(); }
end();
