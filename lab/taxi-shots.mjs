/** Capturas de Taxi Rush: --skies a,b --q medium --view 1280x720 --touch --cams downtown,centre,... --signs --caption --dir build --tag x */
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, arg, launch, serve } from '../scripts/da-world-tools/lab.mjs';
const OUT = process.env.SHOTS || '/tmp/out'; fs.mkdirSync(OUT, { recursive: true });
const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5407), Q = arg('q', 'medium'), TAG = arg('tag', 'n');
const [W, H] = String(arg('view', '1280x720')).split('x').map(Number), TOUCH = !!arg('touch', false);
const CAMS = { downtown: [1, -3, 0], centre: [1, 2, Math.PI / 2], oldtown: [-3, 1, Math.PI / 2], suburbs: [2, 9, 0], coast: null };
const skies = String(arg('skies', 'rainy')).split(','), cams = String(arg('cams', 'downtown,centre,oldtown,coast')).split(',');
const server = await serve(DIR, PORT), browser = await launch();
for (const sky of skies) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: TOUCH, isMobile: TOUCH, deviceScaleFactor: 1 });
  await ctx.route((u) => u.hostname !== 'localhost' && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), (r) => r.abort());
  await ctx.addInitScript((q) => { localStorage.setItem('da-world:quality', q); let s = 20261224; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); }, Q);
  const p = await ctx.newPage(); p.setDefaultTimeout(240000); p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${PORT}/modules/da-world/taxi.html?sky=${sky}`);
  await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
  if (arg('menu', false)) { await p.waitForTimeout(3000); await p.screenshot({ path: `${OUT}/${TAG}-${sky}-menu.png` }); }
  await p.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 0; t.settings.goal = 5; const e = window.__engine; e.start = () => {}; e.stop(); t.start(); });
  await p.waitForFunction(() => window.__taxi().active && window.__taxi().street);
  await p.waitForFunction(() => { const w = window.__taxi().walkers; return !('crowd' in w) || w.boxes || w.crowd?.blob; }).catch(() => {});
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const e = window.__engine; let el = 9; window.__draw = () => { e.post.prepare(1 / 30); e.post.render(1 / 30); }; window.__go = (n) => { const t = window.__taxi(); for (let i = 0; i < n; i++) { el += 1 / 30; t.countdown = 0; t.update(1 / 30, el); } }; const t = window.__taxi(); t.input = () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }); t.ask = () => {}; t.checkLights = () => {}; if (t.governor) t.governor.tick = () => {}; e.post.setTransition?.(1); window.__home = { x: t.car.x, z: t.car.z, yaw: t.car.yaw }; });
  for (const cam of cams) {
    await p.evaluate(async (c) => { const t = window.__taxi(), a = c ? { x: 4 + 22 * c[0] + 4.5 + (Math.abs(Math.sin(c[2])) < 0.5 ? -2.2 : -8), z: 17 + 20 * c[1] + 4.5 + (Math.abs(Math.sin(c[2])) < 0.5 ? -9 : 2.2), yaw: c[2] } : window.__home; t.car.reset(a.x, a.z, a.yaw); t.car.vx = t.car.vz = 0; const gy = t.world.groundAt(a.x, a.z); t.camPos.set(a.x - Math.sin(a.yaw) * 8, gy + 4, a.z - Math.cos(a.yaw) * 8); t.camGround = gy; window.__go(60); for (let i = 0; i < 5; i++) { window.__draw(); window.__go(1); } await new Promise((r) => setTimeout(r, 1500)); window.__go(4); window.__draw(); }, CAMS[cam]);
    if (arg('caption', false)) {
      const r = await p.evaluate(() => { const t = window.__taxi(); t.caption.show('Watch out! That was really close, please slow down a little!', '¡Cuidado! Eso estuvo muy cerca, ¡baje un poco la velocidad, por favor!', 'rider', 9, 1); t.arrow.visible = true; window.__go(3); window.__draw(); const q = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; const V = t.arrow.position.clone().project(window.__engine.camera); return { arrow3d: [Math.round((V.x + 1) / 2 * innerWidth), Math.round((1 - V.y) / 2 * innerHeight)], frase: q('.tx-bubble'), combo: q('#txCombo'), gps: q('#txGps'), tl: q('#txTl'), strip: q('.tx-strip'), speed: q('.tx-speed'), home: q('.tx-home'), pads: [...document.querySelectorAll('.tx-pad')].map((e) => { const b = e.getBoundingClientRect(); return [e.className, b.left, b.top, b.right, b.bottom].map((v) => (v.toFixed ? Math.round(v) : v)); }), col: t.caption.column, floor: t.caption.floor }; });
      console.log(sky, cam, JSON.stringify(r));
    }
    await p.screenshot({ path: `${OUT}/${TAG}-${sky}-${cam}.jpg`, type: 'jpeg', quality: 88 });
  }
  if (arg('signs', false)) { // each of these doors, from across its street
    for (const name of ['Fire Station', 'Optica Visión', 'Usaquén Flea Market', 'Don Pipe', 'Sunset Diner', 'San José Hospital', 'Istanbul Spice Bazaar', 'Vienna Bakery', 'Brooklyn Barber Shop', 'Tokyo Sushi House']) {
      const hit = await p.evaluate(async (name) => { const t = window.__taxi(), e = window.__engine, s = t.world.signs.find((q) => q.name.startsWith(name)); if (!s) return null; const o = Math.cos(s.rotY) > 0 ? 1 : -1; t.car.reset(s.x, s.z + o * 7, Math.PI / 2 * o); t.camPos.set(s.x, s.y + 2, s.z + o * 9); window.__go(20); t.arrow.visible = false; const c = e.camera; c.position.set(s.x - 5, s.y + 0.2, s.z + o * 9.5); c.lookAt(s.x + 0.6, s.y + 0.6, s.z); c.updateMatrixWorld(); window.__draw(); return s.type; }, name);
      if (!hit) { console.log('sin letrero', name); continue; }
      const cv = await p.evaluate(() => { const c = document.createElement('canvas'), s = window.__engine.renderer.domElement; c.width = s.width; c.height = s.height; window.__draw(); c.getContext('2d').drawImage(s, 0, 0); return c.toDataURL('image/jpeg', 0.88); });
      fs.writeFileSync(`${OUT}/${TAG}-${sky}-sign-${name.replace(/\W+/g, '_')}.jpg`, Buffer.from(cv.split(',')[1], 'base64'));
    }
  }
  await ctx.close();
}
await browser.close(); server.close();
