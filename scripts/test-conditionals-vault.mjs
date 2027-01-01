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
const names = ['wheel', 'bolt', 'bolt', 'bolt', 'bolt', 'leak', 'unseal', 'flood', 'submerged', 'black'];

for (const [q, draws, tris] of [['low', 55, 90000], ['medium', 90, 220000]]) { // budgets, along the whole film
  const page = await lab(`q=${q}&t=0`);
  const top = await page.evaluate(() => { let calls = 0, triangles = 0; for (const t of [0, 1, 2, 2.8, 3.3, 3.7, 4, 4.2, 4.4, 4.7]) { vault.still(t); const s = vault.stats(); calls = Math.max(calls, s.calls); triangles = Math.max(triangles, s.triangles); } return { calls, triangles }; });
  console.log(q, top); check(`${q} draws`, top.calls <= draws, top.calls); check(`${q} triangles`, top.triangles <= tris, top.triangles);
  const m = await gone(page); check(`${q} memory`, m.geometries === 0 && m.textures === 0, JSON.stringify(m)); await page.close();
}
{ // the long one, pressed twice, on the times of the plan
  const page = await lab('q=low'), r = await page.evaluate(async () => { const a = lab.open({}), b = vault.open({}); await a; return { same: a === b, cues, ms: performance.now() - t0 }; });
  check('double click is one film', r.same); check('cues in order', r.cues.map((c) => c[0]).filter((c) => c !== 'bolt').join() === names.filter((c) => c !== 'bolt').join() && r.cues.length === names.length, JSON.stringify(r.cues));
  check('cues near their time', r.cues.every(([, t, ms]) => ms >= t * 1000 - 5 && ms < t * 1000 + 700), JSON.stringify(r.cues)); check('length', r.ms >= 4890 && r.ms < 6400, r.ms);
  check('ends in total black', (await dark(page)) === 0, await dark(page));
  await page.evaluate(() => vault.reset()); await page.waitForTimeout(400); check('comes back to the closed door', (await dark(page)) > 90); await page.close();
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
