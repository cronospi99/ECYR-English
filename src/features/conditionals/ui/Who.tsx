/* A small medallion with a name over each person's head: everybody while
   choosing who crosses, otherwise whoever is pointed at or touched. */
import { useEffect, useRef, type RefObject } from 'react';
import { crewName } from '../crew';
import { KINDS, type Kind } from '../rules';
import type { SceneController } from '../view';
import { Medallion } from './Art';

/** Where a label may hang, in widths and heights of its own: the nearest first, never far from its owner. */
const TRY = [-2, -1, 0, 1, 2].flatMap((j) => [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((i) => [i, j] as const)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const IDS = KINDS.flatMap((k) => [0, 1].map((i) => ({ id: `${k}${i}`, k, i })));

/** Called once per frame by the stage: places the medallions without covering each other. */
export function placeWho(layer: HTMLElement, c: SceneController, all: boolean, one: string | null) {
  const heads = (c.heads?.() ?? []).filter((h) => all || h.id === one).sort((a, b) => b.y - a.y);
  // x is the middle of each label, y its top; the gauges, buttons and labels over the scene are taken too
  const placed: { x: number; y: number; w: number; h: number }[] = [], origin = heads.length ? layer.getBoundingClientRect() : null;
  const taken = !origin ? [] : [...document.querySelectorAll('.cnd-gauge, .cnd-tubes, .cnd-tubes-name, .cnd-tool, .cnd-where span, .cnd-tag span, .cnd-map-view button')]
    .filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: (r.left + r.right) / 2 - origin.left, y: r.top - origin.top, w: r.width, h: r.height }));
  const covers = (s: (typeof placed)[number], o: (typeof placed)[number]) => Math.abs(o.x - s.x) < (o.w + s.w) / 2 && s.y < o.y + o.h && o.y < s.y + s.h;
  const shown = new Set<string>();
  for (const h of heads) {
    const el = layer.querySelector<HTMLElement>(`[data-who="${h.id}"]`);
    if (!el) continue;
    const size = el.offsetWidth || 34, name = el.lastElementChild as HTMLElement;
    const w = Math.max(size, name.offsetWidth) + 2, tall = name.offsetTop + name.offsetHeight + 2;
    let at = { x: h.x, y: h.y - tall, w, h: tall }, least = Infinity;
    for (const [i, j] of TRY) {
      const s = { x: Math.max(w / 2, Math.min(layer.clientWidth - w / 2, h.x + i * w)), y: Math.max(2, Math.min(layer.clientHeight - tall, h.y - tall + j * tall)), w, h: tall };
      const over = placed.filter((o) => covers(s, o)).length * 2 + taken.filter((o) => covers(s, o)).length;
      if (over < least) { at = s; least = over; }
      if (!over) break;
    }
    placed.push(at);
    shown.add(h.id);
    el.style.transform = `translate(${Math.round(at.x - size / 2)}px, ${Math.round(at.y)}px)`;
    el.style.visibility = 'visible';
  }
  for (const el of layer.children as HTMLCollectionOf<HTMLElement>) if (!shown.has(el.dataset.who!)) el.style.visibility = 'hidden';
}

export default function Who({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  const ref = useRef(layer);
  useEffect(() => { ref.current = layer; });
  return (
    <div ref={layer} className="cnd-who" aria-hidden>
      {IDS.map((p) => <span key={p.id} data-who={p.id}><Medallion kind={p.k as Kind} /><b>{crewName(p.k, p.i)}</b></span>)}
    </div>
  );
}
