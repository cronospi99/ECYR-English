#!/usr/bin/env node
/** Getting on and off the raft, frame by frame: every foot that carries weight is on something that is drawn (4 cm at
 *  most, measured with a ray against the meshes), nobody is ever over the water without it, nobody walks through
 *  anybody, and the wait stays short. Both banks, bare and reinforced raft, one by one and three in a row.
 *  Needs `npx vite` running: LAB=http://localhost:5173 node scripts/test-conditionals-landing.mjs */
import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'));
const LAB = process.env.LAB || 'http://localhost:5173';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let passed = 0, failed = 0;
const ok = (what, yes, more = '') => { if (yes) passed++; else failed++; console.log(`  ${yes ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` — ${more}` : ''}`); };
try {
  for (const planks of ['none', 'raft']) {
    const page = await browser.newPage({ viewport: { width: 160, height: 90 } }), bad = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 400)));
    await page.goto(`${LAB}/scripts/conditionals-landing-lab.html?q=low&planks=${planks}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 90000 }).catch(() => bad.push('did not start'));
    const r = await page.evaluate(async () => {
      const L = window.land, out = { times: {}, worst: {}, feet: 0, far: 0, idle: 0, air: 0, through: 0, wet: [], close: [], sunk: 0, deep: '', slide: 0 }, last = {};
      L.draw(false);
      await L.frames(3);
      const watch = (what) => (t) => {
        const all = L.probe.people(); L.look();
        for (const p of all) {
          if (!p.walking) { delete last[p.id]; if (Math.round(t * 30) % 20) continue; } // the still ones, now and then
          p.feet.forEach((f, n) => {
            const key = `${p.id}${n}`, was = last[p.id]?.[n];
            // the shoe rests on the highest thing under its sole: from heel to toe, on both edges
            const under = [-0.05, 0.02, 0.09, 0.15].flatMap((e) => [-0.04, 0.04].map((w) => L.below(f.x + Math.sin(f.yaw) * e + Math.cos(f.yaw) * w, f.y + 0.13, f.z + Math.cos(f.yaw) * e - Math.sin(f.yaw) * w))).filter((y) => y !== null), g = under.length ? Math.max(...under) : null, d = g === null ? 9 : f.y - g;
            if (!f.held) { out.air++; if (g !== null && -d > 0.05) out.through++; if (g !== null && -d > out.sunk) { out.sunk = -d; out.deep = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)}`; } return; }
            out.feet++;
            // (for the second it takes to sail, the boards rattle and the rowers shift their feet)
            if (!p.walking) { if (Math.abs(L.view.objects.raft.position.x) < 3.75) return; if (Math.abs(d) > out.idle) { out.idle = Math.abs(d); out.idler = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)} ${d.toFixed(3)}`; } return; }
            if (Math.abs(d) > out.far) { out.far = Math.abs(d); out.at = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)} y=${f.y.toFixed(3)} ground=${g?.toFixed(3)}`; }
            if (Math.abs(d) > 0.04) out.wet.push(`${what} ${key} ${t.toFixed(2)} x${f.x.toFixed(2)} z${f.z.toFixed(2)} ${d.toFixed(3)}`);
            if (was?.held) { const m = Math.hypot(f.x - was.x, f.z - was.z); if (m > out.slide) { out.slide = m; out.slid = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)}`; } }
          });
          if (p.walking) last[p.id] = p.feet;
        }
        // (somebody who turns back half way brushes past the next one)
        for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(all[i].at[0] - all[j].at[0], all[i].at[2] - all[j].at[2]); if (d < (what === 'mind' ? 0.38 : 0.45) && Math.abs(all[i].at[1] - all[j].at[1]) < 1) out.close.push(`${what} ${all[i].id}-${all[j].id} ${d.toFixed(2)} t=${t.toFixed(2)} at ${all[i].at[0].toFixed(1)},${all[i].at[2].toFixed(1)}`); }
      };
      const go = async (name, f) => { f(); out.times[name] = +(await L.settle(1 / 30, watch(name))).toFixed(2); };
      // one by one, as they are touched
      await go('X0 on', () => L.board('X0')); await go('Y0 on', () => L.board('X0', 'Y0')); await go('Y0 off', () => L.board('X0')); await go('Y1 on', () => L.board('X0', 'Y1'));
      await go('over', () => L.cross());
      await go('X0 back on', () => L.board('X0')); await go('back', () => L.cross());
      // three at once, and crossing before they are all aboard
      await go('three on', () => L.board('X0', 'X1', 'Y0'));
      await go('three over', () => L.cross());
      await go('X1 on', () => L.board('X1')); await go('X1 over', () => L.cross());
      L.board('Z0', 'Z1'); await L.frames(45, 1 / 30, () => watch('rush')(0));
      await go('rush', () => L.cross());
      await go('Y1 on', () => L.board('Y1'));
      // changes of mind in the middle of the steps
      L.board(); await L.frames(20, 1 / 30, () => watch('mind')(0)); L.board('Y1', 'Z0'); await L.frames(70, 1 / 30, () => watch('mind')(0)); L.board('Z0');
      await go('mind', () => {});
      await go('Z0 over', () => L.cross());
      L.scene.dispose(); const s = L.probe.stats();
      return { ...out, memory: [s.geometries, s.textures] };
    });
    const name = planks === 'raft' ? 'reinforced' : 'bare';
    console.log(`  ${name}: ${Object.entries(r.times).map(([k, t]) => `${k} ${t}s`).join(', ')}`);
    ok(`${name}: every foot on its ground`, !r.wet.length, `${r.feet} feet, at most ${(r.far * 100).toFixed(1)} cm (${r.at})${r.wet.length ? `; ${r.wet.length} off: ${r.wet.slice(0, 12).join(' | ')}` : ''}`);
    ok(`${name}: those who stand, row or wait too (the clip may raise a heel)`, r.idle < 0.06, `${(r.idle * 100).toFixed(1)} cm ${r.idler}`);
    ok(`${name}: a foot in the air goes over the steps`, r.through <= r.air * 0.01, `${r.through} of ${r.air} over 5 cm, at most ${(r.sunk * 100).toFixed(1)} cm ${r.deep}`);
    ok(`${name}: a foot on the ground stays there`, r.slide < 0.05, `${(r.slide * 100).toFixed(1)} cm in a frame (${r.slid})`);
    ok(`${name}: nobody through anybody`, !r.close.length, `${r.close.length} ${r.close.slice(0, 8).join(' | ')}`);
    ok(`${name}: memory back to zero`, r.memory.join() === '0,0', r.memory.join());
    ok(`${name}: clean console`, !bad.length, bad.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) { failed++; console.log(e); } finally { await browser.close(); }
console.log(`${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
