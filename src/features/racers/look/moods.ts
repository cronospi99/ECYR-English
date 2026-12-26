/* English Racers — the light of each track: how the film curve, the mist, the rim, the water and the
   wet road are set so the twelve techniques read as one picture. The colours that identify a track
   (sky, sun, haze) stay in tracks/index.ts; this only says how they are lit. */
import type { TrackId } from '../tracks';

export interface Mood {
  /** Exposure on top of the track's own (ACES darkens the middle tones). */
  expo: number;
  sat: number; warm: number; shade: number; vig: number;
  /** Mist: density, height it fades over (m), most it covers, how patchy; its base over the road (m). */
  mist: [number, number, number, number]; base: number;
  /** Colour of the haze towards the sun, how much of it, and light shafts. */
  glow: number; glowK: number; shafts: number;
  /** Rim light: away from the sun and towards it, strength. */
  rim: number; rimSun: number; rimK: number;
  bloom: [strength: number, from: number];
  /** Road: puddles (0..1) and mirror (0 none, 1 in the puddles, 2 the whole deck). */
  wet: number; gloss: 0 | 1 | 2;
  /** What the planar mirror shows. */
  mirror: 'water' | 'road' | null;
  caustic: number; translucent: number; rock?: number;
  /** On top of the track's own sun, sky fill and surroundings. */
  sun: number; amb: number; env: number;
}
const DAY: Mood = {
  expo: 1.08, sat: 1.22, warm: 0xfffaf0, shade: 0xf0f6ff, vig: 0.16, mist: [0.0016, 9, 0.45, 0.8], base: 0,
  glow: 0xfff0cc, glowK: 0.7, shafts: 0.07, rim: 0xbfe0ff, rimSun: 0xfff0d0, rimK: 1, bloom: [0.42, 1.15], wet: 0, gloss: 0, mirror: null, caustic: 0, translucent: 1, sun: 1.18, amb: 0.72, env: 0.95,
};
const m = (o: Partial<Mood>): Mood => ({ ...DAY, ...o });

export const MOODS: Record<TrackId, Mood> = {
  campus: m({ mirror: 'water', caustic: 0.8 }),
  beach: m({ mirror: 'water', caustic: 1.1, glow: 0xfff4d8, rim: 0xb8ecff, base: -1.5 }),
  splash: m({ mirror: 'water', caustic: 1.2, wet: 0.34, gloss: 1, rim: 0xb0f0ff, sat: 1.12 }),
  rio: m({ mirror: 'water', caustic: 1.0, glow: 0xfff2d0, sat: 1.14 }),
  roofs: m({ env: 1.15, expo: 1.16, sat: 1.12, warm: 0xfff0dc, shade: 0xe6e4ff, mist: [0.004, 16, 0.55, 1], base: 8, glow: 0xffb060, glowK: 1, shafts: 0.42, rim: 0xc890e8, rimSun: 0xffb070, rimK: 1.5, bloom: [0.5, 1.05], wet: 0.36, gloss: 1, mirror: 'road' }),
  newyork: m({ env: 1.3, expo: 1.2, warm: 0xfff2de, shade: 0xe4ebff, mist: [0.003, 14, 0.5, 1], glow: 0xffc070, glowK: 1, shafts: 0.4, rim: 0xa8b8f0, rimSun: 0xffc080, rimK: 1.35, bloom: [0.48, 1.05], wet: 0.34, gloss: 1, mirror: 'road', caustic: 0.7 }),
  london: m({ env: 1.2, expo: 1.16, sat: 1.12, shade: 0xe8f0ff, mist: [0.0036, 8, 0.6, 1], glow: 0xf6f2e6, glowK: 0.8, shafts: 0.24, rim: 0xc8dcf4, rimK: 1.1, wet: 0.64, gloss: 1, mirror: 'road', caustic: 0.5 }),
  tokyo: m({ env: 1.15, expo: 1.2, sat: 1.12, warm: 0xffeef4, shade: 0xe4e0ff, mist: [0.0045, 7, 0.55, 1], glow: 0xff9a80, glowK: 1, shafts: 0.3, rim: 0xc07cff, rimSun: 0xff9a78, rimK: 1.7, bloom: [0.62, 0.92], wet: 0.6, gloss: 1, mirror: 'road', caustic: 0.7 }),
  neon: m({ expo: 1.2, sat: 1.12, warm: 0xffffff, shade: 0xf0e8ff, vig: 0.24, mist: [0.006, 7, 0.6, 1], glow: 0xff4c9c, glowK: 1, shafts: 0.2, rim: 0x28d8ff, rimSun: 0xff48c8, rimK: 2.2, bloom: [0.75, 0.85], wet: 0.3, gloss: 2, mirror: 'road' }),
  canyon: m({ expo: 1.1, sat: 1.08, warm: 0xfff4e4, shade: 0xf0ecff, mist: [0.003, 12, 0.55, 1], base: -8, glow: 0xffd090, glowK: 1, shafts: 0.3, rim: 0xffc8a0, rimSun: 0xffe0b0, bloom: [0.4, 1.2], rock: 1 }),
  snow: m({ expo: 0.80, sat: 1.2, warm: 0xffffff, shade: 0xe6f0ff, mist: [0.003, 10, 0.6, 1], glow: 0xfff8ee, glowK: 0.6, shafts: 0.12, rim: 0xd8ecff, bloom: [0.3, 1.35], mirror: 'water', translucent: 0.8 }),
};
