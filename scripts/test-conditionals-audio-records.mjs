#!/usr/bin/env node
/** Checks the strut of The Records Room without hearing it, on a fake AudioContext: harmony, its own tune, the
 *  instruments of the witnesses, voices and leaks. node scripts/test-conditionals-audio-records.mjs */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const dir = await mkdtemp(join(tmpdir(), 'records-audio-')), base = resolve(import.meta.dirname, '../src/features/conditionals/audio');
const load = async (name) => { const b = await rolldown({ input: join(base, `${name}.ts`), logLevel: 'silent' }), file = join(dir, `${name}.mjs`); await b.write({ file, format: 'esm' }); return import(pathToFileURL(file).href); };
const [{ createEngine }, H, S, { MAPS }, { RECORDS, PLAYS }] = [await load('engine'), await load('harmony'), await load('score'), await load('maps').then((m) => ({ MAPS: m.MAPS ?? m.SCORES ?? Object.values(m).find((v) => v && typeof v === 'object' && 'river' in v) })), await load('arrange-records')];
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
  const f = fake(), log = [], e = createEngine(f.c, f.c.destination, { map: 'records', seed, log: (x) => log.push(x) }); let t = 0, most = 0;
  const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); most = Math.max(most, e.info().voices); } };
  e.scene('game'); e.start(); return { f, e, log, wait, most: () => most };
};
const st = (n, knots = 0, o = {}) => ({ level: 'medium', phase: 'prepare', actions: PLAYS.slice(0, n), actionsDone: n, flow: 'fast', across: 0, total: 6, tidesUsed: n, best: 11, whatIfLeft: 3, sweptAway: false, lift: { balance: 0, floor: knots }, ...o });
const music = (x, name) => x.log.filter((n) => n.kind === 'note' && n.bus === 'music' && n.name === name), avg = (a) => a.reduce((p, q) => p + q, 0) / a.length;

// the tune and its harmony
const wrong = [];
for (const [id, sec] of [...Object.entries(RECORDS.sections), ['victory', RECORDS.victory]]) sec.tune.forEach((bar, i) => bar.forEach(([a, , m]) => { if (a < 14 && !H.allowedPcs(S.CHORDS[sec.chords[i][a >= 8 ? 1 : 0] ?? sec.chords[i][0]]).has(pc(m))) wrong.push(`${id}${i + 1}:${m}`); }));
check(!wrong.length, 'the tune belongs to its harmony', wrong.join(' '));
const turns = (map) => { const n = map.sections.A.tune.flat().map((x) => x[2]); return new Set(n.slice(4).map((_, i) => n.slice(i, i + 5).map((m, j, w) => (j ? m - w[j - 1] : 0)).join())); }, mine = turns(RECORDS);
const others = Object.entries(MAPS).filter(([k]) => k !== 'records'), shared = others.map(([k, m]) => [k, [...turns(m)].filter((x) => mine.has(x)).length]);
check(others.length >= 3 && shared.every(([, n]) => !n), 'it shares no five note turn with any other map', shared.map(([k, n]) => `${k} ${n}`).join(', '));
const motif = (bars) => bars.filter((b) => b.map((n) => n[2]).join().startsWith(S.MOTIF.slice(0, 4).join())).length;
check(!motif(RECORDS.sections.A.tune) && !motif(RECORDS.sections.B.tune) && motif(RECORDS.sections.C.tune) === 1 && motif(RECORDS.victory.tune) === 1, 'the motif of the game sounds once, and in the victory');

// a game: six witnesses, recordings, mistakes, panels, the verdict and the victory
const g = run(); g.e.state(st(0)); g.wait(6); const counts = [];
PLAYS.forEach((id, i) => { g.e.cue('select'); g.e.cue('actionOk', { id, say: i % 2 ? 'tape' : 'voice' }); g.e.state(st(i + 1, Math.min(3, i))); g.wait(3.5); g.e.cue('slot'); g.wait(1); counts.push(g.e.info().layers.length); });
check(counts.join() === '1,2,3,4,5,6', 'each witness brings an instrument', counts.join(' '));
const played = PLAYS.map((_, i) => music(g, `who:${i}`).length); check(played.every((n) => n > 4), 'every witness is heard', played.join(' '));
for (const cue of ['jam', 'predictFalse', 'conflict', 'whatIf', 'board', 'rewind', 'uiOpen', 'uiClose', 'pause', 'resume']) { g.e.cue(cue); g.e.scene('game'); g.wait(1.5); }
g.e.state(st(6, 3, { phase: 'cross' })); g.wait(10); g.e.cue('win'); g.e.scene('victory'); g.wait(14);
const notes = g.log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach'), out = notes.filter((n) => !H.allowedPcs(chords[n.chord]).has(pc(n.midi)));
check(notes.length > 500 && !out.length, 'every tonal note is in the chord or scale sounding', `${notes.length} notes ${out.slice(0, 4).map((n) => `${n.name}:${n.midi}/${n.chord}`).join(' ')}`);
check(g.most() <= 40, 'never more than 40 voices', `peak ${g.most()}`);
const slow = g.log.filter((x) => x.kind === 'cue' && !/^(pause|resume)/.test(x.name)).map((c) => Math.min(...g.log.filter((x) => x.kind === 'attack' && x.cueAt === c.cueAt).map((h) => h.t)) - c.t);
check(slow.every((s) => s < 0.02), 'every cue answers in under 20 ms', `worst ${(Math.max(...slow) * 1000).toFixed(1)} ms`);
g.e.stop(); g.wait(8); check(g.e.info().voices === 0, 'nothing hangs after stop'); g.e.dispose(); g.f.advance(g.f.c.currentTime + 10);
check(!g.f.playing.size && !g.f.connected.size, 'dispose frees every node and source', `${g.f.playing.size} playing, ${g.f.connected.size} connected`);

// filing a record sounds the same whatever it says
const filed = (extra) => { const x = run(); x.e.state(st(1, 0, extra)); x.wait(4); x.e.cue('select'); x.e.cue('slot'); x.wait(2); return JSON.stringify(x.log.map((l) => [l.name, l.midi, l.t.toFixed(3)])); };
check(filed({}) === filed({ right: false }), 'a right record and a wrong one sound the same');

// five minutes: no loop, no growth
const m = run(13); m.e.state(st(4, 2)); const t0 = m.e.info().t0, bars = [], beat = 60 / RECORDS.style.bpm; let early = 0;
for (let i = 0; i < 300; i++) { m.wait(1); if (i === 60) early = m.f.connected.size; }
for (const x of m.log) if (x.kind === 'note' && x.bus === 'music') (bars[Math.floor((x.t - t0 + 0.02) / (4 * beat))] ??= []).push(`${x.inst}${x.midi}@${Math.round(((x.t - t0) / (beat / 2)) % 8)}`);
const b = bars.filter(Boolean).map((x) => x.sort().join()), back = b.filter((x, i) => i && x === b[i - 1]).length;
check(!back && new Set(b).size > b.length * 0.4, 'no bar repeats back to back in five minutes', `${new Set(b).size} different bars of ${b.length}`);
check(m.f.connected.size < early * 1.6, 'five minutes without node growth', `${early} nodes at 1 min, ${m.f.connected.size} at 5`);
await rm(dir, { recursive: true, force: true }); console.log(failures ? `${failures} FAILED` : 'all checks passed'); process.exit(failures ? 1 : 0);
