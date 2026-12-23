/* A drawing that "develops" on the screen: ink dots grow across the paper and turn into the real
   picture. The canvas is thrown away when it finishes; with reduced motion the picture just appears. */
import { useEffect, useRef, useState } from 'react';

export function HalftoneImage({ src, alt, play, className, ms = 1250 }: { src: string; alt: string; play: boolean; className?: string; ms?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(!play);
  useEffect(() => {
    if (!play) { setDone(true); return; }
    let raf = 0, dead = false;
    const img = new Image();
    img.onerror = () => setDone(true);
    img.onload = () => {
      const cv = ref.current; if (dead || !cv) return;
      const W = (cv.width = 720), H = (cv.height = Math.round((720 * img.height) / Math.max(1, img.width))), cell = 11;
      const cw = Math.ceil(W / cell), ch = Math.ceil(H / cell);
      const s = document.createElement('canvas'); s.width = cw; s.height = ch;
      const sg = s.getContext('2d', { willReadFrequently: true })!; sg.fillStyle = '#fff'; sg.fillRect(0, 0, cw, ch); sg.drawImage(img, 0, 0, cw, ch);
      const px = sg.getImageData(0, 0, cw, ch).data;
      const dots: { x: number; y: number; c: string; r: number; o: number }[] = [];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4, r = px[i]!, g = px[i + 1]!, b = px[i + 2]!, ink = 1 - (r + g + b) / 765, f = Math.min(3, 245 / Math.max(1, 255 - Math.min(r, g, b)));
        if (ink < 0.03) continue;
        const c = (v: number) => Math.max(0, 255 - (255 - v) * f) | 0; // undo the white mixed in by the averaging
        dots.push({ x: (x + 0.5) * cell, y: (y + 0.5) * cell, c: `rgb(${c(r)},${c(g)},${c(b)})`, r: cell * (0.3 + 0.42 * Math.sqrt(ink)), o: (x / cw) * 0.55 + (y / ch) * 0.2 + Math.random() * 0.08 });
      }
      const g = cv.getContext('2d')!, t0 = performance.now();
      const step = (now: number) => {
        const t = (now - t0) / ms;
        g.clearRect(0, 0, W, H);
        if (t >= 1.15) { setDone(true); return; }
        const reveal = Math.max(0, (t - 0.45) / 0.7); // the real strokes arrive behind the dots
        if (reveal > 0) { g.save(); g.beginPath(); g.rect(0, 0, W * reveal * 1.1, H); g.clip(); g.drawImage(img, 0, 0, W, H); g.restore(); }
        const edge = W * reveal * 1.1;
        for (const d of dots) {
          if (d.x < edge - 30) continue;
          const k = Math.min(1, Math.max(0, (t - d.o) / 0.2)); if (!k) continue;
          const q = d.r * (k < 0.7 ? (k / 0.7) * 1.25 : 1.25 - ((k - 0.7) / 0.3) * 0.25);
          g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, q, 0, 6.2832); g.fill();
        }
        if (reveal > 0 && edge < W) { g.fillStyle = '#ee6c2b'; g.fillRect(edge - 2, 0, 4, H); }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    img.src = src;
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, [src, play, ms]);
  return (
    <span className={`relative grid h-full w-full place-items-center ${className ?? ''}`}>
      <img src={src} alt={alt} className="h-full w-full object-contain" style={{ opacity: done ? 1 : 0 }} />
      {!done && <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full object-contain" />}
    </span>
  );
}
