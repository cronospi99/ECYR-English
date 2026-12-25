/* Short full-screen effects over the game: the aperture that opens between stages and the atomic
   confetti. A canvas exists only while something is playing, never takes clicks, and the new screen is
   already mounted (and running) underneath, so no playing time is spent on it. */
export type Wipe = 'iris' | 'star' | 'tube';

let host: HTMLElement | null = null;
let cv: HTMLCanvasElement | null = null;
let raf = 0;
let calm = false;
type Fx = (g: CanvasRenderingContext2D, w: number, h: number, now: number) => boolean;
let list: { fx: Fx; wipe?: boolean }[] = [];

export function mountOverlay(el: HTMLElement, isCalm: boolean) { host = el; calm = isCalm; return () => { if (host === el) { host = null; stop(); } }; }
function stop() { cancelAnimationFrame(raf); raf = 0; list = []; if (cv) { cv.width = cv.height = 0; cv.remove(); } cv = null; }
export const overlayBusy = () => !!cv;

function run() {
  if (!host) return;
  if (!cv) {
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    cv.width = host.clientWidth; cv.height = host.clientHeight;
    host.appendChild(cv);
  }
  const g = cv.getContext('2d')!;
  const frame = (now: number) => {
    if (!cv) return;
    g.clearRect(0, 0, cv.width, cv.height);
    list = list.filter((x) => x.fx(g, cv!.width, cv!.height, now));
    if (list.length) raf = requestAnimationFrame(frame); else stop();
  };
  cancelAnimationFrame(raf);
  frame(performance.now());
}

/** Distance (0 at the middle, 1 at the farthest corner) that decides the order in which the screen opens. */
const metric: Record<Wipe, (x: number, y: number, a: number) => number> = {
  iris: (x, y) => Math.hypot(x, y),
  star: (x, y, a) => Math.hypot(x, y) * (0.8 + 0.2 * Math.cos(8 * a)) * 1.06,
  tube: (x, y) => Math.max(Math.abs(y) * 1.7, Math.hypot(x * 0.62, y)),
};

export function wipe(kind: Wipe = 'iris', ms = 760) {
  if (calm || !host || document.hidden) return;
  const W = host.clientWidth, H = host.clientHeight, cell = Math.max(17, Math.min(W, H) / 27), D = Math.hypot(W, H) / 2, band = 0.3;
  const pts: [number, number, number][] = [];
  for (let j = 0, y = 0; y < H + cell; y += cell * 0.866, j++) for (let x = j % 2 ? cell / 2 : 0; x < W + cell; x += cell) {
    const dx = (x - W / 2) / D, dy = (y - H / 2) / D;
    pts.push([x, y, metric[kind](dx, dy, Math.atan2(dy, dx))]);
  }
  const rays = Array.from({ length: 46 }, (_, i) => ({ a: (i / 46) * 6.2832 + Math.random() * 0.1, l: 0.1 + Math.random() * 0.35, s: Math.random(), w: 1 + Math.random() * 3 }));
  const t0 = performance.now();
  list = list.filter((x) => !x.wipe);
  list.push({
    wipe: true,
    fx: (g, w, h, now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      if (t >= 1) return false;
      const open = (0.6 * (1 - (1 - t) ** 2.2) + 0.4 * (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)) * (1.24 + band) - 0.04; // the middle clears first and fast
      const layer = (color: string, lead: number) => {
        g.fillStyle = color; g.beginPath();
        for (const [x, y, m] of pts) {
          const f = (m - open + lead) / band;
          if (f <= 0) continue;
          const r = cell * 0.7 * Math.min(1, f);
          g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
        }
        g.fill();
      };
      layer('#f4e9d3', 0.17); layer('#ee6c2b', 0.1); layer('#0b2a3f', 0);
      g.save(); g.translate(w / 2, h / 2); g.lineCap = 'round';
      for (const r of rays) {
        const p = ((r.s + t * 1.7) % 1) ** 2 * 1.2, a = Math.max(p, open + band);
        if (a > 1.2) continue;
        g.strokeStyle = r.s > 0.75 ? '#ee6c2b' : r.s > 0.4 ? '#4fa9c4' : '#f4e9d3'; g.lineWidth = r.w * (0.6 + p);
        g.beginPath(); g.moveTo(Math.cos(r.a) * a * D, Math.sin(r.a) * a * D); g.lineTo(Math.cos(r.a) * (a + r.l * p) * D, Math.sin(r.a) * (a + r.l * p) * D); g.stroke();
      }
      g.restore();
      return true;
    },
  });
  run();
}

/** Atomic confetti: stars, boomerangs, rings and beads thrown from two points. */
export function confetti() {
  if (calm || !host || document.hidden) return;
  const W = host.clientWidth, H = host.clientHeight, n = W < 700 ? 46 : 120, C = ['#ee6c2b', '#f4e9d3', '#d9a441', '#4fa9c4', '#b63a1e'];
  const ps = Array.from({ length: n }, (_, i) => {
    const left = i % 2 === 0, a = left ? -1.15 + Math.random() * 0.7 : -2.69 + Math.random() * 0.7, v = (0.75 + Math.random() * 0.75) * H * 1.35;
    return { x: left ? -10 : W + 10, y: H * 0.72, vx: Math.cos(a) * v * Math.min(1.25, W / H), vy: Math.sin(a) * v, r: (0.6 + Math.random()) * Math.max(8, Math.min(W, H) / 74), c: C[i % 5]!, k: i % 4, q: Math.random() * 6, w: (Math.random() - 0.5) * 9, d: Math.random() * 0.18 };
  });
  const t0 = performance.now(), G = H * 1.25;
  list.push({
    fx: (g, _w, h, now) => {
      const T = (now - t0) / 1000; let alive = false;
      for (const p of ps) {
        const t = T - p.d; if (t < 0) { alive = true; continue; }
        const drag = (1 - Math.exp(-1.5 * t)) / 1.5, x = p.x + p.vx * drag, y = p.y + p.vy * drag + G * 0.5 * t * t * 0.55;
        if (y > h + 40) continue; alive = true;
        g.save(); g.translate(x, y); g.rotate(p.q + p.w * t); g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 4 + p.q))); g.fillStyle = g.strokeStyle = p.c;
        const r = p.r; g.beginPath();
        if (p.k === 0) { for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 0.22 : i % 4 ? r * 0.8 : r * 1.5, b = (i / 16) * 6.2832; g.lineTo(Math.cos(b) * q, Math.sin(b) * q); } g.fill(); }
        else if (p.k === 1) { g.moveTo(-r * 1.2, r * 0.6); g.quadraticCurveTo(0, -r * 1.5, r * 1.2, r * 0.6); g.quadraticCurveTo(0, -r * 0.2, -r * 1.2, r * 0.6); g.fill(); }
        else if (p.k === 2) { g.lineWidth = r * 0.34; g.arc(0, 0, r * 0.75, 0, 6.2832); g.stroke(); }
        else { g.arc(0, 0, r * 0.55, 0, 6.2832); g.fill(); }
        g.restore();
      }
      return alive && T < 5;
    },
  });
  run();
}
