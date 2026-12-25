/**
 * Iconos de las tarjetas de Wear Them! hechos con la misma ropa 3D que lleva el personaje Rocketbox:
 * la prenda sola, en pose de maniquí invisible (brazos bajados), vista de 3/4 y con luz de estudio.
 * Se rasteriza en la CPU (z-buffer con supermuestreo y fondo transparente), así no compite con el WebGL
 * del personaje y sale igual en todos los equipos. `renderGarmentIcon` es puro (se prueba en Node).
 */
import * as T from 'three';
import type { BodyIndex } from '@/lib/characters/garments';
import type { Garment, Part } from './outfit3d';

export interface IconImage { width: number; height: number; data: Uint8ClampedArray }

/** Ranura de la prenda 3D para cada capa de wearData. */
export function slotForLayer(layer: string): string {
  switch (layer) {
    case 'outer': return 'outer';
    case 'top': return 'top';
    case 'bottoms': return 'bottoms';
    case 'shoes': return 'feet';
    case 'hands': return 'hands';
    case 'hat': case 'ears': case 'glasses': case 'earrings': return 'head';
    case 'scarf': case 'tie': case 'necklace': case 'watch': return 'neck';
    case 'bag': case 'umbrella': case 'backpack': return 'carry';
    case 'jewel': return 'neck';
    default: return layer;
  }
}

/** Qué lado se muestra de una prenda que va a pares en las manos (un guante, un mitón, el reloj). */
export type Side = 'both' | 'one';

export interface IconView { side: Side; yaw?: number; pitch?: number }

/** Cómo se mira cada prenda en su tarjeta: las de la cabeza un poco desde arriba, los pares de a uno. */
export function iconView(key: string, slot: string, layer: string): IconView {
  if (key === 'watch') return { side: 'one', yaw: 1.25, pitch: 0.2 };
  if (key === 'bracelet') return { side: 'one', yaw: -0.6, pitch: 0.95 };
  if (slot === 'hands' || key === 'earrings') return { side: 'one' };
  if (layer === 'glasses') return { side: 'both', yaw: 0.5, pitch: 0.2 };
  if (key === 'backpack') return { side: 'both', yaw: 2.5, pitch: 0.14 };
  if (key === 'bowTie') return { side: 'both', yaw: 0.25, pitch: 0.1 };
  if (key === 'tie') return { side: 'both', yaw: 0.1, pitch: 0.06 };
  if (key === 'headband') return { side: 'both', yaw: 0.15, pitch: 0.3 };
  if (key === 'cap') return { side: 'both', yaw: 0.7, pitch: 0.3 };
  if (layer === 'hat' || layer === 'ears') return { side: 'both', pitch: 0.45 };
  return { side: 'both' };
}

interface Mesh { pos: Float32Array; nrm: Float32Array; idx: Uint32Array; rgb: [number, number, number]; fabric: Part['fabric'] }

const lin = (c: number) => Math.pow(c, 2.2);
const hexLin = (h: number): [number, number, number] => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

/** Brillo y aspereza de cada tela para la luz de estudio del icono. */
function look(f: Part['fabric']): { spec: number; shin: number; sheen: number } {
  switch (f) {
    case 'leather': case 'boot': return { spec: 0.32, shin: 36, sheen: 0 };
    case 'rain': case 'nylon': return { spec: 0.26, shin: 28, sheen: 0 };
    case 'plastic': return { spec: 0.4, shin: 60, sheen: 0 };
    case 'gold': case 'silver': return { spec: 0.9, shin: 70, sheen: 0 };
    case 'lens': case 'glass': return { spec: 0.8, shin: 90, sheen: 0 };
    case 'silk': return { spec: 0.22, shin: 22, sheen: 0.18 };
    case 'sole': case 'rubber': case 'sneaker': return { spec: 0.12, shin: 16, sheen: 0 };
    case 'knit': case 'wool': case 'fur': case 'suede': return { spec: 0.03, shin: 6, sheen: 0.3 };
    default: return { spec: 0.06, shin: 10, sheen: 0.14 };
  }
}

const ARM = /_(L|R)_(UpperArm|Forearm|Hand|Finger)/;

/**
 * Lleva la prenda de la pose de reposo (brazos en cruz) a la de maniquí: cada brazo gira desde el hombro
 * hasta quedar casi vertical, mezclado por el peso de piel de la cadena del brazo (sin cortes en el hombro).
 */
function poseArms(body: BodyIndex, geo: T.BufferGeometry, pos: Float32Array, nrm: Float32Array) {
  const SI = geo.attributes.skinIndex as T.BufferAttribute | undefined;
  const SW = geo.attributes.skinWeight as T.BufferAttribute | undefined;
  if (!SI || !SW) return;
  const side = body.jointNames.map((n) => { const m = ARM.exec(n); return m ? (m[1] === 'L' ? 1 : 2) : 0; });
  const rot = (pts: T.Vector3[], sgn: number) => {
    const sh = pts[0]!, wr = pts[2] ?? pts[pts.length - 1]!;
    const from = wr.clone().sub(sh).normalize();
    const to = new T.Vector3(sgn * Math.sin(0.3), -Math.cos(0.3), 0.06).normalize();
    return { p: sh, q: new T.Quaternion().setFromUnitVectors(from, to) };
  };
  const R = [null, rot(body.marks.arm.L, 1), rot(body.marks.arm.R, -1)] as const;
  const v = new T.Vector3(), n = new T.Vector3(), v2 = new T.Vector3(), n2 = new T.Vector3();
  for (let i = 0; i < SI.count; i++) {
    let a = 0, s = 0;
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k);
      const j = side[SI.getComponent(i, k)] ?? 0;
      if (w > 0 && j) { a += w; s = j; }
    }
    if (a <= 1e-4 || !s) continue;
    const r = R[s]!;
    a = Math.min(1, a);
    v.fromArray(pos, i * 3); n.fromArray(nrm, i * 3);
    v2.copy(v).sub(r.p).applyQuaternion(r.q).add(r.p);
    n2.copy(n).applyQuaternion(r.q);
    v.lerp(v2, a); n.lerp(n2, a).normalize();
    v.toArray(pos, i * 3); n.toArray(nrm, i * 3);
  }
}

function meshOf(body: BodyIndex, part: Part, toWorld: T.Matrix4, nMat: T.Matrix3): Mesh | null {
  const geo = part.geo;
  const P = geo.attributes.position as T.BufferAttribute | undefined;
  if (!P) return null;
  const n = P.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  const N = geo.attributes.normal as T.BufferAttribute | undefined;
  const v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i);
    if (!part.hang) v.applyMatrix4(toWorld);
    v.toArray(pos, i * 3);
    if (N) { v.fromBufferAttribute(N, i); if (!part.hang) v.applyMatrix3(nMat); v.normalize().toArray(nrm, i * 3); }
  }
  const idx = geo.index ? Uint32Array.from(geo.index.array as ArrayLike<number>) : Uint32Array.from({ length: n }, (_, i) => i);
  if (!N) {
    for (let q = 0; q < idx.length; q += 3) {
      const a = idx[q]! * 3, b = idx[q + 1]! * 3, c = idx[q + 2]! * 3;
      const e1x = pos[b]! - pos[a]!, e1y = pos[b + 1]! - pos[a + 1]!, e1z = pos[b + 2]! - pos[a + 2]!;
      const e2x = pos[c]! - pos[a]!, e2y = pos[c + 1]! - pos[a + 1]!, e2z = pos[c + 2]! - pos[a + 2]!;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      for (const k of [a, b, c]) { nrm[k] = nrm[k]! + nx; nrm[k + 1] = nrm[k + 1]! + ny; nrm[k + 2] = nrm[k + 2]! + nz; }
    }
    for (let i = 0; i < n; i++) { v.fromArray(nrm, i * 3).normalize().toArray(nrm, i * 3); }
  }
  if (!part.hang) poseArms(body, geo, pos, nrm);
  return { pos, nrm, idx, rgb: hexLin(part.color), fabric: part.fabric };
}

/** Deja solo un lado (el que tiene más malla) de una prenda que va a pares en las manos. */
function oneSide(meshes: Mesh[]): Mesh[] {
  let l = 0, r = 0;
  for (const m of meshes) for (let i = 0; i < m.pos.length; i += 3) { if (m.pos[i]! > 0) l++; else r++; }
  const keepL = l > r;
  return meshes.map((m) => {
    const keep: number[] = [];
    for (let q = 0; q < m.idx.length; q += 3) {
      const cx = m.pos[m.idx[q]! * 3]! + m.pos[m.idx[q + 1]! * 3]! + m.pos[m.idx[q + 2]! * 3]!;
      if ((cx > 0) === keepL) keep.push(m.idx[q]!, m.idx[q + 1]!, m.idx[q + 2]!);
    }
    return { ...m, idx: Uint32Array.from(keep) };
  }).filter((m) => m.idx.length);
}

/**
 * Dibuja la prenda sola. `yaw` gira la vista (3/4 por defecto); la cámara mira un poco desde arriba.
 * Devuelve RGBA (sRGB, alfa premultiplicado no) de `size`×`size`.
 */
export function renderGarmentIcon(body: BodyIndex, g: Garment, o: { size?: number; side?: Side; yaw?: number; pitch?: number; ss?: number } = {}): IconImage {
  const size = o.size ?? 256, SS = o.ss ?? 3;
  const toWorld = body.toRaw.clone().invert();
  const nMat = new T.Matrix3().getNormalMatrix(toWorld);
  let meshes = g.parts.filter((p) => p.fabric !== 'skin').map((p) => meshOf(body, p, toWorld, nMat)).filter((m): m is Mesh => !!m);
  if (o.side === 'one') meshes = oneSide(meshes);
  const W = size * SS;
  const yaw = o.yaw ?? 0.42, pitch = o.pitch ?? 0.16;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // a cámara (ortográfica): giro en Y y luego inclinación en X; la cámara mira hacia −Z
  const cam = (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  const proj = meshes.map((m) => {
    const n = m.pos.length / 3;
    const p = new Float32Array(n * 3), nn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const c = cam(m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!);
      p[i * 3] = c[0]; p[i * 3 + 1] = c[1]; p[i * 3 + 2] = c[2];
      const d = cam(m.nrm[i * 3]!, m.nrm[i * 3 + 1]!, m.nrm[i * 3 + 2]!);
      nn[i * 3] = d[0]; nn[i * 3 + 1] = d[1]; nn[i * 3 + 2] = d[2];
    }
    return { m, p, nn };
  });
  // encuadre: la caja de lo que se dibuja, centrada, con margen
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const { m, p } of proj) for (let q = 0; q < m.idx.length; q++) {
    const i = m.idx[q]! * 3;
    x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!);
  }
  const out = new Uint8ClampedArray(size * size * 4);
  if (!Number.isFinite(x0)) return { width: size, height: size, data: out };
  const span = Math.max(x1 - x0, y1 - y0) * 1.14 || 1;
  const k = W / span, ox = (x0 + x1) / 2, oy = (y0 + y1) / 2;
  const sx = (x: number) => (x - ox) * k + W / 2, syy = (y: number) => W / 2 - (y - oy) * k;

  const col = new Float32Array(W * W * 3), alpha = new Float32Array(W * W), depth = new Float32Array(W * W).fill(-Infinity);
  // luces de estudio (espacio de cámara): principal arriba-izquierda, relleno a la derecha, contraluz arriba-atrás
  const nrmz = (a: number[]) => { const l = Math.hypot(a[0]!, a[1]!, a[2]!); return a.map((x) => x / l) as [number, number, number]; };
  const KEY = nrmz([-0.55, 0.62, 0.56]), FILL = nrmz([0.7, 0.15, 0.45]), RIM = nrmz([0.15, 0.55, -0.82]);
  const H = nrmz([KEY[0], KEY[1], KEY[2] + 1]);

  const pass = (glassy: boolean) => {
    for (const { m, p, nn } of proj) {
      const isGlass = m.fabric === 'lens' || m.fabric === 'glass';
      if (isGlass !== glassy) continue;
      const L = look(m.fabric);
      const idx = m.idx;
      for (let q = 0; q < idx.length; q += 3) {
        const a = idx[q]! * 3, b = idx[q + 1]! * 3, c = idx[q + 2]! * 3;
        const X0 = sx(p[a]!), Y0 = syy(p[a + 1]!), X1 = sx(p[b]!), Y1 = syy(p[b + 1]!), X2 = sx(p[c]!), Y2 = syy(p[c + 1]!);
        const area = (X1 - X0) * (Y2 - Y0) - (X2 - X0) * (Y1 - Y0);
        if (Math.abs(area) < 1e-9) continue;
        const mx = Math.max(0, Math.floor(Math.min(X0, X1, X2))), Mx = Math.min(W - 1, Math.ceil(Math.max(X0, X1, X2)));
        const my = Math.max(0, Math.floor(Math.min(Y0, Y1, Y2))), My = Math.min(W - 1, Math.ceil(Math.max(Y0, Y1, Y2)));
        for (let py = my; py <= My; py++) for (let px = mx; px <= Mx; px++) {
          const X = px + 0.5, Y = py + 0.5;
          const b0 = ((X1 - X) * (Y2 - Y) - (X2 - X) * (Y1 - Y)) / area;
          const b1 = ((X2 - X) * (Y0 - Y) - (X0 - X) * (Y2 - Y)) / area;
          const b2 = 1 - b0 - b1;
          if (b0 < 0 || b1 < 0 || b2 < 0) continue;
          const z = b0 * p[a + 2]! + b1 * p[b + 2]! + b2 * p[c + 2]!;
          const o = py * W + px;
          if (z <= depth[o]! + (glassy ? 1e-4 : 0)) continue;
          let nx = b0 * nn[a]! + b1 * nn[b]! + b2 * nn[c]!, ny = b0 * nn[a + 1]! + b1 * nn[b + 1]! + b2 * nn[c + 1]!, nz = b0 * nn[a + 2]! + b1 * nn[b + 2]! + b2 * nn[c + 2]!;
          const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          // la cara de dentro (forro) se ve más oscura
          let inner = false;
          if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; inner = true; }
          const key = Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]);
          const fill = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
          const rim = Math.pow(Math.max(0, nx * RIM[0] + ny * RIM[1] + nz * RIM[2]), 2) * 0.5 + Math.pow(1 - nz, 3) * 0.18;
          const hemi = 0.55 + 0.45 * ny;
          const spec = L.spec * Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), L.shin);
          const sheen = L.sheen * Math.pow(1 - nz, 2);
          const dif = (0.24 * hemi + 0.95 * key + 0.28 * fill) * (inner ? 0.45 : 1);
          const metal = m.fabric === 'gold' || m.fabric === 'silver';
          for (let ch = 0; ch < 3; ch++) {
            const alb = m.rgb[ch]!;
            const v = metal
              ? alb * (0.25 + 0.6 * hemi * 0.5 + 1.1 * spec / Math.max(L.spec, 1e-3) * 0.6) + rim * alb
              : alb * dif + spec + (sheen + rim * 0.6) * (0.35 + alb * 0.65);
            if (glassy) col[o * 3 + ch] = col[o * 3 + ch]! * 0.55 + (alb * 0.25 + spec) * 0.45 + (alpha[o]! < 0.5 ? 0 : 0);
            else col[o * 3 + ch] = v;
          }
          if (glassy) alpha[o] = Math.max(alpha[o]!, 0.6);
          else { alpha[o] = 1; depth[o] = z; }
        }
      }
    }
  };
  pass(false);
  pass(true);

  // reducción con caja SS×SS y paso a sRGB (con un tono suave que no quema los blancos)
  const tone = (x: number) => Math.pow(Math.max(0, x / (1 + x * 0.18)) * 1.12, 1 / 2.2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g2 = 0, b = 0, a = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const o = (y * SS + j) * W + x * SS + i;
      const w = alpha[o]!;
      if (!w) continue;
      r += col[o * 3]! * w; g2 += col[o * 3 + 1]! * w; b += col[o * 3 + 2]! * w; a += w;
    }
    const d = (y * size + x) * 4;
    if (!a) continue;
    out[d] = tone(r / a) * 255; out[d + 1] = tone(g2 / a) * 255; out[d + 2] = tone(b / a) * 255;
    out[d + 3] = (a / (SS * SS)) * 255;
  }
  return { width: size, height: size, data: out };
}

// ───────────────────────────── navegador: caché y cola ─────────────────────────────

const cache = new Map<string, string>();
interface Job { key: string; /** 0 = se está viendo; 1 = adelantado para el paso siguiente */ prio: number; run: () => Promise<string>; res: (u: string) => void; rej: (e: unknown) => void; done: Promise<string> }
const queue = new Map<string, Job>();
let working = false;

export function peekIcon(key: string): string | undefined { return cache.get(key); }
/** Olvida lo que quedaba por dibujar (al salir del juego). Lo ya hecho se conserva. */
export function dropIcons() { for (const j of queue.values()) j.rej(new Error('sin terminar')); queue.clear(); }

/** Deja respirar a la página (y al personaje, que se mueve) entre un pedazo de trabajo y el siguiente. */
const breathe = () => new Promise<void>((r) => { setTimeout(r, 0); });

async function work() {
  if (working) return;
  working = true;
  while (queue.size) {
    let job: Job | undefined;
    for (const j of queue.values()) if (!job || j.prio < job.prio) job = j;
    queue.delete(job!.key);
    try { const url = await job!.run(); cache.set(job!.key, url); job!.res(url); } catch (e) { job!.rej(e); }
    await breathe();
  }
  working = false;
}

/**
 * Icono (URL de imagen) de una prenda, hecho de uno en uno sin trabar la página: primero lo que se está viendo y
 * luego lo adelantado (`later`). `make` arma la prenda solo cuando le toca (la geometría también cuesta).
 */
export function requestIcon(key: string, body: BodyIndex, make: () => Garment | null, o: { side?: Side; size?: number; yaw?: number; pitch?: number; later?: boolean } = {}): Promise<string> {
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const prio = o.later ? 1 : 0;
  const w = queue.get(key);
  if (w) { w.prio = Math.min(w.prio, prio); return w.done; }
  const run = async () => {
    const ready = cache.get(key);
    if (ready) return ready;
    const g = make();
    if (!g) throw new Error(`sin prenda para ${key}`);
    await breathe();
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const img = renderGarmentIcon(body, g, { size: Math.round((o.size ?? 150) * dpr), side: o.side, yaw: o.yaw, pitch: o.pitch, ss: dpr > 1.5 ? 2 : 3 });
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    cv.getContext('2d')!.putImageData(new ImageData(img.data as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0);
    return new Promise<string>((res, rej) => cv.toBlob((b) => (b ? res(URL.createObjectURL(b)) : rej(new Error('sin imagen'))), 'image/png'));
  };
  let res!: Job['res'], rej!: Job['rej'];
  const done = new Promise<string>((a, b) => { res = a; rej = b; });
  done.catch(() => {}); // lo adelantado que se descarta no es un error
  queue.set(key, { key, prio, run, res, rej, done });
  void work();
  return done;
}
