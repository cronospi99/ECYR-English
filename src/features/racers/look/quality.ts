/* English Racers — quality levels of the look (light / mid / high), how the first one is chosen and
   the governor that steps down when the device cannot keep up. Every technique of the look exists on
   every level; what changes is how it is made: baked and approximate on `light`, live on `high`.
   `?racersq=light|mid|high` forces a level (tests, captures); it is not saved. */
import { detectTier, deviceInfo } from '@/features/whereisit/gfx/quality';

export type Tier = 'light' | 'mid' | 'high';
export type TierPref = 'auto' | Tier;
export const TIERS: Tier[] = ['light', 'mid', 'high'];

export interface Profile {
  tier: Tier;
  /** Pixel-ratio cap and pixel budget of the canvas (megapixels). */
  dpr: number; maxMP: number;
  /** The picture goes through the post chain (HDR target, bloom, grading); otherwise straight to the screen. */
  post: boolean; msaa: number;
  /** Sun shadow map: texels, half-width of the area (m), and whether edges soften with distance (PCSS). */
  shadow: number; reach: number; pcss: boolean;
  /** Screen-space occlusion and light shafts (half resolution). */
  ssao: boolean;
  /** Planar mirror: share of the screen's resolution (0 = reflections come from the baked surroundings). */
  mirror: number;
  /** The mirror is drawn on one frame of every so many, up to this far (m). */
  mirrorEvery: number; mirrorFar: number;
  /** Baked height map of the track (texels a side): occlusion and distant shadows. */
  bake: number;
  /** Second texture tap for close detail, moving mist, second caustic layer. */
  fine: boolean;
}

const HIGH: Profile = { tier: 'high', dpr: 2, maxMP: 2.6, post: true, msaa: 4, shadow: 2048, reach: 38, pcss: true, ssao: true, mirror: 0.5, mirrorEvery: 1, mirrorFar: 700, bake: 2048, fine: true };
const MID: Profile = { tier: 'mid', dpr: 1.75, maxMP: 1.9, post: true, msaa: 4, shadow: 2048, reach: 36, pcss: false, ssao: false, mirror: 0.3, mirrorEvery: 2, mirrorFar: 150, bake: 1536, fine: true };
const LIGHT: Profile = { tier: 'light', dpr: 1.5, maxMP: 1.0, post: false, msaa: 0, shadow: 1024, reach: 26, pcss: false, ssao: false, mirror: 0, mirrorEvery: 1, mirrorFar: 0, bake: 1024, fine: false };
export const PROFILE: Record<Tier, Profile> = { high: HIGH, mid: MID, light: LIGHT };

/** What the governor walks down, one step at a time, while frames are slow. */
export const LADDER: Profile[] = [
  HIGH,
  { ...HIGH, ssao: false, mirror: 0.35, mirrorEvery: 2, mirrorFar: 260, maxMP: 2.0 },
  MID,
  { ...MID, maxMP: 1.3, msaa: 2, mirrorFar: 90 },
  { ...MID, maxMP: 1.0, msaa: 2, mirror: 0 },
  LIGHT,
  { ...LIGHT, maxMP: 0.6 },
  { ...LIGHT, maxMP: 0.45, shadow: 0 },
];
export const START: Record<Tier, number> = { high: 0, mid: 2, light: 5 };

const KEY = 'racers:quality';
export function tierPref(): TierPref { try { const v = localStorage.getItem(KEY); return TIERS.includes(v as Tier) ? (v as Tier) : 'auto'; } catch { return 'auto'; } }
export function setTierPref(p: TierPref) { try { localStorage.setItem(KEY, p); } catch { /* private mode */ } }

/* The step the governor settled on, so the next visit starts there instead of stuttering down again.
   It is forgotten after a week (a new driver, a cooler room) and with any choice made by hand. */
const LEARNT = 'racers:step';
export function learntStep(gpu: string): number {
  try { const v = JSON.parse(localStorage.getItem(LEARNT) || 'null') as { g: string; s: number; t: number } | null; return v && v.g === gpu && Date.now() - v.t < 7 * 864e5 ? Math.min(LADDER.length - 1, Math.max(0, v.s | 0)) : 0; } catch { return 0; }
}
export function learnStep(gpu: string, s: number | null) { try { if (s === null) localStorage.removeItem(LEARNT); else localStorage.setItem(LEARNT, JSON.stringify({ g: gpu, s, t: Date.now() })); } catch { /* private mode */ } }

export function urlTier(): Tier | null {
  try { const v = new URLSearchParams(location.search).get('racersq'); return TIERS.includes(v as Tier) ? (v as Tier) : null; } catch { return null; }
}

/** Integrated graphics that draw a whole city well at `mid`, not at `high`. */
const INTEGRATED = /vega( ?\d+)?\b|radeon(\(tm\))? graphics|intel|iris|uhd|mali|adreno|powervr/i;
/** The level to start with on this device. */
export function firstTier(gpu: string): Tier {
  const forced = urlTier() ?? (tierPref() === 'auto' ? null : (tierPref() as Tier));
  if (forced) return forced;
  try {
    const d = deviceInfo({ gpu: gpu || '?' }), q = detectTier(d).tier;
    if (q === 'low') return 'light';
    if (d.phone) return q === 'medium' ? 'light' : 'mid';
    return q === 'medium' || INTEGRATED.test(gpu) ? 'mid' : 'high';
  } catch { return 'mid'; }
}
