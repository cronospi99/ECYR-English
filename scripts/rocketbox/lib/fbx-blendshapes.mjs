/**
 * Lector mínimo de FBX binario: devuelve, en orden, los nombres de los canales de blendshape
 * (Deformer "BlendShapeChannel") de cada deformador BlendShape. FBX2glTF exporta los morph targets
 * en ese mismo orden pero sin nombres; con esta lista se eligen los que se conservan.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

function parse(buf) {
  if (buf.toString('latin1', 0, 20) !== 'Kaydara FBX Binary  ') throw new Error('No es un FBX binario');
  const version = buf.readUInt32LE(23);
  const wide = version >= 7500;
  let off = 27;
  const readNode = () => {
    const end = wide ? Number(buf.readBigUInt64LE(off)) : buf.readUInt32LE(off);
    const nProps = wide ? Number(buf.readBigUInt64LE(off + 8)) : buf.readUInt32LE(off + 4);
    off += wide ? 24 : 12;
    if (end === 0) return null;
    const nameLen = buf.readUInt8(off); off += 1;
    const name = buf.toString('latin1', off, off + nameLen); off += nameLen;
    const props = [];
    for (let i = 0; i < nProps; i++) {
      const t = String.fromCharCode(buf[off]); off += 1;
      switch (t) {
        case 'Y': props.push(buf.readInt16LE(off)); off += 2; break;
        case 'C': props.push(!!buf[off]); off += 1; break;
        case 'I': props.push(buf.readInt32LE(off)); off += 4; break;
        case 'F': props.push(buf.readFloatLE(off)); off += 4; break;
        case 'D': props.push(buf.readDoubleLE(off)); off += 8; break;
        case 'L': props.push(buf.readBigInt64LE(off)); off += 8; break;
        case 'S': case 'R': { const n = buf.readUInt32LE(off); off += 4; props.push(t === 'S' ? buf.toString('latin1', off, off + n) : null); off += n; break; }
        case 'f': case 'd': case 'l': case 'i': case 'b': {
          const enc = buf.readUInt32LE(off + 4), clen = buf.readUInt32LE(off + 8);
          off += 12; if (enc === 1) inflateSync(buf.subarray(off, off + clen)); off += clen; props.push(null); break;
        }
        default: throw new Error(`Tipo de propiedad FBX desconocido: ${t}`);
      }
    }
    const children = [];
    while (off < end) { const c = readNode(); if (!c) break; children.push(c); }
    off = end;
    return { name, props, children };
  };
  const top = [];
  while (off < buf.length - 160) { const n = readNode(); if (!n) break; top.push(n); }
  return top;
}

/** @returns {string[]} nombres de canales en el orden en que FBX2glTF crea los morph targets */
export function blendshapeChannels(file) {
  const top = parse(readFileSync(file));
  const objects = top.find((n) => n.name === 'Objects')?.children ?? [];
  const conns = top.find((n) => n.name === 'Connections')?.children ?? [];
  const byId = new Map();
  for (const o of objects) byId.set(o.props[0], o);
  const clean = (s) => String(s).split('\u0000')[0];
  const blendShapes = objects.filter((o) => o.name === 'Deformer' && o.props[2] === 'BlendShape');
  const out = [];
  for (const bs of blendShapes) {
    for (const c of conns) {
      if (c.props[0] !== 'OO' || c.props[2] !== bs.props[0]) continue;
      const ch = byId.get(c.props[1]);
      if (ch && ch.name === 'Deformer' && ch.props[2] === 'BlendShapeChannel') out.push(clean(ch.props[1]));
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const names = blendshapeChannels(process.argv[2]);
  console.log(names.length, names.map((n, i) => `${i}:${n}`).join(' '));
}
