#!/usr/bin/env node
/** River scene of the conditionals game: the water of the CPU is the water of the shader (1 cm), no console or
 *  shader errors in any quality, draw and triangle limits, quality changes, lost context, pause and dispose.
 *  NODE_PATH=$(npm root -g) node scripts/test-conditionals-scene.mjs */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createServer } from 'vite';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };

// ---- numbers only
const W = await createJiti(import.meta.url).import(path.join(ROOT, 'src/features/conditionals/scene/waves.ts'));
for (let i = 0; i < 400; i++) {
  const x = Math.sin(i * 3.1) * 6, z = Math.sin(i * 1.7) * 17, t = i * 7.3, f = (i % 5) / 4, h = W.waveHeight(x, z, t, f), e = 1e-4;
  ok(Math.abs(h) <= W.WAVE_MAX, `height ${h} over the limit`);
  ok(Math.abs(W.waveHeight(x, z, t + W.WAVE_PERIOD, f) - h) < 1e-6, 'the clock has a seam');
  const n = W.waveNormal(x, z, t, f), sx = (W.waveHeight(x + e, z, t, f) - W.waveHeight(x - e, z, t, f)) / (2 * e), sz = (W.waveHeight(x, z + e, t, f) - W.waveHeight(x, z - e, t, f)) / (2 * e);
  ok(Math.abs(-n.x / n.y - sx) < 1e-3 && Math.abs(-n.z / n.y - sz) < 1e-3, `normal at ${x},${z}`);
}

const server = await createServer({ configFile: false, root: ROOT, logLevel: 'error', cacheDir: path.join(os.tmpdir(), 'river-scene-vite'), server: { port: 0, hmr: false }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { entries: ['scripts/conditionals-scene-lab.html'], include: ['three'] } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (query, size = { width: 480, height: 270 }) => {
  const page = await browser.newPage({ viewport: size }), bad = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|CONTEXT_LOST|Context Lost|loseContext/i.test(m.text())) bad.push(m.text().slice(0, 500)); });
  page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 500)));
  await page.goto(`${base}scripts/conditionals-scene-lab.html?still&bare&${query}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  return { page, bad };
};
try {
  // ---- the shader's water against the CPU's, point by point
  {
    const { page, bad } = await open('q=low');
    const worst = await page.evaluate(async () => {
      const THREE = lab.THREE, W = await import('/src/features/conditionals/scene/waves.ts'), N = 64, r = lab.world.renderer;
      let h = 0, s = 0;
      for (const [t, flow] of [[0, 0], [3.7, 1], [412.25, 0.35], [599.9, 1], [7201.5, 0.8]]) {
        const rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType });
        const m = new THREE.ShaderMaterial({ uniforms: { t: { value: W.waveTime(t) }, f: { value: flow } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `precision highp float; uniform float t,f; ${W.WAVE_GLSL} void main(){ vec2 g=floor(gl_FragCoord.xy); vec3 w=waveSample(-6.+g.x*12./${N - 1}., -17.+g.y*36./${N - 1}., t, f); gl_FragColor=vec4(w,1.); }` });
        const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q);
        r.setRenderTarget(rt); r.render(sc, new THREE.Camera());
        const px = new Float32Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(null);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, c = W.waveSample(-6 + i * 12 / (N - 1), -17 + j * 36 / (N - 1), t, flow); h = Math.max(h, Math.abs(px[o] - c[0])); s = Math.max(s, Math.abs(px[o + 1] - c[1]), Math.abs(px[o + 2] - c[2])); }
        rt.dispose(); m.dispose(); q.geometry.dispose();
      }
      return { h, s };
    });
    console.log(`water CPU vs GLSL: height ${(worst.h * 1000).toFixed(3)} mm, slope ${worst.s.toFixed(5)}`);
    ok(worst.h < 0.01, 'height differs more than 1 cm'); ok(worst.s < 0.01, 'slope differs');
    ok(!bad.length, bad.join('\n')); await page.close();
  }
  // ---- each quality, all the states and reactions
  const LIMIT = { low: [75, 120000], medium: [120, 300000], high: [120, 300000] };
  for (const q of ['low', 'medium', 'high']) {
    const { page, bad } = await open(`q=${q}`), seen = { calls: 0, triangles: 0 };
    const run = async (code) => { const s = await page.evaluate(`(async()=>{ await lab.world.loading; ${code}; return lab.still(1/30,1) })()`); seen.calls = Math.max(seen.calls, s.calls); seen.triangles = Math.max(seen.triangles, s.triangles); return s; };
    await run('');
    await run(`lab.world.setFlow(0,true); lab.world.setGate(1,true); lab.world.setCrank('fitted'); lab.world.setLevel(.5,true); lab.world.setState({bridge:'fallen',planks:'near',rope:'water'})`);
    await run(`lab.world.setState({planks:'net',raft:'net',rope:'hand'}); lab.world.react('success','raft'); lab.world.react('error','gate')`);
    await run(`lab.world.setState({planks:'raft',raft:'shore',rope:'guide'}); lab.world.react('flare','raft'); lab.world.react('win'); lab.world.highlight(['raft','gate'])`);
    await run(`for (const n of ['raft','bridge','rope','gate']) lab.world.react('hologram',n)`);
    const p = await page.evaluate(() => ['crank', 'gate', 'planks', 'rope', 'raft', 'net', 'door'].map((n) => [n, lab.world.project(n)]));
    for (const [n, v] of p) ok(v && v.visible && v.x > 0 && v.x < 480 && v.y > 0 && v.y < 214, `${q}: label ${n} is off the free strip ${JSON.stringify(v)}`);
    const hit = await page.evaluate(() => { const r = lab.world.project('raft'); return lab.world.pick(r.x, r.y)[0]; });
    ok(hit === 'raft' || hit === 'planks', `${q}: touching the raft gives ${hit}`);
    console.log(`${q}: at most ${seen.calls} draws, ${seen.triangles} triangles`);
    ok(seen.calls <= LIMIT[q][0] && seen.triangles <= LIMIT[q][1], `${q}: over the limit`);
    ok(!bad.length, `${q}: ${bad.join('\n')}`); await page.close();
  }
  // ---- life of the scene
  {
    const { page, bad } = await open('q=medium');
    const r = await page.evaluate(async () => {
      const w = lab.world, S = await import('/src/features/conditionals/scene/index.ts'), P = await import('/src/features/conditionals/physics/layout.ts'), out = {};
      await lab.still();
      const mem = () => ({ g: w.renderer.info.memory.geometries, t: w.renderer.info.memory.textures });
      const before = mem();
      for (let i = 0; i < 2; i++) { w.setQuality('low'); w.render(.02); w.setQuality('medium'); w.render(.02); }
      out.leak = [before, mem()];
      w.setPaused(true); w.render(.02); out.paused = w.render(.02); w.setPaused(false); out.running = w.render(.02);
      const rows = new Float32Array(P.BODIES * P.STRIDE); for (let i = 0; i < P.BODIES; i++) rows.set([1, 0.4, 2, 0, 0, 0, 1, 1], i * P.STRIDE);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); w.render(.02); out.hidden = w.render(.02); delete document.hidden; out.shown = w.render(.02);
      w.setReducedMotion(true); w.react('select', 'raft'); w.react('error', 'raft'); w.react('splash', { x: 1, z: 1 }); w.render(.05); out.calmCalls = w.stats().calls; w.setReducedMotion(false); w.render(.05); out.moveCalls = w.stats().calls;
      w.applyTransforms(rows); w.render(.02, 123.5); out.pose = [w.objects.raft.position.x, w.objects['plank-05'].position.z, w.time];
      for (let i = 0; i < 32; i++) w.render(.02); out.back = w.objects.raft.position.x;
      const g = new S.Governor(); for (let i = 0; i < 200; i++) g.frame(30); out.slow = g.scale; for (let i = 0; i < 6000; i++) g.frame(16.6); out.fast = g.scale;
      w.dispose(); out.after = mem(); out.dead = w.render(.02);
      return out;
    });
    console.log(JSON.stringify(r));
    ok(r.leak[1].g <= r.leak[0].g && r.leak[1].t <= r.leak[0].t, 'changing quality leaves memory behind');
    ok(r.hidden === false && r.shown === true, 'hidden tab'); ok(r.calmCalls < r.moveCalls, 'reduced motion keeps the particles');
    ok(r.paused === false && r.running === true, 'pause'); ok(r.pose[0] === 1 && r.pose[1] === 2 && r.pose[2] === 123.5, 'poses from outside'); ok(r.back < 0, 'back to the rest poses');
    ok(Math.abs(r.slow - 0.6) < 1e-6 && r.fast > 0.65, 'automatic resolution');
    ok(r.after.g === 0 && r.after.t === 0 && r.dead === false, 'dispose leaves memory'); ok(!bad.length, bad.join('\n'));
    await page.close();
  }
  { // three deletes what belonged to the old context and the browser warns about it: harmless, not counted here
    const { page, bad } = await open('q=low');
    const r = await page.evaluate(async () => {
      const w = lab.world, out = {}; await lab.still();
      const x = w.renderer.getContext().getExtension('WEBGL_lose_context');
      x.loseContext(); await new Promise((d) => setTimeout(d, 200)); out.lost = w.render(.02); x.restoreContext(); await new Promise((d) => setTimeout(d, 400)); out.restored = w.render(.02);
      const c = document.createElement('canvas'); c.width = 48; c.height = 27; c.getContext('2d').drawImage(document.getElementById('c'), 0, 0, 48, 27);
      out.light = c.getContext('2d').getImageData(0, 0, 48, 27).data.reduce((a, b) => a + b, 0) / (48 * 27 * 4);
      w.dispose(); return out;
    });
    console.log(JSON.stringify(r));
    ok(r.lost === false && r.restored === true && r.light > 80, 'lost context');
    const other = bad.filter((m) => !/does not belong to this context|too many errors/.test(m)); // the browser stops counting them at 256
    ok(!other.length, other.join('\n'));
    await page.close();
  }
  // ---- the whole action inside the free strip of each screen
  for (const [size, strip] of [[{ width: 1920, height: 1080 }, [0, 826]], [{ width: 390, height: 844 }, [84, 352]], [{ width: 844, height: 390 }, [0, 273]]]) {
    const { page, bad } = await open('q=low', size);
    const out = await page.evaluate(async () => {
      const P = await import('/src/features/conditionals/scene/layout.ts'), V = lab.THREE.Vector3, w = lab.world, pts = { gate: new V(0, 3, -16), netL: new V(-6.2, 1.4, 9), netR: new V(6.2, 1.4, 9), netMid: new V(0, 0.1, 9.5), door: new V(12.8, 1.4, -5.5) };
      for (const [side, g] of Object.entries(P.PEOPLE_SPOTS)) for (const [k, l] of Object.entries(g)) l.forEach((p, i) => { pts[`${side} ${k}${i} feet`] = new V(p[0], p[1], p[2]); pts[`${side} ${k}${i} head`] = new V(p[0], p[1] + 1.85, p[2]); });
      const ppm = w.project(new V(-8.1, 2.95, 0.1)), foot = w.project(new V(-8.1, 1.2, 0.1));
      return { person: Math.round(foot.y - ppm.y), out: Object.entries(pts).map(([n, v]) => [n, w.project(v)]).filter(([, p]) => p) };
    });
    console.log(`${size.width}x${size.height}: a person is ${out.person} px tall`);
    for (const [n, p] of out.out) ok(p.x >= 0 && p.x <= size.width && p.y >= strip[0] - 1 && p.y <= strip[1] + 1, `${size.width}x${size.height}: ${n} at ${Math.round(p.x)},${Math.round(p.y)}`);
    if (size.width < 900) for (const [name, bank] of [['near', 'near'], ['far', 'far'], ['raft', null], ['gate', null], ['crank', null], ['bridge', null], ['net', null], ['all', null]]) { // closer looks
      const r = await page.evaluate(async ([name, bank]) => {
        const P = await import('/src/features/conditionals/scene/layout.ts'), V = lab.THREE.Vector3, w = lab.world;
        const from = w.camera.position.clone(); w.setFocus(name); let t = 0, far = 0;
        for (; t < 1.5; t += 0.1) { const p = w.camera.position.clone(); w.render(0.1); const d = p.distanceTo(w.camera.position); if (d < 0.05 && t > 0.15) break; far = Math.max(far, d); }
        const list = bank ? Object.values(P.PEOPLE_SPOTS[bank]).flat() : [], people = list.map((p) => { const a = w.project(new V(p[0], p[1], p[2])), b = w.project(new V(p[0], p[1] + 1.75, p[2])); return { h: a.y - b.y, x: a.x, y0: b.y, y1: a.y }; });
        return { t, moved: from.distanceTo(w.camera.position), jump: far, people, label: bank || name === 'all' ? null : w.project(name) };
      }, [name, bank]);
      ok(r.t <= 0.75, `${size.width}: focus ${name} takes ${r.t}`); ok(r.moved > 1 && r.jump < r.moved * 0.7, `${size.width}: focus ${name} jumps`);
      for (const p of r.people) ok(p.h >= 48 && p.x > 0 && p.x < size.width && p.y0 >= strip[0] - 1 && p.y1 <= strip[1] + 1, `${size.width}: ${name} ${JSON.stringify(p)}`);
      if (r.label) ok(r.label.x > 0 && r.label.x < size.width && r.label.y > strip[0] && r.label.y < strip[1], `${size.width}: label ${name} ${JSON.stringify(r.label)}`);
      if (r.people.length) console.log(`  focus ${name}: people ${Math.round(Math.min(...r.people.map((p) => p.h)))}-${Math.round(Math.max(...r.people.map((p) => p.h)))} px`);
    }
    if (size.width < 900) { const cut = await page.evaluate(() => { const w = lab.world; w.setReducedMotion(true); w.setFocus('near'); const a = w.camera.position.clone(); w.render(0.05); return a.distanceTo(w.camera.position); }); ok(cut < 0.01, 'with less motion the lens travels'); }
    ok(!bad.length, bad.join('\n')); await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
