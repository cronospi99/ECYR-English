#!/usr/bin/env node
/**
 * Genera los iconos estáticos de Wear Words (prendas sin tarjeta fotográfica) con la ropa 3D Rocketbox.
 *   node scripts/rocketbox/make-word-icons.mjs
 * Guarda public/visuals/wear/<clave>.webp (mujer para prendas femeninas, hombre para el resto).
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
await MeshoptDecoder.ready;
async function load(id) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(ROOT, 'public/models/rocketbox', `${id}.glb`));
  for (const t of doc.getRoot().listTextures()) t.dispose();
  for (const e of doc.getRoot().listExtensionsUsed()) if (e instanceof KHRTextureBasisu || e instanceof EXTMeshoptCompression) e.dispose();
  const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  gltf.scene.updateMatrixWorld(true);
  const find = (part) => { let out = null; gltf.scene.traverse((m) => { if (!out && m.isSkinnedMesh && /_LOD0/.test(m.name + (m.parent?.name ?? '')) && new RegExp(part).test(m.material.name)) out = m; }); return out; };
  return G.indexBody(id, find('body'), find('hair'));
}
const bodies = { woman: await load('sports-female-01'), man: await load('sports-male-01') };
const dir = join(ROOT, 'public/visuals/wear');
mkdirSync(dir, { recursive: true });
const S = 384;
for (const it of Object.values(W.ITEMS)) {
  if (it.clothingId) continue;
  const who = it.fem ? 'woman' : 'man', body = bodies[who];
  const tr = W.iconTraits(it, it.colors[0] ?? null, who);
  const g = O.outfit(body, tr).find((x) => x.slot === I.slotForLayer(it.layer));
  if (!g) { console.log('sin prenda', it.key); continue; }
  const img = I.renderGarmentIcon(body, g, { size: S, ...I.iconView(it.key, it.slot, it.layer) });
  const out = join(dir, `${it.key}.webp`);
  await sharp(Buffer.from(img.data.buffer), { raw: { width: S, height: S, channels: 4 } }).resize(256, 256).webp({ quality: 88, alphaQuality: 90 }).toFile(out);
  console.log(it.key, '->', out);
}
