/* Map of Deduction, the Night Dock: a swung intrigue in G minor, never still. Walking upright bass, brushes,
   clarinet and prepared piano. Every line of the notebook adds a voice, and its manner is the line's:
   a "must" plays long and on the beat, a "can't" clipped. Nothing here depends on the answer before it is given. */
import type { Band } from './arrange';
import { allowedPcs, bassNote, chordTone, snap } from './harmony';
import type { MapScore } from './map';
import type { Section, SectionId } from './score';
import type { Drum, Inst } from './synth';

const SECTIONS: Record<SectionId, Section> = {
  I: { chords: [['Gm6'], ['Gm6'], ['Eb9'], ['D7b9']], tune: [[], [], [], [[10, 2, 62], [12, 2, 63], [14, 2, 66]]] },
  /** On tiptoe: short steps, a stop, and a long note that looks round. */
  A: {
    chords: [['Gm6'], ['Eb9'], ['Gm6'], ['D7b9'], ['Cm6'], ['Ab9'], ['Am7b5', 'D7b9'], ['Gm6']],
    tune: [
      [[0, 2, 67], [4, 2, 70], [6, 2, 69], [8, 2, 70], [12, 4, 64]], [[2, 2, 67], [4, 2, 70], [6, 8, 73]],
      [[0, 2, 67], [4, 2, 70], [6, 2, 69], [8, 2, 70], [12, 4, 76]], [[0, 6, 75], [6, 2, 74], [10, 2, 72], [12, 4, 69]],
      [[0, 2, 72], [4, 2, 75], [6, 2, 74], [8, 2, 75], [12, 4, 69]], [[2, 2, 72], [4, 2, 75], [6, 8, 78]],
      [[0, 2, 79], [2, 2, 75], [4, 4, 72], [8, 2, 74], [10, 2, 72], [12, 4, 66]], [[0, 6, 67], [10, 2, 62], [12, 2, 64], [14, 2, 65]],
    ],
  },
  /** The beam of the lamp: long notes over moving water. */
  B: {
    chords: [['Cm9'], ['F9'], ['Bbmaj7'], ['Ebmaj7'], ['Am7b5'], ['D7b9'], ['Gm6'], ['D7b9']],
    tune: [
      [[0, 12, 79], [12, 4, 75]], [[0, 8, 77], [8, 8, 75]], [[0, 12, 74], [12, 4, 77]], [[0, 8, 79], [8, 8, 81]],
      [[0, 12, 79], [12, 4, 75]], [[0, 8, 78], [8, 8, 75]], [[0, 6, 74], [6, 10, 76]], [[0, 4, 74], [4, 4, 72], [8, 4, 70], [12, 4, 66]],
    ],
  },
  /** The bridge quotes the motif of the game, once. */
  C: {
    chords: [['Gm6'], ['Eb9'], ['Cm9'], ['D7b9']],
    tune: [
      [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[2, 2, 67], [4, 10, 70]],
      [[2, 2, 70], [4, 10, 74]], [[0, 6, 75], [6, 6, 72], [12, 2, 62], [14, 2, 66]],
    ],
  },
};

/** The conclusion: the tiptoe turned to the light, and the motif before the last chord. */
const VICTORY: Section = {
  chords: [['Gmaj7'], ['Cmaj7'], ['Gmaj7'], ['D13'], ['Cmaj7'], ['Bm7', 'Em9'], ['Am7', 'D13'], ['G6']],
  tune: [
    [[0, 2, 67], [4, 2, 71], [6, 2, 69], [8, 2, 71], [12, 4, 76]], [[2, 2, 67], [4, 2, 71], [6, 8, 76]],
    [[0, 2, 67], [4, 2, 71], [6, 2, 69], [8, 2, 71], [12, 4, 78]], [[0, 6, 76], [6, 2, 74], [10, 2, 72], [12, 4, 69]],
    [[0, 2, 72], [4, 2, 76], [6, 2, 74], [8, 2, 76], [12, 4, 79]], [[0, 6, 78], [8, 8, 79]],
    [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 66]], [[0, 4, 74], [4, 4, 76], [8, 8, 79]],
  ],
};

/** The voice of each line of the notebook, in the order they are written. */
const LINES = ['tick', 'vibes', 'trumpet', 'viola', 'celesta', 'brass', 'piano'] as const;
export type DockLine = 'must' | 'cant';

function arrange(b: Band) {
  const { info, rig, m } = b;
  const { chord, half, barIn, bars, part } = info;
  const r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.82 + r() * 0.36), rate * (0.97 + r() * 0.06), pan);
  const brk = barIn === bars - 1 && part === 'A2' && !b.cross;
  const full = b.cross || b.victory || part === 'A3' || part === 'B';
  const urgent = !b.victory && b.tension > 0.45;
  const soft = (b.menu ? 0.88 : 1) * (1 + Math.min(6, b.layers.size) * 0.03 + (b.cross ? 0.08 : 0));
  const tone = (k: number, floor: number) => chordTone(chord, k, floor);
  const scale = allowedPcs(chord);

  /* ---- the tune: clarinet on tiptoe, the muted horn holds the beam, vibraphone when it is its turn ---- */
  if (info.lead !== 'none' && !b.hush) {
    const vel = b.victory ? 1.2 : 1;
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8;
      const inst: Inst = part === 'B' && !b.menu ? 'trumpet' : info.lead === 'second' ? 'vibes' : 'clarinet';
      m(inst, at, midi, len * (len <= 2 ? 0.65 : 0.95), (inst === 'clarinet' ? 0.27 : inst === 'vibes' ? 0.17 : 0.12) * vel, 'theme', -0.2);
      if (part === 'A3' || b.victory) m('vibes', at, midi + (b.victory ? 12 : 0), len, 0.07 * vel, 'theme', 0.3);
    }
  }

  if (brk) {
    // a step on the boards: everyone stops, the brushes bring them back
    if (half === 0) { d(0, 'kick', 0.4); m('upright', 0, bassNote(chord, 38), 2, 0.3, 'root'); m('prepared', 0, tone(1, 55), 2, 0.16, 'comp'); }
    else { b.noise(0, 2800, 0.8, 0.09, 0.4, 0.2, 4200); [4, 6, 7].forEach((s, i) => d(s, 'tap', 0.14 + i * 0.08, 1 + i * 0.08)); }
    return;
  }

  /* ---- walking bass: a note a beat, leaning into the next chord ---- */
  const root = bassNote(chord, 38), bv = 0.29 * soft;
  const bass = (s: number, midi: number, len: number, vel: number, n = 'root') => m('upright', s, midi, len, vel * (0.9 + r() * 0.2), n);
  bass(0, half ? snap(root + (r() < 0.5 ? 7 : 5), scale) : root, 3.6, bv);
  if (half) bass(4, bassNote(b.next.chord, 38) + (r() < 0.6 ? 1 : -1), 3.6, bv * 0.9, 'approach');
  else bass(4, snap(root + (r() < 0.5 ? 3 : 4), scale), 3.6, bv * 0.9);
  if (urgent || r() < 0.18) bass(6, snap(root + 12, scale), 1.4, bv * 0.5);

  /* ---- brushes: a sweep under each beat, a slap on two and four, the swung "a" ---- */
  b.noise(0, 2400, 0.7, 0.05 * soft, 0.32, 0.12, 3800);
  b.noise(4, 3600, 0.7, 0.04 * soft, 0.24, 0.08, 2200);
  d(4, 'tap', 0.2 * soft, 0.9, 0.2);
  d(6, 'tap', 0.09 * soft, 1.15, 0.25);
  d(4, 'hat', 0.14 * soft, 0.8, -0.3);
  d(0, 'kick', 0.13 * soft);
  if (full) for (const [s, v] of [[0, 0.1], [4, 0.13], [6, 0.08]] as const) d(s, 'ride', v * 0.6 * soft, 0.9, 0.35);
  if (half === 1 && barIn % 4 === 3) [4, 6, 7].forEach((s, i) => d(s, i ? 'rim' : 'block', 0.12 + i * 0.05, 1.1));

  /* ---- prepared piano: dry knocks off the beat, the pattern changes by the bar ---- */
  const pattern = half ? [[2], [2, 5], [4, 6], [3]][Math.floor(r() * 4)]! : [[6], [3, 6], [2], [5]][Math.floor(r() * 4)]!;
  for (const s of pattern) [1, 3].forEach((k, i) => m('prepared', s + i * 0.06, tone(k, 55), 1.2, 0.11 * soft, 'comp', 0.25));
  if (half === 0 && barIn % 2 === 0) m('prepared', 0, tone(0, 43), 2, 0.2, 'comp', -0.35);
  if (b.victory || part === 'C') m('strings', 0, tone(1, 55), 8, 0.05, 'pad');

  /* ---- the notebook ---- */
  const lines = b.menu ? [] : b.victory ? LINES.map(() => 'must') : b.state?.dock?.lines ?? [...b.layers].map(() => 'must');
  lines.slice(0, LINES.length).forEach((is, i) => {
    const voice = LINES[i]!, must = is === 'must', name = `line:${voice}`;
    const play = (inst: Inst, s: number, midi: number, len: number, vel: number, pan: number) => m(inst, s, midi, must ? len : Math.min(1, len), vel * (b.victory ? 0.75 : 1), name, pan);
    if (voice === 'tick') [0, 2, 4, 6].forEach((s, k) => play('prepared', must ? s : s + 1, tone(k % 2 ? 2 : 0, 67), 1.5, 0.08, -0.45));
    else if (voice === 'vibes') (must ? [0, 4] : [3, 7]).forEach((s, k) => play('vibes', s, tone(k + (half ? 2 : 1), 62), 3, 0.07, 0.45));
    else if (voice === 'trumpet') { if (half === 1) (must ? [2, 4] : [3, 6]).forEach((s, k) => play('trumpet', s, tone(k ? 1 : 2, 60), 2, 0.055, 0.35)); }
    else if (voice === 'viola') play('viola', must ? 0 : 2, tone(half ? 2 : 1, 55), 8, 0.065, -0.3);
    else if (voice === 'celesta') [1, 3, 5, 7].forEach((s, k) => { if (must || k % 2) play('celesta', s, tone(half ? 3 - k : k, 72), 1.5, 0.055, 0.55); });
    else if (voice === 'brass') { if (half === 0) [1, 3].forEach((k) => play('brass', must ? 0 : 6, tone(k, 53), 5, 0.045, k === 1 ? -0.5 : 0.5)); }
    else [0, 3, 6].forEach((s, k) => play('piano', s, tone(k, 60), 2, 0.07, 0.15));
  });
}

export const DOCK: MapScore = {
  style: { bpm: 108, grid: [0, 0.33, 0.66, 0.83] },
  sections: SECTIONS,
  victory: VICTORY,
  spell: [67, 70, 69, 70, 64, 67, 70, 73],
  finale: { bass: 43, chord: [67, 71, 74, 76] },
  water: 0.5,
  gain: () => 1.08,
  layers(state, actions) {
    const lines = state?.dock?.lines ?? actions.map(() => 'must');
    return new Set(lines.slice(0, LINES.length).map((_, i) => `line:${LINES[i]}`));
  },
  arrange,
  /** The verdicts, heard only once they are given. */
  answer(event, data, { t, now, rig, after, say, sayTone, saySus, touch, duck }) {
    const verdict = data.say ?? (event === 'actionOk' ? 'must' : 'might');
    if (event !== 'actionOk' && event !== 'whatIf') return false;
    if (verdict === 'must') {
      // a firm chord, root in the bass, everyone on the same instant
      touch('wood', 1.1);
      sayTone('upright', t, 0, 38, 1.4, 0.34);
      [1, 2, 3].forEach((k, i) => sayTone('brass', t, k, 55, 0.9, 0.09, (i - 1) * 0.5));
      [0, 2, 4].forEach((k) => sayTone('piano', t, k, 60, 1.4, 0.12));
      sayTone('vibes', t, 0, 72, 1.6, 0.16);
      rig.drum(t, 'kick', 0.4); rig.drum(t, 'anvil', 0.1);
    } else if (verdict === 'might') {
      // suspended: the fourth hangs and nothing answers it
      touch('brass', 0.6);
      sayTone('upright', t, 0, 38, 1.8, 0.2);
      ([0, 1, 2] as const).forEach((k) => {
        saySus('viola', t, k, 53, 1.9, 0.075, (k - 1) * 0.4);
        saySus('vibes', after(t, k), k, 65, 2.4, 0.13, 0.2);
      });
    } else {
      // shut: two dry knocks and the band holds its breath
      touch('wood', 1.3);
      [0, 2].forEach((s, i) => {
        const at = after(t, s);
        [0, 2].forEach((k) => sayTone('prepared', at, k, 50 - i * 12, 0.12, 0.24));
        rig.drum(at, 'rim', 0.4, 0.8);
      });
      say('upright', after(t, 2), 38, 0.18, 0.34);
      rig.thud(now + 0.02, 120, 60, 0.3, 0.1);
      duck(1.1, 0.25);
    }
    return true;
  },
};
