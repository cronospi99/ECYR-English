/** Capturas del personaje: node scripts/conditionals-people/shots.mjs <carpeta> <url base> [filtro] (NODE_PATH con playwright). */
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path';
const { chromium } = createRequire(process.env.NODE_PATH ? join(process.env.NODE_PATH, 'x.js') : import.meta.url)('playwright'); const [out, base, only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const S = {
  frente: { v: [700, 900], s: { az: 0, t: .1 } }, tres_cuartos: { v: [700, 900], s: { az: -35, el: 14 } }, perfil: { v: [700, 900], s: { az: 90 } }, espalda: { v: [700, 900], s: { az: 180, el: 12 } },
  cara: { v: [800, 800], s: { az: -20, el: 2, dist: 1.7, fov: 22, at: [0, 1.62, 0] } }, mano: { v: [700, 700], s: { az: -50, el: 6, dist: 1.5, fov: 24, at: [-.33, 1.15, .2] } },
  paso_a: { v: [700, 900], s: { clip: 'walk', t: .1, az: -60, el: 8 } }, paso_b: { v: [700, 900], s: { clip: 'walk', t: .35, az: 90, el: 6 } }, paso_c: { v: [700, 900], s: { clip: 'walk', t: .6, az: 25, el: 8 } }, paso_d: { v: [700, 900], s: { clip: 'walk', t: .85, az: 150, el: 10 } },
  subir: { v: [800, 900], s: { clip: 'step', t: .4, az: -70, el: 8, at: [0, .93, .4], dist: 5 } }, remar_a: { v: [900, 900], s: { clip: 'row', t: .02, az: -35, el: 10, dist: 5.2, at: [-.2, .85, .2] } }, remar_b: { v: [900, 900], s: { clip: 'row', t: .5, az: -80, el: 12, dist: 5.2, at: [-.2, .85, .2] } }, celebrar: { v: [800, 1000], s: { clip: 'cheer', t: .25, az: -15, el: 6, dist: 5.8, at: [0, 1.15, 0] } },
  dos: { v: [1100, 900], s: { az: -12, el: 16, two: true, dist: 5.4, at: [.5, .9, 0] } }, lod_bajo: { v: [700, 900], s: { az: -35, el: 14, lod: 1 } }, lod_bajo_paso: { v: [700, 900], s: { clip: 'walk', t: .6, az: -60, lod: 1 } },
  juego_pc: { v: [640, 360], s: { az: -28, el: 33, two: true, dist: 11, fov: 28, at: [.5, .8, 0] } }, juego_pc_camina: { v: [640, 360], s: { clip: 'walk', t: .6, az: -28, el: 33, two: true, dist: 11, fov: 28, at: [.5, .8, 0] } }, juego_pc_rema: { v: [640, 360], s: { clip: 'row', t: 0, az: -28, el: 33, dist: 11, fov: 28, at: [.2, .8, 0] } },
  juego_celular: { v: [390, 300], lite: true, s: { az: -28, el: 33, two: true, lod: 1, dist: 26, fov: 28, at: [.5, .8, 0] } }, lite_cerca: { v: [700, 900], lite: true, s: { az: -35, el: 14, lod: 1 } },
};
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const pages = {};
for (const [n, c] of Object.entries(S)) {
  if (only && !only.split(',').some((k) => n.startsWith(k))) continue; const key = c.lite ? 'lite' : 'full';
  if (!pages[key]) { const p = pages[key] = await b.newPage(); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software WebGL/i.test(m.text())) { bad++; console.log('CONSOLA', m.type(), m.text().slice(0, 300)); } }); p.on('pageerror', (e) => { bad++; console.log('ERROR', e.message); }); await p.goto(`${base}/scripts/conditionals-people/preview.html?bare=1${c.lite ? '&lite=1' : ''}`); await p.waitForFunction('window.__ready', null, { timeout: 90000 }); }
  const p = pages[key]; await p.setViewportSize({ width: c.v[0], height: c.v[1] }); await p.waitForTimeout(60); const info = await p.evaluate((s) => window.__show(s), c.s); await p.screenshot({ path: join(out, `${n}.png`) }); console.log(n, JSON.stringify(info));
}
await b.close(); console.log('errores de consola:', bad);
