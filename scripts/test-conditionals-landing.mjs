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
          if (!p.walking) { delete last[p.id]; if (Math.round(t * 30) % (Math.abs(L.view.objects.raft.position.x) < 3.85 ? 5 : 20)) continue; } // the still ones, now and then
          p.feet.forEach((f, n) => {
            const key = `${p.id}${n}`, was = last[p.id]?.[n];
            // the shoe rests on the highest thing under its sole: from heel to toe, on both edges
            const under = [-0.05, 0.02, 0.09, 0.15].flatMap((e) => [-0.04, 0.04].map((w) => L.below(f.x + Math.sin(f.yaw) * e + Math.cos(f.yaw) * w, f.y + 0.13, f.z + Math.cos(f.yaw) * e - Math.sin(f.yaw) * w))).filter((y) => y !== null), g = under.length ? Math.max(...under) : null, d = g === null ? 9 : f.y - g;
            if (!f.held) { out.air++; if (g !== null && -d > 0.05) out.through++; if (g !== null && -d > out.sunk) { out.sunk = -d; out.deep = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)}`; } return; }
            out.feet++;
            if (!p.walking) { if (Math.abs(d) > out.idle) { out.idle = Math.abs(d); out.idler = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)} ${d.toFixed(3)}`; } return; }
            if (Math.abs(d) > out.far) { out.far = Math.abs(d); out.at = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)} z=${f.z.toFixed(2)} y=${f.y.toFixed(3)} ground=${g?.toFixed(3)}`; }
            if (Math.abs(d) > 0.04) out.wet.push(`${what} ${key} ${t.toFixed(2)} x${f.x.toFixed(2)} z${f.z.toFixed(2)} ${d.toFixed(3)}`);
            if (was?.held) { const m = Math.hypot(f.x - was.x, f.z - was.z); if (m > out.slide) { out.slide = m; out.slid = `${what} ${key} t=${t.toFixed(2)} x=${f.x.toFixed(2)}`; } }
          });
          if (p.walking) last[p.id] = p.feet;
        }
        // (somebody who turns back half way brushes past the next one)
        for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(all[i].at[0] - all[j].at[0], all[i].at[2] - all[j].at[2]); if (d < (what === 'mind' ? 0.38 : 0.45) && Math.abs(all[i].at[1] - all[j].at[1]) < 1) out.close.push(`${what} ${all[i].id}-${all[j].id} ${d.toFixed(2)} t=${t.toFixed(2)} at ${all[i].at[0].toFixed(1)},${all[i].at[2].toFixed(1)}`); }
      };
      // a crossing, watched: how the raft and the lens move, and the order of things
      const sail = async (name, hurry) => {
        const { view } = L, cam = view.camera, rows = [], dt = 1 / 30, folk = watch(name), x0 = view.objects.raft.position.x;
        L.cross();
        out.times[name] = +(await L.settle(dt, (t) => {
          folk(t);
          const r = view.objects.raft.position, p = L.probe.people();
          rows.push({ t, x: r.x, z: r.z, cam: cam.position.toArray(), turn: cam.quaternion.toArray(), zoom: cam.projectionMatrix.elements[5], ramps: [...view.gangways.down], voyage: L.scene.voyage(), walking: p.filter((q) => q.walking && q.where !== 'raft').length, aboard: p.filter((q) => q.where === 'raft').map((q) => ({ x: q.at[0] - r.x, z: q.at[2] - r.z })) });
        })).toFixed(2);
        const v = rows.slice(1).map((q, i) => (q.x - rows[i].x) / dt), a = v.slice(1).map((q, i) => (q - v[i]) / dt), most = (l) => Math.max(...l.map(Math.abs));
        const moving = v.filter((q) => Math.abs(q) > 0.1), go = v.findIndex((q) => Math.abs(q) > 0.1), there = rows.findIndex((q) => Math.abs(q.x + x0) < 0.05);
        const step = rows.slice(1).map((q, i) => Math.hypot(...q.cam.map((c, k) => c - rows[i].cam[k]))), jerk = step.slice(1).map((q, i) => q - step[i]);
        const turned = rows.slice(1).map((q, i) => 2 * Math.acos(Math.min(1, Math.abs(q.turn.reduce((s, c, k) => s + c * rows[i].turn[k], 0))))), zoomed = rows.slice(1).map((q, i) => Math.abs(q.zoom / rows[i].zoom - 1));
        (out.trips ??= []).push({ name, seconds: +(moving.length * dt).toFixed(2), speed: +most(v).toFixed(2), push: +most(a).toFixed(2), leap: +most(v.map((q) => q * dt)).toFixed(3), cam: +most(step).toFixed(3), camJerk: +most(jerk).toFixed(3), turned: +most(turned).toFixed(4), zoomed: +most(zoomed).toFixed(3),
          folded: rows[go].ramps.every((d) => d === 0), breath: +((go - rows.findIndex((q) => q.ramps.every((d) => d === 0))) * dt).toFixed(2), offEarly: rows.filter((q, i) => i < there && i > go && q.walking).length, openFirst: (rows.find((q, i) => i >= there && q.walking)?.ramps ?? [1]).some((d) => d === 1) });
      };
      const go = async (name, f) => { f(); out.times[name] = +(await L.settle(1 / 30, watch(name))).toFixed(2); };
      // one by one, as they are touched
      await go('X0 on', () => L.board('X0')); await go('Y0 on', () => L.board('X0', 'Y0')); await go('Y0 off', () => L.board('X0')); await go('Y1 on', () => L.board('X0', 'Y1'));
      await sail('over');
      await go('X0 back on', () => L.board('X0')); await sail('back');
      // three at once, and crossing before they are all aboard
      await go('three on', () => L.board('X0', 'X1', 'Y0'));
      await sail('three over');
      await go('X1 on', () => L.board('X1')); await go('X1 over', () => L.cross());
      L.board('Z0', 'Z1'); await L.frames(45, 1 / 30, () => watch('rush')(0));
      await sail('rush');
      await go('Y1 on', () => L.board('Y1'));
      // changes of mind in the middle of the steps
      L.board(); await L.frames(20, 1 / 30, () => watch('mind')(0)); L.board('Y1', 'Z0'); await L.frames(70, 1 / 30, () => watch('mind')(0)); L.board('Z0');
      await go('mind', () => {});
      await go('Z0 over', () => L.cross());
      // skipped at different moments: at once in its place, and everybody on their feet there
      out.skips = [];
      for (const wait of [0, 20, 60, 130]) {
        L.board('X0', 'Y0'); await L.frames(3); L.cross(); await L.frames(wait); const was = L.scene.voyage(); L.scene.finish(); await L.frames(2); await new Promise((f) => setTimeout(f)); await L.frames(20);
        const all = L.probe.people(); out.skips.push({ wait, was, busy: L.scene.busy(), x: +L.view.objects.raft.position.x.toFixed(2), side: L.state.raftSide, wrong: all.filter((p) => p.walking || p.where !== (L.state.raftSide && ['X0', 'Y0'].includes(p.id) ? 'far' : p.where)).length });
      }
      L.scene.dispose(); const s = L.probe.stats();
      return { ...out, memory: [s.geometries, s.textures] };
    });
    const name = planks === 'raft' ? 'reinforced' : 'bare';
    console.log(`  ${name}: ${Object.entries(r.times).map(([k, t]) => `${k} ${t}s`).join(', ')}`);
    ok(`${name}: every foot on its ground`, !r.wet.length, `${r.feet} feet, at most ${(r.far * 100).toFixed(1)} cm (${r.at})${r.wet.length ? `; ${r.wet.length} off: ${r.wet.slice(0, 12).join(' | ')}` : ''}`);
    for (const q of r.trips) {
      ok(`${name}, ${q.name}: a slow and even crossing`, q.seconds >= 5 && q.seconds <= 6.2 && q.speed < 2.4 && q.push < 3 && q.leap < 0.09, `${q.seconds} s moving, at most ${q.speed} m/s and ${q.push} m/s2`);
      ok(`${name}, ${q.name}: the lens goes along without leaps`, q.cam < 0.45 && q.camJerk < 0.09 && q.turned < 0.03 && q.zoomed < 0.04, `${q.cam} m a frame, changes of ${q.camJerk}, ${q.turned} rad, zoom ${q.zoomed}`);
      ok(`${name}, ${q.name}: gangway up, a breath, the trip, gangway down, people`, q.folded && q.breath >= 0.2 && !q.offEarly && q.openFirst, JSON.stringify([q.folded, q.breath, q.offEarly, q.openFirst]));
    }
    ok(`${name}: skipped, all is at once in its place`, r.skips.every((q) => q.was && !q.busy && Math.abs(q.x - (q.side ? 3.9 : -3.9)) < 0.1 && !q.wrong), JSON.stringify(r.skips));
    ok(`${name}: those who stand, row or wait too`, r.idle < 0.04, `${(r.idle * 100).toFixed(1)} cm ${r.idler}`);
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
