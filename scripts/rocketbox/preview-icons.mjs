#!/usr/bin/env node
/**
 * Vista previa de los iconos de tarjetas de Wear Them! (misma ropa 3D Rocketbox, render de icons.ts).
 *   node scripts/rocketbox/preview-icons.mjs [id] [item,item...]
 * Guarda una lámina PNG en .cache/wear-preview/icons-<id>.png
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createJiti } from '../../node_modules/jiti/lib/jiti.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const jiti = createJiti(import.meta.url, { alias: { '@': join(ROOT, 'src') } });
const { GLTFLoader } = await jiti.import('three/examples/jsm/loaders/GLTFLoader.js');
const G = await jiti.import(join(ROOT, 'src/lib/characters/garments.ts'));
const O = await jiti.import(join(ROOT, 'src/features/findthem/wear/real/outfit3d.ts'));
const I = await jiti.import(join(ROOT, 'src/features/findthem/wear/real/icons.ts'));
const W = await jiti.import(join(ROOT, 'src/features/findthem/wear/wearData.ts'));
const id = process.argv[2] ?? 'female-adult-01';
const only = process.argv[3]?.split(',');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(join(ROOT, 'public/models/rocketbox', `${id}.glb`));
for (const t of doc.getRoot().listTextures()) t.dispose();
for (const e of doc.getRoot().listExtensionsUsed()) if (e instanceof KHRTextureBasisu || e instanceof EXTMeshoptCompression) e.dispose();
const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
gltf.scene.updateMatrixWorld(true);
const find = (part) => { let out = null; gltf.scene.traverse((m) => { if (!out && m.isSkinnedMesh && /_LOD0/.test(m.name + (m.parent?.name ?? '')) && new RegExp(part).test(m.material.name)) out = m; }); return out; };
const body = G.indexBody(id, find('body'), find('hair'));
const who = /female/.test(id) ? 'woman' : 'man';
const items = Object.values(W.ITEMS).filter((it) => !only || only.includes(it.key));
const S = 200, tiles = [];
for (const it of items) {
  const color = it.colors[0] ?? null;
  const tr = W.iconTraits(it, color, who);
  const g = O.outfit(body, tr).find((x) => x.slot === I.slotForLayer(it.layer));
  if (!g) { console.log('sin prenda', it.key); continue; }
  const t0 = Date.now();
  const img = I.renderGarmentIcon(body, g, { size: S, ...I.iconView(it.key, it.slot, it.layer) });
  console.log(it.key, g.key, `${Date.now() - t0}ms`);
  const png = await sharp(Buffer.from(img.data.buffer), { raw: { width: S, height: S, channels: 4 } }).flatten({ background: '#ffffff' }).png().toBuffer();
  tiles.push(png);
}
const cols = 6, rows = Math.ceil(tiles.length / cols);
mkdirSync(join(ROOT, '.cache/wear-preview'), { recursive: true });
const out = join(ROOT, `.cache/wear-preview/icons-${id}.png`);
await sharp({ create: { width: cols * S, height: rows * S, channels: 3, background: '#fff' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * S, top: Math.floor(i / cols) * S }))).png().toFile(out);
console.log(out);
