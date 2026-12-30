/**
 * The short set of shapes of the drawing games (You Draw and Pass the Doodle): drag to draw one at the
 * size you want, or tap to drop one of a good size. The geometry is here, so both games behave the same.
 * Coordinates are board units (the board is 1000 wide in both games).
 */
export const QUICK_SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'star'] as const;
export type QuickShape = (typeof QUICK_SHAPES)[number];
export interface XY { x: number; y: number }

export const isQuickShape = (t: string): t is QuickShape => (QUICK_SHAPES as readonly string[]).includes(t);
/** Lines and arrows have no inside to paint. */
export const isOpenShape = (t: QuickShape) => t === 'line' || t === 'arrow';

/** A finger that travels less than this (css px) is a tap. */
export const TAP_PX = 8;
const TAP_SIZE = 180, TAP_LINE = 240;

/** The shape a tap drops: centred on the finger and always whole inside the paper (W × H). */
export function tapShape(shape: QuickShape, at: XY, W: number, H: number): [XY, XY] {
  const w = isOpenShape(shape) ? TAP_LINE : TAP_SIZE, h = isOpenShape(shape) ? 0 : TAP_SIZE;
  const x = Math.max(0, Math.min(W - w, at.x - w / 2)), y = Math.max(0, Math.min(H - h, at.y - h / 2));
  return [{ x, y }, { x: x + w, y: y + h }];
}

/**
 * Where the shape ends for a finger at `b`, inside the paper. Fingers are not exact, so an almost square
 * box becomes a perfect square (or circle) and an almost straight line becomes level, upright or 45°.
 */
export function snapEnd(shape: QuickShape, a: XY, b: XY, W: number, H: number): XY {
  const x = Math.max(0, Math.min(W, b.x)), y = Math.max(0, Math.min(H, b.y)), dx = x - a.x, dy = y - a.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (!isOpenShape(shape)) {
    const m = Math.min(ax, ay);
    return m > 0 && m >= Math.max(ax, ay) * 0.9 ? { x: a.x + Math.sign(dx) * m, y: a.y + Math.sign(dy) * m } : { x, y };
  }
  const slope = Math.tan((5 * Math.PI) / 180);
  if (ay <= ax * slope) return { x, y: a.y };
  if (ax <= ay * slope) return { x: a.x, y };
  const m = Math.min(ax, ay);
  return m >= Math.max(ax, ay) * 0.85 ? { x: a.x + Math.sign(dx) * m, y: a.y + Math.sign(dy) * m } : { x, y };
}

/** The outline as one pencil stroke: [x0, y0, x1, y1…]. Closed shapes end where they start. */
export function shapePoints(shape: QuickShape, a: XY, b: XY, size: number): number[] {
  const p: number[] = [], add = (x: number, y: number) => { p.push(Math.round(x), Math.round(y)); };
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (shape === 'line') { add(a.x, a.y); add(b.x, b.y); return p; }
  if (shape === 'arrow') {
    const ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(w, h), head = Math.min(Math.max(size * 3, 34), Math.max(len * 0.6, 4));
    add(a.x, a.y); add(b.x, b.y);
    for (const s of [-1, 1]) { add(b.x - Math.cos(ang + s * 0.55) * head, b.y - Math.sin(ang + s * 0.55) * head); add(b.x, b.y); }
    return p;
  }
  if (shape === 'rect') { add(x, y); add(x + w, y); add(x + w, y + h); add(x, y + h); }
  else if (shape === 'triangle') { add(x + w / 2, y); add(x + w, y + h); add(x, y + h); }
  else if (shape === 'star') {
    // five points that fill the box exactly
    const r = 0.45, top = -1, low = Math.cos(Math.PI / 5), side = Math.sin((Math.PI * 2) / 5);
    for (let i = 0; i < 10; i++) {
      const t = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r : 1;
      add(x + (w * (Math.cos(t) * k + side)) / (2 * side), y + (h * (Math.sin(t) * k - top)) / (low - top));
    }
  } else {
    // enough sides for a smooth edge on a projector, few enough to travel light; to a tenth, or it would look cut with a knife
    const tenth = (v: number) => Math.round(v * 10) / 10;
    const n = Math.round(Math.max(24, Math.min(96, Math.sqrt(Math.max(w, h)) * 4)));
    for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + (i / n) * Math.PI * 2; p.push(tenth(x + (w / 2) * (1 + Math.cos(t))), tenth(y + (h / 2) * (1 + Math.sin(t)))); }
  }
  p.push(p[0]!, p[1]!);
  return p;
}
