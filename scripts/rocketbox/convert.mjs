#!/usr/bin/env node
/**
 * Personajes Microsoft Rocketbox → glTF optimizado para ECYR English.
 *   npm run models:rocketbox            (instala las herramientas de scripts/rocketbox y convierte todo)
 *   node scripts/rocketbox/convert.mjs [id…]   (solo esos personajes; sin animaciones si se pasan ids)
 *
 * Por personaje (FBX facial de Rocketbox):
 *   FBX → glTF (FBX2glTF) → limpieza (atributos, 175 morphs → parpadeo/sonrisa/sorpresa, poda de huesos
 *   de dedos y cara, ≤ 4 influencias) → atlas 1024 (color RGBA, normal, ORM) → 2 primitivas (opaca + alfa)
 *   → LOD0 ≤ 8000 triángulos (la cabeza no se toca) y LOD1 ≤ 2500 con cupo propio para la cara (lib/simplify.mjs)
 *   → KTX2 (ETC1S color/ORM, UASTC normal, mipmaps)
 *   → EXT_meshopt_compression con cuantización.
 * Salida en public/models/rocketbox/:
 *   <id>.glb        LOD0 + LOD1 con atlas 1024 (≤ 1,5 MB)
 *   <id>.lite.glb   solo LOD1 con atlas 512 (dispositivos lentos)
 *   animations.glb  clips compartidos f_* / m_* (mismo esqueleto)
 *   manifest.json   métricas (triángulos, draw calls, pesos, memoria de texturas) y metadatos de clips
 *   LICENSE.md      licencia MIT de Microsoft Rocketbox
 * ROCKETBOX_OUT=<carpeta> escribe ahí en vez de en public/ (para comparar antes de instalar).
 * Las fuentes se descargan (solo las carpetas necesarias) en .cache/rocketbox/ (ignorado por git).
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { cloneDocument, dedup, meshopt, prune, resample, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';
import { ALPHA_PARTS, CHARACTERS, CLIPS, HAIR_CUTOFF, ROCKETBOX_COMMIT, ROCKETBOX_REPO } from './characters.mjs';
import { fetchRocketbox, isLfsPointer } from './lib/fetch.mjs';
import { blendshapeChannels } from './lib/fbx-blendshapes.mjs';
import { buildAtlas } from './lib/atlas.mjs';
import { deepClonePrimitive, joinKeepingMorphs, pruneSkeleton, reduceMorphs, remapUVs, stripAttributes, triangles } from './lib/mesh.mjs';
import { lod0, lod1 as makeLod1 } from './lib/simplify.mjs';
import { appendClip } from './lib/anims.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const CACHE = join(ROOT, '.cache/rocketbox');
const SRC = process.env.ROCKETBOX_SRC ? resolve(process.env.ROCKETBOX_SRC) : join(CACHE, 'src'); // ROCKETBOX_SRC: clon ya descargado
const TMP = join(CACHE, 'tmp');
const PUBLIC = join(ROOT, 'public/models/rocketbox');
const OUT = process.env.ROCKETBOX_OUT ? resolve(process.env.ROCKETBOX_OUT) : PUBLIC;
const FBX2GLTF = join(HERE, 'node_modules/fbx2gltf/bin', process.platform === 'win32' ? 'Windows_NT/FBX2glTF.exe' : `${process.platform === 'darwin' ? 'Darwin' : 'Linux'}/FBX2glTF`);

const LOD0_MAX = 8000, LOD0_TARGET = 7780, LOD1_MAX = 2500, LOD1_TARGET = 2495, BUDGET = 1.5 * 1024 * 1024;

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const args = process.argv.slice(2);
const animsOnly = args.includes('--anims'); // solo animations.glb (usa los huesos del manifiesto)
const only = args.filter((a) => !a.startsWith('--'));
const chars = animsOnly ? [] : only.length ? CHARACTERS.filter((c) => only.includes(c.id)) : CHARACTERS;
if (!chars.length && !animsOnly) throw new Error(`Ningún personaje coincide con: ${only.join(', ')}`);

// ───────────────────────── 1. fuentes ─────────────────────────
const avatarPaths = CHARACTERS.map((c) => `Assets/Avatars/${c.src}/`);
const clipPaths = [...new Set(CLIPS.flatMap((c) => ['f', 'm'].map((g) => `Assets/Animations/${c.file.replace('{g}', g)}`)))];
const commit = fetchRocketbox({ dir: SRC, repo: ROCKETBOX_REPO, commit: ROCKETBOX_COMMIT, paths: ['LICENSE.md', ...avatarPaths, ...clipPaths] });
for (const p of [...avatarPaths.map((a) => join(SRC, a, 'Export')), ...clipPaths.map((c) => join(SRC, c))]) {
  const files = existsSync(p) && statSync(p).isDirectory() ? execFileSync('ls', [p]).toString().trim().split('\n').map((f) => join(p, f)) : [p];
  for (const f of files) {
    if (!existsSync(f)) throw new Error(`Falta ${f}`);
    if (isLfsPointer(f)) throw new Error(`${f} es un puntero de Git LFS: instala git-lfs (git lfs install) y vuelve a ejecutar`);
  }
}
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });

function fbx2gltf(input, outBase, extra = []) {
  execFileSync(FBX2GLTF, ['-b', '--anim-framerate', 'bake30', ...extra, '-i', input, '-o', outBase], { stdio: ['ignore', 'pipe', 'pipe'] });
  return `${outBase}.glb`;
}

// ───────────────────────── 2. texturas KTX2 ─────────────────────────
const decode = async (buf) => {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
const KTX = {
  color: { isUASTC: false, qualityLevel: 200, compressionLevel: 3, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true },
  orm: { isUASTC: false, qualityLevel: 160, compressionLevel: 3, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
  normal: { isUASTC: true, isNormalMap: true, needSupercompression: true, enableRDO: true, rdoQualityLevel: 2.5, uastcLDRQualityLevel: 2, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
};
/** Memoria de GPU aproximada de una textura comprimida con mipmaps (ASTC/BC7: 1 B/px; ETC2/BC3: 1 B/px; ETC1/BC1 sin alfa: 0,5 B/px). */
const gpuBytes = (w, h, bpp) => Math.round(w * h * bpp * (4 / 3));

async function encodeTextures(doc) {
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  const mem = [];
  for (const tex of doc.getRoot().listTextures()) {
    const role = tex.getExtras().role;
    const opts = KTX[role];
    if (!opts) throw new Error(`Textura sin rol: ${tex.getName()}`);
    const img = tex.getImage();
    const meta = await sharp(img).metadata();
    const log = console.log;
    console.log = () => {}; // el codificador Basis escribe un informe por cada mipmap
    let ktx;
    try { ktx = await encodeToKTX2(img, { ...opts, imageDecoder: decode }); } finally { console.log = log; }
    tex.setImage(ktx).setMimeType('image/ktx2').setURI(`${tex.getName()}.ktx2`);
    mem.push({ role, w: meta.width, h: meta.height, bytes: ktx.byteLength, gpu: gpuBytes(meta.width, meta.height, role === 'orm' ? 0.5 : 1) });
  }
  return mem;
}

async function compressAndWrite(doc, file) {
  await doc.transform(dedup(), prune({ keepAttributes: false, keepLeaves: false, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const glb = await io.writeBinary(doc);
  writeFileSync(file, glb);
  return glb.byteLength;
}

// ───────────────────────── 3. personajes ─────────────────────────
const known = [OUT, PUBLIC].map((d) => join(d, 'manifest.json')).find(existsSync);
const manifest = known ? JSON.parse(readFileSync(known, 'utf8')) : { characters: {} };
manifest.source = { repo: ROCKETBOX_REPO, commit, license: 'MIT', generatedBy: 'scripts/rocketbox/convert.mjs' };
const keepJointsByGender = { f: new Set(), m: new Set() };
const hipsByGender = { f: [], m: [] };

for (const c of chars) {
  const t0 = Date.now();
  const name = basename(c.src);
  const dir = join(SRC, 'Assets/Avatars', c.src);
  const fbx = join(dir, 'Export', `${name}_facial.fbx`);
  console.log(`\n▸ ${c.id}`);
  const raw = fbx2gltf(fbx, join(TMP, `${c.id}.raw`));
  const doc = await io.read(raw);
  const root = doc.getRoot();
  const meshNode = root.listNodes().find((n) => n.getMesh() && n.getSkin());
  if (!meshNode) throw new Error('El FBX no tiene una malla con esqueleto');
  const mesh = meshNode.getMesh();
  const skin = meshNode.getSkin();
  for (const a of root.listAnimations()) a.dispose();
  for (const t of root.listTextures()) t.dispose();

  // morphs y atributos
  reduceMorphs(doc, mesh, blendshapeChannels(fbx));
  stripAttributes(mesh);

  // huesos
  const kept = pruneSkeleton(doc, skin);
  kept.forEach((n) => keepJointsByGender[c.gender].add(n));
  const bip = root.listNodes().find((n) => n.getName() === 'Bip01');
  const hipsY = bip ? bip.getTranslation()[1] : 0;
  hipsByGender[c.gender].push(hipsY);

  // atlas
  const prims = mesh.listPrimitives();
  const partOf = (p) => (p.getMaterial()?.getName() ?? '').replace(/^[a-z]+\d+_(?:[A-Z]_)?/, '');
  const prefix = (prims[0].getMaterial()?.getName() ?? '').split('_')[0];
  const parts = prims.map(partOf);
  const uvs = Object.fromEntries(prims.map((p, i) => {
    const uv = p.getAttribute('TEXCOORD_0').getArray(), ix = p.getIndices().getArray();
    return [parts[i], Float32Array.from({ length: ix.length * 2 }, (_, k) => uv[ix[k >> 1] * 2 + (k & 1)])];
  }));
  const atlas = await buildAtlas(join(dir, 'Textures'), prefix, parts, uvs, { mesh: c.alphaMesh });
  const mkTex = (png, role, nm) => doc.createTexture(nm).setImage(png).setMimeType('image/png').setExtras({ role });
  const texColor = mkTex(atlas.color, 'color', `${c.id}_color`);
  const texNormal = mkTex(atlas.normal, 'normal', `${c.id}_normal`);
  const texOrm = mkTex(atlas.orm, 'orm', `${c.id}_orm`);
  const matSkin = doc.createMaterial(`${c.id}_body`).setBaseColorTexture(texColor).setNormalTexture(texNormal)
    .setMetallicRoughnessTexture(texOrm).setMetallicFactor(1).setRoughnessFactor(1)
    .setExtras({ clothMask: 'metallicRoughnessTexture.r' });
  const matAlpha = doc.createMaterial(`${c.id}_hair`).setBaseColorTexture(texColor).setNormalTexture(texNormal)
    .setMetallicFactor(0).setRoughnessFactor(0.7).setAlphaMode('MASK').setAlphaCutoff(HAIR_CUTOFF).setDoubleSided(true);
  const opaque = prims.filter((p, i) => !ALPHA_PARTS.has(parts[i]));
  const alpha = prims.filter((p, i) => ALPHA_PARTS.has(parts[i]));
  prims.forEach((p, i) => {
    remapUVs(doc, p, atlas.regions[parts[i]]);
    p.setMaterial(ALPHA_PARTS.has(parts[i]) ? matAlpha : matSkin);
  });
  const joined = [joinKeepingMorphs(doc, opaque), ...(alpha.length > 1 ? [joinKeepingMorphs(doc, alpha)] : alpha)];
  for (const p of prims) mesh.removePrimitive(p);
  for (const p of joined) mesh.addPrimitive(p);
  for (const m of root.listMaterials()) if (m !== matSkin && m !== matAlpha) m.dispose();
  await doc.transform(weld(), prune({ keepAttributes: true, keepExtras: true }));

  // LOD0 (≤ 8000) y LOD1 (≤ 2500), los dos a partir de la malla original
  const [op0, al0] = mesh.listPrimitives();
  const rawTris = triangles(mesh.listPrimitives());
  const lod1 = doc.createMesh(`${c.id}_LOD1`);
  const op1 = deepClonePrimitive(doc, op0), al1 = al0 ? deepClonePrimitive(doc, al0) : null;
  lod1.addPrimitive(op1);
  if (al1) lod1.addPrimitive(al1);
  makeLod1(doc, op1, al1, LOD1_TARGET, c.lod1Head);
  lod0(doc, op0, (c.lod0 ?? LOD0_TARGET) - (al0 ? triangles([al0]) : 0));
  mesh.setName(`${c.id}_LOD0`);
  meshNode.setName(`${c.id}_LOD0`);
  const lod1Node = doc.createNode(`${c.id}_LOD1`).setMesh(lod1).setSkin(skin);
  (meshNode.getParentNode() ?? root.listScenes()[0]).addChild(lod1Node);
  const tris0 = triangles(mesh.listPrimitives()), tris1 = triangles(lod1.listPrimitives());
  if (tris0 > (c.lod0 ?? LOD0_MAX) || tris1 > LOD1_MAX) throw new Error(`Presupuesto de triángulos superado: LOD0 ${tris0}, LOD1 ${tris1}`);

  root.listScenes()[0].setExtras({
    rocketbox: { id: c.id, source: `${c.src} (${name}_facial.fbx)`, gender: c.gender, role: c.role, label: c.label, hipsY: Number(hipsY.toFixed(4)), joints: kept.length, morphs: mesh.getExtras().targetNames },
  });

  // versión ligera (antes de comprimir): solo LOD1 y atlas a 512
  const lite = cloneDocument(doc);
  const liteRoot = lite.getRoot();
  for (const n of liteRoot.listNodes()) if (n.getName() === `${c.id}_LOD0`) { n.getMesh()?.dispose(); n.dispose(); }
  for (const t of liteRoot.listTextures()) t.setImage(atlas.lite[t.getExtras().role]);

  const texMem = await encodeTextures(doc);
  const bytes = await compressAndWrite(doc, join(OUT, `${c.id}.glb`));
  const liteMem = await encodeTextures(lite);
  const liteBytes = await compressAndWrite(lite, join(OUT, `${c.id}.lite.glb`));
  const entry = {
    label: c.label, role: c.role, gender: c.gender, source: c.src,
    file: `${c.id}.glb`, liteFile: `${c.id}.lite.glb`,
    trianglesRaw: rawTris, lod0: { triangles: tris0, drawCalls: mesh.listPrimitives().length }, lod1: { triangles: tris1, drawCalls: lod1.listPrimitives().length },
    joints: kept.length, jointNames: kept, morphs: mesh.getExtras().targetNames,
    bytes, liteBytes, withinBudget: bytes <= (c.lod0 ? BUDGET * 2.5 : BUDGET),
    textures: texMem, textureGpuBytes: texMem.reduce((s, t) => s + t.gpu, 0), liteTextureGpuBytes: liteMem.reduce((s, t) => s + t.gpu, 0),
    hipsY: Number(hipsY.toFixed(4)),
  };
  manifest.characters[c.id] = entry;
  console.log(`  LOD0 ${tris0} tri · LOD1 ${tris1} tri · ${kept.length} huesos · ${(bytes / 1024).toFixed(0)} KB (lite ${(liteBytes / 1024).toFixed(0)} KB) · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (!entry.withinBudget) console.warn(`  ⚠ ${c.id}.glb supera 1,5 MB`);
}

// ───────────────────────── 4. animaciones compartidas ─────────────────────────
if (!only.length) {
  console.log('\n▸ animaciones');
  const anim = new Document();
  anim.createBuffer();
  const scene = anim.createScene('RocketboxRig');
  const joints = new Set([...keepJointsByGender.f, ...keepJointsByGender.m, ...Object.values(manifest.characters).flatMap((c) => c.jointNames ?? [])]);
  if (!joints.size) throw new Error('No hay huesos de referencia: convierte primero un personaje');
  const nodes = new Map();
  for (const n of ['Bip01', ...joints]) { const node = anim.createNode(n); nodes.set(n, node); scene.addChild(node); }
  const meta = {};
  for (const g of ['f', 'm']) {
    for (const clip of CLIPS) {
      const src = join(SRC, 'Assets/Animations', clip.file.replace('{g}', g));
      const glb = fbx2gltf(src, join(TMP, `anim_${g}_${clip.name}`));
      const m = await appendClip(anim, nodes, glb, clip, g, joints);
      meta[m.name] = { duration: Number(m.duration.toFixed(3)), speed: Number(m.speed.toFixed(4)), loop: m.loop, root: m.root, rootY: Number(m.rootY.toFixed(4)) };
      console.log(`  ${m.name.padEnd(14)} ${m.duration.toFixed(2)} s${m.speed ? ` · ${m.speed.toFixed(2)} m/s` : ''}`);
    }
  }
  // altura de cadera de referencia de cada juego de clips (para escalar la raíz por personaje)
  const refHips = { f: meta.f_idle.rootY, m: meta.m_idle.rootY };
  scene.setExtras({ rocketboxClips: meta, refHips });
  await anim.transform(resample({ ready: Promise.resolve(), tolerance: 5e-4 }));
  const bytes = await compressAndWrite(anim, join(OUT, 'animations.glb'));
  manifest.animations = { file: 'animations.glb', bytes, clips: meta, refHips };
  console.log(`  animations.glb ${(bytes / 1024).toFixed(0)} KB, ${Object.keys(meta).length} clips`);
}

// ───────────────────────── 5. licencia y manifiesto ─────────────────────────
const lic = readFileSync(join(SRC, 'LICENSE.md'), 'utf8');
writeFileSync(join(OUT, 'LICENSE.md'), `# Microsoft Rocketbox\n\nLos personajes y animaciones de esta carpeta provienen de Microsoft Rocketbox\n(${ROCKETBOX_REPO}, commit ${commit}), convertidos y optimizados con\n\`scripts/rocketbox/convert.mjs\`. Se distribuyen bajo la licencia MIT original:\n\n---\n\n${lic.trim()}\n`);
manifest.generatedAt = new Date().toISOString();
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
// transcodificador Basis para KTX2Loader (sin CDN)
if (OUT === PUBLIC) {
  const basisDir = join(ROOT, 'public/vendor/basis');
  mkdirSync(basisDir, { recursive: true });
  for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(join(ROOT, 'node_modules/three/examples/jsm/libs/basis', f), join(basisDir, f));
  if (!existsSync(join(basisDir, 'LICENSE.txt'))) writeFileSync(join(basisDir, 'LICENSE.txt'), 'Basis Universal transcoder (Binomial LLC), Apache License 2.0 — copiado de three/examples/jsm/libs/basis.\nhttps://github.com/BinomialLLC/basis_universal/blob/master/LICENSE\n');
}
rmSync(TMP, { recursive: true, force: true });
console.log('\n✓ listo:', OUT);
