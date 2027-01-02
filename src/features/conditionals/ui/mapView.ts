/* The gestures of the view: wheel, drag, two fingers, double tap and keys. Any scene that offers a MapHands can use them
   (the river and the lift do; see scene/orbit.ts for what moves the camera). No React here: MapButtons.tsx has the buttons. */
export interface MapHands {
  /** Times closer (over 1) or further (under 1), around a point of the canvas in CSS pixels; its middle by default. */
  zoomAt(factor: number, x?: number, y?: number): void;
  /** The scene goes with the finger. */
  drag(dx: number, dy: number): void;
  /** The finger lets go, at that many pixels a second. */
  fling(vx?: number, vy?: number): void;
  /** Back to the camera of the game. */
  release(): void;
  readonly moved: boolean;
  readonly zoom: number;
}
/** Further than this it is a drag and not a touch. */
const SLOP = 8;
export const STEP = 1.5, TWICE = 2.2;

/** Hangs the gestures on a canvas, or on the stage around it: then a drag can begin on a marker too (what is under `[data-no-map]` is left
 *  alone). `busyAt` = there is something to touch there: a double tap is not for the view. */
export function attachMapView(el: HTMLElement, hands: () => MapHands | null | undefined, busyAt: (x: number, y: number) => boolean = () => false) {
  const down = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0 }, dragging = false, moved = false, trail: { t: number; x: number; y: number }[] = [], tapped = { t: -1e9, x: 0, y: 0 };
  const at = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const middle = () => { const p = [...down.values()]; return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length, size: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
  const press = (e: PointerEvent) => {
    if ((e.pointerType === 'mouse' && e.button > 0) || (e.target as Element).closest?.('[data-no-map]')) return;
    if (!down.size) { moved = false; dragging = false; start = at(e); }
    down.set(e.pointerId, at(e));
    if (down.size > 1) { moved = dragging = true; }
    trail = [];
  };
  const move = (e: PointerEvent) => {
    if (!down.has(e.pointerId)) return;
    const before = middle(), here = at(e);
    if (!dragging) {
      if (Math.hypot(here.x - start.x, here.y - start.y) < SLOP) return;
      dragging = moved = true;
      down.set(e.pointerId, here); // it starts from here, without a leap
      try { el.setPointerCapture(e.pointerId); } catch { /* the finger has just left */ }
      el.dataset.dragging = '1';
      return;
    }
    down.set(e.pointerId, here);
    const now = middle(), h = hands();
    if (!h) return;
    h.drag(now.x - before.x, now.y - before.y);
    if (before.size > 20 && now.size > 20) h.zoomAt(now.size / before.size, now.x, now.y);
    trail.push({ t: e.timeStamp, x: now.x, y: now.y });
    if (trail.length > 6) trail.shift();
  };
  const lift = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (down.size) { trail = []; return; }
    delete el.dataset.dragging;
    if (dragging) {
      const a = trail[0], b = trail.at(-1), dt = a && b ? (b.t - a.t) / 1000 : 0, fresh = b && e.timeStamp - b.t < 80;
      hands()?.fling(...(fresh && dt > 0.01 ? [(b!.x - a!.x) / dt, (b!.y - a!.y) / dt] as const : [0, 0] as const));
    }
    dragging = false;
  };
  const wheel = (e: WheelEvent) => {
    const h = hands();
    if (!h) return;
    e.preventDefault();
    const p = at(e), by = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    h.zoomAt(Math.exp(-Math.max(-240, Math.min(240, by)) * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
  };
  // two quick touches in the same place, with a finger or the mouse
  const tap = (e: MouseEvent) => {
    if (moved || (e.target !== el && (e.target as Element).closest?.('button'))) return;
    const p = at(e), again = e.timeStamp - tapped.t < 350 && Math.hypot(p.x - tapped.x, p.y - tapped.y) < 24, h = hands();
    tapped = { t: again ? -1e9 : e.timeStamp, ...p };
    if (!again || !h || busyAt(p.x, p.y)) return;
    if (h.moved && h.zoom > 1.9) h.release(); else h.zoomAt(TWICE, p.x, p.y);
  };
  /** A drag that began on a marker does not press it. */
  const still = (e: MouseEvent) => { if (moved && e.detail > 0 && e.target !== el && (e.target as Element).closest?.('button') && !(e.target as Element).closest('[data-no-map]')) { e.preventDefault(); e.stopPropagation(); } };
  el.addEventListener('click', still, true);
  el.addEventListener('pointerdown', press); el.addEventListener('pointermove', move); el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('click', tap);
  return {
    /** The touch that has just ended was a drag: it chooses nothing. */
    dragged: () => moved,
    detach() {
      el.removeEventListener('pointerdown', press); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', lift); el.removeEventListener('pointercancel', lift);
      el.removeEventListener('wheel', wheel); el.removeEventListener('click', tap); el.removeEventListener('click', still, true);
    },
  };
}

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** Keys with the scene focused: + and - (closer, further), 0 (the view of the game) and the arrows. True = it was for the view. */
export function mapKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }, h: MapHands | null | undefined): boolean {
  if (!h || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.key === '+' || e.key === '=') h.zoomAt(STEP);
  else if (e.key === '-' || e.key === '_') h.zoomAt(1 / STEP);
  else if (e.key === '0') h.release();
  else if (ARROWS[e.key]) { h.drag(ARROWS[e.key][0] * 90, ARROWS[e.key][1] * 70); h.fling(); } else return false;
  return true;
}
