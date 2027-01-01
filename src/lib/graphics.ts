/* What this browser can draw, and a second chance for a 3D scene that did not start.
   A page cannot turn the browser's graphics acceleration on: when it is off, the games fall back to their simple drawing
   and <GraphicsNotice> tells the person which switch to look for. */
import { useCallback, useEffect, useRef, useState } from 'react';

/** 'ok' · 'software': the processor draws instead of the graphics card · 'none': no WebGL at all. */
export type Graphics = 'ok' | 'software' | 'none';
const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|software/i;

export function readGraphics(): Graphics {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers keep only a few contexts alive
    return SOFTWARE.test(name) ? 'software' : 'ok';
  } catch { return 'none'; }
}

/**
 * A 3D scene that fails to start, or loses the graphics card, is built again a few times (0.7 s, 1.4 s, 2.1 s) once the
 * page is visible. Put `boot` in the dependencies of the effect that builds it; `again()` is false when there are no
 * tries left.
 */
export function useRetry3d(max = 3) {
  const [boot, setBoot] = useState(0);
  const tries = useRef(0), stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const again = useCallback(() => {
    if (tries.current >= max) return false;
    stop.current?.();
    const go = () => { if (document.hidden) return; stop.current?.(); setBoot((n) => n + 1); };
    const id = setTimeout(() => { document.addEventListener('visibilitychange', go); go(); }, 700 * ++tries.current);
    stop.current = () => { clearTimeout(id); document.removeEventListener('visibilitychange', go); stop.current = null; };
    return true;
  }, [max]);
  return { boot, again };
}
