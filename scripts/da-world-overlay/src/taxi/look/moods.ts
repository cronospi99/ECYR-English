/**
 * Taxi Rush — the hours of the city (ECYR, Dec 2026): one family of pictures, all in linear light.
 * The usual one is a night of rain; the career's shifts tell a day around it, and whoever wants the
 * sun has it, with the same haze and the same light.
 */
import type { SkySample } from '../../city/daynight';
import { skyData } from './sky';

type C3 = readonly [number, number, number];
export interface Mood {
  zenith: C3; horizon: C3; /** How low the horizon's colour keeps (big = a thin band). */ band: number;
  glow: C3; /** Where the light comes from. */ from: C3; below: C3; clouds: number;
  /** How wet the street is, and how hard it rains (0..1). */
  wet: number; rain: number;
  /** Lamps' light, haze: metres to its full, how thick, its curve. */
  lamps: number; far: number; veil: number; curve: number;
  sun: C3; sunI: number; sky: C3; ground: C3; hemi: number; amb: number; env: number;
  /** 0 day .. 1 night, for everything that lights up. */
  night: number;
  /** The grade: saturation, contrast, warmth, vignette, lift. */
  sat: number; con: number; warm: number; vig: number;
}

const RAINY: Mood = {
  zenith: [0.0040, 0.0095, 0.0230], horizon: [0.030, 0.050, 0.088], band: 4.6,
  glow: [0.115, 0.058, 0.042], from: [-0.75, 0.22, -0.62], below: [0.012, 0.016, 0.024], clouds: 0.9,
  wet: 1, rain: 1, lamps: 2.0, far: 170, veil: 0.94, curve: 1.25,
  sun: [0.50, 0.68, 1.0], sunI: 0.42, sky: [0.24, 0.34, 0.58], ground: [0.30, 0.22, 0.16], hemi: 0.8, amb: 0.05, env: 0.55,
  night: 1, sat: 1.1, con: 1.12, warm: -0.01, vig: 0.3,
};
export const MOODS = {
  rainy: RAINY,
  storm: { ...RAINY, zenith: [0.0035, 0.0070, 0.0150], horizon: [0.024, 0.042, 0.066], glow: [0.055, 0.075, 0.095], rain: 1.25, far: 150 },
  blue: { ...RAINY, zenith: [0.012, 0.034, 0.105], horizon: [0.105, 0.155, 0.270], glow: [0.34, 0.16, 0.10], rain: 0.55, wet: 0.9, sunI: 0.8, sun: [0.55, 0.72, 1.0], hemi: 0.95, lamps: 1.8, night: 0.85 },
  dusk: { ...RAINY, zenith: [0.016, 0.046, 0.135], horizon: [0.30, 0.150, 0.112], band: 5.6, clouds: 0.5, glow: [0.80, 0.34, 0.10], from: [-0.86, 0.16, -0.48], rain: 0.45, wet: 0.85, sun: [1.0, 0.52, 0.28], sunI: 1.25, sky: [0.32, 0.38, 0.66], ground: [0.34, 0.20, 0.14], hemi: 1.05, lamps: 1.4, night: 0.68, warm: 0.0, far: 190 },
  dawn: { ...RAINY, zenith: [0.070, 0.200, 0.480], horizon: [0.50, 0.350, 0.300], band: 4.6, clouds: 0.55, glow: [0.95, 0.52, 0.24], from: [0.82, 0.30, -0.50], rain: 0.08, wet: 0.6, far: 270, veil: 0.76, curve: 1.4, sun: [1.0, 0.76, 0.54], sunI: 2.9, sky: [0.56, 0.68, 0.95], ground: [0.46, 0.37, 0.29], hemi: 1.15, amb: 0.04, env: 0.7, lamps: 0.25, night: 0.14, sat: 1.18, con: 1.1, warm: 0.02, vig: 0.2 },
  clear: { ...RAINY, zenith: [0.035, 0.190, 0.660], horizon: [0.44, 0.66, 0.90], band: 5.2, glow: [0.55, 0.42, 0.26], from: [-0.5, 0.75, 0.4], below: [0.30, 0.32, 0.30], clouds: 0.4, rain: 0, wet: 0, sun: [1.0, 0.86, 0.68], sunI: 3.0, sky: [0.62, 0.76, 0.95], ground: [0.46, 0.40, 0.32], hemi: 0.95, amb: 0.02, env: 0.7, lamps: 0, far: 300, veil: 0.82, curve: 1.6, night: 0, sat: 1.14, con: 1.1, warm: 0.02, vig: 0.2 },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

/** The picture in force. */
export const now: { name: MoodName; mood: Mood } = { name: 'rainy', mood: MOODS.rainy };
export function setMood(name: MoodName): void { now.name = name; now.mood = MOODS[name]; packMood(); }

/** The numbers the shaders read. (5 and 7.y,z belong to others.) */
export function packMood(): void {
  const m = now.mood, d = skyData, l = Math.hypot(...m.from);
  d.set(m.zenith, 0); d.set(m.horizon, 4); d[7] = m.band; d.set(m.glow, 8); d[11] = m.clouds;
  d[12] = m.from[0] / l; d[13] = m.from[1] / l; d[14] = m.from[2] / l; d[15] = m.wet;
  d.set(m.below, 16); d[24] = m.lamps; d[25] = m.far; d[26] = m.veil; d[27] = m.curve; d[28] = m.rain; d[31] = m.night;
}

/** What the environment and the rest of the game want to know of the hour (daynight.ts' shape, written in place). */
export function sampleMood(s: SkySample): SkySample {
  const m = now.mood;
  s.top.setRGB(...(m.zenith as [number, number, number])); s.bottom.setRGB(...(m.horizon as [number, number, number])); s.fog.copy(s.bottom);
  s.fogNear = 40; s.fogFar = m.far / 1.35;
  s.sun.setRGB(...(m.sun as [number, number, number])); s.sunIntensity = m.sunI;
  s.hemiSky.setRGB(...(m.sky as [number, number, number])); s.hemiGround.setRGB(...(m.ground as [number, number, number]));
  s.hemiIntensity = m.hemi; s.ambient = m.amb; s.envIntensity = m.env; s.night = m.night;
  s.dirX = m.from[0]; s.dirY = Math.max(0.35, m.from[1]); s.dirZ = m.from[2];
  return s;
}
