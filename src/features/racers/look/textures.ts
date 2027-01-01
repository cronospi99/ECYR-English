/* English Racers — the procedural textures of the look, all computed here (nothing to download, no
   third-party files): a four-layer surface tile (plaster, grass, leaves, sand/rock) and a water tile.
   Each texel of the surface tile packs shade (R), normal (G B) and roughness (A). */
import * as THREE from 'three';

type Oct = [cells: number, amp: number];
function rng(seed: number) { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; }

/** Tileable value noise, several octaves; the result is centred and scaled to 0..1. */
export function noise(N: number, oct: Oct[], seed: number, stretch = 1) {
  const out = new Float32Array(N * N), rnd = rng(seed);
  for (const [cx, amp] of oct) {
    const cy = Math.max(2, Math.round(cx / stretch));
    const L = new Float32Array(cx * cy).map(() => rnd());
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * cy, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty), r0 = (iy % cy) * cx, r1 = ((iy + 1) % cy) * cx;
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * cx, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx), a = ix % cx, b = (ix + 1) % cx;
        const u = L[r0 + a] + (L[r0 + b] - L[r0 + a]) * sx, v = L[r1 + a] + (L[r1 + b] - L[r1 + a]) * sx;
        out[y * N + x] += (u + (v - u) * sy) * amp;
      }
    }
  }
  return norm(out);
}
function norm(a: Float32Array) {
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k;
  return a;
}
/** Tileable cells: distance to the nearest and the second nearest point. */
function cells(N: number, n: number, seed: number) {
  const rnd = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = rnd(); py[i] = rnd(); }
  const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * n, v = (y / N) * n, cx = Math.floor(u), cy = Math.floor(v);
    let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((cy + j + n) % n) * n + ((cx + i + n) % n), d = Math.hypot(cx + i + px[k] - u, cy + j + py[k] - v);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    f1[y * N + x] = a; f2[y * N + x] = b;
  }
  return { f1, f2 };
}
/** Pack a height field into (shade, normal x, normal y, roughness). */
function pack(out: Uint8Array, at: number, N: number, h: Float32Array, bump: number, shade: (i: number) => number, rough: (i: number) => number) {
  let mean = 0;
  for (let i = 0; i < N * N; i++) mean += shade(i);
  mean /= N * N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, l = h[y * N + ((x + N - 1) % N)], r = h[y * N + ((x + 1) % N)], d = h[((y + N - 1) % N) * N + x], u = h[((y + 1) % N) * N + x];
    const nx = (l - r) * bump, ny = (d - u) * bump, k = 1 / Math.hypot(nx, ny, 1), o = at + i * 4;
    out[o] = Math.max(0, Math.min(255, (0.5 + shade(i) - mean) * 255));
    out[o + 1] = (nx * k * 0.5 + 0.5) * 255; out[o + 2] = (ny * k * 0.5 + 0.5) * 255;
    out[o + 3] = Math.max(0, Math.min(255, rough(i) * 255));
  }
}

let surface: THREE.DataArrayTexture | null = null;
/** Layers: 0 plaster and concrete, 1 grass, 2 leaves, 3 sand, snow and rock. Built once per visit. */
export function surfaceTile() {
  if (surface) return surface;
  const N = 256, S = N * N * 4, data = new Uint8Array(S * 4);
  const soft = noise(N, [[4, 0.5], [9, 0.3], [21, 0.2]], 5), grain = noise(N, [[48, 0.6], [96, 0.4]], 11);
  { // plaster: soft stains, fine grain, a few pores
    const h = new Float32Array(N * N).map((_, i) => soft[i] * 0.35 + grain[i] * 0.65 - (grain[i] < 0.16 ? 0.35 : 0));
    pack(data, 0, N, h, 1.5, (i) => (soft[i] - 0.5) * 0.55 + (h[i] - 0.4) * 0.35, (i) => 0.5 + (soft[i] - 0.5) * 0.7 + (grain[i] - 0.5) * 0.3);
  }
  { // grass: short blades in tufts
    const blades = noise(N, [[64, 0.55], [128, 0.45]], 23, 3.2), tuft = noise(N, [[7, 0.5], [18, 0.5]], 29);
    const h = new Float32Array(N * N).map((_, i) => blades[i] * (0.55 + tuft[i] * 0.45));
    pack(data, S, N, h, 2.6, (i) => (h[i] - 0.4) * 1.05 + (tuft[i] - 0.5) * 0.3, (i) => 0.62 + (0.5 - h[i]) * 0.4);
  }
  { // leaves: overlapping clumps, dark between them
    const a = cells(N, 13, 41), b = cells(N, 25, 43);
    const h = new Float32Array(N * N).map((_, i) => Math.max(0, 1 - a.f1[i] * 1.15) * 0.65 + Math.max(0, 1 - b.f1[i] * 1.2) * 0.5);
    norm(h);
    pack(data, S * 2, N, h, 3.4, (i) => (h[i] - 0.5) * 0.95 - (a.f2[i] - a.f1[i] < 0.09 ? 0.16 : 0), (i) => 0.62 - (h[i] - 0.5) * 0.5);
  }
  { // sand, snow and rock: wind ripples and grain
    const w = noise(N, [[6, 0.6], [14, 0.4]], 53);
    const h = new Float32Array(N * N).map((_, i) => { const y = Math.floor(i / N) / N; return (0.5 + 0.5 * Math.sin((y * 11 + w[i] * 1.5) * Math.PI * 2)) * 0.45 + grain[i] * 0.55; });
    pack(data, S * 3, N, h, 1.7, (i) => (h[i] - 0.5) * 0.4 + (w[i] - 0.5) * 0.35, (i) => 0.55 + (grain[i] - 0.5) * 0.7);
  }
  surface = new THREE.DataArrayTexture(data, N, N, 4);
  surface.wrapS = surface.wrapT = THREE.RepeatWrapping;
  surface.magFilter = THREE.LinearFilter; surface.minFilter = THREE.LinearMipmapLinearFilter;
  surface.generateMipmaps = true; surface.anisotropy = 4; surface.needsUpdate = true;
  return surface;
}

let water: THREE.DataTexture | null = null;
/** Ripple normals (R G), height (B) and the bright net that sunlight draws under water (A). */
export function waterTile() {
  if (water) return water;
  const N = 256, h = new Float32Array(N * N), rnd = rng(77), waves: number[][] = [];
  for (let k = 0; k < 26; k++) { const f = 2 + Math.floor(rnd() * 11), a = rnd() * Math.PI * 2; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * 6.283, 1 / (1.5 + f)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (const [u, v, p, a] of waves) s += Math.sin(((u * x + v * y) / N) * 6.2832 + p) * a; h[y * N + x] = s; }
  norm(h);
  // the net: where a wavy surface gathers the light — thin lines between warped cells
  const c = cells(N, 7, 91), wx = noise(N, [[5, 0.6], [11, 0.4]], 97), wy = noise(N, [[5, 0.6], [11, 0.4]], 101);
  const net = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, sx = (x + Math.round((wx[i] - 0.5) * 34) + N) % N, sy = (y + Math.round((wy[i] - 0.5) * 34) + N) % N, j = sy * N + sx;
    net[i] = Math.pow(Math.max(0, 1 - (c.f2[j] - c.f1[j]) * 2.1), 3.2);
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, nx = (h[y * N + ((x + N - 1) % N)] - h[y * N + ((x + 1) % N)]) * 9, ny = (h[((y + N - 1) % N) * N + x] - h[((y + 1) % N) * N + x]) * 9, k = 1 / Math.hypot(nx, ny, 1), o = i * 4;
    d[o] = (nx * k * 0.5 + 0.5) * 255; d[o + 1] = (ny * k * 0.5 + 0.5) * 255; d[o + 2] = h[i] * 255; d[o + 3] = Math.min(1, net[i]) * 255;
  }
  water = new THREE.DataTexture(d, N, N);
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.magFilter = THREE.LinearFilter; water.minFilter = THREE.LinearMipmapLinearFilter;
  water.generateMipmaps = true; water.anisotropy = 4; water.needsUpdate = true;
  return water;
}

/** A normal map and a roughness map read off a painted texture: `height` and `rough` say what each
    painted pixel is (r g b in 0..1, u v in 0..1). */
export function relief(src: THREE.CanvasTexture, o: { size?: number; bump: number; height: (r: number, g: number, b: number, u: number, v: number) => number; rough: (r: number, g: number, b: number, u: number, v: number) => number }) {
  const cv = src.image as HTMLCanvasElement, k = Math.min(1, (o.size ?? 512) / Math.max(cv.width, cv.height)), W = Math.max(1, Math.round(cv.width * k)), H = Math.max(1, Math.round(cv.height * k));
  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const c = small.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(cv, 0, 0, W, H);
  const s = c.getImageData(0, 0, W, H).data, h = new Float32Array(W * H), nd = new Uint8Array(W * H * 4), rd = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, r = s[i * 4] / 255, g = s[i * 4 + 1] / 255, b = s[i * 4 + 2] / 255, u = x / W, v = y / H;
    h[i] = o.height(r, g, b, u, v);
    rd[i * 4] = 255; rd[i * 4 + 1] = Math.max(0, Math.min(1, o.rough(r, g, b, u, v))) * 255; rd[i * 4 + 2] = 0; rd[i * 4 + 3] = 255;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, nx = (h[y * W + ((x + W - 1) % W)] - h[y * W + ((x + 1) % W)]) * o.bump, ny = (h[((y + 1) % H) * W + x] - h[((y + H - 1) % H) * W + x]) * o.bump, q = 1 / Math.hypot(nx, ny, 1);
    nd[i * 4] = (nx * q * 0.5 + 0.5) * 255; nd[i * 4 + 1] = (ny * q * 0.5 + 0.5) * 255; nd[i * 4 + 2] = (q * 0.5 + 0.5) * 255; nd[i * 4 + 3] = 255;
  }
  const mk = (d: Uint8Array) => {
    // (canvas textures are flipped on upload, data textures are not: turn the rows round)
    const f = new Uint8Array(d.length); for (let y = 0; y < H; y++) f.set(d.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
    const t = new THREE.DataTexture(f, W, H);
    t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };
  return { normalMap: mk(nd), roughnessMap: mk(rd) };
}
