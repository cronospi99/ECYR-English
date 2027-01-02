#!/usr/bin/env node
/* Banda sonora: el reproductor (src/lib/soundtrack/conductor.ts) con un reloj de mentira, los archivos y la ruleta.
   node scripts/test-soundtrack.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({ load(url, ctx, next) { if (!url.endsWith('.ts')) return next(url, ctx); return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(fs.readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }; } });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, e = 0.002) => Math.abs(a - b) <= e;

/* ---- reloj y Web Audio de mentira: performance.now() y currentTime avanzan juntos */
let ms = 1000, state = 'suspended', lag = 0;
globalThis.performance.now = () => ms;
const param = (v = 1) => ({ value: v, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(x, t) { this.last = [x, t]; }, cancelScheduledValues() {} });
const node = () => ({ gain: param(), connect() {}, disconnect() {}, threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
const played = [];
let ctx;
class Ctx {
  constructor() { ctx = this; this.t0 = ms; this.outputLatency = lag; this.destination = {}; }
  get state() { return state; } get currentTime() { return (ms - this.t0) / 1000; }
  createGain() { return node(); } createDynamicsCompressor() { return node(); }
  createBufferSource() { const s = { ...node(), start(t, off, len) { Object.assign(s, { t, off, len }); played.push(s); }, stop(t) { s.end = t ?? 0; } }; return s; }
  resume() { state = 'running'; this.onstatechange?.(); return Promise.resolve(); } suspend() { return Promise.resolve(); }
  decodeAudioData(d) { return Promise.resolve(d.buf); }
}
globalThis.AudioContext = Ctx; globalThis.OfflineAudioContext = Ctx;
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
const DELAY = 1105; // muestras de silencio que añade el decodificador
globalThis.fetch = (u) => { const d = new Float32Array(44100 * 90); d[Math.round(0.05 * 44100) + DELAY] = 0.9; return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ buf: { sampleRate: 44100, duration: 90, u, getChannelData: () => d } }) }); };
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };

const { Conductor } = await import(new URL('../src/lib/soundtrack/conductor.ts', import.meta.url));
const { wheelCurve } = await import(new URL('../src/features/youdraw/wheel.ts', import.meta.url));
const score = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/components/doodlelab/music/score.json'), 'utf8'));
const HEAD = score.head + DELAY / 44100;
const b = new Conductor(score, '/x/');
const live = () => played.filter((s) => s.end === undefined);

// 1. antes del primer toque no suena nada; al tocar, entra donde debería ir
b.play('doodle_theme', { at: ms }); await settle();
ok(!played.length, 'sin toque no hay sonido');
ms += 3000; b.unlock(); await settle();
ok(played.length === 1 && near(played[0].off, HEAD + 3, 0.02), `al tocar 3 s después entra en el segundo 3 (${played[0]?.off - HEAD})`);
ok(near(played[0].loopEnd - played[0].loopStart, 64), 'el ciclo dura 32 compases exactos');
// 2. una pieza nueva reemplaza a la anterior en su momento, y una futura queda programada
ms += 1000; const t1 = ms + 500; b.play('d_write', { at: t1 });
ok(near(played.at(-1).t, (t1 - ctx.t0) / 1000) && near(played.at(-1).off, HEAD) === false || played.length === 1, 'no suena antes de descargarse'); await settle();
ok(played.length === 2 && near(played[1].t, (t1 - ctx.t0) / 1000) && near(played[1].off, HEAD), 'la siguiente empieza en su instante exacto');
ok(played[0].end >= played[1].t, 'la anterior sale justo ahí');
// 3. los últimos diez segundos caen en compás aunque el turno dure un número impar de segundos
ms = t1 + 200; const start = ms, end = start + 45_000; b.play('d_describe', { at: start, barAt: end - 10_000 }); b.play('d_hurry', { at: end - 10_000 }); await settle();
const d = played.find((s) => s.buffer.u.includes('d-describe')), h = played.find((s) => s.buffer.u.includes('d-hurry'));
const beatAtHurry = ((d.off - HEAD) + (h.t - d.t)) * 2;
ok(near(beatAtHurry % 4, 0, 0.01) || near(beatAtHurry % 4, 4, 0.01), `el cambio a los últimos 10 s cae en compás (${beatAtHurry % 4})`);
ok(near(h.t + 10, (end - ctx.t0) / 1000), 'la pieza de los últimos 10 s termina con el reloj');
// 4. si el turno acaba antes, lo programado se cancela
ms += 5000; b.play('d_draw', { at: ms }); await settle();
ok(h.end !== undefined && d.end !== undefined && live().length === 1, 'acabar antes cancela lo que estaba programado');
b.play('d_draw', { at: ms }); await settle(); ok(live().length === 1, 'pedir lo mismo dos veces no lo duplica');
// 5. efectos: en su instante y en la división del pulso
await b.load(); ms += 130; const n0 = played.length, at = b.hit('tube', { grid: 0.25 });
ok(played.length === n0 + 1 && near((at - b.next(0.25)) % 125, 0, 0.5) && at >= ms - 46 && at <= ms + 125, `efecto en la semicorchea siguiente (${at - ms} ms)`);
ok(near(played.at(-1).off, HEAD + score.sheet.tube[0]), 'sale el trozo correcto de la hoja');
const big = b.hit('finale', { duck: 0 }); ok(big != null, 'final'); const f = played.at(-1); b.hush(); ok(f.end !== undefined, 'hush corta el final');
// 6. apagar y encender la música la deja en su sitio
b.setMusic(false); await settle(); ok(!live().some((s) => s.loop), 'apagada'); ms += 4000; b.setMusic(true); await settle();
const back = live().filter((s) => s.loop).at(-1); ok(back && near(back.off - HEAD, 4.13, 0.03), `al volver sigue en su sitio (${back && back.off - HEAD})`);
// 7. portada: espera al primer toque y empieza en su primera nota, una sola vez
{
  state = 'suspended'; const warm = new Ctx(), c = new Conductor(score, '/c/', undefined, { warm: () => warm }), at0 = played.length; let seen = 0;
  c.watch(() => seen++); c.play('doodle_theme', { from: -1, fresh: true }); await settle(); ms += 40_000; await settle();
  ok(played.length === at0 && c.due === 'doodle_theme', 'portada: callada hasta el primer toque'); c.unlock(); await settle();
  const v = played.at(-1); ok(played.length === at0 + 1 && near(v.off, HEAD + 63.5, 0.002) && near(v.t - warm.currentTime, 0.03, 0.005), `portada: con el toque empieza desde el principio (${v.off - HEAD})`);
  ok(c.C === warm && seen > 0, 'portada: usa el reproductor que ya abrió el toque del menú');
  ms += 5000; c.setMusic(false); ms += 1000; c.setMusic(true); await settle(); ok(near(played.at(-1).off - HEAD, 63.5 + 6 - 64, 0.05), `portada: después sigue en su sitio (${played.at(-1).off - HEAD})`);
}
// 8. archivos y ruleta
const dir = path.join(ROOT, 'public/audio/doodle-lab'), files = [score.effects, ...Object.values(score.cues).map((c) => c.src)];
ok(files.every((x) => fs.existsSync(path.join(dir, x))), 'están todos los archivos'); ok(fs.readdirSync(dir).filter((x) => x.endsWith('.mp3')).length === files.length, 'no sobra ninguno');
ok(fs.existsSync(path.join(ROOT, 'public/audio/hoodie-weather.mp3')), 'la canción anterior sigue en el repositorio');
const src = ['src/features/doodle/fx/sfx.ts', 'src/features/youdraw/sfx.ts'].map((x) => fs.readFileSync(path.join(ROOT, x), 'utf8')).join('');
for (const [, k] of src.matchAll(/'((?:d|y|doodle|youdraw)_\w+)'/g)) ok(score.cues[k], `pieza ${k}`);
for (const k of ['spin', 'land', 'go', 'womp', 'turn', 'close', 'tick', 'tock', 'countdown', 'stage', 'finale', 'tube', 'draw', 'page', ...[1, 2, 3, 4].flatMap((i) => ['join' + i, 'key' + i]), ...[1, 2, 3, 4, 5, 6].map((i) => 'ok' + i), 'ping1', 'ping2', 'ping3']) ok(score.sheet[k], `efecto ${k}`);
const PINS = [2, 2.25, 2.5, 2.75, 3, 10 / 3, 11 / 3, 4, 4.5, 5];
for (let total = 27; total < 64; total++) {
  const w = wheelCurve(total); let last = 0, up = true; for (let x = 0; x <= 6; x += 0.01) { const v = w(x); if (v < last - 1e-9) up = false; last = v; }
  ok(up && near(w(0), 0.5) && near(w(6), total + 0.5) && PINS.every((p, i) => near(w(p), total - 9 + i, 1e-6)), `ruleta de ${total} pines: sin retroceder y a ritmo`);
}
console.log(`Banda sonora: ${pass} bien, ${fail} mal`);
process.exit(fail ? 1 : 0);
