/**
 * "Find Them!" — generador SVG por capas (puro, sin React).
 * Cuadrícula 100×220, contorno #3b2a20, una sola sombra (12 % negro, 3 u abajo-derecha).
 * Orden de capas: docs/spec-find-them.md §2.
 *
 * Nota: el spec pide escalas 0,88/1/1,1 con base en y=216; con `viewBox` fijo 0 0 100 220 el 1,1 se
 * saldría por arriba, así que se usa 0,8/0,9/0,99 (misma proporción 0,88:1:1,1).
 */
import type { ClothColor, HairColor, Skin, Traits } from './traits';

export interface RenderOptions {
  /** Prefijo único para ids internos (patrones, máscaras...). Debe ser único por personaje en la página. */
  id: string;
  title?: string;
  /** Añade width/height 100 % para que el SVG llene su contenedor. */
  fit?: boolean;
  /** Retrato ampliado de la cabeza ('Look closer'): sin escala de altura y con el color de ojos (`traits.eyes`). */
  portrait?: boolean;
}

const OUT = '#3b2a20';
const SKIN: Record<Skin, string> = {
  fair: '#fde0c8', light: '#f1c27d', olive: '#d9a066', tan: '#b9794a', brown: '#8a5a3c', dark: '#5c3b28',
};
const HAIR: Record<HairColor, string> = {
  black: '#1f1a17', brown: '#6b4226', blond: '#e3b44a', red: '#c1440e', grey: '#9a9a9a', white: '#ececec',
};
const CLOTH: Record<ClothColor, string> = {
  red: '#b52a2a', orange: '#f08f26', yellow: '#f7d23c', green: '#3aa85f', blue: '#2c5fc2',
  purple: '#8b5fcf', pink: '#f4a6c6', white: '#f6f6f0', black: '#25252d',
};
const BOT: Record<string, string> = {
  blue: '#3f6fb0', black: '#2b2b33', grey: '#8d9099', brown: '#7a5230', khaki: '#c2ae78', navy: '#23365e',
};
const BUILD = {
  slim: { s: 19, w: 16, a: 8, bg: 0 },
  medium: { s: 22, w: 19, a: 10, bg: 0 },
  muscular: { s: 27, w: 18, a: 13, bg: 0 },
  stocky: { s: 24, w: 22, a: 11.5, bg: 6 },
  lanky: { s: 18, w: 15, a: 7, bg: 0 },
} as const;
const H_SCALE = { short: 0.8, average: 0.9, tall: 0.99 } as const;
const A_SCALE = { child: 0.65, teen: 0.92, adult: 1, middle: 1, senior: 0.97 } as const;
/** Cabeza grande de dibujo amable: 1,32× el spec original (más legible en multitudes). */
const HEAD_K = { child: 1.65, teen: 1.43, adult: 1.32, middle: 1.32, senior: 1.32 } as const;

const f = (x: number): string => String(Math.round(x * 10) / 10);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mezcla `hex` con `to` en proporción t. */
function mix(hex: string, to: string, t: number): string {
  const a = rgb(hex);
  const b = rgb(to);
  return '#' + a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t).toString(16).padStart(2, '0')).join('');
}
function lum(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
const darker = (hex: string, t = 0.2) => mix(hex, '#000000', t);

/** Dibuja `d` y su espejo respecto a x=50. */
const both = (d: string, attrs = ''): string =>
  `<path d="${d}"${attrs}/><path d="${d}" transform="matrix(-1 0 0 1 100 0)"${attrs}/>`;

function patternDef(pid: string, kind: string, base: string): string {
  const ink = lum(base) > 0.6 ? '#2b2b33' : '#ffffff';
  const open = `<pattern id="${pid}" patternUnits="userSpaceOnUse" width="8" height="8" fill="${ink}" stroke="none">`;
  switch (kind) {
    case 'stripes':
      return `${open}<rect y="4" width="8" height="4"/></pattern>`;
    case 'dots':
      return `${open}<circle cx="4" cy="4" r="2.1"/></pattern>`;
    case 'checks':
      return `${open}<rect width="4" height="4"/><rect x="4" y="4" width="4" height="4"/></pattern>`;
    default: {
      const c = ink === '#ffffff' ? '#f7d23c' : '#d3342b';
      return `${open}<circle cx="4" cy="2.4" r="1.3"/><circle cx="4" cy="5.6" r="1.3"/><circle cx="2.4" cy="4" r="1.3"/><circle cx="5.6" cy="4" r="1.3"/><circle cx="4" cy="4" r="1" fill="${c}"/></pattern>`;
    }
  }
}

export function renderCharacterSVG(t: Traits, o: RenderOptions): string {
  const p = o.id.replace(/[^A-Za-z0-9_-]/g, '_');
  const cx = 50;
  const skin = SKIN[t.skin];
  const hairHex = t.hairColor ? HAIR[t.hairColor] : '#5a4636';
  const beardHex = HAIR[t.beardColor ?? t.hairColor ?? 'brown'];
  const topHex = CLOTH[t.topColor];
  const accHex = CLOTH[t.accessoryColor];
  const fem = t.gender === 'female';

  // ── geometría ──
  const b = BUILD[t.build];
  let s: number = b.s;
  let w: number = b.w;
  const a: number = b.a;
  let bg: number = b.bg;
  if (t.age === 'middle') bg += 2;
  if (fem) { s -= 1.5; w -= 2; }
  const hem = w + bg * 0.6;
  const hh = hem + 2; // medio ancho de cadera
  const lanky = t.build === 'lanky';
  const ext = lanky ? 9.5 : 0;
  const S = o.portrait ? 1 : H_SCALE[t.height] * A_SCALE[t.age] * (lanky ? 214 / 223.5 : 1);
  const k = HEAD_K[t.age];
  const headT = `translate(50 37) scale(${Math.round(k * 1000) / 1000}) translate(-50 -37)`;
  const longSleeve = !(t.top === 'tshirt' || t.top === 'dress');
  const ye = longSleeve ? 86 : 60; // final de manga

  // ── defs ──
  const defs: string[] = [];
  const mask = (mid: string, sid: string) =>
    `<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="-20" width="100" height="260"><rect x="0" y="-20" width="100" height="260" fill="#fff"/><use href="#${sid}" transform="translate(-3 -3)"/></mask>`;
  const shade = (sid: string, mid: string) =>
    `<use href="#${sid}" fill="#000" fill-opacity=".12" stroke="none" mask="url(#${mid})"/>`;

  // ── torso + mangas (+ falda del vestido) ──
  const R = cx + s;
  const L = cx - s;
  const xb = cx + w + bg;
  const torsoD =
    `M44.5 41C48 42.6 52 42.6 55.5 41L${f(R - 3.5)} 43Q${f(R)} 43.5 ${f(R)} 49C${f(R)} 66 ${f(xb)} 70 ${f(xb)} 88C${f(xb)} 98 ${f(cx + hem)} 104 ${f(cx + hem)} 110H${f(cx - hem)}C${f(cx - hem)} 104 ${f(cx - w - bg)} 98 ${f(cx - w - bg)} 88C${f(cx - w - bg)} 70 ${f(L)} 66 ${f(L)} 49Q${f(L)} 43.5 ${f(L + 3.5)} 43Z`;
  const cA = (sg: number) => cx + sg * (s + a / 2 - 3);
  const ARM = 6; // grados hacia fuera
  const handY = 99;
  const armCL = cA(-1);
  let tp = '';
  if (t.top === 'dress') {
    tp += `<path d="M${f(cx - hem)} 106L${f(cx - hem - 13)} 150Q50 156 ${f(cx + hem + 13)} 150L${f(cx + hem)} 106Z"/>`;
  }
  tp += `<path d="${torsoD}"/>`;
  defs.push(`<g id="${p}t">${tp}</g>`);

  // ── patrón de ropa ──
  const hasPat = t.topPattern !== 'plain';
  if (hasPat) defs.push(patternDef(`${p}p`, t.topPattern, topHex));
  const hasScarfPat = t.accessories.includes('scarf') && t.accessoryPattern === 'stripes';
  if (hasScarfPat) defs.push(patternDef(`${p}q`, 'stripes', accHex));

  // ── piernas ──
  const xo = cx - hh;
  const xi = cx - 0.8;
  const legD = (x0: number, x1: number, yEnd: number, tap: number) =>
    `M${f(x0)} 100L${f(x0 + tap)} ${yEnd}H${f(x1 - tap)}L${f(x1)} 100Z`;
  const bare = t.bottoms === 'shorts' || t.bottoms === 'skirt' || t.bottoms === 'none';
  const lw = hh - 0.8;
  const sk = lw * 0.64;
  const skinLegD = (mid: number) => `M${f(mid - sk / 2)} 100L${f(mid - sk / 2 + 0.5)} 205H${f(mid + sk / 2 - 0.5)}L${f(mid + sk / 2)} 100Z`;
  const midL = (xo + xi) / 2;
  const midR = 100 - midL;
  let legsShape = '';
  let legsPaint = '';
  const botHex = t.bottomsColor ? BOT[t.bottomsColor] ?? '#3f6fb0' : '#3f6fb0';
  if (bare) {
    legsShape = `<path d="${skinLegD(midL)}"/><path d="${skinLegD(midR)}"/>`;
    legsPaint = `<use href="#${p}l" fill="${skin}"/>`;
  } else {
    const yEnd = t.bottoms === 'shorts' ? 152 : 205;
    const tap = t.bottoms === 'shorts' ? 0 : 0.8;
    legsShape = `<path d="${legD(xo, xi, yEnd, tap)}"/><path d="${legD(100 - xi, 100 - xo, yEnd, tap)}"/>`;
    legsPaint = `<use href="#${p}l" fill="${botHex}"/>`;
  }
  defs.push(`<g id="${p}l">${legsShape}</g>`);

  let legs = '';
  if (bare && t.bottoms === 'shorts') {
    legs += `${legsPaint}`;
    const sd = `<path d="${legD(xo, xi, 152, 0)}"/><path d="${legD(100 - xi, 100 - xo, 152, 0)}"/>`;
    legs += `<g fill="${botHex}">${sd}</g>`;
  } else {
    legs += legsPaint;
    if (bare && t.bottoms === 'skirt') {
      legs += `<path d="M${f(cx - hh)} 100L${f(cx - hh - 10)} 142Q50 148 ${f(cx + hh + 10)} 142L${f(cx + hh)} 100Z" fill="${botHex}"/>`;
    }
  }
  if (!bare) legs += shade(`${p}l`, `${p}ml`);
  else if (t.bottoms === 'shorts') legs += shade(`${p}l`, `${p}ml`);
  if (!bare || t.bottoms === 'shorts') defs.push(mask(`${p}ml`, `${p}l`));
  if (t.bottoms === 'jeans') {
    legs += `<g fill="none" stroke="#e9b44c" stroke-width=".9" stroke-dasharray="2 1.5">${both(`M${f(xo + 2.5)} 112L${f(xo + 3)} 203`)}</g>`;
    legs += `<g fill="none" stroke-width="1.2" opacity=".55">${both(`M${f(xo + 4)} 111q4 4 8 0`)}</g>`;
  } else if (t.bottoms === 'trousers') {
    legs += `<g fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.2">${both(`M${f(midL)} 124L${f(midL)} 202`)}</g>`;
  }

  // ── zapatos ──
  const fx = (inner: number, outer: number) => ({ x: Math.min(inner, outer) - 3.5, wd: Math.abs(outer - inner) + 5.5 });
  const footL = fx(xi - 0.8, xo + 0.8);
  const footR = { x: 100 - xi + 0.8 - 2, wd: footL.wd };
  let shoes = '';
  const oneShoe = (ft: { x: number; wd: number }, mid: number): string => {
    if (t.shoes === 'sandals') {
      return (
        `<rect x="${f(ft.x)}" y="205" width="${f(ft.wd)}" height="9" rx="4" fill="${skin}"/>` +
        `<path d="M${f(ft.x + 1)} 208.5H${f(ft.x + ft.wd - 1)}M${f(ft.x + 1)} 211.5H${f(ft.x + ft.wd - 1)}" stroke="#8c5a35" stroke-width="1.6" fill="none"/>` +
        `<rect x="${f(ft.x - 0.5)}" y="213.4" width="${f(ft.wd + 1)}" height="2.8" rx="1.4" fill="#8c5a35"/>`
      );
    }
    const boot = t.shoes === 'boots';
    const col = boot ? '#5a3a24' : '#f6f6f0';
    let out = '';
    if (boot) out += `<rect x="${f(mid - lw / 2 - 1.2)}" y="188" width="${f(lw + 2.4)}" height="19" rx="2.5" fill="${col}"/>`;
    out += `<rect x="${f(ft.x)}" y="203.5" width="${f(ft.wd)}" height="12.5" rx="5.5" fill="${col}"/>`;
    out += `<path d="M${f(ft.x + 2)} 212.6H${f(ft.x + ft.wd - 2)}" stroke="${boot ? '#24160e' : '#8a8a92'}" stroke-width="1.8" fill="none"/>`;
    if (!boot) out += `<path d="M${f(mid - 2)} 207l4 0M${f(mid - 2)} 209.4l4 0" stroke="#2c5fc2" stroke-width="1.2" fill="none"/>`;
    return out;
  };
  shoes += oneShoe(footL, midL) + oneShoe(footR, midR);

  // ── capa 1/2: mochila, paraguas, pelo trasero ──
  const hasAcc = (x: string) => (t.accessories as string[]).includes(x);
  let back = '';
  if (hasAcc('backpack')) {
    const hw = s + a + 2.5;
    back += `<rect x="${f(cx - hw)}" y="40" width="${f(hw * 2)}" height="48" rx="9" fill="${accHex}"/>`;
  }
  let umbrellaFront = '';
  if (hasAcc('umbrella')) {
    const ux = armCL - Math.sin((ARM * Math.PI) / 180) * (handY - 45);
    back +=
      `<path d="M${f(ux)} 84V206" stroke-width="4.6"/><path d="M${f(ux)} 84V206" stroke="#7d7d86" stroke-width="2"/>` +
      `<path d="M${f(ux)} 100c-6 8-6 44-4.2 66h8.4c1.8-22 1.8-58-4.2-66z" fill="${accHex}"/>` +
      `<path d="M${f(ux - 4.6)} 150h9.2" stroke-width="1.6" fill="none"/>`;
  }
  const curlBack = [[35, 19, 6.5], [41, 10, 6.5], [50, 7.5, 6.5], [59, 10, 6.5], [65, 19, 6.5], [34, 29, 5.5], [66, 29, 5.5]];
  const curlFront = [[41.5, 11, 4.5], [50, 9.8, 4.5], [58.5, 11, 4.5], [38, 21, 3.8], [62, 21, 3.8]];
  const cloud = (id: string, pts: number[][]) => {
    defs.push(`<g id="${id}">${pts.map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')}</g>`);
    return `<g fill="${hairHex}"><use href="#${id}" stroke-width="${f(5 / k)}"/><use href="#${id}" stroke="none"/></g>`;
  };
  const hairFill = `fill="${hairHex}"`;
  let hairBack = '';
  const hs = t.hairStyle;
  if (hs === 'long') hairBack = `<path d="M34.5 20C30 3 70 3 65.5 20L69 54C60 58 40 58 31 54Z" ${hairFill}/>`;
  else if (hs === 'straight') hairBack = `<path d="M34.5 20C31 3 69 3 65.5 20L66.5 39C58 41 42 41 33.5 39Z" ${hairFill}/>`;
  else if (hs === 'wavy') hairBack = `<path d="M34 20C30 3 70 3 66 20C70 28 66 32 69 38C72 44 66 46 68 51C60 55 40 55 32 51C34 46 28 44 31 38C34 32 30 28 34 20Z" ${hairFill}/>`;
  else if (hs === 'ponytail') hairBack = `<path d="M59 11C73 6 80 22 73 42C71 48 66 46 67.5 40C69 30 66 22 59 19Z" ${hairFill}/>`;
  else if (hs === 'bun') hairBack = `<circle cx="50" cy="8.2" r="6" ${hairFill}/>`;
  else if (hs === 'curly') hairBack = cloud(`${p}cb`, curlBack);

  // ── capa 5–9: ropa, tatuaje, reloj, cuello ──
  let torso = `<use href="#${p}t" fill="${topHex}"/>`;
  if (hasPat) torso += `<use href="#${p}t" fill="url(#${p}p)" stroke="none"/>`;
  torso += shade(`${p}t`, `${p}mt`);
  defs.push(mask(`${p}mt`, `${p}t`));
  const dk = darker(topHex, 0.22);
  const arm = (sg: number): string => {
    const c = cA(sg);
    const x0 = c - a / 2;
    const hr = a / 2 + 1.8;
    let g = `<rect x="${f(x0)}" y="${ye - 6}" width="${a}" height="${f(handY - ye + 6)}" rx="${a / 2}" fill="${skin}"/>`;
    g += `<circle cx="${f(c)}" cy="${handY + 1}" r="${f(hr)}" fill="${skin}"/>`;
    g += `<path d="M${f(c + sg * hr * 0.35)} ${handY + 1}l${f(sg * hr * 0.45)} ${f(hr * 0.5)}" stroke-width="1.1" fill="none"/>`;
    if (t.tattoo && !longSleeve && sg > 0) {
      const x1 = c - a * 0.28;
      const x2 = c + a * 0.28;
      g += `<path d="M${f(x1)} 66L${f(x2)} 69L${f(x1)} 72L${f(x2)} 75L${f(x1)} 78L${f(x2)} 81" fill="none" stroke="#2b4f6e" stroke-width="1.8"/>`;
    }
    if (t.watch && sg < 0) {
      g += `<rect x="${f(x0 - 0.7)}" y="88" width="${f(a + 1.4)}" height="5" rx="1.6" fill="#3a3a44" stroke-width="1.4"/><circle cx="${f(c)}" cy="90.5" r="2.1" fill="#f6f6f0" stroke-width="1.2"/>`;
    }
    const sl = `<rect x="${f(x0)}" y="41" width="${a}" height="${ye - 41}" rx="${a / 2}"`;
    g += `${sl} fill="${topHex}"/>`;
    if (hasPat) g += `${sl} fill="url(#${p}p)" stroke="none"/>`;
    g += `<rect x="${f(c + a / 2 - 3)}" y="46" width="2.6" height="${ye - 50}" rx="1.3" fill="#000" fill-opacity=".12" stroke="none"/>`;
    if (longSleeve) g += `<rect x="${f(x0)}" y="${ye - 4}" width="${a}" height="4" rx="1.5" fill="${dk}" stroke-width="1.4"/>`;
    return `<g transform="rotate(${-sg * ARM} ${f(c)} 45)">${g}</g>`;
  };
  const arms = arm(-1) + arm(1);
  const neck = `<path d="M44.5 36V42Q50 47.5 55.5 42V36Z" fill="${skin}"/>`;

  // detalles por tipo de prenda (después del cuello)
  let detail = '';
  const thin = 'fill="none" stroke-width="1.6"';
  switch (t.top) {
    case 'tshirt':
      detail = `<path d="M44.5 41.6Q50 47.4 55.5 41.6" ${thin}/>`;
      break;
    case 'dress':
      detail = `<path d="M44.5 41.6Q50 47.4 55.5 41.6" ${thin}/><rect x="${f(cx - w - bg - 0.5)}" y="96" width="${f((w + bg + 0.5) * 2)}" height="4.4" fill="${dk}" stroke-width="1.4"/>`;
      break;
    case 'shirt':
      detail =
        `<path d="M44.5 41L49.6 50.5L43.8 47.6Z" fill="#f6f6f0"/><path d="M55.5 41L50.4 50.5L56.2 47.6Z" fill="#f6f6f0"/>` +
        `<path d="M50 51V110" ${thin} stroke-opacity=".6"/>` +
        [62, 76, 90, 104].map((y) => `<circle cx="50" cy="${y}" r="1.1" fill="${OUT}" stroke="none"/>`).join('');
      break;
    case 'hoodie':
      detail =
        `<path d="M42 41.5C43.5 49.5 56.5 49.5 58 41.5C57 45 55 46 50 46C45 46 43 45 42 41.5Z" fill="${dk}" stroke-width="1.8"/>` +
        `<path d="M47.4 47.5v8M52.6 47.5v8" ${thin}/>` +
        `<path d="M${f(cx - w * 0.7)} 90Q50 95 ${f(cx + w * 0.7)} 90L${f(cx + hem - 1)} 106H${f(cx - hem + 1)}Z" ${thin}/>`;
      break;
    case 'jacket':
      detail =
        `<path d="M45.5 41.5L50 54L54.5 41.5Z" fill="#f6f6f0" stroke-width="1.4"/>` +
        `<path d="M44.5 41L50 52L45.5 58Z" fill="${dk}" stroke-width="1.6"/><path d="M55.5 41L50 52L54.5 58Z" fill="${dk}" stroke-width="1.6"/>` +
        `<path d="M50 52V110" ${thin}/>`;
      break;
    case 'sweater':
      detail =
        `<rect x="${f(cx - hem)}" y="104" width="${f(hem * 2)}" height="6" fill="${dk}" stroke-width="1.5"/>` +
        `<path d="M43 41.5C46 47 54 47 57 41.5" fill="none" stroke="${dk}" stroke-width="3.4"/><path d="M43 41.5C46 47 54 47 57 41.5" ${thin} stroke-width="1.2"/>`;
      break;
  }

  // ── cabeza (capas 10–17) ──
  const head: string[] = [];
  const ears = `<g fill="${skin}"><circle cx="37" cy="25" r="3.2"/><circle cx="63" cy="25" r="3.2"/></g>`;
  head.push(ears);
  head.push(`<use href="#${p}h" fill="${skin}"/>` + shade(`${p}h`, `${p}mh`));
  defs.push(`<circle id="${p}h" cx="50" cy="24" r="13"/>`, mask(`${p}mh`, `${p}h`));
  head.push(`<circle cx="39" cy="28" r="2.6" fill="#ff6b6b" fill-opacity=".22" stroke="none"/><circle cx="61" cy="28" r="2.6" fill="#ff6b6b" fill-opacity=".22" stroke="none"/>`);
  head.push(`<path d="M50 24.6q1.8 2.6-.2 3.4" fill="none" stroke-width="1.2" stroke-opacity=".6"/>`);
  if (t.freckles) {
    const fc = darker(skin, 0.38);
    head.push(`<g fill="${fc}" stroke="none">${[[43.5, 26.6], [46.6, 26], [41.4, 25.6], [56.5, 26.6], [53.4, 26], [58.6, 25.6]].map((c) => `<circle cx="${c[0]}" cy="${c[1]}" r=".95"/>`).join('')}</g>`);
  }
  if (t.age === 'middle' || t.age === 'senior') {
    const op = t.age === 'senior' ? 0.6 : 0.35;
    head.push(`<path d="M38.2 21.2l-1.8-1M38.2 23.4l-1.8 1M61.8 21.2l1.8-1M61.8 23.4l1.8 1M44 28.6q-2.2 3-.8 6M56 28.6q2.2 3 .8 6" fill="none" stroke-width="1" stroke-opacity="${op}"/>`);
  }
  if (t.scar) head.push(`<path d="M57.4 19.4l3.4 9.4M56 22.6l2.8-1M58.2 26l2.8-1" fill="none" stroke="#b03a35" stroke-width="1.4"/>`);
  // ojos, cejas, boca
  const brow = darker(hairHex, 0.28);
  if (o.portrait && t.eyes) {
    const iris = { brown: '#7a4a24', blue: '#3f8fe0', green: '#3aa05a' }[t.eyes];
    head.push(`<g stroke="${OUT}" stroke-width=".7"><ellipse cx="43" cy="19.8" rx="3" ry="3.2" fill="#fff"/><ellipse cx="57" cy="19.8" rx="3" ry="3.2" fill="#fff"/></g><circle cx="43" cy="19.9" r="1.9" fill="${iris}" stroke="none"/><circle cx="57" cy="19.9" r="1.9" fill="${iris}" stroke="none"/><circle cx="43" cy="19.9" r=".8" fill="${OUT}" stroke="none"/><circle cx="57" cy="19.9" r=".8" fill="${OUT}" stroke="none"/>`);
  } else head.push(`<path d="M43 19.8a1.7 2.2 0 1 0 .01 0zM57 19.8a1.7 2.2 0 1 0 .01 0z" fill="${OUT}" stroke="none"/>`);
  head.push(`<path d="M39.5 17.4Q43 15.2 46.5 17M53.5 17Q57 15.2 60.5 17.4" fill="none" stroke="${brow}" stroke-width="1.9"/>`);
  if (fem) head.push(`<path d="M39.8 20.4l-1.8-1.4M60.2 20.4l1.8-1.4" fill="none" stroke-width="1.2"/>`);
  const smile = `<path d="M45.5 30.8Q50 35.2 54.5 30.8" fill="none" stroke-width="1.6"/>`;
  // vello facial
  const beardD = 'M37.3 24C36.6 36 42 41 50 41S63.4 36 62.7 24C61.5 28 59.5 29.6 57 29.2C54.5 28 52 28.4 50 29.3C48 28.4 45.5 28 43 29.2C40.5 29.6 38.5 28 37.3 24Z';
  const mouthInBeard = `<path d="M45.8 31.2Q50 36.4 54.2 31.2Z" fill="#f0a29a" stroke-width="1.2"/>`;
  if (t.facialHair === 'beard') head.push(`<path d="${beardD}" fill="${beardHex}"/>${mouthInBeard}`);
  else if (t.facialHair === 'stubble') head.push(smile, `<path d="${beardD}" fill="${darker(beardHex, 0.1)}" fill-opacity=".45" stroke="none"/>`);
  else if (t.facialHair === 'moustache') head.push(smile, `<path d="M42.6 29.4C45 27.6 48.6 28.6 50 29.6C51.4 28.6 55 27.6 57.4 29.4C56.4 32.4 53 31.4 50 31C47 31.4 43.6 32.4 42.6 29.4Z" fill="${beardHex}" stroke-width="1.8"/>`);
  else head.push(smile);

  // pelo delantero
  const cap = (inner: string) => `<path d="M36 23C34 3 66 3 64 23${inner}Z" ${hairFill}/>`;
  const capIn = 'L62.5 20C61 15 58 12.5 52 13.2C46.5 13.8 42 12 39 15.5C37.7 17 37 20 36.5 23';
  switch (hs) {
    case 'short':
    case 'ponytail':
    case 'bun':
      head.push(cap(capIn));
      break;
    case 'long':
      head.push(cap(capIn), both('M36 23C34.5 33 33.5 44 34.5 54C37 56 40 56 42 54C40.5 44 40.5 33 40.5 23Z', ` ${hairFill}`));
      break;
    case 'straight':
      head.push(cap(capIn), both('M36 23C34.5 28 34 33 34.5 39C36.5 40.6 39.2 40.6 40.8 39C39.8 33 39.8 28 40.4 23Z', ` ${hairFill}`));
      break;
    case 'wavy':
      head.push(cap('L62.5 20C61 16 59 13.6 55 13C50 12.6 46 15 43 13.4C40 12.6 38.4 16 36.5 23'), both('M36 23C32.5 29 38 33 34.4 41C36.4 43.6 41.2 42.6 41 40C42 34 38.4 29 40.2 23Z', ` ${hairFill}`));
      break;
    case 'spiky':
      head.push(`<path d="M36 23L32.6 11L40 14L41 3L47 10.5L50 1.5L53 10.5L59 3L60 14L67.4 11L64 23L62.4 20C60 15 56 13.4 50 13.4C44 13.4 40 15 37.6 20Z" ${hairFill}/>`);
      break;
    case 'receding':
      head.push(`<path d="M36 23C34 3 66 3 64 23L61.8 23C61.8 18 60.6 14 58 11.4C55.6 9.6 53 13.2 50 13.2C47 13.2 44.4 9.6 42 11.4C39.4 14 38.2 18 38.2 23Z" ${hairFill}/>`);
      break;
    case 'curly':
      head.push(cloud(`${p}cf`, curlFront));
      break;
    default:
      break;
  }
  // gafas
  const gl = '#2b2b33';
  if (t.glasses === 'round') {
    head.push(`<g fill="#fff" fill-opacity=".25" stroke="${gl}" stroke-width="1.8"><circle cx="43" cy="22" r="5.5"/><circle cx="57" cy="22" r="5.5"/></g><path d="M48.5 22h3M37.5 21.6L36 20.6M62.5 21.6L64 20.6" fill="none" stroke="${gl}" stroke-width="1.6"/>`);
  } else if (t.glasses === 'square') {
    head.push(`<g fill="#fff" fill-opacity=".25" stroke="${gl}" stroke-width="2.2"><rect x="37.6" y="17.6" width="10.8" height="8.8" rx="2.2"/><rect x="51.6" y="17.6" width="10.8" height="8.8" rx="2.2"/></g><path d="M48.4 21.5h3.2M37.6 21.2L36 20.2M62.4 21.2L64 20.2" fill="none" stroke="${gl}" stroke-width="1.8"/>`);
  } else if (t.glasses === 'sun') {
    head.push(`<path d="M37 19.4h11.6v3.6a5.8 4.4 0 0 1-11.6 0zM51.4 19.4H63v3.6a5.8 4.4 0 0 1-11.6 0z" fill="#1d1d24" stroke="${gl}" stroke-width="1.6"/><path d="M48.6 20.6h2.8M37 20.4L35.8 19.6M63 20.4L64.2 19.6" fill="none" stroke="${gl}" stroke-width="1.6"/><path d="M39.5 21.6l2.4-1.2M53.9 21.6l2.4-1.2" stroke="#fff" stroke-opacity=".5" stroke-width="1" fill="none"/>`);
  }
  // pendientes
  if (t.earrings) head.push(`<g fill="none" stroke="#e0a21c" stroke-width="1.6"><circle cx="37" cy="30.2" r="2"/><circle cx="63" cy="30.2" r="2"/></g>`);
  // sombrero
  if (t.hat !== 'none') {
    const hc = CLOTH[t.hatColor ?? 'red'];
    const hd = darker(hc, 0.25);
    if (t.hat === 'cap') {
      head.push(`<path d="M36.8 15C35 -1 65 -1 63.2 15Z" fill="${hc}"/><circle cx="50" cy="3.6" r="1.1" fill="${hd}" stroke="none"/><path d="M35 15.6C43 19 57 19 65 15.6C62 12.8 38 12.8 35 15.6Z" fill="${hd}"/>`);
    } else if (t.hat === 'beanie') {
      head.push(`<path d="M36.8 15.8C34 -3 66 -3 63.2 15.8Z" fill="${hc}"/><rect x="36" y="10.6" width="28" height="5.4" rx="1.6" fill="${hd}"/><path d="M41 11.4v3.8M45.5 11.4v3.8M50 11.4v3.8M54.5 11.4v3.8M59 11.4v3.8" stroke-width="1" fill="none"/>`);
    } else {
      const band = lum(hc) > 0.6 ? '#25252d' : '#f6f6f0';
      head.push(`<ellipse cx="50" cy="11.6" rx="23.5" ry="4.8" fill="${hc}"/><path d="M38.5 12C37 -3 63 -3 61.5 12Z" fill="${hc}" stroke-width="2.2"/><path d="M38.2 9.8C45 12 55 12 61.8 9.8L61.6 12.4C55 14.6 45 14.6 38.4 12.4Z" fill="${band}" stroke-width="1.5"/>`);
    }
  }
  const headGroup = `<g transform="${headT}" stroke-width="${f(2.5 / k)}">${head.join('')}</g>`;

  // bufanda y parte delantera de mochila / paraguas
  let front = '';
  if (hasAcc('scarf')) {
    const sc = `<path d="M40.4 38.6Q50 45.5 59.6 38.6L61.2 46.6Q50 53.6 38.8 46.6Z"/><path d="M51.5 48.4L60.4 47.4L62.4 68L53 69.6Z"/>`;
    defs.push(`<g id="${p}s">${sc}</g>`);
    front += `<use href="#${p}s" fill="${accHex}"/>`;
    if (hasScarfPat) front += `<use href="#${p}s" fill="url(#${p}q)" stroke="none"/>`;
    front += `<path d="M53.6 69.2l-.4 3M56 68.8l-.2 3.2M58.6 68.4l0 3.2M61 68.2l.2 3" stroke-width="1.4" fill="none"/>`;
  }
  if (hasAcc('backpack')) {
    front += `<g fill="${darker(accHex, 0.2)}" stroke-width="1.5">${both(`M${f(cx - 10)} 43.5l4.2 0l.8 28H${f(cx - 11)}z`)}</g>`;
  }
  front += umbrellaFront;

  // ── ensamblado ──
  const up = (inner: string) => {
    const tr = `${lanky ? `translate(0 ${-ext}) ` : ''}${t.age === 'senior' ? 'rotate(3 50 110)' : ''}`.trim();
    return tr ? `<g transform="${tr}">${inner}</g>` : inner;
  };
  const sc = f(S);
  const tx = f(cx * (1 - S));
  const ty = f(216 * (1 - S));
  // postura sentada (preset A1-9): caderas bajadas, piernas acortadas y un asiento simple bajo la persona
  const sit = t.posture === 'sitting_on' && !o.portrait;
  const D = 46;
  const lowerBody = sit ? `<g transform="translate(0 ${100 + D}) scale(1 .56) translate(0 -100)">${legs}${shoes}</g>` : legs + shoes;
  const seat = sit ? `<rect x="14" y="${100 + D - 4}" width="72" height="9" rx="3" fill="#b9794a"/><path d="M20 ${100 + D + 5}v${216 - 100 - D - 5}M80 ${100 + D + 5}v${216 - 100 - D - 5}" stroke="#7a5230" fill="none"/>` : '';
  const sitUp = (inner: string) => (sit ? `<g transform="translate(0 ${D})">${inner}</g>` : inner);
  const body =
    sitUp(up(back + (hairBack ? `<g transform="${headT}" stroke-width="${f(2.5 / k)}">${hairBack}</g>` : ''))) + seat + lowerBody +
    sitUp(up(torso + arms + neck + detail + headGroup + front));

  const title = o.title ? `<title>${o.title.replace(/[<&>]/g, '')}</title>` : '';
  const size = o.fit ? ' width="100%" height="100%"' : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o.portrait ? '14 -12 72 72' : '0 -16 100 236'}"${size}${o.title ? ' role="img"' : ' aria-hidden="true"'} preserveAspectRatio="${o.portrait ? 'xMidYMid meet' : 'xMidYMax meet'}">` +
    title +
    `<defs>${defs.join('')}</defs>` +
    `<g transform="translate(${tx} ${ty}) scale(${sc})" stroke="${OUT}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`
  );
}
