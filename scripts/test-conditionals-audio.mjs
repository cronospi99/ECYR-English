/* Checks the river's score without hearing it: harmony, latency, grid, voice count, hanging notes and node leaks,
   on a fake AudioContext with its own clock. node scripts/test-conditionals-audio.mjs */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const dir = await mkdtemp(join(tmpdir(), 'river-audio-'));
const base = resolve(import.meta.dirname, '../src/features/conditionals/audio');
const load = async (name) => {
  const b = await rolldown({ input: join(base, `${name}.ts`), logLevel: 'silent' });
  const file = join(dir, `${name}.mjs`);
  await b.write({ file, format: 'esm' });
  return import(pathToFileURL(file).href);
};
const { createEngine } = await load('engine');
const H = await load('harmony');
const S = await load('score');
const { LIFT, LIFT_LAYER } = await load('arrange-lift');
const { DOCK } = await load('arrange-dock');
const { LOCK, LOCK_VOICE } = await load('arrange-lock');
const { LOCK_BPM } = await load('lock-time');
const { RIVER } = await load('arrange');
const STYLE = process.argv[2] ?? S.DEFAULT_STYLE, style = S.STYLES[STYLE];
const BEAT = 60 / style.bpm, BAR = BEAT * 4;
console.log(`style ${STYLE}, ${style.bpm} bpm`);
/** Grid sixteenth nearest to `x` seconds after the start of the clock, and how far off it is. */
const grid = (x) => { const n = H.gridStep(x, style); const prev = Math.max(0, n - 1); const step = Math.abs(H.gridTime(n, style) - x) < Math.abs(H.gridTime(prev, style) - x) ? n : prev; return { step, off: Math.abs(H.gridTime(step, style) - x) }; };

/* ---------- fake context: counts what is connected, ends sources on its own clock ---------- */
function fake() {
  const connected = new Set(), playing = new Set();
  const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const node = (extra = {}) => {
    const n = { connect(to) { connected.add(n); return to; }, disconnect() { if (!arguments.length) connected.delete(n); }, ...extra };
    for (const p of ['playbackRate', 'gain', 'frequency', 'detune', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[p] = param();
    return n;
  };
  const source = () => node({
    stopAt: Infinity, onended: null,
    start() { playing.add(this); }, stop(t = 0) { this.stopAt = t; }, setPeriodicWave() {},
  });
  const c = {
    currentTime: 0, sampleRate: 8000, destination: node(),
    createGain: () => node(), createBiquadFilter: () => node(), createDynamicsCompressor: () => node(), createWaveShaper: () => node(),
    createStereoPanner: () => node(), createConvolver: () => node(), createOscillator: source, createBufferSource: source,
    createPeriodicWave: () => ({}),
    createBuffer: (ch, len, sr) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / sr, getChannelData: (i) => d[i] }; },
  };
  const advance = (t) => {
    c.currentTime = t;
    for (const s of [...playing]) if (s.stopAt <= t) { playing.delete(s); s.onended?.(); }
  };
  return { c, connected, playing, advance };
}

let failures = 0;
const check = (ok, name, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`); };
const pc = (m) => ((m % 12) + 12) % 12;
// the lift climbs a tone upstairs: its chords then carry the "+2"
const chordByName = Object.fromEntries(Object.values(S.CHORDS).flatMap((c) => [c, H.transpose(c, 2)]).map((c) => [c.name, c]));

// 1. the written theme fits its own harmony
const wrong = [];
const chordIn = (bar, start) => S.CHORDS[bar[start >= 8 ? 1 : 0] ?? bar[0]];
for (const [id, sec] of Object.entries(S.SECTIONS)) sec.tune.forEach((bar, i) => bar.forEach(([a, , m]) => {
  // a pickup at the very end of a bar belongs to the next one
  if (a < 14 && !H.allowedPcs(chordIn(sec.chords[i], a)).has(pc(m))) wrong.push(`${id}${i + 1}:${m}`);
}));
S.VICTORY.forEach((bar, i) => S.SECTIONS.A.tune[i].forEach(([a, , m]) => {
  if (a < 14 && !H.allowedPcs(chordIn(bar, a)).has(pc(H.toMajor(m)))) wrong.push(`V${i + 1}:${H.toMajor(m)}`);
}));
check(!wrong.length, 'theme notes belong to their chords (minor and major)', wrong.join(' '));

/* ---------- a scripted game with random cue times ---------- */
const state = (o) => ({ level: 'medium', phase: 'prepare', actionsDone: 0, flow: 'fast', across: 0, total: 6, tidesUsed: 0, best: 11, whatIfLeft: 3, sweptAway: false, ...o });
const IDS = ['placeCrank', 'closeGate', 'cutRope', 'collectPlanks', 'reinforce', 'guide', 'recoverRope', 'fetchPlanks'];
const EVENTS = ['hover', 'select', 'slot', 'jam', 'predictFalse', 'actionOk', 'board', 'unboard', 'cross', 'arrive', 'conflict', 'flare',
  'raftSwept', 'bridgeFalls', 'whatIf', 'rewind', 'tide', 'star', 'win', 'uiOpen', 'uiClose', 'doorWheel', 'doorOpen', 'pause', 'resume'];

function play(seconds, seed, everyCue) {
  const f = fake(), log = [], lamps = [];
  const e = createEngine(f.c, f.c.destination, { style: STYLE, seed, log: (x) => log.push(x), onLamps: (t) => lamps.push(...t) });
  const baseNodes = f.connected.size;
  const r = H.rng(seed);
  e.scene('menu'); e.start();
  let nextCue = 3, i = 0, maxVoices = 0, maxNodes = 0, t = 0, done = 0, gameAt = false;
  const firstWindow = [], lastWindow = [];
  while (t < seconds) {
    t += 0.025;
    f.advance(t);
    e.tick();
    if (!gameAt && t > 20) { gameAt = true; e.scene('game'); e.state(state({})); }
    if (t > nextCue && t > 21 && everyCue) {
      nextCue = t + 0.2 + r() * 2.5;
      const name = i < EVENTS.length * 3 ? EVENTS[i++ % EVENTS.length] : EVENTS[Math.floor(r() * EVENTS.length)];
      if (name === 'actionOk') { const id = IDS[done % IDS.length]; e.cue(name, { id }); done = (done + 1) % 8; e.state(state({ actions: IDS.slice(0, done), aboard: [], actionsDone: done, flow: done > 1 ? 'slow' : 'fast', tidesUsed: done * 2 })); }
      else if (name === 'board' || name === 'unboard') e.cue(name, { who: 'XYZ'[Math.floor(r() * 3)] });
      else if (name === 'cross') { e.state(state({ phase: 'cross', actionsDone: done, flow: 'slow', across: Math.floor(r() * 6), tidesUsed: 14 })); e.cue(name, { riders: ['X', 'Y'], dir: r() < 0.5 ? 'across' : 'back' }); }
      else if (name === 'star') e.cue(name, { n: 1 + Math.floor(r() * 3) });
      else if (name === 'win') { e.cue(name); e.scene('victory'); }
      else e.cue(name);
      if (name === 'uiClose') { e.scene('game'); e.state(state({ actionsDone: done })); }
      e.impact({ tipo: ['splash', 'wood', 'rope', 'net', 'dock'][Math.floor(r() * 5)], fuerza: r() });
    }
    maxVoices = Math.max(maxVoices, e.info().voices);
    maxNodes = Math.max(maxNodes, f.connected.size);
    if (t > 60 && t < 120) firstWindow.push(f.connected.size);
    if (t > seconds - 60) lastWindow.push(f.connected.size);
  }
  return { f, e, log, lamps, baseNodes, maxVoices, maxNodes, firstWindow, lastWindow };
}

const g = play(240, 7, true);
// the walking bass may step chromatically into the next chord: that is the only note allowed outside, and only in the music
const notes = g.log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach');
const out = notes.filter((n) => !H.allowedPcs(chordByName[n.chord]).has(pc(n.midi)));
check(!out.length, 'every tonal note is in the chord or scale sounding', `${notes.length} notes; ${g.log.filter((x) => x.off).length} deliberate clashes; bad: ${out.slice(0, 4).map((n) => n.name + ':' + n.midi + '/' + n.chord).join(' ')}`);
const badOff = g.log.filter((x) => x.off && !['jam', 'conflict', 'board'].includes(x.name));
check(!badOff.length, 'clashes only on wrong answer, conflict or X with Z');

const cues = g.log.filter((x) => x.kind === 'cue');
let attack = 0, melodic = 0, missing = [];
for (const c of cues) {
  if (/^(pause|resume)/.test(c.name)) continue;
  const hits = g.log.filter((x) => x.kind === 'attack' && x.cueAt === c.cueAt);
  if (!hits.length) missing.push(c.name);
  else attack = Math.max(attack, Math.min(...hits.map((h) => h.t)) - c.t);
  const mine = g.log.filter((x) => x.kind === 'note' && x.bus === 'sfx' && x.cueAt === c.cueAt);
  if (mine.length) melodic = Math.max(melodic, Math.min(...mine.map((h) => h.t)) - c.t);
}
check(!missing.length && attack < 0.02, 'every cue answers with a non tonal attack under 20 ms', `${cues.length} cues, worst ${(attack * 1000).toFixed(1)} ms ${missing.slice(0, 3)}`);
check(melodic <= 0.18, 'melodic part within 180 ms', `worst ${(melodic * 1000).toFixed(1)} ms`);
check(new Set(cues.map((c) => c.name.replace(/[A-Z0-9]$|(?<=actionOk).*/, ''))).size >= 20, 'the script used the events', `${new Set(cues.map((c) => c.name)).size} variants`);
check(g.maxVoices <= 40, 'never more than 40 voices at once', `peak ${g.maxVoices}`);
check(g.lamps.length >= 6 && g.lamps.length % 6 === 0 && g.lamps.every((t, i) => i % 6 === 0 || t - g.lamps[i - 1] > BEAT * 0.35 && t - g.lamps[i - 1] < BEAT * 0.65), 'the six lamps fall on eighths', `${g.lamps.length / 6} wins`);

// grid: a clean run, so there is a single clock to compare with
{
  const f = fake(), log = [];
  const e = createEngine(f.c, f.c.destination, { style: STYLE, seed: 3, log: (x) => log.push(x) });
  e.scene('game'); e.start();
  const t0 = e.info().t0;
  e.state(state({}));
  let done = 0, next = 2.13;
  for (let t = 0.025; t < 40; t += 0.025) {
    f.advance(t); e.tick();
    if (t > next && done < 6) { next += 4.77; e.cue('actionOk', { id: IDS[done] }); e.state(state({ actionsDone: ++done, flow: done > 1 ? 'slow' : 'fast' })); }
  }
  const off = (t, unit) => Math.abs((t - t0) / unit - Math.round((t - t0) / unit)) * unit;
  const layers = log.filter((x) => x.kind === 'layer');
  check(layers.length >= 5 && layers.every((l) => off(l.t, 2 * BEAT) < 1e-6), 'layers enter on half bars', layers.map((l) => l.name).join(' | '));
  const loose = log.filter((x) => x.kind === 'note' && x.bus === 'sfx' && grid(x.t - t0).off > 0.004);
  check(!loose.length, 'effect notes fall on the sixteenth grid', `${loose.length} off grid`);
  // flare: a bar without music
  const at = f.c.currentTime;
  const written = log.length;
  e.cue('flare');
  for (let t = at; t < at + 8; t += 0.025) { f.advance(t); e.tick(); }
  const during = log.slice(written).filter((x) => x.kind === 'note' && x.bus === 'music' && x.t > at + 0.3 && x.t < at + BAR && !x.name.startsWith('amb'));
  check(!during.length, 'the flare leaves at least a bar of silence', `${during.length} music notes`);
  // stop and dispose leave nothing behind
  e.stop();
  for (let t = f.c.currentTime; t < at + 20; t += 0.1) { f.advance(t); e.tick(); }
  check(e.info().voices === 0, 'no hanging notes after stop', `${e.info().voices} voices`);
  e.dispose();
  f.advance(f.c.currentTime + 10);
  check(f.playing.size === 0 && f.connected.size === 0, 'dispose frees every node and source', `${f.playing.size} playing, ${f.connected.size} connected`);
}

// state is the truth: loading half way gives the same layers and voices as playing up to there
{
  const run = () => {
    const f = fake();
    const e = createEngine(f.c, f.c.destination, { style: STYLE, seed: 5 });
    let t = 0;
    const wait = (sec) => { for (const end = t + sec; t < end;) { t += 0.025; f.advance(t); e.tick(); } };
    e.scene('game'); e.start();
    return { e, wait };
  };
  const acts = ['place-crank', 'close-gate', 'untie-rope', 'collect-planks', 'reinforce', 'tie-guide'];
  const at = (n, o) => state({ actions: acts.slice(0, n), actionsDone: n, flow: n > 1 ? 'slow' : 'fast', aboard: [], ...o });
  const cueOf = ['placeCrank', 'closeGate', 'cutRope', 'collectPlanks', 'reinforce', 'guide'];
  const sound = (x) => JSON.stringify([x.e.info().layers, x.e.info().riders]);
  const played = run();
  played.e.state(at(0));
  acts.forEach((_, i) => { played.e.cue('actionOk', { id: cueOf[i] }); played.e.state(at(i + 1)); played.wait(2); });
  played.e.state(at(6, { phase: 'cross', aboard: ['X'] })); played.e.cue('board', { who: 'X' });
  played.e.state(at(6, { phase: 'cross', aboard: ['X', 'Y'] })); played.e.cue('board', { who: 'Y' }); played.wait(4);
  const loaded = run();
  loaded.e.state(at(6, { phase: 'cross', aboard: ['X', 'Y'] })); loaded.wait(4);
  check(sound(played) === sound(loaded) && loaded.e.info().layers.length === 6, 'loading half way sounds like having played there', sound(loaded));
  loaded.e.state(at(6, { phase: 'cross', aboard: ['X', 'Y'] })); loaded.wait(3);
  check(sound(played) === sound(loaded), 'sending the same state again changes nothing');
  played.e.state(at(1)); played.wait(4);
  const undo = run(); undo.e.state(at(1)); undo.wait(4);
  check(sound(played) === sound(undo) && played.e.info().layers.join() === 'ratchet', 'undo leaves the layers of what is still done', sound(played));
  played.e.state(at(0)); played.wait(4);
  check(!played.e.info().layers.length && !played.e.info().riders.X, 'restart goes back to the bare theme', sound(played));
  played.e.state(at(2, { level: 'hard' })); played.wait(4);
  check(played.e.info().layers.join() === 'bass,ratchet', 'a change of level follows the new state', sound(played));
}

// the melody of the right answers keeps the shape of the motif, whatever chord it lands on
{
  let notes = 0, bad = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const f = fake(), log = [], r = H.rng(seed);
    const e = createEngine(f.c, f.c.destination, { style: STYLE, seed, log: (x) => log.push(x) });
    e.scene('game'); e.start();
    let t = 0, prev = null;
    for (let streak = 1; streak <= 20; streak++) {
      for (const end = t + 0.5 + r() * 6; t < end;) { t += 0.025; f.advance(t); e.tick(); }
      if (streak === 1 || r() < 0.3) { e.cue('slot'); if (streak === 1) prev = { n: 0, midi: log.findLast((x) => x.name === 'slot' && x.midi).midi }; }
      e.cue('actionOk', { id: 'placeCrank' });
      const midi = log.findLast((x) => x.name === 'actionOk' && x.inst === 'celesta' && x.vel === 0.24).midi;
      const n = streak % 8 || 7;
      notes++;
      if (Math.sign(midi - prev.midi) !== Math.sign(S.MOTIF[n] - S.MOTIF[prev.n]) && S.MOTIF[n] !== S.MOTIF[prev.n]) bad++;
      prev = { n, midi };
    }
    e.dispose();
  }
  check(!bad, 'the motif goes up and down as written', `${notes} notes, ${bad} against the contour`);
}

// the hatch, the flood and the change of map
for (const fast of [false, true]) {
  const f = fake(), log = [];
  const e = createEngine(f.c, f.c.destination, { style: STYLE, seed: 9, log: (x) => log.push(x) });
  let t = 0;
  const until = (end) => { while (t < end) { t = Math.min(end, t + 0.005); f.advance(t); e.tick(); } };
  e.scene('menu'); e.start(); until(7.31);
  const label = fast ? 'fast' : 'normal';
  const p = e.doorPlan(fast), from = t, t0 = e.info().t0;
  const events = [['wheel', p.wheel, { fast }], ...p.bolts.map((ms, index) => ['bolt', ms, { index }]), ['leak', p.leak], ['unseal', p.unseal], ['flood', p.flood, { fast }], ['submerged', p.submerged], ['black', p.black], ['reveal', p.reveal]].sort((a, b) => a[1] - b[1]);
  // timers of a browser fire a little late
  for (const [name, ms, data] of events) { until(from + ms / 1000 + 0.008); if (name === 'black') e.scene('game'); e.cue(name, data); }
  until(t + 4);
  const bolts = log.filter((x) => x.kind === 'note' && x.name === 'bolt' && x.inst === 'bass');
  const asked = p.bolts.map((ms) => from + ms / 1000);
  check(bolts.length === 4 && bolts.every((b, i) => grid(b.t - t0).step % 2 === 0 && grid(b.t - t0).off < 0.02 && Math.abs(b.t - asked[i]) < 0.04),
    `${label}: the four bolts fall on the eighth their plan says`, bolts.map((b) => `${b.chord}@${(b.t - from).toFixed(2)}`).join(' '));
  const tonal = log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach');
  check(tonal.every((n) => H.allowedPcs(chordByName[n.chord]).has(pc(n.midi))), `${label}: every note fits the cadence or the chord`);
  const first = log.find((x) => x.kind === 'note' && x.name === 'reveal' && x.inst === 'bass');
  check(first?.chord === 'Dm9' && Math.abs(e.info().t0 - first.t) < 1e-6, `${label}: the cadence resolves on the first downbeat of the map`, `${(first.t - from).toFixed(2)} s after the start`);
  check(log.some((x) => x.kind === 'note' && x.bus === 'music' && x.t > first.t + 1), `${label}: the music is back after the reveal`);
}
// skipping half way, pause in the middle and a sequence left unfinished
{
  const f = fake(), log = [];
  const e = createEngine(f.c, f.c.destination, { style: STYLE, seed: 4, log: (x) => log.push(x) });
  let t = 0;
  const wait = (s) => { for (const end = t + s; t < end;) { t += 0.01; f.advance(t); e.tick(); } };
  e.scene('menu'); e.start(); wait(3);
  e.cue('wheel', {}); wait(0.4); e.cue('bolt', { index: 0 }); e.cue('flood', {}); e.cue('submerged');
  const before = f.playing.size;
  e.cue('black'); e.cue('reveal'); wait(0.7);
  check(f.playing.size < before + 10, 'skipping lets the door sounds go', `${before} sources before, ${f.playing.size} after 0.7 s`);
  e.cue('wheel', {}); e.cue('flood', {}); e.cue('pause'); wait(0.5); e.cue('resume');
  e.cue('black'); wait(10);
  const n = log.length; wait(3);
  check(log.slice(n).some((x) => x.kind === 'note' && x.bus === 'music'), 'an unfinished sequence does not leave the game mute');
  e.setSfx(0); const m = log.length; e.cue('wheel', {}); e.cue('bolt', { index: 1 });
  check(!log.slice(m).some((x) => x.kind === 'note' && x.bus === 'sfx'), 'effects off: the hatch is silent');
  e.stop(); wait(6);
  check(e.info().voices === 0, 'nothing hangs after stop', `${e.info().voices} voices`);
}

/* ---------- map 2, the Pressure Lift ---------- */
{
  const ACTIONS = ['free-cable', 'start-generator', 'feed-pump-light', 'feed-pump-brake', 'feed-brake-light', 'feed-all', 'drain-lobby', 'close-top', 'open-bottom', 'fill-half', 'fill-full', 'oil-brake', 'tighten-brake', 'bail-cabin', 'winch-down'];
  const source = await (await import('node:fs/promises')).readFile(resolve(base, '../maps/lift.ts'), 'utf8');
  const declared = [...source.slice(source.indexOf('export type LiftAction'), source.indexOf('export type LiftStumble')).matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  check(declared.length === ACTIONS.length && declared.every((a) => a in LIFT_LAYER), 'lift: every action of maps/lift.ts has its entry', declared.filter((a) => !(a in LIFT_LAYER)).join(' '));

  const rig = (opts) => {
    const f = fake(), log = [];
    const e = createEngine(f.c, f.c.destination, { map: 'lift', seed: 13, ...opts, log: (x) => log.push(x) });
    let t = 0;
    const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); } };
    return { f, e, log, wait };
  };
  const st = (actions, o) => state({ actions, actionsDone: actions.length, flow: actions.includes('drain-lobby') ? 'slow' : 'fast', aboard: [], ...o });
  const silent = ACTIONS.filter((a) => {
    if (a === 'winch-down' || a === 'feed-all') return false;
    const x = rig(); x.e.scene('game'); x.e.start(); x.e.state(st([a])); x.wait(3);
    return !x.e.info().layers.length;
  });
  check(!silent.length, 'lift: each action leaves a layer', silent.join(' '));
  const layersOf = (actions) => { const x = rig(); x.e.scene('game'); x.e.start(); x.e.state(st(actions)); x.wait(3); return x.e.info().layers.join(); };
  check(layersOf(['feed-pump-light', 'feed-brake-light']) === 'clamp,glint' && !layersOf(['start-generator', 'feed-all']), 'lift: the circuits replace one another and a blown fuse takes them', layersOf(['feed-pump-light', 'feed-brake-light']));

  // a whole game: play it, then load it half way
  const order = ['free-cable', 'start-generator', 'drain-lobby', 'close-top', 'open-bottom', 'fill-half', 'tighten-brake', 'bail-cabin'];
  const g = rig(); g.e.scene('menu'); g.e.start(); g.wait(8); g.e.scene('game'); g.e.state(st([]));
  const counts = [];
  order.forEach((a, i) => { g.wait(6); g.e.cue('actionOk', { id: a }); g.e.state(st(order.slice(0, i + 1))); g.wait(3); counts.push(g.e.info().layers.length); });
  const l = rig(); l.e.scene('game'); l.e.start(); l.e.state(st(order)); l.wait(4);
  check(l.e.info().layers.join() === g.e.info().layers.join() && counts.every((n, i) => !i || n >= counts[i - 1]), 'lift: the layers climb with the game and loading half way matches', `${counts.join(' ')}`);
  const kinds = ['splash', 'wood', 'rope', 'net', 'dock', 'metal', 'cable', 'door', 'spark', 'brake', 'bucket', 'bell'];
  const idle = kinds.filter((tipo) => { const before = g.f.playing.size; g.wait(1.6); const n = g.f.playing.size; g.e.impact({ tipo, fuerza: 0.8 }); const made = g.f.playing.size - n; void before; return made <= 0; });
  check(!idle.length, 'lift: all the hits make a sound', idle.join(' '));
  g.e.state(st(order, { phase: 'cross', aboard: ['X', 'Y'] }));
  let voices = 0;
  for (let i = 0; i < 120; i++) { g.e.ride(Math.sin((i / 120) * Math.PI) * 1.4, { runaway: i > 60 }); g.wait(0.025); if (i % 30 === 0) g.e.impact({ tipo: 'spark', fuerza: 1 }); voices = Math.max(voices, g.e.info().voices); }
  g.e.ride(0); g.e.cue('arrive');
  g.wait(3);
  const bells = g.log.filter((x) => x.kind === 'note' && x.name === 'bell');
  check(bells.length >= 4 && bells.every((n) => H.allowedPcs(chordByName[n.chord]).has(pc(n.midi))), 'lift: the cabin bell rings in tune', bells.slice(-4).map((n) => `${n.midi}/${n.chord}`).join(' '));
  g.e.cue('rewind'); g.wait(3); g.e.cue('win'); g.e.scene('victory'); g.wait(6);
  const notes = g.log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach');
  const out = notes.filter((n) => !H.allowedPcs(chordByName[n.chord]).has(pc(n.midi)));
  check(!out.length, 'lift: every tonal note is in the chord or scale sounding', `${notes.length} notes ${out.slice(0, 4).map((n) => `${n.name}:${n.midi}/${n.chord}`).join(' ')}`);
  check(voices <= 40, 'lift: never more than 40 voices', `peak ${voices}`);
  g.e.stop(); g.wait(8);
  check(g.e.info().voices === 0, 'lift: nothing hangs after stop');
  g.e.dispose(); g.f.advance(g.f.c.currentTime + 10);
  check(g.f.playing.size === 0 && g.f.connected.size === 0, 'lift: dispose frees every node and source, the motor too', `${g.f.playing.size} playing, ${g.f.connected.size} connected`);

  // not a loop: the bars of five minutes differ from one another
  const m = rig(); m.e.scene('game'); m.e.start(); m.e.state(st(order, { phase: 'cross' }));
  const t0 = m.e.info().t0, marks = [];
  let most = 0, early = 0;
  for (let i = 0; i < 300; i++) { m.wait(1); most = Math.max(most, m.f.connected.size); if (i === 60) early = m.f.connected.size; }
  for (const x of m.log) if (x.kind === 'note' && x.bus === 'music') { const bar = Math.floor((x.t - t0 + 0.02) / (4 * 60 / LIFT.style.bpm)); (marks[bar] ??= []).push(`${x.inst}${x.midi}@${Math.round((((x.t - t0) / (60 / LIFT.style.bpm / 2)) % 8))}`); }
  const bars = marks.filter(Boolean).map((b) => b.sort().join());
  const repeats = bars.filter((b, i) => i && b === bars[i - 1]).length;
  check(new Set(bars).size > bars.length * 0.85 && repeats === 0, 'lift: no mechanical repetition', `${new Set(bars).size} different bars of ${bars.length}, ${repeats} repeated back to back`);
  check(most < 900 && m.f.connected.size < early * 1.6, 'lift: five minutes without node growth', `${early} nodes at 1 min, ${m.f.connected.size} at 5, peak ${most}`);

  // one score for the whole game: changing map changes band; river stays the default
  const x = rig({ map: undefined }); x.e.scene('game'); x.e.start(); x.wait(2);
  const first = x.e.info().style; x.e.setMap('lift'); x.wait(3); const second = x.e.info().style; x.e.setMap('river'); x.wait(3);
  check(first !== 'lift' && second === 'lift' && x.e.info().style === first && x.e.info().map === 'river', 'river is the default and setMap goes there and back');
}

/* ---------- every map: its own tune ---------- */
{
  const MAPS = { river: RIVER, lift: LIFT, dock: DOCK, lock: LOCK };
  for (const [name, map] of Object.entries(MAPS)) {
    const bad = [];
    for (const [id, sec] of [...Object.entries(map.sections), ['victory', map.victory]]) sec.tune.forEach((bar, i) => bar.forEach(([a, , m]) => {
      if (a < 14 && !H.allowedPcs(chordIn(sec.chords[i], a)).has(pc(m))) bad.push(`${id}${i + 1}:${m}`);
    }));
    check(!bad.length, `${name}: its tune belongs to its harmony`, bad.join(' '));
  }
  // steps between notes and rhythm of the main theme: no shared five note turn, no shared bar rhythm habit
  const line = (map) => map.sections.A.tune.flatMap((bar, i) => bar.map(([a, , m]) => [i * 16 + a, m]));
  const turns = (map) => { const n = line(map); return new Set(n.slice(4).map((_, i) => n.slice(i, i + 5).map((x, j, w) => (j ? x[1] - w[j - 1][1] : 0)).join())); };
  const rhythm = (map) => map.sections.A.tune.map((bar) => bar.map(([a, l]) => `${a}:${l}`).join()).join('|');
  const pairs = [['river', 'lift'], ['river', 'dock'], ['lift', 'dock'], ['river', 'lock'], ['lift', 'lock'], ['dock', 'lock']];
  const shared = pairs.map(([x, y]) => [...turns(MAPS[x])].filter((t) => turns(MAPS[y]).has(t)).length);
  check(shared.every((n) => !n) && pairs.every(([x, y]) => rhythm(MAPS[x]) !== rhythm(MAPS[y])), 'the four maps have different melodies', `shared five note turns: ${shared.join(' ')}`);
  const has = (bars) => bars.some((b) => b.map((n) => n[2]).join().startsWith(S.MOTIF.slice(0, 4).join())); // a major ending raises the fifth note
  check([LIFT, DOCK, LOCK].every((m) => !has(m.sections.A.tune) && !has(m.sections.B.tune) && m.sections.C.tune.filter((b) => has([b])).length === 1 && has(m.victory.tune)),
    'lift, dock and lock quote the motif of the game once, and in the victory');
}

/* ---------- the lift: counterweight, floors and brake ---------- */
{
  const run = () => {
    const f = fake(), log = [];
    const e = createEngine(f.c, f.c.destination, { map: 'lift', seed: 31, log: (x) => log.push(x) });
    let t = 0;
    const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); } };
    e.scene('game'); e.start();
    return { f, e, log, wait };
  };
  const apart = (balance) => {
    const x = run(); x.e.state(state({ actions: [], lift: { balance, floor: 0 } })); x.wait(20);
    const of = (name) => x.log.filter((n) => n.name === name).map((n) => n.midi);
    const avg = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    return avg(of('voice:tank')) - avg(of('voice:cabin'));
  };
  const [heavy, near, level, light] = [1, 0.35, 0, -1].map(apart);
  check(heavy > near && near > Math.abs(level) && heavy > 12 && light < -12, 'the two counterweight voices close in as the sides even out, and swap', [heavy, near, level, light].map((n) => n.toFixed(1)).join(' '));
  const x = run(); x.e.state(state({ actions: [], lift: { balance: 0.5, floor: 0 } })); x.wait(6);
  const before = x.log.length;
  x.e.state(state({ actions: [], lift: { balance: 0.5, floor: 1 } })); x.wait(6);
  const up = x.log.slice(before).filter((n) => n.kind === 'note' && n.bus === 'music' && n.name === 'root');
  check(up.length && up.at(-1).chord.endsWith('+2') && x.log.some((n) => n.name === 'climb'), 'a floor up: the key climbs, with a run', up.at(-1)?.chord);
  check(x.log.filter((n) => n.kind === 'note' && !n.off && n.name !== 'approach').every((n) => H.allowedPcs(chordByName[n.chord]).has(pc(n.midi))), 'upstairs every note still fits');
  x.e.state(state({ actions: [], lift: { balance: 0.5, floor: 0 } })); x.wait(6);
  check(!x.log.filter((n) => n.name === 'root').at(-1).chord.includes('+'), 'and it comes down again');
  // the brake drags the bar, then the pulse is back
  const beats = (from) => { const t = x.log.slice(from).filter((n) => n.name === 'root' && n.inst === 'upright').map((n) => n.t); return t.slice(1).map((v, i) => v - t[i]); };
  const beat = 60 / LIFT.style.bpm, mark = x.log.length;
  x.e.impact({ tipo: 'brake', fuerza: 1 }); x.wait(14);
  const gaps = beats(mark), slow = Math.max(...gaps), last = gaps.slice(-4);
  check(slow > beat * 1.25 && slow < beat * 1.8 && last.every((g) => Math.abs(g - beat) < 0.03), 'the brake slows the bar and lets it go again', `longest beat ${slow.toFixed(2)} s, usual ${beat.toFixed(2)}`);
  const again = x.log.length;
  x.e.cue('conflict'); x.wait(14);
  check(Math.max(...beats(again)) > beat * 1.25, 'a ride that goes wrong drags the bar too');
  x.e.cue('actionOk', { id: 'tighten-brake' }); x.wait(2);
  const t0 = x.e.info().t0;
  check(t0 > 0 && x.e.info().voices > 0, 'the band plays on after the drag');
  x.e.stop(); x.wait(8); check(x.e.info().voices === 0, 'nothing hangs after a drag');
}

/* ---------- the night dock ---------- */
{
  const run = () => {
    const f = fake(), log = [];
    const e = createEngine(f.c, f.c.destination, { map: 'dock', seed: 17, log: (x) => log.push(x) });
    let t = 0, most = 0;
    const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); most = Math.max(most, e.info().voices); } };
    e.scene('game'); e.start();
    return { f, e, log, wait, most: () => most };
  };
  const st = (kinds, o) => state({ actions: kinds.map(() => 'guide'), actionsDone: kinds.length, dock: { lines: kinds }, ...o });
  check(DOCK.style.bpm >= 96 && DOCK.style.grid[2] > 0.6, 'dock: swung and never slow', `${DOCK.style.bpm} bpm`);
  const g = run(); g.e.state(st([])); g.wait(8);
  const inst = new Set(g.log.filter((x) => x.kind === 'note' && x.bus === 'music').map((x) => x.inst));
  check(['upright', 'clarinet', 'prepared'].every((i) => inst.has(i)), 'dock: bass, clarinet and prepared piano from the start', [...inst].join(' '));
  const kinds = [], counts = [];
  for (let i = 0; i < 7; i++) { kinds.push(i % 2 ? 'cant' : 'must'); g.e.cue('actionOk', { id: 'guide', say: kinds[i] }); g.e.state(st(kinds)); g.wait(5); counts.push(g.e.info().layers.length); }
  check(counts.join() === '1,2,3,4,5,6,7', 'dock: each line of the notebook adds a voice', counts.join(' '));
  const verdict = (say, event) => { const x = run(); x.e.state(st([])); x.wait(4); const n = x.log.length; x.e.cue(event, { id: 'guide', say }); return x.log.slice(n).filter((l) => l.kind === 'note' && l.bus === 'sfx'); };
  const must = verdict('must', 'actionOk'), might = verdict('might', 'whatIf'), cant = verdict('cant', 'actionOk');
  const third = (l) => { const c = chordByName[l.chord]; return pc(l.midi - c.root) === 3 || pc(l.midi - c.root) === 4; };
  check(must.some(third) && new Set(must.map((l) => l.t)).size === 1, 'dock: "must" lands as one firm chord');
  check(might.length >= 6 && !might.some(third) && might.some((l) => pc(l.midi - chordByName[l.chord].root) === 5) && might.some((l) => l.dur > 1.5), 'dock: "might" hangs on a suspended fourth');
  check(cant.length && cant.filter((l) => l.inst === 'prepared').length >= 4 && cant.every((l) => l.dur <= 0.2), 'dock: "can\'t" shuts dry');
  // before the play nothing depends on what the answer is
  // before the play the engine is told nothing about the answer: two boards that differ only in the truth sound alike
  const before = (extra) => { const x = run(); x.e.state(st(['must'], extra)); x.wait(4); x.e.cue('slot'); x.e.cue('select'); x.wait(2); return JSON.stringify(x.log.map((l) => [l.name, l.midi, l.t.toFixed(3)])); };
  check(before({}) === before({ answer: 'cant' }), 'dock: choosing a clue or a claim sounds the same whatever the truth');
  g.e.state(st(kinds, { phase: 'cross' })); g.wait(6); g.e.cue('win'); g.e.scene('victory'); g.wait(10);
  const end = new Set(g.log.filter((x) => x.name.startsWith('line:') && x.t > g.f.c.currentTime - 6).map((x) => x.name));
  check(end.size === 7, 'dock: the conclusion brings every voice together', [...end].join(' '));
  const notes = g.log.filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach');
  const out = notes.filter((n) => !H.allowedPcs(chordByName[n.chord]).has(pc(n.midi)));
  check(!out.length, 'dock: every tonal note is in the chord or scale sounding', `${notes.length} notes ${out.slice(0, 4).map((n) => `${n.name}:${n.midi}/${n.chord}`).join(' ')}`);
  check(g.most() <= 40, 'dock: never more than 40 voices', `peak ${g.most()}`);
  g.e.stop(); g.wait(8); g.e.dispose(); g.f.advance(g.f.c.currentTime + 10);
  check(g.f.playing.size === 0 && g.f.connected.size === 0, 'dock: dispose frees every node and source');
}

/* ---------- the tidal lock: the plan makes no comment, the machine plays a canon ---------- */
{
  const run = () => {
    const f = fake(), log = [];
    const e = createEngine(f.c, f.c.destination, { map: 'lock', seed: 23, log: (x) => log.push(x) });
    let t = 0, most = 0;
    const wait = (s) => { for (const end = t + s; t < end;) { t += 0.025; f.advance(t); e.tick(); most = Math.max(most, e.info().voices); } };
    e.scene('game'); e.start();
    return { f, e, log, wait, most: () => most };
  };
  const st = (lock, o) => state({ best: 7, actionsDone: lock.lines, lock: { voices: [], running: [], ...lock }, ...o });
  const spoke = (x, from) => [...new Set(x.log.slice(from).filter((l) => l.kind === 'note' && l.name.startsWith('voice:')).map((l) => l.name.slice(6)))];
  const beat = 30 / LOCK_BPM * 4; // one beat of the replay: half a bar
  check(LOCK.style.bpm === LOCK_BPM && LOCK_BPM >= 108, 'lock: quick, and the replay beats with the score', `${LOCK_BPM} bpm`);
  const MACHINE = await readFile(resolve(base, '../modes/sequence/machine.ts'), 'utf8');
  const jobs = [...new Set([...(MACHINE.match(/type StepId[^;]*;/)?.[0] ?? '').matchAll(/'([a-z-]+)'/g)].map((x) => x[1]))];
  check(jobs.length >= 10 && jobs.every((j) => LOCK_VOICE[j]), 'lock: every job has a voice of its own', `${jobs.length} jobs${jobs.filter((j) => !LOCK_VOICE[j]).map((j) => ` missing ${j}`)}`);
  check(new Set(Object.values(LOCK_VOICE).map((v) => `${v.inst}${v.floor}`)).size === Object.keys(LOCK_VOICE).length, 'lock: no two voices sound alike');

  // planning: the same for a sentence that helps and for one that does not, and none of the voices of the jobs
  const plan = (extra) => { const x = run(); for (let i = 0; i <= 4; i++) { x.e.state(st({ lines: i, ...extra })); x.e.cue('select'); x.e.cue('actionOk', {}); x.wait(4); } return x; };
  const good = plan({});
  check(JSON.stringify(good.log) === JSON.stringify(plan({ sound: false, order: ['fill', 'open-outer'] }).log), 'lock: planning sounds the same whether the plan is right or wrong');
  check(!spoke(good, 0).length, 'lock: no job is heard before the lever');
  const spring = (lines) => { const x = run(); x.e.state(st({ lines })); x.wait(12); return x.log.filter((l) => l.name === 'spring').length; };
  const wound = [0, 2, 4, 6].map(spring);
  check(wound[0] === 0 && wound.every((n, i) => !i || n > wound[i - 1]), 'lock: each sentence winds the spring a little more', wound.join(' '));

  // the lever: the voices come in one by one, in the order of the jobs, and nobody leaves
  const g = run(), order = jobs.slice(0, 8), entered = [], counts = [];
  g.e.state(st({ lines: 7 })); g.wait(6); g.e.cue('cross'); g.e.state(st({ lines: 7 }, { phase: 'cross' })); g.wait(beat);
  check(!spoke(g, 0).length, 'lock: after the lever the canon waits for the first job');
  for (let i = 0; i < order.length; i++) {
    const n = g.log.length;
    g.e.cue('board', { id: order[i] }); g.e.state(st({ lines: 7, voices: order.slice(0, i + 1), running: ['fill', 'drain', 'charge', 'heat'].filter((x) => x === order[i]) }, { phase: 'cross' }));
    g.wait(beat * 4);
    const now = spoke(g, n); counts.push(now.length);
    for (const id of now) if (!entered.includes(id)) entered.push(id);
  }
  check(entered.join() === order.join(), 'lock: the voices enter in the order in which the jobs are done', entered.join(' '));
  check(counts.every((n, i) => n === i + 1), 'lock: each voice stays, so the canon grows', counts.join(' '));
  // the canon: what the first voice says, the second says half a bar later
  const c = run(); c.e.state(st({ lines: 3, voices: ['close-inner', 'release'] }, { phase: 'cross' })); c.wait(20);
  const line = (id) => c.log.filter((l) => l.name === `voice:${id}` && l.t > 4 && l.t < 16).map((l) => Math.round((l.t - c.log[0].t) / (beat / 8)));
  const first = line('close-inner'), second = new Set(line('release'));
  const late = first.filter((s) => second.has(s + 8)).length;
  check(first.length > 20 && late / first.length > 0.85, 'lock: the second voice repeats the first half a bar later', `${late} of ${first.length}`);

  // accidents and instruments answer, and the clock recovers its tempo
  for (const id of ['surge', 'strain', 'drop', 'vacuum', 'hose', 'overflow']) { const n = g.log.length; g.e.cue('conflict', { id }); if (g.log.length === n) check(false, `lock: the accident "${id}" is heard`); g.wait(1); }
  for (const id of ['bell', 'needle', 'light', 'tide', 'valve', 'home']) { const n = g.log.length; g.e.cue('arrive', { id }); if (g.log.length === n) check(false, `lock: the signal "${id}" is heard`); g.wait(1); }
  g.wait(6);
  const halves = (from) => { const t = g.log.slice(from).filter((l) => l.kind === 'note' && l.inst === 'upright' && l.bus === 'music').map((l) => l.t); return t.slice(3).map((v, i) => v - t[i]); };
  const mark = g.log.length; g.e.cue('conflict', { id: 'surge' }); g.wait(14);
  const gaps = halves(mark), last = gaps.slice(-6);
  check(Math.max(...gaps) > beat * 1.08 && last.length === 6 && last.every((x) => Math.abs(x - beat) < 0.03), 'lock: an accident drags the clock and lets it go again', `longest half bar ${Math.max(...gaps).toFixed(2)} s, usual ${beat.toFixed(2)}`);

  g.e.state(st({ lines: 7, voices: order, running: [] }, { phase: 'cross', across: 3, total: 3 })); g.e.cue('win'); g.e.scene('victory'); g.wait(12);
  const notes = [...g.log, ...good.log].filter((x) => x.kind === 'note' && !x.off && x.name !== 'approach');
  const out = notes.filter((n) => !chordByName[n.chord] || !H.allowedPcs(chordByName[n.chord]).has(pc(n.midi)));
  check(!out.length, 'lock: every tonal note is in the chord or scale sounding', `${notes.length} notes ${out.slice(0, 4).map((n) => `${n.name}:${n.midi}/${n.chord}`).join(' ')}`);
  check(g.most() <= 40, 'lock: never more than 40 voices', `peak ${g.most()}`);
  g.e.stop(); g.wait(8); g.e.dispose(); g.f.advance(g.f.c.currentTime + 10);
  check(g.f.playing.size === 0 && g.f.connected.size === 0, 'lock: dispose frees every node and source', `${g.f.playing.size} ${g.f.connected.size}`);
}

const long = play(600, 11, true);
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
check(avg(long.lastWindow) < avg(long.firstWindow) * 1.5 && long.maxNodes < 800, '10 minutes without node growth',
  `minute 2: ${avg(long.firstWindow).toFixed(0)} nodes, minute 10: ${avg(long.lastWindow).toFixed(0)}, peak ${long.maxNodes}, ${long.maxVoices} voices`);

await rm(dir, { recursive: true, force: true });
console.log(failures ? `${failures} FAILED` : 'all checks passed');
process.exit(failures ? 1 : 0);
