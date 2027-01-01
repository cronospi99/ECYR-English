/* Map 2, the Pressure Lift: a flooded art deco hotel full of machinery. Its own tune in F (the car climbing by
   steps), a two beat bass with a charleston kick, and two voices in counterweight: the cabin and the tank.
   Plucked strings, vibraphone, muted brass, gears. Never a calm bar. */
import type { Band } from './arrange';
import { allowedPcs, bassNote, chordTone, snap, tonePcs } from './harmony';
import type { MapScore } from './map';
import type { Section, SectionId } from './score';
import type { Drum } from './synth';

const SECTIONS: Record<SectionId, Section> = {
  I: { chords: [['Dm9'], ['G9'], ['Gm9'], ['C13']], tune: [[], [], [], [[10, 2, 67], [12, 2, 69], [14, 2, 70]]] },
  /** The climb: up by steps, a leap, and the doors at the top. */
  A: {
    chords: [['Fmaj7'], ['D7b9'], ['Gm9'], ['C13'], ['Fmaj7'], ['Bbmaj7', 'Bbm6'], ['Am7', 'D7b9'], ['Gm9', 'C13']],
    tune: [
      [[0, 2, 72], [2, 2, 74], [4, 2, 76], [6, 6, 81], [14, 2, 79]], [[0, 4, 78], [6, 2, 75], [8, 6, 74]],
      [[0, 2, 70], [2, 2, 72], [4, 2, 74], [6, 6, 79], [14, 2, 77]], [[0, 4, 76], [6, 2, 74], [8, 6, 72]],
      [[0, 2, 72], [2, 2, 74], [4, 2, 76], [6, 6, 81], [14, 2, 79]], [[0, 2, 74], [2, 2, 77], [4, 4, 81], [8, 2, 79], [10, 2, 77], [12, 4, 73]],
      [[0, 6, 72], [6, 2, 76], [8, 2, 75], [10, 2, 72], [12, 4, 69]], [[0, 2, 70], [2, 4, 74], [8, 2, 76], [10, 2, 79], [12, 4, 72]],
    ],
  },
  /** The floors going by: two knocks and a longer fall, on the off side of the beat. */
  B: {
    chords: [['Bbmaj7'], ['Bbm6'], ['Am7'], ['D7b9'], ['Gm9'], ['C13'], ['Fmaj7'], ['A7b9']],
    tune: [
      [[2, 2, 81], [4, 2, 81], [6, 4, 77], [12, 4, 74]], [[2, 2, 79], [4, 2, 79], [6, 4, 77], [12, 4, 73]],
      [[2, 2, 79], [4, 2, 79], [6, 4, 76], [12, 4, 72]], [[0, 8, 78], [10, 2, 81], [12, 4, 75]],
      [[2, 2, 77], [4, 2, 77], [6, 4, 74], [12, 4, 70]], [[2, 2, 76], [4, 2, 79], [6, 4, 81], [12, 4, 82]],
      [[0, 6, 81], [6, 2, 79], [8, 8, 76]], [[0, 4, 73], [4, 4, 76], [8, 4, 79], [12, 4, 82]],
    ],
  },
  /** The bridge quotes the motif of the game, once. */
  C: {
    chords: [['Dm9'], ['Gm9'], ['Bbm6'], ['C13']],
    tune: [
      [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 8, 70], [10, 6, 74]],
      [[0, 8, 73], [10, 6, 77]], [[0, 6, 76], [6, 6, 74], [12, 2, 69], [14, 2, 70]],
    ],
  },
};

/** Everybody upstairs: the whole hotel plays the climb to the top, and the motif before the last chord. */
const VICTORY: Section = {
  chords: [['Fmaj7'], ['Bbmaj7'], ['Gm9'], ['C13'], ['Am7'], ['Dm9'], ['Gm9', 'C13'], ['Fmaj7']],
  tune: [
    [[0, 2, 72], [2, 2, 74], [4, 2, 76], [6, 6, 81], [14, 2, 79]], [[0, 2, 74], [2, 2, 77], [4, 2, 81], [6, 10, 82]],
    [[0, 2, 70], [2, 2, 72], [4, 2, 74], [6, 6, 81], [14, 2, 79]], [[0, 6, 79], [6, 2, 81], [8, 8, 76]],
    [[0, 2, 72], [2, 2, 76], [4, 2, 79], [6, 10, 84]], [[0, 4, 81], [6, 2, 79], [8, 8, 77]],
    [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 4, 72], [4, 4, 76], [8, 8, 77]],
  ],
};

/** What each action of the lift leaves in its music (ids of maps/lift.ts). The three circuits replace one another,
    like the generator's. */
export type LiftLayer = 'bass' | 'dynamo' | 'pump' | 'clamp' | 'glint' | 'drain' | 'doorTop' | 'doorBottom' | 'tank' | 'counter' | 'oil' | 'brake' | 'bail';
const CIRCUITS: LiftLayer[] = ['pump', 'clamp', 'glint'];
const feed = (...add: LiftLayer[]) => ({ add, drop: CIRCUITS });
export const LIFT_LAYER: Record<string, { add?: LiftLayer[]; drop?: LiftLayer[] }> = {
  'free-cable': { add: ['bass'] }, 'start-generator': { add: ['dynamo', 'pump', 'glint'] },
  'feed-pump-light': feed('pump', 'glint'), 'feed-pump-brake': feed('pump', 'clamp'), 'feed-brake-light': feed('clamp', 'glint'),
  'feed-all': { drop: ['dynamo', ...CIRCUITS] }, 'drain-lobby': { add: ['drain'] }, 'close-top': { add: ['doorTop'] }, 'open-bottom': { add: ['doorBottom'] },
  'fill-half': { add: ['tank'], drop: ['counter'] }, 'fill-full': { add: ['tank', 'counter'] }, 'oil-brake': { add: ['oil'] }, 'tighten-brake': { add: ['brake'] },
  'bail-cabin': { add: ['bail'] }, 'winch-down': {},
};
/** While the lift pack still sends the river's cue names, these stand in for them. */
const ALIAS: Record<string, string> = {
  untieRaft: 'free-cable', placeCrank: 'start-generator', closeGate: 'feed-pump-light', crossBridge: 'feed-all', recoverRope: 'drain-lobby',
  launch: 'open-bottom', collectPlanks: 'fill-half', guide: 'oil-brake', reinforce: 'tighten-brake', fetchPlanks: 'bail-cabin', fetchRaft: 'winch-down',
};
export const liftAction = (id: string) => ALIAS[id] ?? id;

function arrange(b: Band) {
  const { info, rig, m } = b;
  const { chord, half, barIn, bars, part } = info;
  const r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.82 + r() * 0.36), rate * (0.97 + r() * 0.06), pan);
  const last = barIn === bars - 1;
  const brk = last && (part === 'A2' || part === 'C') && !b.cross;
  const fill = half === 1 && (barIn % 4 === 3 ? barIn % 8 === 7 || r() < 0.35 : false);
  const full = b.cross || b.victory || part === 'A3' || part === 'B';
  const urgent = !b.victory && b.tension > 0.45;
  const soft = (b.menu ? 0.85 : b.reading ? 0.86 : 1) * (1 + Math.min(8, b.layers.size) * 0.035 + (b.cross ? 0.08 : 0));
  const has = (l: string) => b.layers.has(l);
  const deck = !b.menu && (b.state?.lift?.floor ?? 0) >= 0.5; // upstairs: everything sits higher
  const tone = (k: number, floor: number) => chordTone(chord, k, floor + (deck ? 5 : 0));
  const scale = allowedPcs(chord);

  /* ---- the tune: vibraphone climbs, the muted horn calls the floors, plucked strings when it is their turn ---- */
  if (info.lead !== 'none' && !b.hush) {
    const vel = b.reading ? 0.75 : b.victory ? 1.2 : 1;
    const brass = !b.menu && (part === 'B' || b.victory || b.cross);
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8;
      if (info.lead === 'second' && !brass) m('pluck', at, midi, len, 0.24 * vel, 'theme', -0.25);
      else m(brass ? 'trumpet' : 'vibes', at, midi, len * (len <= 2 ? 0.75 : 0.9), (brass ? 0.12 : 0.19) * vel, 'theme', brass ? -0.15 : 0.2);
      if (brass) m('vibes', at, midi, len, 0.07 * vel, 'theme', 0.35);
      if (part === 'A3' || b.victory || deck) m('pluck', at, midi - 12, len, 0.08, 'theme', 0.4);
    }
  }

  if (brk) {
    // the counterweight drops, then the works start again
    if (half === 0) { d(0, 'kick', 0.5); d(0, 'anvil', 0.12, 0.5); m('upright', 0, bassNote(chord, 38), 3, 0.3, 'root'); d(6, 'anvil', 0.07, 0.75); }
    else [0, 2, 4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'block' : 'rim', 0.1 + i * 0.05, 0.9 + i * 0.07));
    return;
  }

  /* ---- two beat bass: root, fifth, and a push into the next chord ---- */
  const low = deck ? 43 : 38, root = bassNote(chord, low), name = has('bass') ? 'layer:bass' : 'root', bv = 0.28 * soft;
  const bass = (s: number, midi: number, len: number, vel: number, n = name) => m('upright', s, midi, len, vel * (0.9 + r() * 0.2), n);
  bass(0, half ? snap(root + 7, scale) : root, 2.6, bv);
  if (full || urgent) bass(4, snap(root + (half ? 12 : 9), scale), 2.4, bv * 0.82);
  else bass(4, half ? snap(root + 4, scale) : snap(root + 7, scale), 2, bv * 0.6);
  if (half) bass(6, bassNote(b.next.chord, low) + (r() < 0.5 ? 1 : -1), 1.6, bv * 0.8, 'approach');

  /* ---- the works: gears, and the charleston of the pulleys (one, and before three) ---- */
  for (let s = 0; s < 8; s += 2) d(s, 'gear', [0.15, 0.1, 0.12, 0.1][s / 2]! * soft, s % 4 ? 1.12 : 0.9, s % 4 ? 0.4 : -0.4);
  if (urgent) [1, 3, 5, 7].forEach((s) => d(s, 'gear', 0.07, 1.3));
  if (half === 0) { d(0, 'kick', 0.24 * soft); d(6, 'kick', 0.19 * soft); d(0, 'anvil', 0.07 * soft, 0.5, -0.25); }
  else { d(4, 'block', 0.2 * soft, 1, -0.15); if (barIn % 2) d(0, 'anvil', 0.05 * soft, 0.667, 0.25); }
  d(2, 'hat', 0.13 * soft, 0.9, 0.3); d(6, 'hat', 0.17 * soft, 0.85, 0.3);
  if (full) for (const [s, v] of [[0, 0.11], [4, 0.13], [6, 0.08]] as const) d(s, 'ride', v * 0.5 * soft, 0.85, 0.35);
  if (half === 1 && barIn % 2) b.noise(6, 2600, 0.9, 0.025 * soft, 0.18, 0.02, 1300); // valve
  if (fill) [4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'rim' : 'tap', 0.1 + i * 0.06, 1 + i * 0.05));

  /* ---- plucked chords ride the charleston ---- */
  const chop = [tone(1, 55), tone(3, 55), tone(chord.tones.length > 4 ? 4 : 2, 62)];
  const pattern = half === 0 ? [0, 6] : r() < 0.5 ? [4] : [2, 6];
  for (const s of pattern) chop.forEach((n, i) => m('pluck', s + i * 0.08, n, 1.4, (s === 6 ? 0.085 : 0.06) * soft, 'comp', -0.3 + i * 0.1));
  // muted brass answers
  if (half === 1 && (barIn % 2 === 1 || full) && !b.reading && info.bar % 8 !== 5) {
    for (const s of r() < 0.5 ? [2, 4] : [6]) [1, 3].forEach((k) => m('brass', s, tone(k, 58), 1.3, (b.victory ? 0.06 : 0.04) * soft, 'stab', k === 1 ? -0.45 : 0.45));
  }
  if (b.victory || part === 'C') m('strings', 0, tone(1, 55), 8, 0.05, 'pad');
  if (b.openness > 0.25) m('vibes', half ? 6 : 2, tone(half ? 2 : 4, 67), 3, 0.035 + 0.04 * b.openness, 'open', -0.4);

  /* ---- the counterweight: cabin (horn, left) and tank (reed, right); the heavier one sinks, level they meet ---- */
  const scales = b.menu || b.victory ? undefined : b.state?.lift;
  if (scales) {
    const tones = new Set(tonePcs(chord)), lean = Math.max(-1, Math.min(1, scales.balance || 0)), apart = Math.round(Math.abs(lean) * 11);
    const centre = deck ? 60 : 55, side = Math.sign(lean);
    // contrary motion: each leans towards the other and back
    [0, 4].forEach((s, i) => {
      const step = i === half ? 2 : 0;
      m('brass', s, snap(centre - side * apart + (apart ? side * step : 0), tones), 3.2, 0.1, 'voice:cabin', -0.5);
      m('clarinet', s + 2, snap(centre + side * apart - (apart ? side * step : 0), tones), 2, 0.12, 'voice:tank', 0.5);
    });
  }

  /* ---- what each decision left ---- */
  if (has('dynamo')) [0, 2, 3, 5, 6].forEach((s, i) => m('pizz', s, tone(i % 2 ? 2 : 0, 50), 1, 0.07, 'layer:dynamo', 0.15));
  if (has('pump')) for (const s of [2, 6]) m('clarinet', s, tone(s === 2 ? 1 : 2, 50), 1.4, 0.09, 'layer:pump', -0.2);
  if (has('clamp')) for (const [s, v] of [[3, 0.17], [7, 0.12]] as const) d(s, 'rim', v, 0.85, 0.5);
  if (has('glint')) m('celesta', half ? 3 : 7, tone(half ? 2 : 4, 74), 2, 0.06, 'layer:glint', 0.5);
  if (has('drain') && half === 1) [4, 3, 2, 1].forEach((k, i) => m('vibes', 2 + i, tone(k, 60), 2, 0.06, 'layer:drain', 0.3));
  if (has('doorTop')) m('viola', 0, tone(half ? 1 : 2, 60), 8, 0.05, 'layer:doorTop', 0.45);
  if (has('doorBottom') && half === 0) [0, 2, 3].forEach((k, i) => m('vibes', 3 + i * 2, tone(k, 58), 2, 0.055, 'layer:doorBottom', -0.5));
  if (has('tank')) { d(2, 'kick', 0.1, 1.5); d(6, 'kick', 0.1, 1.3); if (half) d(6, 'anvil', 0.06, 0.75); }
  if (has('counter') && half === 0) m('brass', 0, bassNote(chord, 50), 6, 0.07, 'layer:counter', 0.1);
  if (has('oil')) for (const s of [1, 5]) d(s, 'gear', 0.12, 1.6, 0.6);
  if (has('brake')) { d(5, 'rim', 0.14, 1.4, -0.5); d(6, 'rim', 0.18, 1.4, -0.5); }
  if (has('bail') && half === 0) [0, 1, 2, 3].forEach((k) => m('pluck', 4 + k, tone(k, 67), 1.5, 0.06, 'layer:bail', 0.45));

  /* ---- the people in the cabin ---- */
  const { X, Y, Z } = b.riders;
  if (X) [1, 6].forEach((s, i) => m('celesta', s, tone(i + half ? 4 : 2, 72), 2, 0.12 * Math.sqrt(X), 'voice:X', 0.45));
  if (Y) (half ? [2, 5] : [0]).forEach((s) => m('brass', s, tone(1, 55), half ? 1.5 : 5, 0.055 * Math.sqrt(Y), 'voice:Y', -0.45));
  if (Z) [0, 4].forEach((s, i) => m('clarinet', s, tone(i ? 2 : 0, 45), 3.4, 0.12 * Math.sqrt(Z), 'voice:Z', 0.1));
  if (b.cross) d(0, 'anvil', 0.06, 0.5);
}

export const LIFT: MapScore = {
  style: { bpm: 112, grid: [0, 0.31, 0.62, 0.81] },
  sections: SECTIONS,
  victory: VICTORY,
  spell: [72, 74, 76, 81, 79, 78, 75, 74],
  finale: { bass: 41, chord: [65, 69, 72, 76] },
  water: 0.6,
  gain: () => 1,
  layers(_state, actions) {
    const w = new Set<string>();
    for (const id of actions) {
      const l = LIFT_LAYER[liftAction(id)];
      l?.drop?.forEach((x) => w.delete(x));
      l?.add?.forEach((x) => w.add(x));
    }
    return w;
  },
  arrange,
  // a floor up is a tone up
  shift: (state) => ((state.lift?.floor ?? 0) >= 0.5 ? 2 : 0),
  drag: [0.68, 0.76, 0.88],
  /** The noise of the machine an action works on, and the bell on arrival. The usual answer follows. */
  answer(event, data, { rig, now, bell, bucket, screech, drag }) {
    if (event === 'arrive') bell(now);
    // a ride that goes wrong: the brake bites and the whole band slows with it
    if (event === 'conflict') drag();
    if (event !== 'actionOk') return false;
    const id = liftAction(data.id ?? '');
    if (id === 'bail-cabin') { bucket(now, 0.8); bucket(now + 0.45, 0.6); }
    else if (id === 'oil-brake' || id === 'tighten-brake') screech(now, 0.25);
    else if (id.startsWith('fill')) rig.hit(now, 'lowpass', 400, 0.8, 0.3, 0.9, 'sfx', 1800, 0.25);
    else if (id === 'drain-lobby') rig.hit(now, 'bandpass', 1200, 2, 0.25, 0.9, 'sfx', 250, 0.1);
    else if (id === 'feed-all') { rig.thud(now + 0.15, 200, 40, 0.4, 0.5); rig.hit(now + 0.15, 'highpass', 2600, 0.7, 0.2, 0.25); }
    else if (id === 'winch-down') for (let i = 0; i < 10; i++) rig.hit(now + i * 0.08, 'bandpass', 900 - i * 30, 8, 0.22, 0.03);
    return false;
  },
};
