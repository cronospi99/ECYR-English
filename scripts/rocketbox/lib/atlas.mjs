/**
 * Atlas por personaje: color (RGBA, la parte "opacity" conserva su alfa), normal y ORM.
 * ORM (canales de glTF): R = máscara de ropa teñible (0 piel/pelo, 255 ropa; no es oclusión,
 * el material no declara occlusionTexture), G = rugosidad, B = metal.
 * La especular de Rocketbox se convierte a rugosidad: más especular → superficie más lisa.
 *
 * Transparencia del pelo: las celdas se copian píxel a píxel (sin mezclarlas con un fondo, que dejaba el atlas opaco
 * y gris entre mechón y mechón), el color de cada mechón se extiende por debajo de lo transparente y el alfa se
 * ajusta para que, tras reducir la textura, el recorte (HAIR_CUTOFF) deje la misma superficie de pelo que el original.
 */
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readTGA } from './tga.mjs';
import { ALPHA_PARTS, ATLAS, CELLS, HAIR_CUTOFF, PAD } from '../characters.mjs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Rugosidad y metal a partir de la especular (escala de grises). */
function specToORM(spec, part) {
  const { data, width, height } = spec;
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
    const rough = clamp(0.95 - 0.75 * Math.sqrt(s), 0.32, 0.95);
    const metal = part === 'pistol' || part === 'equipment' || part === 'tools' ? (s > 0.55 ? 0.85 : 0) : 0;
    out[i * 4] = 0;
    out[i * 4 + 1] = Math.round(rough * 255);
    out[i * 4 + 2] = Math.round(metal * 255);
    out[i * 4 + 3] = 255;
  }
  return { data: out, width, height };
}

/**
 * Máscara de ropa en la textura del cuerpo: lo que no parece piel (heurística YCbCr).
 * Sirve para teñir la ropa sin tocar manos ni cara. Solo se aplica a la celda "body".
 */
function clothMask(color, orm) {
  const { data, width, height } = color;
  for (let i = 0; i < width * height; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    const skin = y > 45 && cb > 80 && cb < 125 && cr > 135 && cr < 172 && r > g && r > b;
    orm.data[i * 4] = skin ? 0 : 255;
  }
}

/**
 * Extiende el color hacia los píxeles vacíos (`filled` = 0) con una pirámide de promedios: así los mipmaps y el
 * filtrado bilineal mezclan cada borde con su propio color y no con el fondo. No toca los píxeles llenos ni el alfa.
 */
function dilate(img, filled) {
  const { data, width: w, height: h } = img;
  const levels = [{ w, h, c: new Float32Array(w * h * 3), k: new Float32Array(w * h) }];
  for (let i = 0; i < w * h; i++) if (filled[i]) { levels[0].k[i] = 1; for (let j = 0; j < 3; j++) levels[0].c[i * 3 + j] = data[i * 4 + j]; }
  for (let L = levels[0]; L.w > 1 || L.h > 1;) {
    const n = { w: Math.ceil(L.w / 2), h: Math.ceil(L.h / 2) }; n.c = new Float32Array(n.w * n.h * 3); n.k = new Float32Array(n.w * n.h);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x, o = (y >> 1) * n.w + (x >> 1); if (!L.k[i]) continue; n.k[o] += 1; for (let j = 0; j < 3; j++) n.c[o * 3 + j] += L.c[i * 3 + j]; }
    for (let i = 0; i < n.k.length; i++) if (n.k[i]) { for (let j = 0; j < 3; j++) n.c[i * 3 + j] /= n.k[i]; n.k[i] = 1; }
    levels.push((L = n));
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const L = levels[l], up = levels[l + 1];
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x, o = (y >> 1) * up.w + (x >> 1); if (!L.k[i]) for (let j = 0; j < 3; j++) L.c[i * 3 + j] = up.c[o * 3 + j]; }
  }
  for (let i = 0; i < w * h; i++) if (!filled[i]) for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.round(levels[0].c[i * 3 + j]);
}

/** Parte de la imagen que pasa el recorte de transparencia. */
const coverage = (data, gain = 1) => { let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i] * gain >= HAIR_CUTOFF * 255) n++; return n / (data.length / 4); };
/** Sube (o baja) el alfa hasta que el recorte deje la misma superficie que en la textura original. */
function keepCoverage(img, target) {
  let lo = 0.25, hi = 4;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (coverage(img.data, m) < target) lo = m; else hi = m; }
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.min(255, Math.round(img.data[i] * hi));
}

/** Escala una imagen RGBA a `w` × `h` (sharp premultiplica el alfa: lo transparente no ensucia los bordes). */
async function scale(img, w, h, kernel = 'lanczos3') {
  const data = await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } }).resize(w, h, { fit: 'fill', kernel }).raw().toBuffer();
  return { data, width: w, height: h };
}

/** Copia una imagen ya escalada a su celda, con un margen de `pad` px que repite el borde (para los mipmaps). */
function blit(dst, size, img, x, y, pad) {
  const { data, width: w, height: h } = img;
  for (let r = -pad; r < h + pad; r++) for (let c = -pad; c < w + pad; c++) {
    const s = (clamp(r, 0, h - 1) * w + clamp(c, 0, w - 1)) * 4, d = ((y + pad + r) * size + x + pad + c) * 4;
    for (let k = 0; k < 4; k++) dst[d + k] = data[s + k];
  }
}

/** Píxeles que usa la malla (triángulos de las UV, 0-1, con un borde de 2 px). */
async function uvMask(tris, w, h) {
  let d = '';
  for (let i = 0; i < tris.length; i += 6) d += `M${(tris[i] * w).toFixed(1)} ${(tris[i + 1] * h).toFixed(1)}L${(tris[i + 2] * w).toFixed(1)} ${(tris[i + 3] * h).toFixed(1)}L${(tris[i + 4] * w).toFixed(1)} ${(tris[i + 5] * h).toFixed(1)}Z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="4"/></svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer();
}

function findTexture(dir, prefix, part, kind) {
  // algunas fuentes traen variantes con sufijo (_a, _b): se usa la primera
  for (const sfx of ['', '_a', '_b']) {
    const f = join(dir, `${prefix}_${part}_${kind}${sfx}.tga`);
    if (existsSync(f)) return f;
  }
  return null;
}

/**
 * @param texDir carpeta Textures del personaje
 * @param prefix prefijo de material (p. ej. f001)
 * @param parts partes presentes (body, head, opacity…)
 * @param uvs triángulos UV de cada parte (opcional): lo negro que la malla no usa se rellena con el color vecino
 * @param mesh true si la parte transparente es una rejilla fina (visera) y no pelo: se cierran sus agujeros, que a tamaño
 *   de juego solo dan moaré y ruido; de lejos la original también se ve maciza
 * @returns PNGs (Buffer) de color, normal y ORM, los mismos a la mitad (`lite`) y la región UV de cada parte
 */
export async function buildAtlas(texDir, prefix, parts, uvs = {}, { mesh = false } = {}) {
  const regions = {}, src = [];
  for (const part of parts) {
    const cell = CELLS[part];
    if (!cell) throw new Error(`Parte sin celda en el atlas: ${part}`);
    const [x, y, w, h] = cell;
    regions[part] = [(x + PAD) / ATLAS, (y + PAD) / ATLAS, (w - PAD * 2) / ATLAS, (h - PAD * 2) / ATLAS];
    const colorFile = findTexture(texDir, prefix, part, 'color');
    if (!colorFile) throw new Error(`Falta la textura de color de ${prefix}_${part}`);
    const color = readTGA(colorFile);
    const normalFile = findTexture(texDir, prefix, part, 'normal');
    const normal = normalFile ? readTGA(normalFile) : null;
    const specFile = findTexture(texDir, prefix, part, 'specular');
    const orm = specFile ? specToORM(readTGA(specFile), part) : null;
    if (orm && part === 'body') clothMask(color, orm);
    const hair = ALPHA_PARTS.has(part);
    if (!hair) for (let i = 3; i < color.data.length; i += 4) color.data[i] = 255;
    src.push({ part, cell, color, normal, orm, hair, cover: hair ? coverage(color.data) : 1 });
  }
  const build = async (size) => {
    const f = size / ATLAS, pad = PAD * f;
    const fill = (rgb) => { const b = Buffer.alloc(size * size * 4); for (let i = 0; i < b.length; i += 4) { b[i] = rgb[0]; b[i + 1] = rgb[1]; b[i + 2] = rgb[2]; b[i + 3] = 255; } return b; };
    const color = fill([96, 88, 80]), normal = fill([128, 128, 255]), orm = fill([0, 230, 0]);
    for (const s of src) {
      const [x, y, cw, ch] = s.cell.map((v) => v * f), w = cw - pad * 2, h = ch - pad * 2;
      const c = await scale(s.color, w, h), filled = new Uint8Array(w * h).fill(1);
      if (s.hair) {
        if (mesh) {
          const soft = await sharp(await sharp(c.data, { raw: { width: w, height: h, channels: 4 } }).extractChannel(3).raw().toBuffer(), { raw: { width: w, height: h, channels: 1 } }).blur(4 * f).extractChannel(0).raw().toBuffer();
          for (let i = 0; i < w * h; i++) c.data[i * 4 + 3] = Math.min(255, Math.max(c.data[i * 4 + 3], soft[i] * 1.6));
        } else keepCoverage(c, s.cover);
        for (let i = 0; i < w * h; i++) filled[i] = c.data[i * 4 + 3] > 24 ? 1 : 0;
      } else if (uvs[s.part]) {
        const mask = await uvMask(uvs[s.part], w, h);
        for (let i = 0; i < w * h; i++) filled[i] = mask[i] > 40 || c.data[i * 4] + c.data[i * 4 + 1] + c.data[i * 4 + 2] > 18 ? 1 : 0;
      }
      dilate(c, filled);
      blit(color, size, c, x, y, pad);
      if (s.normal) blit(normal, size, await scale(s.normal, w, h), x, y, pad);
      if (s.orm) blit(orm, size, await scale(s.orm, w, h, 'nearest'), x, y, pad);
    }
    const png = (data, alpha) => { const im = sharp(data, { raw: { width: size, height: size, channels: 4 } }); return (alpha ? im : im.removeAlpha()).png().toBuffer(); };
    return { color: await png(color, src.some((s) => s.hair)), normal: await png(normal), orm: await png(orm) };
  };
  return { ...(await build(ATLAS)), lite: await build(ATLAS / 2), regions };
}
