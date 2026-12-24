/* The tutorial's camera over the game's own map, drawn by the game's painter (game/render). Each shot paints its
   stretch of the map once onto a canvas; afterwards only the canvas moves. */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Rect } from '../game/map';
import { mapOf } from '../game/maps';
import { drawVent, paintMap } from '../game/render/paint';
import { defaultSettings } from '../game/types';
import { K } from './art';

/** The map a new game starts on. */
export const MAP = mapOf(defaultSettings.map);

const pictures = new Map<string, HTMLCanvasElement>();
/** Frees the painted canvases (when the tutorial closes). */
export function releaseMapPictures() {
  pictures.forEach((cv) => { cv.width = 0; cv.height = 0; cv.remove(); });
  pictures.clear();
}
function picture(r: Rect, k: number) {
  const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)},${k.toFixed(2)}`;
  let cv = pictures.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = Math.ceil(r.w * k);
    cv.height = Math.ceil(r.h * k);
    cv.style.cssText = 'display:block;width:100%;height:100%';
    const c = cv.getContext('2d')!;
    c.scale(k, k);
    c.translate(-r.x, -r.y);
    paintMap(c, MAP, r, { names: false });
    pictures.set(key, cv);
  }
  return cv;
}

export interface View { x: number; y: number; w: number; h: number }

/** A window on the map: `view` in scene pixels, looking at (cx, cy) with `vw` world units across. `region` is
    everything the camera will see during the shot (the same object on every frame). The children are SVG in world units. */
export function MapShot({ view, cx, cy, vw, region, children, dark = 0, light }: { view: View; cx: number; cy: number; vw: number; region?: Rect; children?: ReactNode; dark?: number; light?: { x: number; y: number } }) {
  const z = view.w / vw, vh = view.h / z;
  const r = region ?? { x: cx - vw / 2 - 10, y: cy - vh / 2 - 10, w: vw + 20, h: vh + 20 };
  const holder = useRef<HTMLDivElement>(null);
  /* sharp enough for this screen, without huge canvases */
  const q = Math.min(1.25, Math.max(0.6, (Math.min(window.innerWidth, window.innerHeight * 1.6) * Math.min(2, window.devicePixelRatio || 1)) / (view.w > 700 ? 1600 : 720)));
  useLayoutEffect(() => {
    holder.current?.replaceChildren(picture(r, z * q));
  }, [r.x, r.y, r.w, r.h, z, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const bx = cx - vw / 2, by = cy - vh / 2;
  return (
    <div className="absolute overflow-hidden" data-testid="tutorial-map" style={{ left: view.x, top: view.y, width: view.w, height: view.h, border: `5px solid ${K}`, borderRadius: 16, boxSizing: 'border-box', background: '#141a1d', boxShadow: `0 10px 0 ${K}` }}>
      {/* inside the frame's 5px border */}
      <div className="absolute" style={{ left: -5, top: -5, width: view.w, height: view.h }}>
        <div ref={holder} className="absolute top-0 left-0" style={{ width: r.w * z, height: r.h * z, transform: `translate3d(${(r.x - bx) * z}px, ${(r.y - by) * z}px, 0)` }} />
        <svg className="absolute inset-0" viewBox={`${bx} ${by} ${vw} ${vh}`} width="100%" height="100%">
          {children}
          {dark > 0 && light && (
            <>
              <defs>
                <radialGradient id="tu-imp-lamp" gradientUnits="userSpaceOnUse" cx={light.x} cy={light.y} r={vw * 0.3}>
                  <stop offset="0.45" stopColor="#03060a" stopOpacity="0" />
                  <stop offset="1" stopColor="#03060a" stopOpacity="0.95" />
                </radialGradient>
              </defs>
              <rect x={cx - vw} y={cy - vh} width={vw * 2} height={vh * 2} fill="url(#tu-imp-lamp)" opacity={dark} />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

const VENT = 140;
/** A vent of the map with its lid open by `open` (0–1), inside a MapShot. */
export function OpenVent({ x, y, open }: { x: number; y: number; open: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, VENT * 2, VENT * 2);
    c.setTransform(2, 0, 0, 2, VENT, VENT);
    if (open > 0.01) drawVent(c, 0, 0, open);
  }, [open]);
  return (
    <foreignObject x={x - VENT / 2} y={y - VENT / 2} width={VENT} height={VENT}>
      <canvas ref={ref} width={VENT * 2} height={VENT * 2} style={{ display: 'block', width: VENT, height: VENT }} />
    </foreignObject>
  );
}
