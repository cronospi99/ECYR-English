/**
 * Da World a pie: la caché de sombras (world/shadowcache.ts) frente a las sombras completas.
 * En N sitios y horas dibuja el mismo cuadro con la caché, con la ciudad proyectando por sí misma
 * y sin sombras: lo primero y lo segundo deben ser iguales, y lo tercero distinto (si no, la prueba
 * no prueba nada). También camina, pierde el contexto WebGL y comprueba que el mapa se rehace.
 *   node scripts/test-da-world-shadows.mjs [--dir <build>] [--n 10] [--shots dir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const PORT = +arg('port', 5405), server = await serve(path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT), browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); page.setDefaultTimeout(200000);
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
await page.addInitScript(() => localStorage.setItem('da-world:quality', 'medium'));
await page.goto(`http://localhost:${PORT}/modules/da-world/index.html`);
await page.waitForFunction(() => window.__world); await page.waitForTimeout(4000);
const r = await page.evaluate(async ({ n, shots }) => {
  const e = window.__engine, w = window.__world, T = w.city.town, gl = e.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, info = e.renderer.info;
  e.start = () => {}; e.stop(); e.post.setTransition(1); let el = 9;
  const step = (k) => { for (let i = 0; i < k; i++) { el += 1 / 30; for (const f of e.updates) f(1 / 30, el); } };
  const shot = () => { e.post.render(); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const url = () => { e.post.render(); return e.renderer.domElement.toDataURL('image/jpeg', 0.88); };
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) d++; return d; };
  let sun = null; e.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
  const marker = e.scene.getObjectByName('shadow cache'), out = { wrong: [], shade: [], pictures: [], pixels: W * H };
  const full = (on) => { marker.visible = !on; T.cells.forEach((c) => { c.castShadow = on; }); };
  const compare = (i) => {
    const a = shot(), pa = shots && url(); full(true); const b = shot(), pb = shots && url(); full(false);
    const k = sun.shadow.intensity; sun.shadow.intensity = 0; const c = shot(); sun.shadow.intensity = k;
    out.wrong.push(diff(a, b)); out.shade.push(diff(a, c)); if (shots && i < 4) out.pictures.push([`shadow-${i}-cache`, pa], [`shadow-${i}-full`, pb]);
  };
  for (let i = 0; i < n; i++) { const q = w.npcs.npcs[(i * 5) % 32]; w.setHour([10, 12, 14, 16, 8.5][i % 5]); w.goTo(q.x + 1.5, q.y + 1.5, i * 1.9); step(20); compare(i); }
  // walking: the map is redrawn in pieces, never whole in one frame
  w.setHour(12); w.goTo(24, 11.5, Math.PI / 2); step(12);
  info.autoReset = false; let most = 0, busy = 0, frames = 0; const p0 = w.player.body.position.x;
  for (let i = 0; i < 260; i++) { w.player.body.position.x += 0.17; info.reset(); step(1); if (info.render.calls) busy++; most = Math.max(most, info.render.triangles); frames++; }
  out.walk = { metres: +((w.player.body.position.x - p0) * 1.48).toFixed(0), frames, framesDrawing: busy, trianglesMax: Math.round(most) }; compare(99);
  // the context is lost and comes back
  const lose = gl.getExtension('WEBGL_lose_context'); if (lose) { lose.loseContext(); await new Promise((r) => setTimeout(r, 300)); lose.restoreContext(); await new Promise((r) => setTimeout(r, 1500)); step(2); e.post.render(); step(2); compare(99); out.afterLoss = true; }
  return out;
}, { n: +arg('n', 10), shots: !!arg('shots', '') });
if (arg('shots', '')) { fs.mkdirSync(arg('shots'), { recursive: true }); for (const [n, u] of r.pictures) fs.writeFileSync(path.join(arg('shots'), n + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); }
delete r.pictures; console.log(JSON.stringify(r)); console.log('errores', errors.length, errors.slice(0, 3));
await browser.close(); server.close();
process.exit(errors.length || r.wrong.some((d) => d > r.pixels * 0.004) || r.shade.every((d) => d < 500) ? 1 : 0);
