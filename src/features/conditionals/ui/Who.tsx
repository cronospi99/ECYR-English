/* A small medallion with its letter over a person's head: everybody while
   choosing who crosses, otherwise whoever is pointed at or touched. */
import { useEffect, useRef, type RefObject } from 'react';
import { crewName } from '../crew';
import { KINDS, type Kind } from '../rules';
import type { SceneController } from '../view';
import { Medallion } from './Art';

const IDS = KINDS.flatMap((k) => [0, 1].map((i) => ({ id: `${k}${i}`, k, i })));

/** Called once per frame by the stage: places the medallions without covering each other. */
export function placeWho(layer: HTMLElement, c: SceneController, all: boolean, one: string | null) {
  const heads = (c.heads?.() ?? []).filter((h) => all || h.id === one).sort((a, b) => b.y - a.y);
  const placed: { x: number; y: number }[] = [];
  const shown = new Set<string>();
  for (const h of heads) {
    const el = layer.querySelector<HTMLElement>(`[data-who="${h.id}"]`);
    if (!el) continue;
    const size = el.offsetWidth || 34;
    const y = Math.max(2, h.y - size - 2);
    const fit = (v: number) => Math.max(2, Math.min(layer.clientWidth - size - 2, v));
    const free = (v: number) => placed.every((o) => Math.abs(o.x - v) >= size || Math.abs(o.y - y) >= size);
    // beside one another, never stacked far from their owner
    const x = [0, 1, -1, 2, -2, 3, -3].map((k) => fit(h.x - size / 2 + k * (size + 2))).find(free) ?? fit(h.x - size / 2);
    placed.push({ x, y });
    shown.add(h.id);
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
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
