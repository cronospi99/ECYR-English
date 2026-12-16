/** Decodificador TGA (tipos 2 y 10, 24/32 bits) a RGBA con la primera fila arriba. */
import { readFileSync } from 'node:fs';

export function readTGA(file) {
  const b = readFileSync(file);
  const idLen = b[0], cmapType = b[1], type = b[2];
  const cmapLen = b.readUInt16LE(5), cmapDepth = b[7];
  const w = b.readUInt16LE(12), h = b.readUInt16LE(14), bpp = b[16], desc = b[17];
  if (cmapType !== 0 || (type !== 2 && type !== 10) || (bpp !== 24 && bpp !== 32)) throw new Error(`TGA no soportado (${file}: tipo ${type}, ${bpp} bits)`);
  const px = bpp / 8;
  let off = 18 + idLen + cmapLen * Math.ceil(cmapDepth / 8);
  const n = w * h;
  const raw = Buffer.alloc(n * px);
  if (type === 2) b.copy(raw, 0, off, off + n * px);
  else {
    let i = 0;
    while (i < n) {
      const head = b[off++];
      const count = (head & 0x7f) + 1;
      if (head & 0x80) { for (let k = 0; k < count; k++) b.copy(raw, (i + k) * px, off, off + px); off += px; }
      else { b.copy(raw, i * px, off, off + count * px); off += count * px; }
      i += count;
    }
  }
  const topDown = (desc & 0x20) !== 0, rightLeft = (desc & 0x10) !== 0;
  const out = Buffer.alloc(n * 4);
  for (let y = 0; y < h; y++) {
    const sy = topDown ? y : h - 1 - y;
    for (let x = 0; x < w; x++) {
      const sx = rightLeft ? w - 1 - x : x;
      const s = (sy * w + sx) * px, d = (y * w + x) * 4;
      out[d] = raw[s + 2]; out[d + 1] = raw[s + 1]; out[d + 2] = raw[s];
      out[d + 3] = px === 4 ? raw[s + 3] : 255;
    }
  }
  return { data: out, width: w, height: h };
}
