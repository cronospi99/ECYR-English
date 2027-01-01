/* Frame counter for whoever tests on a real device: `?fps=1` or Settings. */
import { useEffect, useRef, type RefObject } from 'react';
import { t } from '@/lib/gameLang';
import type { SceneController } from '../view';

export default function Fps({ scene, quality, kind }: { scene: RefObject<SceneController | null>; quality: string; kind: string }) {
  const out = useRef<HTMLPreElement>(null);
  const latest = useRef({ quality, kind });
  useEffect(() => { latest.current = { quality, kind }; });
  useEffect(() => {
    let raf = 0, last = performance.now(), since = last, frames = 0;
    const seconds: number[] = []; // frames per second, the last half minute
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last > 1000) { since = now; frames = 0; } // back from a pause or a hidden tab
      else frames++;
      last = now;
      if (now - since < 1000) return;
      seconds.push((frames * 1000) / (now - since));
      if (seconds.length > 30) seconds.shift();
      since = now;
      frames = 0;
      const mean = seconds.reduce((a, b) => a + b, 0) / seconds.length;
      const s = scene.current?.stats?.();
      const canvas = document.querySelector<HTMLCanvasElement>('.cnd-canvas canvas');
      const size = s?.size ?? (canvas ? [canvas.width, canvas.height] : [0, 0]);
      if (out.current) out.current.textContent = `${seconds[seconds.length - 1].toFixed(0)} fps · ${t('avg', 'media')} ${mean.toFixed(0)} · min ${Math.min(...seconds).toFixed(0)}
${latest.current.kind} · ${s?.tier ?? latest.current.quality} · ${size[0]}×${size[1]}${s ? ` · ${s.calls} calls · ${Math.round(s.triangles / 1000)}k tri` : ''}`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scene]);
  return <pre ref={out} className="cnd-fps" aria-hidden>… fps</pre>;
}
