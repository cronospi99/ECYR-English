/* Map of Sequence, the Tidal Lock: a clock with water in it. E dorian, straight and quick: marimba that goes tick and
   tock, strings that swell like the tide, valves for drums. While planning the band only keeps time: each sentence winds
   the spring a little, the same for a good one as for a bad one. When the lever goes down every job is a voice, and the
   voices come in one after another as the jobs are done, all with the same phrase: the order is heard as a canon. */
import type { Band } from './arrange';
import { bassNote, chordTone, snap, allowedPcs } from './harmony';
import { LOCK_BPM } from './lock-time';
import type { MapScore } from './map';
import type { Section, SectionId } from './score';
import type { Drum, Inst } from './synth';

const SECTIONS: Record<SectionId, Section> = {
  I: { chords: [['Em9'], ['Em9'], ['Cmaj7'], ['B7b9']], tune: [[], [], [], [[10, 2, 71], [12, 2, 75], [14, 2, 78]]] },
  /** Tick and tock: one note stays, the other climbs. */
  A: {
    chords: [['Em9'], ['A13'], ['Em9'], ['Cmaj7'], ['Am7'], ['Bm7'], ['Cmaj7', 'D13'], ['B7b9']],
    tune: [
      [[0, 2, 71], [2, 2, 76], [4, 2, 71], [6, 2, 79], [8, 4, 78], [12, 4, 74]], [[0, 2, 73], [2, 2, 76], [4, 2, 73], [6, 2, 79], [8, 6, 76]],
      [[0, 2, 71], [2, 2, 76], [4, 2, 71], [6, 2, 81], [8, 4, 79], [12, 4, 78]], [[0, 2, 76], [4, 2, 72], [6, 2, 79], [10, 6, 76]],
      [[0, 2, 72], [2, 2, 76], [4, 2, 72], [6, 2, 81], [8, 4, 79], [12, 4, 76]], [[0, 2, 74], [2, 2, 78], [4, 2, 74], [6, 2, 81], [8, 6, 78]],
      [[0, 4, 79], [4, 4, 76], [8, 4, 78], [12, 4, 81]], [[0, 6, 83], [8, 2, 75], [10, 2, 78], [12, 4, 81]],
    ],
  },
  /** The water comes in: long notes that rise. */
  B: {
    chords: [['Am7'], ['D13'], ['Gmaj7'], ['Cmaj7'], ['Am7'], ['B7b9'], ['Em9'], ['B7b9']],
    tune: [
      [[0, 10, 72], [10, 6, 76]], [[0, 8, 78], [8, 8, 74]], [[0, 10, 71], [10, 6, 74]], [[0, 8, 76], [8, 8, 79]],
      [[0, 10, 81], [10, 6, 79]], [[0, 8, 78], [8, 8, 75]], [[0, 6, 76], [6, 10, 71]], [[2, 2, 71], [4, 4, 75], [8, 4, 78], [12, 4, 81]],
    ],
  },
  /** The bridge quotes the motif of the game, once. */
  C: {
    chords: [['Em9'], ['Cmaj7'], ['Am7'], ['B7b9']],
    tune: [
      [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 66]], [[2, 2, 67], [4, 10, 71]], [[2, 2, 69], [4, 10, 72]], [[0, 6, 75], [6, 6, 78], [14, 2, 71]],
    ],
  },
};

/** Out at sea: the clock turned to E major, and the motif before the last turn. */
const VICTORY: Section = {
  chords: [['Emaj9'], ['Amaj7'], ['Emaj9'], ['A13'], ['C#m7'], ['F#m9'], ['Amaj7', 'B13'], ['Emaj9']],
  tune: [
    [[0, 2, 71], [2, 2, 76], [4, 2, 71], [6, 2, 80], [8, 4, 78], [12, 4, 75]], [[0, 2, 73], [2, 2, 76], [4, 2, 73], [6, 2, 80], [8, 6, 76]],
    [[0, 2, 71], [2, 2, 76], [4, 2, 71], [6, 2, 83], [8, 4, 80], [12, 4, 78]], [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 73]],
    [[0, 2, 73], [2, 2, 76], [4, 2, 73], [6, 2, 80], [8, 4, 83], [12, 4, 80]], [[0, 4, 81], [4, 4, 78], [8, 8, 76]],
    [[0, 4, 80], [4, 4, 76], [8, 4, 78], [12, 4, 75]], [[0, 4, 76], [4, 4, 80], [8, 8, 83]],
  ],
};

/** The voice of each job: what belongs to the city is wood, what belongs to the sea is metal, air is a reed. */
interface Voice { inst: Inst; floor: number; pan: number; vel: number }
export const LOCK_VOICE: Record<string, Voice> = {
  'close-inner': { inst: 'marimba', floor: 52, pan: -0.5, vel: 0.2 }, 'open-inner': { inst: 'marimba', floor: 64, pan: -0.5, vel: 0.17 },
  'close-outer': { inst: 'brass', floor: 50, pan: 0.5, vel: 0.085 }, 'open-outer': { inst: 'trumpet', floor: 62, pan: 0.5, vel: 0.1 },
  'open-vent': { inst: 'clarinet', floor: 60, pan: -0.2, vel: 0.13 }, 'close-vent': { inst: 'clarinet', floor: 52, pan: -0.2, vel: 0.15 },
  release: { inst: 'vibes', floor: 67, pan: 0.15, vel: 0.14 }, hook: { inst: 'pizz', floor: 52, pan: 0.1, vel: 0.2 }, 'set-net': { inst: 'celesta', floor: 74, pan: 0.6, vel: 0.11 },
  fill: { inst: 'pluck', floor: 57, pan: 0.35, vel: 0.14 }, drain: { inst: 'piano', floor: 50, pan: -0.35, vel: 0.13 }, charge: { inst: 'viola', floor: 60, pan: 0, vel: 0.09 }, heat: { inst: 'prepared', floor: 62, pan: 0.05, vel: 0.16 },
};
/** The phrase of the canon, half a bar at a time: [sixteenth, tone of the chord, length]. Any two halves fit together. */
const CANON: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 0, 2], [2, 2, 1.5], [4, 0, 2], [6, 3, 2]], [[0, 4, 3], [3, 3, 1.5], [6, 2, 2]], [[0, 1, 2], [2, 3, 2], [5, 2, 2]], [[0, 2, 4], [4, 1, 3]],
];

function arrange(b: Band) {
  const { info, rig, m } = b;
  const { chord, half, barIn, bars, part } = info;
  const r = rig.rand, slot = info.bar * 2 + half;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.85 + r() * 0.3), rate * (0.98 + r() * 0.04), pan);
  const lock = b.menu ? undefined : b.state?.lock, voices = lock?.voices ?? [], work = b.cross && !b.victory;
  const full = b.cross || b.victory || part === 'A3' || part === 'B', urgent = !b.victory && !work && b.tension > 0.45;
  const brk = barIn === bars - 1 && part === 'A2' && !b.cross;
  const soft = (b.menu ? 0.88 : b.reading ? 0.9 : 1) * (1 + Math.min(7, voices.length) * 0.02);
  const tone = (k: number, floor: number) => chordTone(chord, k, floor), scale = allowedPcs(chord);

  /* ---- the tune: marimba; the water sings in the strings; the machine at work has the canon instead ---- */
  if (info.lead !== 'none' && !b.hush && !work) {
    const vel = b.victory ? 1.2 : 1;
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8;
      if (part === 'B' && !b.menu) { m('viola', at, midi, len, 0.13 * vel, 'theme', -0.15); m('vibes', at, midi, len, 0.08 * vel, 'theme', 0.3); continue; }
      const inst: Inst = b.victory ? 'trumpet' : info.lead === 'second' ? 'vibes' : 'marimba';
      m(inst, at, midi, len * 0.9, (inst === 'marimba' ? 0.26 : inst === 'vibes' ? 0.17 : 0.12) * vel, 'theme', -0.15);
      if (b.victory || part === 'A3') m(b.victory ? 'marimba' : 'celesta', at, midi + (b.victory ? 0 : 12), len, (b.victory ? 0.17 : 0.06) * vel, 'theme', 0.3);
    }
  }

  if (brk) {
    // the spring is wound: the wheel slips, clicks back, and off again
    if (half === 0) { d(0, 'kick', 0.45); m('upright', 0, bassNote(chord, 40), 3, 0.3, 'root'); d(0, 'anvil', 0.1, 0.5); d(4, 'block', 0.16, 1.3); }
    else [0, 2, 4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'gear' : 'block', 0.1 + i * 0.045, 0.85 + i * 0.07, i % 2 ? 0.3 : -0.3));
    return;
  }

  /* ---- the clock: tick on the left, tock on the right, and the small wheel between ---- */
  d(0, 'block', 0.17 * soft, 1.25, -0.35); d(4, 'block', 0.14 * soft, 0.94, 0.35);
  for (const s of [2, 6]) d(s, 'gear', 0.12 * soft, 1.15, s === 2 ? 0.45 : -0.45);
  if (full || urgent) for (const s of [1, 3, 5, 7]) d(s, 'gear', 0.055 * soft, 1.5, 0.2);

  /* ---- three, three, two: the bass turns the big wheel ---- */
  const root = bassNote(chord, 40), bv = 0.28 * soft;
  const bass = (s: number, midi: number, len: number, vel: number, n = 'root') => m('upright', s, midi, len, vel * (0.9 + r() * 0.2), n);
  bass(0, root, 2.6, bv);
  bass(3, snap(root + 12, scale), 1.6, bv * 0.6);
  if (half && r() < 0.7) bass(6, bassNote(b.next.chord, 40) + (r() < 0.5 ? 1 : -1), 1.5, bv * 0.75, 'approach');
  else bass(6, snap(root + 7, scale), 1.5, bv * 0.75);

  /* ---- valves and drums ---- */
  if (half === 0) { d(0, 'kick', 0.26 * soft); d(3, 'kick', 0.13 * soft); } else { d(0, 'kick', 0.18 * soft); d(4, 'tap', 0.19 * soft, 0.95, 0.1); }
  if (full) for (const [s, v] of [[0, 0.1], [3, 0.07], [6, 0.09]] as const) d(s, 'ride', v * 0.5 * soft, 0.9, 0.35);
  if (half === 1 && barIn % 2) b.noise(6, 3200, 1, 0.032 * soft, 0.2, 0.015, 1400); // a valve lets go
  if (half === 0 && barIn % 4 === 2) b.noise(0, 420, 0.8, 0.05 * soft, 0.9, 0.35, 900); // the water moves in the wall
  if (half === 1 && barIn % 4 === 3) [4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'rim' : 'tap', 0.09 + i * 0.05, 1 + i * 0.06));

  /* ---- plucked chords behind the beat ---- */
  if (!work) for (const s of half ? [3, 6] : [3]) [1, 2, 3].forEach((k, i) => m('pluck', s + i * 0.05, tone(k, 57), 1.3, 0.055 * soft, 'comp', 0.3 - i * 0.1));
  if (b.victory || part === 'C' || part === 'B') [0, 2].forEach((k) => m('strings', 0, tone(k, 52), 8, 0.045, 'pad', k ? 0.3 : -0.3));

  /* ---- the plan: one more note of the spring for each sentence, whatever it says ---- */
  if (lock && !b.cross && !b.victory) for (let i = 0; i < Math.min(8, lock.lines); i++) { const s = (i * 3) % 8; m('prepared', s, tone((i + slot) % 4, 69), 1, 0.055, 'spring', -0.5); }

  /* ---- the canon: voice n says what voice n-1 said half a bar ago ---- */
  const all = b.victory ? Object.keys(LOCK_VOICE).filter((_, i) => i % 2 === slot % 2 || voices.length > i) : voices;
  const names = b.victory ? (voices.length ? voices : all) : voices, crowd = names.length > 4 ? 0.82 : 1;
  names.forEach((id, i) => {
    const v = LOCK_VOICE[id];
    if (!v) return;
    const line = CANON[((slot - i) % CANON.length + CANON.length) % CANON.length]!, busy = lock?.running.includes(id) ?? false;
    line.forEach(([s, k, len]) => m(v.inst, s, tone(k, v.floor), len, v.vel * crowd * (b.victory ? 0.6 : 1), `voice:${id}`, v.pan));
    if (!busy || b.victory) return;
    // while it runs it bubbles: in goes up, out goes down, air and heat stay and tremble
    const way = id === 'fill' ? 1 : id === 'drain' ? -1 : 0;
    for (let s = 0; s < 8; s++) m(id === 'heat' ? 'prepared' : 'marimba', s, tone(way > 0 ? s % 4 + half : way < 0 ? 4 - (s % 4) - half : s % 2, id === 'charge' ? 69 : 60), 0.9, (s % 2 ? 0.05 : 0.08) * crowd, `run:${id}`, v.pan);
    b.noise(0, way < 0 ? 900 : 380, 0.9, 0.05, 0.85, 0.2, way < 0 ? 380 : 900);
  });
}

export const LOCK: MapScore = {
  style: { bpm: LOCK_BPM, grid: [0, 0.25, 0.5, 0.75] },
  sections: SECTIONS,
  victory: VICTORY,
  spell: [71, 76, 79, 78, 74, 76, 81, 83],
  finale: { bass: 40, chord: [64, 68, 71, 75] },
  water: 0.9,
  gain: () => 1.04,
  layers(state) {
    const k = state?.lock;
    if (!k) return new Set();
    return new Set([...(k.lines ? [`spring:${Math.min(8, k.lines)}`] : []), ...k.voices.map((v) => `voice:${v}`)]);
  },
  arrange,
  // an accident: the wheel drags before it catches again
  drag: [0.7, 0.8, 0.9],
  /** The lever, the hands, the instruments and the accidents. All of them after the lever: nothing here gives a hint. */
  answer(event, data, { rig, now, t, after, say, sayTone, touch, duck, bell, screech, drag }) {
    const id = data.id ?? '';
    const click = (at: number, hz: number, v = 0.25) => rig.hit(at, 'bandpass', hz, 9, v, 0.03);
    if (event === 'cross') { // the lever: a ratchet, a blow, and everything starts
      touch('wood', 1.2);
      for (let i = 0; i < 6; i++) click(now + 0.03 + i * 0.045, 900 + i * 110, 0.3);
      rig.thud(now + 0.32, 110, 42, 0.55, 0.35); rig.hit(now + 0.32, 'bandpass', 700, 8, 0.5, 0.2);
      sayTone('bass', after(t, 2), 0, 40, 1.2, 0.26);
      return true;
    }
    if (event === 'board') { // a job begins: its own noise, and its voice calls
      const v = LOCK_VOICE[id];
      touch('brass', 0.8);
      if (id.endsWith('-inner') || id.endsWith('-outer')) {
        for (let i = 0; i < 7; i++) click(now + i * 0.06, 420 + i * (id.startsWith('open') ? 40 : -25), 0.2);
        rig.hit(now, 'bandpass', 240, 3, 0.4, 0.5, 'sfx', id.startsWith('open') ? 420 : 150, 0.05); rig.thud(now + 0.5, 95, 40, id.startsWith('close') ? 0.6 : 0.3, 0.35);
      } else if (id.endsWith('-vent')) { screech(now, 0.18); rig.hit(now + 0.12, 'highpass', 3000, 0.7, 0.22, id === 'open-vent' ? 0.6 : 0.2, 'sfx', 0, 0.05); }
      else if (id === 'release' || id === 'hook') { for (let i = 0; i < 5; i++) click(now + i * 0.07, 1500 - i * 90, 0.28); rig.thud(now + 0.34, 150, 70, 0.3, 0.14); }
      else if (id === 'set-net') for (let i = 0; i < 6; i++) rig.hit(now + i * 0.05, 'bandpass', 700 + i * 160, 3, 0.3, 0.08);
      else if (id === 'fill') { rig.thud(now, 130, 60, 0.3, 0.2); rig.hit(now + 0.05, 'bandpass', 300, 0.8, 0.5, 1.5, 'sfx', 1100, 0.4); }
      else if (id === 'drain') rig.hit(now + 0.03, 'bandpass', 1100, 0.9, 0.45, 1.4, 'sfx', 260, 0.25);
      else rig.hit(now + 0.03, id === 'heat' ? 'lowpass' : 'highpass', id === 'heat' ? 500 : 2400, 0.8, 0.3, 0.9, 'sfx', 0, 0.2);
      if (v) [0, 2, 4].forEach((k, i) => sayTone(v.inst, after(t, i * 2), k, v.floor, 0.4, Math.min(0.3, v.vel * 1.5), v.pan));
      return true;
    }
    if (event === 'unboard') { // it ends: two steps down and a tap that closes
      const v = LOCK_VOICE[id];
      touch('wood', 0.7); click(now + 0.05, 640, 0.3);
      if (v) [2, 0].forEach((k, i) => sayTone(v.inst, after(t, i * 2), k, v.floor, 0.35, Math.min(0.24, v.vel * 1.3), v.pan));
      return true;
    }
    if (event === 'arrive') { // an instrument speaks, or the load is through
      touch(id === 'tide' ? 'water' : 'brass', 0.9);
      if (id === 'bell') bell(now);
      else if (id === 'needle') [0, 2, 4].forEach((k, i) => sayTone('vibes', after(t, i), k, 74, 0.5, 0.15, -0.3));
      else if (id === 'light') { sayTone('celesta', t, 2, 79, 0.9, 0.22, -0.2); sayTone('celesta', after(t, 2), 4, 79, 1.4, 0.2, -0.2); }
      else if (id === 'tide') { sayTone('brass', t, 0, 40, 1.2, 0.2); sayTone('brass', t, 2, 40, 1.2, 0.14); rig.hit(now, 'bandpass', 300, 0.8, 0.4, 1.6, 'sfx', 700, 0.5); }
      else if (id === 'valve') { click(now, 2100, 0.5); rig.thud(now + 0.02, 220, 90, 0.35, 0.1); sayTone('clarinet', t, 0, 52, 0.4, 0.14); }
      else { [0, 1, 2, 3, 4].forEach((k, i) => sayTone('vibes', after(t, i), k, 64, 0.9, 0.13)); rig.hit(now, 'bandpass', 420, 0.8, 0.45, 1.8, 'sfx', 1400, 0.4); }
      return true;
    }
    if (event === 'conflict') { // voices that run into each other, and the noise of each accident
      const wet = /surge|spill|overflow|whirl|strain|late|adrift|sinks/.test(id), dry = /drop|snap|hose/.test(id);
      touch(wet ? 'water' : 'brass', 1.3);
      if (wet) { rig.hit(now, 'bandpass', 260, 0.7, 0.7, 1.5, 'sfx', 900, 0.03); rig.thud(now, 120, 45, 0.6, 0.6); }
      else if (dry) { rig.thud(now, 140, 48, 0.75, 0.5); for (let i = 1; i < 5; i++) rig.hit(now + i * 0.07, 'bandpass', 300 + rig.rand() * 700, 5, 0.35, 0.08); }
      else for (let i = 0; i < 9; i++) { const f = 190 + rig.rand() * 360; rig.thud(now + i * 0.07, f, f * 1.9, 0.14, 0.07); }
      if (/strain|vacuum/.test(id)) screech(now + 0.1, 0.5);
      duck(1.6, 0.25);
      drag();
      say('trumpet', after(t, 4), 62, 0.25, 0.07); say('trumpet', after(t, 6), 58, 0.5, 0.07);
      return false; // and the clash of the game itself
    }
    return false;
  },
};
