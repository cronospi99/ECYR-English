/**
 * "Find Them!" 3D — texturas procedurales (CanvasTexture), deterministas y cacheadas por clave.
 * Estampados de color (sRGB) y mapas normales/rugosidad de tela, pelo, cuero y suelos (lineales).
 */
import * as THREE from 'three';
import type { ClothColor, Pattern } from '../traits';
import { CLOTH_ALBEDO, inkFor } from './palette';

const cache = new Map<string, THREE.Texture>();

/** Libera todas las texturas generadas (al soltar el motor). */
export function disposeTextures(): void {
  cache.forEach((t) => t.dispose());
  cache.clear();
}
/** Libera las texturas propias de los escenarios (tras hornear un fondo ya no se necesitan). */
const SCENE_TEX = /^(g:|n:(grass|gravel|bark|leaf|tile|tactile|ballast|sand|water)$|a:radial$)/;
export function disposeSceneTextures(): number {
  let n = 0;
  cache.forEach((t, k) => { if (SCENE_TEX.test(k)) { t.dispose(); cache.delete(k); n++; } });
  return n;
}
export function textureCount(): number { return cache.size; }
/** Bytes aproximados de GPU (RGBA8 + mipmaps) de las texturas cacheadas. */
export function textureBytes(): number {
  let b = 0;
  cache.forEach((t) => {
    const img = t.image as { width?: number; height?: number } | undefined;
    if (img?.width && img.height) b += img.width * img.height * 4 * (t.generateMipmaps ? 1.33 : 1);
  });
  return b;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(key: string, c: HTMLCanvasElement, color: boolean, repeat = true): THREE.Texture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.name = key;
  cache.set(key, t);
  return t;
}

// ───────────────────────── ruido determinista ─────────────────────────

function hash2(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Ruido de valor periódico (periodo `p` celdas) en [0,1]. */
function vnoise(u: number, v: number, p: number, seed: number): number {
  const x = u * p, y = v * p;
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const m = (a: number) => ((a % p) + p) % p;
  const a = hash2(m(xi), m(yi), seed), b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed), d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(u: number, v: number, p: number, seed: number, oct = 4): number {
  let s = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    s += vnoise(u, v, p << o, seed + o * 17) * amp;
    tot += amp;
    amp *= 0.5;
  }
  return s / tot;
}

/** Campo de altura periódico → mapa normal (tangente) RGB. */
function heightToNormal(key: string, size: number, hf: (u: number, v: number) => number, strength: number): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = hf(x / size, y / size);
  const c = canvas(size, size);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => H[((y + size) % size) * size + ((x + size) % size)] as number;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(key, c, false);
}

/** Campo escalar → textura en gris (rugosidad, detalle multiplicativo). */
function grayTex(key: string, size: number, f: (u: number, v: number) => number, color = false): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = canvas(size, size);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const g = Math.round(Math.min(1, Math.max(0, f(x / size, y / size))) * 255);
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finish(key, c, color);
}

// ───────────────────────── tejidos ─────────────────────────

export type Fabric = 'cotton' | 'denim' | 'knit' | 'rib' | 'fleece' | 'twill' | 'leather' | 'straw' | 'nylon';

const tri = (x: number) => 1 - Math.abs(((x % 1) + 1) % 1 * 2 - 1);

/** Mapa normal de tejido (tesela de ~5 cm de mundo). */
export function fabricNormal(kind: Fabric): THREE.Texture {
  const key = `n:${kind}`;
  switch (kind) {
    case 'cotton': // tafetán fino
      return heightToNormal(key, 128, (u, v) => {
        const N = 16;
        const cu = Math.floor(u * N), cv = Math.floor(v * N);
        const over = (cu + cv) % 2 === 0;
        const a = Math.sin(Math.PI * ((u * N) % 1)), b = Math.sin(Math.PI * ((v * N) % 1));
        return (over ? a * 0.7 + b * 0.3 : b * 0.7 + a * 0.3) * 0.6 + fbm(u, v, 8, 3) * 0.4;
      }, 2.2);
    case 'denim': // sarga diagonal
      return heightToNormal(key, 128, (u, v) => tri((u + v) * 16) * 0.75 + fbm(u, v, 16, 5) * 0.35, 3.2);
    case 'twill':
      return heightToNormal(key, 128, (u, v) => tri((u * 2 + v) * 12) * 0.6 + fbm(u, v, 8, 9) * 0.3, 2.0);
    case 'knit': { // punto en V
      return heightToNormal(key, 128, (u, v) => {
        const cols = 8, rows = 12;
        const fu = (u * cols) % 1, fv = (v * rows) % 1;
        const vshape = Math.abs(fu - 0.5) * 2; // 0 centro, 1 borde
        const st = tri(fv + vshape * 0.5);
        return st * (0.55 + 0.45 * Math.sin(Math.PI * fu)) + fbm(u, v, 16, 7) * 0.15;
      }, 3.8);
    }
    case 'rib':
      return heightToNormal(key, 128, (u, v) => Math.pow(Math.abs(Math.sin(Math.PI * u * 10)), 0.6) + fbm(u, v, 16, 11) * 0.12, 3.0);
    case 'fleece':
      return heightToNormal(key, 128, (u, v) => fbm(u, v, 16, 13, 3), 2.0);
    case 'leather':
      return heightToNormal(key, 128, (u, v) => {
        const n = fbm(u, v, 16, 21, 2);
        return Math.pow(Math.abs(n - 0.5) * 2, 0.6) * 0.8 + fbm(u, v, 32, 22, 2) * 0.2;
      }, 1.6);
    case 'straw':
      return heightToNormal(key, 128, (u, v) => {
        const N = 10;
        const over = (Math.floor(u * N) + Math.floor(v * N)) % 2 === 0;
        return (over ? Math.sin(Math.PI * ((v * N) % 1)) : Math.sin(Math.PI * ((u * N) % 1))) * 0.8 + fbm(u, v, 16, 4) * 0.2;
      }, 3.0);
    case 'nylon':
    default:
      return heightToNormal(key, 64, (u, v) => fbm(u, v, 8, 31, 2) * 0.4, 0.8);
  }
}

/** Detalle de color multiplicativo (claro, con hilos) para telas lisas: `map` blanco moteado. */
export function fabricDetail(kind: 'denim' | 'plain' | 'knit'): THREE.Texture {
  if (kind === 'denim') {
    // hilo blanco de trama + desgaste: típico del vaquero
    return grayTex('d:denim', 128, (u, v) => 0.8 + tri((u + v) * 16) * 0.12 + (fbm(u, v, 8, 41) - 0.5) * 0.18 + (hash2(Math.floor(u * 128), Math.floor(v * 128), 3) - 0.5) * 0.08, true);
  }
  if (kind === 'knit') return grayTex('d:knit', 128, (u, v) => 0.9 + (fbm(u, v, 16, 43) - 0.5) * 0.14, true);
  return grayTex('d:plain', 64, (u, v) => 0.93 + (fbm(u, v, 8, 47) - 0.5) * 0.1, true);
}

// ───────────────────────── estampados ─────────────────────────

/**
 * Estampado de color (sRGB) con la tela y la tinta calibradas. Tesela = 2 periodos.
 * UV en unidades de mundo / `PATTERN_TILE` (ver person.ts).
 */
export const PATTERN_TILE = 0.17;
export function patternMap(pattern: Pattern, color: ClothColor, inkOverride?: string): THREE.Texture {
  const ink = inkOverride ?? inkFor(color);
  const key = `p:${pattern}:${color}:${ink}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const S = 128;
  const c = canvas(S, S);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const base = CLOTH_ALBEDO[color];
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  g.fillStyle = ink;
  switch (pattern) {
    case 'stripes': // rayas horizontales anchas
      g.fillRect(0, S * 0.25, S, S * 0.25);
      g.fillRect(0, S * 0.75, S, S * 0.25);
      break;
    case 'dots': {
      const r = S * 0.085;
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75], [0.75, 0.25], [0.25, 0.75]] as const) {
        const ox = (y === 0.75 ? 0.25 : 0) * 0; // rejilla regular
        g.beginPath();
        g.arc((x + ox) * S, y * S, r, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'checks': { // vichy: bandas semitransparentes que se cruzan
      g.globalAlpha = 0.55;
      for (const o of [0, 0.5]) {
        g.fillRect(o * S, 0, S * 0.25, S);
        g.fillRect(0, o * S, S, S * 0.25);
      }
      g.globalAlpha = 0.45;
      for (const ox of [0, 0.5]) for (const oy of [0, 0.5]) g.fillRect(ox * S, oy * S, S * 0.25, S * 0.25);
      g.globalAlpha = 1;
      break;
    }
    case 'flowers': {
      const centre = ink === '#f6f6f0' ? '#f4cf3a' : '#d0352f';
      const flower = (cx: number, cy: number, r: number) => {
        g.fillStyle = ink;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          g.beginPath();
          g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.8, r * 0.55, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = centre;
        g.beginPath();
        g.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
        g.fill();
      };
      flower(S * 0.27, S * 0.27, S * 0.085);
      flower(S * 0.77, S * 0.74, S * 0.085);
      g.fillStyle = ink;
      g.globalAlpha = 0.6;
      for (const [x, y] of [[0.78, 0.2], [0.2, 0.8]] as const) { g.beginPath(); g.ellipse(x * S, y * S, S * 0.05, S * 0.025, 0.7, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      break;
    }
    default:
      break;
  }
  // grano de tela sobre el estampado
  const img = g.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const k = 0.95 + (fbm(x / S, y / S, 8, 51) - 0.5) * 0.1;
    img.data[i] = Math.min(255, (img.data[i] as number) * k);
    img.data[i + 1] = Math.min(255, (img.data[i + 1] as number) * k);
    img.data[i + 2] = Math.min(255, (img.data[i + 2] as number) * k);
  }
  g.putImageData(img, 0, 0);
  return finish(key, c, true);
}

// ───────────────────────── pelo, piel, decals ─────────────────────────

/** Mapa normal de mechones (los mechones siguen la coordenada v). */
export type HairTex = 'straight' | 'wavy' | 'curly';
/** Mechones: liso (hebras paralelas), ondulado (hebras en S) o rizado (espirales cortas). */
export function hairNormal(kind: HairTex = 'straight'): THREE.Texture {
  if (kind === 'curly') {
    return heightToNormal('n:hair:curly', 128, (u, v) => {
      const w = u * 10 + 0.3 * Math.sin(v * Math.PI * 2 * 10);
      const coil = Math.abs(Math.sin(Math.PI * w)) * (0.6 + 0.4 * Math.abs(Math.sin(Math.PI * (v * 10 + 0.5 * Math.floor(w)))));
      return coil * 0.75 + fbm(u, v, 16, 64, 2) * 0.25;
    }, 5.0);
  }
  if (kind === 'wavy') {
    return heightToNormal('n:hair:wavy', 128, (u, v) => {
      const s = fbm(u + 0.06 * Math.sin(v * Math.PI * 2 * 3), v * 0.06, 32, 61, 3);
      return s * 0.7 + 0.3 * Math.sin(Math.PI * 2 * (v * 3 + u * 0.5)) * 0.5 + fbm(u, v, 8, 62, 2) * 0.1;
    }, 4.5);
  }
  return heightToNormal('n:hair', 128, (u, v) => {
    const s = fbm(u, v * 0.06, 32, 61, 3);
    return s * 0.85 + fbm(u, v, 8, 62, 2) * 0.15;
  }, 4.5);
}
export function hairDetail(): THREE.Texture {
  return grayTex('d:hair', 128, (u, v) => 0.78 + fbm(u, v * 0.05, 32, 63, 3) * 0.35, true);
}
/** Motas para la barba de tres días (alfa). */
export function stubbleAlpha(): THREE.Texture {
  return grayTex('a:stubble', 128, (u, v) => (hash2(Math.floor(u * 96), Math.floor(v * 96), 71) > 0.52 ? 0.85 : 0.1));
}
/** Tatuaje (sRGB con alfa): ancla + estrellas en tinta azul. */
export function tattooMap(): THREE.Texture {
  const key = 't:tattoo';
  const hit = cache.get(key);
  if (hit) return hit;
  const c = canvas(128, 128);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.strokeStyle = '#23476a';
  g.fillStyle = '#23476a';
  g.lineWidth = 9;
  g.lineCap = 'round';
  // ancla
  g.beginPath(); g.moveTo(64, 22); g.lineTo(64, 100); g.stroke();
  g.beginPath(); g.arc(64, 16, 9, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(44, 40); g.lineTo(84, 40); g.stroke();
  g.beginPath(); g.arc(64, 72, 30, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.beginPath(); g.moveTo(30, 82); g.lineTo(38, 96); g.lineTo(46, 82); g.fill();
  g.beginPath(); g.moveTo(82, 82); g.lineTo(90, 96); g.lineTo(98, 82); g.fill();
  const t = finish(key, c, true, false);
  return t;
}
/** Disco radial (alfa) para sombras de contacto y mejillas. */
export function radialAlpha(): THREE.Texture {
  return grayTex('a:radial', 64, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.pow(Math.max(0, 1 - d), 1.6);
  });
}

// ───────────────────────── suelos del parque ─────────────────────────

/** Césped (color sRGB): franjas de segado + matas. Tesela ~4 m. */
export function grassMap(): THREE.Texture {
  return colorField('g:grass', 256, (u, v) => {
    const n = fbm(u, v, 8, 81, 5);
    const blades = hash2(Math.floor(u * 256), Math.floor(v * 256), 82);
    const k = 0.78 + n * 0.32 + (blades - 0.5) * 0.12;
    return [0.30 * k, 0.52 * k, 0.24 * k];
  });
}
export function grassNormal(): THREE.Texture {
  return heightToNormal('n:grass', 128, (u, v) => hash2(Math.floor(u * 128), Math.floor(v * 64), 83) * 0.6 + fbm(u, v, 16, 84, 3) * 0.4, 2.5);
}
/** Grava compactada del camino. */
export function gravelMap(): THREE.Texture {
  return colorField('g:gravel', 256, (u, v) => {
    const n = fbm(u, v, 16, 91, 4);
    const peb = hash2(Math.floor(u * 160), Math.floor(v * 160), 92);
    const k = 0.84 + (n - 0.5) * 0.25 + (peb > 0.92 ? 0.12 : peb < 0.06 ? -0.14 : 0);
    return [0.83 * k, 0.74 * k, 0.58 * k];
  });
}
export function gravelNormal(): THREE.Texture {
  return heightToNormal('n:gravel', 128, (u, v) => fbm(u, v, 32, 93, 3), 3.5);
}
/** Madera (bancos): vetas a lo largo de u. */
export function woodMap(): THREE.Texture {
  return colorField('g:wood', 128, (u, v) => {
    const g = fbm(u * 0.15, v, 16, 95, 4);
    const ring = 0.5 + 0.5 * Math.sin((v + g * 0.8) * Math.PI * 18);
    const k = 0.75 + ring * 0.18 + (g - 0.5) * 0.2;
    return [0.62 * k, 0.40 * k, 0.24 * k];
  });
}
/** Corteza. */
export function barkNormal(): THREE.Texture {
  return heightToNormal('n:bark', 128, (u, v) => fbm(u * 1, v * 0.25, 16, 97, 4), 5.0);
}
/** Hojas (normal de follaje). */
export function leafNormal(): THREE.Texture {
  return heightToNormal('n:leaf', 128, (u, v) => {
    const cell = hash2(Math.floor(u * 24), Math.floor(v * 24), 99);
    const fu = (u * 24) % 1 - 0.5, fv = (v * 24) % 1 - 0.5;
    return Math.max(0, 1 - Math.hypot(fu, fv) * 2.2) * (0.6 + cell * 0.4);
  }, 3.0);
}

function colorField(key: string, size: number, f: (u: number, v: number) => [number, number, number]): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = canvas(size, size);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = f(x / size, y / size);
    const i = (y * size + x) * 4;
    img.data[i] = Math.round(Math.min(1, Math.max(0, r)) * 255);
    img.data[i + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
    img.data[i + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finish(key, c, true);
}

// ───────────────────────── estación, festival, playa ─────────────────────────

/** Baldosa de andén (hormigón pulido 1×1 con junta y manchas suaves). */
export function tileMap(): THREE.Texture {
  return colorField('g:tile', 256, (u, v) => {
    const fu = (u * 4) % 1, fv = (v * 4) % 1;
    const joint = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.02 ? 0.88 : 1;
    const cell = hash2(Math.floor(u * 4), Math.floor(v * 4), 101);
    const n = fbm(u, v, 8, 102, 4);
    const k = (0.8 + (cell - 0.5) * 0.06 + (n - 0.5) * 0.14) * joint;
    return [0.74 * k, 0.73 * k, 0.70 * k];
  });
}
export function tileNormal(): THREE.Texture {
  return heightToNormal('n:tile', 128, (u, v) => {
    const fu = (u * 4) % 1, fv = (v * 4) % 1;
    return (Math.min(fu, 1 - fu, fv, 1 - fv) < 0.025 ? 0 : 1) * 0.6 + fbm(u, v, 16, 103, 2) * 0.15;
  }, 2.0);
}
/** Banda táctil de borde de andén: amarilla con botones en retícula. */
export function tactileMap(): THREE.Texture {
  return colorField('g:tactile', 128, (u, v) => {
    const fu = (u * 8) % 1 - 0.5, fv = (v * 8) % 1 - 0.5;
    const dome = Math.max(0, 1 - Math.hypot(fu, fv) * 3.2);
    const k = 0.9 + dome * 0.12 + (fbm(u, v, 8, 105, 2) - 0.5) * 0.08;
    return [0.93 * k, 0.74 * k, 0.16 * k];
  });
}
export function tactileNormal(): THREE.Texture {
  return heightToNormal('n:tactile', 128, (u, v) => {
    const fu = (u * 8) % 1 - 0.5, fv = (v * 8) % 1 - 0.5;
    return Math.sqrt(Math.max(0, 1 - (Math.hypot(fu, fv) * 3.2) ** 2));
  }, 4.0);
}
/** Balasto de la vía (piedra partida oscura). */
export function ballastMap(): THREE.Texture {
  return colorField('g:ballast', 256, (u, v) => {
    const c = hash2(Math.floor(u * 90), Math.floor(v * 90), 107);
    const n = fbm(u, v, 32, 108, 3);
    const k = 0.55 + c * 0.25 + (n - 0.5) * 0.2;
    return [0.52 * k, 0.48 * k, 0.44 * k];
  });
}
export function ballastNormal(): THREE.Texture {
  return heightToNormal('n:ballast', 128, (u, v) => {
    const fu = (u * 45) % 1 - 0.5, fv = (v * 45) % 1 - 0.5;
    return Math.max(0, 1 - Math.hypot(fu, fv) * 1.9) * (0.6 + 0.4 * hash2(Math.floor(u * 45), Math.floor(v * 45), 109));
  }, 4.0);
}
/** Arena seca con granos y manchas. */
export function sandMap(): THREE.Texture {
  return colorField('g:sand', 256, (u, v) => {
    const n = fbm(u, v, 8, 111, 4);
    const g = hash2(Math.floor(u * 256), Math.floor(v * 256), 112);
    const k = 0.9 + (n - 0.5) * 0.16 + (g - 0.5) * 0.08;
    return [0.93 * k, 0.83 * k, 0.64 * k];
  });
}
/** Ondas de viento en la arena. */
export function sandNormal(): THREE.Texture {
  return heightToNormal('n:sand', 128, (u, v) => {
    const w = v * 10 + fbm(u, v, 4, 113, 2) * 1.6;
    return (0.5 + 0.5 * Math.sin(w * Math.PI * 2)) * 0.7 + fbm(u, v, 32, 114, 2) * 0.3;
  }, 2.2);
}
/** Olas: normal de agua (dos trenes de ondas + ruido). */
export function waterNormal(): THREE.Texture {
  return heightToNormal('n:water', 256, (u, v) => {
    const a = Math.sin((v * 6 + fbm(u, v, 4, 115, 2) * 1.5) * Math.PI * 2);
    const b = Math.sin((u * 3 + v * 9) * Math.PI * 2 + fbm(u, v, 8, 116, 2) * 3);
    return a * 0.45 + b * 0.25 + fbm(u, v, 16, 117, 3) * 0.3;
  }, 3.0);
}
/** Tablones de madera (paseo, escenario), vetas a lo largo de v. */
export function plankMap(tint: [number, number, number] = [0.64, 0.47, 0.32]): THREE.Texture {
  return colorField(`g:plank:${tint.join(',')}`, 256, (u, v) => {
    const row = Math.floor(u * 6);
    const fu = (u * 6) % 1;
    const gap = fu < 0.04 ? 0.55 : 1;
    const off = hash2(row, 0, 121);
    const g = fbm(u * 6, v * 0.5 + off, 8, 122, 3);
    const grain = 0.5 + 0.5 * Math.sin((u * 60 + g * 3) * Math.PI);
    const k = (0.78 + grain * 0.12 + (off - 0.5) * 0.18) * gap;
    return [tint[0] * k, tint[1] * k, tint[2] * k];
  });
}
/** Lona a rayas (toldos, sombrillas, toallas): bandas a lo largo de u. */
export function stripeMap(a: string, b: string, n = 8): THREE.Texture {
  const key = `g:stripe:${a}:${b}:${n}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = canvas(128, 16);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect((i * 128) / n, 0, 128 / n + 1, 16); }
  return finish(key, c, true);
}
