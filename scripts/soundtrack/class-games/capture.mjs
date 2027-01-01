/* Reads the notes of the soundtracks the games already had (they were played live, step by step, in Web Audio) and
   writes them as data, so the studio (band.py) can play the same tunes with real instruments.
     node scripts/soundtrack/class-games/capture.mjs > notes.json
   Every instrument of those files is replaced by a recorder: [instrument, beat, midi, beats long, loudness, extra]. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const S = path.join(ROOT, 'src/features/events/soundtracks');
let log = [], spb = 1;
globalThis.__rec = (name, a) => { log.push([name, a]); };
Math.random = () => 0.99; // no random crackle
const LOCAL = { bhangra: ['dagga', 'tilli', 'reed'], cellphone: ['ping', 'vinyl'], checkup: ['marimba', 'beep', 'lub'], circuit: ['saw', 'zap'], diwali: ['bass', 'lead'], gardenparty: ['bell', 'bass', 'tamb'],
  glitchhop: ['lead', 'wob', 'pbass', 'subb', 'snare', 'vox', 'blip', 'stab', 'stutter', 'tapeStop', 'riser'], royal: [], ragtime: ['note', 'noise'] };
const ENGINE = ['env', 'tone', 'noise', 'kick', 'clap', 'hat', 'sitar', 'pluck', 'brass', 'timpani', 'epiano', 'sub', 'pad'];
const FILES = Object.fromEntries(Object.keys(LOCAL).map((n) => [n, n === 'ragtime' ? path.join(ROOT, 'src/features/events/menu/music.ts') : path.join(S, n + '.ts')]));
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('@/')) { if (/engine$|audio$/.test(spec)) return { url: 'stub:engine', shortCircuit: true }; }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (url === 'stub:engine') return { format: 'module', shortCircuit: true, source: `export const mtof=(m)=>440*2**((m-69)/12);export const ctx=()=>null,out=()=>null,noiseBuf=()=>null;` + ENGINE.map((f) => `export const ${f}=(...a)=>globalThis.__rec('${f}',a.slice(1));`).join('') };
    if (!url.endsWith('.ts')) return next(url, ctx);
    let src = stripTypeScriptTypes(fs.readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' });
    const id = Object.keys(FILES).find((k) => pathToFileURL(FILES[k]).href === url);
    for (const f of LOCAL[id] ?? []) {
      src = src.replace(new RegExp(`function ${f}\\(`), `const ${f}=(...a)=>globalThis.__rec('${f}',a.slice(1));function __${f}(`).replace(new RegExp(`const ${f} ?= ?\\(k`), `const ${f}=(...a)=>globalThis.__rec('${f}',a.slice(1));const __${f} = (k`);
    }
    if (id === 'ragtime') src += '\nexport { schedule, LONG, PAIR };';
    return { format: 'module', shortCircuit: true, source: src };
  },
});
const f2m = (f) => Math.round((69 + 12 * Math.log2(f / 440)) * 100) / 100;
const r = (x) => Math.round(x * 1e4) / 1e4;
/** Arguments of each instrument → [midi, seconds, loudness, extra]. */
const READ = {
  kick: (t, v = 1) => [36, 0.2, v], clap: (t, v = 0.5) => [39, 0.2, v], hat: (t, open, v = 0.2) => [open ? 46 : 42, 0.1, v], sitar: (t, m, v = 0.32) => [m, 0.8, v], pluck: (t, m, v = 0.2) => [m, 0.6, v],
  brass: (t, m, d, v) => [m, d, v], timpani: (t, m, v) => [m, 1, v], epiano: (t, m, d, v) => [m, d, v], sub: (t, m, d, v) => [m, d, v], pad: (t, m, d, v) => [m, d, v],
  tone: (t, type, f0, f1, d, v) => [f2m(f0), d, v, f1 ? f2m(f1) : 0], noise: (t, d, type, f, q, v) => [Math.round(f), d, v, type],
  dagga: (t, v) => [36, 0.3, v], tilli: (t, v) => [60, 0.1, v], reed: (t, m, d, v) => [m, d, v], ping: (t, m, v = 0.1) => [m, 0.3, v], vinyl: () => null, marimba: (t, m, v) => [m, 0.4, v], beep: (t, m, v) => [m, 0.1, v], lub: (t, v) => [36, 0.3, v],
  saw: (t, m, d, v, a, b, type) => [m, d, v, type ?? 'sawtooth'], zap: (t, f, v = 0.07) => [f2m(f), 0.2, v], bell: (t, m, v) => [m, 1.4, v], tamb: (t, v) => [54, 0.1, v], bass: (t, m, d) => [m, d, 0.34], lead: (t, m, d, v) => [m, d, v ?? 0.1],
  wob: (t, m, d, rate, v) => [m, d, v, r(rate * spb)], pbass: (t, m, d, v) => [m, d, v], subb: (t, m, d, v) => [m, d, v], snare: (t, v = 1) => [38, 0.2, v], vox: (t, m, d, v, w = 'eh') => [m, d, v, w], blip: (t, m, v = 0.06) => [m, 0.07, v],
  stab: (t, ch, v = 0.05) => [ch.t, 0.18, v], stutter: (t, m, n, v = 0.06) => [m, n, v], tapeStop: (t, m, d) => [m, d, 0.18], riser: (t, d, v = 0.07) => [0, d, v],
};
const out = {};
for (const id of Object.keys(LOCAL)) {
  const mod = await import(pathToFileURL(FILES[id]).href); log = [];
  let bpm, steps;
  if (id === 'ragtime') {
    bpm = 128; steps = 32; let t = 0; for (let s = 0; s < 64; s++) { mod.schedule({ createOscillator: () => ({ frequency: {}, connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }) }, s, t); t += s % 2 === 0 ? mod.LONG : mod.PAIR - mod.LONG; }
    READ.note = (t, m, d, type, v) => [m, d, v, type]; READ.noise = (t, d, v, hz) => [hz, d, v, 'bandpass']; spb = 60 / bpm;
    out[id] = { bpm, beats: 32, notes: log.map(([n, a]) => { const [m, d, v, x] = READ[n](...a); return [n, r(a[0] / spb), m, r(d / spb), r(v), x ?? 0]; }) }; READ.noise = (t, d, type, f, q, v) => [Math.round(f), d, v, type]; continue;
  }
  const def = Object.values(mod).find((x) => x && x.bpm && x.step); bpm = def.bpm; steps = def.loop; spb = 60 / bpm; const sd = spb / 4;
  for (let s = 0; s < steps; s++) def.step({ dry: 'dry', bus: 'bus', c: { currentTime: 0 } }, s, s * sd, sd);
  const notes = [];
  for (const [n, a] of log) { const x = READ[n](...a); if (!x) continue; const [m, d, v, e] = x; notes.push([n, r(a[0] / spb), m, r(d / spb), r(v), e ?? 0]); }
  out[id] = { bpm, beats: steps / 4, notes };
}
// the chiptune of Phrasal Verb Roulette
{
  const { Chiptune } = await import(pathToFileURL(path.join(ROOT, 'src/features/roulette/music.ts')).href); const c = Object.create(Chiptune.prototype), notes = [], st = 60 / 174 / 4; spb = 60 / 174;
  const T = (n, t, m, d, v, x = 0) => notes.push([n, r(t / spb), typeof m === 'number' ? r(m) : m, r(d / spb), r(v), x]);
  Object.assign(c, { kick: (t, v) => T('kick', t, 36, .2, v), snare: (t, v) => T('snare', t, 38, .2, v), hat: (t, v, d) => T('hat', t, d > 0.1 ? 46 : 42, d, v), crash: (t) => T('crash', t, 49, 1.3, 1), riser: (t, d) => T('riser', t, 0, d, 1), sub: (t, f, d, v) => T('sub', t, f2m(f), d, v),
    wobble: (t, f, d, p, v) => T('wobble', t, f2m(f), d, v, r(p / spb)), lead: (t, f, d, v) => T('lead', t, f2m(f), d, v), blip: (t, f, v) => T('blip', t, f2m(f), .12, v), arp: (t, ch, n, v) => T('arp', t, f2m(110 * 2 ** (([ch[0], ch[1], ch[2], ch[0] + 12][n % 4] + 24) / 12)), st * .9, v) });
  for (let n = 0; n < 640; n++) c.play(n, n * st);
  out.chiptune = { bpm: 174, beats: 160, notes };
}
// the two loops of _arcade/loopmusic.js and the extra parts of Two Truths
{
  const B = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }, midi = (n) => { const m = /^([A-G]#?)(\d)$/.exec(n); return m ? 12 * (+m[2] + 1) + B[m[1]] : null; }, len = (a, i) => { let n = 1; while (a[(i + n) % a.length] === '.') n++; return n; };
  const grids = (parts) => { const notes = []; parts.forEach((p, k) => { for (let i = 0; i < 64; i++) { const t = k * 16 + i / 4, l = midi(p.lead[i]), b = midi(p.bass[i]), d = p.drums[i]; if (l) notes.push(['lead', t, l, len(p.lead, i) / 4, .09, 0]); if (b) notes.push(['bass', t, b, len(p.bass, i) / 4, .22, 0]); if (d === 'k') notes.push(['kick', t, 36, .2, .9, 0]); if (d === 's') notes.push(['snare', t, 38, .2, .35, 0]); if (d === 'h') notes.push(['hat', t, 42, .1, .12, 0]); } }); return notes; };
  const src = fs.readFileSync(path.join(ROOT, 'src/features/truths/audio.ts'), 'utf8'), a = src.indexOf('const seq ='), z = src.indexOf('if (import.meta.env?.DEV)');
  const SONG = new Function(stripTypeScriptTypes(src.slice(a, z), { mode: 'transform' }) + ';return SONG;')();
  out.sunny = { bpm: 124, beats: SONG.length * 16, notes: grids(SONG) };
  const lm = fs.readFileSync(path.join(ROOT, 'public/modules/_arcade/loopmusic.js'), 'utf8'), g = lm.slice(lm.indexOf('var TUNES'), lm.indexOf('var tune =')), TUNES = new Function('seq', g + ';return TUNES;')((s) => s.trim().split(/\s+/));
  out.groove = { bpm: 112, beats: 16, notes: grids([TUNES.groove]) };
}
for (const [k, v] of Object.entries(out)) console.error(k, v.bpm, 'bpm', v.beats, 'beats', v.notes.length, 'notes', [...new Set(v.notes.map((n) => n[0]))].join(' '));
process.stdout.write(JSON.stringify(out));
