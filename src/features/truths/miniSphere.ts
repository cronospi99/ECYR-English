/* The sphere of hexagonal tiles, drawn on a plain canvas from numbers (how full, how bright, how broken, which
   angle). The real one (sphere.ts) is a live simulation in WebGL that only runs forward; the tutorial needs one
   that can show any instant, so its bar can go backwards. */

interface Tile { n: [number, number, number]; v: [number, number, number][]; patch: number; order: number; seed: number }
const N = 460;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const norm = (v: number[]): [number, number, number] => { const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1; return [v[0]! / l, v[1]! / l, v[2]! / l]; };
const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];

/** The tiles, split in `patches` areas: one per sentence. */
export function buildTiles(patches: number): Tile[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const spot = (i: number, n: number): [number, number, number] => { const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = golden * i; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  // spread the areas around the ball, in an order that jumps from side to side
  const seeds = Array.from({ length: patches }, (_, i) => spot(i, patches)).map((s, i) => ({ s, r: rand(i + 5) })).sort((a, b) => a.r - b.r).map((x) => x.s);
  const size = Math.sqrt((4 * Math.PI) / N) * 0.64;
  return Array.from({ length: N }, (_, i) => {
    const n = spot(i, N);
    let patch = 0, best = -2;
    seeds.forEach((s, k) => { const d = s[0] * n[0] + s[1] * n[1] + s[2] * n[2]; if (d > best) { best = d; patch = k; } });
    const u = norm(cross(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], n)), w = cross(n, u);
    const v = Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2 + 0.26, c = Math.cos(a) * size, s = Math.sin(a) * size; return [n[0] + u[0] * c + w[0]! * s, n[1] + u[1] * c + w[1]! * s, n[2] + u[2] * c + w[2]! * s] as [number, number, number]; });
    return { n, v, patch, order: clamp01((1 - best) * patches * 0.45), seed: rand(i + 900) };
  });
}

export interface SphereLook {
  /** Areas filled so far (2.5 = two and a half). */
  filled: number;
  /** Colour of each area. */
  colors: string[];
  angle: number;
  /** 0–1: the light inside. */
  glow: number;
  /** 0–1: in pieces. */
  burst: number;
}

const rgb = new Map<string, [number, number, number]>();
function parse(hex: string): [number, number, number] {
  let c = rgb.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; rgb.set(hex, c); }
  return c;
}

/** Draws it centred on a square canvas of `px` device pixels. */
export function drawSphere(g: CanvasRenderingContext2D, px: number, tiles: Tile[], o: SphereLook) {
  g.clearRect(0, 0, px, px);
  const C = px / 2, R = px * 0.3, cam = 4.2;
  const ca = Math.cos(o.angle), sa = Math.sin(o.angle), tilt = 0.36, ct = Math.cos(tilt), st = Math.sin(tilt);
  const rot = (p: readonly number[]): [number, number, number] => { const x = p[0]! * ca + p[2]! * sa, z = -p[0]! * sa + p[2]! * ca, y = p[1]!; return [x, y * ct - z * st, y * st + z * ct]; };
  const proj = (p: readonly number[]): [number, number] => { const k = cam / (cam - p[2]!); return [C + p[0]! * R * k, C - p[1]! * R * k]; };
  const solid = 1 - o.burst;

  // light around it
  const halo = g.createRadialGradient(C, C, R * 0.5, C, C, R * 1.62);
  halo.addColorStop(0, `rgba(255,214,130,${0.2 + 0.3 * o.glow})`); halo.addColorStop(0.55, `rgba(255,150,70,${0.07 + 0.17 * o.glow})`); halo.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = halo; g.fillRect(0, 0, px, px);

  // the two orbits: far half first, near half after the ball
  const orbit = (k: number, near: boolean) => {
    const dir = k ? -1 : 1, r = 1.34 + k * 0.1, tl = k ? -0.55 : 0.42, lean = 0.34;
    g.beginPath();
    for (let a = 0; a <= 32; a++) {
      const th = (a / 32) * Math.PI + (near ? 0 : Math.PI), x = Math.cos(th) * r, y = -Math.sin(th) * r * lean;
      const X = C + (x * Math.cos(tl) - y * Math.sin(tl)) * R, Y = C - (x * Math.sin(tl) + y * Math.cos(tl)) * R;
      if (a) g.lineTo(X, Y); else g.moveTo(X, Y);
    }
    g.strokeStyle = `rgba(247,233,195,${(near ? 0.75 : 0.3) * solid})`; g.lineWidth = px * 0.0042; g.stroke();
    const th = ((o.angle * 1.9 * dir + k * 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (th < Math.PI === near) {
      const x = Math.cos(th) * r, y = -Math.sin(th) * r * lean, X = C + (x * Math.cos(tl) - y * Math.sin(tl)) * R, Y = C - (x * Math.sin(tl) + y * Math.cos(tl)) * R;
      const e = g.createRadialGradient(X, Y, 0, X, Y, px * 0.026);
      e.addColorStop(0, `rgba(255,255,255,${solid})`); e.addColorStop(0.35, `rgba(255,214,107,${0.9 * solid})`); e.addColorStop(1, 'rgba(255,182,39,0)');
      g.fillStyle = e; g.fillRect(X - px * 0.03, Y - px * 0.03, px * 0.06, px * 0.06);
    }
  };
  if (solid > 0.02) { orbit(0, false); orbit(1, false); }

  // dark core, so the far tiles don't show through the gaps
  if (solid > 0.02) {
    const core = g.createRadialGradient(C, C, 0, C, C, R);
    const hot = o.glow * solid;
    core.addColorStop(0, `rgba(${Math.round(24 + 231 * hot)},${Math.round(28 + 200 * hot)},${Math.round(24 + 120 * hot)},${solid})`); core.addColorStop(1, `rgba(12,16,13,${solid})`);
    g.fillStyle = core; g.beginPath(); g.arc(C, C, R * 0.985, 0, Math.PI * 2); g.fill();
  }

  const L = norm([-0.45, 0.72, 0.62]);
  const list = tiles.map((tile) => ({ tile, n: rot(tile.n) })).filter((x) => o.burst > 0 || x.n[2] > -0.12).sort((a, b) => a.n[2] - b.n[2]);
  for (const { tile, n } of list) {
    const land = clamp01((o.filled - tile.patch) * 1.7 - tile.order * 0.7); // the area fills from its middle outwards
    const fly = o.burst * o.burst * (1.1 + tile.seed * 2.4), out = (land > 0 && land < 1 ? (1 - land) * 0.45 : 0) + fly;
    const col = land > 0 ? parse(o.colors[tile.patch % o.colors.length]!) : [38, 46, 58];
    const lit = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
    const spec = Math.pow(lit, 26) * 0.85, rim = Math.pow(1 - Math.abs(n[2]), 3) * 0.35;
    const k = land > 0 ? 0.42 + 0.62 * lit + 0.2 * o.glow : 0.45 + 0.5 * lit;
    const w = 255 * (land > 0 ? spec * (1 - 0.4 * o.glow) + rim * 0.4 + o.glow * 0.05 : spec * 0.3 + rim * 0.25);
    const fade = o.burst > 0 ? clamp01(1.5 - o.burst * 1.5) : 1;
    if (fade <= 0) continue;
    g.fillStyle = `rgba(${Math.min(255, col[0]! * k + w) | 0},${Math.min(255, col[1]! * k + w) | 0},${Math.min(255, col[2]! * k + w) | 0},${(land > 0 ? 0.35 + 0.65 * land : 0.9) * fade})`;
    const s = 1 + 0.1 * bumpAt(land), spin = o.burst * tile.seed * 5, cs = Math.cos(spin), sn = Math.sin(spin);
    const [cx, cy] = proj([n[0] * (1 + out), n[1] * (1 + out), n[2] * (1 + out)]);
    g.beginPath();
    tile.v.forEach((v, i) => {
      const r = rot(v), [x, y] = proj([r[0] + n[0] * out, r[1] + n[1] * out, r[2] + n[2] * out]);
      const dx = (x - cx) * s, dy = (y - cy) * s, X = cx + dx * cs - dy * sn, Y = cy + dx * sn + dy * cs;
      if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
    });
    g.closePath(); g.fill();
    // a dark joint between tiles keeps every colour readable, also when the sphere is lit
    g.strokeStyle = `rgba(9,12,10,${0.75 * fade})`; g.lineWidth = px * 0.0024; g.stroke();
  }
  if (solid > 0.02) { orbit(0, true); orbit(1, true); }

  // the flash as it breaks
  const flash = o.burst > 0 && o.burst < 0.5 ? Math.sin((o.burst / 0.5) * Math.PI) : 0;
  if (flash > 0) {
    const f = g.createRadialGradient(C, C, 0, C, C, C);
    f.addColorStop(0, `rgba(255,250,232,${0.7 * flash})`); f.addColorStop(0.24, `rgba(255,214,130,${0.26 * flash})`); f.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = f; g.fillRect(0, 0, px, px);
  }
}
const bumpAt = (k: number) => Math.sin(Math.PI * clamp01(k));
