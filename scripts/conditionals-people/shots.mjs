/** Capturas de las personas en la escena real: node scripts/conditionals-people/shots.mjs <carpeta> <url base> [filtro,…] (NODE_PATH con playwright). */
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path';
const { chromium } = createRequire(process.env.NODE_PATH ? join(process.env.NODE_PATH, 'x.js') : import.meta.url)('playwright'); const [out, base, only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const B = [-8.6, 1.2, 1.4], at = (dx, dz = 0) => [B[0] + dx, B[1], B[2] + dz], cam = (dx, h, dist, fov, az = 0, el = 5) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, t = [B[0] + dx, B[1] + h, B[2]]; return { at: t, pos: [t[0] + Math.sin(a) * Math.cos(e) * dist, t[1] + Math.sin(e) * dist, t[2] + Math.cos(a) * Math.cos(e) * dist], fov }; };
const row = (k, clips, look = 0) => clips.map(([clip, t, yaw = 0], i) => ({ k, look, clip, t, yaw: yaw * Math.PI / 180, at: at((i - (clips.length - 1) / 2) * 1.25) }));
const six = ['X', 'Y', 'Z'].flatMap((k, i) => [0, 1].map((look) => ({ k, look, t: look * .37 + i * .2, yaw: [.15, -.1][look], at: at((i - 1) * 1.95 + (look - .5) * .92, look ? -.25 : 0) })));
const S = { seis: { v: [1400, 620], s: { who: six, cam: cam(0, .92, 9.5, 17, 0, 7) } }, seis_cara: { v: [1400, 420], s: { who: six, cam: cam(0, 1.48, 9.5, 8.6, 0, 4) } }, pc: { v: [1280, 720], s: {} }, celular: { v: [844, 390], q: 'low', s: {} }, celular_v: { v: [390, 844], q: 'low', s: {} }, pc_sin: { v: [1280, 720], s: { hide: true } }, celular_sin: { v: [844, 390], q: 'low', s: { hide: true } } };
for (const k of 'XYZ') {
  S[`${k}_cerca`] = { v: [1000, 560], s: { who: [{ k, look: 0, t: .1, yaw: .25, at: at(-.9) }, { k, look: 1, t: .4, yaw: -.3, at: at(.1) }, { k, look: 0, clip: 'walk', t: .6, yaw: 2.2, at: at(1) }], cam: cam(.05, 1.28, 5, 15) } };
  S[`${k}_vueltas`] = { v: [1200, 520], s: { who: [...row(k, [['idle', .1, 20], ['idle', .1, 90], ['idle', .1, 180]]), { k, look: 1, clip: 'idle', t: .4, yaw: .3, at: at(2.5) }].map((p, i) => ({ ...p, at: at(i * 1.25 - 1.9) })), cam: cam(0, .92, 8, 17) } };
  S[`${k}_mover`] = { v: [1200, 520], s: { who: row(k, [['walk', .1, 60], ['walk', .6, 20], ['step', .33, 70], k === 'Z' ? ['step', .74, 40] : ['row', .02, 30], k === 'Z' ? ['rest', .2, 20] : ['row', .5, 60], ['cheer', .25, 0]]), cam: cam(0, .98, 9.5, 17) } };
  S[`${k}_lejos`] = { v: [900, 420], q: 'low', s: { who: row(k, [['idle', .1, 20], ['walk', .6, 50], ['cheer', .25, 0]]).concat({ k, look: 1, t: .2, at: at(2.3) }), cam: cam(.3, .92, 8, 18) } };
}
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const pages = {};
for (const [n, c] of Object.entries(S)) {
  if (only && !only.split(',').some((k) => n.startsWith(k))) continue; const key = c.q ?? 'medium';
  if (!pages[key]) { const p = pages[key] = await b.newPage({ viewport: { width: c.v[0], height: c.v[1] } }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software WebGL/i.test(m.text())) { bad++; console.log('CONSOLA', m.type(), m.text().slice(0, 400)); } }); p.on('pageerror', (e) => { bad++; console.log('ERROR', e.message); }); await p.goto(`${base}/scripts/conditionals-people/preview.html?still&q=${key}`); await p.waitForFunction('window.ready', null, { timeout: 90000 }); }
  const p = pages[key]; await p.setViewportSize({ width: c.v[0], height: c.v[1] }); await p.waitForTimeout(50); const i = await p.evaluate((s) => window.show(s), c.s); await p.screenshot({ path: join(out, `${n}.png`) }); console.log(n, `${i.calls} llamadas, ${i.triangles} triángulos, ${i.textures} texturas, ${i.geometries} geometrías, ${i.programs} programas`);
}
await b.close(); console.log('errores de consola:', bad);
