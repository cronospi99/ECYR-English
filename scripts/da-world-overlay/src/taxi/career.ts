/**
 * Taxi Rush — the career: five shifts, each a stage with its own goal, fare
 * clock, traffic, time of day and shift clock. Finishing a shift (delivering
 * every passenger before the shift clock runs out) earns 1 star and opens the
 * next one; more money and good English earn the 2nd and 3rd stars. Progress
 * and best scores stay on this device.
 */
export type Pace = 'relaxed' | 'normal' | 'crazy';

export interface Shift {
  id: number;
  name: string;
  /** One line under the name in the garage. */
  tag: string;
  goal: number;
  pace: Pace;
  /** Seconds on the shift clock at the start (deliveries add more). */
  clock: number;
  /** Share of the street traffic (0..1). */
  crowd: number;
  /** Hour of the day. */
  hours: number;
  /** Money for the 2nd and the 3rd star (the 3rd also wants 70% right answers). */
  stars: [number, number];
}

export const SHIFTS: Shift[] = [
  { id: 1, name: 'Rookie Run', tag: 'Morning streets, easy fares', goal: 3, pace: 'relaxed', clock: 150, crowd: 0.55, hours: 9.5, stars: [110, 150] },
  { id: 2, name: 'Ocean Drive', tag: 'Sunny coast, ramps on the beach', goal: 5, pace: 'normal', clock: 140, crowd: 0.75, hours: 16.2, stars: [210, 280] },
  { id: 3, name: 'Rush Hour', tag: 'Busy roads, tight clocks', goal: 6, pace: 'normal', clock: 130, crowd: 1, hours: 18.2, stars: [250, 340] },
  { id: 4, name: 'Night Shift', tag: 'Neon city after dark', goal: 7, pace: 'normal', clock: 140, crowd: 0.8, hours: 21.5, stars: [300, 400] },
  { id: 5, name: 'Crazy Shift', tag: 'Every second counts', goal: 8, pace: 'crazy', clock: 120, crowd: 1, hours: 16.8, stars: [360, 480] },
];

export interface ShiftBest { stars: number; money: number }

const KEY = 'taxi.career.v1';

export function loadCareer(): Record<number, ShiftBest> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>;
    const out: Record<number, ShiftBest> = {};
    for (const s of SHIFTS) {
      const v = raw[s.id] as Partial<ShiftBest> | undefined;
      if (v && Number.isFinite(v.stars) && Number.isFinite(v.money)) out[s.id] = { stars: Math.max(0, Math.min(3, Math.floor(v.stars!))), money: Math.max(0, Math.floor(v.money!)) };
    }
    return out;
  } catch { return {}; }
}

/** Keep the best stars and the best money of a shift; returns true for a new record. */
export function saveShift(id: number, stars: number, money: number): boolean {
  const all = loadCareer();
  const old = all[id] ?? { stars: 0, money: 0 };
  const better = stars > old.stars || money > old.money;
  all[id] = { stars: Math.max(old.stars, stars), money: Math.max(old.money, money) };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode: progress lasts this visit */ }
  return better && money > old.money;
}

/** A shift is open once the one before it has at least one star (the first is always open). */
export function shiftOpen(id: number, career = loadCareer()): boolean {
  return id <= 1 || (career[id - 1]?.stars ?? 0) > 0;
}

export function starsFor(s: Shift, won: boolean, money: number, accuracy: number): number {
  if (!won) return 0;
  if (money >= s.stars[1] && accuracy >= 0.7) return 3;
  if (money >= s.stars[0]) return 2;
  return 1;
}

/** How fast a delivery was, against the fare clock it was given. */
export type Rating = 'SPEEDY' | 'GOOD' | 'SLOW';
export function rateDelivery(left: number, given: number): Rating {
  const f = given > 0 ? left / given : 0;
  return f > 0.45 ? 'SPEEDY' : f > 0.18 ? 'GOOD' : 'SLOW';
}
/** Seconds back on the shift clock for each rating. */
export const CLOCK_BONUS: Record<Rating, number> = { SPEEDY: 14, GOOD: 9, SLOW: 5 };
/** Multiplier on the tip for each rating. */
export const TIP_MULT: Record<Rating, number> = { SPEEDY: 1.5, GOOD: 1, SLOW: 0.5 };
