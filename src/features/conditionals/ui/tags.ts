/* Hangs the brass labels beside their things. Each one takes the nearest free place around its dot: clear of the HUD, of the buttons
   over the map and of the other labels, and whole inside the picture. A thin stem joins it to the dot, which stays on the thing. */
interface Box { l: number; t: number; r: number; b: number }
interface Point { x: number; y: number }
interface Stem { a: Point; b: Point }

const TAKEN = '.cnd-gauge, .cnd-tubes, .cnd-tool, .cnd-where span, .cnd-legend, .cnd-map-view button, .cnd-skip-trip';
/** Pixels: between places to try, the farthest ones, air around a label and along the edge of the picture. */
const STEP = 8, REACH = 200, GAP = 4, EDGE = 4;
const kept = new WeakMap<HTMLElement, { i: number; j: number }>();
const clash = (a: Box, b: Box, gap = 0) => a.l < b.r + gap && a.r > b.l - gap && a.t < b.b + gap && a.b > b.t - gap;
const inside = (p: Point, b: Box, gap: number) => p.x > b.l - gap && p.x < b.r + gap && p.y > b.t - gap && p.y < b.b + gap;
const through = ({ a, b }: Stem, box: Box) => { for (let k = 0; k <= 6; k++) if (inside({ x: a.x + ((b.x - a.x) * k) / 6, y: a.y + ((b.y - a.y) * k) / 6 }, box, 1)) return true; return false; };
const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const cross = (s: Stem, q: Stem) => turn(s.a, s.b, q.a) * turn(s.a, s.b, q.b) < 0 && turn(q.a, q.b, s.a) * turn(q.a, q.b, s.b) < 0;

/** `project` gives the dot of a label inside the layer; `pointed` are the labels that stay at the edge when their thing is out at one side. */
export function placeTags(layer: HTMLElement, project: (name: string) => (Point & { visible: boolean }) | null, pointed: readonly string[]) {
  const W = layer.clientWidth, H = layer.clientHeight, o = layer.getBoundingClientRect(), near = H < 300 ? 8 : 13;
  if (!W || !H) return;
  const taken: Box[] = [], stems: Stem[] = [];
  for (const e of document.querySelectorAll(TAKEN)) {
    const r = e.getBoundingClientRect(), b = { l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top };
    if (r.width && b.b > 0 && b.t < H) taken.push(b);
  }
  // everything is measured before anything is moved
  const todo = [...layer.children as HTMLCollectionOf<HTMLElement>].map((el) => {
    const at = project(el.dataset.anchor!), off = at && !at.visible && pointed.includes(el.dataset.anchor!) && at.y > 0 && at.y < H ? (at.x < 0 ? 'left' : at.x > W ? 'right' : '') : '';
    return { el, off, w: el.offsetWidth, h: el.offsetHeight, dot: at && (at.visible || off) ? { x: Math.max(0, Math.min(W, at.x)), y: at.y } : null };
  }).sort((a, b) => Math.round(((a.dot?.y ?? 0) - (b.dot?.y ?? 0)) / 6)); // from the top down, so that the stems do not cross
  for (const m of todo) {
    const { el, off, w, h, dot } = m;
    if (el.dataset.off !== off) el.dataset.off = off;
    if (!dot) { el.style.visibility = 'hidden'; kept.delete(el); continue; }
    const was = kept.get(el), wide = Math.ceil((w / 2 + 120) / STEP / 2), home = -(h / 2 + near);
    let best: { l: number; t: number; i: number; j: number; stem: Stem } | null = null, least = Infinity;
    for (let n = 0; n * STEP <= REACH; n++) for (const j of n ? [-n, n] : [0]) for (let k = 0; k <= wide * 2; k++) {
      const i = k % 2 ? (k + 1) / 2 : -k / 2;
      const l = Math.max(EDGE, Math.min(W - w - EDGE, dot.x + i * STEP * 2 - w / 2)), t = dot.y + home + j * STEP - h / 2;
      if (t < EDGE || t + h > H - EDGE) continue;
      const end = { x: Math.max(l + 8, Math.min(l + w - 8, dot.x)), y: Math.max(t + 2, Math.min(t + h - 2, dot.y)) }, far = Math.hypot(end.x - dot.x, end.y - dot.y);
      if (far < near - 1) continue;
      // over its thing and close is best; and staying where it was is worth a little, so that it does not jump about while the camera moves
      let cost = far + Math.abs(l + w / 2 - dot.x) * 0.12 + (t > dot.y ? 12 : 0) - (was?.i === i && was.j === j ? 12 : 0);
      if (cost >= least) continue;
      const box = { l, t, r: l + w, b: t + h };
      if (taken.some((b) => clash(box, b, GAP))) continue;
      const stem = { a: end, b: dot };
      for (const b of taken) if (through(stem, b)) cost += 30;
      for (const s of stems) { if (through(s, box)) cost += 40; if (cross(s, stem)) cost += 20; }
      for (const q of todo) if (q !== m && q.dot && !q.off && inside(q.dot, box, 5)) cost += 30;
      if (cost < least) { least = cost; best = { l, t, i, j, stem }; }
    }
    if (!best) { el.style.visibility = 'hidden'; kept.delete(el); continue; }
    const { l, t, stem: { a } } = best, stick = el.lastElementChild as HTMLElement;
    kept.set(el, { i: best.i, j: best.j });
    taken.push({ l, t, r: l + w, b: t + h });
    if (!off) stems.push(best.stem);
    el.style.visibility = 'visible';
    el.style.transform = `translate(${Math.round(l)}px, ${Math.round(t)}px)`;
    stick.style.height = `${Math.hypot(dot.x - a.x, dot.y - a.y).toFixed(1)}px`;
    stick.style.transform = `translate(${(a.x - l - 1).toFixed(1)}px, ${(a.y - t).toFixed(1)}px) rotate(${Math.atan2(a.x - dot.x, dot.y - a.y).toFixed(3)}rad)`;
  }
}
