/* The conductor: one clock of sixteenths, layers that change at half bars, and effects that take their notes from
   the chord sounding at that instant. Takes its context from outside, so it also renders offline. */
import { ACTION_CUE, type DataOf, type FeedbackEvent, type ScoreScene, type ScoreState } from '../feedback';
import { arrange } from './arrange';
import { allowedPcs, chordTone, contour, createForm, gridStep, gridTime, offNote, retrograde, snap, tonePcs, type Slot } from './harmony';
import { ACTION_LAYER, CHORDS, DEFAULT_STYLE, MOTIF, SECTIONS, SLOT, STYLES, type Chord, type Layer, type StyleId } from './score';
import { createRig, type Bus, type Inst } from './synth';

export type Impact = { tipo: 'splash' | 'wood' | 'rope' | 'net' | 'dock'; fuerza: number };
export interface LogEntry {
  kind: 'note' | 'attack' | 'cue' | 'layer';
  t: number;
  name: string;
  bus?: Bus;
  midi?: number;
  inst?: Inst;
  dur?: number;
  vel?: number;
  pan?: number;
  chord?: string;
  /** A deliberate clash (wrong answer, fire risk). */
  off?: boolean;
  cueAt?: number;
}
export interface EngineOptions {
  seed?: number;
  style?: StyleId;
  log?: (e: LogEntry) => void;
  /** Context times at which the lamps of the far bank light up after a win. */
  onLamps?: (times: number[]) => void;
}

type Who = 'X' | 'Y' | 'Z';
/** What the game may add to `ScoreState`. With these the music follows the board, however it was reached. */
export type RiverState = ScoreState & {
  /** Actions in force, oldest first (`close-gate` or `closeGate`). */
  actions?: readonly string[];
  /** Who is on the raft now. */
  aboard?: readonly Who[];
};
const cueId = (id: string) => (ACTION_CUE as Record<string, string>)[id] ?? id;
const HORIZON = 0.2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function createEngine(c: BaseAudioContext, dest: AudioNode, opts: EngineOptions = {}) {
  const seed = opts.seed ?? 1947;
  const styleId = opts.style ?? DEFAULT_STYLE, style = STYLES[styleId];
  const beat = 60 / style.bpm, S16 = beat / 4, BAR = beat * 4;
  const rig = createRig(c, dest, seed);
  const log = opts.log;
  let form = createForm(seed);
  let t0 = c.currentTime + 0.05;
  let step = 0; // next sixteenth to schedule
  let running = false, paused = false, disposed = false;
  let music = 1, sfx = 1;
  let scene: ScoreScene = 'menu';
  let state: RiverState | null = null;
  let stack: string[] = []; // only for callers that do not send `state.actions`
  let active = new Set<Layer>();
  const riders: Record<Who, number> = { X: 0, Y: 0, Z: 0 };
  let streak = 0;
  let victoryFrom = -1;
  let silentUntil = 0; // music notes are not written before this time
  const lastImpact: Record<string, number> = {};
  let curCue = 0, curName = '';
  let holdTune = 0; // the tune waits while a new sentence is read

  /** Time of sixteenth `n` of the clock. */
  const at16 = (n: number) => t0 + gridTime(n, style);
  const slotAt = (t: number) => Math.max(0, Math.floor((t - t0 + 1e-6) / (SLOT * S16)));
  const slotInfo = (i: number): Slot => form.slot(i);
  /** The chord in force at time `t`. */
  const chordAt = (t: number): Chord => (running ? slotInfo(slotAt(t)).chord : victoryFrom >= 0 ? CHORDS.Dmaj9 : CHORDS.Dm9);
  /** Next sixteenth of the swung grid: never more than 163 ms away. */
  const q = (now: number) => Math.max(at16(gridStep(now - t0, style)), now + 0.003);
  /** `k` sixteenths after the grid point `t`, following the swing. */
  const after = (t: number, k: number) => at16(gridStep(t - t0 - 0.004, style) + k);
  const nextBarTime = (now: number) => t0 + (Math.floor((now - t0) / BAR) + 1) * BAR;

  function emit(inst: Inst, t: number, midi: number, dur: number, vel: number, bus: Bus, name: string, off = false, pan = 0) {
    if ((bus === 'music' ? music : sfx) <= 0) return;
    rig.note(inst, t, midi, dur, vel, bus, pan);
    log?.({ kind: 'note', t, name, bus, midi, inst, dur, vel, pan, chord: chordAt(t).name, off, cueAt: bus === 'sfx' ? curCue : undefined });
  }
  /** Effect note: snapped to the chord or scale sounding when it starts. */
  const say = (inst: Inst, t: number, midi: number, dur: number, vel: number, pan = 0) =>
    emit(inst, t, snap(midi, allowedPcs(chordAt(t))), dur, vel, 'sfx', curName, false, pan);
  const sayTone = (inst: Inst, t: number, i: number, floor: number, dur: number, vel: number, pan = 0) =>
    emit(inst, t, chordTone(chordAt(t), i, floor), dur, vel, 'sfx', curName, false, pan);
  const clash = (inst: Inst, t: number, near: number, dur: number, vel: number) =>
    emit(inst, t, offNote(chordAt(t), near), dur, vel, 'sfx', curName, true);
  /** The answer under the finger: not tonal, immediate. */
  function touch(kind: 'brass' | 'wood' | 'water' | 'soft', peak = 1) {
    if (sfx <= 0) return;
    const t = c.currentTime;
    if (kind === 'brass') { rig.hit(t, 'bandpass', 2300, 5, 0.3 * peak, 0.035); rig.hit(t, 'bandpass', 870, 7, 0.34 * peak, 0.07); }
    else if (kind === 'wood') { rig.hit(t, 'bandpass', 420, 4, 0.55 * peak, 0.08); rig.thud(t, 150, 70, 0.2 * peak, 0.09); }
    else if (kind === 'water') rig.hit(t, 'bandpass', 900, 1.1, 0.3 * peak, 0.3, 'sfx', 350, 0.006);
    else rig.hit(t, 'bandpass', 1500, 2, 0.1 * peak, 0.025);
    log?.({ kind: 'attack', t, name: curName, bus: 'sfx', cueAt: curCue });
  }

  /* ---------------------------------------------------------------- music */
  const tension = () => (state && state.best > 0 ? clamp((state.tidesUsed - state.best * 0.6) / (state.best * 0.9)) : 0);
  const openness = () => (state && state.total > 0 ? clamp(state.across / state.total) : 0);

  function wanted(): Set<Layer> {
    const w = new Set<Layer>();
    if (scene !== 'game' && scene !== 'victory') return w;
    for (const id of state?.actions ?? stack) {
      const l = ACTION_LAYER[cueId(id)];
      if (l?.add) w.add(l.add);
      if (l?.drop) w.delete(l.drop);
    }
    if (state?.flow === 'slow') w.add('bass');
    return w;
  }

  /** The gallery under the sea: hull pressure, drops, a distant jet, a valve letting go. All very low. */
  function ambience(at: (s: number) => number, chord: Chord, half: number, bar: number, menu: boolean) {
    const r = rig.rand;
    if (half === 0 && bar % 6 === 5) rig.hit(at(3), 'bandpass', 146.8, 14, 0.14, 1.6, 'music', 110, 0.6); // the hull gives, D to A
    if (r() < 0.3) {
      const t = at(Math.floor(r() * SLOT)), midi = chordTone(chord, Math.floor(r() * 4), 84);
      rig.drip(t, midi, 0.012 + r() * 0.012);
      log?.({ kind: 'note', t, name: 'amb:drip', bus: 'music', midi, chord: chord.name });
    }
    if (menu) return;
    if (r() < 0.05) rig.hit(at(1), 'bandpass', 880, 1.4, 0.022, 1.8, 'music', 620, 0.7); // water jet
    if (r() < 0.035) rig.hit(at(5), 'bandpass', 2350, 1.2, 0.011, 0.8, 'music', 1500, 0.08); // steam valve
  }

  /** Writes half bar `i`; with `from`, only what has not sounded yet (the turn to the ending). */
  function writeSlot(i: number, from = 0) {
    const info = slotInfo(i), { chord, half } = info;
    const menu = scene === 'menu' || scene === 'levels';
    const victory = info.section === 'V';
    const cross = scene === 'game' && state?.phase === 'cross';
    const reading = scene === 'game' && !cross;
    const step0 = i * SLOT, start = at16(step0);
    const at = (s: number) => at16(step0 + Math.floor(s)) + (s % 1) * S16;
    /** A band is not a sequencer: a few milliseconds of give. */
    const loose = (s: number) => at(s) + (s % 4 ? (rig.rand() - 0.5) * 0.014 : rig.rand() * 0.005);

    const next = wanted();
    if (next.size !== active.size || [...next].some((l) => !active.has(l))) {
      active = next;
      log?.({ kind: 'layer', t: start, name: [...active].sort().join(',') || '(base)', chord: chord.name });
    }

    // the river is still there, under the band
    const swell = menu ? 0.022 : victory ? 0.016 : state?.flow === 'slow' ? 0.022 : 0.045;
    rig.ramp(rig.water, swell, at(0), 0.2);
    rig.ramp(rig.water, swell * 0.4, at(4), 0.3);
    if (start < silentUntil - 0.01) return;
    if (!from) ambience(at, chord, half, info.bar, menu);

    arrange({
      rig, style: styleId, info, next: slotInfo(i + 1), menu, reading, cross, victory, layers: active,
      tension: tension(), openness: openness(), riders, hush: reading && start < holdTune,
      m(inst, s, midi, len, vel, name, pan = 0) {
        const t = loose(s);
        if (t >= from) emit(inst, t, midi, len * S16, vel * (0.9 + rig.rand() * 0.2), 'music', name, false, pan);
      },
      drum(s, kind, vel, rate = 1, pan = 0) {
        const t = loose(s);
        if (t >= from && music > 0) rig.drum(t, kind, vel, rate, pan);
      },
      noise(s, hz, qv, peak, dec, attack, to = 0) {
        if (at(s) >= from && music > 0) rig.hit(at(s), 'bandpass', hz, qv, peak, dec, 'music', to, attack);
      },
    });
  }

  function tick() {
    if (!running || disposed) return;
    const now = c.currentTime;
    // after a stall (throttled tab) skip ahead instead of firing everything at once
    const behind = Math.ceil((now - t0) / (SLOT * S16)) * SLOT;
    if (at16(step) < now - 0.05) step = Math.max(step, behind);
    while (at16(step) < now + HORIZON) {
      writeSlot(step / SLOT);
      step += SLOT;
    }
  }

  function begin() {
    if (running || disposed) return;
    running = true;
    t0 = c.currentTime + 0.08;
    step = 0;
    form = createForm(seed);
    victoryFrom = -1;
    rig.ramp(rig.out, 1, c.currentTime, 0.05);
    rig.ramp(rig.crackle, 0.035, t0, 0.5);
    rig.ramp(rig.hum, 0.0045, t0, 1);
    applyTone(c.currentTime);
    tick();
  }
  function end() {
    if (!running) return;
    running = false;
    const t = c.currentTime;
    rig.release(t, true);
    rig.ramp(rig.out, 0, t, 0.06);
    rig.ramp(rig.water, 0, t, 0.05);
    rig.ramp(rig.crackle, 0, t, 0.05);
    rig.ramp(rig.hum, 0, t, 0.05);
  }

  /** Music level: held back behind the menu door and in the pause. */
  const trim = styleId === 'machine' ? 1.18 : 1; // the machine band is leaner
  const level = () => trim * (paused ? 0.35 : scene === 'menu' || scene === 'levels' ? 1.4 : 1);
  /** Brightness and level of the music for the scene and the pause. */
  function applyTone(t: number) {
    const hz = paused ? 480 : scene === 'menu' || scene === 'levels' ? 3400 : scene === 'victory' ? 7000 : 5200;
    rig.ramp(rig.tone, hz, t, 0.18);
    rig.space(scene !== 'menu' && scene !== 'levels', t);
    rig.ramp(rig.duck, level(), t, 0.15);
  }
  function duckFor(seconds: number, depth = 0.3) {
    const t = c.currentTime;
    rig.ramp(rig.duck, depth, t, 0.04);
    rig.ramp(rig.duck, level(), t + seconds, 0.4);
  }

  function resolve() {
    if (victoryFrom >= 0) return;
    const now = c.currentTime;
    victoryFrom = running ? slotAt(q(now)) : 0;
    if (!running) return;
    // turn to the major on the very next sixteenth: what was written ahead lets go and this half bar is rewritten
    const at = q(now);
    form.resolve(victoryFrom);
    rig.release(at - 0.02);
    writeSlot(victoryFrom, at);
    emit('upright', at, 38, BAR / 2, 0.3, 'music', 'root');
    [0, 4, 7, 11].forEach((k) => emit('brass', at, 62 + k, BAR / 4, 0.04, 'music', 'stab'));
    rig.drum(at, 'ride', 0.3);
    rig.drum(at, 'kick', 0.5);
    step = (victoryFrom + 1) * SLOT;
  }

  function setScene(s: ScoreScene) {
    if (s === scene) return;
    const was = scene;
    scene = s;
    if (s === 'victory') resolve();
    else {
      if (was === 'victory' || victoryFrom >= 0) { victoryFrom = -1; form = createForm(seed + Math.floor(c.currentTime)); if (running) { rig.release(c.currentTime); t0 = c.currentTime + 0.08; step = 0; } }
      if (s === 'menu' || s === 'levels') { stack = []; riders.X = riders.Y = riders.Z = 0; streak = 0; state = null; }
    }
    applyTone(c.currentTime);
  }

  function setState(s: RiverState) {
    const prev = state;
    state = s;
    // a new sentence is about to be read: the tune steps back for a moment
    if (prev && s.phase === 'prepare' && (s.actionsDone !== prev.actionsDone || s.phase !== prev.phase)) holdTune = c.currentTime + 1.6;
    // without the list of actions, a rewind or a restart takes back the latest ones
    if (prev && s.actionsDone < prev.actionsDone) stack.length = Math.min(stack.length, s.actionsDone);
    if (prev && (s.level !== prev.level || (s.actionsDone === 0 && s.across === 0 && prev.actionsDone > 0))) streak = 0;
    if (s.actionsDone === 0 && s.across === 0) stack = [];
    if (s.aboard) { riders.X = riders.Y = riders.Z = 0; for (const w of s.aboard) riders[w]++; }
    else if (s.phase === 'prepare') clearRiders();
  }
  /** The voices follow `state.aboard` when the game sends it; the cues only move them when it does not. */
  function moveRider(w: Who, d: 1 | -1) { if (!state?.aboard) riders[w] = Math.max(0, riders[w] + d); }
  function clearRiders() { if (!state?.aboard) riders.X = riders.Y = riders.Z = 0; }

  /* ---------------------------------------------------------------- effects */
  type Played = { n: number; midi: number };
  let line: Played | null = null; // last note of the melody the right answers are spelling
  const motifNote = (n: number) => MOTIF[Math.min(n, MOTIF.length - 1)]!;
  /** Note `n` of the motif over the chord at `t`, going the same way as the written one did from `from`. */
  function shaped(n: number, t: number, from: Played | null): Played {
    const set = allowedPcs(chordAt(t));
    return { n, midi: from ? contour(from.midi, motifNote(n) - motifNote(from.n), motifNote(n), set) : snap(motifNote(n), set) };
  }

  /** The music runs backwards: a swallowed filter and the theme read from the end. */
  function backwards(t: number, count: number) {
    const tail = retrograde(SECTIONS.A.tune.slice(0, 4)).slice(0, count);
    rig.ramp(rig.tone, 420, c.currentTime, 0.12);
    const back = nextBarTime(after(t, count * 2));
    rig.ramp(rig.tone, paused ? 480 : 5200, back - 0.1, 0.12);
    rig.release(c.currentTime);
    silentUntil = back;
    tail.forEach((m, i) => say(i % 2 ? 'vibes' : 'celesta', after(t, i * 2), m, 0.15, 0.09 + i * 0.012));
    for (let i = 0; i < count; i++) rig.hit(after(t, i * 2), 'bandpass', 500 + i * 130, 3, 0.1, 0.02, 'sfx', 0, 2 * S16 * 0.9); // reversed swells
  }

  /** The lamps and reliefs of the far bank light up one after another, on the eighths of the resolution. */
  function lamps(first: number) {
    const times = [0, 1, 2, 3, 4, 5].map((i) => after(first, i * 2));
    times.forEach((t, i) => {
      rig.hit(t, 'bandpass', 1250 + i * 90, 6, 0.3, 0.05);
      rig.thud(t, 170, 90, 0.16, 0.08);
      sayTone('pluck', t, i, 62, 0.3, 0.12, (i - 2.5) * 0.2);
    });
    opts.onLamps?.(times);
  }

  function cue<E extends FeedbackEvent>(event: E, data?: DataOf<E>) {
    if (disposed) return;
    const now = c.currentTime;
    const d = (data ?? {}) as { id?: string; who?: Who; riders?: Who[]; dir?: string; n?: number };
    curCue = now; curName = event;
    if (!running) rig.ramp(rig.out, 1, now, 0.01); // a preview after stop
    log?.({ kind: 'cue', t: now, name: event + (d.id ?? d.who ?? d.n ?? ''), cueAt: now });
    const t = q(now);
    /** `n` eighths after the answer starts. */
    const e8 = (n: number) => after(t, n * 2);
    switch (event as FeedbackEvent) {
      case 'hover': touch('soft', 0.6); break;
      case 'select': touch('soft', 2); sayTone('pluck', t, 2, 62, 0.1, 0.09); break;
      case 'uiOpen': touch('brass', 0.6); sayTone('vibes', t, 0, 62, 0.3, 0.09); sayTone('vibes', e8(1), 2, 62, 0.4, 0.09); break;
      case 'uiClose': touch('brass', 0.6); sayTone('vibes', t, 2, 62, 0.3, 0.08); sayTone('vibes', e8(1), 0, 62, 0.4, 0.08); break;
      case 'slot': // the plate seats: the first note of the motif
        {
          touch('brass'); touch('wood', 0.6);
          const first = shaped(0, t, null);
          if (!streak) line = first;
          say('celesta', t, first.midi, 0.5, 0.2);
        }
        break;
      case 'actionOk': {
        stack.push(String(d.id ?? ''));
        streak++;
        touch('brass'); touch('wood');
        const n = (streak % MOTIF.length) || MOTIF.length - 1; // note N of the theme for the N-th right answer
        line = shaped(n, t, streak > 1 ? line : (line ?? shaped(0, t, null)));
        say('celesta', t, line.midi, 0.8, 0.24);
        say('vibes', t, line.midi - 12, 0.8, 0.13);
        sayTone('piano', t, 0, 50, 1, 0.09);
        if (streak % MOTIF.length === MOTIF.length - 1) [1, 2, 3, 4].forEach((k, i) => sayTone('celesta', after(t, i + 1), k, 67, 0.8, 0.11));
        break;
      }
      case 'jam': // a dull wrong note that settles downwards
        streak = 0;
        touch('wood');
        clash('clarinet', t, 56, 0.14, 0.14);
        sayTone('clarinet', e8(1), 0, 48, 0.3, 0.13);
        break;
      case 'predictFalse': // half the motif, left hanging
        streak = 0;
        touch('brass', 0.7);
        {
          let half: Played | null = null;
          for (let n = 0; n < 3; n++) { half = shaped(n, e8(n), half); say('vibes', e8(n), half.midi, 0.3, 0.13); }
        }
        sayTone('vibes', e8(3), 4, 62, 1.8, 0.12);
        break;
      case 'board': {
        const w = d.who ?? 'X';
        moveRider(w, 1);
        touch('wood', 0.8);
        if (w === 'X') sayTone('celesta', t, 2, 72, 0.5, 0.17);
        else if (w === 'Y') sayTone('brass', t, 1, 55, 0.4, 0.11);
        else sayTone('clarinet', t, 0, 45, 0.45, 0.2);
        if ((w === 'X' && riders.Z) || (w === 'Z' && riders.X) || (riders.X && riders.Z)) { clash('brass', e8(1), 61, 0.25, 0.06); touch('brass', 0.5); }
        break;
      }
      case 'unboard': {
        const w = d.who ?? 'X';
        moveRider(w, -1);
        touch('wood', 0.5);
        if (w === 'X') sayTone('celesta', t, 0, 72, 0.3, 0.1);
        else if (w === 'Y') sayTone('brass', t, 0, 52, 0.2, 0.07);
        else sayTone('clarinet', t, 0, 40, 0.3, 0.12);
        break;
      }
      case 'cross': {
        clearRiders();
        for (const w of d.riders ?? []) moveRider(w, 1);
        touch('water');
        const up = d.dir !== 'back';
        [0, 1, 2].forEach((i) => sayTone('pizz', e8(i), up ? i : 2 - i, 45, 0.3, 0.2));
        break;
      }
      case 'arrive':
        clearRiders();
        touch('wood');
        [1, 2, 4].forEach((k, i) => sayTone('celesta', after(t, i), k, 67, 0.8, 0.13));
        sayTone('bass', t, 0, 38, 1, 0.22);
        break;
      case 'conflict':
        streak = 0;
        touch('brass');
        clash('viola', t, 64, 0.35, 0.09);
        sayTone('viola', t, 0, 62, 0.35, 0.07);
        sayTone('clarinet', e8(3), 0, 45, 0.4, 0.12);
        break;
      case 'flare': { // a low blow and a bar of silence
        streak = 0;
        clearRiders();
        rig.thud(now, 130, 42, 0.75, 1.1);
        rig.hit(now, 'lowpass', 2400, 0.6, 0.5, 1.2, 'sfx', 140, 0.004);
        log?.({ kind: 'attack', t: now, name: curName, bus: 'sfx', cueAt: now });
        const back = nextBarTime(now) + BAR;
        rig.ramp(rig.gate, 0, now + 0.02, 0.05);
        rig.ramp(rig.gate, 1, back - 0.05, 0.08);
        rig.release(now + 0.1);
        silentUntil = back;
        break;
      }
      case 'raftSwept':
        streak = 0;
        duckFor(2.6);
        touch('water', 1.6);
        rig.hit(now, 'bandpass', 250, 0.9, 0.45, 2.4, 'sfx', 1100, 0.7);
        [0, 1, 2, 3].forEach((i) => sayTone('brass', e8(i * 2), 3 - i, 50, 0.55, 0.15));
        sayTone('bass', t, 0, 38, 2.2, 0.22);
        break;
      case 'bridgeFalls':
        duckFor(2.2);
        touch('wood', 1.3);
        rig.thud(now, 110, 45, 0.45, 0.6);
        for (let i = 1; i < 7; i++) rig.hit(now + i * 0.09 + rig.rand() * 0.05, 'bandpass', 250 + rig.rand() * 600, 5, 0.4 - i * 0.04, 0.09);
        rig.hit(now + 0.65, 'bandpass', 800, 0.8, 0.4, 1.3, 'sfx', 250, 0.02);
        sayTone('brass', t, 0, 50, 1.2, 0.12);
        sayTone('brass', t, 2, 50, 1.2, 0.08);
        break;
      case 'whatIf': // a ghost of the theme: backwards, short
        touch('soft', 2);
        backwards(t, 4);
        break;
      case 'rewind':
        touch('brass');
        backwards(t, 8);
        break;
      case 'tide':
        touch('water', 0.8);
        sayTone('bass', t, 0, 38, 0.9, 0.2);
        break;
      case 'star': { // three rising notes that close the theme (D E A: in D minor and in D major)
        const n = Math.max(1, Math.min(3, d.n ?? 1));
        touch('brass', 0.8);
        say('celesta', t, [74, 76, 81][n - 1]!, 1.2, 0.22);
        say('vibes', t, [62, 64, 69][n - 1]!, 1.2, 0.12);
        break;
      }
      case 'win':
        resolve();
        touch('brass');
        [0, 1, 2, 3, 4].forEach((k, i) => sayTone('celesta', after(t, i), k, 62, 1.2, 0.13));
        sayTone('brass', t, 1, 57, 1.6, 0.09);
        lamps(after(t, 6));
        break;
      case 'doorWheel': touch('brass'); for (let i = 1; i < 8; i++) rig.hit(now + i * 0.11, 'bandpass', 1300 - i * 60, 6, 0.2, 0.04); sayTone('bass', t, 0, 38, 1.2, 0.14); break;
      case 'doorOpen':
        touch('wood', 1.4);
        rig.hit(now, 'lowpass', 180, 1, 0.5, 1.8, 'sfx', 1400, 0.4);
        [0, 2, 3, 4].forEach((k, i) => sayTone('strings', e8(i), k, 53, 1.2, 0.07));
        break;
      case 'pause': touch('soft', 2); paused = true; applyTone(now); break;
      case 'resume': touch('soft', 2); paused = false; applyTone(now); break;
    }
  }

  /** Physics: splashes, timber, rope, net and dock. Noise with a tuned-by-ear resonance, never a note. */
  function impact({ tipo, fuerza }: Impact) {
    if (disposed || sfx <= 0) return;
    const now = c.currentTime, f = clamp(fuerza);
    if (f <= 0.02 || now - (lastImpact[tipo] ?? -1) < 0.07) return;
    lastImpact[tipo] = now;
    const r = 0.85 + rig.rand() * 0.3, v = 0.15 + 0.85 * f;
    if (tipo === 'splash') { rig.hit(now, 'bandpass', 1500 * r, 0.8, 0.4 * v, 0.2 + 0.5 * f, 'sfx', 320, 0.005); if (f > 0.4) rig.thud(now, 190, 70, 0.25 * v, 0.14); }
    else if (tipo === 'wood') { rig.hit(now, 'bandpass', 380 * r, 5, 1.8 * v, 0.07 + 0.08 * f); rig.hit(now, 'bandpass', 1050 * r, 7, 0.6 * v, 0.035); rig.thud(now, 210 * r, 120, 0.12 * v, 0.06); }
    else if (tipo === 'rope') { rig.hit(now, 'bandpass', 230 * r, 9, 2 * v, 0.2, 'sfx', 340, 0.012); rig.hit(now + 0.09, 'bandpass', 310 * r, 9, 1.4 * v, 0.14, 'sfx', 250, 0.03); }
    else if (tipo === 'net') { for (let i = 0; i < 4; i++) rig.hit(now + i * 0.035, 'bandpass', (650 + i * 190) * r, 3, 0.65 * v, 0.07); }
    else { rig.thud(now, 120 * r, 55, 0.4 * v, 0.2); rig.hit(now, 'lowpass', 600, 0.8, 0.4 * v, 0.14); }
  }

  return {
    tick,
    start: begin,
    stop: end,
    pause() { if (!paused) cue('pause'); },
    resume() { if (paused) cue('resume'); },
    scene: setScene,
    state: setState,
    cue,
    impact,
    setMusic(v: number) { music = clamp(v); rig.ramp(rig.musicVol, music, c.currentTime, 0.08); },
    setSfx(v: number) { sfx = clamp(v); rig.ramp(rig.sfxVol, sfx, c.currentTime, 0.05); },
    /** Hidden tab: close the output without losing the place. */
    mute(hidden: boolean) { rig.ramp(rig.out, hidden ? 0 : 1, c.currentTime, 0.02); },
    chordAt,
    allowedAt: (t: number) => tonePcs(chordAt(t)),
    info: () => ({ running, t0, style: styleId, voices: rig.sounding(), layers: [...active].sort(), riders: { ...riders }, streak }),
    dispose() { end(); disposed = true; rig.dispose(); },
  };
}
export type Engine = ReturnType<typeof createEngine>;
