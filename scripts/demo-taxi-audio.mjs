/**
 * Graba una carrera de Taxi Rush tal como suena (voces, efectos, música y mezcla del juego) en un WAV,
 * con un piloto automático y sin esperar al reloj: la partida de verdad mueve un OfflineAudioContext.
 *   node scripts/demo-taxi-audio.mjs --out /ruta/demo.wav [--secs 62] [--seed 3] [--dir <build>] [--sin voice|sfxTalk|musicTalk]
 * (La voz del sistema, que lee la pista y el destino, no pasa por Web Audio: no sale en el WAV.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world')));
const PORT = +arg('port', 5413), SECS = +arg('secs', 62), SEED = +arg('seed', 3), OUT = path.resolve(arg('out', 'demo.wav'));
const server = await serve(DIR, PORT), browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
await ctx.addInitScript(([secs, seed]) => {
  localStorage.setItem('da-world:quality', 'low');
  let s = seed * 7919 + 1;
  Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // the game gets this one when it asks for an AudioContext, and believes that it is running
  const off = new OfflineAudioContext(2, 44100 * secs, 44100);
  window.__real = { suspend: off.suspend.bind(off), resume: off.resume.bind(off) };
  Object.defineProperty(off, 'state', { get: () => 'running' });
  off.resume = off.suspend = off.close = () => Promise.resolve();
  window.__off = off;
  window.AudioContext = function () { return off; };
}, [SECS, SEED]);
const p = await ctx.newPage();
p.setDefaultTimeout(300000);
p.on('pageerror', (e) => console.log('ERROR', String(e.stack || e).slice(0, 300)));
await p.goto(`http://localhost:${PORT}/modules/da-world/taxi.html`);
await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
await p.mouse.click(5, 5);
await p.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 1; t.start(); });
await p.waitForFunction(() => window.__taxi().active && window.__taxi().street);

const got = await p.evaluate(async ([secs, off_]) => {
  const t = window.__taxi(), e = window.__engine, w = t.world, off = window.__off, real = window.__real, log = [];
  const sleep = window.setTimeout.bind(window), DT = (128 * 6) / 44100;
  e.stop(); e.start = () => {}; t.governor.tick = () => {};
  const idle = async () => { for (let i = 0; i < 200 && t.bank.busy; i++) await new Promise((r) => sleep(r, 50)); };

  // timers and the wall clock go with the recording
  let jobs = [], id = 1e6, T = 0;
  const wall = performance.now(), clear = window.clearTimeout.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => { if (!ms) return sleep(f, 0, ...a); jobs.push({ id: ++id, at: T + ms / 1000, f, a }); return id; };
  window.clearTimeout = (k) => { jobs = jobs.filter((j) => j.id !== k); clear(k); };
  performance.now = () => wall + T * 1000;

  // short fares, so that a minute has a whole one and more; the cab begins half a street from the first
  const c = t.car, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  t.shift.goal = t.settings.goal = 99;
  const shorten = () => {
    for (const q of t.passengers) if (!q.short) {
      q.short = 1;
      const k = w.places.map((_, i) => i).filter((i) => { const d = dist(w.places[i], q); return d > 110 && d < 190 && w.places[i].district !== 'coast'; });
      if (k.length) q.dest = k[q.id % k.length];
    }
  };
  const first = t.nearestWaiting(), n = w.nodes.find((q) => dist(q, first) > 45 && dist(q, first) < 80);
  c.reset(n.x, n.z, Math.abs(first.x - n.x) > Math.abs(first.z - n.z) ? (first.x > n.x ? Math.PI / 2 : -Math.PI / 2) : first.z > n.z ? 0 : Math.PI);

  const say = t.say;
  t.say = function (k) { log.push([+T.toFixed(2), k.persona, k.text || `(${k.sound})`]); return say.call(this, k); };
  t.reactions.on('*', (r) => log.push([+T.toFixed(2), 'evento', r.type]));

  let inp = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, cardAt = 0, el = 9, stuck = 0;
  t.input = () => inp; t.checkLights = () => {};
  const pilot = () => {
    const g = t.carrying ? w.places[t.carrying.dest] : t.nearestWaiting();
    if (!g) return { throttle: 0.4, brake: 0, steer: 0, handbrake: false, boost: false };
    const d = dist(g, c), q = d < 14 ? g : w.waypoint(c.x, c.z, c.yaw, g.x, g.z);
    let a = Math.atan2(q.x - c.x, q.z - c.z) - c.yaw;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    if (Math.abs(c.speed) < 1) stuck++; else stuck = Math.max(0, stuck - 2);
    if (stuck > 60) { if (stuck > 110) stuck = 0; return { throttle: 0, brake: 1, steer: a > 0 ? 1 : -1, handbrake: false, boost: false }; }
    const top = d < 11 ? 5 : d < 28 ? 13 : Math.abs(a) > 0.6 ? 15 : 99;
    return { throttle: c.speed < top ? 1 : 0, brake: c.speed > top + 4 ? 1 : 0, steer: a > 0.07 ? -1 : a < -0.07 ? 1 : 0, handbrake: Math.abs(a) > 0.45 && c.speed > 11, boost: !!t.carrying && Math.abs(a) < 0.12 && d > 45 };
  };
  /** The card is answered after reading it for a moment, and well. */
  const answer = () => {
    const all = [...document.querySelectorAll('.tx-opt[data-i]')];
    if (!all.length || document.querySelector('.tx-opt.ok')) { cardAt = 0; return; }
    if (!cardAt) { cardAt = T; return; }
    if (T - cardAt < 2.6) return;
    const name = t.carrying ? w.places[t.carrying.dest].name : '';
    (all.find((b) => name && b.textContent.includes(name)) ?? all[0]).click();
  };

  t.voices.seed = 987654321; // (the same words every time for the same --seed)
  shorten(); t.loadVoices(); await idle();
  clearInterval(t.audio.timer); t.audio.timer = -1; t.countdown = 0;
  if (off_) t.audio[off_].disconnect(); // (--sin voice|sfxTalk|musicTalk: the same ride without that bus, to measure the mix)
  let done;
  const end = new Promise((r) => { done = r; });
  const frame = async (k) => {
    T = off.currentTime; el += DT;
    const due = jobs.filter((j) => j.at <= T);
    jobs = jobs.filter((j) => j.at > T);
    for (const j of due) j.f(...j.a);
    answer(); shorten();
    inp = pilot(); t.update(DT, el); t.audio.pump();
    if (t.bank.busy) await idle();
    if ((k + 1) * DT < secs - 0.05) real.suspend((k + 1) * DT).then(() => frame(k + 1)); else done();
    real.resume();
  };
  real.suspend(DT).then(() => frame(1));
  const buf = await off.startRendering();
  await end;

  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(buf.length * 2);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  const b = new Uint8Array(pcm.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return { peak, log, data: btoa(s), money: t.money, drops: t.delivered };
}, [SECS, arg('sin', '')]);

const data = Buffer.from(got.data, 'base64'), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28);
h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat([h, data]));
fs.writeFileSync(OUT.replace(/\.wav$/, '.json'), JSON.stringify(got.log));
console.log(`${OUT}: ${(data.length / 176400).toFixed(1)} s, pico ${got.peak.toFixed(3)}, ${got.drops} entregas, $${got.money}`);
for (const l of got.log) if (l[1] !== 'evento' || arg('list', false)) console.log(`  ${String(l[0]).padStart(6)}  ${l[1].padEnd(8)} ${l[2]}`);
await browser.close(); server.close();
