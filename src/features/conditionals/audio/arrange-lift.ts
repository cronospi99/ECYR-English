/* Map 2, the Pressure Lift: the same tune and pulse as the river, played by an art deco hotel full of machinery:
   plucked strings, vibraphone, muted brass, gears and counterweights, with a gentle swing. Never a calm bar. */
import type { Band } from './arrange';
import { allowedPcs, bassNote, chordTone, snap } from './harmony';
import type { Drum } from './synth';

export function arrangeLift(b: Band) {
  const { info, rig, m } = b;
  const { chord, half, barIn, bars, part } = info;
  const r = rig.rand;
  const d = (s: number, kind: Drum, vel: number, rate = 1, pan = 0) => b.drum(s, kind, vel * (0.82 + r() * 0.36), rate * (0.97 + r() * 0.06), pan);
  const last = barIn === bars - 1;
  const brk = last && (part === 'A2' || part === 'C') && !b.cross;
  const fill = half === 1 && (barIn % 4 === 3 ? barIn % 8 === 7 || r() < 0.35 : false);
  const full = b.cross || b.victory || part === 'A3' || part === 'B';
  const urgent = !b.victory && b.tension > 0.45;
  const lift = 1 + Math.min(8, b.layers.size) * 0.035 + (b.cross ? 0.08 : 0);
  const soft = (b.menu ? 0.85 : b.reading ? 0.84 : 1) * lift;
  const has = (l: string) => b.layers.has(l);
  const tone = (k: number, floor: number) => chordTone(chord, k, floor);
  const scale = allowedPcs(chord);

  /* ---- the tune: vibraphone first, the muted horn for the pushes, plucked strings when it is their turn ---- */
  if (info.lead !== 'none' && !b.hush) {
    const vel = b.reading ? 0.68 : b.victory ? 1.2 : 1;
    const brass = !b.menu && (part === 'B' || part === 'A3' || b.victory || b.cross);
    for (const [s, len, midi] of info.notes) {
      if (s < half * 8 || s >= half * 8 + 8) continue;
      const at = s - half * 8;
      if (info.lead === 'second' && !brass) m('pluck', at, midi, len, 0.2 * vel, 'theme', -0.25);
      else m(brass ? 'trumpet' : 'vibes', at, midi, len * (len <= 2 ? 0.75 : 0.9), (brass ? 0.11 : 0.17) * vel, 'theme', brass ? -0.15 : 0.2);
      if (brass && part === 'A3') m('vibes', at, midi, len, 0.08 * vel, 'theme', 0.35);
      if (b.victory) m('pluck', at, midi + 12, len, 0.07, 'theme', 0.4);
    }
  }

  if (brk) {
    // the counterweight drops, then the works start again
    if (half === 0) { d(0, 'kick', 0.5); d(0, 'anvil', 0.12, 0.5); m('upright', 0, bassNote(chord, 38), 3, 0.3, 'root'); }
    else [0, 2, 4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'block' : 'rim', 0.1 + i * 0.05, 0.9 + i * 0.07));
    return;
  }

  /* ---- walking bass, always ---- */
  const root = bassNote(chord, 38), name = has('bass') ? 'layer:bass' : 'root', bv = 0.26 * soft;
  const bass = (s: number, midi: number, len: number, vel: number, n = name) => m('upright', s, midi, len, vel * (0.88 + r() * 0.24), n);
  const approach = bassNote(b.next.chord, 38) + (r() < 0.5 ? 1 : -1);
  bass(0, half ? (r() < 0.6 ? tone(2, 38) : tone(3, 38)) : root, 3.4, bv);
  if (half) bass(4, approach, 3.4, bv * 0.88, 'approach');
  else bass(4, snap(r() < 0.5 ? tone(1, 38) : root + 2, scale), 3.4, bv * 0.88);
  if (urgent || r() < (full ? 0.22 : 0.08)) bass(6, snap(root + 12, scale), 1.4, bv * 0.55);

  /* ---- the works: gears, valve and counterweight ---- */
  for (let s = 0; s < 8; s += 2) d(s, 'gear', [0.17, 0.11, 0.13, 0.11][s / 2]! * soft, s % 4 ? 1.12 : 0.9, s % 4 ? 0.4 : -0.4);
  if (urgent) [1, 3, 5, 7].forEach((s) => d(s, 'gear', 0.07, 1.3));
  d(0, 'kick', (full ? 0.2 : 0.14) * soft);
  d(4, 'block', 0.17 * soft, half ? 1.12 : 1, -0.15); // the backbeat
  d(4, 'hat', 0.15 * soft, 0.85, 0.3);
  if (half === 0) d(0, 'anvil', 0.07 * soft, 0.5, -0.25); else if (barIn % 2) d(0, 'anvil', 0.05 * soft, 0.667, 0.25); // counterweight
  if (r() < 0.45) d(r() < 0.5 ? 3 : 7, r() < 0.5 ? 'rim' : 'tap', 0.09 * soft, 1.1);
  if (full) for (const [s, v] of [[0, 0.11], [4, 0.13], [6, 0.08]] as const) d(s, 'ride', v * 0.5 * soft, 0.85, 0.35);
  if (half === 1 && barIn % 2) b.noise(4, 2600, 0.9, 0.025 * soft, 0.18, 0.02, 1300); // valve
  if (fill) [4, 5, 6, 7].forEach((s, i) => d(s, i % 2 ? 'rim' : 'tap', 0.1 + i * 0.06, 1 + i * 0.05));

  /* ---- plucked rhythm section: a stroke a beat, brighter off the beat; the pattern changes by the bar ---- */
  const chop = [tone(1, 55), tone(3, 55), tone(chord.tones.length > 4 ? 4 : 2, 62)];
  const pattern = [[0, 4], [0, 4, 6], [2, 4], [0, 3, 4]][Math.floor(r() * 4)]!;
  for (const s of pattern) chop.forEach((n, i) => m('pluck', s + i * 0.08, n, 1.4, (s === 4 ? 0.075 : 0.052) * soft, 'comp', -0.3 + i * 0.1));
  // muted brass answers
  if (half === 1 && (barIn % 2 === 1 || full) && !b.reading && info.bar % 8 !== 5) {
    for (const s of r() < 0.5 ? [2, 5] : [6]) [1, 3].forEach((k) => m('brass', s, tone(k, 58), 1.3, (b.victory ? 0.06 : 0.04) * soft, 'stab', k === 1 ? -0.45 : 0.45));
  }
  if (b.victory || part === 'C') m('strings', 0, tone(1, 55), 8, 0.05, 'pad');
  if (b.openness > 0.25) m('vibes', half ? 6 : 2, tone(half ? 2 : 4, 67), 3, 0.035 + 0.04 * b.openness, 'open', -0.4);

  /* ---- what each decision left ---- */
  if (has('dynamo')) [0, 2, 3, 5, 6].forEach((s, i) => m('pizz', s, tone(i % 2 ? 2 : 0, 50), 1, 0.07, 'layer:dynamo', 0.15));
  if (has('pump')) for (const s of [2, 6]) m('clarinet', s, tone(s === 2 ? 1 : 2, 50), 1.4, 0.09, 'layer:pump', -0.2);
  if (has('clamp')) for (const [s, v] of [[3, 0.17], [7, 0.12]] as const) d(s, 'rim', v, 0.85, 0.5);
  if (has('glint')) m('celesta', half ? 3 : 7, tone(half ? 2 : 4, 74), 2, 0.06, 'layer:glint', 0.5);
  if (has('drain') && half === 1) [4, 3, 2, 1].forEach((k, i) => m('vibes', 2 + i, tone(k, 60), 2, 0.06, 'layer:drain', 0.3));
  if (has('doorTop')) m('viola', 0, tone(half ? 1 : 2, 60), 8, 0.05, 'layer:doorTop', 0.45);
  if (has('doorBottom') && half === 0) [0, 2, 3].forEach((k, i) => m('vibes', 3 + i * 2, tone(k, 58), 2, 0.055, 'layer:doorBottom', -0.5));
  if (has('tank')) { d(2, 'kick', 0.1, 1.5); d(6, 'kick', 0.12, 1.3); if (half) d(6, 'anvil', 0.06, 0.75); }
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
