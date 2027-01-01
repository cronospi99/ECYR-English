/* Map of Balance, the Ballast Room: a fast carousel waltz in C. Each beat of the score is a whole bar of three (one, two,
   three, and), so it turns in one. Tuba on the one, pizzicato on two and three, an accordion for the tune and tuned anvils.
   The left pan plays on the left and the right pan on the right: the heavier one sinks, and when they are level both meet on
   the same note. */
import type { Band } from './arrange';
import { allowedPcs, bassNote, chordTone, snap, tonePcs } from './harmony';
import type { MapScore } from './map';
import type { Section, SectionId } from './score';
import type { Drum } from './synth';

const SECTIONS: Record<SectionId, Section> = {
  I: { chords: [['Cmaj7'], ['Cmaj7'], ['Dm7'], ['G9']], tune: [[], [], [], [[8, 2, 71], [10, 2, 74], [12, 4, 77]]] },
  /** The pans: up on one side, down on the other, and round again. */
  A: {
    chords: [['Cmaj7'], ['Am7'], ['Dm7'], ['G9'], ['Cmaj7'], ['Em7b5', 'A7b9'], ['Dm7', 'G9'], ['Cmaj7']],
    tune: [
      [[0, 2, 67], [2, 2, 72], [4, 4, 76], [8, 2, 74], [10, 2, 72], [12, 4, 71]], [[0, 2, 69], [2, 2, 72], [4, 4, 76], [8, 6, 72]],
      [[0, 2, 65], [2, 2, 69], [4, 4, 74], [8, 2, 72], [10, 2, 69], [12, 4, 67]], [[0, 2, 71], [2, 2, 74], [4, 4, 77], [8, 6, 74]],
      [[0, 2, 67], [2, 2, 72], [4, 4, 76], [8, 2, 79], [10, 2, 77], [12, 4, 76]], [[0, 2, 79], [2, 2, 76], [4, 4, 70], [8, 2, 73], [10, 2, 76], [12, 4, 79]],
      [[0, 2, 77], [2, 2, 74], [4, 4, 72], [8, 2, 71], [10, 2, 74], [12, 4, 69]], [[0, 6, 72], [8, 2, 67], [12, 4, 71]],
    ],
  },
  /** The carousel: two quick steps and a long one, higher each time. */
  B: {
    chords: [['Fmaj7'], ['Em9'], ['Dm7'], ['G9'], ['Fmaj7'], ['Ab9'], ['Cmaj7', 'A7b9'], ['D13', 'G9']],
    tune: [
      [[1, 1, 81], [2, 2, 81], [4, 4, 79], [9, 1, 76], [10, 2, 77], [12, 4, 72]], [[1, 1, 79], [2, 2, 79], [4, 4, 78], [9, 1, 74], [10, 2, 76], [12, 4, 71]],
      [[1, 1, 77], [2, 2, 77], [4, 4, 76], [9, 1, 72], [10, 2, 74], [12, 4, 69]], [[0, 4, 71], [4, 4, 74], [8, 4, 77], [12, 4, 76]],
      [[1, 1, 81], [2, 2, 81], [4, 4, 84], [9, 1, 79], [10, 2, 81], [12, 4, 77]], [[1, 1, 80], [2, 2, 80], [4, 4, 78], [9, 1, 75], [10, 2, 77], [12, 4, 72]],
      [[0, 6, 79], [6, 2, 76], [8, 4, 73], [12, 4, 76]], [[0, 4, 78], [4, 4, 74], [8, 4, 77], [12, 4, 71]],
    ],
  },
  /** The bridge quotes the motif of the game, once. */
  C: {
    chords: [['Dm9'], ['Bbmaj7'], ['Em7b5'], ['G9']],
    tune: [[[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 8, 74], [8, 6, 70]], [[0, 6, 74], [8, 8, 79]], [[0, 6, 77], [6, 2, 74], [8, 4, 71], [12, 4, 67]]],
  },
};
/** The sub goes down: the carousel with everybody on it, and the motif before the last turn. */
const VICTORY: Section = {
  chords: [['Cmaj7'], ['Fmaj7'], ['Dm7'], ['G9'], ['Em9'], ['Am7'], ['Dm7', 'G9'], ['Cmaj7']],
  tune: [
    [[0, 2, 67], [2, 2, 72], [4, 4, 76], [8, 2, 79], [10, 2, 76], [12, 4, 84]], [[0, 2, 81], [2, 2, 77], [4, 4, 72], [8, 6, 76]],
    [[0, 2, 65], [2, 2, 69], [4, 4, 74], [8, 2, 77], [10, 2, 74], [12, 4, 81]], [[0, 2, 79], [2, 2, 74], [4, 4, 71], [8, 6, 77]],
    [[0, 2, 76], [2, 2, 79], [4, 4, 83], [8, 4, 79], [12, 4, 74]], [[0, 2, 72], [2, 2, 76], [4, 4, 81], [8, 8, 76]],
    [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 4, 67], [4, 4, 72], [8, 8, 76]],
  ],
};
/** What each line of the board adds, in the order they are written. */
const LINES = ['rattle', 'glock', 'reed', 'horn', 'harp', 'cello', 'bells'] as const;

function arrange(b: Band) {
  const { info, rig, m } = b, { chord, half, barIn, bars, part } = info, r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.84 + r() * 0.32), rate * (0.98 + r() * 0.04), pan);
  const brk = barIn === bars - 1 && part === 'A2' && !b.cross, full = b.cross || b.victory || part === 'A3' || part === 'B', urgent = !b.victory && b.tension > 0.45;
  const soft = (b.menu ? 0.86 : b.reading ? 0.9 : 1) * (1 + Math.min(6, b.layers.size) * 0.03 + (b.cross ? 0.07 : 0)), tone = (k: number, floor: number) => chordTone(chord, k, floor), scale = allowedPcs(chord), has = (l: string) => b.layers.has(`line:${l}`);

  /* ---- the tune: an accordion is two reeds that do not quite agree ---- */
  if (info.lead !== 'none' && !b.hush) {
    const vel = b.reading ? 0.8 : b.victory ? 1.15 : 1;
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8, hold = len * (len <= 2 ? 0.8 : 0.95);
      if (info.lead === 'second' && part !== 'C') m('celesta', at, midi, hold, 0.2 * vel, 'theme', 0.25);
      else { m('clarinet', at, midi, hold, 0.2 * vel, 'theme', -0.12); m('viola', at + 0.05, midi, hold, 0.075 * vel, 'theme', 0.12); }
      if (part === 'A3' || b.victory) m('vibes', at, midi + 12, len, 0.06 * vel, 'theme', 0.35);
    }
  }
  if (brk) { // everybody holds their breath while the pans settle
    if (half === 0) { d(0, 'kick', 0.4); m('upright', 0, bassNote(chord, 36), 3, 0.3, 'root'); d(4, 'anvil', 0.1, 0.75, -0.6); } else { d(0, 'anvil', 0.1, 1, 0.6); [4, 5, 6, 7].forEach((s, i) => d(s, 'tap', 0.1 + i * 0.05, 1 + i * 0.06)); }
    return;
  }
  /* ---- tuba on the one: root, then fifth ---- */
  const root = bassNote(chord, 36), bv = 0.27 * soft;
  [0, 4].forEach((s, i) => { const n = i ? snap(root + (half ? 4 : 7), scale) : half ? snap(root + 7, scale) : root; m('brass', s, n, 1.7, bv * 0.62, 'root', -0.05); m('upright', s, n, 1.5, bv * 0.8, 'root', 0.05); });
  if (half && (urgent || barIn % 4 === 3)) m('upright', 6, bassNote(b.next.chord, 36) + (r() < 0.5 ? 1 : -1), 1.2, bv * 0.5, 'approach');
  /* ---- pizzicato on two and three ---- */
  for (const beat of [0, 4]) for (const s of [1, 2]) [1, 2, 3].forEach((k) => m('pizz', beat + s + k * 0.02, tone(k, 55), 1, (s === 1 ? 0.1 : 0.085) * soft, 'comp', -0.35 + k * 0.17));
  /* ---- a drum with brushes that turns round ---- */
  d(0, 'kick', 0.2 * soft); d(4, 'kick', 0.13 * soft, 1.1);
  for (const s of [1, 2, 5, 6]) d(s, 'hat', 0.1 * soft, s % 2 ? 0.9 : 1, 0.3);
  if (full) for (const s of [2, 3, 6, 7]) d(s, 'tap', (s % 4 === 3 ? 0.07 : 0.11) * soft, 1.1, 0.2);
  if (urgent) [3, 7].forEach((s) => d(s, 'gear', 0.09, 1.3, -0.3));
  if (half === 1 && barIn % 4 === 3) [5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'rim' : 'block', 0.1 + i * 0.04, 1 + i * 0.08));
  if (b.victory || part === 'C') m('strings', 0, tone(1, 55), 8, 0.05, 'pad');

  /* ---- the two pans, a tuned anvil each: the heavier one sinks; level, they are the same note ---- */
  const lean = b.menu || b.victory ? 0 : Math.max(-1, Math.min(1, b.state?.lift?.balance ?? 0)), tones = new Set(tonePcs(chord)), apart = Math.round(Math.abs(lean) * 10), side = Math.sign(lean);
  if (!b.menu) {
    const left = snap(67 + side * apart, tones), right = snap(67 - side * apart, tones), v = b.victory ? 0.13 : 0.1;
    m('vibes', half ? 4 : 0, left, 3, v, 'pan:left', -0.65); m('vibes', half ? 4 : 0, lean ? right : left, 3, v, 'pan:right', 0.65);
    if (half === 0) { d(0, 'anvil', 0.045, lean < 0 ? 0.7 : 1, -0.6); d(4, 'anvil', 0.045, lean > 0 ? 0.7 : 1, 0.6); }
  }
  /* ---- the lines of the board ---- */
  const q = b.victory ? 0.8 : 1;
  if (has('rattle')) [1, 2, 3, 5, 6, 7].forEach((s) => d(s, 'gear', (s % 4 === 3 ? 0.06 : 0.09) * q, 1.5, 0.45));
  if (has('glock')) [1, 5].forEach((s, i) => m('celesta', s, tone(half ? 3 - i : i + 1, 74), 1.4, 0.07 * q, 'line:glock', 0.5));
  if (has('reed')) m('clarinet', 0, tone(half ? 2 : 1, 55), 7, 0.06 * q, 'line:reed', -0.45);
  if (has('horn') && half === 1) [0, 2].forEach((s, i) => m('trumpet', s, tone(i ? 1 : 2, 60), i ? 2.5 : 1, 0.05 * q, 'line:horn', 0.4));
  if (has('harp')) [0, 1, 2, 3].forEach((k) => m('pluck', 4 + k, tone(half ? 4 - k : k, 62), 1.6, 0.06 * q, 'line:harp', -0.5));
  if (has('cello')) m('viola', 2, tone(half ? 0 : 2, 50), 5, 0.075 * q, 'line:cello', 0.3);
  if (has('bells') && half === 0) [0, 4].forEach((s, i) => m('vibes', s, tone(i ? 2 : 0, 79), 3, 0.05 * q, 'line:bells', i ? 0.5 : -0.5));
}

export const BALLAST: MapScore = {
  // a beat is a bar of three: 64 turns a minute, a waltz at 192
  style: { bpm: 64, grid: [0, 1 / 3, 2 / 3, 5 / 6] },
  sections: SECTIONS, victory: VICTORY,
  spell: [67, 72, 76, 74, 72, 71, 77, 76], finale: { bass: 36, chord: [67, 71, 72, 76] },
  water: 0.5, gain: () => 1.05,
  layers: (_state, actions) => new Set(actions.slice(0, LINES.length).map((_, i) => `line:${LINES[i]}`)),
  arrange,
  /** What the scale shows, heard from where it is: it never says if the player is right. */
  answer(event, data, { t, now, rig, after, sayTone, touch }) {
    if (event !== 'actionOk') return false;
    const way = data.say ?? 'level'; touch('brass', 0.9);
    if (way === 'level') { // both pans on the same note, and the chord in the middle
      sayTone('vibes', t, 0, 67, 1.6, 0.16, -0.65); sayTone('vibes', t, 0, 67, 1.6, 0.16, 0.65); [0, 1, 2].forEach((k) => sayTone('piano', t, k, 60, 1.5, 0.11)); rig.drum(t, 'anvil', 0.12);
    } else if (way === 'over') { // wood that bends
      touch('wood', 1.2); [0, 1].forEach((s) => rig.drum(after(t, s), 'rim', 0.3, 0.75 - s * 0.12)); sayTone('upright', t, 0, 36, 1.2, 0.3); rig.thud(now + 0.02, 130, 62, 0.28, 0.1);
    } else { // one goes down on its side, the other comes up on the other
      const p = way === 'left' ? -0.7 : 0.7; [3, 1, 0].forEach((k, i) => sayTone('vibes', after(t, i), k, 55, 1.2, 0.15, p)); [0, 2, 4].forEach((k, i) => sayTone('celesta', after(t, i), k, 72, 1.2, 0.1, -p)); rig.drum(after(t, 2), 'anvil', 0.14, 0.7, p); rig.thud(now + 0.02, 110, 58, 0.24, 0.08);
    }
    return true;
  },
};
