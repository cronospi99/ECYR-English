/* The paper: paints the strokes of an Ink on a canvas, only what is new. */
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { INK_COLORS, INK_H, INK_SIZES, INK_STAMPS, INK_W, inkSize, inkTool, type Ink, type Stroke } from '../game';

/** Paint bucket: fills the area around (x, y) that has the same colour, a little past the soft edge of the lines. */
function flood(cv: HTMLCanvasElement, g: CanvasRenderingContext2D, x: number, y: number, hex: string) {
  const W = cv.width, H = cv.height;
  const x0 = Math.min(W - 1, Math.max(0, Math.round(x))), y0 = Math.min(H - 1, Math.max(0, Math.round(y)));
  let img: ImageData;
  try { img = g.getImageData(0, 0, W, H); } catch { return; }
  const d = img.data, n = parseInt(hex.slice(1), 16), fr = (n >> 16) & 255, fg = (n >> 8) & 255, fb = n & 255;
  const o = (y0 * W + x0) * 4, tr = d[o]!, tg = d[o + 1]!, tb = d[o + 2]!;
  if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 12) return;
  const same = (i: number) => Math.abs(d[i]! - tr) + Math.abs(d[i + 1]! - tg) + Math.abs(d[i + 2]! - tb) <= 90;
  const seen = new Uint8Array(W * H);
  const stack = [x0, y0];
  while (stack.length) {
    const cy = stack.pop()!, cx = stack.pop()!;
    let l = cx;
    while (l >= 0 && !seen[cy * W + l] && same((cy * W + l) * 4)) l--;
    l++;
    let up = false, dn = false;
    for (let i = l; i < W && !seen[cy * W + i] && same((cy * W + i) * 4); i++) {
      const q = (cy * W + i) * 4;
      seen[cy * W + i] = 1;
      if (cy > 0) { const a = !seen[(cy - 1) * W + i] && same(q - W * 4); if (a && !up) stack.push(i, cy - 1); up = a; }
      if (cy < H - 1) { const a = !seen[(cy + 1) * W + i] && same(q + W * 4); if (a && !dn) stack.push(i, cy + 1); dn = a; }
    }
  }
  for (let i = 0; i < seen.length; i++) if (seen[i]) { d[i * 4] = fr; d[i * 4 + 1] = fg; d[i * 4 + 2] = fb; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}

/** Draws an Ink (white paper, 4:3) and keeps up with it stroke by stroke. */
export function InkCanvas({ ink, className, children }: { ink: Ink; className?: string; children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    let drawn = new Map<number, number>();
    let k = 1;
    const seg = (s: Stroke, from: number) => {
      const p = s.p;
      if (!p.length) return;
      const tool = inkTool(s.w);
      const size = INK_SIZES[inkSize(s.w)];
      if (tool === 'fill') { if (from === 0) flood(cv, g, p[0] * k, p[1] * k, INK_COLORS[s.c] ?? '#000'); return; }
      if (tool === 'solid') {
        g.fillStyle = INK_COLORS[s.c] ?? '#000';
        g.beginPath(); g.moveTo(p[0] * k, p[1] * k);
        for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * k, p[i + 1] * k);
        g.closePath(); g.fill();
        return;
      }
      if (tool === 'stamp') {
        if (from > 0) return;
        g.font = `${Math.round(size * 4.2 * k + 30 * k)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
        g.fillText(INK_STAMPS[s.c] ?? '⭐', p[0] * k, p[1] * k);
        return;
      }
      const lw = Math.max(1, size * k);
      g.strokeStyle = g.fillStyle = INK_COLORS[s.c];
      g.lineWidth = lw;
      if (tool === 'spray') {
        // Dots around every point. The scatter comes from the stroke id and the point index, so every screen paints the same dots.
        const r = lw * 1.3 + 6 * k;
        for (let i = from; i < p.length; i += 2) {
          let seed = (s.id * 9301 + i * 49297 + 233280) >>> 0;
          for (let n = 0; n < 9; n++) {
            seed = (seed * 1664525 + 1013904223) >>> 0; const a = (seed / 4294967296) * Math.PI * 2;
            seed = (seed * 1664525 + 1013904223) >>> 0; const d = Math.sqrt(seed / 4294967296) * r;
            g.fillRect(p[i] * k + Math.cos(a) * d, p[i + 1] * k + Math.sin(a) * d, Math.max(1, 1.6 * k), Math.max(1, 1.6 * k));
          }
        }
        return;
      }
      if (p.length === 2) {
        if (tool === 'rainbow') g.fillStyle = `hsl(${(s.id * 37) % 360} 92% 55%)`;
        g.beginPath(); g.arc(p[0] * k, p[1] * k, lw / 2, 0, Math.PI * 2); g.fill(); return;
      }
      const st = Math.max(0, from - 2);
      if (tool === 'rainbow') {
        for (let i = st + 2; i < p.length; i += 2) {
          g.strokeStyle = `hsl(${(s.id * 37 + i * 5) % 360} 92% 55%)`;
          g.beginPath(); g.moveTo(p[i - 2] * k, p[i - 1] * k); g.lineTo(p[i] * k, p[i + 1] * k); g.stroke();
        }
        return;
      }
      if (tool === 'brush') { g.lineWidth = lw * 1.5; g.shadowColor = INK_COLORS[s.c]; g.shadowBlur = lw * 0.9; }
      g.beginPath();
      g.moveTo(p[st] * k, p[st + 1] * k);
      for (let i = st + 2; i < p.length; i += 2) g.lineTo(p[i] * k, p[i + 1] * k);
      g.stroke();
      g.shadowBlur = 0;
    };
    const full = () => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cv.width, cv.height);
      drawn = new Map();
      for (const s of ink.strokes) { seg(s, 0); drawn.set(s.id, s.p.length); }
    };
    const inc = () => {
      for (let i = ink.strokes.length - 1; i >= 0; i--) {
        const s = ink.strokes[i];
        const d = drawn.get(s.id) ?? 0;
        if (d >= s.p.length) break;
        seg(s, d);
        drawn.set(s.id, s.p.length);
      }
    };
    const resize = () => {
      const w = cv.clientWidth || 1;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(w * dpr * (INK_H / INK_W));
      k = cv.width / INK_W;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      full();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    const off = ink.on((f) => (f ? full() : inc()));
    return () => { ro.disconnect(); off(); };
  }, [ink]);
  return (
    <div className={cn('relative aspect-[4/3] w-full overflow-hidden bg-white', className)}>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  );
}
