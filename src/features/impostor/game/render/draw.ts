/* Small canvas helpers shared by the map painter, the furniture and the characters. */
export const K = "#0e1113";
export type Ctx = CanvasRenderingContext2D;

/* tests replace the factory: the painter also runs in Node */
let factory = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
export const setCanvasFactory = (f: typeof factory) => { factory = f; };
export const makeCanvas = (w: number, h: number) => factory(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

const hex = (h: string) => { const c = h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h; const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/* f < 1 darker, f > 1 lighter */
export function shade(c: string, f: number) {
  const v = hex(c).map((x) => Math.round(f <= 1 ? x * f : x + (255 - x) * (f - 1)));
  return `rgb(${v[0]},${v[1]},${v[2]})`;
}
export function mix(a: string, b: string, t: number) {
  const A = hex(a), B = hex(b);
  return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, "0")).join("");
}
export const alpha = (c: string, a: number) => { const v = hex(c); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };

/* repeatable noise, so the same map always looks the same */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function rr(c: Ctx, x: number, y: number, w: number, h: number, r = 4) {
  const q = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + q, y); c.lineTo(x + w - q, y); c.quadraticCurveTo(x + w, y, x + w, y + q);
  c.lineTo(x + w, y + h - q); c.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  c.lineTo(x + q, y + h); c.quadraticCurveTo(x, y + h, x, y + h - q);
  c.lineTo(x, y + q); c.quadraticCurveTo(x, y, x + q, y); c.closePath();
}
export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, line = 3, stroke = K) {
  rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); }
}
export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, line = 3, stroke = K) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); }
}
export function line(c: Ctx, pts: number[], w = 2, stroke = K) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = w; c.strokeStyle = stroke; c.stroke();
}
export function vgrad(c: Ctx, y0: number, y1: number, a: string, b: string) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
export function hgrad(c: Ctx, x0: number, x1: number, a: string, b: string) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

export const DISPLAY = "'Archivo Black','Arial Black',Arial,sans-serif";
export const MONO = "'Space Mono',monospace";
export function label(c: Ctx, text: string, x: number, y: number, size: number, fill: string, opts: { font?: string; stroke?: string; sw?: number; align?: CanvasTextAlign; weight?: number } = {}) {
  c.font = `${opts.weight ?? (opts.font === MONO ? 700 : 400)} ${size}px ${opts.font ?? DISPLAY}`;
  c.textAlign = opts.align ?? "center"; c.textBaseline = "alphabetic";
  if (opts.stroke) { c.lineJoin = "round"; c.lineWidth = opts.sw ?? 5; c.strokeStyle = opts.stroke; c.strokeText(text, x, y); }
  c.fillStyle = fill; c.fillText(text, x, y);
}

/* a solid piece seen from above and in front: soft ground shadow, front face, top face */
export function solid(c: Ctx, x: number, y: number, w: number, h: number, z: number, top: string, front: string, r = 5) {
  c.fillStyle = "rgba(8,10,14,0.28)"; rr(c, x - 3, y + 6, w + 12, h + 5, r + 4); c.fill();
  box(c, x, y + h - z - 4, w, z + 4, r, vgrad(c, y + h - z, y + h, front.startsWith("#") ? shade(front, 1.06) : front, front.startsWith("#") ? shade(front, 0.72) : front));
  box(c, x, y - z, w, h, r, top.startsWith("#") ? vgrad(c, y - z, y - z + h, shade(top, 1.12), shade(top, 0.96)) : top);
  /* light catching the top edge */
  c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,0.28)"; c.beginPath(); c.moveTo(x + r + 2, y - z + 3.5); c.lineTo(x + w - r - 2, y - z + 3.5); c.stroke();
}
