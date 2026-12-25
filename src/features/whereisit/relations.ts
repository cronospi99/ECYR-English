/**
 * Pure geometry for "Where Is It?": does an object placed in a 2D scene satisfy a preposition of place?
 * Coordinates are fractions (0-1) of the scene, top-left origin. `z` is depth: higher = closer to the viewer.
 * Thresholds are in scene fractions (scene is drawn 16:10).
 */

export const RELATIONS = [
  'in', 'on', 'under', 'next to', 'behind', 'in front of', 'between',
  'near', 'opposite', 'above', 'below', 'inside', 'outside', 'at', 'by',
  'among', 'beside', 'beneath', 'on top of', 'against', 'across from', 'in the middle of', 'in the corner of',
  'over', 'underneath', 'alongside', 'adjacent to', 'facing', 'beyond', 'within', 'at the back of', 'on either side of', 'amid',
] as const;
export type Relation = (typeof RELATIONS)[number];
export const isRelation = (s: string): s is Relation => (RELATIONS as readonly string[]).includes(s);

export interface Box { x: number; y: number; w: number; h: number; z: number; room?: boolean; surface?: boolean; container?: boolean }
export const ROOM: Box = { x: 0, y: 0, w: 1, h: 1, z: -100, room: true };

export const T = {
  nextTo: 0.07, adjacent: 0.04, by: 0.1, near: 0.22, snapOn: 0.05, onBelow: 0.06,
  oppositeMin: 0.2, oppositeMax: 0.65, facingMin: 0.08, facingMax: 0.5,
} as const;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const cx = (b: Box) => b.x + b.w / 2;
const cy = (b: Box) => b.y + b.h / 2;
const ovX = (a: Box, b: Box) => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x));
const ovY = (a: Box, b: Box) => Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));
const area = (b: Box) => b.w * b.h;
/** Share of `o`'s area that lies over `a`. */
export const coverage = (o: Box, a: Box) => (area(o) > 0 ? (ovX(o, a) * ovY(o, a)) / area(o) : 0);
const gapX = (a: Box, b: Box) => Math.max(0, a.x - right(b), b.x - right(a));
const gapY = (a: Box, b: Box) => Math.max(0, a.y - bottom(b), b.y - bottom(a));
const gap = (a: Box, b: Box) => Math.hypot(gapX(a, b), gapY(a, b));
/** Horizontal overlap as a share of the object's width. */
const hFrac = (o: Box, a: Box) => (o.w > 0 ? ovX(o, a) / o.w : 0);
const vFrac = (a: Box, b: Box) => ovY(a, b) / Math.max(1e-6, Math.min(a.h, b.h));

const contained = (o: Box, a: Box, tol = 0.01) => o.x >= a.x - tol && o.y >= a.y - tol && right(o) <= right(a) + tol && bottom(o) <= bottom(a) + tol;
const mostlyIn = (o: Box, a: Box) => coverage(o, a) >= 0.85;

function sideBy(o: Box, a: Box, t: number, baseTol = 0.1) {
  if (gapX(o, a) > t) return false;
  if (ovX(o, a) > 0.3 * Math.min(o.w, a.w)) return false;
  return vFrac(o, a) >= 0.4 || Math.abs(bottom(o) - bottom(a)) <= baseTol;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1e-9;
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  const tc = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - (ax + tc * dx), py - (ay + tc * dy)), t };
}

const vFracX = (a: Box, b: Box) => ovX(a, b) / Math.max(1e-6, Math.min(a.w, b.w));

/** Axis along which `a` and the gap `g` are separated, and which side of `g` the far side is (+1 = larger coordinate). */
function gapAxis(a: Box, g: Box): { axis: 'x' | 'y'; sign: 1 | -1 } {
  const dx = cx(g) - cx(a), dy = cy(g) - cy(a);
  const vert = g.w >= g.h * 1.3 ? true : g.h >= g.w * 1.3 ? false : Math.abs(dy) >= Math.abs(dx); // a wide band separates top/bottom, a tall one left/right
  return vert ? { axis: 'y', sign: dy >= 0 ? 1 : -1 } : { axis: 'x', sign: dx >= 0 ? 1 : -1 };
}
/** o is on the other side of the gap `g` from `a` (the street / crossing / pond between them). */
function acrossGap(o: Box, a: Box, g: Box) {
  const { axis, sign } = gapAxis(a, g);
  if (axis === 'y') return sign * (cy(o) - cy(g)) > 0 && sign * (o.y + (sign > 0 ? 0 : o.h) - (sign > 0 ? bottom(g) - 0.04 : g.y + 0.04)) >= 0 && Math.abs(cx(o) - cx(a)) <= 0.2 && gap(o, a) <= 0.7;
  return sign * (cx(o) - cx(g)) > 0 && sign * (o.x + (sign > 0 ? 0 : o.w) - (sign > 0 ? right(g) - 0.04 : g.x + 0.04)) >= 0 && Math.abs(cy(o) - cy(a)) <= 0.2 && gap(o, a) <= 0.7;
}
function opposite(o: Box, a: Box, g: Box | undefined, minGap: number, maxGap: number) {
  if (coverage(o, a) > 0.1) return false;
  if (g) return acrossGap(o, a, g);
  const gx = gapX(o, a), gy = gapY(o, a);
  if (gx >= minGap && gx <= maxGap && (vFrac(o, a) >= 0.4 || Math.abs(bottom(o) - bottom(a)) <= 0.12)) return true;
  return gy >= minGap && gy <= maxGap && vFracX(o, a) >= 0.4;
}

function single(rel: Relation, o: Box, a: Box, g?: Box): boolean {
  switch (rel) {
    case 'on':
    case 'on top of': {
      const d = a.y - bottom(o);
      return !a.room && d <= T.snapOn && d >= -T.onBelow && cx(o) >= a.x && cx(o) <= right(a) && hFrac(o, a) >= 0.5;
    }
    case 'above':
    case 'over':
      return !a.room && bottom(o) <= a.y - T.snapOn + 0.01 && hFrac(o, a) >= 0.3;
    case 'under':
    case 'beneath':
    case 'underneath':
      return !a.room && hFrac(o, a) >= 0.5 && cy(o) >= a.y + 0.55 * a.h && bottom(o) < bottom(a) + 0.03 && o.h <= a.h;
    case 'below':
      return !a.room && o.y >= bottom(a) - 0.02 && hFrac(o, a) >= 0.3;
    case 'in':
    case 'inside':
    case 'within':
      return a.room ? contained(o, a, 0.001) : mostlyIn(o, a);
    case 'outside':
      return !a.room && coverage(o, a) === 0 && gap(o, a) <= 0.35;
    case 'next to':
    case 'beside':
      return !a.room && sideBy(o, a, T.nextTo);
    case 'alongside':
      return !a.room && sideBy(o, a, 0.08, 0.06);
    case 'adjacent to':
      return !a.room && sideBy(o, a, T.adjacent);
    case 'by':
      return !a.room && gap(o, a) <= T.by && coverage(o, a) <= 0.5;
    case 'near':
      return !a.room && gap(o, a) <= T.near && coverage(o, a) <= 0.5;
    case 'at':
      return a.room ? true : gap(o, a) <= 0.1 && coverage(o, a) <= 0.7;
    case 'behind':
      return !a.room && o.z < a.z && coverage(o, a) >= 0.2;
    case 'in front of':
      if (a.room || o.z <= a.z) return false;
      return hFrac(o, a) >= 0.4 && bottom(o) >= bottom(a) + 0.03 && bottom(o) - bottom(a) <= 0.2;
    case 'at the back of':
      if (a.room) return contained(o, a, 0.001) && bottom(o) <= 0.58;
      return mostlyIn(o, a) && cy(o) <= a.y + 0.4 * a.h;
    case 'beyond':
      return !a.room && o.z <= a.z && bottom(o) <= a.y + 0.02 && gapY(o, a) >= 0.04 && hFrac(o, a) >= 0.2;
    case 'against': {
      if (a.room) return false;
      const touchX = Math.min(Math.abs(o.x - right(a)), Math.abs(right(o) - a.x)) <= 0.03 && vFrac(o, a) >= 0.5;
      const wall = a.w >= 0.4 && Math.abs(bottom(o) - bottom(a)) <= 0.05 && hFrac(o, a) >= 0.95 && o.y >= a.y - 0.01;
      return touchX || wall;
    }
    case 'in the middle of':
      return (a.room || mostlyIn(o, a)) && Math.abs(cx(o) - cx(a)) <= 0.15 * a.w + 0.02 && Math.abs(cy(o) - cy(a)) <= 0.2 * a.h + 0.02;
    case 'in the corner of': {
      if (!(a.room ? contained(o, a, 0.001) : mostlyIn(o, a))) return false;
      const dx = Math.min(o.x - a.x, right(a) - right(o)), dy = Math.min(o.y - a.y, bottom(a) - bottom(o));
      return dx <= 0.2 * a.w && dy <= 0.25 * a.h;
    }
    case 'opposite':
    case 'across from':
      return !a.room && opposite(o, a, g, T.oppositeMin, T.oppositeMax);
    case 'facing':
      return !a.room && opposite(o, a, g, T.facingMin, T.facingMax);
    default:
      return false;
  }
}

/**
 * Does `obj` (with its own z) satisfy `relation` with respect to `anchors`?
 * between / on either side of: 2 anchors; among: 3+; opposite / across from / facing: anchors[0] plus an optional
 * anchors[1] that is the street/gap in between; every other relation must hold for each anchor given.
 */
export function check(relation: Relation | string, obj: Box, anchors: Box[]): boolean {
  if (!isRelation(relation) || anchors.length === 0) return false;
  const [a, b] = anchors;
  switch (relation) {
    case 'between':
    case 'on either side of': {
      if (anchors.length < 2 || anchors.some((x) => x.room)) return false;
      if (coverage(obj, a) > 0.3 || coverage(obj, b) > 0.3) return false;
      const { d, t } = distToSegment(cx(obj), cy(obj), cx(a), cy(a), cx(b), cy(b));
      return d <= 0.14 && t >= 0.2 && t <= 0.8;
    }
    case 'among':
    case 'amid': {
      if (anchors.length < 3 || anchors.some((x) => x.room)) return false;
      // inside the region spanned by the whole group
      const x0 = Math.min(...anchors.map((q) => q.x)), x1 = Math.max(...anchors.map(right));
      const y0 = Math.min(...anchors.map((q) => q.y)), y1 = Math.max(...anchors.map(bottom));
      const inBox = cx(obj) >= x0 && cx(obj) <= x1 && cy(obj) >= y0 && cy(obj) <= y1;
      return inBox && anchors.every((x) => gap(obj, x) <= 0.3 && coverage(obj, x) <= 0.5);
    }
    case 'opposite':
    case 'across from':
    case 'facing':
      return single(relation, obj, a, b);
    default:
      return anchors.every((x) => single(relation, obj, x));
  }
}

// ----------------------------------------------------------------- snapping / placing

export interface Placed { anchor: Box; surface?: boolean; container?: boolean }
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Drop snapping: onto a surface's top edge, or fully inside a container. Returns the (possibly moved) box. */
export function snapDrop(o: Box, anchors: Placed[]): Box {
  let best: { box: Box; d: number } | null = null;
  for (const { anchor: a, surface, container } of anchors) {
    if (container && cx(o) > a.x && cx(o) < right(a) && cy(o) > a.y && cy(o) < bottom(a) && o.w <= a.w && o.h <= a.h) {
      const box = { ...o, x: clamp(o.x, a.x, right(a) - o.w), y: clamp(o.y, a.y, bottom(a) - o.h) };
      return box;
    }
    if (surface) {
      const d = a.y - bottom(o);
      if (d <= T.snapOn && d >= -0.04 && cx(o) >= a.x && cx(o) <= right(a) && (!best || Math.abs(d) < best.d)) {
        best = { box: { ...o, y: a.y - o.h, x: clamp(o.x, a.x - o.w * 0.3, right(a) - o.w * 0.7) }, d: Math.abs(d) };
      }
    }
  }
  return best ? best.box : o;
}

/** Middle of the free space between two things side by side (their centres' midpoint may fall inside the wider one). */
const midGap = (a: Box, b: Box) => { const [l, r] = a.x < b.x ? [a, b] : [b, a]; return right(l) <= r.x ? (right(l) + r.x) / 2 : (cx(a) + cx(b)) / 2; };

/** A position that satisfies `relation` (used to show what a preposition means). Returns x, y (top-left) and z. */
function placeBase(relation: Relation | string, size: { w: number; h: number }, anchors: Box[]): { x: number; y: number; z: number } {
  const { w, h } = size;
  const a = anchors[0] ?? ROOM;
  const b = anchors[1];
  const out = (x: number, y: number, z = a.z + 0.5) => ({ x: clamp(x, 0, 1 - w), y: clamp(y, 0, 1 - h), z });
  const sideX = (g: number) => (right(a) + g + w <= 1 ? right(a) + g : a.x - g - w);
  const base = bottom(a) - h;
  switch (relation) {
    case 'on':
    case 'on top of': return out(cx(a) - w / 2, a.y - h);
    case 'above':
    case 'over': return out(cx(a) - w / 2, a.y - h - 0.08);
    case 'under':
    case 'beneath':
    case 'underneath': return out(cx(a) - w / 2, bottom(a) - h - 0.01);
    case 'below': return out(cx(a) - w / 2, bottom(a) + 0.03);
    case 'in':
    case 'inside':
    case 'within': return a.room ? out(0.5 - w / 2, 0.7 - h / 2) : out(cx(a) - w / 2, cy(a) - h / 2);
    case 'outside': return out(sideX(0.06), base);
    case 'next to':
    case 'beside':
    case 'alongside':
    case 'adjacent to':
    case 'at': return out(sideX(0.02), base);
    case 'by': return out(sideX(0.05), base);
    case 'near': return out(sideX(0.12), base);
    case 'behind': return out(right(a) - w * 0.55 + w <= 1 ? right(a) - w * 0.55 : a.x - w * 0.45, bottom(a) - h - 0.02, a.z - 0.5);
    case 'in front of': return out(cx(a) - w / 2, bottom(a) - h + 0.05, a.z + 0.5);
    case 'between':
    case 'on either side of': return b ? out(midGap(a, b) - w / 2, (bottom(a) + bottom(b)) / 2 - h, Math.max(a.z, b.z) + 0.5) : out(cx(a) - w / 2, base);
    case 'among':
    case 'amid': {
      const mx = anchors.reduce((s, x) => s + cx(x), 0) / anchors.length;
      const my = anchors.reduce((s, x) => s + cy(x), 0) / anchors.length;
      const z = Math.max(...anchors.map((x) => x.z)) + 0.5;
      // the spot nearest the centroid that really reads as "among" (least overlapping)
      let best = { x: mx - w / 2, y: my - h / 2, c: Infinity };
      for (let x = 0; x <= 1 - w; x += 0.01) for (let y = 0; y <= 1 - h; y += 0.01) {
        const o = { x, y, w, h, z };
        if (!check('among', o, anchors)) continue;
        const c = Math.hypot(x + w / 2 - mx, y + h / 2 - my) + anchors.reduce((s, q) => s + coverage(o, q), 0);
        if (c < best.c) best = { x, y, c };
      }
      return out(best.x, best.y, z);
    }
    case 'opposite':
    case 'across from':
    case 'facing': {
      if (b) {
        const { axis, sign } = gapAxis(a, b);
        if (axis === 'y') return out(cx(a) - w / 2, sign > 0 ? bottom(b) + 0.02 : b.y - h - 0.02);
        return out(sign > 0 ? right(b) + 0.02 : b.x - w - 0.02, base);
      }
      return out(sideX(relation === 'facing' ? 0.2 : 0.3), base);
    }
    case 'beyond': return out(cx(a) - w / 2, a.y - h - 0.08, a.z - 0.5);
    case 'at the back of': return a.room ? out(0.5 - w / 2, 0.55 - h - 0.02, a.z + 0.5) : out(cx(a) - w / 2, a.y + 0.03);
    case 'against': return a.w >= 0.4 ? out(cx(a) - w / 2, base) : out(sideX(0), base);
    case 'in the middle of': return a.room ? out(0.5 - w / 2, 0.55 - h / 2) : out(cx(a) - w / 2, cy(a) - h / 2);
    case 'in the corner of': return out(a.x + 0.02, bottom(a) - h - 0.02);
    default: return out(cx(a) - w / 2, base);
  }
}

/** What stands on the ground next to something stays on the ground: it never climbs over a neighbour to be seen better. */
const GROUND = new Set(['next to', 'beside', 'alongside', 'adjacent to', 'by', 'near', 'at', 'against', 'outside', 'between', 'on either side of', 'in front of']);

/**
 * Like placeBase, but moves the object to the nearest spot that still satisfies the relation without covering
 * any of the `others` (anchors that are not part of the item), so the picture never hides an unrelated thing.
 */
export function place(relation: Relation | string, size: { w: number; h: number }, anchors: Box[], others: Box[] = []): { x: number; y: number; z: number } {
  let base = placeBase(relation, size, anchors);
  const box = (p: { x: number; y: number; z: number }): Box => ({ x: p.x, y: p.y, w: size.w, h: size.h, z: p.z });
  // "below the cupboard / picture / clock": things don't float, so it rests on the first surface underneath
  if (relation === 'below') {
    const o = box(base);
    const rest = others
      .filter((q) => q.surface && !q.room && q.y >= o.y + o.h - 0.02 && hFrac(o, q) >= 0.5)
      .sort((p, q) => p.y - q.y)[0];
    if (rest) {
      const p = { x: clamp(base.x, rest.x, right(rest) - size.w), y: rest.y - size.h, z: rest.z + 0.5 };
      if (check(relation, box(p), anchors)) base = p;
    }
  }
  const cover = (p: { x: number; y: number; z: number }) => others.reduce((s, q) => s + coverage(box(p), q), 0);
  if (!others.length || cover(base) < 0.05) return base;
  let best = base, bestC = cover(base) * 10 + 1;
  for (let x = 0; x <= 1 - size.w; x += 0.01) for (let y = 0; y <= 1 - size.h; y += 0.01) {
    if (GROUND.has(relation) && y < base.y - 0.04) continue;
    const p = { x, y, z: base.z };
    const c = cover(p);
    if (c >= 0.05) continue;
    if (!check(relation, box(p), anchors)) continue;
    const d = Math.hypot(x - base.x, y - base.y);
    if (d + c * 10 < bestC) { best = p; bestC = d + c * 10; }
  }
  return best;
}

// ----------------------------------------------------------------- what did the student produce?

const PRODUCED_ORDER: Relation[] = ['in', 'on', 'under', 'behind', 'in front of', 'next to', 'above', 'below', 'near'];

export interface Produced { relation: Relation; anchor: number[] }

/**
 * The most natural preposition for where the object is, ignoring `not` (the one asked for).
 * `anchors` are the item's anchors (indexes returned refer to them). Tries pairs/groups first, then each anchor
 * from the nearest outwards. Null when the object is far from everything.
 */
export function produced(obj: Box, anchors: Box[], not?: string): Produced | null {
  const idx = anchors.map((_, i) => i);
  if (anchors.length >= 3 && not !== 'among' && not !== 'amid' && check('among', obj, anchors)) return { relation: 'among', anchor: idx };
  if (anchors.length >= 2) {
    for (let i = 0; i < anchors.length; i++)
      for (let j = i + 1; j < anchors.length; j++)
        if (not !== 'between' && check('between', obj, [anchors[i], anchors[j]])) return { relation: 'between', anchor: [i, j] };
  }
  const order = [...idx].sort((p, q) => gap(obj, anchors[p]) - gap(obj, anchors[q]));
  for (const i of order) {
    for (const r of PRODUCED_ORDER) {
      const A = anchors[i];
      if ((r === 'in' && A.container === false) || (r === 'on' && A.surface === false)) continue;
      if (r !== not && check(r, obj, [A])) return { relation: r, anchor: [i] };
    }
  }
  return null;
}

/** Same lookup for the confusable pairs in `tips_es`: keys like "in front of / opposite" in any order. */
export function findTip(tips: Record<string, string> | undefined, a: string, b: string): string | undefined {
  if (!tips) return undefined;
  for (const [k, v] of Object.entries(tips)) {
    const parts = k.split(/\s*(?:\/|\||,|;|–|—|-|·|\bvs\.?\b|\by\b|&)\s*/i).map((s) => s.trim().toLowerCase());
    if (parts.includes(a) && parts.includes(b)) return v;
  }
  return undefined;
}

/** Depth of a loose object: in front of / behind whatever it overlaps or sits near, according to its layer. */
export function depthFor(o: Box, anchors: Box[], layer: 'auto' | 'back' | 'front'): number {
  const near = anchors.filter((a) => !a.room && (coverage(o, { ...a, z: 0 }) > 0 || Math.hypot(cx(a) - cx(o), cy(a) - cy(o)) <= 0.35));
  if (!near.length) return 10;
  return layer === 'back' ? Math.min(...near.map((a) => a.z)) - 0.5 : Math.max(...near.map((a) => a.z)) + 0.5;
}
