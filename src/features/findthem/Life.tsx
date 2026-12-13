/**
 * Capas de "vida" de Find Them! (ver lifeSim.ts): dos lienzos del tamaño de la pantalla que viven dentro del mundo
 * transformado (uno detrás de la gente y otro delante), así se dibujan nítidos con cualquier zoom sin crear un
 * lienzo gigante del tamaño del mundo. Bucle con paso fijo; en equipos modestos dibuja a 30 fps; se pausa con la
 * pestaña oculta. Sin movimiento reducido ni fondo 3D no se monta.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Placed } from './layout';
import type { SceneId } from './sceneList';
import { DT, LifeSim } from './lifeSim';

export interface LifeView { x: number; y: number; k: number; w: number; h: number }

export function useLife(enabled: boolean, scene: SceneId, W: number, H: number, items: Placed[], lite: boolean) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const sim = useMemo(() => (enabled && items.length ? new LifeSim(scene, W, H, items, { lite }) : null), [enabled, scene, W, H, items, lite]);
  const view = useRef<LifeView>({ x: 0, y: 0, k: 1, w: 0, h: 0 });
  const dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, lite ? 1.5 : 2);

  const place = useCallback(() => {
    const v = view.current;
    if (!v.w || !v.h) return;
    for (const c of [back.current, front.current]) {
      if (!c) continue;
      const pw = Math.round(v.w * dpr), ph = Math.round(v.h * dpr);
      if (c.width !== pw) c.width = pw;
      if (c.height !== ph) c.height = ph;
      c.style.left = `${-v.x / v.k}px`;
      c.style.top = `${-v.y / v.k}px`;
      c.style.width = `${v.w / v.k}px`;
      c.style.height = `${v.h / v.k}px`;
    }
  }, [dpr]);

  const setView = useCallback((x: number, y: number, k: number, w: number, h: number) => {
    view.current = { x, y, k, w, h };
    place();
  }, [place]);

  useEffect(() => {
    if (!sim) return;
    place();
    let raf = 0, last = performance.now(), acc = 0, drawAcc = 0;
    const frame = lite ? 1 / 30 : 0;
    const draw = () => {
      const v = view.current;
      for (const [c, f] of [[back.current, 'b'], [front.current, 'f']] as const) {
        const ctx = c?.getContext('2d');
        if (!c || !ctx) continue;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * v.x, dpr * v.y);
        if (f === 'b') sim.drawBack(ctx); else sim.drawFront(ctx);
      }
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      acc += dt; drawAcc += dt;
      let n = 0;
      while (acc >= DT && n < 6) { sim.step(DT); acc -= DT; n++; }
      if (n === 6) acc = 0;
      if (drawAcc >= frame) { drawAcc = 0; draw(); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sim, place, lite, dpr]);

  return { sim, back, front, setView };
}

const CANVAS: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none' };

export function LifeCanvas({ cref, testId }: { cref: React.RefObject<HTMLCanvasElement | null>; testId: string }) {
  return <canvas ref={cref} data-testid={testId} aria-hidden="true" style={CANVAS} />;
}
