/** "Find Them!" — colocación de la multitud en 3 franjas de profundidad (escala 0,5 / 0,75 / 1). */
import { mulberry32, type Traits } from './traits';

export const CHAR_H = 200; // alto en mundo del personaje más cercano (viewBox 100:236)
export const CHAR_RATIO = 100 / 236;
export const BAND_SCALE = [0.5, 0.75, 1] as const;

export interface Placed {
  id: number;
  traits: Traits;
  band: 0 | 1 | 2;
  /** Esquina superior izquierda y tamaño en unidades del mundo. */
  x: number; y: number; w: number; h: number;
  walker: boolean;
  dir: 1 | -1;
  bobDelay: number;
  bobDur: number;
  walkDur: number;
  isTarget: boolean;
}
export interface World { w: number; h: number; items: Placed[] }

export function worldSize(n: number): { w: number; h: number } {
  return n <= 30 ? { w: 2000, h: 1100 } : n <= 60 ? { w: 2600, h: 1300 } : { w: 3200, h: 1600 };
}

/** Rangos de línea de suelo (fracción del alto del mundo) por franja. */
export const BAND_Y: ReadonlyArray<readonly [number, number]> = [[0.42, 0.52], [0.56, 0.7], [0.74, 0.96]];

export function layoutCrowd(crowd: Traits[], seed: number): World {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const n = crowd.length;
  const { w: W, h: H } = worldSize(n);
  const nFar = Math.round(n * 0.24), nMid = Math.round(n * 0.34);
  const bandOf = (i: number): 0 | 1 | 2 => (i < nFar ? 0 : i < nFar + nMid ? 1 : 2);
  // el objetivo (índice 0) se mueve a una franja aleatoria: se le asigna la franja i = random
  const order = crowd.map((_, i) => i);
  const bands = order.map((i) => bandOf(i));
  const items: Placed[] = [];
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): number => {
    const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ix <= 0 || iy <= 0) return 0;
    return (ix * iy) / Math.min(a.w * a.h, b.w * b.h);
  };
  // objetivo primero (más limpio), luego el resto
  const seq = [0, ...order.slice(1)];
  seq.forEach((idx, k) => {
    const band = k === 0 ? (([1, 2, 2, 1, 0] as const)[Math.floor(rng() * 5)] as 0 | 1 | 2) : bands[idx] as 0 | 1 | 2;
    const sc = BAND_SCALE[band];
    const h = CHAR_H * sc;
    const w = h * CHAR_RATIO * 1.05;
    const [y0, y1] = BAND_Y[band] as readonly [number, number];
    let thr = k === 0 ? 0.04 : 0.12;
    let best: Placed | null = null;
    for (let att = 0; att < 600 && !best; att++) {
      if (att % 60 === 59) thr += 0.08;
      const base = (y0 + rng() * (y1 - y0)) * H;
      const x = 40 + rng() * (W - 80 - w);
      const cand = { x, y: base - h, w, h };
      let worst = 0;
      for (const o of items) {
        if (Math.abs(o.y + o.h - base) > h * 1.1) continue;
        worst = Math.max(worst, overlap(cand, o));
        if (worst > thr) break;
      }
      if (worst <= thr) {
        const walker = k !== 0 && rng() < 0.22;
        best = {
          id: idx, traits: crowd[idx] as Traits, band, ...cand, walker, dir: rng() < 0.5 ? 1 : -1,
          bobDelay: rng() * 2, bobDur: 1.5 + rng() * 1.2, walkDur: 14 + rng() * 14, isTarget: idx === 0,
        };
      }
    }
    if (!best) {
      const base = (y0 + rng() * (y1 - y0)) * H;
      best = { id: idx, traits: crowd[idx] as Traits, band, x: 40 + rng() * (W - 80 - w), y: base - h, w, h, walker: false, dir: 1, bobDelay: 0, bobDur: 2, walkDur: 20, isTarget: idx === 0 };
    }
    items.push(best);
  });
  items.sort((a, b) => a.y + a.h - (b.y + b.h));
  return { w: W, h: H, items };
}

/** Parte visible (0–1) del objetivo respecto a quienes se dibujan delante. Para tests. */
export function visibleFraction(world: World, id: number): number {
  const t = world.items.find((i) => i.id === id);
  if (!t) return 0;
  let covered = 0;
  for (const o of world.items) {
    if (o === t || o.y + o.h <= t.y + t.h) continue;
    const ix = Math.min(t.x + t.w, o.x + o.w) - Math.max(t.x, o.x);
    const iy = Math.min(t.y + t.h, o.y + o.h) - Math.max(t.y, o.y);
    if (ix > 0 && iy > 0) covered = Math.max(covered, (ix * iy) / (t.w * t.h));
  }
  return 1 - covered;
}
