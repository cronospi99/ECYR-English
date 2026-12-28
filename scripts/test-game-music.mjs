/* The shared clock of music and effects (src/lib/soundtrack/pulse.ts), the tune box and the copies for the games that
   do not go through Vite. No sound card: numbers only.   node scripts/test-game-music.mjs   (npm run test:game-music) */
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { stripTypeScriptTypes } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-'));
for (const f of ['pulse', 'tunes']) fs.writeFileSync(path.join(dir, f + '.mjs'), stripTypeScriptTypes(fs.readFileSync(path.join(ROOT, 'src/lib/soundtrack', f + '.ts'), 'utf8'), { mode: 'transform' }).replace("'./pulse'", "'./pulse.mjs'"));
const load = (f) => import(pathToFileURL(path.join(dir, f + '.mjs')).href);
const { Pulse, BAR, tune, rung } = await load('pulse');
let seed = 9; const rnd = (a, b) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);

// 1. a clock that ends falls on the first beat of a bar, its last seconds on beats, and the tempo bends less than 5 %
let cases = 0, worst = 0;
for (let i = 0; i < 1200; i++) {
  const bpm = rnd(84, 150), p = new Pulse(bpm), secs = i % 3 ? 10 : 5; p.start(0);
  const warm = rnd(0, 20); while (p.t < warm) p.take();
  const T = p.t + rnd(secs + 25, 90); p.land(T, { secs, bpm: 120 }); const steps = []; while (p.t < T + 4) steps.push(p.take());
  const hit = steps.find((s) => Math.abs(s.t - T) < 0.002); assert(hit && hit.n % BAR === 0, `zero off the bar at ${bpm.toFixed(1)} bpm`);
  for (let k = 1; k < secs; k++) { const e = Math.min(...steps.filter((s) => s.n % 4 === 0).map((s) => Math.abs(s.t - (T - k)))); worst = Math.max(worst, e); }
  for (const s of steps) if (s.t < T - secs - 0.01) assert(Math.abs(s.d * bpm / 15 - 1) < 0.05, 'the tempo bends too much');
  assert(Math.abs(steps[steps.length - 1].d - 15 / bpm) < 1e-9, 'its own tempo comes back'); cases++;
}
assert(worst < 0.003, `a second falls ${Math.round(worst * 1000)} ms off its beat`);

// 2. what the player causes sounds at once; the rest of its notes, on the grid and in order
for (let i = 0; i < 400; i++) {
  const p = new Pulse(rnd(84, 150)); p.start(0); while (p.t < 7) p.take();
  const t = rnd(1, 6.5), r = p.run(t, 4); assert.equal(r[0], t);
  for (let k = 1; k < 4; k++) { assert(r[k] > r[k - 1]); const s = p.step(r[k]); assert(Math.abs(s - Math.round(s)) < 1e-6); }
  assert(p.snap(t, 4) >= t && p.snap(t, 4) - t <= 4 * p.d + 1e-9);
}

// 3. effects in key
const pc = (f) => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12;
for (const notes of [[0, 4, 7], [2, 5, 9], [4, 7, 11, 2]]) for (let f = 90; f < 3000; f *= 1.07) { const g = tune(f, notes); assert(notes.includes(pc(g))); assert(Math.abs(Math.log2(g / f)) < 0.5); }
for (let i = 1; i < 10; i++) assert(rung(i, 60, [0, 4, 7]) > rung(i - 1, 60, [0, 4, 7]));

// 4. the tune box plays whole songs and every effect without a wrong number (a sound card that only takes notes)
const bad = []; let made = 0;
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k === 'value' ? o.value : (...a) => { if (a.some((x) => typeof x !== 'number' || !Number.isFinite(x)) || (String(k).startsWith('exponential') && !(a[0] > 0))) bad.push([k, a]); }), set: (o, k, v) => { if (!Number.isFinite(v)) bad.push([k, v]); o[k] = v; return true; } });
const node = () => { made++; const o = {}; return new Proxy(o, { get: (_, k) => { if (k in o) return o[k]; if (['gain', 'frequency', 'detune', 'Q', 'delayTime', 'pan', 'threshold', 'ratio', 'attack', 'release', 'knee'].includes(k)) return (o[k] = param()); if (k === 'getChannelData') return () => new Float32Array(8); return (...a) => { if (k === 'start' && !(a[0] >= 0)) bad.push([k, a]); }; } }); };
const card = { currentTime: 0, sampleRate: 48000, state: 'running', destination: {}, resume: async () => {}, suspend: async () => {} };
globalThis.window = { AudioContext: function () { return new Proxy(card, { get: (o, k) => (k in o ? o[k] : String(k).startsWith('create') ? node : undefined) }); } };
const ticks = new Map(); let id = 0; const si = globalThis.setInterval; globalThis.setInterval = (f) => { ticks.set(++id, f); return id; }; globalThis.clearInterval = (i) => ticks.delete(i);
const { TuneBox } = await load('tunes');
for (const t of ['fair', 'catwalk', 'house', 'stroll']) {
  const b = new TuneBox(), from = made; b.play(t);
  for (let k = 0; k < 2400; k++) { card.currentTime += 0.025; if (k === 700) b.setScene('think'); if (k > 700 && k % 90 === 0) b.fx(['right', 'wrong', 'drop', 'tap', 'step', 'go', 'win'][(k / 90) % 7], k % 4); if (k === 900) b.setTalking(true); if (k === 1000) b.setTalking(false); if (k === 1500) b.setScene('end'); if (k === 1900) b.setScene('menu'); for (const f of [...ticks.values()]) f(); }
  assert(made - from > 1500, `${t} hardly plays`); b.setMusic(false); assert.equal(ticks.size, 0); b.setMusic(true); assert.equal(ticks.size, 1); b.play(null); assert.equal(ticks.size, 0);
}
globalThis.setInterval = si; assert.deepEqual(bad.slice(0, 3), []);

// 5. the copies are up to date
execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-pulse.mjs'), '--check'], { stdio: ['ignore', 'inherit', 'ignore'] });
fs.rmSync(dir, { recursive: true, force: true });
console.log(`Music and effects of the games: ${cases} clocks end on a bar (seconds within ${(worst * 1000).toFixed(1)} ms of a beat), four tunes play clean`);
