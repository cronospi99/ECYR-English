/* The lift played from start to finish through ui/liftAdapter.ts: Easy, Hard, the cabin that runs away, rewind,
   pause, quality, restart, party and goodbye.
   Needs `npx vite` running: LAB=http://localhost:5173 node scripts/test-conditionals-lift-play.mjs [easy|hard|rest] */
import { createRequire } from 'node:module'; import path from 'node:path';
const need = createRequire(import.meta.url);
let pw; try { pw = need('playwright'); await pw.chromium.launch().then((b) => b.close()); } catch { pw = need(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright')); }
const LAB = process.env.LAB || 'http://localhost:5173', only = process.argv[2];
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let passed = 0, failed = 0;
const ok = (what, yes, more = '') => { if (yes) passed++; else failed++; console.log(`  ${yes ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` — ${more}` : ''}`); };
async function open(query, viewport = { width: 320, height: 180 }) {
  const page = await browser.newPage({ viewport }), bad = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 400)));
  await page.goto(`${LAB}/scripts/conditionals-lift-play.html?${query}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 90000 }).catch(() => bad.push('did not start'));
  return { page, bad };
}
async function close(name, { page, bad }) {
  const end = await page.evaluate(() => { play.scene.dispose(); return { gone: play.probe.disposed, geometries: play.probe.stats().geometries, textures: play.probe.stats().textures, told: play.told }; });
  ok(`${name}: everybody always in their place`, !end.told.length, end.told.slice(0, 6).join(' | '));
  ok(`${name}: memory back to zero`, end.gone && !end.geometries && !end.textures, `${end.geometries} geometries, ${end.textures} textures`);
  ok(`${name}: clean console`, !bad.length, bad.slice(0, 3).join(' | '));
  await page.close();
}
for (const level of ['easy', 'hard']) {
  if (only && only !== level) continue;
  const g = await open(`level=${level}&thin=6`);
  const r = await g.page.evaluate(async () => { const log = await play.solve(); return { log, far: play.state.far, tides: play.state.tides, best: play.rules.optimum, impacts: play.impacts }; });
  console.log(`  ${level}: ${r.log.join(' > ')}`);
  ok(`${level}: everybody upstairs in the best number of tides`, r.tides === r.best, `${r.tides}/${r.best}`);
  ok(`${level}: it is heard`, Object.keys(r.impacts).length >= 3, JSON.stringify(r.impacts));
  await g.page.evaluate(() => { play.scene.celebrate(); play.frames(4); });
  ok(`${level}: the party looks upstairs`, await g.page.evaluate(() => play.probe.looking()) === 'top');
  await close(level, g);
}
if (!only || only === 'rest') {
  const g = await open('level=hard&thin=6');
  const r = await g.page.evaluate(async () => {
    const out = {};
    await play.ready();
    const before = JSON.stringify({ ...play.state, tides: 0 });
    await play.board({ X: 1, Y: 0, Z: 0 });
    out.run = await play.ride();
    out.same = JSON.stringify({ ...play.state, tides: 0 }) === before;
    // too heavy for the tank: it does not move and they stay inside
    const tank = play.state.vars.tank; play.state.vars.tank = 'half';
    await play.board({ X: 0, Y: 1, Z: 1 });
    out.heavy = await play.ride(); play.state.vars.tank = tank;
    out.rewind = await play.rewind(3);
    // paused in the middle of a ride: nothing moves
    await play.board(await play.ready());
    let stopped = true, seen = false;
    const r = await play.ride((y) => { if (seen || y < 2) return; seen = true; const a = play.probe.view.objects.cabin.position.y; play.scene.frame(0); play.scene.frame(0); stopped = play.probe.view.objects.cabin.position.y === a; });
    out.pause = seen && stopped; out.ride = r;
    // a tap during a ride ends it at once
    await play.board(await play.ready());
    // (one tap for the cabin, another for those who walk out)
    const t = await play.ride(() => play.scene.tap(5, 5));
    out.tap = t.seconds;
    for (const q of ['medium', 'low', 'high', 'medium']) { play.scene.setQuality(q); play.frames(2); }
    out.tier = play.probe.stats().tier;
    play.reduce(true);
    await play.board(await play.ready());
    out.calm = (await play.ride()).seconds;
    play.reduce(false);
    out.restart = await play.rewind(6); out.tides = play.state.tides;
    play.scene.resize(390, 440); play.frames(2); out.heads = play.scene.heads().length;
    return out;
  });
  ok('the cabin runs away with them inside and comes back', r.run.kind === 'runaway' && r.run.top > 2 && r.run.out === 0 && r.same, JSON.stringify(r.run));
  ok('too heavy: it stays, with them inside', r.heavy.kind === 'too-heavy' && r.heavy.top < 0.3, JSON.stringify(r.heavy));
  ok('rewind', r.rewind > 0.5 && r.rewind < 4, `${r.rewind} s`);
  ok('pause stops the cabin', r.pause);
  ok('taps end the ride', r.tap < 0.3, `${r.tap} s`);
  ok('less motion: no voyage', r.calm < 0.3, `${r.calm} s`);
  ok('quality changes', r.tier === 'medium');
  ok('back to an earlier state after all that', r.restart < 4, `${r.restart} s, ${r.tides} tides`);
  ok('medallions', r.heads === 6, r.heads);
  await close('rest', g);
}
await browser.close();
console.log(`lift play: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
