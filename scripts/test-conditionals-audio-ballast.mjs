#!/usr/bin/env node
/** Checks the waltz of The Ballast Room without hearing it, on a fake AudioContext: harmony, its own tune, the two pans,
 *  the lines of the board, voices and leaks. node scripts/test-conditionals-audio-ballast.mjs */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const dir = await mkdtemp(join(tmpdir(), 'ballast-audio-')), base = resolve(import.meta.dirname, '../src/features/conditionals/audio');
const load = async (name) => { const b = await rolldown({ input: join(base, `${name}.ts`), logLevel: 'silent' }), file = join(dir, `${name}.mjs`); await b.write({ file, format: 'esm' }); return import(pathToFileURL(file).href); };
const [{ createEngine }, H, S, { MAPS }, { BALLAST }] = [await load('engine'), await load('harmony'), await load('score'), await load('maps').then((m) => ({ MAPS: m.MAPS ?? m.SCORES ?? Object.values(m).find((v) => v && typeof v === 'object' && 'river' in v) })), await load('arrange-ballast')];
let failures = 0;
const check = (ok, name, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`); };
const pc = (m) => ((m % 12) + 12) % 12, chords = Object.fromEntries(Object.values(S.CHORDS).map((c) => [c.name, c]));

function fake() {
  const connected = new Set(), playing = new Set(), param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const node = (extra = {}) => { const n = { connect(to) { connected.add(n); return to; }, disconnect() { if (!arguments.length) connected.delete(n); }, ...extra }; for (const p of ['playbackRate', 'gain', 'frequency', 'detune', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[p] = param(); return n; };
  const source = () => node({ stopAt: Infinity, onended: null, start() { playing.add(this); }, stop(t = 0) { this.stopAt = t; }, setPeriodicWave() {} }), c = {
    currentTime: 0, sampleRate: 8000, destination: node(), createGain: () => node(), createBiquadFilter: () => node(), createDynamicsCompressor: () => node(), createWaveShaper: () => node(), createStereoPanner: () => node(), createConvolver: () => node(),
    createOscillator: source, createBufferSource: source, createPeriodicWave: () => ({}), createBuffer: (ch, len, sr) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / sr, getChannelData: (i) => d[i] }; },
  };
  return { c, connected, playing, advance(t) { c.currentTime = t; for (const s of [...playing]) if (s.stopAt <= t) { playing.delete(s); s.onended?.(); } } };
}
const run = (seed = 17) => {
  const f = fake(), log = [], e = createEngine(f.c, f.c.destination, { map: 'ballast', seed, log: (x) => log.push(x) }); let t = 0, most = 0;
  const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); most = Math.max(most, e.info().voices); } };
  e.scene('game'); e.start(); return { f, e, log, wait, most: () => most };
};
const st = (n, balance = 0, o = {}) => ({ level: 'medium', phase: 'prepare', actions: Array(n).fill('guide'), actionsDone: n, flow: 'fast', across: 0, total: 6, tidesUsed: n, best: 11, whatIfLeft: 3, sweptAway: false, lift: { balance, floor: 0 }, ...o });
const music = (x, name) => x.log.filter((n) => n.kind === 'note' && n.bus === 'music' && n.name === name), avg = (a) => a.reduce((p, q) => p + q, 0) / a.length;

// the tune and its harmony
const wrong = [];
for (const [id, sec] of [...Object.entries(BALLAST.sections), ['victory', BALLAST.victory]]) sec.tune.forEach((bar, i) => bar.forEach(([a, , m]) => { if (a < 14 && !H.allowedPcs(S.CHORDS[sec.chords[i][a >= 8 ? 1 : 0] ?? sec.chords[i][0]]).has(pc(m))) wrong.push(`${id}${i + 1}:${m}`); }));
check(!wrong.length, 'the tune belongs to its harmony', wrong.join(' '));
const turns = (map) => { const n = map.sections.A.tune.flat().map((x) => x[2]); return new Set(n.slice(4).map((_, i) => n.slice(i, i + 5).map((m, j, w) => (j ? m - w[j - 1] : 0)).join())); }, mine = turns(BALLAST);
const others = Object.entries(MAPS).filter(([k]) => k !== 'ballast'), shared = others.map(([k, m]) => [k, [...turns(m)].filter((x) => mine.has(x)).length]);
check(others.length >= 3 && shared.every(([, n]) => !n), 'it shares no five note turn with any other map', shared.map(([k, n]) => `${k} ${n}`).join(', '));
const motif = (bars) => bars.filter((b) => b.map((n) => n[2]).join().startsWith(S.MOTIF.slice(0, 4).join())).length;
check(!motif(BALLAST.sections.A.tune) && !motif(BALLAST.sections.B.tune) && motif(BALLAST.sections.C.tune) === 1 && motif(BALLAST.victory.tune) === 1, 'the motif of the game sounds once, and in the victory');

// the pans: the heavier side sinks, level they meet; each on its own side of the room
const apart = (lean) => { const x = run(31); x.e.state(st(0, lean)); x.wait(16); return avg(music(x, 'pan:right').map((n) => n.midi)) - avg(music(x, 'pan:left').map((n) => n.midi)); };
const [left, little, level, right] = [-1, -0.3, 0, 1].map(apart);
check(Math.abs(left) > 12 && Math.sign(left) === -Math.sign(right) && Math.abs(little) < Math.abs(left) && Math.abs(little) > 0 && level === 0, 'the two pans open with the scale, swap with the side, and meet when level', [left, little, level, right].map((n) => n.toFixed(1)).join(' '));
const sign = Math.sign(left);

// a game: seven lines, each way of the scale, mistakes, panels, the sub, the victory
const g = run(); g.e.state(st(0)); g.wait(6); const counts = [];
['left', 'right', 'level', 'over', 'left', 'level', 'right'].forEach((say, i) => { g.e.cue('slot'); g.e.cue('select'); g.e.cue('actionOk', { id: 'guide', say }); g.e.state(st(i + 1, say === 'left' ? sign * 0 - 1 : say === 'right' ? 1 : 0)); g.wait(3.5); counts.push(g.e.info().layers.length); });
check(counts.join() === '1,2,3,4,5,6,7', 'each line of the board adds an instrument', counts.join(' '));
for (const cue of ['jam', 'predictFalse', 'conflict', 'rewind', 'uiOpen', 'uiClose', 'pause', 'resume']) { g.e.cue(cue); g.e.scene('game'); g.wait(1.5); }
g.e.state(st(7, 0, { phase: 'cross' })); g.wait(10); g.e.cue('win'); g.e.scene('victory'); g.wait(14);
const notes = g.log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach'), out = notes.filter((n) => !H.allowedPcs(chords[n.chord]).has(pc(n.midi)));
check(notes.length > 500 && !out.length, 'every tonal note is in the chord or scale sounding', `${notes.length} notes ${out.slice(0, 4).map((n) => `${n.name}:${n.midi}/${n.chord}`).join(' ')}`);
check(g.most() <= 40, 'never more than 40 voices', `peak ${g.most()}`);
const slow = g.log.filter((x) => x.kind === 'cue' && !/^(pause|resume)/.test(x.name)).map((c) => Math.min(...g.log.filter((x) => x.kind === 'attack' && x.cueAt === c.cueAt).map((h) => h.t)) - c.t);
check(slow.every((s) => s < 0.02), 'every cue answers in under 20 ms', `worst ${(Math.max(...slow) * 1000).toFixed(1)} ms`);
g.e.stop(); g.wait(8); check(g.e.info().voices === 0, 'nothing hangs after stop'); g.e.dispose(); g.f.advance(g.f.c.currentTime + 10);
check(!g.f.playing.size && !g.f.connected.size, 'dispose frees every node and source', `${g.f.playing.size} playing, ${g.f.connected.size} connected`);

// before the answer, the room says nothing about what is heavier
const before = (extra) => { const x = run(); x.e.state(st(1, 0, extra)); x.wait(4); x.e.cue('slot'); x.e.cue('select'); x.wait(2); return JSON.stringify(x.log.map((l) => [l.name, l.midi, l.t.toFixed(3)])); };
check(before({}) === before({ answer: 'left' }), 'choosing what to weigh sounds the same whatever the truth');

// five minutes: no loop, no growth
const m = run(13); m.e.state(st(4)); const t0 = m.e.info().t0, bars = [], beat = 60 / BALLAST.style.bpm; let early = 0;
for (let i = 0; i < 300; i++) { m.wait(1); if (i === 60) early = m.f.connected.size; }
for (const x of m.log) if (x.kind === 'note' && x.bus === 'music') (bars[Math.floor((x.t - t0 + 0.02) / (4 * beat))] ??= []).push(`${x.inst}${x.midi}@${Math.round(((x.t - t0) / (beat / 2)) % 8)}`);
const b = bars.filter(Boolean).map((x) => x.sort().join()), back = b.filter((x, i) => i && x === b[i - 1]).length;
check(!back && new Set(b).size > b.length * 0.4, 'no bar repeats back to back in five minutes', `${new Set(b).size} different bars of ${b.length}`);
check(m.f.connected.size < early * 1.6, 'five minutes without node growth', `${early} nodes at 1 min, ${m.f.connected.size} at 5`);
await rm(dir, { recursive: true, force: true }); console.log(failures ? `${failures} FAILED` : 'all checks passed'); process.exit(failures ? 1 : 0);
