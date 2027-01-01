/* Map 1, the River Crossing, in its two bands. Each call writes one half bar (eight sixteenths) from what the board looks like now. */
import { ACTION_CUE } from '../feedback';
import type { RiverState } from './engine';
import { bassNote, chordTone, snap, allowedPcs, RIVER_VICTORY, type Slot } from './harmony';
import type { MapScore } from './map';
import { ACTION_LAYER, MOTIF, SECTIONS } from './score';
import type { Drum, Inst, Rig } from './synth';

export interface Band {
  rig: Rig;
  /** 'swing' or 'machine' on the river. */
  style: string;
  /** What the game last sent, for what a map reads from it. */
  state: RiverState | null;
  info: Slot;
  next: Slot;
  /** A tonal note on sixteenth `s` of this half bar, lasting `len` sixteenths. */
  m(inst: Inst, s: number, midi: number, len: number, vel: number, name: string, pan?: number): void;
  drum(s: number, kind: Drum, vel: number, rate?: number, pan?: number): void;
  /** Filtered noise on sixteenth `s` (brush sweeps, steam). */
  noise(s: number, hz: number, q: number, peak: number, dec: number, attack: number, to?: number): void;
  menu: boolean;
  /** Preparing: the player is reading. */
  reading: boolean;
  cross: boolean;
  victory: boolean;
  layers: ReadonlySet<string>;
  /** 0..1, how many tides have been spent. */
  tension: number;
  openness: number;
  riders: { X: number; Y: number; Z: number };
  /** The tune waits (a new sentence has just appeared). */
  hush: boolean;
}

export function arrange(b: Band) {
  const { info, rig, m } = b;
  const { chord, half, barIn, bars, part, section } = info;
  const r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate?: number, pan?: number) => b.drum(s, kind, vel * (0.86 + r() * 0.28), rate, pan);
  const swing = b.style === 'swing';
  const last = barIn === bars - 1;
  // a one bar break before the push and before everybody returns; a drum fill closes every eight bars
  const brk = last && (part === 'A2' || part === 'C') && !b.cross;
  const fill = half === 1 && (barIn % 8 === 7 || (section === 'I' && last));
  const breathe = part === 'C';
  const full = b.cross || b.victory || part === 'A3' || part === 'B';
  /** Each correct decision lifts the band a little. */
  const lift = 1 + Math.min(6, b.layers.size) * 0.04 + (b.cross ? 0.08 : 0);
  const soft = (b.menu ? 0.75 : b.reading ? 0.82 : 1) * lift;
  const walking = b.cross || b.victory || b.layers.has('bass') || (b.menu && part !== 'I') || part === 'B';
  const urgent = !b.victory && b.tension > 0.45;
  const tone = (k: number, floor: number) => chordTone(chord, k, floor);
  const guide = () => [tone(1, 53), tone(3, 53), tone(chord.tones.length > 4 ? 4 : 2, 60)];

  /* ---- the tune ---- */
  if (info.lead !== 'none' && !b.hush && !(b.reading && part === 'A2' && info.bar % 4 < 2)) {
    const vel = b.menu ? 0.8 : b.reading ? 0.6 : b.victory ? 1.15 : 1;
    const horn = info.lead === 'horn' && !(b.menu && part === 'A');
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8;
      if (swing) {
        if (breathe || !horn) m('vibes', at, midi, len, 0.14 * vel, 'theme', 0.25);
        else {
          if (len >= 4 && part !== 'A' && r() < 0.45 && at >= 1) m('trumpet', at - 1, snap(midi - 2, allowedPcs(chord)), 1, 0.05 * vel, 'grace', -0.15);
          m(b.menu ? 'vibes' : 'trumpet', at, midi, len * (len <= 2 ? 0.75 : 0.9), (b.menu ? 0.16 : 0.12) * vel, 'theme', -0.15);
        }
        if (b.victory) m('vibes', at, midi + 12, len, 0.07, 'theme', 0.35);
      } else {
        if (breathe || !horn) m('celesta', at, midi, len, 0.13 * vel, 'theme', 0.3);
        else m('clarinet', at, midi - 12, len * (len <= 2 ? 0.7 : 0.9), 0.2 * vel, 'theme', -0.2);
        if (b.victory) m('brass', at, midi, len * 0.8, 0.06, 'theme', 0.2);
      }
    }
  }
  // the second voice answers where the tune rests
  const answers = (part === 'A2' || part === 'A3' || b.victory || b.layers.has('harp')) && barIn % 2 === 1 && half === 1 && !brk;
  if (answers) [3, 2, 4].forEach((k, i) => m(b.layers.has('harp') ? 'piano' : swing ? 'vibes' : 'celesta', 2 + i * 2, tone(k, 67), 2, (b.layers.has('harp') ? 0.1 : 0.065), b.layers.has('harp') ? 'layer:harp' : 'answer', 0.4));
  // short brass stabs close each phrase
  if (half === 1 && (barIn === 3 || barIn === 7) && !brk && !b.reading && part !== 'I' && !breathe) {
    for (const s of [3, 6]) guide().forEach((n, i) => m('brass', s, n + 12, 1.3, (b.victory ? 0.06 : 0.036) * soft, 'stab', (i - 1) * 0.5));
  }

  if (brk) {
    // the band stops: one stroke, silence, and a fill back in
    if (half === 0) { d(0, 'kick', 0.5); m(swing ? 'upright' : 'pizz', 0, bassNote(chord, 38), 2, 0.3, 'root'); d(0, 'anvil', 0.07); }
    else [4, 5, 6, 7].forEach((s, i) => d(s, swing ? 'tap' : 'block', 0.12 + i * 0.07, 1 + i * 0.08));
    return;
  }

  /* ---- bass ---- */
  const root = bassNote(chord, 38), fifth = tone(2, 38), third = tone(1, 38);
  const bv = 0.27 * soft * (urgent ? 1.12 : 1);
  const bassName = b.layers.has('bass') ? 'layer:bass' : 'root';
  const bass = (s: number, midi: number, len: number, vel: number, name = bassName) => m(swing ? 'upright' : 'pizz', s, midi, len, vel * (0.9 + r() * 0.2), name);
  if (breathe) { if (half === 0) m('upright', 0, root, 12, bv, bassName); }
  else if (swing) {
    const target = bassNote(b.next.chord, 38);
    if (walking) {
      const scale = allowedPcs(chord);
      // walk: root, a passing note, a chord tone, and a chromatic step into the next chord
      const approach = target + (r() < 0.5 ? 1 : -1);
      bass(0, half ? (r() < 0.5 ? fifth : tone(3, 38)) : root, 3.6, bv);
      if (half) bass(4, approach, 3.6, bv * 0.86, 'approach');
      else bass(4, snap(r() < 0.5 ? third : root + 2, scale), 3.6, bv * 0.86);
      if (urgent || (r() < 0.14 && b.cross)) bass(6, snap(root + 12, scale), 1.5, bv * 0.6);
    } else {
      bass(0, half ? fifth : root, 6, bv);
      if (half === 1 || urgent) bass(6, target + (r() < 0.5 ? 2 : -1), 1.6, bv * 0.6, 'approach');
    }
  } else {
    // habanera: dotted, short, two straight
    const line: readonly (readonly [number, number, number])[] = walking || urgent
      ? [[0, 2.6, root], [3, 0.9, root], [4, 1.8, half ? tone(3, 38) : root + 12], [6, 1.8, fifth]]
      : [[0, 4, half ? fifth : root], [6, 1.8, half ? third : fifth]];
    line.forEach(([s, len, midi], i) => bass(s, midi, len, bv * (i ? 0.82 : 1.05)));
  }

  /* ---- drums or engine room ---- */
  if (swing) {
    if (b.victory || b.cross || part === 'B' || part === 'A3' || b.layers.has('ratchet') || urgent) {
      // ride: ding, ding-a
      for (const [s, v] of [[0, 0.13], [4, 0.15], [6, 0.08]] as const) d(s, 'ride', v * 0.5 * soft, 0.85, 0.3);
      if (urgent) { d(2, 'ride', 0.07, 1.04, 0.3); if (b.tension > 0.75) [1, 3, 5, 7].forEach((s) => d(s, 'hat', 0.09, 1.1, -0.3)); }
    }
    // brushes: a sweep each beat, a tap on two and four
    b.noise(0, 1500, 0.7, 0.05 * soft, 0.3, 0.14, 2400);
    b.noise(4, 2400, 0.7, 0.065 * soft, 0.22, 0.05, 1300);
    d(4, 'tap', 0.23 * soft, 1, -0.1);
    d(4, 'hat', 0.13 * soft, 0.8, -0.35);
    d(0, 'kick', (breathe ? 0 : full ? 0.19 : 0.11) * soft);
    if (r() < 0.5) d(r() < 0.5 ? 7 : 3, 'tap', 0.07 * soft, 1.15); // ghost note
    if (!b.reading && !b.menu && half === 1 && r() < 0.25) d(6, 'kick', 0.2);
  } else {
    for (let s = 0; s < 8; s += 2) d(s, 'gear', [0.2, 0.09, 0.13, 0.09][s / 2]! * soft, s === 4 ? 0.8 : 1, s % 4 ? 0.35 : -0.35);
    if (urgent) [1, 3, 5, 7].forEach((s) => d(s, 'gear', 0.07, 1.3));
    d(0, 'kick', 0.25 * soft);
    if (walking || full) d(6, 'kick', 0.14 * soft);
    d(4, 'anvil', (breathe ? 0.02 : 0.085) * soft, half ? 1 : 0.89, 0.2);
    b.noise(4, 3200, 0.8, 0.028 * soft, 0.16, 0.02, 1400); // valve
    if (!breathe) { d(3, 'block', 0.13 * soft, 1, -0.2); if (half) d(6, 'block', 0.16 * soft, 1.33, -0.2); }
    if (b.victory || b.cross || full) d(2, 'hat', 0.16, 1, 0.3);
  }
  if (fill) [4, 5, 6, 7].forEach((s, i) => d(s, swing ? 'tap' : 'block', 0.1 + i * 0.06, 1 + (i % 2) * 0.2));

  /* ---- comping ---- */
  if (swing) {
    const vel = (b.menu ? 0.05 : b.reading ? 0.045 : 0.062) * lift;
    const pattern = breathe ? [0] : [[2, 6], [2], [6], [0, 3]][Math.floor(r() * (b.reading ? 3 : 4))]!;
    if (!(b.reading && part === 'I')) for (const s of pattern) guide().forEach((n, i) => m('piano', s, n, breathe ? 6 : 1.2, vel, 'comp', -0.35 + i * 0.08));
  } else if (!breathe) {
    // plucked ostinato, the machine's left hand
    [0, 2, 3, 2].forEach((k, i) => m('pizz', i * 2, tone(k, 55), 1.5, (i ? 0.075 : 0.11) * soft, 'comp', -0.3));
  }
  if (breathe || b.victory) [1, 2, 3].forEach((k) => m('strings', 0, tone(k, 53), 8, b.victory ? 0.06 : 0.04, 'pad', (k - 2) * 0.35));
  if (b.openness > 0.3 && !b.victory) m('strings', 0, tone(chord.tones.length - 1, 65), 8, 0.045 * b.openness, 'open', 0.2);

  /* ---- what the decisions left ---- */
  if (b.layers.has('wood')) for (const [s, v, rate] of [[2, 0.2, 1], [6, 0.24, 1.2], [7, 0.12, 1.2]] as const) d(s, 'rim', v, rate, 0.45);
  if (b.layers.has('ostinato')) [1, 3, 2, 3].forEach((k, i) => m('pluck', i * 2 + (swing ? 0 : 1), tone(k, 62), 2, i ? 0.045 : 0.065, 'layer:ostinato', -0.45));
  if (b.layers.has('viola')) m('viola', 0, tone(half ? 1 : 2, 60), 8, 0.05, 'layer:viola', 0.45);
  if (b.layers.has('ratchet')) { d(2, 'gear', 0.14, 1.5, 0.5); d(6, 'gear', 0.18, 1.5, 0.5); }
  if (b.layers.has('mallet')) for (const s of half ? [2, 6] : [6]) [1, 3].forEach((k) => m('vibes', s, tone(k, 60), 1.5, 0.045, 'layer:mallet', 0.5));

  /* ---- the people aboard, each with a voice of their own ---- */
  const { X, Y, Z } = b.riders;
  if (X) [1, 6].forEach((s, i) => m('celesta', s, tone(i + half ? 4 : 2, 72), 2, 0.12 * Math.sqrt(X), 'voice:X', 0.45));
  if (Y) (half ? [2, 5] : [0]).forEach((s) => m('brass', s, tone(1, 55), half ? 1.5 : 5, 0.055 * Math.sqrt(Y), 'voice:Y', -0.45));
  if (Z) [0, 4].forEach((s, i) => m('clarinet', s, tone(i ? 2 : 0, 45), 3.4, 0.12 * Math.sqrt(Z), 'voice:Z', 0.1));

  // the oar lands with each half bar while crossing
  if (b.cross) { b.noise(0, 700, 1.2, 0.1, 0.3, 0.07, 300); d(0, 'kick', 0.18); }
}

const cueId = (id: string) => (ACTION_CUE as Record<string, string>)[id] ?? id;

export const RIVER: MapScore = {
  style: null,
  sections: SECTIONS,
  victory: RIVER_VICTORY,
  spell: MOTIF,
  finale: { bass: 38, chord: [62, 66, 69, 73] },
  water: 1,
  gain: (style) => (style === 'machine' ? 1.18 : 1), // the machine band is leaner
  layers(state, actions) {
    const w = new Set<string>();
    for (const id of actions) {
      const l = ACTION_LAYER[cueId(id)];
      if (l?.add) w.add(l.add);
      if (l?.drop) w.delete(l.drop);
    }
    if (state?.flow === 'slow') w.add('bass');
    return w;
  },
  arrange,
};
