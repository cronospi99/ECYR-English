/** Las voces de Taxi Rush en la partida real (la usa scripts/test-taxi-voices.mjs). Sin pintar cuadros: solo se oye. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lab.mjs';

const EVENTS = { nearMiss: { side: 1, speed: 18, combo: 1 }, crash: { what: 'wall', speed: 8 }, crashHard: { what: 'wall', speed: 20 }, drift: { side: 1, speed: 15 }, jump: { speed: 20, vy: 6, ramp: true }, bigAir: { seconds: 0.9, height: 3 }, boost: { kind: 'turbo', speed: 20 }, redLight: { speed: 12 }, offRoad: { seconds: 1, where: 'beach' }, wrongWay: { metres: 90 }, shortcut: { saved: 20 }, timeLow: { left: 9, last: false }, arriveFast: { fare: 30, tip: 20, left: 30 }, tip: { tip: 20 }, idleChat: { quiet: 9 } };

export default async function browserPart({ ok, launch, serve, DIR, PORT, MAN }) {
  const server = await serve(DIR, PORT), browser = await launch(), URL_ = `http://localhost:${PORT}/modules/da-world/taxi.html`;
  /** A page of the game, with its shift begun and its frames in our hands. */
  const open = async (name, { init, route } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 } }), errors = [], files = [];
    await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort()); if (route) await ctx.route(/voices\/.*\.mp3/, route);
    await ctx.addInitScript(() => { localStorage.getItem('da-world:quality') || localStorage.setItem('da-world:quality', 'low'); }); if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.setDefaultTimeout(90000);
    p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    p.on('request', (r) => { if (/voices\//.test(r.url())) files.push(r.url().split('/').pop()); });
    const begin = async () => {
      await p.goto(URL_); await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title')).catch((e) => { throw new Error(`${name}: no llega al menú. ${errors.join(' | ')} ${e.message}`); }); const before = files.length;
      await p.mouse.click(5, 5); await p.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 1; t.start(); });
      await p.waitForFunction(() => window.__taxi().active && window.__taxi().street, null, { timeout: 120000 });
      await p.evaluate(() => {
        const e = window.__engine, t = window.__taxi(); e.stop(); e.start = () => {}; let el = 9, last = performance.now(); t.countdown = 0; t.checkLights = () => {}; t.tryPickup = () => {}; t.modal = null;
        window.__pump = setInterval(() => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; el += dt; t.shiftTime = 99; for (const f of e.updates) f(dt, el); }, 30);
        window.__log = []; window.__live = 0; window.__over = 0; const say = t.say, unsay = t.unsay;
        t.say = function (k) { if (window.__live) window.__over++; window.__live = 1; say.call(this, k); window.__log.push({ id: k.id, text: k.text, es: k.es, event: k.event, who: k.who, shown: t.caption.on ? t.caption.text : null, small: document.querySelector('.tx-bubble small')?.textContent ?? '', heard: t.heard, seconds: k.seconds, mouth: 0, duck: 1, level: 0, t0: performance.now() }); };
        t.unsay = function (k, f) { window.__live = 0; window.__log.at(-1).t1 = performance.now(); unsay.call(this, k, f); };
        const A = t.audio; if (A.context) { const an = A.context.createAnalyser(); an.fftSize = 1024; A.voice.connect(an); const d = new Float32Array(1024); setInterval(() => { const l = window.__log.at(-1); if (!l || !window.__live) return; an.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; l.level = Math.max(l.level, Math.sqrt(s / 1024)); l.mouth = Math.max(l.mouth, A.mouth()); l.duck = Math.min(l.duck, A.musicTalk.gain.value); }, 40); }
      });
      return before;
    };
    return { p, ctx, errors, files, begin };
  };
  const quiet = (p) => p.waitForFunction(() => !window.__taxi().voices.busy, null, { timeout: 15000 });
  /** Each kind of event with somebody aboard, one after another, with nothing resting. */
  const fire = async (p, list) => {
    await p.evaluate(() => { const t = window.__taxi(); t.reactions.riding = true; });
    for (const type of list) { await p.evaluate(([k, d]) => { const t = window.__taxi(), V = t.voices; V.rests.clear(); V.budget = 2; V.quietFrom = -99; V.lastSound = -99; t.reactions.riding = true; t.events.emit(k, d); }, [type, EVENTS[type]]); await p.waitForTimeout(500); await quiet(p); }
    return p.evaluate(() => window.__log);
  };

  console.log('En la partida, con sonido');
  { const g = await open('normal'), before = await g.begin(), p = g.p;
    await p.waitForFunction(() => window.__taxi().bank.ready('driver') && window.__taxi().bank.people.length >= 2, null, { timeout: 60000 });
    ok(before === 0 && g.files[0] === 'voices.json' && g.files[1] === 'driver.mp3', `no se baja ninguna voz antes de empezar; después, por orden: ${g.files.join(', ')}`);
    ok(await p.evaluate(() => window.__taxi().audio.running), 'el audio arranca con el primer toque');
    const clip = await p.evaluate(() => { const t = window.__taxi(), c = t.bank.clip('drv-crash-1'); return { s: c.seconds, max: Math.max(...c.loud), n: c.loud.length }; }); ok(Math.abs(clip.s - MAN.driver.clips['drv-crash-1'][1]) < 0.02 && clip.max > 200, `la grabación se corta por donde dice el manifiesto (${clip.s.toFixed(2)} s)`);
    const log = await fire(p, Object.keys(EVENTS)), words = log.filter((l) => l.text && l.id), heard = log.filter((l) => l.heard);
    ok(words.length >= 8 && words.every((l) => l.shown === l.text && l.small === l.es && l.es), `el subtítulo es la frase que suena, con su español (${words.length} frases, ${log.length - words.length} exclamaciones)`);
    ok(heard.length === log.length && heard.every((l) => l.level > 0.01), `todas se oyen (volumen ${Math.min(...heard.map((l) => l.level)).toFixed(3)}–${Math.max(...heard.map((l) => l.level)).toFixed(3)})`);
    ok(heard.filter((l) => l.seconds > 0.6).every((l) => l.mouth > 0.4), 'la boca sigue el volumen de la grabación'); ok(heard.filter((l) => l.t1 - l.t0 > 500).every((l) => l.duck < 0.6), `la música baja mientras hablan (hasta ${Math.min(...heard.map((l) => l.duck)).toFixed(2)})`);
    ok(await p.evaluate(() => window.__over === 0), 'nunca dos a la vez');
    // passengers of every kind, one after another: the memory does not grow
    const mem = await p.evaluate(async () => { const t = window.__taxi(), out = []; for (const who of ['elegant', 'eager', 'business', 'tourist', 'grandpa', 'elegant']) { t.voices.rider = who; t.bank.want(['driver', who]); for (let i = 0; i < 100 && !(t.bank.ready(who) && t.bank.ready('driver')); i++) await new Promise((r) => setTimeout(r, 100)); out.push([t.bank.people.length, t.bank.bytes]); } return out; });
    ok(mem.every((m) => m[0] <= 4 && m[1] < 17e6), `memoria: como mucho ${Math.max(...mem.map((m) => m[0]))} personas y ${(Math.max(...mem.map((m) => m[1])) / 1e6).toFixed(1)} MB (las seis enteras a 48 kHz serían ${(Object.values(MAN).reduce((q, v) => q + Math.max(...Object.values(v.clips).map((c) => c[0] + c[1])), 0) * 48000 * 4 / 1e6).toFixed(0)} MB)`);
    // a call comes in: the next tap brings the sound back
    const back = await p.evaluate(async () => { const t = window.__taxi(); await t.audio.context.suspend(); return t.audio.context.state; }); await p.mouse.click(500, 300); await p.waitForTimeout(300); ok(back === 'suspended' && await p.evaluate(() => window.__taxi().audio.running), 'tras una interrupción, el siguiente toque devuelve el sonido');
    // the sound card
    await p.evaluate(() => document.querySelector('.tx-music').click()); await p.waitForSelector('.tx-modal.sound'); for (let i = 0; i < 5; i++) await p.click('[data-k="voices-"]'); await p.click('[data-k="music-"]'); await p.click('[data-k="ok"]');
    await p.waitForTimeout(200); const mix = await p.evaluate(() => ({ saved: JSON.parse(localStorage.getItem('taxi.mix')), v: window.__taxi().audio.voices, paused: window.__taxi().paused })); ok(mix.saved.voices === 0 && Math.abs(mix.saved.music - 0.6) < 0.01 && mix.v === 0 && !mix.paused, `volúmenes por separado y guardados: ${JSON.stringify(mix.saved)}`);
    const n0 = await p.evaluate(() => window.__log.length), silent = (await fire(p, ['crashHard', 'jump', 'redLight', 'arriveFast'])).slice(n0); ok(silent.length > 0 && silent.every((l) => !l.heard && l.text && l.shown === l.text), `con las voces apagadas quedan los subtítulos (${silent.length})`);
    await p.keyboard.press('m'); await p.waitForTimeout(400); const muted = await p.evaluate(() => ({ m: window.__taxi().audio.muted, out: window.__taxi().audio.out.gain.value })); await p.keyboard.press('m'); await p.waitForTimeout(100); ok(muted.m && muted.out < 0.05 && !(await p.evaluate(() => window.__taxi().audio.muted)), 'la tecla M calla todo y lo devuelve');
    ok(!g.errors.length, `errores de consola: ${g.errors.length} ${g.errors.slice(0, 2).join(' | ')}`);
    g.files.length = 0; await g.begin(); await p.waitForTimeout(2500); ok(await p.evaluate(() => window.__taxi().audio.voices === 0) && !g.files.length, 'al volver a entrar se recuerda, y con las voces apagadas no se baja ningún mp3');
    // in class: apart from playing alone
    const cls = await p.evaluate(() => { const a = window.__taxi().audio; a.setVolume('voices', 1); a.setClass(true); const c = { ...a.mix }; a.setClass(false); return { c, alone: a.mix.voices }; }); ok(cls.c.voices === 0 && cls.c.effects === 0.7 && cls.c.music === 0.6 && cls.alone === 1, `en clase: voces ${cls.c.voices}, efectos ${cls.c.effects}, música ${cls.c.music}; a solas sigue en ${cls.alone}`);
    await g.ctx.close(); }

  const junk = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 73) & 255));
  for (const [name, opt] of [
    ['mp3 que no están (404)', { route: (r) => r.fulfill({ status: 404, body: '' }) }],
    ['mp3 rotos', { route: (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', body: junk }) }],
    ['sin Web Audio ni voz del sistema', { init: () => { for (const k of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'webkitOfflineAudioContext', 'speechSynthesis']) { delete window[k]; delete Window.prototype[k]; if (k in window) console.error('sigue ahí: ' + k); } } }],
  ]) {
    const g = await open(name, opt); await g.begin(); await g.p.waitForTimeout(1500);
    const log = await fire(g.p, ['crashHard', 'jump', 'redLight', 'arriveFast', 'tip', 'timeLow']), st = await g.p.evaluate(() => { const t = window.__taxi(); for (const s of ['cash', 'horn', 'crash', 'swish', 'doorOpen', 'turbo']) t.audio.play(s, 1, 0); return { active: t.active, bytes: t.bank.bytes, over: window.__over }; });
    ok(!g.errors.length && st.active && st.bytes === 0 && !st.over && log.length >= 3 && log.every((l) => l.shown === l.text && l.text && !l.heard), `${name}: el juego sigue, ${log.length} subtítulos, ${g.errors.length} errores ${g.errors.slice(0, 2).join(' | ')}`);
    await g.ctx.close();
  }
  await browser.close(); server.close(); void fs; void path; void ROOT;
}
