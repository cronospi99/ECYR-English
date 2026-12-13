/**
 * "Find Them!" — gente que camina por la escena (sprites 3D con ciclo de piernas y brazos).
 *
 * - Quién camina: 30–40 % de la multitud (menos en móvil), nunca el objetivo, ni quien está junto a un objeto o
 *   sentado, ni quien tiene un rasgo que solo se ve de frente (reloj, tatuaje). Determinista por semilla.
 * - Dónde: sobre su propia línea de suelo, en un tramo libre (sin chocar con quien está a su misma profundidad,
 *   lejos de anclas y atrezo, y sin pasar nunca por delante del objetivo).
 * - Cómo: anda hacia un punto, se gira (fotograma de pie en 3/4), se para mirando al frente (sprite estático)
 *   y vuelve a arrancar. La velocidad sale de la zancada del modelo → los pies no patinan.
 * El bucle rAF escribe directamente en el DOM (sin renders de React por fotograma).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Placed } from './layout';
import { mulberry32 } from './traits';
import { cancelWalks, peekWalk, requestWalk, WALK_FRAME_H, type SpriteRes, type WalkSheet } from './gfx/engine';
import { LITE } from './Ground';

export interface WalkPlan { i: number; id: number; lo: number; hi: number; cx: number; seed: number }
interface Box { x: number; y: number; w: number; h: number }

const SHARE = 0.35;
const MAX_WALKERS = LITE ? 12 : 28;

/** Tramos libres de cada caminante (centro mínimo/máximo en coordenadas del mundo). */
export function planWalkers(items: Placed[], W: number, seed: number, obstacles: { body: Box; anchor: boolean }[], share = SHARE): WalkPlan[] {
  const h32 = (n: number) => { let x = (n ^ seed ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return (x ^ (x >>> 16)) >>> 0; };
  const target = items.find((p) => p.id === 0);
  const cand = items
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.id !== 0 && !p.anchorId && p.posture !== 'sitting_on' && !p.traits.tattoo && !p.traits.watch)
    .sort((a, b) => Number(b.p.walker) - Number(a.p.walker) || h32(a.p.id) - h32(b.p.id));
  const want = Math.min(MAX_WALKERS, Math.round(items.length * share));
  const out: WalkPlan[] = [];
  for (const { p, i } of cand) {
    if (out.length >= want) break;
    const b = p.y + p.h, cx = p.x + p.w / 2, w = p.w, h = p.h;
    const forb: [number, number][] = [];
    const vOver = (y0: number, y1: number) => y0 < b && y1 > b - h;
    for (const q of items) {
      if (q === p) continue;
      const qb = q.y + q.h;
      const walking = out.find((o) => o.i === items.indexOf(q));
      if (Math.abs(qb - b) < 0.3 * Math.max(h, q.h)) {
        // misma profundidad: no chocar (con su tramo entero si también camina)
        const l = walking ? walking.lo - q.w / 2 : q.x + q.w * 0.15, r = walking ? walking.hi + q.w / 2 : q.x + q.w * 0.85;
        forb.push([l - w * 0.42, r + w * 0.42]);
      } else if (q === target && b > qb && vOver(q.y, qb)) {
        forb.push([q.x - w * 0.5, q.x + q.w + w * 0.5]); // nunca por delante del objetivo
      }
    }
    for (const o of obstacles) {
      if (!vOver(o.body.y, o.body.y + o.body.h)) continue;
      const pad = o.anchor ? Math.max(w * 0.6, h * 0.55) : w * 0.5;
      forb.push([o.body.x - w / 2 - pad, o.body.x + o.body.w + w / 2 + pad]);
    }
    if (forb.some(([l, r]) => cx > l && cx < r)) continue;
    let lo = Math.max(40 + w / 2, cx - h * 2.4), hi = Math.min(W - 40 - w / 2, cx + h * 2.4);
    for (const [l, r] of forb) {
      if (r <= cx) lo = Math.max(lo, r);
      else if (l >= cx) hi = Math.min(hi, l);
    }
    if (hi - lo < h * 0.9) continue;
    out.push({ i, id: p.id, lo, hi, cx, seed: h32(p.id * 7 + 3) });
  }
  return out;
}

/** Resolución de la hoja de caminata: un escalón menos que el sprite estático (memoria; va en movimiento). */
export const walkRes = (r: SpriteRes): SpriteRes => (r === 'hi' ? 'std' : 'sm');

/** Pide (en segundo plano, tras los sprites) las hojas de caminata de los caminantes. */
export function useWalkSheets(plans: WalkPlan[], items: Placed[], res: SpriteRes[], enabled: boolean): Record<number, WalkSheet> {
  const [sheets, setSheets] = useState<Record<number, WalkSheet>>({});
  useEffect(() => {
    if (!enabled || !plans.length) { setSheets({}); return; }
    let live = true;
    const cur: Record<number, WalkSheet> = {};
    for (const pl of plans) {
      const p = items[pl.i] as Placed;
      const r = walkRes(res[pl.i] ?? 'std');
      const hit = peekWalk(p.traits, r);
      if (hit) cur[p.id] = hit;
    }
    setSheets({ ...cur });
    for (const pl of plans) {
      const p = items[pl.i] as Placed;
      if (cur[p.id]) continue;
      requestWalk(p.traits, walkRes(res[pl.i] ?? 'std')).then((w) => {
        if (!live) return;
        cur[p.id] = w;
        setSheets({ ...cur });
      }).catch(() => {});
    }
    return () => { live = false; cancelWalks(); };
  }, [plans, items, res, enabled]);
  return sheets;
}

type Mode = 'walk' | 'pause' | 'turn';
interface WState { pl: WalkPlan; el: HTMLElement | null; sheetEl: HTMLElement | null; stat: HTMLElement | null; x: number; dir: 1 | -1; mode: Mode; until: number; to: number; ph: number; rnd: () => number; next: Mode; frame: number; held: boolean }

/**
 * Bucle de animación de los caminantes. `root` = capa del mundo; `marks`/`hold` → quien está marcado o resaltado
 * se queda quieto mirando al frente. Expone en cada persona `data-walk`, `data-frame`, `data-wx` y `data-speed`.
 */
export function useWalkerLoop(root: React.RefObject<HTMLElement | null>, plans: WalkPlan[], items: Placed[], sheets: Record<number, WalkSheet>, hold: React.MutableRefObject<(id: number) => boolean>, enabled: boolean) {
  const states = useRef({ plans: null as WalkPlan[] | null, map: new Map<number, WState>() });
  const ready = useMemo(() => plans.filter((pl) => sheets[pl.id]), [plans, sheets]);
  useEffect(() => {
    if (!enabled || !ready.length) return;
    const rootEl = root.current;
    if (!rootEl) return;
    const now0 = performance.now();
    if (states.current.plans !== plans) { states.current.map.clear(); states.current.plans = plans; }
    const map = states.current.map;
    for (const pl of ready) {
      if (map.has(pl.id)) continue;
      const rnd = mulberry32(pl.seed);
      const startWalking = rnd() < 0.6;
      map.set(pl.id, {
        pl, el: null, sheetEl: null, stat: null, x: 0, dir: rnd() < 0.5 ? 1 : -1, mode: startWalking ? 'walk' : 'pause',
        until: now0 + (startWalking ? 0 : 400 + rnd() * 2600), to: 0, ph: rnd(), rnd, next: 'walk', frame: -2, held: false,
      });
      const s = map.get(pl.id) as WState;
      if (startWalking) s.to = pickTarget(s);
    }
    let raf = 0, last = now0;
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000); // tope: tras volver a la pestaña no da saltos
      last = now;
      for (const s of map.values()) {
        const sh = sheets[s.pl.id];
        if (!sh) continue;
        if (!s.el || !s.el.isConnected) {
          s.el = rootEl.querySelector(`[data-cid="${s.pl.id}"]`);
          s.sheetEl = s.el?.querySelector('[data-walk-sheet]') ?? null;
          s.stat = s.el?.querySelector('[data-walk-static]') ?? null;
          if (!s.el || !s.sheetEl) continue;
          s.frame = -2;
        }
        const p = items[s.pl.i] as Placed;
        const speed = (sh.stride / (sh.periodMs / 1000)) * Math.sin(sh.yaw) * (p.h / WALK_FRAME_H);
        const held = hold.current(s.pl.id);
        if (held && !s.held) { s.mode = 'pause'; s.until = Infinity; }
        if (!held && s.held) { s.mode = 'pause'; s.until = now + 800; }
        s.held = held;
        if (s.mode === 'walk') {
          const step = speed * dt * s.dir;
          const nx = s.x + step;
          s.ph = (s.ph + dt / (sh.periodMs / 1000)) % 1;
          if ((s.dir > 0 && s.pl.cx + nx >= s.to) || (s.dir < 0 && s.pl.cx + nx <= s.to)) {
            s.x = s.to - s.pl.cx;
            s.mode = 'turn'; s.next = 'pause'; s.until = now + 170;
          } else s.x = nx;
        } else if (now >= s.until) {
          if (s.mode === 'turn') {
            s.mode = s.next;
            s.until = s.mode === 'pause' ? now + 1200 + s.rnd() * 3600 : 0;
          } else if (s.mode === 'pause') {
            s.to = pickTarget(s);
            s.mode = 'turn'; s.next = 'walk'; s.until = now + 170;
          }
        }
        // fotograma: ciclo al andar, de pie en 3/4 al girarse, sprite estático al estar parado
        const fr = s.mode === 'walk' ? Math.floor(s.ph * sh.frames) % sh.frames : s.mode === 'turn' ? sh.frames : -1;
        (s.el as HTMLElement).style.transform = `translateX(${s.x.toFixed(1)}px)`;
        if (fr !== s.frame) {
          s.frame = fr;
          const el = s.el as HTMLElement, se = s.sheetEl as HTMLElement;
          el.dataset.frame = String(fr);
          el.dataset.mode = s.mode;
          if (fr < 0) { se.style.visibility = 'hidden'; if (s.stat) s.stat.style.visibility = ''; }
          else {
            se.style.visibility = '';
            se.style.backgroundPosition = `${((fr / sh.frames) * 100).toFixed(3)}% 0`;
            se.style.transform = s.dir < 0 ? 'scaleX(-1)' : '';
            if (s.stat) s.stat.style.visibility = 'hidden';
          }
        }
        (s.el as HTMLElement).dataset.wx = s.x.toFixed(1);
        (s.el as HTMLElement).dataset.speed = speed.toFixed(2);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, ready, root, items, sheets, hold, plans]);
}

function pickTarget(s: WState): number {
  const { lo, hi, cx } = s.pl;
  const cur = cx + s.x;
  const span = hi - lo;
  // hacia el lado con más sitio, a una distancia de 35–100 % del tramo disponible
  const roomR = hi - cur, roomL = cur - lo;
  const right = roomR > roomL ? s.rnd() < 0.8 : s.rnd() < 0.2;
  const room = right ? roomR : roomL;
  const d = Math.max(span * 0.2, room * (0.35 + s.rnd() * 0.65));
  const to = right ? Math.min(hi, cur + d) : Math.max(lo, cur - d);
  s.dir = to >= cur ? 1 : -1;
  return to;
}
