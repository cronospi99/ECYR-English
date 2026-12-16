/**
 * Atlas por personaje: color (RGBA, la parte "opacity" conserva su alfa), normal y ORM.
 * ORM (canales de glTF): R = máscara de ropa teñible (0 piel/pelo, 255 ropa; no es oclusión,
 * el material no declara occlusionTexture), G = rugosidad, B = metal.
 * La especular de Rocketbox se convierte a rugosidad: más especular → superficie más lisa.
 */
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readTGA } from './tga.mjs';
import { ATLAS, CELLS, PAD } from '../characters.mjs';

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

/** Escala una imagen RGBA a su celda (con margen de PAD px copiando el borde, para los mipmaps). */
async function toCell(img, w, h, kernel = 'lanczos3') {
  const cw = w - PAD * 2, ch = h - PAD * 2;
  return sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } })
    .resize(cw, ch, { fit: 'fill', kernel })
    .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' })
    .raw()
    .toBuffer();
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
 * @returns PNGs (Buffer) de color, normal y ORM, y la región UV de cada parte
 */
export async function buildAtlas(texDir, prefix, parts) {
  const layers = { color: [], normal: [], orm: [] };
  const regions = {};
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
    layers.color.push({ input: await toCell(color, w, h), raw: { width: w, height: h, channels: 4 }, left: x, top: y });
    if (normal) layers.normal.push({ input: await toCell(normal, w, h), raw: { width: w, height: h, channels: 4 }, left: x, top: y });
    if (orm) layers.orm.push({ input: await toCell(orm, w, h, 'nearest'), raw: { width: w, height: h, channels: 4 }, left: x, top: y });
  }
  const blank = (bg) => sharp({ create: { width: ATLAS, height: ATLAS, channels: 4, background: bg } });
  const color = await blank({ r: 128, g: 128, b: 128, alpha: 1 }).composite(layers.color).png().toBuffer();
  const normal = await blank({ r: 128, g: 128, b: 255, alpha: 1 }).composite(layers.normal).removeAlpha().png().toBuffer();
  const orm = await blank({ r: 0, g: 230, b: 0, alpha: 1 }).composite(layers.orm).removeAlpha().png().toBuffer();
  return { color, normal, orm, regions };
}

/** Reduce un PNG a la mitad (atlas de LOD1 / dispositivos lentos). */
export async function halve(png) {
  const m = await sharp(png).metadata();
  return sharp(png).resize(Math.round((m.width ?? ATLAS) / 2), Math.round((m.height ?? ATLAS) / 2), { kernel: 'lanczos3' }).png().toBuffer();
}
