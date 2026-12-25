/**
 * De punta a punta, con el módulo publicado y sus botones y teclas de verdad:
 *   a pie   se acerca a un ciudadano con W, le habla con E, falla una vez, acierta y completa una
 *           misión de gramática; después un encargo entero: preguntar por un lugar, soltar la tarjeta
 *           («Walk and look»), llegar al lugar, volver, contestar; recarga y el progreso sigue ahí
 *   taxi    START SHIFT, recoger, contestar a dónde va, conducir con las teclas hasta la puerta,
 *           cobrar; varias veces hasta la meta y la pantalla de resultados
 * El tiempo avanza a pasos fijos (este navegador no tiene GPU); las teclas y los clics son del navegador.
 *   node scripts/test-da-world-e2e.mjs [--part walk|taxi] [--quality low] [--shots dir] [--dir <build>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5405), Q = arg('quality', 'low'), PART = arg('part', ''), SHOTS = arg('shots', '');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ok  ' : '  FALLA', m); };
const server = await serve(DIR, PORT), browser = await launch(), errors = [];
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
await ctx.addInitScript((q) => { if (!localStorage.getItem('da-world:quality')) localStorage.setItem('da-world:quality', q); }, Q);
const open = async (page) => {
  const p = await ctx.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/modules/da-world/${page}.html`); return p;
};
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `e2e-${n}.png`) }); };
/** The game's own frames, at a fixed step; one in `every` is drawn. */
const clock = (p) => p.evaluate(() => { const e = window.__engine; e.stop(); e.start = () => {}; e.post.setTransition(1); let el = 9; window.__go = (n, every = 30, dt = 1 / 30) => { for (let i = 0; i < n; i++) { el += dt; for (const f of e.updates) f(dt, el); e.post.prepare(dt); if (every && i % every === 0) e.post.render(); } if (every) e.post.render(); }; });
const go = (p, n, every) => p.evaluate(([n, every]) => window.__go(n, every), [n, every]);

async function walk() {
  console.log('Da World a pie'); const p = await open('index');
  await p.waitForFunction(() => window.__world); await p.waitForTimeout(2500);
  await p.click('.dwf-hot[data-mode=vocabulary]'); await p.waitForFunction(() => window.__world.mode.id === 'vocabulary' && !document.querySelector('.menu-screen.is-open'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); await clock(p); await go(p, 10);
  ok(await p.evaluate(() => window.__world.mode.id === 'vocabulary' && window.__engine.renderer.info.render.calls > 10), 'la tarjeta del menú abre el modo Vocabulary');

  // 1. a conversation, on foot
  // (somebody with six clear metres of pavement in front: tried with the same legs, then put back)
  const who = await p.evaluate(() => {
    const w = window.__world, b = w.player.body, Dir = w.player.heldDirection.constructor;
    for (const n of w.npcs.npcs) { if (!n.quest.tag || n.quest.target || n.walk) continue;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = n.x + Math.sin(a) * 6, z = n.y + Math.cos(a) * 6, d = new Dir(-Math.sin(a), -Math.cos(a)); b.teleport(x, z); for (let i = 0; i < 150; i++) b.update(1 / 60, d, false); if (Math.hypot(b.position.x - n.x, b.position.z - n.y) < 1.8) { window.__npc = n; w.goTo(x, z, a + Math.PI); return { name: n.name, tag: n.quest.tag }; } } }
    return null; });
  await go(p, 5); await p.waitForTimeout(3000);
  const dist = () => p.evaluate(() => Math.hypot(window.__world.player.position.x - window.__npc.x, window.__world.player.position.z - window.__npc.y));
  const d0 = await dist(); await p.keyboard.down('w'); for (let i = 0; i < 20 && (await dist()) > 2; i++) await go(p, 6); await p.keyboard.up('w'); await go(p, 6);
  const d1 = await dist(); ok(d1 < d0 - 2, `camina con W hacia ${who.name}: de ${d0.toFixed(1)} a ${d1.toFixed(1)}`);
  await p.keyboard.press('e'); await go(p, 20); ok((await p.textContent('.talk-overlay.is-open .talk-name').catch(() => '')) === who.name, 'E abre la conversación con esa persona');
  await shot(p, 'conversacion');
  const st = () => p.evaluate(() => { const s = window.__world.state; return { score: s.score, correct: s.correct, helped: s.helped.size, missions: s.missionsDone.size, found: s.found.size }; });
  const click = (right) => p.evaluate((right) => { const q = window.__world.npcs.npcs.find((n) => n.name === document.querySelector('.talk-overlay .talk-name').textContent).quest, b = [...document.querySelectorAll('.talk-overlay.is-open .quiz-option')].filter((b) => !b.disabled).find((b) => (b.textContent === q.correct) === right); b?.setAttribute('data-e2e', '1'); return b?.textContent ?? null; }, right).then(async (t) => { if (t !== null) await p.click('[data-e2e]'); await p.evaluate(() => document.querySelector('[data-e2e]')?.removeAttribute('data-e2e')); return t; });
  const s0 = await st(); await click(false); await go(p, 6);
  ok(await p.evaluate(() => !!document.querySelector('.talk-overlay.is-open .quiz-option.is-wrong')) && (await st()).correct === s0.correct, 'una respuesta equivocada se marca y no cierra la tarjeta');
  await click(true); await go(p, 10); const s1 = await st(); ok(s1.helped === s0.helped + 1 && s1.score > s0.score, `la correcta ayuda al ciudadano y da puntos (${s0.score} a ${s1.score})`);
  // practice rounds (each brings the language point it brings) until one of them has its mission
  for (let i = 0; i < 40 && (await st()).missions === 0; i++) {
    if (await p.evaluate(() => { const b = [...document.querySelectorAll('.talk-overlay.is-open .talk-actions button')].find((b) => /done|next/i.test(b.textContent) && !b.hidden); b?.click(); return !!b; })) await go(p, 6);
    await p.keyboard.press('e'); await go(p, 6); await click(true); await go(p, 10);
  }
  const s2 = await st(); ok(s2.missions >= 1, `misión de gramática completa (${s2.correct} aciertos, ${s2.missions} misión)`); await shot(p, 'mision');
  await p.keyboard.press('Escape'); await go(p, 4); ok(!(await p.$('.talk-overlay.is-open')), 'Escape cierra la tarjeta');

  // 2. an errand: somebody needs a place
  const errand = await p.evaluate(() => { const w = window.__world; w.startMode('directions'); window.__go(6); const n = w.npcs.npcs.find((n) => n.quest.target && !n.done); window.__npc = n; w.goTo(n.x + 1, n.y, -Math.PI / 2); window.__go(6); const t = n.quest.target; return { name: n.name, target: t.name, id: t.id, keys: Object.keys(t), at: [t.x ?? t.door?.x, t.z ?? t.y ?? t.door?.y], had: w.state.found.has(t.id) }; });
  const e0 = await st(); await p.keyboard.press('e'); await go(p, 6); ok((await p.textContent('.talk-overlay.is-open .talk-name').catch(() => '')) === errand.name, `${errand.name} pregunta por ${errand.target}`); await shot(p, 'encargo');
  await p.getByText('Walk and look').click(); await go(p, 4); ok(await p.isVisible('.resume-pill.is-visible'), '«Walk and look» suelta la tarjeta y deja la pastilla para volver');
  const found = await p.evaluate(([id, at]) => { const w = window.__world; for (const [dx, dz] of [[0, 0], [2, 3], [-2, 3], [3, -2], [2, 6], [6, 2], [-3, -3], [0, 8], [8, 0]]) { w.goTo(at[0] + dx, at[1] + dz, 0); window.__go(8); if (w.state.found.has(id)) return true; } return false; }, [errand.id, errand.at]);
  ok(found, `${errand.target} queda descubierto al llegar`); await shot(p, 'lugar');
  await p.evaluate(() => { const w = window.__world, n = window.__npc; w.goTo(n.x + 1, n.y, -Math.PI / 2); }); await go(p, 6); await p.click('.resume-pill.is-visible'); await go(p, 4);
  const right = await click(true); await go(p, 12); const e1 = await st(); ok(right !== null && e1.helped === e0.helped + 1 && e1.score > e0.score, `al volver, la respuesta cierra el encargo (${e0.score} a ${e1.score} puntos)`); await shot(p, 'encargo-hecho');
  await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => window.__world); await p.waitForTimeout(2000); await p.click('.dwf-hot[data-mode=directions]'); await p.waitForFunction(() => window.__world.mode.id === 'directions' && !document.querySelector('.menu-screen.is-open'), null, { timeout: 15000 }).catch(() => {});
  const back = await st(); ok(back.score === e1.score && back.correct === e1.correct, `tras recargar y volver al modo, el progreso sigue (${back.score} puntos)`); await p.close();
}

async function taxi() {
  console.log('Taxi Rush'); const p = await open('taxi');
  await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title')); await p.waitForTimeout(2500);
  await p.click('[data-t=free]'); await p.click('[data-goal="3"]'); await p.waitForTimeout(1500); await shot(p, 'taxi-garaje');
  await p.click('.tx-go[data-go]', { force: true }); await p.waitForFunction(() => window.__taxi().active && window.__taxi().street, null, { timeout: 120000 }); await clock(p);
  await p.evaluate(() => {
    const down = new Set(), key = (k, on) => { if (down.has(k) === on) return; on ? down.add(k) : down.delete(k); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k, bubbles: true })); };
    // an ordinary driver: turns the wheel towards the next corner, slows down for it, stops at the door
    window.__drive = (n) => { const t = window.__taxi(); let asked = false; for (let i = 0; i < n; i++) {
      const c = t.car, w = t.world, g = t.carrying ? w.places[t.carrying.dest] : t.nearestWaiting(); asked = !!document.querySelector('.tx-opt');
      if (asked || !g || t.shiftOver) { for (const k of ['w', 'a', 's', 'd']) key(k, false); if (asked || t.shiftOver) break; }
      else { const near = Math.hypot(g.x - c.x, g.z - c.z), q = near < 14 ? g : w.waypoint(c.x, c.z, c.yaw, g.x, g.z); let a = Math.atan2(q.x - c.x, q.z - c.z) - c.yaw; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; const top = near < 12 ? 3 : Math.abs(a) > 0.5 ? 7 : 16; key('w', c.speed < top); key('s', c.speed > top + 3); key('d', a < -0.06); key('a', a > 0.06); }
      window.__go(1, i % 60 === 0 ? 1 : 0, 1 / 60); }
      return { asked, carrying: !!t.carrying, delivered: t.delivered, missed: t.missed, money: t.money, over: t.shiftOver }; };
  });
  let last = null, quizzes = 0, picks = 0, was = false, first = true; const t0 = Date.now();
  for (let i = 0; i < 400 && Date.now() - t0 < 200000; i++) {
    last = await p.evaluate(() => window.__drive(120)); if (last.over || last.delivered >= 3) break;
    if (last.carrying && !was) { picks++; } was = last.carrying;
    if (last.asked) { quizzes++; if (first) { await shot(p, 'taxi-pregunta'); first = false; } const n = await p.evaluate(() => { const t = window.__taxi(), name = t.carrying && !t.destKnown ? t.world.places[t.carrying.dest].name : null; return name ? Math.max(0, [...document.querySelectorAll('.tx-opt')].findIndex((b) => b.textContent.includes(name))) : 0; }); await p.locator('.tx-opt').nth(n).click({ timeout: 5000 }).catch(() => {}); await p.waitForFunction(() => !document.querySelector('.tx-opt'), null, { timeout: 12000 }).catch(() => {}); }
  }
  ok(picks >= 1 && quizzes >= 1, `recoge pasajeros conduciendo con las teclas (${picks}) y contesta preguntas (${quizzes})`);
  ok(last.delivered >= 3 && last.money > 0, `carreras completas: ${last.delivered}, perdidas ${last.missed}, $${last.money}`); await shot(p, 'taxi-entrega');
  await p.waitForTimeout(1500); await go(p, 30); await p.waitForSelector('[data-a=again]', { timeout: 15000 }).catch(() => {});
  ok(!!(await p.$('[data-a=again]')), 'meta cumplida: pantalla de resultados'); await shot(p, 'taxi-resultados');
  if (await p.$('[data-a=setup]')) { await p.click('[data-a=setup]'); await p.waitForTimeout(1500); ok(!!(await p.$('.tx-go[data-go]')), 'vuelve al garaje'); }
  await p.close();
}
for (const [n, f] of [['walk', walk], ['taxi', taxi]]) if (!PART || PART === n) await f().catch((e) => ok(false, `${n}: ${String(e).slice(0, 400)}`));
ok(errors.length === 0, `errores de consola: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`${pass} bien, ${fail} mal`); await browser.close(); server.close(); process.exitCode = fail ? 1 : 0;
