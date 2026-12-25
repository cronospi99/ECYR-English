/* Language Defenders — the haunted set. Everything here is made in code: physically based ground,
   board slabs and cobbles (colour, normal and roughness maps computed from height fields), a
   wrought-iron fence, the neon coffin gate where the horde arrives, and round them the buildings,
   trees, graves and skyline of each scenario (stage/sets.ts), its sky, fire, smoke and mist
   (stage/air.ts). One "mood" per scenario drives the lighting, the reflections and the colours. */
import * as THREE from 'three';
import { environment, frugal, type EnvPalette } from './look';
import { LOOK } from './characters/builder';
import { bats, flames, flecks, liquid, paintSky, placeMoon, skyMaterial, vapour } from './stage/air';
import { K, SetGeo, makeAir, rng, setMaterial } from './stage/kit';
import { GATE, PAINTS, SKIES, compose, gateStone, type Sign } from './stage/sets';

export interface Mood {
  env: EnvPalette;
  key: [number, number]; rim: [number, number]; fill: [number, number]; hemi: [number, number, number];
  fog: [number, number, number];
  ground: [string, string]; wet: number;
  slab: [string, string]; moss: string; cobble: [string, string];
  mist: number; neon: number; window: number; embers: number; rimChar: number;
  exposure: number; bats: boolean; lightning: boolean;
}

export const MOODS: Record<string, Mood> = {
  dusk: {
    env: { top: 0x2a0f4a, horizon: 0xff5a8a, ground: 0x160a26, key: 0xffc890, rim: 0xff3f9a, fill: 0x6a5aff },
    key: [0xffc49a, 2.1], rim: [0xff3f9a, 2.4], fill: [0x7a6aff, 0.5], hemi: [0xffb0d0, 0x1a0a2e, 0.42],
    fog: [0x6a2460, 18, 50], ground: ['#1c0c2e', '#3a1a4e'], wet: 0.34,
    slab: ['#75608f', '#5d4a78'], moss: '#3fd0b8', cobble: ['#4a3a62', '#7a6a92'],
    mist: 0xff7aa8, neon: 0x39e6ff, window: 0xffb648, embers: 0xffa24a, rimChar: 0xff4fa8, exposure: 1.0, bats: true, lightning: false,
  },
  grave: {
    env: { top: 0x080a24, horizon: 0x2a6a8a, ground: 0x06080f, key: 0xbfefff, rim: 0x35e0d0, fill: 0x5a4aa0 },
    key: [0xb8ecff, 1.9], rim: [0x35e0d0, 2.2], fill: [0x6a5ab8, 0.45], hemi: [0x9ad8f0, 0x0a0c1a, 0.4],
    fog: [0x16304a, 14, 42], ground: ['#0c1220', '#1c2c40'], wet: 0.4,
    slab: ['#56707c', '#435a68'], moss: '#6dffb0', cobble: ['#2c3c4c', '#5c7484'],
    mist: 0x8fe0f0, neon: 0x39e6ff, window: 0xffd27a, embers: 0x9af0ff, rimChar: 0x4ff0e0, exposure: 1.05, bats: true, lightning: true,
  },
  neon: {
    env: { top: 0x04060f, horizon: 0x24308a, ground: 0x04040a, key: 0xa8c0ff, rim: 0xff3fd0, fill: 0x39d9ff },
    key: [0xa8bcff, 1.7], rim: [0xff3fd0, 2.6], fill: [0x39d9ff, 0.6], hemi: [0x8a9aff, 0x06060c, 0.38],
    fog: [0x0c1436, 14, 40], ground: ['#080a16', '#171a30'], wet: 0.62,
    slab: ['#3f4c78', '#30395e'], moss: '#39d9ff', cobble: ['#1c2038', '#44507a'],
    mist: 0x6a7aff, neon: 0xff3fd0, window: 0x39e6ff, embers: 0xff6ad0, rimChar: 0xff4fd8, exposure: 1.1, bats: false, lightning: false,
  },
  toxic: {
    env: { top: 0x1a0733, horizon: 0x7a2ad0, ground: 0x0a0416, key: 0xe6dcff, rim: 0x9ae03a, fill: 0x8a4aff },
    key: [0xe6e0ff, 1.7], rim: [0xb6ff3d, 1.35], fill: [0x9a5aff, 0.8], hemi: [0xb8a0ff, 0x10061e, 0.5],
    fog: [0x3a1a70, 14, 42], ground: ['#140a26', '#2a1646'], wet: 0.46,
    slab: ['#5e4e8c', '#493a72'], moss: '#b6ff3d', cobble: ['#2e2050', '#5e4e8a'],
    mist: 0xa8ff6a, neon: 0xb6ff3d, window: 0xb6ff3d, embers: 0xb6ff3d, rimChar: 0xb6ff3d, exposure: 1.02, bats: true, lightning: true,
  },
  ruins2: {
    env: { top: 0x5a1a4a, horizon: 0xff8a2a, ground: 0x180a1e, key: 0xffd08a, rim: 0xff5a1e, fill: 0x8a4aff },
    key: [0xffc47a, 2.2], rim: [0xff5a1e, 2.3], fill: [0x8a5aff, 0.5], hemi: [0xffc0a0, 0x1c0a24, 0.44],
    fog: [0xa04a3a, 16, 46], ground: ['#26122c', '#46203e'], wet: 0.26,
    slab: ['#86687a', '#6c5264'], moss: '#ffb23d', cobble: ['#4a2a44', '#8a6474'],
    mist: 0xffa860, neon: 0xff5a8a, window: 0xff7a2a, embers: 0xffb24a, rimChar: 0xff6a3a, exposure: 1.0, bats: true, lightning: false,
  },
};

/* ------------------------------------------------------------------ procedural PBR maps */

/** Where the painted sky stands: far behind the fence, so the ruins in between give the set depth. */
export const FAR_Z = -12.5;

const hex = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const sstep = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** Tileable value-noise fbm over a size×size grid. */
function fbm(size: number, period: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 0.5, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const P = period << o, r = rng(seed + o * 101), lat = new Float32Array(P * P);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const k = P / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, wy = ty * ty * (3 - 2 * ty), ya = (y0 % P) * P, yb = ((y0 + 1) % P) * P;
      for (let x = 0; x < size; x++) {
        const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, wx = tx * tx * (3 - 2 * tx), xa = x0 % P, xb = (x0 + 1) % P;
        const a = lat[ya + xa] + (lat[ya + xb] - lat[ya + xa]) * wx, b = lat[yb + xa] + (lat[yb + xb] - lat[yb + xa]) * wx;
        out[y * size + x] += (a + (b - a) * wy) * amp;
      }
    }
    norm += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

interface Maps { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

/** Packs colour, height and roughness arrays into the three textures a standard material needs. */
function pack(w: number, h: number, col: Uint8ClampedArray, height: Float32Array, rough: Float32Array, strength: number, tile: boolean): Maps {
  const tex = (data: Uint8ClampedArray, srgb: boolean) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.putImageData(new ImageData(data as unknown as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const nrm = new Uint8ClampedArray(w * h * 4), rgh = new Uint8ClampedArray(w * h * 4);
  const at = (x: number, y: number) => height[(tile ? (y + h) % h : Math.min(Math.max(y, 0), h - 1)) * w + (tile ? (x + w) % w : Math.min(Math.max(x, 0), w - 1))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let nx = -(at(x + 1, y) - at(x - 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.sqrt(nx * nx + ny * ny + 1);
    nx /= l; ny /= l;
    nrm[i] = nx * 127.5 + 127.5; nrm[i + 1] = ny * 127.5 + 127.5; nrm[i + 2] = (1 / l) * 127.5 + 127.5; nrm[i + 3] = 255;
    const r = Math.min(Math.max(rough[y * w + x], 0.03), 1) * 255;
    rgh[i] = 255; rgh[i + 1] = r; rgh[i + 2] = 0; rgh[i + 3] = 255;
  }
  return { map: tex(col, true), normalMap: tex(nrm, false), roughnessMap: tex(rgh, false) };
}

/** Wet, cracked earth with standing puddles that mirror the sky. */
function mudMaps(m: Mood, seed: number): Maps {
  const S = 512, base = fbm(S, 4, 6, seed), low = fbm(S, 6, 3, seed + 7), cr = fbm(S, 9, 3, seed + 13), fine = fbm(S, 64, 2, seed + 21);
  const c0 = hex(m.ground[0]), c1 = hex(m.ground[1]);
  const col = new Uint8ClampedArray(S * S * 4), height = new Float32Array(S * S), rough = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    // the bank slopes down gently into the water: a hard edge here drew bright contour lines
    const lv = low[i] + m.wet * 0.16, pud = sstep(0.47, 0.42, lv), bank = sstep(0.62, 0.42, lv);
    const crack = sstep(0.9, 0.985, 1 - Math.abs(cr[i] * 2 - 1)) * (1 - bank);
    const h = base[i] * 0.8 + fine[i] * 0.2;
    height[i] = (h - crack * 0.35) * (1 - bank);
    const k = (0.6 + h * 0.75) * (1 - crack * 0.6) * (1 - pud * 0.2);
    col[i * 4] = (c0[0] + (c1[0] - c0[0]) * h) * k; col[i * 4 + 1] = (c0[1] + (c1[1] - c0[1]) * h) * k; col[i * 4 + 2] = (c0[2] + (c1[2] - c0[2]) * h) * k; col[i * 4 + 3] = 255;
    rough[i] = (0.96 - h * 0.2) * (1 - pud) + 0.5 * pud;   // any smoother and a puddle under the rim light burns white
  }
  return pack(S, S, col, height, rough, 6, true);
}

/** Rounded cobbles with wet joints. */
function cobbleMaps(m: Mood, seed: number): Maps {
  const S = 512, K = 10, r = rng(seed), sites: number[] = [], tone: number[] = [];
  for (let i = 0; i < K * K; i++) { sites.push(((i % K) + 0.2 + r() * 0.6) / K, (Math.floor(i / K) + 0.2 + r() * 0.6) / K); tone.push(r()); }
  const n = fbm(S, 16, 4, seed + 3), c0 = hex(m.cobble[0]), c1 = hex(m.cobble[1]);
  const col = new Uint8ClampedArray(S * S * 4), height = new Float32Array(S * S), rough = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, cx = Math.floor(u * K), cy = Math.floor(v * K);
    let f1 = 9, f2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = (cx + i + K) % K, gy = (cy + j + K) % K, s = gy * K + gx;
      let dx = Math.abs(sites[s * 2] - u), dy = Math.abs(sites[s * 2 + 1] - v);
      if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy;
      const d = Math.sqrt(dx * dx + dy * dy * 1.6);
      if (d < f1) { f2 = f1; f1 = d; id = s; } else if (d < f2) f2 = d;
    }
    const i = y * S + x, edge = sstep(0.002, 0.016, f2 - f1), dome = edge * (0.72 + 0.28 * sstep(0.09, 0, f1)) * (0.85 + n[i] * 0.3);
    height[i] = dome;
    const t = tone[id] * 0.7 + n[i] * 0.3, k = 0.5 + edge * 0.6;
    col[i * 4] = (c0[0] + (c1[0] - c0[0]) * t) * k; col[i * 4 + 1] = (c0[1] + (c1[1] - c0[1]) * t) * k; col[i * 4 + 2] = (c0[2] + (c1[2] - c0[2]) * t) * k; col[i * 4 + 3] = 255;
    rough[i] = edge * (0.55 + n[i] * 0.4) + (1 - edge) * 0.3;
  }
  return pack(S, S, col, height, rough, 7, true);
}

/** The board: worn stone slabs in a checker, bevelled joints, cracks, moss, puddles and an engraved letter each. */
function slabMaps(m: Mood, cols: number, rows: number, seed: number): Maps {
  const CELL = 112, W = cols * CELL, H = rows * CELL, r = rng(seed);
  const paint = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    draw(ctx);
    return ctx.getImageData(0, 0, W, H).data;
  };
  const cracks: number[][] = [], letters: [string, number, number, number][] = [];
  for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
    letters.push(['ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(r() * 26)], cx * CELL + CELL / 2, ry * CELL + CELL / 2, (r() - 0.5) * 0.3]);
    if (r() < 0.34) {
      const p: number[] = []; let x = cx * CELL + r() * CELL, y = ry * CELL + 6;
      while (y < (ry + 1) * CELL - 6) { p.push(x, y); x += (r() - 0.5) * 26; y += 8 + r() * 16; x = Math.min(Math.max(x, cx * CELL + 6), (cx + 1) * CELL - 6); }
      cracks.push(p);
    }
  }
  const strokeCracks = (ctx: CanvasRenderingContext2D, w: number, style: string) => {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineJoin = 'round';
    for (const p of cracks) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); }
  };
  const heightPx = paint((ctx) => {
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(0, 0, W, H);
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      const x = cx * CELL, y = ry * CELL;
      for (let b = 0; b < 7; b++) { ctx.fillStyle = `rgb(${90 + b * 20},${90 + b * 20},${90 + b * 20})`; ctx.beginPath(); ctx.roundRect(x + 3 + b, y + 3 + b, CELL - 6 - b * 2, CELL - 6 - b * 2, 8); ctx.fill(); }
    }
    ctx.font = `900 ${CELL * 0.52}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [ch, x, y, a] of letters) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 3; ctx.strokeText(ch, 0, 2); ctx.restore(); }
    strokeCracks(ctx, 3, '#404040');
  });
  const colPx = paint((ctx) => {
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      const x = cx * CELL, y = ry * CELL, c = hex(m.slab[(ry + cx) % 2]), j = 0.9 + r() * 0.2;
      ctx.fillStyle = `rgb(${c[0] * j},${c[1] * j},${c[2] * j})`; ctx.fillRect(x, y, CELL, CELL);
      const g = ctx.createRadialGradient(x + CELL / 2, y + CELL / 2, CELL * 0.2, x + CELL / 2, y + CELL / 2, CELL * 0.75);
      g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
      ctx.fillStyle = g; ctx.fillRect(x, y, CELL, CELL);
      for (let k = 0; k < 3; k++) {            // moss creeping in from the joints
        if (r() < 0.5) continue;
        const mx = x + (r() < 0.5 ? r() * 18 : CELL - r() * 18), my = y + r() * CELL, mr = 8 + r() * 16;
        const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
        mg.addColorStop(0, m.moss + 'aa'); mg.addColorStop(1, m.moss + '00');
        ctx.fillStyle = mg; ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 5;
    for (let cx = 0; cx <= cols; cx++) { ctx.beginPath(); ctx.moveTo(cx * CELL, 0); ctx.lineTo(cx * CELL, H); ctx.stroke(); }
    for (let ry = 0; ry <= rows; ry++) { ctx.beginPath(); ctx.moveTo(0, ry * CELL); ctx.lineTo(W, ry * CELL); ctx.stroke(); }
    ctx.font = `900 ${CELL * 0.52}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [ch, x, y, a] of letters) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3; ctx.strokeText(ch, 0, 2); ctx.restore(); }
    strokeCracks(ctx, 2, 'rgba(0,0,0,0.6)');
  });
  const n = fbm(1024, 32, 4, seed + 5), low = fbm(1024, 5, 3, seed + 9);
  const col = new Uint8ClampedArray(W * H * 4), height = new Float32Array(W * H), rough = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, ni = (y % 1024) * 1024 + (x % 1024), g = heightPx[i * 4] / 255;
    const wet = sstep(0.5 - m.wet * 0.2, 0.42 - m.wet * 0.2, low[ni]) * sstep(0.5, 0.8, g);
    height[i] = g * 0.8 + n[ni] * 0.2 * (1 - wet);
    const k = (0.8 + n[ni] * 0.4) * (1 - wet * 0.3);
    col[i * 4] = colPx[i * 4] * k; col[i * 4 + 1] = colPx[i * 4 + 1] * k; col[i * 4 + 2] = colPx[i * 4 + 2] * k; col[i * 4 + 3] = 255;
    rough[i] = (0.62 + n[ni] * 0.34) * (1 - wet) + 0.07 * wet;
  }
  // soften the height once so bevels read as bevels, not steps
  const blur = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; blur[i] = (height[i] * 4 + height[i - 1] + height[i + 1] + height[i - W] + height[i + W]) / 8; }
  return pack(W, H, col, blur, rough, 5, false);
}

/* ------------------------------------------------------------------ props */

/** Wrought iron: spear bars, stone-capped posts and two rails. */
function ironFence(g: SetGeo, x0: number, x1: number, z: number, r: () => number, post: number): void {
  const I = 0x2a2038;
  let i = 0;
  for (let x = x0; x <= x1; x += 0.17, i++) {
    if (i % 11 === 0) {
      g.box(0.24, 1.12, 0.24, post, K.stone, [x, 0.56, z]).box(0.32, 0.09, 0.32, post, K.concrete, [x, 1.15, z]).ball(0.11, post, K.concrete, [x, 1.28, z], 1, 0, 10);
      continue;
    }
    if (r() < 0.05) continue;                       // a missing bar here and there
    const h = 0.84 + (i % 2) * 0.12 + r() * 0.03, lean = (r() - 0.5) * 0.08, dx = Math.sin(-lean) * h;
    g.bar([x, 0, z], [x + dx, h, z], 0.017, I, K.metal, 5);
    g.add(new THREE.ConeGeometry(0.043, 0.16, 4), I, K.metal, [x + dx, h + 0.07, z], [0, 0, lean]).ball(0.026, I, K.metal, [x + dx, h - 0.02, z], 1, 0, 6);
  }
  for (const y of [0.2, 0.74]) g.box(x1 - x0, 0.04, 0.03, I, K.metal, [(x0 + x1) / 2, y, z]);
}

/** A neon sign (or, with `flick` -1, plain lettering) on its own little board. */
function signMesh(s: Sign): THREE.Mesh {
  const plain = s.flick === -1, W = plain ? 128 : 512, H = plain ? 72 : 144, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!, css = '#' + new THREE.Color(s.color).getHexString();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (plain) { x.font = '900 60px "Nunito","Arial Black",sans-serif'; x.fillStyle = css; x.fillText(s.text, W / 2, H / 2 + 4); } else {
    x.fillStyle = 'rgba(6,4,16,.82)'; x.beginPath(); x.roundRect(6, 6, W - 12, H - 12, 22); x.fill();
    x.lineWidth = 4; x.strokeStyle = css; x.shadowColor = css; x.shadowBlur = 14; x.stroke();
    let size = 84; x.font = `900 ${size}px "Luckiest Guy","Arial Black",sans-serif`;
    const fit = (W - 70) / x.measureText(s.text).width; if (fit < 1) size *= fit;
    x.font = `900 ${size}px "Luckiest Guy","Arial Black",sans-serif`;
    for (const [b, w] of [[30, 9], [12, 7]]) { x.shadowBlur = b; x.lineWidth = w; x.strokeText(s.text, W / 2, H / 2 + 5); }
    x.shadowBlur = 0; x.strokeStyle = '#fff'; x.lineWidth = 2.4; x.strokeText(s.text, W / 2, H / 2 + 5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w * H / W), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  m.material.color.setScalar(plain ? 0.9 : 1.9);
  m.position.set(...s.p); m.rotation.set(0, s.yaw ?? 0, s.tilt ?? 0); m.renderOrder = 2;
  m.userData.sign = s;
  return m;
}

/* ------------------------------------------------------------------ the set */

interface Hooks {
  ground: THREE.Mesh; board: THREE.Mesh; stones: THREE.Mesh[]; hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight;
}

/** The way in: in front of the liquid, behind it, and the x of its surface. */
export interface Gate { pos: THREE.Vector3; inside: THREE.Vector3; sheet: number; color: number }

export class Scenery {
  readonly group = new THREE.Group();
  private mats = new Map<string, { mud: Maps; cobble: Maps; slab: Maps; env: THREE.Texture }>();
  private original: { ground: THREE.Material; board: THREE.Material; stones: THREE.Material[] };
  private pbr: { ground: THREE.MeshStandardMaterial; board: THREE.MeshStandardMaterial; stone: THREE.MeshStandardMaterial };
  private rim = new THREE.DirectionalLight(0xffffff, 0);
  private fill = new THREE.DirectionalLight(0xffffff, 0);
  private gateLight = new THREE.PointLight(0xffffff, 0, 9, 1.6);
  private fireLight = new THREE.PointLight(0xffa24a, 0, 6, 1.6);
  private doorLight = new THREE.PointLight(0xffffff, 0, 7, 1.7);
  private mood: Mood | null = null;
  private veil: THREE.ShaderMaterial | null = null;
  private gate: Gate | null = null;
  private gatePulse = 0;
  private beams: THREE.Mesh[] = [];
  private flashes: THREE.Sprite[] = [];
  private signs: THREE.Mesh[] = [];
  private air = makeAir();
  /** Pixels one world unit takes at distance 1: the game keeps it in step with the screen. */
  readonly px = { value: 900 };
  /** The sky material, shown on the game's back wall. */
  readonly sky = skyMaterial();
  private t = 0;
  private flash = 0;
  private nextFlash = 6;
  active = false;

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, private cols: number, private rows: number, private h: Hooks) {
    this.original = { ground: h.ground.material as THREE.Material, board: h.board.material as THREE.Material, stones: h.stones.map((s) => s.material as THREE.Material) };
    this.pbr = {
      ground: frugal(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1.25 })),
      board: frugal(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1.1 })),
      stone: new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1.1 }),
    };
    this.rim.position.set(-5, 6, -11);
    this.fill.position.set(-6, 3, 8);
    // the lights stay in the scene from the start: adding one later recompiles every material
    scene.add(this.rim, this.fill, this.gateLight, this.fireLight, this.doorLight, this.group);
  }

  /** Dresses the set for a scenario; an unknown id leaves the plain yard. */
  apply(id: string): void {
    this.clear();
    const m = MOODS[id];
    this.active = !!m;
    this.mood = m ?? null;
    const h = this.h;
    if (!m) {
      h.ground.material = this.original.ground; h.board.material = this.original.board;
      h.stones.forEach((s, i) => (s.material = this.original.stones[i]));
      for (const l of [this.rim, this.fill, this.gateLight, this.fireLight, this.doorLight]) l.intensity = 0;
      this.scene.environment = null;
      this.renderer.toneMappingExposure = 1.05;
      LOOK.rimK.value = 0;
      return;
    }
    let set = this.mats.get(id);
    if (!set) {
      set = { mud: mudMaps(m, 11), cobble: cobbleMaps(m, 23), slab: slabMaps(m, this.cols, this.rows, 37), env: environment(this.renderer, m.env) };
      this.mats.set(id, set);
    }
    const use = (mat: THREE.MeshStandardMaterial, maps: Maps, rx: number, ry: number, ns: number) => {
      mat.map = maps.map; mat.normalMap = maps.normalMap; mat.roughnessMap = maps.roughnessMap;
      mat.normalScale.set(ns, ns);
      for (const t of [maps.map, maps.normalMap, maps.roughnessMap]) { t.repeat.set(rx, ry); t.needsUpdate = true; }
      mat.needsUpdate = true;
    };
    use(this.pbr.ground, set.mud, 12, 7.3, 1.2);
    use(this.pbr.board, set.slab, 1, 1, 1.5);
    use(this.pbr.stone, set.cobble, 1, 1, 1.3);
    h.ground.material = this.pbr.ground; h.board.material = this.pbr.board;
    h.stones.forEach((s) => {
      // one material per piece so the cobbles keep their size on long and short strips
      const p = (s.geometry as THREE.BoxGeometry).parameters, mat = frugal(this.pbr.stone.clone());
      mat.map = set!.cobble.map.clone(); mat.normalMap = set!.cobble.normalMap.clone(); mat.roughnessMap = set!.cobble.roughnessMap.clone();
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) { t!.repeat.set(p.width / 2.6, p.depth / 2.6); t!.needsUpdate = true; }
      s.material = mat;
    });
    this.scene.environment = set.env;
    this.scene.environmentIntensity = 0.55;
    this.renderer.toneMappingExposure = m.exposure;
    h.hemi.color.set(m.hemi[0]); h.hemi.groundColor.set(m.hemi[1]); h.hemi.intensity = m.hemi[2];
    h.sun.color.set(m.key[0]); h.sun.intensity = m.key[1];
    this.rim.color.set(m.rim[0]); this.rim.intensity = m.rim[1];
    this.fill.color.set(m.fill[0]); this.fill.intensity = m.fill[1];
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) { fog.color.set(m.fog[0]); fog.near = m.fog[1]; fog.far = m.fog[2]; }
    LOOK.rim.value.set(m.rimChar); LOOK.rimK.value = 0.5;
    LOOK.aoTint.value.set(m.env.ground).lerp(new THREE.Color(m.rimChar), 0.12);
    paintSky(this.sky, SKIES[id]);
    this.build(id, m);
  }

  /** Tells the sky what part of it the camera sees, so the moon is always in the picture. */
  frameSky(x0: number, x1: number, y1: number, tall = 1): void { placeMoon(this.sky, x0, x1, y1); this.air.tall.value = tall; }

  private clear(): void {
    for (const c of [...this.group.children]) {
      c.traverse((o) => {
        const ms = o as THREE.Mesh;
        ms.geometry?.dispose?.();
        const mat = ms.material as (THREE.Material & { map?: THREE.Texture | null }) | undefined;
        if (mat) { if (mat.map && !mat.map.userData.shared) mat.map.dispose(); mat.dispose(); }
      });
      this.group.remove(c);
    }
    for (const s of this.h.stones) if (s.material !== this.original.stones[this.h.stones.indexOf(s)] && (s.material as THREE.Material).dispose) {
      const mm = s.material as THREE.MeshStandardMaterial;
      mm.map?.dispose(); mm.normalMap?.dispose(); mm.roughnessMap?.dispose(); mm.dispose();
    }
    this.beams = []; this.flashes = []; this.signs = []; this.veil = null;
  }

  private build(id: string, m: Mood): void {
    const r = rng(77), g = this.group, north = -(this.rows / 2) - 0.85, k = PAINTS[id], time = this.air.t;
    this.air.haze.value.set(k.haze); this.air.hazeK.value = k.hazeK; this.air.moss.value.set(k.moss); this.air.mossK.value = k.mossK;

    const b = compose(id, r, new THREE.Color(m.ground[1]).getHex());
    ironFence(b.near, -5.75, 14, north, r, k.stone);
    ironFence(b.near, 14.2, 21, north, rng(5), k.stone);                                 // only seen with the yard turned
    // the gate stands a little south of the middle lane, square on to the arena: its mouth looks
    // straight down the lanes whatever the angle the yard is seen from
    const gx = this.cols / 2 + 2.35, gz = 0.45, yaw = -Math.PI / 2, size = 0.84, sheet = 0.16 * size;
    b.near.at([gx, 0, gz], [0, yaw, 0], size, () => gateStone(b.near, r, k));
    for (const s of [-1, 1]) { const p = new THREE.Vector3(s * 1.42 * size, 1.0 * size, 0.3 * size).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); b.fires.push({ p: [gx + p.x, p.y, gz + p.z], k: 0.42 }); }

    const mat = setMaterial(this.air);
    const near = new THREE.Mesh(b.near.build(), mat); near.castShadow = near.receiveShadow = true;
    const far = new THREE.Mesh(b.far.build(), mat); far.receiveShadow = false;
    const rise = new THREE.PlaneGeometry(60, 2.2), uv = rise.attributes.uv;               // the strip the graves stand on
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2.2 / 36.5);              // same grain as the yard, or it stretches into lines
    const back = new THREE.Mesh(rise, this.pbr.ground);
    back.rotation.x = -Math.PI / 2; back.position.set(0, -0.015, north - 1.0); back.receiveShadow = true;
    // front to back: what is hidden behind the characters and the houses is never painted
    near.renderOrder = 1; back.renderOrder = 2; far.renderOrder = 3;
    g.add(near, far, back);

    const shape = new THREE.Shape(GATE.map((p) => new THREE.Vector2(p[0], p[1])));
    const veil = liquid(shape, m.neon, time);
    this.veil = veil.material as THREE.ShaderMaterial;
    veil.position.set(gx - sheet, 0, gz); veil.rotation.y = yaw; veil.scale.setScalar(size);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: m.neon, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.set(gx - 0.2, 1.4, gz); glow.scale.set(4.6, 5, 1);
    g.add(veil, glow);
    this.gate = { pos: new THREE.Vector3(gx - 0.75, 0.2, gz), inside: new THREE.Vector3(gx + 0.42, 0.2, gz), sheet: gx - sheet, color: m.neon };
    this.gateLight.color.set(m.neon); this.gateLight.position.set(gx - 0.95, 1.4, gz + 0.2);
    this.doorLight.color.set(k.lit); this.doorLight.position.set(...b.door);
    const f0 = b.fires[0]?.p ?? [4, 0, north - 1];
    this.fireLight.color.set(m.embers); this.fireLight.position.set(f0[0], f0[1] + 0.8, f0[2] + 0.5);

    g.add(flames(b.fires, m.embers, time), vapour(b.puffs, b.banks, time), flecks(m.embers, 150, 170, FAR_Z, time, this.px));
    if (m.bats) g.add(bats(8, -9.4, 2.2, 4.4, 0x0a0412, time));
    for (const s of b.signs) { const sm = signMesh(s); this.signs.push(sm); g.add(sm); }

    // searchlights sweeping the smoke, pivoting on the skyline
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.9, 9, 0, 0.9, 9, 0], 3));
    beamGeo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
    for (const [bx, ph] of id === 'grave' ? [] : [[-6.5, 0], [7.2, 2.1]]) {
      const bm = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(m.window), vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      bm.position.set(bx * 1.5, 1.2, FAR_Z + 1.4); bm.scale.set(1.4, 1.2, 1); bm.userData.ph = ph; bm.renderOrder = -5;
      g.add(bm); this.beams.push(bm);
    }
    // something exploding far away, now and then
    for (let i = 0; i < 2; i++) {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: new THREE.Color(m.embers).multiplyScalar(1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      f.position.set(0, 1.8, FAR_Z + 1.2); f.scale.set(9, 5, 1); f.userData = { next: 3 + r() * 6, t: 9 }; f.renderOrder = -6;
      g.add(f); this.flashes.push(f);
    }
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
    for (const o of [...this.beams, ...this.flashes]) o.matrixAutoUpdate = true;
  }

  /** After a lost WebGL context the painted lighting (a render target) comes back empty: paint it again. */
  restoreEnv(): void {
    for (const [id, set] of this.mats) {
      const m = MOODS[id];
      if (!m) continue;
      set.env.dispose();
      set.env = environment(this.renderer, m.env);
      if (this.mood === m) this.scene.environment = set.env;
    }
  }

  /** Where the horde climbs out (null when the classic set is on). */
  gateMouth(): Gate | null { return this.active && this.gate ? { ...this.gate, pos: this.gate.pos.clone(), inside: this.gate.inside.clone() } : null; }
  /** Someone breaks through the liquid: it boils over and rings run out from where they came. */
  pulseGate(): void {
    this.gatePulse = 1;
    const h = this.veil?.uniforms.hits!.value as THREE.Vector3[] | undefined;
    if (h) { const o = h.reduce((a, b) => (b.z > a.z ? b : a)); o.set((Math.random() - 0.5) * 0.3, 1.15 + Math.random() * 0.3, 0); }   // the oldest ring gives way
  }

  update(dt: number): void {
    const m = this.mood;
    if (!m) return;
    this.t += dt;
    const t = this.t;
    this.air.t.value = t; this.sky.uniforms.t!.value = t;
    // neon hum and the odd flicker
    const hum = 0.9 + Math.sin(t * 31) * 0.04 + (Math.sin(t * 2.3) > 0.985 ? -0.5 : 0);
    this.gatePulse = Math.max(0, this.gatePulse - dt * 1.6);
    this.gateLight.intensity = 13 * hum + this.gatePulse * 12;
    if (this.veil) { this.veil.uniforms.pulse!.value = this.gatePulse; for (const h of this.veil.uniforms.hits!.value as THREE.Vector3[]) h.z += dt; }
    this.fireLight.intensity = 7 + Math.sin(t * 13) * 1.6 + Math.sin(t * 7.1) * 1.2;
    this.doorLight.intensity = 3.4 + Math.sin(t * 7.3) * 0.3;
    for (const s of this.signs) {
      const f = (s.userData.sign as Sign).flick ?? 0;
      if (f < 0) continue;
      const off = f && Math.sin(t * 1.9 + f * 20) > 0.93 && Math.sin(t * 37) > -0.3;
      (s.material as THREE.MeshBasicMaterial).color.setScalar(off ? 0.22 : 1.35 * hum);
    }
    for (const b of this.beams) b.rotation.z = Math.sin(t * 0.23 + b.userData.ph) * 0.75;
    for (const f of this.flashes) {
      const d = f.userData; d.t += dt;
      if (d.t > d.next) { d.t = 0; d.next = 4 + Math.random() * 9; f.position.x = -15 + Math.random() * 30; f.position.y = 1.0 + Math.random() * 1.4; }
      f.visible = d.t < 0.9;
      if (f.visible) (f.material as THREE.SpriteMaterial).opacity = 0.7 * Math.exp(-d.t * 5) * (0.6 + 0.4 * Math.sin(d.t * 40));
    }
    if (m.lightning) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) { this.flash = 1; this.nextFlash = 7 + Math.random() * 12; }
      if (this.flash > 0) {
        this.flash = Math.max(0, this.flash - dt * 2.6);
        const f = this.flash > 0.72 || (this.flash > 0.3 && this.flash < 0.48) ? 1 : 0;
        this.h.hemi.intensity = m.hemi[2] + f * 1.2;
        this.sky.uniforms.flash!.value = f;
      }
    }
  }

  dispose(): void {
    this.clear();
    this.sky.dispose();
    for (const s of this.mats.values()) { for (const mp of [s.mud, s.cobble, s.slab]) { mp.map.dispose(); mp.normalMap.dispose(); mp.roughnessMap.dispose(); } s.env.dispose(); }
    this.mats.clear();
  }
}

const soft = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d')!, g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); t.userData.shared = true; // module-level cache: never freed per game
    return t;
  };
})();
