/**
 * "Where Is It?" 3D — utilidades ligeras que SÍ van en el bundle de la página (sin three.js): ¿se puede usar 3D?,
 * móvil / iOS, movimiento reducido, y el registro de miniaturas 3D de los objetos (las genera el motor perezoso).
 */
export const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
export const isIOS = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
/** Debug / captures: `?wiifx=off` draws without the occlusion pass, `lite` forces the 'medium' tier (see also `?wiiq=` in quality.ts). */
export const fxParam = (): string | null => {
  try { return typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('wiifx'); } catch { return null; }
};
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let can: boolean | null = null;
/** WebGPU, or at least WebGL2 for the WebGPURenderer fallback backend. `?wii3d=0` forces the 2D scene. */
export function can3D(): boolean {
  if (can !== null) return can;
  if (typeof window === 'undefined' || typeof document === 'undefined') return (can = false);
  try {
    if (new URLSearchParams(window.location.search).get('wii3d') === '0') return (can = false);
  } catch { /* ignore */ }
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (gl) {
      (gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null)?.loseContext();
      return (can = true);
    }
  } catch { /* ignore */ }
  return (can = 'gpu' in navigator);
}
/** After a failed start the page keeps the 2D scene for the rest of the session. */
export const disable3D = () => { can = false; warm = false; };
let warm = false;
/** True once a 3D frame has been shown: later scenes start hidden-2D to avoid flashing the 2D picture. */
export const is3DWarm = () => warm && can !== false;
export const set3DWarm = (v: boolean) => { warm = v; };

// --- 3D thumbnails of the loose objects (tray, drag ghost) ------------------------------------------
const thumbs = new Map<string, string>();
const subs = new Set<() => void>();
export const thumbKey = (o: { id: string; word: string }) => `${o.id}|${o.word}`;
export const getThumb = (o: { id: string; word: string }) => thumbs.get(thumbKey(o));
export function putThumb(key: string, url: string) { thumbs.set(key, url); subs.forEach((f) => f()); }
export function onThumbs(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
