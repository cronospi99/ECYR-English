#!/usr/bin/env node
/** Checks the menu vault in a real browser (~1 min): budgets along the film, cues on the plan, black at the end,
 *  skipping, double click, less motion, lost context and giving all memory back.
 *  NODE_PATH=$(npm root -g) node scripts/test-conditionals-vault.mjs */
import { createRequire } from 'node:module';
import path from 'node:path';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
let ok = 0, bad = 0;
const check = (what, pass, info = '') => { if (pass) ok++; else { bad++; console.log('FAIL', what, info); } };
const server = await createServer({ root: path.resolve(import.meta.dirname, '..'), configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { include: ['three'], noDiscovery: true }, cacheDir: path.join(process.env.TMPDIR ?? '/tmp', 'vault-test-vite') });
await server.listen();
const base = server.resolvedUrls.local[0], browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
async function lab(query, size = { width: 480, height: 270 }) {
  const page = await browser.newPage({ viewport: size });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|does not belong to this context|Context Lost|CONTEXT_LOST/i.test(m.text())) problems.push(`${query}: ${m.text().slice(0, 500)}`); });
  page.on('pageerror', (e) => problems.push(`${query}: ${String(e.stack).slice(0, 500)}`));
  await page.goto(`${base}scripts/conditionals-vault-lab.html?bare&${query}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  return page;
}
const dark = async (page) => { const src = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`; return page.evaluate(async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data.reduce((m, v, k) => (k % 4 < 3 && v > m ? v : m), 0); }, src); };
const gone = (page) => page.evaluate(() => { const r = vault.renderer; vault.dispose(); vault.dispose(); return { ...r.info.memory }; });
const cues_ok = (c) => c.length === 10 && c.at(-1)[1] <= 3;
const names = ['wheel', 'bolt', 'bolt', 'bolt', 'bolt', 'leak', 'unseal', 'flood', 'submerged', 'black'];

{ // the gears: counted teeth, turned together, never one tooth inside another
  const page = await lab('q=low&t=0'), g = await page.evaluate(async () => { const G = await import('/src/features/conditionals/vault/gears.ts'), T = await import('/src/features/conditionals/vault/timeline.ts');
    const inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
    const put = (p, a, x = 0, y = 0) => p.map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a) + x, u * Math.sin(a) + v * Math.cos(a) + y]), mid = (p) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; }), hits = (a, b) => mid(a).filter((q) => inside(b, q)).length + mid(b).filter((q) => inside(a, q)).length;
    const { Z, REACH, LAY, MODULE } = G, end = G.wheelOf(G.END), sector = G.teeth(Z.sector, G.FIRST, -G.SECTOR_TEETH, G.radius(Z.sector) - 2.6 * MODULE); let clash = 0, racks = 0;
    const rack = G.rack(0.7), bar = (w, i) => put(rack.map(([x, y]) => [x - G.pulled(w, i), y]), G.BOLT_ANGLE[i]); let bars = 0;
    for (let n = 0; n <= 400; n++) { const w = (end * n) / 400; for (const k of [0, 1]) { const x = Math.cos(LAY[k]) * REACH, y = Math.sin(LAY[k]) * REACH, a = G.layOf(w, k); clash += hits(put(G.teeth(Z.hand), w), put(G.teeth(Z.lay), a, x, y)) + hits(put(G.teeth(Z.main), G.mainOf(w)), put(G.teeth(Z.back, G.LAY_KEY[k]), a, x, y)); }
      for (let i = 0; i < 4; i++) { racks += hits(put(sector, G.mainOf(w)), bar(w, i)); bars += hits(bar(w, i), bar(w, (i + 1) % 4)); } }
    const p = T.rest(), run = [T.LONG, T.SHORT].map((L) => { let back = 0, last = 0; for (let t = 0; t < 7; t += 0.005) { T.poseAt(t, L, p); if (t > L.bolts[0] / 2000 + 0.4 && t < L.bolts[3] / 1000) back = Math.min(back, p.wheel - last); last = p.wheel; } return { back, out: [0, 1, 2, 3].map((i) => { T.poseAt(L.bolts[i] / 1000 + 1e-4, L, p); return G.pulled(p.wheel, i) / G.TRAVEL; }) }; });
    return { clash, racks, bars, run }; });
  console.log('gears', JSON.stringify(g)); check('no tooth enters another gear', g.clash === 0, g.clash); check('no tooth enters a rack', g.racks === 0, g.racks); check('no rack crosses the next', g.bars === 0, g.bars); check('every bolt is fully out when its blow sounds', g.run.every((r) => r.out.every((x) => x > 0.999)), JSON.stringify(g.run)); check('the wheel never turns back once it gives', g.run.every((r) => r.back > -1e-6), JSON.stringify(g.run)); await page.close();
}
for (const [q, draws, tris] of [['low', 55, 90000], ['medium', 90, 220000]]) { // budgets, along the whole film
  const page = await lab(`q=${q}&t=0`);
  const top = await page.evaluate(() => { let calls = 0, triangles = 0; for (const t of [0, 1, 2, 3.2, 3.7, 4.3, 4.7, 4.95, 5.1, 5.4, 5.7, 6, 6.3]) { vault.still(t); const s = vault.stats(); calls = Math.max(calls, s.calls); triangles = Math.max(triangles, s.triangles); } return { calls, triangles }; });
  console.log(q, top); check(`${q} draws`, top.calls <= draws, top.calls); check(`${q} triangles`, top.triangles <= tris, top.triangles);
  const m = await gone(page); check(`${q} memory`, m.geometries === 0 && m.textures === 0, JSON.stringify(m)); await page.close();
}
{ // the long one, pressed twice, on the times of the plan
  const page = await lab('q=low'), r = await page.evaluate(async () => { const a = lab.open({}), b = vault.open({}); await a; return { same: a === b, cues, ms: performance.now() - t0 }; });
  check('double click is one film', r.same); check('cues in order', r.cues.map((c) => c[0]).filter((c) => c !== 'bolt').join() === names.filter((c) => c !== 'bolt').join() && r.cues.length === names.length, JSON.stringify(r.cues));
  check('cues near their time', r.cues.every(([, t, ms]) => ms >= t * 1000 - 5 && ms < t * 1000 + 700), JSON.stringify(r.cues)); check('length', r.ms >= 6910 && r.ms < 8600, r.ms);
  check('ends in total black', (await dark(page)) === 0, await dark(page));
  await page.evaluate(() => vault.reset()); await page.waitForTimeout(400); check('comes back to the closed door', (await dark(page)) > 90); await page.close();
}
{ // the short one, for whoever has seen it already
  const page = await lab('q=low'), ms = await page.evaluate(async () => { await lab.open({ quick: true }); return performance.now() - t0; });
  check('the short film stays under three seconds of plan', ms >= 2590 && ms < 4000 && cues_ok(await page.evaluate(() => cues)), ms); await page.close();
}
{ // a plan of its own, short; then cut halfway
  const page = await lab('q=low&x=1'), plan = { wheel: 100, spin: 500, bolts: [500, 700, 900, 1100], leak: 1100, unseal: 1300, flood: 1400, submerged: 1700, black: 2000, reveal: 2400 };
  const r = await page.evaluate(async (p) => { await lab.open({ plan: p }); return { cues, ms: performance.now() - t0 }; }, plan);
  check('follows the plan given', r.cues.length === 10 && Math.abs(r.cues[9][1] - 2) < 0.01 && r.ms >= 1990 && r.ms < 3400, JSON.stringify(r));
  const s = await page.evaluate(async () => { vault.reset(); const a = lab.open({}); await new Promise((f) => setTimeout(f, 1500)); const at = performance.now(); vault.skip(); vault.skip(); await a; return { ms: performance.now() - at, last: cues.at(-1)[0], n: cues.length }; });
  check('skips quickly to black', s.ms < 1000 && s.last === 'black' && s.n < 10 && (await dark(page)) === 0, JSON.stringify(s));
  const m = await page.evaluate(async () => { vault.reset(); const a = lab.open({ quick: true }); await new Promise((f) => setTimeout(f, 900)); const r = vault.renderer; vault.dispose(); await a; return { ...r.info.memory }; });
  check('thrown away in the middle of the film', m.geometries === 0 && m.textures === 0, JSON.stringify(m)); await page.close();
}
{ // less motion, then the context goes away while it opens
  const page = await lab('q=low&reduced'), r = await page.evaluate(async () => { await lab.open({}); return { cues, ms: performance.now() - t0 }; });
  check('less motion: wheel and fade only', r.cues.map((c) => c[0]).join() === 'wheel,black' && r.ms < 2200, JSON.stringify(r)); await page.close();
  const two = await lab('q=low'), l = await two.evaluate(async () => { const x = vault.renderer.getContext().getExtension('WEBGL_lose_context'), a = lab.open({}); await new Promise((f) => setTimeout(f, 700)); x.loseContext(); const at = performance.now(); await a; const ms = performance.now() - at; await new Promise((f) => setTimeout(f, 200)); x.restoreContext(); await new Promise((f) => setTimeout(f, 600)); vault.reset(); await new Promise((f) => setTimeout(f, 900)); return { ms, lost: vault.renderer.getContext().isContextLost() }; });
  check('a lost context never traps the player', l.ms < 1500 && !l.lost, JSON.stringify(l)); check('draws again after the context returns', (await dark(two)) > 90); await two.close();
}
check('console', !problems.length, '\n' + [...new Set(problems)].join('\n'));
console.log(`${ok} ok, ${bad} failed`);
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
