/* Map of Testimony, the Records Room: an office strut in B flat that never stops typing. The keys of a typewriter keep the
   sixteenths, a bell ends each page, air runs through the tubes and a guitar chops behind. Each witness has an instrument: it
   comes in when they speak for the first time, and the file brings them together. */
import type { ActionCue } from '../feedback';
import type { Band } from './arrange';
import { allowedPcs, bassNote, chordTone, snap } from './harmony';
import type { MapScore } from './map';
import type { Section, SectionId } from './score';
import type { Drum, Inst } from './synth';

/** The cue that brings each witness in, in the order of the two of each group: X, X, Y, Y, Z, Z. */
export const PLAYS: readonly ActionCue[] = ['guide', 'reinforce', 'collectPlanks', 'placeCrank', 'recoverRope', 'launch'];
/** What each one plays, and from where. */
const PARTS: readonly { inst: Inst; pan: number; floor: number }[] = [
  { inst: 'clarinet', pan: -0.55, floor: 62 }, { inst: 'vibes', pan: 0.55, floor: 69 }, { inst: 'brass', pan: -0.3, floor: 50 }, { inst: 'viola', pan: 0.35, floor: 57 }, { inst: 'marimba', pan: -0.65, floor: 60 }, { inst: 'prepared', pan: 0.65, floor: 48 },
];
const SECTIONS: Record<SectionId, Section> = {
  I: { chords: [['Bbmaj7'], ['Bbmaj7'], ['Cm9'], ['F9']], tune: [[], [], [], [[8, 1, 72], [9, 1, 72], [10, 1, 72], [11, 1, 72], [12, 4, 77]]] },
  /** Four quick keys and a step: a line, another line, and the carriage comes back. */
  A: {
    chords: [['Bbmaj7'], ['Gm9'], ['Cm9'], ['F9'], ['Bbmaj7'], ['Eb9'], ['Cm9', 'F9'], ['Bbmaj7']],
    tune: [
      [[0, 1, 74], [1, 1, 74], [2, 1, 74], [3, 1, 74], [4, 2, 77], [6, 2, 74], [10, 2, 70], [12, 4, 72]], [[0, 2, 70], [2, 2, 69], [4, 4, 67], [10, 1, 67], [11, 1, 67], [12, 4, 74]],
      [[0, 1, 75], [1, 1, 75], [2, 1, 75], [3, 1, 75], [4, 2, 79], [6, 2, 75], [10, 2, 77], [12, 4, 74]], [[0, 2, 72], [2, 2, 74], [4, 6, 77], [12, 2, 75], [14, 2, 72]],
      [[0, 1, 77], [1, 1, 77], [2, 1, 77], [3, 1, 77], [4, 2, 81], [6, 2, 77], [10, 2, 74], [12, 4, 79]], [[0, 2, 79], [2, 2, 77], [4, 4, 73], [8, 6, 75]],
      [[0, 2, 74], [2, 2, 75], [4, 2, 79], [6, 2, 72], [8, 2, 69], [10, 2, 74], [12, 4, 75]], [[0, 4, 74], [6, 2, 70], [8, 4, 70]],
    ],
  },
  /** Somebody is not telling the truth: short brass, and questions that go up. */
  B: {
    chords: [['Gm9'], ['Cm9'], ['F9'], ['Bbmaj7'], ['Eb9'], ['Am7b5'], ['D7b9'], ['Gm6', 'F9']],
    tune: [
      [[2, 2, 79], [4, 2, 82], [6, 4, 81], [12, 2, 77], [14, 2, 74]], [[0, 6, 75], [8, 2, 74], [10, 2, 72], [12, 4, 79]], [[2, 2, 77], [4, 2, 81], [6, 4, 79], [12, 2, 75], [14, 2, 72]], [[0, 6, 74], [8, 2, 72], [10, 2, 70], [12, 4, 77]],
      [[2, 2, 75], [4, 2, 79], [6, 4, 82], [12, 4, 73]], [[0, 4, 72], [4, 4, 75], [8, 6, 79]], [[0, 1, 78], [1, 1, 78], [2, 1, 78], [3, 1, 78], [4, 4, 81], [8, 2, 75], [10, 2, 74], [12, 4, 72]], [[0, 6, 70], [8, 2, 69], [10, 2, 72], [12, 4, 75]],
    ],
  },
  /** The bridge quotes the motif of the game, once. */
  C: {
    chords: [['Dm7'], ['Gm9'], ['Cm9'], ['F9']],
    tune: [[[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 8, 74], [8, 6, 70]], [[0, 4, 75], [4, 4, 74], [8, 6, 67]], [[0, 2, 69], [2, 2, 72], [4, 4, 75], [8, 8, 77]]],
  },
};
/** The file is sealed: everybody who spoke, together, and the motif before the last page. */
const VICTORY: Section = {
  chords: [['Bbmaj7'], ['Ebmaj7'], ['Cm9'], ['F9'], ['Dm7'], ['Gm9'], ['Cm9', 'F9'], ['Bbmaj7']],
  tune: [
    [[0, 1, 74], [1, 1, 74], [2, 1, 74], [3, 1, 74], [4, 2, 77], [6, 2, 82], [10, 2, 77], [12, 4, 81]], [[0, 2, 79], [2, 2, 82], [4, 4, 75], [8, 6, 79]],
    [[0, 1, 75], [1, 1, 75], [2, 1, 75], [3, 1, 75], [4, 2, 79], [6, 2, 82], [10, 2, 79], [12, 4, 74]], [[0, 2, 72], [2, 2, 77], [4, 4, 81], [8, 6, 75]],
    [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 2, 70], [2, 2, 74], [4, 4, 81], [8, 6, 77]],
    [[0, 2, 75], [2, 2, 79], [4, 4, 74], [8, 2, 72], [10, 2, 77], [12, 4, 81]], [[0, 4, 82], [4, 2, 77], [6, 2, 74], [8, 6, 70]],
  ],
};
/** Which sixteenths of the half bar the keys strike. It changes, so that it is somebody typing and not a clock. */
const TYPING = ['10110110', '11101011', '10111010', '11011101', '10101111', '11110110'];

function arrange(b: Band) {
  const { info, rig, m } = b, { chord, half, barIn, bars, part } = info, r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.84 + r() * 0.32), rate * (0.98 + r() * 0.04), pan);
  const brk = barIn === bars - 1 && part === 'A2' && !b.cross, full = b.cross || b.victory || part === 'A3' || part === 'B', urgent = !b.victory && b.tension > 0.45, page = half === 1 && barIn % 4 === 3;
  const soft = (b.menu ? 0.86 : b.reading ? 0.9 : 1) * (1 + Math.min(6, b.layers.size) * 0.03 + (b.cross ? 0.07 : 0)), tone = (k: number, floor: number) => chordTone(chord, k, floor), scale = allowedPcs(chord), knots = Math.min(3, b.state?.lift?.floor ?? 0);

  /* ---- the tune: a muted trumpet, with a marimba under the quick keys ---- */
  if (info.lead !== 'none' && !b.hush) {
    const vel = b.reading ? 0.8 : b.victory ? 1.15 : 1;
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8, hold = len * (len <= 2 ? 0.7 : 0.9);
      if (info.lead === 'second' && part !== 'C') m('clarinet', at, midi, hold, 0.19 * vel, 'theme', 0.2); else m('trumpet', at, midi, hold, 0.145 * vel, 'theme', -0.1);
      if (len <= 2 || b.victory) m('marimba', at, midi, 1, 0.1 * vel, 'theme', 0.15);
      if (part === 'A3' || b.victory) m('clarinet', at, midi - 12, hold, 0.08 * vel, 'theme', 0.35);
    }
  }
  /* ---- the typewriter, the bell of the page and the carriage that comes back ---- */
  const line = TYPING[Math.floor(r() * TYPING.length)], keys = b.reading ? 0.7 : 1;
  for (let s = 0; s < 8; s++) if (line[s] === '1' && !(page && s > 4)) d(s, 'gear', (s % 4 ? 0.065 : 0.11) * soft * keys, 1.55 + (s % 3) * 0.12, -0.3 + s * 0.08);
  if (page) { d(5, 'anvil', 0.07 * soft, 1.9, 0.5); b.noise(6, 2400, 1.6, 0.016 * soft, 0.16, 0.05, 700); d(7, 'rim', 0.12 * soft, 0.7, -0.4); }
  if (brk) { // the room holds its breath: only keys and a low note
    if (half === 0) { d(0, 'kick', 0.36); m('upright', 0, bassNote(chord, 34), 3, 0.3, 'root'); } else [4, 5, 6, 7].forEach((s, i) => d(s, 'block', 0.07 + i * 0.03, 1.1 + i * 0.07, 0.3)); return;
  }
  /* ---- air in the tubes ---- */
  if (half === 0 && barIn % 2 === 0) b.noise(0, 420, 2.2, 0.02 * soft, 0.5, 0.22, 1500);
  /* ---- bass: two steps and a push ---- */
  const root = bassNote(chord, 34), bv = 0.29 * soft;
  m('upright', 0, root, 2.4, bv, 'root'); m('upright', 3, half ? snap(root + 4, scale) : root, 0.9, bv * 0.55, 'root'); m('upright', 4, snap(root + 7, scale), 2, bv * 0.85, 'root'); if (half || full) m('upright', 7, bassNote(b.next.chord, 34) + (r() < 0.5 ? 1 : -1), 0.9, bv * 0.5, 'approach');
  /* ---- guitar: short chords off the beat ---- */
  for (const s of full ? [2, 6, 7] : [2, 6]) [1, 2, 3].forEach((k) => m('pluck', s + k * 0.03, tone(k, 57), 0.7, (s === 7 ? 0.05 : 0.085) * soft, 'comp', 0.4));
  /* ---- a small kit with brushes ---- */
  d(0, 'kick', 0.2 * soft); d(half ? 3 : 5, 'kick', 0.1 * soft, 1.1); d(4, 'tap', 0.16 * soft, 1, 0.1); for (const s of [2, 6]) d(s, 'hat', 0.1 * soft, 1, 0.3); if (full) [1, 3, 5, 7].forEach((s) => d(s, 'hat', 0.045 * soft, 1.15, 0.3)); if (urgent) [3, 7].forEach((s) => d(s, 'block', 0.07, 0.85, -0.4));
  if (b.victory || part === 'C') m('strings', 0, tone(1, 58), 8, 0.05, 'pad');
  if (part === 'B' && half === 0) [0, 3].forEach((s) => [1, 2].forEach((k) => m('brass', s, tone(k, 58), 0.8, 0.06 * soft, 'stab', -0.25 + k * 0.1)));
  /* ---- a knot: two voices that do not agree until the file is sealed ---- */
  if (!b.menu && knots && half === 1) Array.from({ length: knots }, (_, k) => m('celesta', 1 + k * 2, tone(b.victory ? k : k + 1, 77), 1.2, 0.055, 'knot', k % 2 ? 0.6 : -0.6));

  /* ---- the witnesses, each with their own way of speaking ---- */
  const q = (b.victory ? 0.95 : b.cross ? 0.9 : 0.75), on = (i: number) => b.layers.has(`who:${i}`), say = (i: number, s: number, k: number, len: number, vel: number) => m(PARTS[i].inst, s, tone(k, PARTS[i].floor), len, vel * q, `who:${i}`, PARTS[i].pan);
  if (on(0)) half ? say(0, 0, 2, 5, 0.085) : [2, 3, 4].forEach((s, k) => say(0, s, k + 1, k > 1 ? 3 : 0.9, 0.08)); // tells it in one breath
  if (on(1)) [half ? 1 : 0, 4].forEach((s, k) => say(1, s, half ? 3 - k : k + 1, 3, 0.07)); // thinks between two words
  if (on(2)) { if (half === 0) say(2, 0, 0, 3, 0.1); [5, 6].forEach((s, k) => say(2, s, 1 + k, 0.8, 0.075)); } // laughs at the end
  if (on(3)) say(3, half ? 2 : 0, half ? 1 : 2, half ? 5 : 7, 0.075); // slow and low
  if (on(4)) [0, 1, 3, 5].forEach((s, k) => say(4, s, (k + half) % 4, 0.8, 0.085)); // always in a hurry
  if (on(5)) [half ? 3 : 1, 6].forEach((s, k) => say(5, s, k + half, 1.2, 0.11)); // taps with the fingers
}

export const RECORDS: MapScore = {
  style: { bpm: 138, grid: [0, 0.27, 0.52, 0.77] },
  sections: SECTIONS, victory: VICTORY,
  spell: [70, 74, 77, 75, 74, 72, 77, 82], finale: { bass: 34, chord: [65, 70, 74, 77] },
  water: 0.16, gain: () => 1.05,
  layers: (_state, actions) => new Set(actions.map((a) => `who:${PLAYS.indexOf(a as ActionCue)}`)),
  arrange,
  /** Nothing here says if a record is right: filing one always sounds the same. */
  answer(event, data, { rig, now, t, after, sayTone, touch, duck }) {
    if (event === 'actionOk') { // somebody speaks: their instrument asks first, and the band makes room for the voice
      const i = Math.max(0, PLAYS.indexOf(data.id as ActionCue)), p = PARTS[i]; touch('brass', 0.6); [0, 2, 1].forEach((k, n) => sayTone(p.inst, after(t, n), k, p.floor + 5, n > 1 ? 1.1 : 0.3, 0.15, p.pan));
      if (data.say === 'tape') [0, 1, 2, 3].forEach((n) => rig.drum(after(t, n), 'block', 0.1, 1.3 + n * 0.1, p.pan)); duck(3, 0.34); return true;
    }
    if (event === 'slot') { // keys, a push of air and the drawer
      touch('wood', 0.9); [0, 0.05, 0.1, 0.17].forEach((s, n) => rig.drum(now + s, 'gear', 0.3, 1.5 + n * 0.1, -0.2)); sayTone('marimba', t, 0, 65, 0.5, 0.12, -0.1); sayTone('marimba', after(t, 2), 2, 65, 0.5, 0.1, 0.1); rig.thud(now + 0.28, 120, 70, 0.2, 0.09); return true;
    }
    if (event === 'board') { touch('wood', 1); rig.drum(now, 'rim', 0.2, 0.8); return true; } // a mark on a witness
    return false;
  },
};
