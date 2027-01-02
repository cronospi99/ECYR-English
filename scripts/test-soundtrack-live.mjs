#!/usr/bin/env node
/* Banda sonora en un navegador real: graba lo que sale por los parlantes y lo compara con lo que se ve.
     node scripts/test-soundtrack-live.mjs          (arranca Vite y un relay propios)
   Mide: la ruleta de You Draw (pines y nombre contra el sonido), los últimos diez segundos y el golpe en cero,
   el podio, la cuenta de Pass the Doodle, que no haya saturación, y que los celulares no pongan música. Y la portada de
   los dos juegos en un navegador que pide un toque antes de sonar: desde el menú, con enlace directo, al recargar y en celular.
     node scripts/test-soundtrack-live.mjs cover    (solo esa parte) */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const RELAY = 8795, PORT = 5405, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { console.log(c ? '  bien ' : '  FAIL ', m); if (c) pass++; else fail++; };
const busy = (p) => new Promise((res) => { const s = net.connect(p, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
const relay = spawn(process.execPath, [path.join(ROOT, 'scripts/relay-dev.mjs')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(RELAY) } });
for (let i = 0; i < 40 && !(await busy(RELAY)); i++) await sleep(150);
process.chdir(ROOT); process.env.VITE_RELAY_URL = `ws://localhost:${RELAY}`;
const { createServer } = await import('vite');
const server = await createServer({ root: ROOT, cacheDir: path.join(os.tmpdir(), 'ecyr-vite-sound'), logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

/** Copia todo lo que va a los parlantes en tramos de 128 muestras, con su hora exacta. */
function recorder() {
  const connect = AudioNode.prototype.connect;
  window.__rec = { t0: null, env: [], peak: 0 }; window.__seen = [];
  const code = `registerProcessor('rec', class extends AudioWorkletProcessor { constructor(){super();this.b=[];} process([i]) { let p=0,e=0; for(const c of i) for(const v of c){const a=Math.abs(v); if(a>p)p=a; e+=v*v;} this.b.push([currentTime,e,p]); if(this.b.length>=24){this.port.postMessage(this.b);this.b=[];} return true; } })`;
  AudioNode.prototype.connect = function (d, ...a) {
    const c = this.context;
    if (d === c.destination && c instanceof AudioContext && !c.__rec) {
      c.__rec = true; window.__actx = c;
      c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => { const n = new AudioWorkletNode(c, 'rec'); n.port.onmessage = (e) => { for (const [t, en, p] of e.data) { window.__rec.env.push([t, en]); if (p > window.__rec.peak) window.__rec.peak = p; } }; connect.call(this, n); connect.call(n, c.destination); });
    }
    return connect.call(this, d, ...a);
  };
  // relación entre el reloj del audio y el de la página
  window.__map = () => { const c = window.__actx, r = []; for (let i = 0; i < 9; i++) r.push(performance.now() - c.currentTime * 1000); return r.sort((a, b) => a - b)[4] + (c.outputLatency || c.baseLatency || 0) * 1000; };
}
const errors = [];
async function open(w, h, opts = {}, from = browser) {
  const ctx = await from.newContext({ viewport: { width: w, height: h }, ...opts }), p = await ctx.newPage(); p.setDefaultTimeout(45_000);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); await p.addInitScript(recorder);
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  p.go = async (u) => { await p.goto(`http://localhost:${PORT}${u}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.dd-root'); await p.waitForFunction(() => !document.querySelector('.intro')); };
  return p;
}
/** Energía grabada cada milisegundo, en la hora de la página en que se oye. */
const heard = (p) => p.evaluate(() => { const m = window.__map(); return { m, env: window.__rec.env.map(([t, e]) => [t * 1000 + m, e]) }; });
const slice = (env, a, b) => env.filter(([t]) => t >= a && t < b);
/** El salto de energía más grande cerca de `at`: el ataque de un golpe. */
function attack(env, at, r = 120) {
  let best = 0, when = NaN; const w = slice(env, at - r - 30, at + r + 30);
  for (let i = 8; i < w.length - 5; i++) { if (Math.abs(w[i][0] - at) > r) continue; const pre = w.slice(i - 8, i).reduce((s, x) => s + x[1], 0) / 8, post = w.slice(i, i + 5).reduce((s, x) => s + x[1], 0) / 5, g = post - pre; if (g > best) { best = g; when = w[i][0]; } }
  return when;
}
const f1 = (x) => Math.round(x * 10) / 10;

async function show() {
  const h = await open(1280, 720);
  await h.go('/youdraw/host'); await h.waitForFunction(() => window.__yd && window.__band);
  await h.evaluate(async () => { await window.__band.load(...['youdraw_theme', 'y_choose', 'y_draw', 'y_hurry', 'y_result', 'y_podium']); });
  await h.waitForFunction(() => window.__band.debug().playing === 'youdraw_theme' && window.__band.debug().voices.length); ok(true, 'sala: suena el tema de You Draw');
  await sleep(1500);
  await h.evaluate(() => {
    const y = window.__yd; for (const [i, name] of ['Ana', 'Beto', 'Cata', 'Dani', 'Eva'].entries()) y.players.set('q' + i, { peer: 'q' + i, name, av: i * 999, score: 0, online: true, guessed: false, gain: 0, drawn: 0, lastGuess: 0 });
    // cada cuadro: hora y giro de la rueda; y cuándo aparece el nombre
    window.__turn = []; const loop = (t) => { const e = document.querySelector('.yd-wheel'); if (e?.style.transform) { window.__turn.push([t, parseFloat(e.style.transform.slice(7))]); window.__seats = document.querySelectorAll('.yd-slot').length; } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    new MutationObserver(() => { if (!window.__win && document.querySelector('[data-testid=yd-winner]')) window.__win = performance.now(); }).observe(document.body, { childList: true, subtree: true });
    y.configure({ rounds: 3, time: 30 }); y.start(); window.__t0 = performance.now() + (y.endsAt - Date.now()) - 4000;
  });
  await h.waitForFunction(() => window.__win); await sleep(1200);
  let { env } = await heard(h); const { t0, win, turn, seats } = await h.evaluate(() => ({ t0: window.__t0, win: window.__win, turn: window.__turn, seats: window.__seats }));
  const land = attack(env, t0 + 3000); ok(Math.abs(land - (t0 + 3000)) < 30, `ruleta: el golpe final suena a ${f1(land - t0 - 3000)} ms de su momento`);
  ok(Math.abs(win - land) < 90, `ruleta: el nombre sale a ${f1(win - land)} ms del golpe`);
  // hora en que cada pin pasa por la lengüeta, contra los golpes de xilófono
  const step = 360 / seats, pos = turn.map(([t, a]) => [t, 0.5 - a / step]), total = Math.floor(pos.at(-1)[1]), gaps = [];
  [2, 2.25, 2.5, 2.75, 3, 10 / 3, 11 / 3, 4, 4.5, 5].forEach((beat, i) => {
    const k = total - 9 + i, j = pos.findIndex((x) => x[1] >= k); if (j < 1) return; const [a, b] = [pos[j - 1], pos[j]], see = a[0] + ((k - a[1]) / (b[1] - a[1] || 1)) * (b[0] - a[0]);
    gaps.push([see - (t0 + beat * 500), attack(env, t0 + beat * 500, 55) - (t0 + beat * 500)]);
  });
  console.log('   pines (visto, oído) ms:', gaps.map((g) => g.map(f1).join('/')).join('  '));
  ok(gaps.length === 10 && gaps.every((g) => Math.abs(g[0]) < 25), 'ruleta: los últimos diez pines pasan en su pulso'); ok(gaps.filter((g) => Math.abs(g[1]) < 25).length >= 8, 'ruleta: y suenan en su pulso');
  await h.waitForFunction(() => window.__yd.phase === 'choose'); ok(await h.evaluate(() => window.__band.debug().playing === 'y_choose'), 'elegir: suena su pieza');
  // turno de 30 s: el golpe final debe caer en cero
  const end = await h.evaluate(() => { const y = window.__yd; y.pick(0); return performance.now() + (y.endsAt - Date.now()); });
  await h.waitForFunction(() => window.__yd.phase === 'draw'); await sleep(1500);
  const plan = await h.evaluate(() => window.__band.debug()); ok(plan.playing === 'y_draw' && plan.wants.some((w) => w.cue === 'y_hurry' && Math.abs(w.at - 0) > 0), 'dibujar: suena el go-go y espera la pieza final');
  await h.waitForFunction(() => window.__band.debug().playing === 'y_hurry', null, { timeout: 30_000 }); ok(true, 'últimos 10 segundos: entra su pieza');
  await h.waitForFunction(() => window.__yd.phase === 'result', null, { timeout: 20_000 }); await sleep(900);
  ({ env } = await heard(h)); const zero = attack(env, end); ok(Math.abs(zero - end) < 60, `el reloj llega a cero a ${f1(zero - end)} ms del golpe`);
  const quiet = slice(env, end - 28_000, end - 200); let hole = 0, run = 0; for (const [, e] of quiet) { run = e < 1e-6 ? run + 1 : 0; hole = Math.max(hole, run); } ok(hole < 20, `sin silencios ni cortes en el turno (el mayor, ${f1(hole * 2.9)} ms)`);
  // podio
  await h.evaluate(() => { window.__up = {}; new MutationObserver(() => { for (const n of [1, 2, 3]) if (!window.__up[n] && document.querySelector(`[data-place="${n}"] .yd-block.up`)) window.__up[n] = performance.now(); }).observe(document.body, { childList: true, subtree: true, attributes: true }); window.__yd.endGame(); window.__p0 = performance.now(); });
  await h.waitForFunction(() => window.__up[1]); await sleep(900); ({ env } = await heard(h));
  const { p0, up } = await h.evaluate(() => ({ p0: window.__p0, up: window.__up }));
  for (const [n, at] of [[3, 4500], [2, 5000], [1, 6000]]) { const a = attack(env, p0 + at, 100); /* antes del primero hay un redoble de tresillos a 167 ms */ ok(Math.abs(up[n] - a) < 90, `podio: el puesto ${n} sube a ${f1(up[n] - a)} ms de su golpe`); }
  const peak = await h.evaluate(() => window.__rec.peak); ok(peak < 1, `sin saturación (pico ${f1(20 * Math.log10(peak))} dB)`);
  // silencio
  await h.getByRole('button', { name: 'Music off' }).click(); await sleep(900); const q = await h.evaluate(() => window.__rec.env.slice(-60).reduce((s, x) => s + x[1], 0)); ok(q < 1e-4, 'el botón apaga la música');
  await h.getByRole('button', { name: 'Music on' }).click(); await sleep(900); const back = await h.evaluate(() => window.__rec.env.slice(-200).reduce((s, x) => s + x[1], 0)); ok(back > 1e-3, 'y la vuelve a encender');
  await h.context().close();
}
async function doodle() {
  const h = await open(1280, 720);
  await h.go('/doodle/create'); await h.locator('label:has-text("I play too")').click(); await h.getByRole('button', { name: 'Create room' }).click();
  await h.waitForFunction(() => window.__dd?.host.relay.status === 'open'); const code = await h.evaluate(() => window.__dd.host.code);
  const ph = [await open(390, 844), await open(390, 844)];
  for (const [i, p] of ph.entries()) { await p.go(`/doodle/join/${code}`); await p.getByLabel('Your name').fill(['Ana', 'Beto'][i]); await p.getByRole('button', { name: 'Join!' }).click(); }
  await h.waitForFunction(() => window.__dd.host.lobby.size === 2 && window.__band.debug().ready.includes('d_hurry')); ok(await h.evaluate(() => window.__band.debug().playing === 'doodle_theme'), 'sala: suena el tema de Pass the Doodle');
  await h.evaluate(() => { window.__nums = []; new MutationObserver(() => { const e = document.querySelector('[data-testid=dd-countdown]'), n = e?.textContent?.[0] ?? (window.__nums.length ? 'go' : ''); if (n && window.__nums.at(-1)?.[0] !== n) window.__nums.push([n, performance.now()]); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
  await h.getByRole('button', { name: 'Fast' }).click(); await h.getByRole('button', { name: /^Start/ }).click();
  await h.waitForFunction(() => window.__dd.host.phase === 'play'); await sleep(1500);
  const { env } = await heard(h), nums = await h.evaluate(() => window.__nums); const z = nums[0][1];
  console.log('   cuenta (ms):', nums.map((n) => `${n[0]}@${f1(n[1] - z)}`).join(' '));
  for (const [k, at] of [['2', 750], ['1', 1500], ['go', 2000]]) { const seen = nums.find((n) => n[0] === k)[1], a = attack(env, z + at, 150); ok(Math.abs(seen - a) < 90, `cuenta: "${k}" sale a ${f1(seen - a)} ms de su golpe`); }
  ok(await h.evaluate(() => window.__band.debug().playing === 'd_write'), 'escribir: suena su pieza');
  // 45 s es impar: aun así los últimos 10 s entran en compás
  const w = await h.evaluate(() => window.__band.debug().wants), a = w.find((x) => x.cue === 'd_write'), b = w.find((x) => x.cue === 'd_hurry'), bar = (a.beat + (b.at - a.at) / 500) % 4; ok(Math.min(bar, 4 - bar) < 0.02, `el turno de 45 s cambia a los últimos 10 en el primer tiempo del compás (${f1(bar)})`);
  ok(await ph[0].evaluate(() => !window.__actx || !window.__rec.env.some((x) => x[1] > 1e-6)), 'el celular no suena en Pass the Doodle');
  for (const p of [h, ...ph]) await p.context().close();
}
async function phone() {
  const p = await open(390, 844, { isMobile: true, hasTouch: true }), h = await open(1280, 720);
  await h.go('/youdraw/host'); await h.waitForFunction(() => window.__yd?.relay.status === 'open'); const code = await h.evaluate(() => window.__yd.code);
  await p.go(`/youdraw/join/${code}`); await p.getByLabel('Your name').fill('Ana'); await p.getByRole('button', { name: 'Join!' }).filter({ visible: true }).click(); await p.waitForFunction(() => window.__ydc?.st?.ph === 'lobby' && window.__band.debug().ready.includes(''));
  await p.touchscreen.tap(195, 20); await sleep(700); const cues = await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /doodle-lab/.test(r.name)).map((r) => r.name.split('/').at(-1))); ok(cues.length === 1 && /^sheet/.test(cues[0]), `el celular solo baja los efectos (${cues})`);
  ok(await p.evaluate(() => !window.__rec.env.some((x) => x[1] > 1e-6)), 'y no pone música'); await p.evaluate(() => window.__ydc.onSound('turn')); await sleep(600); ok(await p.evaluate(() => window.__rec.env.some((x) => x[1] > 1e-3)), '«tu turno» sí suena en el celular');
  await p.context().close(); await h.context().close();
}
/** La música desde que se abre cada juego, con la regla de un navegador normal: nada suena antes de un toque. */
async function cover() {
  const strict = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] }), shots = path.join(ROOT, 'test-results/portada'); fs.mkdirSync(shots, { recursive: true });
  /** Energía que sale en los próximos milisegundos (con el reproductor en pausa no sale nada). */
  const sum = async (p, ms = 600) => { const n = await p.evaluate(() => window.__rec?.env.length ?? 0); await sleep(ms); return p.evaluate((k) => (window.__rec?.env ?? []).slice(k).reduce((s, x) => s + x[1], 0), n); }, dbg = (p) => p.evaluate(() => window.__band?.debug());
  const sounds = async (p, cue, ms = 20_000) => { await p.waitForFunction((c) => { const d = window.__band?.debug(); return d?.state === 'running' && d.playing === c && d.voices.length === 1; }, cue, { timeout: ms }); return (await sum(p, 800)) > 1e-3; };
  const silent = async (p) => { await sleep(700); return (await sum(p)) < 1e-4; };
  // Playwright cuenta como toque todo lo que pregunta a la página (evaluate, selectores). Antes del primer toque solo se
  // escucha lo que ella misma cuenta por la consola.
  const spy = () => setInterval(() => { const at = (re) => { const e = [...document.querySelectorAll('button')].find((x) => re.test(x.textContent + x.ariaLabel)), r = e?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, d = window.__band?.debug();
    console.log('__s' + JSON.stringify({ root: !!document.querySelector('.dd-root'), path: location.pathname, active: navigator.userActivation?.hasBeenActive, state: d?.state, cue: d?.playing, voices: d?.voices.length, due: d?.wants.length, hint: !!document.querySelector('[data-testid=music-hint]'), loud: (window.__rec?.env ?? []).some((x) => x[1] > 1e-6), files: performance.getEntriesByType('resource').filter((r) => /doodle-lab.*theme/.test(r.name)).length, join: at(/Join with a code/), note: at(/Music off/) })); }, 200);
  const passive = async (w, h, url, opts) => { const p = await open(w, h, opts, strict); await p.addInitScript(spy); p.on('console', (m) => { if (m.text().startsWith('__s')) p.now = JSON.parse(m.text().slice(3)); }); await p.goto(`http://localhost:${PORT}${url}`, { waitUntil: 'commit' }); return p; };
  const tells = async (p, f, ms = 30_000) => { for (let i = 0; i < ms / 100; i++) { if (p.now && f(p.now)) return p.now; await sleep(100); } return null; };
  for (const g of [{ name: 'Pass the Doodle', base: '/doodle', cue: 'doodle_theme' }, { name: 'You Draw', base: '/youdraw', cue: 'youdraw_theme' }]) try {
    const say = (c, m) => ok(c, `${g.name}: ${m}`), you = g.base === '/youdraw';
    const room = async (p) => { if (you) { await p.getByRole('button', { name: "I'm the teacher" }).click(); await p.waitForFunction(() => window.__yd?.relay.status === 'open'); } else { await p.getByRole('button', { name: 'Create room' }).click(); await p.locator('label:has-text("I play too")').click(); await p.getByRole('button', { name: 'Create room' }).filter({ visible: true }).click(); await p.waitForFunction(() => window.__dd?.host.relay.status === 'open'); } };
    // 1. desde la página de juegos: el clic en la carta basta
    let p = await open(1280, 720, {}, strict); p.on('dialog', (d) => d.accept());
    await p.goto(`http://localhost:${PORT}/games`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => !document.querySelector('.intro')); await p.locator(`a[href="${g.base}"]`).first().click(); await p.waitForSelector('.dd-root');
    say(await sounds(p, g.cue), 'desde el menú suena sin otro toque'); await sleep(500); say(await p.getByTestId('music-hint').count() === 0, 'desde el menú no pide el clic');
    await p.screenshot({ path: path.join(shots, `${g.base.slice(1)}-pc.png`) });
    // 2. de la portada a la sala: la misma música, sin cortes y sin doble
    const a = await dbg(p); await room(p); await sleep(1200); const b = await dbg(p);
    say(b.voices.length === 1 && b.voices[0].start === a.voices[0].start, 'pasa a la sala con la misma música, sin cortarse ni doblarse');
    const { env } = await heard(p), now = await p.evaluate(() => performance.now()); let hole = 0, run = 0; for (const [, e] of slice(env, now - 2500, now - 300)) { run = e < 1e-6 ? run + 1 : 0; hole = Math.max(hole, run); } say(hole < 30, `sin silencios en el paso (el mayor, ${f1(hole * 2.9)} ms)`);
    // 3. en plena partida se cierra la sala: vuelve la portada con su tema, y al menú en silencio
    if (you) await p.evaluate(() => { const y = window.__yd; for (const [i, name] of ['Ana', 'Beto', 'Cata'].entries()) y.players.set('q' + i, { peer: 'q' + i, name, av: i * 999, score: 0, online: true, guessed: false, gain: 0, drawn: 0, lastGuess: 0 }); y.start(); });
    if (you) { await p.waitForFunction(() => window.__yd.phase === 'choose'); say((await dbg(p)).playing === 'y_choose', 'la partida sigue con sus piezas'); }
    await p.getByRole('button', { name: 'Close', exact: true }).click(); await p.waitForURL(`**${g.base}`); say(await sounds(p, g.cue) && (await dbg(p)).wants.length <= 2, 'al cerrar la sala queda solo el tema de la portada');
    // otra ventana encima: la portada descansa
    const hide = (v) => p.evaluate((x) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await hide(true); say(await silent(p), 'la portada calla con la página oculta'); await hide(false); say(await sounds(p, g.cue), 'y vuelve al mostrarse');
    await p.getByRole('link', { name: 'Back' }).click(); await p.waitForURL('**/games'); say(await silent(p) && !(await dbg(p)).wants.length, 'al salir del juego se detiene');
    await p.locator(`a[href="${g.base}"]`).first().click(); say(await sounds(p, g.cue), 'al volver a entrar suena otra vez'); await p.context().close();
    // 4. enlace directo y recarga
    p = await passive(1280, 720, g.base); const d0 = await tells(p, (x) => x.root && x.hint);
    say(d0 && d0.state === 'suspended' && !d0.active && !d0.loud, `enlace directo: el navegador espera un toque y la portada lo dice (${JSON.stringify(p.now)})`); await sleep(2500); await p.mouse.click(300, 690);
    say((await tells(p, (x) => x.loud && x.cue === g.cue && x.voices === 1, 6000)) != null, 'enlace directo: suena con un clic en cualquier parte');
    const d1 = await dbg(p); say(d1.cur - d1.voices[0].start < 3 && Math.abs(d1.voices[0].start - d1.voices[0].zero - (you ? 63.75 : 63.5)) < 0.05, 'enlace directo: empieza en su primera nota'); await sleep(500); say(await p.getByTestId('music-hint').count() === 0, 'enlace directo: el aviso se va');
    p.now = null; await p.reload({ waitUntil: 'commit' }); const r0 = await tells(p, (x) => x.root && x.note && x.state && (x.hint || x.loud)); console.log('   al recargar, antes de tocar:', JSON.stringify(r0));
    // 5. el botón ♪: si la música espera, el primer toque la enciende; después la apaga, y queda apagada al recargar
    if (!r0.loud) { await sleep(1200); await p.mouse.click(...p.now.note); say((await tells(p, (x) => x.loud && x.voices === 1, 6000)) != null, 'recarga: el primer toque, aunque sea en ♪, la enciende'); }
    await p.getByRole('button', { name: 'Music off' }).click(); say(await silent(p), 'el botón ♪ la apaga'); p.now = null; await p.reload({ waitUntil: 'commit' }); await tells(p, (x) => x.root && x.state); await sleep(1500); await p.mouse.click(300, 690); await sleep(1200);
    say(!p.now.loud && !p.now.hint, 'apagada se queda apagada al recargar'); await room(p); await sleep(700); say(await silent(p), 'y también en la sala'); await p.getByRole('button', { name: 'Music on' }).click(); say(await sounds(p, g.cue), '♪ la enciende en la sala'); await p.context().close();
    // 6. celular
    const tel = { isMobile: true, hasTouch: true };
    p = await passive(390, 844, g.base, tel); await tells(p, (x) => x.root && x.join && x.state); await sleep(2500); say(p.now.files === 0 && !p.now.active, 'celular con enlace directo: no descarga música'); await p.touchscreen.tap(...p.now.join); const j = await tells(p, (x) => /join$/.test(x.path)); await sleep(1500);
    say(j && !p.now.loud && p.now.files === 0 && !p.now.due, 'celular: unirse con código no suena ni un instante'); await p.touchscreen.tap(195, 20); await sleep(1200); say(!p.now.loud && p.now.files === 0, 'celular: la página de unirse sigue callada'); await p.context().close();
    p = await passive(390, 844, g.base, tel); await tells(p, (x) => x.root && x.join && x.state); await sleep(2500); await p.screenshot({ path: path.join(shots, `${g.base.slice(1)}-celular.png`) }); await p.touchscreen.tap(195, 130); say((await tells(p, (x) => x.loud && x.cue === g.cue && x.voices === 1, 8000)) != null, 'celular: la portada suena con un toque');
    await p.getByRole('button', { name: 'Join with a code' }).tap(); await p.waitForURL('**/join'); say(await silent(p), 'celular: al unirse se calla'); await p.context().close();
    p = await open(360, 640, { isMobile: true, hasTouch: true }, strict); await p.go(g.base); say(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'celular de 360 px: nada se sale a lo ancho'); await p.screenshot({ path: path.join(shots, `${g.base.slice(1)}-360.png`) }); await p.context().close();
  } catch (e) { ok(false, `${g.name}: ${String(e.stack || e).slice(0, 600)}`); }
  await strict.close();
}
const only = process.argv[2];
for (const f of [cover, show, doodle, phone].filter((x) => !only || x.name === only)) try { console.log(f.name); await f(); } catch (e) { fail++; console.log('  FAIL ', f.name, String(e.stack || e).slice(0, 700)); }
ok(!errors.length, 'consola sin errores ' + [...new Set(errors)].slice(0, 5).join(' | '));
console.log(`Banda sonora en vivo: ${pass} bien, ${fail} mal`);
await browser.close(); await server.close(); relay.kill(); process.exit(fail ? 1 : 0);
