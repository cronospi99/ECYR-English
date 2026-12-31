#!/usr/bin/env node
/**
 * Paso final de los personajes de «Conditionals»: datos de bake.py y clips.py → GLB comprimido como los Rocketbox del
 * proyecto (KTX2 + meshopt), con dos niveles de detalle y dos materiales (cuerpo y ropa teñible).
 *   node scripts/conditionals-people/build.mjs <carpeta de trabajo> <id>
 * Salida en public/models/conditionals/: <id>.glb (LOD0 + LOD1, atlas 1024), <id>.lite.glb (LOD1, atlas 512) y
 * <id>.clips.glb (animaciones, comunes a las dos calidades).
 * Cuerpo y clips base: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
 * Vestuario esculpido con código adaptado de la skill game-creator: Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..'), req = createRequire(join(ROOT, 'scripts/rocketbox/package.json'));
const imp = (m) => { // paquetes ESM instalados en scripts/rocketbox
  const dir = join(ROOT, 'scripts/rocketbox/node_modules', m), pk = JSON.parse(readFileSync(join(dir, 'package.json'))), pick = (e) => (typeof e === 'string' ? e : e && pick(e.node ?? e.import ?? e.module ?? e.default)), e = pk.exports?.['.'] ?? pk.exports;
  return import(pathToFileURL(join(dir, pick(e) ?? pk.module ?? pk.main)));
};
const { Document, NodeIO } = await imp('@gltf-transform/core');
const { ALL_EXTENSIONS, KHRTextureBasisu } = await imp('@gltf-transform/extensions');
const { dedup, meshopt, prune, resample } = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer');
const { encodeToKTX2 } = await imp('ktx2-encoder');
const sharp = req('sharp');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const WORK = resolve(process.argv[2]), ID = process.argv[3] ?? 'watchman-y', OUT = join(ROOT, 'public/models/conditionals');
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const COPY = 'Cuerpo y clips base: Microsoft Rocketbox, Copyright (c) 2020 Microsoft (MIT). Vestuario: código adaptado de game-creator, Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT';
const read = (n) => { const j = JSON.parse(readFileSync(join(WORK, `${n}.json`))), b = readFileSync(join(WORK, `${n}.bin`)); return [j, (a) => { const s = b.buffer.slice(b.byteOffset + a.at, b.byteOffset + a.at + a.n * 4); return a.t === 'u4' ? new Uint32Array(s) : new Float32Array(s); }]; };
const [C, g] = read('char'), [K, k] = read('clips');

// triángulos por pieza en cada nivel (la cara y el abrigo se llevan la mayor parte)
const LOD = { 0: { coat: 1e9, hat: 1e9, collar: 1e9, roll: 1e9, oar: 1e9, body: 1430, head: 2120 }, 1: { coat: 1060, hat: 250, collar: 110, roll: 54, oar: 92, body: 590, head: 740 } };
const parts = C.parts.map((p) => ({ ...p, pos: g(p.pos), nrm: g(p.nrm), uv: g(p.uv), jnt: g(p.jnt), wgt: g(p.wgt), idx: g(p.idx), morphs: Object.fromEntries(Object.entries(p.morphs).map(([n, a]) => [n, g(a)])) }));
function simplify(p, target) {
  if (p.idx.length / 3 <= target) return p.idx;
  const n = p.pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) at.set([p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2], p.uv[i * 2] * 8, p.uv[i * 2 + 1] * 8], i * 5);
  const w = p.name === 'head' ? [.25, .25, .25, .5, .5] : [.4, .4, .4, .3, .3];
  let r = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, at, 5, w, null, target * 3, 1, [])[0];
  if (r.length / 3 > target * 1.08) r = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, at, 5, w, null, target * 3, 1, ['Permissive'])[0];
  return r;
}
function merge(list, lod, morphs) {
  const out = { pos: [], nrm: [], uv: [], jnt: [], wgt: [], idx: [], m: Object.fromEntries(morphs.map((n) => [n, []])) }; let base = 0; const count = {};
  for (const p of list) {
    const idx = simplify(p, LOD[lod][p.name]), map = new Map(); count[p.name] = idx.length / 3;
    for (const v of idx) { if (!map.has(v)) { map.set(v, base + map.size); for (const [a, s] of [['pos', 3], ['nrm', 3], ['uv', 2], ['jnt', 4], ['wgt', 4]]) for (let i = 0; i < s; i++) out[a].push(p[a][v * s + i]); for (const n of morphs) for (let i = 0; i < 3; i++) out.m[n].push(p.morphs[n]?.[v * 3 + i] ?? 0); } out.idx.push(map.get(v)); }
    base += map.size;
  }
  return { ...out, count };
}
const decode = async (buf) => { const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const KTX = { color: { isUASTC: false, qualityLevel: 135, compressionLevel: 3, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true }, orm: { isUASTC: false, qualityLevel: 130, compressionLevel: 3, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
// normales en ETC1S: con UASTC pesaban 686 KB de 1 036; a este tamaño en pantalla no se distingue (ver comparación en la entrega)
  normal: { isUASTC: false, isNormalMap: true, qualityLevel: 125, compressionLevel: 3, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false } };
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
function skeleton(doc, scene) { const nodes = K.nodes.map((n) => doc.createNode(n.name).setTranslation(n.t).setRotation(n.r)); K.nodes.forEach((n, i) => (n.parent < 0 ? scene : nodes[n.parent]).addChild(nodes[i])); return nodes; }
async function character(lods, sizes, file) {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(ID), nodes = skeleton(doc, scene); doc.getRoot().getAsset().copyright = COPY; doc.createExtension(KHRTextureBasisu).setRequired(true);
  const tex = {}, mem = {};
  for (const role of ['color', 'normal', 'orm']) { const s = sizes[role], png = await sharp(join(WORK, `at_${role}.png`)).resize(s, s, { kernel: 'lanczos3' }).png().toBuffer(), ktx = await quiet(() => encodeToKTX2(png, { ...KTX[role], imageDecoder: decode })); tex[role] = doc.createTexture(`${ID}_${role}`).setImage(ktx).setMimeType('image/ktx2'); mem[role] = [s, ktx.byteLength]; }
  const mat = (n, tint) => doc.createMaterial(`${ID}_${n}`).setBaseColorTexture(tex.color).setNormalTexture(tex.normal).setMetallicRoughnessTexture(tex.orm).setOcclusionTexture(tex.orm).setMetallicFactor(1).setRoughnessFactor(1).setBaseColorFactor([...(tint ?? [1, 1, 1]), 1]).setDoubleSided(true).setExtras(tint ? { tintable: true } : {});
  const mats = { body: mat('body'), coat: mat('coat', C.tint) }, skin = doc.createSkin('rig').setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(g(C.ibm)).setBuffer(buf)); for (const b of C.bones) skin.addJoint(nodes[K.bones.indexOf(b)]);
  const stats = {};
  for (const l of lods) {
    const mesh = doc.createMesh(`${ID}_LOD${l}`), morphs = l === 0 ? ['blink', 'smile'] : []; let tris = 0;
    for (const m of ['body', 'coat']) {
      const d = merge(parts.filter((p) => p.mat === m), l, m === 'body' ? morphs : []), acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf); tris += d.idx.length / 3;
      // cada material en su malla: solo la del cuerpo lleva gestos de cara
      const ms = m === 'body' ? mesh : doc.createMesh(`${ID}_coat_LOD${l}`), pr = doc.createPrimitive().setMaterial(mats[m]).setIndices(acc('SCALAR', new Uint16Array(d.idx))).setAttribute('POSITION', acc('VEC3', new Float32Array(d.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(d.nrm))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(d.uv))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(d.jnt))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(d.wgt)));
      if (m === 'body' && morphs.length) { for (const n of morphs) pr.addTarget(doc.createPrimitiveTarget(n).setAttribute('POSITION', acc('VEC3', new Float32Array(d.m[n])))); ms.setWeights(morphs.map(() => 0)).setExtras({ targetNames: morphs }); }
      ms.addPrimitive(pr); scene.addChild(doc.createNode(`${ID}_${m}_LOD${l}`).setMesh(ms).setSkin(skin)); Object.assign(stats[`lod${l}`] ??= {}, d.count);
    }
    stats[`lod${l}`].total = tris;
  }
  scene.setExtras({ rocketbox: { id: ID, source: 'Professions/Gardener_Male_01', gender: 'm', role: 'watchman', label: 'Watchman', hipsY: K.hipsY, joints: C.bones.length }, tint: C.tint });
  await doc.transform(prune({ keepAttributes: false, keepLeaves: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'high' })); const b = await io.writeBinary(doc); writeFileSync(join(OUT, file), b); return { file, bytes: b.byteLength, textures: mem, triangles: stats };
}
async function animations(file) {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('ConditionalsRig'), nodes = skeleton(doc, scene), meta = {}; doc.getRoot().getAsset().copyright = COPY;
  for (const [name, c] of Object.entries(K.clips)) {
    const an = doc.createAnimation(name), time = doc.createAccessor().setType('SCALAR').setArray(k(c.t)).setBuffer(buf), R = k(c.R), ch = (node, path, type, arr) => { const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType(type).setArray(arr).setBuffer(buf)).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
    K.bones.forEach((_, i) => ch(nodes[i], 'rotation', 'VEC4', R.slice(i * c.n * 4, (i + 1) * c.n * 4))); ch(nodes[0], 'translation', 'VEC3', k(c.T)); ch(nodes[K.bones.indexOf('Oar')], 'translation', 'VEC3', k(c.S)); meta[name] = c.meta;
  }
  scene.setExtras({ rocketboxClips: meta, refHips: { m: K.hipsY } });
  await doc.transform(resample({ ready: Promise.resolve(), tolerance: 9e-4 }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' })); const b = await io.writeBinary(doc); writeFileSync(join(OUT, file), b); return { file, bytes: b.byteLength, clips: meta };
}
const high = await character([0, 1], { color: 1024, normal: 1024, orm: 512 }, `${ID}.glb`), lite = await character([1], { color: 512, normal: 512, orm: 256 }, `${ID}.lite.glb`), clips = await animations(`${ID}.clips.glb`);
const kb = (b) => Math.round(b / 1024), total = high.bytes + lite.bytes + clips.bytes; console.log(JSON.stringify({ high: [kb(high.bytes), high.textures, high.triangles], lite: [kb(lite.bytes), lite.textures, lite.triangles], clips: kb(clips.bytes), totalKB: kb(total) }, null, 1));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ generatedBy: 'scripts/conditionals-people', copyright: COPY, characters: { [ID]: { high, lite, clips, totalBytes: total } } }, null, 2) + '\n');
