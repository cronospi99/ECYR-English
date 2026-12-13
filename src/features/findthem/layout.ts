/** "Find Them!" — colocación de la multitud en 3 franjas de profundidad (escala 0,6 / 0,8 / 1). */
import { mulberry32, type Posture, type Traits } from './traits';
import { anchorsOf, type Anchor } from './anchors';
import type { SceneId } from './sceneList';

export const CHAR_H = 220; // alto en mundo del personaje más cercano (viewBox 100:236)
export const CHAR_RATIO = 100 / 236;
export const BAND_SCALE = [0.6, 0.8, 1] as const;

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
  /** Preset A1-9: postura y ancla (solo si la persona está junto a un objeto de la escena). */
  posture?: Posture;
  anchorId?: string;
  /** Hacia dónde mira (1 = derecha) cuando está anclada. */
  facing?: 1 | -1;
}
export interface World { w: number; h: number; items: Placed[] }

export function worldSize(n: number): { w: number; h: number } {
  return n <= 30 ? { w: 2200, h: 1200 } : n <= 60 ? { w: 2900, h: 1450 } : n <= 100 ? { w: 3600, h: 1800 } : { w: 4300, h: 2050 };
}

/** Rangos de línea de suelo (fracción del alto del mundo) por franja. */
export const BAND_Y: ReadonlyArray<readonly [number, number]> = [[0.4, 0.54], [0.57, 0.72], [0.75, 0.97]];

export interface LayoutOpts {
  /** Si se indica (preset A1-9): las personas con `anchorId` van junto a su ancla y el resto lejos de las anclas. */
  scene?: SceneId;
}

export function layoutCrowd(crowd: Traits[], seed: number, opts: LayoutOpts = {}): World {
  const anchors: Anchor[] = opts.scene ? anchorsOf(opts.scene) : [];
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
  const slotUse = new Map<string, number>();
  const nearAnchor = (x: number, w: number, base: number, h: number): boolean => {
    for (const a of anchors) {
      const asc = BAND_SCALE[a.band];
      const half = (a.width * asc) / 2 + w * 0.5;
      const ax = a.x * W;
      if (x + w > ax - half && x < ax + half && Math.abs(base - a.y * H) < h * 0.8) return true;
    }
    return false;
  };
  seq.forEach((idx, k) => {
    const tr = crowd[idx] as Traits;
    const anc = anchors.length && tr.anchorId && tr.posture ? anchors.find((a) => a.id === tr.anchorId) : undefined;
    const slotIx = anc ? (slotUse.get(anc.id) ?? 0) : 0;
    if (anc && slotIx < anc.slots.length) {
      slotUse.set(anc.id, slotIx + 1);
      const sl = anc.slots[slotIx] as Anchor['slots'][number];
      const sc2 = BAND_SCALE[anc.band];
      const h2 = CHAR_H * sc2;
      const w2 = h2 * CHAR_RATIO * 1.05;
      const cx = anc.x * W + sl.dx * sc2;
      const x2 = Math.max(40, Math.min(W - 40 - w2, cx - w2 / 2));
      rng(); // mantiene la secuencia aleatoria estable
      items.push({
        id: idx, traits: tr, band: anc.band, x: x2, y: anc.y * H - h2, w: w2, h: h2, walker: false, dir: sl.facing,
        bobDelay: rng() * 2, bobDur: 1.5 + rng() * 1.2, walkDur: 20, isTarget: idx === 0, posture: tr.posture, anchorId: anc.id, facing: sl.facing,
      });
      return;
    }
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
      if (worst <= thr && !(anchors.length && att < 540 && nearAnchor(x, w, base, h))) {
        const walker = k !== 0 && rng() < 0.22 && !anchors.length;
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
