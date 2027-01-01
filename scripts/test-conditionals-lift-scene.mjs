#!/usr/bin/env node
/** Lift scene of the conditionals game: every value of every variable and a trip, no console or shader errors in any
 *  quality, draw and triangle limits, people big enough, states that look different, pick and labels, lost context,
 *  pause and a complete dispose.   NODE_PATH=$(npm root -g) node scripts/test-conditionals-lift-scene.mjs */
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const server = await createServer({ configFile: false, root: ROOT, logLevel: 'error', cacheDir: path.join(os.tmpdir(), 'lift-scene-vite'), server: { port: 0, hmr: false }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { entries: ['scripts/conditionals-lift-lab.html'], include: ['three'] } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const LIMIT = { low: [75, 120e3], medium: [120, 300e3] };
try {
  for (const q of ['low', 'medium']) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), bad = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|CONTEXT_LOST|Context Lost|loseContext/i.test(m.text())) bad.push(m.text().slice(0, 500)); });
    page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 500)));
    await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lift-lab.html?still&bare&q=${q}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
    const r = await page.evaluate(async () => {
      const { world, state, OPTIONS } = lab, out = { calls: 0, tris: 0, same: [] }, c = document.createElement('canvas'); c.width = 240; c.height = 135;
      const g = c.getContext('2d', { willReadFrequently: true });
      const start = { ...state.vars }, calm = { cable: 'free', power: 'off', lobby: 'low', doors: 'closed', tank: 'empty', brake: 'worn', cabin: 'dry' };
      const look = async () => { const s = await lab.still(0, 1); out.calls = Math.max(out.calls, s.calls); out.tris = Math.max(out.tris, s.triangles); world.setPaused(false); world.render(0); g.drawImage(world.renderer.domElement, 0, 0, 240, 135); return g.getImageData(0, 0, 240, 135).data; };
      world.setReducedMotion(true); // still picture: only the state changes it
      const FOCUS = { cable: 'brake', brake: 'brake', power: 'panel', lobby: 'bottom', doors: 'all', tank: 'tank', cabin: 'cabin' };
      for (const [k, list] of Object.entries(OPTIONS)) {
        world.setFocus(FOCUS[k], true); const seen = [];
        for (const v of list) { lab.set({ ...calm, ...(k === 'cabin' ? { doors: 'bottom' } : {}), [k]: v }, 0); seen.push([v, await look()]); }
        for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) { let n = 0; const a = seen[i][1], b = seen[j][1]; for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 40) n++; out.same.push([`${k}: ${seen[j][0]}/${seen[i][0]}`, +((n / (240 * 135)) * 100).toFixed(1)]); }
      }
      world.setReducedMotion(false); world.setFocus('all', true);
      for (const l of [0, 0.3, 0.7, 1]) { lab.set(start, 0, l, { sparks: 1, spill: 1, fill: 1, speed: 1, lever: 1 }); await look(); }
      out.names = Object.keys(world.objects).filter((n) => !world.project(n)); out.pick = [];
      for (const n of Object.keys(world.objects)) { world.highlight(n); world.react('hologram', n); world.react('success', n); await lab.still(1 / 30, 1); world.react('hologram', n, false); }
      for (const n of ['cabin', 'tank', 'panel', 'pump', 'sea', 'winch', 'lever', 'brake', 'exit']) { const p = world.project(n); if (!world.pick(p.x, p.y).includes(n)) out.pick.push(n); }
      world.highlight(null); for (const e of ['error', 'splash', 'flare', 'win']) world.react(e, e === 'error' ? 'brake' : undefined); await lab.still(1 / 30, 2);
      world.setPaused(true); world.render(0.1); out.idle = world.render(0.1) === false; world.setPaused(false);
      return out;
    });
    console.log(q, `${r.calls} draws, ${r.tris} triangles at most; least visible change: ${r.same.sort((a, b) => a[1] - b[1]).slice(0, 4).map((x) => x.join(' ') + '%').join(', ')}`);
    ok(r.calls <= LIMIT[q][0], `${q}: ${r.calls} draws`); ok(r.tris <= LIMIT[q][1], `${q}: ${r.tris} triangles`);
    ok(r.same.every((x) => x[1] >= 0.4), `states that look the same: ${JSON.stringify(r.same.filter((x) => x[1] < 0.4))}`);
    ok(!r.names.length, `no label for ${r.names}`); ok(!r.pick.length, `cannot be picked: ${r.pick}`); ok(r.idle, 'draws while paused');
    if (q === 'medium') {
      const tall = async (w, h, focus) => { await page.setViewportSize({ width: w, height: h }); return page.evaluate((f) => { const { world, THREE } = lab; lab.set({}, 0); world.resize({ width: innerWidth, height: innerHeight, ...(f === 'all' ? {} : { safe: { x: 0, y: 40, width: innerWidth, height: innerHeight - 96 } }) }); world.setFocus(f, true); world.render(0); const P = { bottom: [-4.75, world.level, 2.5], cabin: [0, 0, 0], top: [-5.6, 6, 2.7] }; const px = (v) => { const a = world.project(new THREE.Vector3(...v)), b = world.project(new THREE.Vector3(v[0], (v[1] < 5 && f !== 'cabin' ? 0 : v[1]) + 1.75, v[2])); return [a.y - b.y, a.y, a.x]; }; return f === 'all' ? [px(P.bottom), px(P.top)] : [px(P[f])]; }, focus); };
      const pc = await tall(1920, 1080, 'all'); console.log('1080p people', pc.map((p) => p[0].toFixed(0)).join(' / '), 'px; feet at', pc.map((p) => p[1].toFixed(0)).join(' / '));
      ok(pc.every((p) => p[0] >= 90), 'less than 90 px of each person above the water'); ok(pc.every((p) => p[1] < 1080 * 0.76), 'people under the interface');
      for (const f of ['bottom', 'cabin', 'top']) { const [p] = await tall(390, 440, f); console.log('phone', f, p[0].toFixed(0), 'px'); ok(p[0] >= 48 && p[2] > 0 && p[2] < 390, `phone ${f}: ${p}`); }
      await page.setViewportSize({ width: 480, height: 270 });
    }
    const end = await page.evaluate(async (q) => {
      const { world } = lab, gl = world.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context'), other = q === 'low' ? 'medium' : 'low', out = {};
      world.resize({ width: innerWidth, height: innerHeight });
      const swap = async () => { world.setQuality(other); await lab.still(0.016, 2); world.setQuality(q); await lab.still(0.016, 2); }; await swap(); const a = world.stats(); await swap(); const b = world.stats(); out.grown = b.geometries - a.geometries;
      world.dispose(); out.left = [world.renderer.info.memory.geometries, world.renderer.info.memory.textures]; out.after = world.render(0.016) === false; out.ext = !!ext;
      return out;
    }, q);
    ok(end.grown === 0, `changing quality leaves ${end.grown} geometries`); ok(end.left[0] === 0 && end.left[1] <= 1, `left after dispose: ${end.left}`); ok(end.after, 'draws after dispose');
    console.log(q, 'after dispose: geometries, textures =', end.left.join(', '));
    ok(!bad.length, [...new Set(bad)].join('\n')); await page.close();
  }
  { // the context is lost and comes back
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), bad = [];
    page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 500)));
    await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lift-lab.html?still&bare&q=low`); await page.waitForFunction(() => window.ready);
    const back = await page.evaluate(async () => { await lab.still(0.016, 1); const e = lab.world.renderer.getContext().getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise((r) => setTimeout(r, 200)); const off = lab.world.render(0.016) === false; e.restoreContext(); await new Promise((r) => setTimeout(r, 400)); return [off, lab.world.render(0.016)]; });
    ok(back[0] && back[1] && !bad.length, `context: ${back} ${bad}`); await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} checks passed`);
process.exit(fail ? 1 : 0);
