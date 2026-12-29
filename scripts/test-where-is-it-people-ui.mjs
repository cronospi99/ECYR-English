/**
 * "Where Is It?" · Buscar personas en el navegador (Playwright + Chromium preinstalados; hace falta el servidor de
 * desarrollo). Recorre el modo como un alumno:
 *   shots  → captura cada lugar (dos semillas) en escritorio, portátil, tableta y móvil, y comprueba en la imagen real
 *            que nadie se sale del cuadro ni queda bajo los botones;
 *   play   → partidas completas por la interfaz (aciertos y fallos en los dos tipos de pregunta) y su progreso;
 *   leaks  → entra y sale 5 veces: texturas y geometrías vuelven a su sitio;   budget → draw calls y triángulos;
 *   no3d   → sin 3D sale el aviso, con salida a Juegos.
 * Uso: NODE_PATH=$(npm root -g) WII_URL=http://localhost:5406 node scripts/test-where-is-it-people-ui.mjs [parte] [escenas]
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = (process.env.WII_URL ?? 'http://localhost:5406').replace(/\/$/, ''), SHOTS = process.env.WII_SHOTS ?? '';
const part = process.argv[2] ?? 'play';
const ROOMS = process.argv[3] ? process.argv[3].split(',') : ['living-room', 'park', 'yard', 'classroom', 'office', 'kitchen', 'street'];
const IGNORE = /supabase|Failed to load resource|ERR_|net::|GPU stall|No available adapters|WebGL2 backend|peerjs/i;
const SIZES = { desktop: [1920, 1080], laptop: [1366, 768], tablet: [820, 1180], phone: [390, 844] };
let bad = 0;
const ok = (c, m) => { if (c) console.log('  ✓', m); else { bad++; console.log('  ✗', m); } };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const exe = ['/opt/pw-browsers/chromium', process.env.PW_CHROMIUM].find((p) => p && fs.existsSync(p) && !fs.existsSync(chromium.executablePath()));
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(size, query = '', opts = {}) {
  const [width, height] = SIZES[size];
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: opts.dpr ?? 1, isMobile: size === 'phone', hasTouch: size === 'phone' || size === 'tablet' });
  if (opts.reduced) await ctx.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })));
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); localStorage.setItem('wii:orbit-hint:v1', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 300)}`));
  await page.goto(`${URL_}/games/where-is-it${query}`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId(opts.wait ?? 'wii-menu').waitFor({ timeout: 60000 });
  return { ctx, page };
}
const stats = (page) => page.evaluate(() => window.__wii3d?.stats() ?? null);
async function begin(page, room, level = 'A1') {
  await page.getByTestId(`lvl-${level}`).click();
  await page.getByTestId('mode-people').click();
  await page.getByTestId(`room-${room}`).click();
  await page.getByTestId('wii-start').click();
  await ready(page);
}
const ready = (page) => page.waitForFunction(() => document.querySelector('[data-testid="wii-people"]')?.dataset.ready === '1' && !!window.__wii3d?.stats().people?.key, null, { timeout: 90000 });
/** Everything a person covers, in page pixels, from the 3D camera itself. */
const people = (page) => page.evaluate(() => {
  const r = document.querySelector('[data-testid="wii-scene"]').getBoundingClientRect(), z = document.querySelector('[data-wii-avoid="zoom"]')?.getBoundingClientRect() ?? null;
  return { scene: { x: r.x, y: r.y, w: r.width, h: r.height }, zoom: z && { x: z.x, y: z.y, w: z.width, h: z.height }, list: window.__wii3d.stats().people.boxes.map((b) => ({ i: b.i, toe: r.y + b.toe * r.height, x0: r.x + b.x0 * r.width, x1: r.x + b.x1 * r.width, y0: r.y + b.y0 * r.height, y1: r.y + b.y1 * r.height })), who: window.__wii3d.stats().people.people };
});
/** Waits for the camera to stand still again. */
async function still(page) {
  for (let k = 0, was = ''; k < 40; k++) { const now = JSON.stringify((await people(page)).list.map((b) => [b.x0 | 0, b.y0 >> 1])); if (now === was) return; was = now; await page.waitForTimeout(450); }
}
const question = (page) => page.getByTestId('wii-question');

if (part === 'shots') {
  const seeds = (process.env.SEEDS ?? '11,12').split(',').map(Number), sizes = (process.env.SIZES ?? 'desktop,phone').split(','), level = process.env.LEVEL ?? 'B1';
  // still people (reduced motion): one frame per picture, so it runs in minutes on a machine without GPU
  for (const size of sizes) {
    const { ctx, page } = await open(size, `?wiiq=${process.env.TIER ?? (size === 'phone' ? 'medium' : 'high')}`, { reduced: !process.env.MOVE });
    const [vw, vh] = SIZES[size];
    const list = process.env.PAIRS ? process.env.PAIRS.split(',').map((x) => [x.split(':')[0], +x.split(':')[1]]) : ROOMS.flatMap((r) => seeds.map((n) => [r, n]));
    for (const [room, seed] of list) {
      await page.evaluate((n) => { const u = new URL(location.href); u.searchParams.set('wiiseed', n); history.replaceState(history.state, '', u); }, seed);
      await begin(page, room, level);
      await page.waitForTimeout(500);
      const p = await people(page), s = p.scene;
      ok(p.list.every((b) => b.x0 >= s.x && b.x1 <= s.x + s.w && b.y0 >= s.y && b.y1 <= s.y + s.h + 2) && s.x >= 0 && s.x + s.w <= vw + 1 && s.y >= 0 && s.y + s.h <= vh + 1, `${size} ${room} #${seed}: ${p.list.length} personas enteras, escena ${s.w.toFixed(0)}×${s.h.toFixed(0)} dentro de la pantalla`);
      if (p.zoom) ok(!p.list.some((b) => b.x0 < p.zoom.x + p.zoom.w && b.x1 > p.zoom.x && b.y0 < p.zoom.y + p.zoom.h && b.y1 > p.zoom.y && (Math.min(b.x1, p.zoom.x + p.zoom.w) - Math.max(b.x0, p.zoom.x)) > 14), `${size} ${room} #${seed}: nadie bajo los botones`);
      if (SHOTS) await (process.env.CROP ? page.getByTestId('wii-scene') : page).screenshot({ path: `${SHOTS}/${room}-${seed}-${size}.png` });
      await page.getByTestId('wii-quit').click();
      await page.getByTestId('wii-menu').waitFor();
    }
    await ctx.close();
  }
}

if (part === 'close') {
  // close-ups of everybody (PAIRS=room:seed,…), twice the pixels
  const { ctx, page } = await open('laptop', `?wiiq=${process.env.TIER ?? 'high'}`, { reduced: !process.env.MOVE, dpr: 2 });
  for (const [room, seed] of process.env.PAIRS.split(',').map((x) => x.split(':'))) {
    await page.evaluate((n) => { const u = new URL(location.href); u.searchParams.set('wiiseed', n); history.replaceState(history.state, '', u); }, seed);
    await begin(page, room, process.env.LEVEL ?? 'B1');
    await page.waitForTimeout(400);
    const p = await people(page), sc = p.scene;
    for (const b of p.list) {
      const h = Math.max(150, (b.y1 - b.y0) * 1.15), w = Math.max(h * 0.8, b.x1 - b.x0 + 20), x = Math.max(sc.x, Math.min(sc.x + sc.w - w, (b.x0 + b.x1 - w) / 2)), y = Math.max(sc.y, Math.min(sc.y + sc.h - h, (b.y0 + b.y1 - h) / 2));
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/cerca-${room}-${seed}-${b.i}-${p.who[b.i]?.id ?? ''}.png`, clip: { x, y, width: w, height: h } });
    }
    ok(true, `${room} #${seed}: ${p.list.length} primeros planos`);
    await page.getByTestId('wii-quit').click();
    await page.getByTestId('wii-menu').waitFor();
  }
  await ctx.close();
}

if (part === 'play') {
  const size = process.env.SIZE ?? 'laptop', level = process.env.LEVEL ?? 'A1', room = ROOMS[0], miss = (process.env.MISS ?? '2,5').split(',').map(Number);
  const { ctx, page } = await open(size, `?wiiq=${process.env.TIER ?? 'medium'}${process.env.SEED ? `&wiiseed=${process.env.SEED}` : ''}`);
  await page.evaluate(() => localStorage.setItem('wii:rounds:v1', JSON.stringify({ A1: { park: 9 } })));
  await begin(page, room, level);
  const kinds = { find: 0, where: 0 };
  let right = 0, near = 1, seenMarks = 0;
  for (let n = 0; n < 10; n++) {
    await ready(page);
    await still(page);
    const kind = await question(page).getAttribute('data-kind'), text = await question(page).textContent();
    kinds[kind]++;
    const wrong = miss.includes(n);
    if (kind === 'find') {
      // the answer is known only through the debug hook: the page never marks it
      const target = await page.evaluate(() => window.__wiiPeople?.target ?? -1);
      const p = await people(page), t = p.list.find((b) => (wrong ? b.i !== target : b.i === target));
      const x = (t.x0 + t.x1) / 2, y = t.y0 + (t.y1 - t.y0) * 0.3;
      if (process.env.V) console.log(n, x, y, JSON.stringify(t), await page.evaluate(([a, b]) => document.elementFromPoint(a, b)?.outerHTML.slice(0, 160), [x, y]));
      if (size === 'phone') await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    } else await page.locator(`[data-testid^="wii-opt-"][data-correct="${wrong ? 0 : 1}"]`).first().click();
    const fb = page.getByTestId('wii-feedback');
    if (!(await fb.waitFor({ timeout: 12000 }).then(() => true, () => false))) {
      ok(false, `pregunta ${n + 1} (${kind}) «${text}»: sin respuesta al toque`);
      console.log(JSON.stringify(await people(page)), await page.evaluate(() => [document.querySelector('[data-testid="wii-people"]').dataset, window.__wiiPeople]));
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/fallo-${size}.png` });
      break;
    }
    // the camera moves in on the answer: that person stays whole, head to shoes
    await page.waitForTimeout(500); await still(page);
    { const q = await people(page), who = await page.evaluate(() => window.__wii3d.stats().people.marks ?? []); for (const [i] of who) { const b = q.list.find((o) => o.i === i); near = Math.min(near, (b.y0 - q.scene.y) / q.scene.h, (q.scene.y + q.scene.h - b.toe) / q.scene.h, (b.x0 - q.scene.x) / q.scene.w, (q.scene.x + q.scene.w - b.x1) / q.scene.w); } seenMarks += who.length; }
    const good = (await fb.getAttribute('data-ok')) === '1';
    if (good !== !wrong) ok(false, `pregunta ${n + 1} (${kind}) «${text}»: se esperaba ${wrong ? 'fallo' : 'acierto'}`);
    if (good) right++;
    if (!(await page.getByTestId('wii-listen-answer').isVisible())) ok(false, 'falta escuchar la respuesta');
    if (SHOTS && n < 6) { await page.waitForTimeout(900); await still(page); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/juego-${size}-${n + 1}-${kind}-${good ? 'bien' : 'mal'}.png` }); }
    await page.getByTestId('wii-next').click();
  }
  await page.getByTestId('wii-end').waitFor({ timeout: 8000 });
  ok(kinds.find === 5 && kinds.where === 5, `${size} ${room} ${level}: 5 de tocar y 5 de elegir`);
  ok((await page.getByTestId('wii-end').textContent()).includes(`${right} / 10`), `marcador final ${right} / 10`);
  const saved = await page.evaluate(() => [localStorage.getItem('wii:people:v1'), localStorage.getItem('wii:rounds:v1')]);
  ok(JSON.parse(saved[0])[level][room] === right && JSON.parse(saved[1]).A1.park === 9, `progreso aparte: ${saved[0]}; el de los otros modos intacto`);
  ok(seenMarks >= 10 && near >= 0, `al acercarse la cámara, ${seenMarks} personas señaladas enteras (margen mínimo ${(near * 100).toFixed(1)} %)`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/final-${size}.png` });
  await ctx.close();
}

if (part === 'leaks') {
  const { ctx, page } = await open('laptop', '?wiiq=medium');
  const seen = [];
  for (let n = 0; n < 6; n++) {
    await begin(page, ROOMS[n % 2 ? 1 % ROOMS.length : 0]);
    await page.waitForTimeout(300);
    const s = await stats(page);
    await page.getByTestId('wii-quit').click();
    await page.getByTestId('wii-menu').waitFor();
    seen.push([s.geometries, s.textures, s.texMB]);
  }
  console.log('  geometrías / texturas / MB por entrada:', JSON.stringify(seen));
  ok(seen[4][0] <= seen[0][0] + 6 && seen[4][1] <= seen[0][1] + 2 && seen[5][1] <= seen[1][1] + 2, 'sin crecimiento tras 5 entradas');
  await page.waitForTimeout(4600);
  const end = await stats(page);
  ok(!end.alive && end.renderers === 0, `al salir se libera todo (renderers ${end.renderers})`);
  await ctx.close();
}

if (part === 'budget') {
  for (const room of ROOMS) {
    const { ctx, page } = await open('laptop', `?wiiq=high&wiiseed=${process.env.SEED ?? 3}`);
    await begin(page, room, process.env.LEVEL ?? 'B2');
    const m = await page.evaluate(async () => {
      const run = async () => { let d = 0, t = 0, sum = 0; const f0 = window.__wii3d.stats().frames; for (let i = 0; i < 9; i++) { const f = window.__wii3d.stats().frames; while (window.__wii3d.stats().frames === f) await new Promise((r) => setTimeout(r, 8)); const s = window.__wii3d.stats(); d = Math.max(d, s.drawCalls); t = Math.max(t, s.triangles); sum += s.drawCalls; } return { d, t, avg: sum / 9, f0 }; };
      const on = await run();
      window.__wii3d.hidePeople(true);
      const off = await run();
      window.__wii3d.hidePeople(false);
      return { on, off, info: window.__wii3d.stats().people };
    });
    const dd = m.on.d - m.off.d, dt = m.on.t - m.off.t;
    ok(dd <= 16 && dt <= 50000, `${room}: ${m.info.people.length} personas (${m.info.detailed} con detalle) · +${dd} draw calls (${m.off.d} → ${m.on.d}) · +${dt} triángulos (${m.off.t} → ${m.on.t})`);
    await ctx.close();
  }
}

if (part === 'no3d') {
  const { ctx, page } = await open('laptop', '?wii3d=0', { wait: 'wii-no3d' });
  ok((await page.getByTestId('mode-people').count()) === 0 && (await page.getByTestId('wii-start').count()) === 0, 'sin 3D sale el aviso en lugar del menú');
  await page.getByTestId('wii-no3d-back').click();
  await page.waitForURL('**/games');
  ok(true, 'el botón lleva a Juegos');
  await ctx.close();
}
ok(!errors.length, `errores de consola: ${errors.length}${errors.length ? ` ${errors.slice(0, 4).join(' | ')}` : ''}`);
await browser.close();
console.log(bad ? `FALLOS: ${bad}` : 'TODO BIEN');
process.exit(bad ? 1 : 0);
