/* The sky behind every screen, on ONE 2D canvas. The costly part (gradient + halftone shading) is
   baked once per size; each frame only blits it and draws what moves: drifting stars and a ribbon of
   dotted comic-book energy (dawn, deep), slow studio rays (stage) or broadcast rings (signal). Loops at
   30 fps, 20 on phones (home only), and paints a single still frame while people write or draw (lab,
   studio), with reduced motion, or in a hidden tab. */
export type SkyMode = 'dawn' | 'deep' | 'lab' | 'stage' | 'signal' | 'studio';

interface Star { x: number; y: number; r: number; v: number }
interface Dot { u: number; off: number; r: number; ph: number }

const rnd = (seed: number) => { let a = seed; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; };

/** Dots whose size follows `f(x,y)` (0–1): the printed shading of old comics. */
export function halftone(g: CanvasRenderingContext2D, w: number, h: number, cell: number, color: string, f: (x: number, y: number) => number) {
  g.fillStyle = color; g.beginPath();
  for (let j = 0, y = 0; y < h + cell; y += cell * 0.866, j++) {
    for (let x = j % 2 ? cell / 2 : 0; x < w + cell; x += cell) {
      const r = Math.min(1, f(x / w, y / h)) * cell * 0.56;
      if (r > 0.45) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); }
    }
  }
  g.fill();
}

export class Cosmos {
  private g: CanvasRenderingContext2D;
  private base = document.createElement('canvas');
  private w = 0; private h = 0;
  private mode: SkyMode = 'dawn';
  private stars: Star[] = [];
  private dots: Dot[] = [];
  private raf = 0; private last = 0; private t = 0;
  private ro: ResizeObserver;
  private cv: HTMLCanvasElement;
  private calm: boolean;
  frames = 0;

  constructor(cv: HTMLCanvasElement, calm: boolean) {
    this.cv = cv; this.calm = calm;
    this.g = cv.getContext('2d', { alpha: false })!;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(cv);
    document.addEventListener('visibilitychange', this.wake);
    this.resize();
  }
  private get lite() { return Math.min(innerWidth, innerHeight) < 600; }
  private get still() { return this.mode === 'lab' || this.mode === 'studio'; }
  private get fps() { return this.calm || this.still ? 0 : this.lite ? (this.mode === 'dawn' || this.mode === 'stage' ? 20 : 0) : 30; }

  setMode(m: SkyMode) { if (m === this.mode) return; this.mode = m; this.bake(); this.wake(); }
  dispose() { cancelAnimationFrame(this.raf); this.raf = 0; this.ro.disconnect(); document.removeEventListener('visibilitychange', this.wake); this.base.width = this.base.height = this.cv.width = this.cv.height = 0; }

  private resize() {
    const k = this.lite ? 1.5 : 1; // soft shapes: no need for more pixels on a projector
    const w = Math.round(this.cv.clientWidth * k), h = Math.round(this.cv.clientHeight * k);
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = this.cv.width = w; this.h = this.cv.height = h;
    const r = rnd(77), n = this.lite ? 70 : 190;
    this.stars = Array.from({ length: n }, () => { const d = r(); return { x: r() * w, y: r() * h, r: 0.6 + d * d * 2.1, v: 2 + d * 9 }; });
    const q = rnd(4242);
    this.dots = Array.from({ length: this.lite ? 84 : 230 }, () => { const side = q() < 0.5 ? -1 : 1, k = q(); return { u: q(), off: side * (0.72 + k * k * 1.15), r: (1 - k * 0.8) * (0.5 + q() * 1.05), ph: q() * 6.28 }; });
    this.bake(); this.wake();
  }

  private bake() {
    const { w, h, mode } = this; if (!w) return;
    const b = this.base; b.width = w; b.height = h;
    const g = b.getContext('2d')!;
    const cell = Math.max(9, Math.min(w, h) / 78);
    if (mode === 'dawn') {
      const s = g.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, '#071f31'); s.addColorStop(0.26, '#0e3a54'); s.addColorStop(0.52, '#19688a'); s.addColorStop(0.74, '#5fb2c8'); s.addColorStop(0.9, '#f0dfbd'); s.addColorStop(1, '#f3c795');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
      halftone(g, w, h, cell, 'rgba(244,233,211,.30)', (x, y) => Math.max(0, (y - 0.42) * 1.7 - Math.abs(x - 0.62) * 0.5));
      halftone(g, w, h, cell * 1.25, 'rgba(6,28,44,.42)', (x, y) => Math.max(0, 0.72 - y * 2.6 - x * 0.35));
    } else if (mode === 'deep') {
      const s = g.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.hypot(w, h) * 0.6);
      s.addColorStop(0, '#175f7d'); s.addColorStop(0.42, '#0f4159'); s.addColorStop(1, '#061c2c');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
      halftone(g, w, h, cell, 'rgba(79,169,196,.26)', (x, y) => { const d = Math.abs(Math.hypot((x - 0.5) * 1.15, y - 0.45) - 0.46); return Math.max(0, 0.62 - d * 5); });
      halftone(g, w, h, cell * 1.2, 'rgba(4,16,26,.55)', (x, y) => Math.max(0, Math.hypot((x - 0.5) * 1.05, y - 0.42) * 1.9 - 0.92));
    } else if (mode === 'stage' || mode === 'signal' || mode === 'studio') {
      this.bakeStudio(g, cell);
    } else {
      const s = g.createLinearGradient(0, 0, w * 0.3, h);
      s.addColorStop(0, '#0d3a52'); s.addColorStop(1, '#0b2a3f');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
      halftone(g, w, h, cell * 1.15, 'rgba(79,169,196,.20)', (x, y) => Math.max(0, x * 0.75 + (0.45 - y) * 0.8 - 0.32));
      halftone(g, w, h, cell * 1.15, 'rgba(4,16,26,.45)', (x, y) => Math.max(0, y * 0.9 - x * 0.7 - 0.28));
      // boomerang and orbits, like a wall panel
      g.strokeStyle = 'rgba(207,233,236,.09)'; g.lineWidth = Math.max(2, w / 700);
      for (const r of [0.34, 0.42, 0.5]) { g.beginPath(); g.ellipse(w * 0.92, h * 0.16, w * r, w * r * 0.34, -0.42, 0, 6.2832); g.stroke(); }
    }
  }

  /** Where the studio light comes from (the TV set on the cover, the middle elsewhere). */
  private get focus(): [number, number] { const { w, h } = this; return this.mode === 'stage' ? (h > w ? [w * 0.5, h * 0.4] : [w * 0.71, h * 0.43]) : [w * 0.5, h * 0.44]; }
  private bakeStudio(g: CanvasRenderingContext2D, cell: number) {
    const { w, h, mode } = this, [fx, fy] = this.focus, far = Math.hypot(w, h) * (mode === 'stage' ? 0.78 : 0.62);
    const s = g.createRadialGradient(fx, fy, 0, fx, fy, far);
    if (mode === 'stage') { s.addColorStop(0, '#3a93a3'); s.addColorStop(0.3, '#1b6a80'); s.addColorStop(0.62, '#0f4559'); s.addColorStop(1, '#08202f'); }
    else if (mode === 'signal') { s.addColorStop(0, '#1b6a7c'); s.addColorStop(0.45, '#104658'); s.addColorStop(1, '#071f2c'); }
    else { s.addColorStop(0, '#12495b'); s.addColorStop(1, '#0a2836'); }
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    if (mode === 'studio') this.rays(g, 0.1, 'rgba(207,233,236,.035)');
    halftone(g, w, h, cell * 1.2, 'rgba(4,18,28,.5)', (x, y) => Math.max(0, Math.hypot((x - fx / w) * 1.05, y - fy / h) * 1.7 - (mode === 'stage' ? 0.86 : 0.74)));
  }
  /** Alternate rays from the focus, like the opening card of an old TV show. */
  private rays(g: CanvasRenderingContext2D, turn: number, color: string) {
    const [fx, fy] = this.focus, R = Math.hypot(this.w, this.h), N = 18;
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < N; i++) { const a = turn + (i / N) * 6.2832, b = a + 3.1416 / N; g.moveTo(fx, fy); g.lineTo(fx + Math.cos(a) * R, fy + Math.sin(a) * R); g.lineTo(fx + Math.cos(b) * R, fy + Math.sin(b) * R); }
    g.fill();
  }
  /** Broadcast rings made of beads that leave the focus and fade. */
  private rings(g: CanvasRenderingContext2D, color: string, alpha: number) {
    const { w, h, t } = this, [fx, fy] = this.focus, N = 6, R = Math.hypot(w, h) * 0.56, m = Math.min(w, h);
    g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const u = ((i + t * 0.16) % N) / N, r = m * 0.12 + u * R, d = m * 0.017 * (1 - u * 0.55);
      g.globalAlpha = alpha * Math.min(1, u * 5) * (1 - u) ** 1.2; g.lineWidth = d;
      g.setLineDash([0.01, (6.2832 * r) / Math.round((6.2832 * r) / (d * 2.1))]);
      g.beginPath(); g.arc(fx, fy, r, 0, 6.2832); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }

  private wake = () => {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (document.hidden || !this.w) return;
    this.draw();
    if (this.fps) { this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  };
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = now - this.last;
    if (dt < 1000 / this.fps - 3) return;
    this.last = now; this.t += Math.min(dt, 100) / 1000;
    this.draw();
  };

  private draw() {
    const { g, w, h, t, mode } = this;
    this.frames++;
    g.drawImage(this.base, 0, 0);
    if (this.still) return;
    if (mode === 'stage') { this.rays(g, t * 0.035, 'rgba(244,233,211,.085)'); return; }
    if (mode === 'signal') { this.rings(g, '#8fcbd8', 0.42); return; }
    const k = Math.min(w, h) / 1000 + 0.45, low = mode === 'dawn' ? 0.5 : 1;
    g.fillStyle = '#f4e9d3';
    for (const s of this.stars) {
      const y = s.y * low, x = (((s.x - t * s.v) % w) + w) % w, fade = mode === 'dawn' ? 1 - s.y / h : 1;
      g.globalAlpha = Math.max(0.05, (0.35 + 0.55 * Math.abs(Math.sin(t * 0.5 + s.x))) * fade);
      g.fillRect(x, y, s.r * k, s.r * k);
    }
    g.globalAlpha = 1;
    // comic-book energy: a bright ribbon whose edges are eaten by clusters of dark beads
    const dawn = mode === 'dawn', R = Math.min(w, h) * 0.024;
    const H = Math.min(h, w * 0.8), tall = h > w;
    const mid = (u: number) => h * (dawn ? (tall ? 0.19 - 0.15 * u : 0.3 - 0.26 * u) : 0.12 + 0.72 * u) + Math.sin(u * 6.5 + t * 0.1) * H * 0.06;
    const half = (u: number) => H * (0.012 + 0.052 * Math.sin(u * Math.PI) ** 1.4) * (1 + 0.16 * Math.sin(u * 21 + t * 0.35));
    const N = 40, ribbon = (k: number) => {
      g.beginPath();
      for (let i = 0; i <= N; i++) { const u = i / N; g.lineTo((u * 1.1 - 0.05) * w, mid(u) - half(u) * k); }
      for (let i = N; i >= 0; i--) { const u = i / N; g.lineTo((u * 1.1 - 0.05) * w, mid(u) + half(u) * k); }
      g.fill();
    };
    g.fillStyle = dawn ? 'rgba(47,134,166,.55)' : 'rgba(47,134,166,.40)'; ribbon(1.55);
    g.fillStyle = dawn ? 'rgba(143,203,216,.62)' : 'rgba(95,178,200,.42)'; ribbon(1);
    g.fillStyle = dawn ? 'rgba(244,233,211,.60)' : 'rgba(207,233,236,.34)'; ribbon(0.36);
    g.fillStyle = dawn ? '#0b3049' : '#0c3347'; g.beginPath();
    for (const d of this.dots) {
      const u = (d.u + t * 0.005) % 1, e = half(u), x = (u * 1.1 - 0.05) * w, y = mid(u) + d.off * e * 1.12;
      const r = R * d.r * (0.85 + 0.15 * Math.sin(t * 1.3 + d.ph)) * (0.3 + 0.7 * Math.sin(u * Math.PI));
      g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
    }
    g.fill();
  }
}
