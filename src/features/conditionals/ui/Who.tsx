/* A small medallion with a name over each person's head: everybody while
   choosing who crosses, otherwise whoever is pointed at or touched. */
import { useEffect, useRef, type RefObject } from 'react';
import { crewName } from '../crew';
import { KINDS, type Kind } from '../rules';
import type { SceneController } from '../view';
import { Medallion } from './Art';

/** Where to look for room, in widths and heights of a label: the nearest first, never far from its owner. */
const TRY = [[0, 0], [0, -1], [-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, -1], [0, 1], [-1, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, -2], [-1, -1], [1, -1], [-0.5, -2], [0.5, -2]] as const;
const IDS = KINDS.flatMap((k) => [0, 1].map((i) => ({ id: `${k}${i}`, k, i })));

/** Called once per frame by the stage: places the medallions without covering each other. */
export function placeWho(layer: HTMLElement, c: SceneController, all: boolean, one: string | null) {
  const heads = (c.heads?.() ?? []).filter((h) => all || h.id === one).sort((a, b) => b.y - a.y);
  const placed: { x: number; y: number; w: number }[] = []; // x: the middle of each one
  const shown = new Set<string>();
  for (const h of heads) {
    const el = layer.querySelector<HTMLElement>(`[data-who="${h.id}"]`);
    if (!el) continue;
    const size = el.offsetWidth || 34, name = el.lastElementChild as HTMLElement;
    const w = Math.max(size, name.offsetWidth) + 2, tall = name.offsetTop + name.offsetHeight + 2;
    const spots = TRY.map(([i, j]) => ({ x: Math.max(w / 2, Math.min(layer.clientWidth - w / 2, h.x + i * w)), y: Math.max(2, h.y - tall + j * tall), w }));
    const at = spots.find((s) => placed.every((o) => Math.abs(o.x - s.x) >= (o.w + w) / 2 || Math.abs(o.y - s.y) >= tall)) ?? spots[0];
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
