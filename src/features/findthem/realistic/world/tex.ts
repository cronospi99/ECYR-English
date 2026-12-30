/**
 * Texturas PBR procedurales (sin descargas): color, normal (derivada de una altura con Sobel) y rugosidad,
 * todas repetibles sin costura (el ruido envuelve su retícula). Se generan una vez por partida y se
 * comparten entre escenarios. Tamaño 1024 en equipos normales y 512 en modo ligero.
 */
import * as T from 'three/webgpu';

export interface PBRSet { map: T.Texture; normalMap: T.Texture; roughnessMap: T.Texture }

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido de valor repetible (periodo `p` celdas) con interpolación suave. */
function valueNoise(seed: number, p: number) {
  const r = rng(seed);
  const g = new Float32Array(p * p);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x: number, y: number) => g[((y % p) + p) % p * p + (((x % p) + p) % p)];
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** fbm repetible: u, v en [0,1). */
export function fbm(seed: number, base = 4, octaves = 5) {
  const ns = Array.from({ length: octaves }, (_, i) => ({ n: valueNoise(seed + i * 101, base << i), f: base << i, a: 0.5 ** i }));
  const norm = ns.reduce((s, o) => s + o.a, 0);
  return (u: number, v: number) => {
    let s = 0;
    for (const o of ns) s += o.n(u * o.f, v * o.f) * o.a;
    return s / norm;
  };
}

/** Lienzo de trabajo: altura, color y rugosidad por píxel. */
export class Surface {
  readonly h: Float32Array;
  readonly c: Float32Array; // rgb lineal 0–1 (sRGB al escribir)
  readonly r: Float32Array;
  constructor(readonly n: number) {
    this.h = new Float32Array(n * n);
    this.c = new Float32Array(n * n * 3);
    this.r = new Float32Array(n * n).fill(0.8);
  }
  each(fn: (u: number, v: number, i: number) => void) {
    const n = this.n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x / n, y / n, y * n + x);
  }
  set(i: number, rgb: [number, number, number], h: number, rough: number) {
    this.c[i * 3] = rgb[0]; this.c[i * 3 + 1] = rgb[1]; this.c[i * 3 + 2] = rgb[2];
    this.h[i] = h; this.r[i] = rough;
  }
}

const hex = (h: number): [number, number, number] => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a: [number, number, number], k: number): [number, number, number] => [a[0] * k, a[1] * k, a[2] * k];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function toCanvas(n: number, write: (d: Uint8ClampedArray) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(n, n);
  write(img.data);
  g.putImageData(img, 0, 0);
  return cv;
}

/** Convierte una superficie en tres texturas (color sRGB, normal, rugosidad en G). */
export function bake(s: Surface, strength: number, repeat: number, aniso: number): PBRSet {
  const n = s.n;
  const color = toCanvas(n, (d) => {
    for (let i = 0; i < n * n; i++) {
      d[i * 4] = Math.round(clamp01(s.c[i * 3]) * 255);
      d[i * 4 + 1] = Math.round(clamp01(s.c[i * 3 + 1]) * 255);
      d[i * 4 + 2] = Math.round(clamp01(s.c[i * 3 + 2]) * 255);
      d[i * 4 + 3] = 255;
    }
  });
  const normal = toCanvas(n, (d) => {
    const H = (x: number, y: number) => s.h[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      let nx = -dx * strength, ny = dy * strength, nz = 1; // eje Y de la textura hacia arriba (convención OpenGL)
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * n + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  });
  const rough = toCanvas(n, (d) => {
    for (let i = 0; i < n * n; i++) {
      const v = Math.round(clamp01(s.r[i]) * 255);
      d[i * 4] = 255; d[i * 4 + 1] = v; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255;
    }
  });
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new T.CanvasTexture(cv);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    return t;
  };
  return { map: mk(color, true), normalMap: mk(normal, false), roughnessMap: mk(rough, false) };
}

// ───────────────────────── recetas ─────────────────────────

/** Losas de piedra en hiladas, con juntas hundidas, biseles y desgaste. */
export function paving(n: number, seed: number, tint = 0xb9ae9c): Surface {
  const s = new Surface(n);
  const grain = fbm(seed, 8, 5), stain = fbm(seed + 7, 2, 4), chip = fbm(seed + 13, 32, 3);
  const rows = 6, R = rng(seed);
  const rowCols = Array.from({ length: rows }, () => 3 + Math.floor(R() * 2));
  const rowOff = Array.from({ length: rows }, () => R());
  const slabTone = Array.from({ length: rows * 8 }, () => 0.86 + R() * 0.22);
  const base = hex(tint), grout = hex(0x5c564d), warm = hex(0xc7b08b);
  s.each((u, v, i) => {
    const ry = v * rows, row = Math.floor(ry), fy = ry - row;
    const cols = rowCols[row];
    const cx = (u + rowOff[row]) * cols, col = Math.floor(cx), fx = cx - col;
    // distancia al borde de la losa, en unidades de alto de hilada (las losas son 1/cols de ancho)
    const edge = (Math.min(fx, 1 - fx) * rows) / cols, edgeY = Math.min(fy, 1 - fy);
    const d = Math.min(edge, edgeY);
    const joint = smooth(0.0, 0.035, d), bevel = smooth(0.035, 0.09, d);
    const tone = slabTone[(row * 8 + (col % cols)) % slabTone.length];
    const g = grain(u, v), st = stain(u, v), ch = chip(u, v);
    let c = mul3(lerp3(base, warm, st * 0.35), tone * (0.88 + g * 0.24));
    c = lerp3(grout, c, joint);
    const h = joint * (0.55 + bevel * 0.45) + g * 0.06 - (ch > 0.72 ? (ch - 0.72) * 0.5 : 0);
    s.set(i, c, h, 0.62 + (1 - joint) * 0.3 + g * 0.08);
  });
  return s;
}

/** Césped corto: mezcla de verdes con hebras y manchas secas. */
export function grass(n: number, seed: number): Surface {
  const s = new Surface(n);
  const big = fbm(seed, 3, 4), mid = fbm(seed + 3, 16, 4), blade = fbm(seed + 9, 96, 2);
  const g1 = hex(0x4c7a2e), g2 = hex(0x6f9a3c), dry = hex(0xa39a5a), dark = hex(0x2f5420);
  s.each((u, v, i) => {
    const b = big(u, v), m = mid(u, v), bl = blade(u * 0.5, v * 3) ;
    let c = lerp3(g1, g2, m);
    c = lerp3(c, dry, smooth(0.62, 0.85, b) * 0.55);
    c = lerp3(c, dark, (1 - bl) * 0.35);
    s.set(i, mul3(c, 0.92 + bl * 0.18), bl * 0.6 + m * 0.3, 0.92);
  });
  return s;
}

/** Asfalto con árido, grietas suaves y zonas gastadas. */
export function asphalt(n: number, seed: number): Surface {
  const s = new Surface(n);
  const big = fbm(seed, 4, 4), agg = fbm(seed + 5, 128, 2), wear = fbm(seed + 11, 3, 3);
  const R = rng(seed + 1);
  const base = hex(0x3d3e40);
  const spk = new Float32Array(n * n);
  for (let k = 0; k < n * n * 0.03; k++) spk[Math.floor(R() * n * n)] = 0.6 + R() * 0.4;
  s.each((u, v, i) => {
    const a = agg(u, v), w = wear(u, v);
    const tone = 0.8 + big(u, v) * 0.3 + spk[i] * 0.45 + smooth(0.6, 0.9, w) * 0.15;
    s.set(i, mul3(base, tone), a * 0.6 + spk[i] * 0.4, 0.86 - spk[i] * 0.15 - smooth(0.6, 0.9, w) * 0.1);
  });
  return s;
}

/** Tierra apisonada / arena de feria con piedritas. */
export function dirt(n: number, seed: number, tint = 0xa9875e): Surface {
  const s = new Surface(n);
  const big = fbm(seed, 3, 5), mid = fbm(seed + 2, 24, 3), peb = fbm(seed + 8, 64, 2);
  const base = hex(tint), dark = hex(0x6e5236), light = hex(0xcbb08a);
  s.each((u, v, i) => {
    const p = peb(u, v), b = big(u, v), m = mid(u, v);
    let c = lerp3(dark, base, b);
    c = lerp3(c, light, smooth(0.66, 0.8, p) * 0.8);
    s.set(i, mul3(c, 0.9 + m * 0.2), b * 0.4 + m * 0.3 + smooth(0.66, 0.8, p) * 0.5, 0.95 - smooth(0.66, 0.8, p) * 0.2);
  });
  return s;
}

/** Ladrillo visto con mortero hundido. */
export function brick(n: number, seed: number, tint = 0x9c4a32): Surface {
  const s = new Surface(n);
  const grain = fbm(seed, 16, 4), R = rng(seed);
  const rows = 16, cols = 4;
  const tones = Array.from({ length: rows * cols * 2 }, () => 0.78 + R() * 0.32);
  const base = hex(tint), mortar = hex(0xb8ad9c);
  s.each((u, v, i) => {
    const ry = v * rows, row = Math.floor(ry), fy = ry - row;
    const cx = u * cols + (row % 2) * 0.5, col = Math.floor(cx), fx = cx - col;
    const d = Math.min(Math.min(fx, 1 - fx) * 0.5, Math.min(fy, 1 - fy));
    const m = smooth(0.03, 0.07, d);
    const g = grain(u, v);
    const c = lerp3(mortar, mul3(base, tones[(row * cols + (col % cols)) % tones.length] * (0.9 + g * 0.2)), m);
    s.set(i, c, m * 0.8 + g * 0.15, 0.85);
  });
  return s;
}

/** Revoque / pintura de fachada con leve textura. */
export function plaster(n: number, seed: number, tint: number): Surface {
  const s = new Surface(n);
  const g = fbm(seed, 12, 4), big = fbm(seed + 4, 2, 3);
  const base = hex(tint);
  s.each((u, v, i) => {
    const a = g(u, v), b = big(u, v);
    s.set(i, mul3(base, 0.93 + a * 0.08 - smooth(0.6, 0.9, b) * 0.06), a, 0.88);
  });
  return s;
}

/** Concreto liso con juntas de dilatación (andenes, canchas). */
export function concrete(n: number, seed: number, tint = 0xb3b0aa, joints = 2): Surface {
  const s = new Surface(n);
  const g = fbm(seed, 10, 5), stain = fbm(seed + 6, 2, 4), pore = fbm(seed + 9, 128, 1);
  const base = hex(tint);
  s.each((u, v, i) => {
    const fx = (u * joints) % 1, fy = (v * joints) % 1;
    const d = Math.min(fx, 1 - fx, fy, 1 - fy);
    const j = smooth(0.0, 0.012, d);
    const a = g(u, v), st = stain(u, v), p = pore(u, v);
    const c = mul3(base, (0.9 + a * 0.12 - smooth(0.55, 0.85, st) * 0.1) * (0.75 + j * 0.25));
    s.set(i, c, j * 0.7 + a * 0.2 - (p > 0.8 ? 0.2 : 0), 0.78 + a * 0.1);
  });
  return s;
}

/** Tablones de madera (bancas, kioscos, tarimas). */
export function wood(n: number, seed: number, tint = 0x8a5a34, planks = 6): Surface {
  const s = new Surface(n);
  const fib = fbm(seed, 4, 5), R = rng(seed);
  const tones = Array.from({ length: planks }, () => 0.8 + R() * 0.3);
  const base = hex(tint), dark = hex(0x4a2e1a);
  s.each((u, v, i) => {
    const pv = v * planks, p = Math.floor(pv), fy = pv - p;
    const ring = Math.sin((u * 18 + fib(u * 0.3, v * 3) * 6 + p * 3.1) * Math.PI) * 0.5 + 0.5;
    const gap = smooth(0.0, 0.05, Math.min(fy, 1 - fy));
    const c = lerp3(dark, mul3(base, tones[p % planks]), (0.7 + ring * 0.3) * gap);
    s.set(i, c, gap * 0.8 + ring * 0.1, 0.62 + ring * 0.12);
  });
  return s;
}

/** Corteza: surcos verticales (para troncos, v a lo largo del tronco). */
export function bark(n: number, seed: number, tint = 0x5e4632): Surface {
  const s = new Surface(n);
  const f = fbm(seed, 6, 5), fine = fbm(seed + 3, 32, 3);
  const base = hex(tint), dark = hex(0x2c2018);
  s.each((u, v, i) => {
    const ridge = Math.abs(Math.sin((u * 9 + f(u, v * 0.25) * 2.5) * Math.PI));
    const h = ridge * 0.7 + fine(u, v) * 0.3;
    s.set(i, lerp3(dark, base, 0.35 + h * 0.65), h, 0.92);
  });
  return s;
}

// ───────────────────────── texturas con alfa (hojas) ─────────────────────────

/** Racimo de hojas (RGBA) para tarjetas de follaje: muchas hojas pequeñas con nervio, sobre fondo transparente. */
export function leafCluster(n: number, seed: number, palette: number[]): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  const R = rng(seed);
  const leaves = Math.round(Math.min(n, 512) * 0.9);
  for (let k = 0; k < leaves; k++) {
    // más densas en el centro: el borde queda irregular, como un racimo
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * n * 0.46;
    const x = n / 2 + Math.cos(a) * rr, y = n / 2 + Math.sin(a) * rr;
    const len = n * (0.05 + R() * 0.045), wid = len * (0.42 + R() * 0.2);
    const col = palette[Math.floor(R() * palette.length)];
    const shade = 0.75 + R() * 0.4 - (rr / (n * 0.46)) * 0.1;
    const r = Math.min(255, ((col >> 16) & 255) * shade), gg = Math.min(255, ((col >> 8) & 255) * shade), b = Math.min(255, (col & 255) * shade);
    g.save();
    g.translate(x, y);
    g.rotate(R() * Math.PI * 2);
    g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
    g.beginPath();
    g.moveTo(-len / 2, 0);
    g.quadraticCurveTo(0, -wid, len / 2, 0);
    g.quadraticCurveTo(0, wid, -len / 2, 0);
    g.fill();
    g.strokeStyle = `rgba(255,255,220,0.18)`;
    g.lineWidth = Math.max(1, n / 512);
    g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
    g.restore();
  }
  return cv;
}

/** Fronda de palma (RGBA): raquis central y foliolos. */
export function palmFrond(n: number, seed: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = n; cv.height = n;
  const g = cv.getContext('2d')!;
  const R = rng(seed);
  const cx = n / 2;
  g.strokeStyle = '#5d6b2e';
  g.lineWidth = n / 90;
  g.beginPath(); g.moveTo(cx, n); g.quadraticCurveTo(cx + n * 0.03, n * 0.5, cx, n * 0.02); g.stroke();
  for (let k = 0; k < 46; k++) {
    const t = k / 46, y = n * (1 - t * 0.97), len = n * 0.42 * Math.sin(Math.PI * (0.15 + t * 0.85)) * (0.85 + R() * 0.2);
    for (const side of [-1, 1]) {
      const col = [0x4f7f2a, 0x5f9033, 0x41702a, 0x6e9a3b][Math.floor(R() * 4)];
      g.strokeStyle = `#${col.toString(16).padStart(6, '0')}`;
      g.lineWidth = n / 70;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, y);
      g.quadraticCurveTo(cx + side * len * 0.5, y - len * 0.12, cx + side * len, y + len * 0.22);
      g.stroke();
    }
  }
  return cv;
}

/** Textura de texto para letreros (fondo de color, letras grandes). */
export function signTexture(text: string, o: { bg: string; fg: string; w?: number; h?: number; font?: string; border?: string; icon?: 'cross' }): T.CanvasTexture {
  const w = o.w ?? 1024, h = o.h ?? 256;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!;
  g.fillStyle = o.bg;
  g.fillRect(0, 0, w, h);
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = h * 0.06; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  let x0 = 0;
  if (o.icon === 'cross') {
    const s = h * 0.62, cx = h * 0.55, cy = h / 2, t = s / 3;
    g.fillStyle = '#e02424';
    g.fillRect(cx - t / 2, cy - s / 2, t, s);
    g.fillRect(cx - s / 2, cy - t / 2, s, t);
    x0 = h * 0.5;
  }
  g.fillStyle = o.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = h * 0.62;
  g.font = `900 ${size}px ${o.font ?? 'system-ui, Arial, sans-serif'}`;
  while (g.measureText(text).width > (w - x0) * 0.86 && size > 10) { size *= 0.92; g.font = `900 ${size}px ${o.font ?? 'system-ui, Arial, sans-serif'}`; }
  g.fillText(text, x0 / 2 + w / 2, h * 0.53);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Rayas verticales (toldos, carpas). */
export function stripes(colors: string[], n = 256, count = 8): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = n; cv.height = 8;
  const g = cv.getContext('2d')!;
  for (let k = 0; k < count; k++) { g.fillStyle = colors[k % colors.length]; g.fillRect((k * n) / count, 0, n / count + 1, 8); }
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.RepeatWrapping;
  return t;
}

/**
 * Fachada con ventanas: color (marcos, vidrio oscuro con reflejo), rugosidad (vidrio liso) y emisión
 * (algunas ventanas encendidas). Una celda = un piso × una ventana; se repite con UV del mundo.
 */
export function facade(n: number, seed: number, o: { wall: number; frame: number; glass: number; lit?: number; brickWall?: boolean }): { map: T.Texture; roughnessMap: T.Texture; emissiveMap: T.Texture; normalMap: T.Texture } {
  const s = o.brickWall ? brick(n, seed, o.wall) : plaster(n, seed, o.wall);
  const R = rng(seed + 3);
  const emis = new Float32Array(n * n);
  const lit = R() < (o.lit ?? 0.3);
  const fr = hex(o.frame), gl = hex(o.glass);
  // ventana centrada: 56 % de ancho, 52 % de alto, con alféizar
  s.each((u, v, i) => {
    const inX = u > 0.22 && u < 0.78, inY = v > 0.22 && v < 0.74;
    const fX = u > 0.2 && u < 0.8, fY = v > 0.2 && v < 0.76;
    const sill = u > 0.18 && u < 0.82 && v > 0.76 && v < 0.8;
    if (inX && inY) {
      const mull = Math.abs(u - 0.5) < 0.008 || Math.abs(v - 0.46) < 0.008;
      if (mull) { s.set(i, fr, 0.7, 0.4); return; }
      const refl = 0.55 + 0.45 * (1 - v) + (u + v) * 0.08;
      s.set(i, mul3(gl, refl), 0.3, 0.08);
      if (lit) emis[i] = 0.55 + 0.45 * (1 - v);
    } else if (fX && fY) s.set(i, fr, 0.85, 0.5);
    else if (sill) s.set(i, mul3(fr, 1.1), 1, 0.6);
  });
  const set = bake(s, 2.5, 1, 4);
  const cv = toCanvas(n, (d) => {
    for (let i = 0; i < n * n; i++) {
      const e = Math.round(emis[i] * 255);
      d[i * 4] = e; d[i * 4 + 1] = Math.round(e * 0.86); d[i * 4 + 2] = Math.round(e * 0.6); d[i * 4 + 3] = 255;
    }
  });
  const em = new T.CanvasTexture(cv);
  em.colorSpace = T.SRGBColorSpace;
  em.wrapS = em.wrapT = T.RepeatWrapping;
  return { map: set.map, roughnessMap: set.roughnessMap, normalMap: set.normalMap, emissiveMap: em };
}
