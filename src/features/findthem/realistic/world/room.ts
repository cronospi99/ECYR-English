/**
 * Escenario íntimo de Find Them! realista: una fiesta de cumpleaños en una sala (living room).
 *
 * Pocas personas (≈18), cámara cerca: sirve sobre todo para el modo "What do they look like?" (ropa, pelo,
 * altura…). Muebles hechos con detalle (sofá con cojines y costuras, sillones, mesa de centro con picadas, TV con
 * imagen, parlantes, biblioteca con libros, lámpara de pie, plantas, mesa de comida con torta y velas, ponche,
 * globos, banderines, luces y el letrero de HAPPY BIRTHDAY), tapete, cuadros y ventanas con vista al jardín.
 *
 * Paredes a altura real que se bajan solas (como en los juegos de casas) cuando quedan entre la cámara y la sala:
 * desde cualquier lado se ve adentro sin perder el cuarto.
 */
import * as T from 'three/webgpu';
import { bumpMap, float, mix, mx_noise_float, positionWorld, vec3 } from 'three/tsl';
import type { Action, Area } from '../crowd';
import { Batch, bar, box, cyl, groundRect, local, roundBox, v3, type Kit, type Obstacle } from './kit';
import * as P from './props';
import { Trees } from './trees';
import * as TX from './tex';
import type { MapSpec, Spot } from './types';

const W = 11, D = 8.5, H = 2.7, TH = 0.16; // sala: ancho (x), fondo (z), alto y grosor de pared
const X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2;
/** Del borde del asiento al sitio de quien se sienta (igual que en las bancas: las piernas quedan por fuera). */
const SEAT_EDGE = 0.19;

const PARTY: Action[] = ['phone', 'laughing', 'clapping', 'dancing', 'photo', 'cheering', 'pointing', 'waving', 'coffee', 'balloons', 'lookingAround', 'waiting'];
const stand = (x: number, z: number, yaw: number, place: string | null, actions: Action[] = PARTY): Spot => ({ x, z, yaw, kind: 'stand', place, actions });
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const rect = (x: number, z: number, hx: number, hz: number, rot: number): Obstacle => ({ kind: 'box', x, z, hx, hz, rot });

/** Tela con trama (ruido fino en relieve y color): sofás, cojines, cortinas. */
function fabric(kit: Kit, hex: number, o: { rough?: number; weave?: number; side?: T.Side } = {}): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: o.rough ?? 0.92, metalness: 0, side: o.side ?? T.FrontSide });
  const c = new T.Color(hex);
  const p = positionWorld.mul(o.weave ?? 160);
  const n = mx_noise_float(p).mul(0.5).add(0.5);
  const n2 = mx_noise_float(positionWorld.mul(7)).mul(0.5).add(0.5);
  m.colorNode = vec3(c.r, c.g, c.b).mul(mix(float(0.86), float(1.06), n.mul(0.6).add(n2.mul(0.4))));
  m.normalNode = bumpMap(n, float(0.25));
  return kit.own(m);
}
/** Material liso, uno por combinación (así el Batch funde todo lo del mismo color en un solo dibujo). */
const solids = new WeakMap<Kit, Map<string, T.Material>>();
function solid(kit: Kit, hex: number, rough = 0.5, metal = 0, extra: Partial<T.MeshStandardMaterialParameters> = {}): T.Material {
  let m = solids.get(kit);
  if (!m) solids.set(kit, (m = new Map()));
  const key = `${hex}|${rough}|${metal}|${JSON.stringify(extra)}`;
  let mat = m.get(key);
  if (!mat) {
    mat = kit.own(new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...extra }));
    m.set(key, mat);
  }
  return mat;
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!;
  draw(g, w, h);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Tapete persa: medallón central, borde con grecas y flecos. */
function rugTexture(): T.CanvasTexture {
  return canvas(1024, 768, (g, w, h) => {
    g.fillStyle = '#7a1f2b'; g.fillRect(0, 0, w, h);
    const bands = [['#e8d3a6', 34], ['#1f3a5f', 58], ['#c9963d', 72], ['#7a1f2b', 92]] as const;
    for (const [c, m] of bands) { g.strokeStyle = c; g.lineWidth = 14; g.strokeRect(m, m, w - m * 2, h - m * 2); }
    for (let i = 0; i < 40; i++) { // grecas del borde
      const x = 80 + (i * (w - 160)) / 40;
      g.fillStyle = i % 2 ? '#e8d3a6' : '#c9963d';
      g.beginPath(); g.moveTo(x, 48); g.lineTo(x + 12, 36); g.lineTo(x + 24, 48); g.lineTo(x + 12, 60); g.fill();
      g.beginPath(); g.moveTo(x, h - 48); g.lineTo(x + 12, h - 36); g.lineTo(x + 24, h - 48); g.lineTo(x + 12, h - 60); g.fill();
    }
    const cx = w / 2, cy = h / 2;
    for (const [r, c] of [[230, '#1f3a5f'], [190, '#e8d3a6'], [150, '#c9963d'], [100, '#7a1f2b'], [60, '#e8d3a6'], [26, '#1f3a5f']] as const) {
      g.fillStyle = c; g.beginPath();
      for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; const rr = r * (k % 2 ? 0.82 : 1); g.lineTo(cx + Math.cos(a) * rr * 1.35, cy + Math.sin(a) * rr); }
      g.fill();
    }
    for (const [x, y] of [[170, 150], [w - 170, 150], [170, h - 150], [w - 170, h - 150]]) {
      g.fillStyle = '#1f3a5f'; g.beginPath(); g.arc(x, y, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8d3a6'; g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.fill();
    }
    // desgaste suave
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
}

/** Cuadros: paisaje, abstracto de colores y una foto de familia. */
function paintingTexture(kind: 'landscape' | 'abstract' | 'family'): T.CanvasTexture {
  return canvas(512, 384, (g, w, h) => {
    if (kind === 'landscape') {
      const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#f6b26b'); sky.addColorStop(1, '#ffe8b8');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f9d56e'; g.beginPath(); g.arc(w * 0.7, h * 0.42, 40, 0, Math.PI * 2); g.fill();
      for (const [c, y, a] of [['#7b8ca6', 0.55, 60], ['#4f6b4a', 0.65, 40], ['#2f4a33', 0.78, 30]] as const) {
        g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, h * y - Math.sin(x * 0.012 + y * 9) * a - Math.sin(x * 0.04) * 8);
        g.lineTo(w, h); g.fill();
      }
    } else if (kind === 'abstract') {
      g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
      const cs = ['#e63946', '#1d3557', '#f4a261', '#2a9d8f', '#e9c46a'];
      for (let i = 0; i < 9; i++) { g.fillStyle = cs[i % cs.length]; g.globalAlpha = 0.85; g.beginPath(); g.arc(60 + ((i * 97) % (w - 120)), 70 + ((i * 61) % (h - 140)), 30 + (i * 13) % 60, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, h - 60); g.bezierCurveTo(w * 0.3, 30, w * 0.6, h, w - 40, 60); g.stroke();
    } else {
      const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#9ec5e8'); bg.addColorStop(1, '#d8ecf7');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6aa84f'; g.fillRect(0, h * 0.72, w, h * 0.28);
      const people = [[0.25, '#e06666', 1], [0.42, '#3d85c6', 1.1], [0.58, '#f1c232', 0.75], [0.74, '#8e7cc3', 0.95]] as const;
      for (const [x, c, s] of people) {
        g.fillStyle = c; g.fillRect(w * x - 26 * s, h * 0.72 - 120 * s, 52 * s, 110 * s);
        g.fillStyle = '#e0ac69'; g.beginPath(); g.arc(w * x, h * 0.72 - 140 * s, 22 * s, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3b2314'; g.beginPath(); g.arc(w * x, h * 0.72 - 150 * s, 22 * s, Math.PI, 0); g.fill();
      }
    }
  });
}

/** Lo que se ve por la ventana: jardín y cielo de la tarde. */
function windowView(): T.CanvasTexture {
  return canvas(512, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5f8fc9'); sky.addColorStop(0.55, '#f7c48d'); sky.addColorStop(1, '#ffe3b3');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + (i % 3) * 0.1})`; g.beginPath(); g.ellipse(60 + i * 70, 80 + (i % 3) * 30, 50, 16, 0, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 9; i++) {
      const x = (i / 8) * w, r = 40 + (i * 37) % 30;
      g.fillStyle = i % 2 ? '#3f6b3a' : '#2f5530';
      g.beginPath(); g.arc(x, h * 0.66, r, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#5a8f45'; g.fillRect(0, h * 0.72, w, h * 0.28);
  });
}

/** Pantalla de la TV: video musical de colores (también ilumina un poco). */
function tvTexture(): T.CanvasTexture {
  return canvas(512, 288, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#2b0f54'); bg.addColorStop(0.5, '#ab1f65'); bg.addColorStop(1, '#ff7a3d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) { const bh = 30 + ((i * 53) % 150); g.fillStyle = `hsl(${(i * 17) % 360},90%,65%)`; g.fillRect(12 + i * 15.5, h - 24 - bh, 10, bh); }
    g.fillStyle = '#ffffff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('♪ PARTY MIX ♪', w / 2, 64);
  });
}

/** Lomos de libros (una textura para toda la biblioteca). */
function booksTexture(): T.CanvasTexture {
  return canvas(512, 128, (g, w, h) => {
    const cs = ['#8e2c2c', '#2c4a8e', '#2f6b3f', '#c9963d', '#5a3d7a', '#d9d4c7', '#1f1f24', '#b35a2a', '#3d7a7a'];
    let x = 0, i = 0;
    while (x < w) {
      const bw = 10 + ((i * 7) % 16), bh = h * (0.72 + ((i * 13) % 28) / 100);
      g.fillStyle = cs[i % cs.length]; g.fillRect(x, h - bh, bw - 1, bh);
      g.fillStyle = 'rgba(255,230,160,0.7)'; g.fillRect(x + 2, h - bh + 10, bw - 5, 3); g.fillRect(x + 2, h - 16, bw - 5, 3);
      x += bw; i++;
    }
  });
}

interface Wall { group: T.Group; low: T.Group; n: [number, number]; c: [number, number]; k: number }

export function livingRoom(kit: Kit): MapSpec {
  solids.delete(kit); // los materiales del mapa anterior ya se liberaron (kit.disposeExtra)
  const root = new T.Group();
  const b = new Batch(kit);
  const trees = new Trees(kit, kit.q);
  const obs: Obstacle[] = [];
  const spots: Spot[] = [];
  const pairs: [Spot, Spot][] = [];
  const shadows = kit.q.shadows;
  const R = TX.rng(77);

  /** Pieza en coordenadas locales de un mueble (x, z, giro) al Batch dado. */
  const put = (bb: Batch, g: T.BufferGeometry, mat: string | T.Material, ox: number, oz: number, rot: number, lx = 0, ly = 0, lz = 0, er: [number, number, number] = [0, 0, 0], o: { shadow?: boolean } = {}) => {
    const [x, z] = local(ox, oz, rot, lx, lz);
    bb.add(g, mat, [x, ly, z], [er[0], rot + er[1], er[2]], 1, o);
  };

  // ── exterior: jardín, cerca y árboles (se ve cuando las paredes bajan) ──
  b.add(groundRect(220, 220, -0.02), 'grass', [0, 0, 0], 0, 1, { shadow: false });
  b.add(groundRect(W + 3, D + 3, -0.01), 'paveWarm', [0, 0, 0], 0, 1, { shadow: false });
  // árboles lejos de la casa: con la vista baja la cámara sale de la sala y no debe quedar metida en un árbol
  for (let i = 0; i < (kit.q.lite ? 18 : 30); i++) {
    const a = (i / (kit.q.lite ? 18 : 30)) * Math.PI * 2, r = 26 + R() * 8;
    trees.add(i % 3 ? 'oak' : 'tall', Math.cos(a) * r, Math.sin(a) * r, 0.9 + R() * 0.4, R() * 6);
  }

  // ── piso: madera clara con zócalo ──
  b.add(groundRect(W, D, 0.005), 'woodLight', [0, 0, 0], 0, 1, { shadow: false });

  // ── paredes (cada una en su grupo, con lo que cuelga de ella) ──
  const plaster = 'plasterCream';
  const accent = kit.own(new T.MeshStandardMaterial({ color: 0x5d7f8c, roughness: 0.85 }));
  const trim = kit.own(new T.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.5 }));
  const walls: Wall[] = [];
  const wallDefs: { len: number; at: [number, number]; rot: number; n: [number, number]; mat: string | T.Material }[] = [
    { len: W + TH * 2, at: [0, Z0 - TH / 2], rot: 0, n: [0, -1], mat: accent }, // norte (detrás de la TV)
    { len: W + TH * 2, at: [0, Z1 + TH / 2], rot: 0, n: [0, 1], mat: plaster }, // sur (puerta)
    { len: D, at: [X0 - TH / 2, 0], rot: Math.PI / 2, n: [-1, 0], mat: plaster }, // oeste (biblioteca)
    { len: D, at: [X1 + TH / 2, 0], rot: Math.PI / 2, n: [1, 0], mat: plaster }, // este (comida)
  ];
  const wallBatches: Batch[] = [];
  for (const wd of wallDefs) {
    const group = new T.Group(), low = new T.Group();
    const wb = new Batch(kit), lb = new Batch(kit);
    wb.add(box(wd.len, H, TH), wd.mat, [wd.at[0], 0, wd.at[1]], wd.rot);
    // tapa superior y moldura del techo (por dentro)
    wb.add(box(wd.len, 0.02, TH + 0.02), trim, [wd.at[0], H, wd.at[1]], wd.rot, 1, { shadow: false });
    const inX = -wd.n[0] * (TH / 2 + 0.02), inZ = -wd.n[1] * (TH / 2 + 0.02);
    wb.add(box(wd.len - (wd.rot ? 0 : TH * 2), 0.09, 0.05), trim, [wd.at[0] + inX, H - 0.09, wd.at[1] + inZ], wd.rot, 1, { shadow: false });
    // muro bajo (siempre visible): zócalo y media pared
    lb.add(box(wd.len, 0.34, TH), wd.mat, [wd.at[0], 0, wd.at[1]], wd.rot);
    lb.add(box(wd.len, 0.03, TH + 0.02), trim, [wd.at[0], 0.34, wd.at[1]], wd.rot, 1, { shadow: false });
    lb.add(box(wd.len - (wd.rot ? 0 : TH * 2), 0.12, 0.03), trim, [wd.at[0] + inX * 1.1, 0, wd.at[1] + inZ * 1.1], wd.rot, 1, { shadow: false });
    root.add(group); root.add(low);
    wallBatches.push(wb, lb);
    walls.push({ group, low, n: wd.n, c: wd.at, k: 1 });
    (group.userData as { batch: Batch }).batch = wb;
    (low.userData as { batch: Batch }).batch = lb;
  }
  const wallB = (i: number) => (walls[i].group.userData as { batch: Batch }).batch;
  // colisiones de las paredes (por dentro)
  obs.push(rect(0, Z0 - 0.1, W / 2 + 0.3, 0.12, 0), rect(0, Z1 + 0.1, W / 2 + 0.3, 0.12, 0), rect(X0 - 0.1, 0, 0.12, D / 2 + 0.3, 0), rect(X1 + 0.1, 0, 0.12, D / 2 + 0.3, 0));

  // ventanas: marco, vidrio con vista al jardín, cortinas y alféizar
  const view = kit.pictureMat(windowView(), { roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0 });
  view.emissiveMap = view.map; view.emissiveIntensity = 0.55;
  const curtain = fabric(kit, 0xe7d7b8, { weave: 120, side: T.DoubleSide });
  const windowAt = (wi: number, along: number, w = 1.6) => {
    const wd = wallDefs[wi], bb = wallB(wi);
    const rot = wd.rot + (wd.n[0] === 1 || wd.n[1] === 1 ? Math.PI : 0); // mira hacia adentro
    const off = TH / 2 + 0.012;
    const ox = wd.rot ? wd.at[0] - wd.n[0] * off : wd.at[0] + along, oz = wd.rot ? wd.at[1] + along : wd.at[1] - wd.n[1] * off;
    put(bb, new T.PlaneGeometry(w, 1.3), view, ox, oz, rot, 0, 1.55, 0, [0, 0, 0], { shadow: false });
    for (const [lx, ly, ww, hh] of [[0, 0.88, w + 0.16, 0.08], [0, 2.2, w + 0.16, 0.08], [-w / 2 - 0.04, 0.88, 0.08, 1.4], [w / 2 + 0.04, 0.88, 0.08, 1.4], [0, 0.92, 0.05, 1.28]] as const)
      put(bb, box(ww, hh, 0.06), trim, ox, oz, rot, lx, ly, 0.02);
    put(bb, box(0.05, 0.05, 0.05).scale(1, 1, 1), trim, ox, oz, rot, 0, 1.53, 0.03); // travesaño
    put(bb, box(w, 0.04, 0.05), trim, ox, oz, rot, 0, 1.53, 0.02);
    put(bb, roundBox(w + 0.3, 0.05, 0.2, 0.015), trim, ox, oz, rot, 0, 0.84, 0.09); // alféizar
    put(bb, cyl(0.018, 0.018, w + 0.8, 8), 'chrome', ox, oz, rot, 0, 2.38, 0.12, [0, 0, Math.PI / 2], { shadow: false }); // barra
    for (const s of [-1, 1]) { // cortinas con pliegues
      const g = new T.PlaneGeometry(0.42, 1.78, 12, 1);
      const p = g.attributes.position as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 38) * 0.035);
      g.computeVertexNormals();
      put(bb, g, curtain, ox, oz, rot, s * (w / 2 + 0.22), 1.47, 0.13, [0, 0, 0], { shadow: false });
    }
  };
  windowAt(0, 3.6); windowAt(3, 2.6, 1.4); windowAt(2, 2.4, 1.4);

  // cuadros con marco
  const frameMat = solid(kit, 0x2b2118, 0.4);
  const picture = (wi: number, along: number, y: number, w: number, h: number, kind: 'landscape' | 'abstract' | 'family') => {
    const wd = wallDefs[wi], bb = wallB(wi);
    const rot = wd.rot + (wd.n[0] === 1 || wd.n[1] === 1 ? Math.PI : 0);
    const off = TH / 2 + 0.02;
    const ox = wd.rot ? wd.at[0] - wd.n[0] * off : wd.at[0] + along, oz = wd.rot ? wd.at[1] + along : wd.at[1] - wd.n[1] * off;
    put(bb, roundBox(w + 0.1, h + 0.1, 0.04, 0.01), frameMat, ox, oz, rot, 0, y - (h + 0.1) / 2, 0);
    put(bb, new T.PlaneGeometry(w, h), kit.pictureMat(paintingTexture(kind), { roughness: 0.35 }), ox, oz, rot, 0, y, 0.025, [0, 0, 0], { shadow: false });
  };
  picture(1, -2.2, 1.6, 1.2, 0.85, 'landscape');
  picture(1, 0.4, 1.7, 0.7, 0.55, 'family');
  picture(2, -0.2, 1.65, 1.0, 0.75, 'abstract');

  // puerta (pared sur): marco, hoja entreabierta, manija
  {
    const bb = wallB(1), dx = 3.9, oz = Z1 - 0.012;
    for (const [lx, ly, ww, hh] of [[-0.5, 0, 0.08, 2.15], [0.5, 0, 0.08, 2.15], [0, 2.11, 1.08, 0.08]] as const) put(bb, box(ww, hh, 0.07), trim, dx, oz, Math.PI, lx, ly, 0);
    put(bb, box(0.92, 2.08, 0.045), solid(kit, 0x8b5a34, 0.55), dx, oz, Math.PI, 0, 0, 0.01);
    for (const ly of [0.35, 1.25]) put(bb, roundBox(0.7, 0.62, 0.02, 0.01), solid(kit, 0x7a4e2c, 0.6), dx, oz, Math.PI, 0, ly, 0.035);
    put(bb, new T.SphereGeometry(0.03, 12, 8), 'chrome', dx, oz, Math.PI, 0.36, 1.02, 0.06);
  }
  // letrero de cumpleaños sobre la TV y banderines y luces de lado a lado
  {
    const tex = TX.signTexture('HAPPY BIRTHDAY!', { bg: '#ffd23f', fg: '#c2185b', w: 1400, h: 240, border: '#c2185b' });
    put(wallB(0), new T.PlaneGeometry(3.4, 0.58), kit.pictureMat(tex, { roughness: 0.6, side: T.DoubleSide }), -0.6, Z0 + 0.03, 0, 0, 2.18, 0, [0, 0, 0], { shadow: false });
  }
  // banderines y luces pegados arriba de cada pared (no cruzan la sala: nada tapa a la gente); van con su pared,
  // así que bajan con ella cuando la pared se baja
  const BY = 2.66, IN = 0.1;
  P.bunting(wallB(0), kit, [X0 + 0.3, BY, Z0 + IN], [X1 - 0.3, BY, Z0 + IN], 0.14);
  P.bunting(wallB(1), kit, [X0 + 0.3, BY, Z1 - IN], [X1 - 0.3, BY, Z1 - IN], 0.14);
  P.bunting(wallB(2), kit, [X0 + IN, BY, Z0 + 0.3], [X0 + IN, BY, Z1 - 0.3], 0.12);
  P.bunting(wallB(3), kit, [X1 - IN, BY, Z0 + 0.3], [X1 - IN, BY, Z1 - 0.3], 0.12);
  P.stringLights(wallB(0), [[X0 + 0.15, 2.5, Z0 + 0.06], [X1 - 0.15, 2.5, Z0 + 0.06]], 0.08);
  P.stringLights(wallB(3), [[X1 - 0.06, 2.5, Z0 + 0.15], [X1 - 0.06, 2.5, Z1 - 0.15]], 0.08);

  // ── tapete ──
  b.add(groundRect(4.6, 3.4, 0.012), kit.pictureMat(rugTexture(), { roughness: 0.95 }), [-0.6, 0, -0.55], 0, 1, { shadow: false, keepUV: true });
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) b.add(box(0.012, 0.004, 0.06), solid(kit, 0xe8d3a6, 0.9), [-0.6 + s * 2.33 + s * 0.02, 0.012, -0.55 - 1.6 + (i * 3.2) / 25], 0, 1, { shadow: false });

  // ── sofá de tres puestos (mira hacia la TV) ──
  const sofaFab = fabric(kit, 0x37616d), cushionFab = fabric(kit, 0x406f7c), legWood = 'wood';
  const pillow = [fabric(kit, 0xe9c46a, { weave: 200 }), fabric(kit, 0xe76f51, { weave: 200 }), fabric(kit, 0xf4f1de, { weave: 200 })];
  const sofa = (ox: number, oz: number, rot: number, seats: number, place: string) => {
    const len = seats * 0.72 + 0.36;
    // asiento de 0,56 m de fondo con el borde a 0,32 m (el sitio va 0,19 m detrás del borde, como en una banca).
    // La base va sobre patas de 0,2 m y retirada 0,14 m bajo el cojín: los pies que se recogen pasan por debajo
    // en vez de meterse en el mueble (además, cada quien se ajusta al cojín: ver seatFit)
    put(b, roundBox(len, 0.16, 0.66, 0.05, 3), sofaFab, ox, oz, rot, 0, 0.2, -0.15); // base
    put(b, roundBox(len, 0.52, 0.22, 0.08, 3), sofaFab, ox, oz, rot, 0, 0.32, -0.38, [-0.1, 0, 0]); // respaldo
    for (const s of [-1, 1]) put(b, roundBox(0.2, 0.4, 0.8, 0.08, 3), sofaFab, ox, oz, rot, s * (len / 2 - 0.1), 0.2, -0.08); // brazos
    for (let i = 0; i < seats; i++) {
      const lx = -((seats - 1) * 0.72) / 2 + i * 0.72;
      put(b, roundBox(0.7, 0.13, 0.56, 0.06, 3), cushionFab, ox, oz, rot, lx, 0.35, 0.04); // asiento
      put(b, roundBox(0.68, 0.46, 0.16, 0.07, 3), cushionFab, ox, oz, rot, lx, 0.47, -0.22, [-0.16, 0, 0]); // cojín del respaldo
      const [sx, sz] = local(ox, oz, rot, lx, 0.32 - SEAT_EDGE);
      spots.push({ x: sx, z: sz, yaw: rot, kind: 'seat', place });
    }
    // cojines decorativos en las esquinas
    // cojines decorativos apoyados en los brazos (de canto: no se meten en el puesto de nadie)
    put(b, roundBox(0.4, 0.4, 0.12, 0.08, 3), pillow[0], ox, oz, rot, -len / 2 + 0.27, 0.46, -0.08, [0, Math.PI / 2 - 0.25, -0.12]);
    put(b, roundBox(0.38, 0.38, 0.11, 0.08, 3), pillow[1], ox, oz, rot, len / 2 - 0.27, 0.46, -0.08, [0, -Math.PI / 2 + 0.25, 0.12]);
    for (const [lx, lz] of [[-len / 2 + 0.08, 0.24], [len / 2 - 0.08, 0.24], [-len / 2 + 0.08, -0.43], [len / 2 - 0.08, -0.43]]) put(b, cyl(0.03, 0.018, 0.2, 10), legWood, ox, oz, rot, lx, 0, lz);
    const [cx, cz] = local(ox, oz, rot, 0, -0.08);
    obs.push(rect(cx, cz, len / 2, 0.41, rot));
  };
  sofa(-0.6, 1.05, Math.PI, 3, 'sofa');

  // ── sillones ──
  const chairFab = fabric(kit, 0xb5651d);
  const armchair = (ox: number, oz: number, rot: number) => {
    put(b, roundBox(0.86, 0.16, 0.62, 0.06, 3), chairFab, ox, oz, rot, 0, 0.2, -0.12); // base sobre patas, retirada bajo el cojín
    put(b, roundBox(0.86, 0.6, 0.2, 0.08, 3), chairFab, ox, oz, rot, 0, 0.3, -0.36, [-0.12, 0, 0]);
    for (const s of [-1, 1]) put(b, roundBox(0.16, 0.4, 0.74, 0.07, 3), chairFab, ox, oz, rot, s * 0.36, 0.2, -0.05);
    put(b, roundBox(0.58, 0.12, 0.52, 0.05, 3), fabric(kit, 0xc8762a), ox, oz, rot, 0, 0.35, 0.03);
    put(b, roundBox(0.38, 0.38, 0.12, 0.08, 3), pillow[2], ox, oz, rot, 0, 0.5, -0.2, [-0.2, 0, 0]);
    for (const [lx, lz] of [[-0.36, 0.24], [0.36, 0.24], [-0.36, -0.38], [0.36, -0.38]]) put(b, cyl(0.027, 0.017, 0.2, 10), legWood, ox, oz, rot, lx, 0, lz);
    const [sx, sz] = local(ox, oz, rot, 0, 0.33 - SEAT_EDGE);
    spots.push({ x: sx, z: sz, yaw: rot, kind: 'seat', place: 'armchair' });
    const [cx, cz] = local(ox, oz, rot, 0, -0.05);
    obs.push(rect(cx, cz, 0.44, 0.39, rot));
  };
  armchair(-3.15, -0.55, Math.PI / 2);
  armchair(1.55, 1.15, Math.PI + 0.35);

  // ── mesa de centro con picadas ──
  {
    const ox = -0.6, oz = -0.55;
    put(b, roundBox(1.25, 0.05, 0.66, 0.02, 2), 'wood', ox, oz, 0, 0, 0.4, 0);
    put(b, roundBox(1.1, 0.03, 0.52, 0.01, 2), 'wood', ox, oz, 0, 0, 0.12, 0); // repisa de abajo
    for (const [lx, lz] of [[-0.56, 0.27], [0.56, 0.27], [-0.56, -0.27], [0.56, -0.27]]) put(b, box(0.05, 0.4, 0.05), 'wood', ox, oz, 0, lx, 0, lz);
    // tazón de papas, platos, vasos y revistas
    const bowl = new T.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    put(b, bowl, solid(kit, 0xffffff, 0.3, 0, { side: T.DoubleSide }), ox, oz, 0, -0.2, 0.555, 0, [Math.PI, 0, 0]);
    for (let i = 0; i < 14; i++) put(b, new T.SphereGeometry(0.03, 6, 4).scale(1, 0.25, 1), solid(kit, 0xf2c14e, 0.6), ox, oz, 0, -0.2 + Math.cos(i * 1.7) * 0.07, 0.47 + (i % 3) * 0.012, Math.sin(i * 1.7) * 0.07, [i, i * 0.5, 0], { shadow: false });
    for (const [lx, lz, c] of [[0.3, 0.12, 0xe63946], [0.42, -0.1, 0x2a9d8f], [0.1, -0.18, 0xf4a261]] as const) put(b, cyl(0.035, 0.028, 0.11, 14, true), solid(kit, c, 0.4, 0, { side: T.DoubleSide }), ox, oz, 0, lx, 0.425, lz);
    put(b, cyl(0.11, 0.11, 0.01, 24), solid(kit, 0xffffff, 0.3), ox, oz, 0, 0.12, 0.425, 0.12);
    put(b, box(0.28, 0.012, 0.36), solid(kit, 0x3d5a80, 0.6), ox, oz, 0, -0.45, 0.425, -0.05, [0, 0.4, 0]);
    put(b, box(0.26, 0.012, 0.34), solid(kit, 0xee6c4d, 0.6), ox, oz, 0, 0.0, 0.14, 0, [0, -0.2, 0]);
    obs.push(rect(ox, oz, 0.66, 0.36, 0));
  }

  // ── mueble de TV, TV con imagen, parlantes y consola ──
  {
    const ox = -0.6, oz = Z0 + 0.32;
    put(b, roundBox(2.2, 0.5, 0.45, 0.02, 2), solid(kit, 0x2b2b30, 0.45), ox, oz, 0, 0, 0.05, 0);
    for (const lx of [-0.55, 0.55]) put(b, box(1.0, 0.36, 0.01), solid(kit, 0x5c4033, 0.5), ox, oz, 0, lx, 0.12, 0.226);
    for (const lx of [-1.0, 1.0]) put(b, box(0.05, 0.06, 0.4), 'chrome', ox, oz, 0, lx, 0, 0);
    put(b, roundBox(1.62, 0.94, 0.06, 0.01, 2), solid(kit, 0x111114, 0.25, 0.3), ox, oz, 0, 0, 0.86, -0.08); // marco
    const tv = kit.pictureMat(tvTexture(), { roughness: 0.15, emissive: 0xffffff, emissiveIntensity: 0.9 });
    tv.emissiveMap = tv.map;
    put(b, new T.PlaneGeometry(1.54, 0.86), tv, ox, oz, 0, 0, 1.33, -0.045, [0, 0, 0], { shadow: false });
    put(b, box(0.4, 0.03, 0.2), solid(kit, 0x111114, 0.3), ox, oz, 0, 0, 0.55, -0.05);
    put(b, roundBox(0.34, 0.06, 0.24, 0.02), solid(kit, 0xf2f2f2, 0.35), ox, oz, 0, 0.6, 0.55, 0.02); // consola
    for (const sx of [-1.55, 1.45]) { // parlantes de piso
      put(b, roundBox(0.32, 1.05, 0.32, 0.02, 2), solid(kit, 0x1b1c1f, 0.6), ox, oz, 0, sx, 0, 0.02);
      for (const [ly, r] of [[0.32, 0.1], [0.66, 0.07], [0.88, 0.035]] as const) {
        put(b, cyl(r, r, 0.02, 24), solid(kit, 0x3a3b40, 0.4), ox, oz, 0, sx, ly, 0.18, [Math.PI / 2, 0, 0]);
        put(b, cyl(r * 0.35, r * 0.35, 0.025, 16), 'chrome', ox, oz, 0, sx, ly, 0.185, [Math.PI / 2, 0, 0]);
      }
      const [px, pz] = local(ox, oz, 0, sx, 0.02);
      obs.push(rect(px, pz, 0.2, 0.2, 0));
    }
    obs.push(rect(ox, oz, 1.12, 0.26, 0));
  }

  // ── biblioteca (pared oeste) ──
  {
    const ox = X0 + 0.22, oz = -2.4, rot = Math.PI / 2;
    const wood = solid(kit, 0x6b4a2f, 0.55);
    put(b, box(1.8, 2.05, 0.04), wood, ox, oz, rot, 0, 0, -0.17);
    for (const s of [-1, 1]) put(b, box(0.04, 2.05, 0.36), wood, ox, oz, rot, s * 0.88, 0, 0);
    const spines = kit.pictureMat(booksTexture(), { roughness: 0.7 });
    for (let k = 0; k < 6; k++) {
      put(b, box(1.72, 0.03, 0.34), wood, ox, oz, rot, 0, k * 0.4, 0);
      if (k < 5) {
        put(b, new T.PlaneGeometry(1.7, 0.3), spines, ox, oz, rot, 0, k * 0.4 + 0.18, 0.12, [0, 0, 0], { shadow: false });
        put(b, box(1.7, 0.3, 0.26).translate(0, 0, 0), solid(kit, 0x40332a, 0.8), ox, oz, rot, 0, k * 0.4 + 0.03, -0.02);
      }
    }
    // objetos sobre la biblioteca: florero, trofeo
    put(b, new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(0.07, 0.02), new T.Vector2(0.09, 0.12), new T.Vector2(0.05, 0.24), new T.Vector2(0.06, 0.28)], 20), solid(kit, 0x2a9d8f, 0.25), ox, oz, rot, -0.5, 2.05, 0);
    put(b, cyl(0.05, 0.08, 0.06, 16), solid(kit, 0xd4af37, 0.25, 0.9), ox, oz, rot, 0.5, 2.05, 0);
    put(b, new T.SphereGeometry(0.07, 16, 10), solid(kit, 0xd4af37, 0.25, 0.9), ox, oz, rot, 0.5, 2.18, 0);
    obs.push(rect(ox, oz, 0.22, 0.92, 0));
  }

  // ── lámpara de pie y mesita con lámpara ──
  const shade = kit.own(new T.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.7, emissive: 0xffd9a0, emissiveIntensity: 0.6, side: T.DoubleSide }));
  {
    const x = X0 + 0.45, z = 0.9;
    b.add(cyl(0.17, 0.2, 0.03, 24), 'iron', [x, 0, z]);
    b.add(cyl(0.015, 0.015, 1.55, 8), 'chrome', [x, 0.03, z]);
    b.add(cyl(0.16, 0.24, 0.3, 24, true), shade, [x, 1.5, z], 0, 1, { shadow: false });
    b.add(new T.SphereGeometry(0.05, 10, 8), 'bulb', [x, 1.58, z], 0, 1, { shadow: false });
    obs.push({ kind: 'circle', x, z, r: 0.22 });
    const tx = -2.35, tz = 1.35;
    b.add(cyl(0.24, 0.24, 0.03, 24), 'wood', [tx, 0.55, tz]);
    b.add(cyl(0.03, 0.03, 0.55, 8), 'wood', [tx, 0, tz]);
    b.add(cyl(0.16, 0.18, 0.02, 20), 'wood', [tx, 0, tz]);
    b.add(cyl(0.06, 0.08, 0.22, 16), solid(kit, 0x264653, 0.3), [tx, 0.58, tz]);
    b.add(cyl(0.1, 0.15, 0.18, 20, true), shade, [tx, 0.8, tz], 0, 1, { shadow: false });
    obs.push({ kind: 'circle', x: tx, z: tz, r: 0.26 });
  }

  // ── plantas en matera ──
  const leaf = kit.mat('hedgeLeaf');
  const pot = solid(kit, 0xc4683b, 0.75);
  const plant = (x: number, z: number, s = 1) => {
    b.add(cyl(0.2 * s, 0.15 * s, 0.38 * s, 20), pot, [x, 0, z]);
    b.add(cyl(0.19 * s, 0.19 * s, 0.02, 20), 'soil', [x, 0.36 * s, z], 0, 1, { shadow: false });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, r = 0.12 * s;
      b.add(new T.SphereGeometry(0.2 * s, 10, 8).scale(1, 1.4, 1), leaf, [x + Math.cos(a) * r, 0.62 * s + (i % 3) * 0.16 * s, z + Math.sin(a) * r]);
    }
    obs.push({ kind: 'circle', x, z, r: 0.26 * s });
  };
  plant(X0 + 0.4, Z1 - 0.45, 1.2); plant(X1 - 0.4, Z0 + 0.45, 1.1); plant(2.4, Z0 + 0.4, 0.9);

  // ── mesa de comida (pared este): torta con velas, bebidas, vasos, platos, pizza ──
  {
    const ox = X1 - 0.5, oz = 0.1, rot = -Math.PI / 2;
    const cloth = fabric(kit, 0xffffff, { weave: 90 });
    put(b, box(2.5, 0.04, 0.85), 'wood', ox, oz, rot, 0, 0.74, 0);
    put(b, box(2.56, 0.3, 0.9), cloth, ox, oz, rot, 0, 0.5, 0); // mantel que cae
    put(b, box(2.56, 0.012, 0.9), cloth, ox, oz, rot, 0, 0.78, 0, [0, 0, 0], { shadow: false });
    for (const [lx, lz] of [[-1.15, 0.36], [1.15, 0.36], [-1.15, -0.36], [1.15, -0.36]]) put(b, box(0.05, 0.5, 0.05), 'wood', ox, oz, rot, lx, 0, lz);
    // torta de tres pisos
    const cake = [[0.26, 0.14, 0xfff3e0], [0.2, 0.12, 0xf8bbd0], [0.13, 0.1, 0xfff3e0]] as const;
    let y = 0.79;
    put(b, cyl(0.32, 0.32, 0.015, 32), solid(kit, 0xe0e0e0, 0.2, 0.6), ox, oz, rot, -0.3, y, 0);
    y += 0.015;
    for (const [r, h, c] of cake) {
      put(b, cyl(r, r, h, 32), solid(kit, c, 0.55), ox, oz, rot, -0.3, y, 0);
      put(b, new T.TorusGeometry(r, 0.012, 8, 40), solid(kit, 0xd81b60, 0.4), ox, oz, rot, -0.3, y + h, 0, [Math.PI / 2, 0, 0]);
      y += h;
    }
    const flame = kit.own(new T.MeshStandardMaterial({ color: 0xffc04d, emissive: 0xff9a1f, emissiveIntensity: 2.2 }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      put(b, cyl(0.006, 0.006, 0.07, 6), solid(kit, [0x42a5f5, 0xffee58, 0xef5350, 0x66bb6a, 0xab47bc][i], 0.5), ox, oz, rot, -0.3 + Math.cos(a) * 0.07, y, Math.sin(a) * 0.07);
      put(b, new T.SphereGeometry(0.012, 8, 6).scale(1, 1.8, 1), flame, ox, oz, rot, -0.3 + Math.cos(a) * 0.07, y + 0.085, Math.sin(a) * 0.07, [0, 0, 0], { shadow: false });
    }
    // bebidas: botellas, jarra de jugo, vasos en fila
    const bottle = (lx: number, lz: number, c: number) => {
      const g = new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(0.04, 0), new T.Vector2(0.04, 0.17), new T.Vector2(0.015, 0.23), new T.Vector2(0.014, 0.28), new T.Vector2(0, 0.28)], 16);
      put(b, g, solid(kit, c, 0.12, 0.1, { transparent: true, opacity: 0.85 }), ox, oz, rot, lx, 0.79, lz);
      put(b, cyl(0.016, 0.016, 0.02, 10), solid(kit, 0xd32f2f, 0.4), ox, oz, rot, lx, 1.07, lz);
    };
    bottle(0.45, -0.15, 0x2e7d32); bottle(0.55, -0.05, 0x8d6e63); bottle(0.4, 0.06, 0xc62828);
    put(b, cyl(0.075, 0.065, 0.22, 20), solid(kit, 0xffb74d, 0.1, 0, { transparent: true, opacity: 0.8 }), ox, oz, rot, 0.75, 0.79, 0.12);
    for (let i = 0; i < 8; i++) put(b, cyl(0.035, 0.028, 0.1, 14, true), solid(kit, [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][i % 4], 0.4, 0, { side: T.DoubleSide }), ox, oz, rot, 0.95 + (i % 4) * 0.09, 0.79, -0.25 + Math.floor(i / 4) * 0.1);
    // platos apilados y servilletas
    for (let i = 0; i < 6; i++) put(b, cyl(0.12, 0.1, 0.008, 24), solid(kit, 0xffffff, 0.3), ox, oz, rot, 0.15, 0.79 + i * 0.01, 0.25);
    put(b, box(0.16, 0.03, 0.16), solid(kit, 0xff8a80, 0.8), ox, oz, rot, 0.4, 0.79, 0.28);
    // caja de pizza abierta con pizza
    put(b, box(0.4, 0.04, 0.4), solid(kit, 0xd7b98e, 0.85), ox, oz, rot, -0.85, 0.79, 0.05);
    put(b, box(0.4, 0.4, 0.01), solid(kit, 0xd7b98e, 0.85), ox, oz, rot, -0.85, 0.83, -0.15, [-0.35, 0, 0]);
    put(b, cyl(0.17, 0.17, 0.012, 24), solid(kit, 0xe0a24a, 0.7), ox, oz, rot, -0.85, 0.83, 0.05);
    for (let i = 0; i < 9; i++) put(b, cyl(0.018, 0.018, 0.006, 10), solid(kit, 0xb71c1c, 0.6), ox, oz, rot, -0.85 + Math.cos(i * 2.3) * 0.1 * ((i % 3) / 2 + 0.3), 0.842, 0.05 + Math.sin(i * 2.3) * 0.1 * ((i % 3) / 2 + 0.3), [0, 0, 0], { shadow: false });
    const [cx, cz] = local(ox, oz, rot, 0, 0);
    obs.push(rect(cx, cz, 1.3, 0.47, rot));
  }
  // ponche en una mesita
  {
    const x = X1 - 0.55, z = Z1 - 1.0;
    b.add(cyl(0.32, 0.32, 0.03, 28), 'wood', [x, 0.7, z]);
    b.add(cyl(0.04, 0.05, 0.7, 10), 'wood', [x, 0, z]);
    b.add(cyl(0.2, 0.22, 0.02, 20), 'wood', [x, 0, z]);
    b.add(new T.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), solid(kit, 0xdfeff5, 0.05, 0, { transparent: true, opacity: 0.55, side: T.DoubleSide }), [x, 0.93, z], [Math.PI, 0, 0]);
    b.add(cyl(0.17, 0.17, 0.01, 24), solid(kit, 0xe91e63, 0.1, 0, { transparent: true, opacity: 0.85 }), [x, 0.86, z], 0, 1, { shadow: false });
    obs.push({ kind: 'circle', x, z, r: 0.36 });
  }
  // globos en las esquinas (con cinta)
  const balloon = [0xe53935, 0xfdd835, 0x1e88e5, 0x8e24aa, 0x43a047, 0xff7043].map((c) => solid(kit, c, 0.25, 0.05));
  const cluster = (x: number, z: number, n: number, seed: number) => {
    const r = TX.rng(seed);
    for (let i = 0; i < n; i++) {
      const bx = x + (r() - 0.5) * 0.5, bz = z + (r() - 0.5) * 0.5, by = 1.5 + r() * 0.7;
      b.add(new T.SphereGeometry(0.16, 18, 14).scale(1, 1.18, 1), balloon[i % balloon.length], [bx, by, bz]);
      b.add(bar(v3(bx, by - 0.19, bz), v3(x, 0.02, z), 0.003, 3), 'whitePaint', [0, 0, 0], 0, 1, { shadow: false });
    }
    b.add(box(0.1, 0.06, 0.1), 'iron', [x, 0, z]);
    obs.push({ kind: 'circle', x, z, r: 0.25 });
  };
  cluster(X1 - 0.45, Z0 + 1.2, 6, 3); cluster(X0 + 0.45, Z0 + 0.45, 5, 4); cluster(1.4, Z1 - 0.45, 5, 5);
  // globos sueltos en el piso
  for (let i = 0; i < 6; i++) b.add(new T.SphereGeometry(0.15, 16, 12).scale(1, 1.15, 1), balloon[(i + 2) % 6], [2.2 + i * 0.45 * Math.cos(i), 0.15, -2.6 + i * 0.3 * Math.sin(i * 2)]);
  // regalos junto al sofá
  const gift = (x: number, z: number, s: number, c: number, rc: number, rot: number) => {
    b.add(box(0.4 * s, 0.3 * s, 0.4 * s), solid(kit, c, 0.4), [x, 0, z], rot);
    b.add(box(0.42 * s, 0.305 * s, 0.06 * s), solid(kit, rc, 0.3), [x, 0, z], rot, 1, { shadow: false });
    b.add(box(0.06 * s, 0.305 * s, 0.42 * s), solid(kit, rc, 0.3), [x, 0, z], rot, 1, { shadow: false });
    b.add(new T.TorusGeometry(0.06 * s, 0.018 * s, 8, 16), solid(kit, rc, 0.3), [x, 0.31 * s, z], [0, rot, 0]);
  };
  gift(-2.55, 2.45, 1, 0x1e88e5, 0xfdd835, 0.3); gift(-2.1, 2.7, 0.8, 0xe53935, 0xffffff, -0.4); gift(-2.6, 2.95, 0.7, 0x43a047, 0xe53935, 0.9);
  obs.push({ kind: 'circle', x: -2.4, z: 2.7, r: 0.45 });

  // ── luz cálida de la sala: lámparas que alumbran de verdad (pocas, sin sombra) ──
  // luz de relleno pareja (sin sombras ni brillos de más) para que la ropa y las caras se lean desde cualquier lado
  root.add(new T.AmbientLight(0xfff6ea, kit.q.lite ? 0.55 : 0.35));
  if (!kit.q.lite) {
    for (const [x, y, z, i] of [[X0 + 0.45, 1.55, 0.9, 3], [-0.6, 2.45, -0.4, 6], [X1 - 1.4, 2.4, 0.2, 5], [1.6, 2.45, 2.4, 5], [-3.2, 2.45, 2.2, 4]] as const) {
      const l = new T.PointLight(0xffe4c4, i, 8, 1.4);
      l.position.set(x, y, z);
      root.add(l);
    }
  }

  // ── sitios: dónde está la gente y qué hace ──
  spots.push(
    stand(X1 - 1.25, -0.9, facing(X1 - 1.25, -0.9, X1, -0.9), 'food', ['coffee', 'phone', 'laughing', 'pointing', 'waiting']),
    stand(X1 - 1.25, 1.1, facing(X1 - 1.25, 1.1, X1, 1.1), 'food', ['coffee', 'iceCream', 'phone', 'photo']),
    stand(X1 - 1.5, 0.1, Math.PI / 2 + Math.PI, 'food', ['photo', 'coffee', 'pointing', 'cheering']),
    stand(X1 - 1.1, Z1 - 1.0, -Math.PI / 2, 'punch', ['coffee', 'laughing', 'waving']),
    stand(-1.9, Z0 + 1.0, 0.2, 'tv', ['dancing', 'pointing', 'clapping', 'cheering']),
    stand(0.7, Z0 + 1.0, -0.2, 'tv', ['dancing', 'clapping', 'cheering', 'photo']),
    stand(2.4, -2.2, 0.6, null, ['dancing', 'clapping', 'cheering', 'laughing']),
    stand(3.3, -1.3, -0.5, null, ['dancing', 'phone', 'clapping']),
    stand(3.3, Z0 + 0.95, Math.PI, 'window', ['phone', 'lookingAround', 'photo', 'waiting']),
    stand(X1 - 0.95, 2.6, -Math.PI / 2, 'window', ['phone', 'lookingAround', 'waiting']),
    stand(X0 + 0.95, -2.4, Math.PI / 2, 'bookshelf', ['reading', 'pointing', 'phone', 'lookingAround']),
    stand(X0 + 0.95, -1.2, Math.PI / 2 + 0.5, 'bookshelf', ['reading', 'phone', 'laughing']),
    stand(3.9, Z1 - 0.95, Math.PI, 'door', ['waving', 'balloons', 'phone', 'waiting']),
    stand(0.2, 2.6, Math.PI, null, ['balloons', 'laughing', 'phone', 'photo']),
    stand(-4.2, 2.6, 0.6, null, ['phone', 'balloons', 'laughing', 'waving']),
  );
  pairs.push(
    [stand(1.7, -1.8, -2.2, null), stand(1.1, -2.3, -2.2 + Math.PI, null)],
    [stand(-4.3, 1.6, 2.4, null), stand(-3.7, 2.2, 2.4 + Math.PI, null)],
    [stand(2.6, 2.6, 1.2, null), stand(3.25, 2.3, 1.2 + Math.PI, null)],
  );

  // ── fundir todo ──
  b.build(root, shadows);
  for (let i = 0; i < walls.length; i++) {
    (walls[i].group.userData as { batch: Batch }).batch.build(walls[i].group, shadows);
    (walls[i].low.userData as { batch: Batch }).batch.build(walls[i].low, shadows);
    delete walls[i].group.userData.batch; delete walls[i].low.userData.batch;
  }
  const t = trees.build(root);
  t.geos.forEach((g) => kit.ownGeo(g));
  t.mats.forEach((m) => kit.own(m));
  t.tex.forEach((x) => kit.ownTex(x));
  root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && m.geometry && !(m as T.InstancedMesh).isInstancedMesh) kit.ownGeo(m.geometry); });
  void wallBatches;

  const area: Area = {
    bounds: [X0 + 0.3, X1 - 0.3, Z0 + 0.3, Z1 - 0.3],
    inside: (x, z) => x > X0 + 0.3 && x < X1 - 0.3 && z > Z0 + 0.3 && z < Z1 - 0.3,
    sample: (r) => [X0 + 0.6 + r() * (W - 1.2), Z0 + 0.6 + r() * (D - 1.2)],
  };
  return {
    // borde del cojín delante del sitio, altura del cojín y frente de la base (m): cada quien se acomoda al sentarse
    seatFit: { sofa: { edge: 0.19, top: 0.48, base: 0.05 }, armchair: { edge: 0.15, top: 0.47, base: 0.05 } },
    id: 'livingRoom', name: { en: 'The birthday party', es: 'La fiesta de cumpleaños' }, root, obstacles: obs, area, spots, pairs,
    places: [
      { id: 'sofa', en: 'on the sofa', es: 'en el sofá' },
      { id: 'armchair', en: 'in the armchair', es: 'en el sillón' },
      { id: 'food', en: 'next to the food table', es: 'junto a la mesa de la comida' },
      { id: 'punch', en: 'next to the punch bowl', es: 'junto al ponche' },
      { id: 'tv', en: 'in front of the TV', es: 'frente a la televisión' },
      { id: 'window', en: 'by the window', es: 'junto a la ventana' },
      { id: 'bookshelf', en: 'next to the bookshelf', es: 'junto a la biblioteca' },
      { id: 'door', en: 'by the door', es: 'junto a la puerta' },
    ],
    view: { center: [0, 0], radius: 6.2, bounds: [X0, X1, Z0, Z1] },
    sky: 'day',
    // sol casi encima (las paredes casi no dan sombra adentro) y más luz de relleno: se ven bien la ropa y las caras
    light: { sunPos: [4, 22, 6], hemi: 1.3 },
    // huecos libres junto a la comida, la biblioteca, el sofá y la pista de baile (los sitios con gente están ocupados)
    pois: [{ x: 2.9, z: -0.2, r: 0.45 }, { x: -3.9, z: -1.9, r: 0.45 }, { x: -0.9, z: 2.3, r: 0.45 }, { x: 0.6, z: -2.6, r: 0.45 }],
    crowd: { full: 18, lite: 13, movers: [3, 2], runners: [0, 0], roles: ['business'] },
    animate: () => {},
    // paredes que se bajan cuando quedan entre la cámara y la sala (y se suben al girar)
    onView: (cx: number, _cy: number, cz: number) => {
      for (const w of walls) {
        const out = (cx - w.c[0]) * w.n[0] + (cz - w.c[1]) * w.n[1];
        const want = out > 0.2 ? 0 : 1;
        w.k += (want - w.k) * 0.18;
        const k = w.k < 0.01 ? 0 : w.k > 0.99 ? 1 : w.k;
        w.group.visible = k > 0;
        w.group.scale.y = Math.max(0.001, k);
        w.group.position.y = 0;
        w.k = k;
      }
    },
  };
}
