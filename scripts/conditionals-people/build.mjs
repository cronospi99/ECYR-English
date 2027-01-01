#!/usr/bin/env node
/**
 * Paso final de los personajes de «Conditionals»: datos de bake.py y clips.py → GLB comprimido como los Rocketbox del
 * proyecto (KTX2 + meshopt), con dos niveles de detalle y dos materiales (cuerpo y ropa teñible).
 *   node scripts/conditionals-people/build.mjs <carpeta de trabajo>   (la carpeta lleva el id)
 * Salida en public/models/conditionals/: <id>.glb (LOD0 + LOD1, atlas 1024), <id>.lite.glb (LOD1, atlas 512) y
 * <id>.clips.glb (animaciones, comunes a las dos calidades).
 * Cuerpo y clips base: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
 * Vestuario esculpido con código adaptado de la skill game-creator: Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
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
const WORK = resolve(process.argv[2]), ID = basename(WORK), OUT = join(ROOT, 'public/models/conditionals');
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const COPY = 'Cuerpo y clips base: Microsoft Rocketbox, Copyright (c) 2020 Microsoft (MIT). Vestuario: código adaptado de game-creator, Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT';
const read = (n) => { const j = JSON.parse(readFileSync(join(WORK, `${n}.json`))), b = readFileSync(join(WORK, `${n}.bin`)); return [j, (a) => { const s = b.buffer.slice(b.byteOffset + a.at, b.byteOffset + a.at + a.n * 4); return a.t === 'u4' ? new Uint32Array(s) : new Float32Array(s); }]; };
const [C, g] = read('char'), [K, k] = read('clips');

// triángulos por pieza en cada nivel (la cara y el abrigo se llevan la mayor parte)
const ALL = 1e9, LOD = {
  'watchman-y': { 0: { coat: 2560, hat: 560, collar: 250, roll: 110, oar: 170, beard: 250, body: 1300, head: 1980 }, 1: { coat: 1010, hat: 240, collar: 100, roll: 50, oar: 84, beard: 100, body: 560, head: 720 } },
  'lantern-x': { 0: { coat: ALL, lining: 300, hood: 330, beret: 250, stand: 64, clasp: 110, lantern: 290, glass: 40, roller: 28, oar: 130, body: 2600, head: 2120 }, 1: { coat: 620, lining: 120, hood: 130, beret: 110, stand: 32, clasp: 30, lantern: 130, glass: 20, roller: 12, oar: 70, body: 880, head: 740 } },
  'fuel-z': { 0: { apron: ALL, strap: 120, cuffL: 100, cuffR: 100, collar: 170, cap: 290, beanie: 240, can: 220, canh: 200, armL: 640, body: 2450, head: 2150 }, 1: { apron: 220, strap: 52, cuffL: 42, cuffR: 42, collar: 70, cap: 130, beanie: 100, can: 110, canh: 90, armL: 250, body: 1020, head: 760 } },
}[ID];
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
const KTX = { color: { isUASTC: false, qualityLevel: ID === 'watchman-y' ? 135 : ID === 'fuel-z' ? 122 : 110, compressionLevel: 3, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true }, orm: { isUASTC: false, qualityLevel: ID === 'lantern-x' ? 100 : 130, compressionLevel: 3, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
// normales en ETC1S: con UASTC pesaban 686 KB de 1 036; a este tamaño en pantalla no se distingue (ver comparación en la entrega)
  normal: { isUASTC: false, isNormalMap: true, qualityLevel: ID === 'watchman-y' ? 125 : ID === 'fuel-z' ? 112 : 102, compressionLevel: 3, generateMipmap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false } };
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
function skeleton(doc, scene) { const nodes = K.nodes.map((n) => doc.createNode(n.name).setTranslation(n.t).setRotation(n.r)); K.nodes.forEach((n, i) => (n.parent < 0 ? scene : nodes[n.parent]).addChild(nodes[i])); return nodes; }
const nodeAt = (name) => K.nodes.findIndex((n) => n.name === name), LAMP = [0, -.222, 0];  // centro de la llama del farol, en su hueso
async function character(lods, sizes, file) {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(ID), nodes = skeleton(doc, scene); doc.getRoot().getAsset().copyright = COPY; doc.createExtension(KHRTextureBasisu).setRequired(true);
  const tex = {}, mem = {};
  for (const role of ['color', 'normal', 'orm']) { const s = sizes[role], png = await sharp(join(WORK, `at_${role}.png`)).resize(s, s, { kernel: 'lanczos3' }).png().toBuffer(), ktx = await quiet(() => encodeToKTX2(png, { ...KTX[role], imageDecoder: decode })); tex[role] = doc.createTexture(`${ID}_${role}`).setImage(ktx).setMimeType('image/ktx2'); mem[role] = [s, ktx.byteLength]; }
  // brillo propio del farol: mapa pequeño, casi todo negro
  const glow = existsSync(join(WORK, 'at_emit.png')) && doc.createTexture(`${ID}_glow`).setMimeType('image/ktx2').setImage(await quiet(async () => encodeToKTX2(await sharp(join(WORK, 'at_emit.png')).resize(sizes.orm / 2, sizes.orm / 2).png().toBuffer(), { ...KTX.color, imageDecoder: decode })));
  if (nodeAt('Lantern') >= 0) nodes[nodeAt('Lantern')].addChild(doc.createNode('LanternLight').setTranslation(LAMP));
  const mat = (n, tint) => doc.createMaterial(`${ID}_${n}`).setBaseColorTexture(tex.color).setNormalTexture(tex.normal).setMetallicRoughnessTexture(tex.orm).setOcclusionTexture(tex.orm).setMetallicFactor(1).setRoughnessFactor(1).setBaseColorFactor([...(tint ?? [1, 1, 1]), 1]).setDoubleSided(C.double || !tint).setExtras(tint ? { tintable: true } : {});
  const mats = { body: mat('body'), coat: mat('coat', C.tint) }; if (glow) mats.body.setEmissiveTexture(glow).setEmissiveFactor([1, 1, 1]);
  const skin = doc.createSkin('rig').setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(g(C.ibm)).setBuffer(buf)); for (const b of C.bones) skin.addJoint(nodes[nodeAt(b)]);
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
  scene.setExtras({ person: { id: ID, hipsY: K.hipsY, joints: C.bones.length, props: C.props ?? K.props, variants: C.vars ?? [], tint: C.tint, gain: C.gain } });
  await doc.transform(prune({ keepAttributes: false, keepLeaves: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'high' })); const b = await io.writeBinary(doc); writeFileSync(join(OUT, file), b); return { file, bytes: b.byteLength, textures: mem, triangles: stats };
}
async function animations(file) {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('ConditionalsRig'), nodes = skeleton(doc, scene), meta = {}; doc.getRoot().getAsset().copyright = COPY;
  for (const [name, c] of Object.entries(K.clips)) {
    const an = doc.createAnimation(name), time = doc.createAccessor().setType('SCALAR').setArray(k(c.t)).setBuffer(buf), R = k(c.R), ch = (node, path, type, arr) => { const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType(type).setArray(arr).setBuffer(buf)).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
    K.bones.forEach((_, i) => ch(nodes[i], 'rotation', 'VEC4', R.slice(i * c.n * 4, (i + 1) * c.n * 4))); ch(nodes[0], 'translation', 'VEC3', k(c.T)); const S = k(c.S), G = k(c.K); K.props.forEach((p, i) => { const o = nodes[nodeAt(p)], g = G.slice(i * c.n * 3, (i + 1) * c.n * 3); ch(o, 'translation', 'VEC3', S.slice(i * c.n * 3, (i + 1) * c.n * 3)); if (g.some((x) => x !== 1) || K.props.length > 1) ch(o, 'scale', 'VEC3', g); }); meta[name] = c.meta;
  }
  scene.setExtras({ clips: meta });
  await doc.transform(resample({ ready: Promise.resolve(), tolerance: 9e-4 }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' })); const b = await io.writeBinary(doc); writeFileSync(join(OUT, file), b); return { file, bytes: b.byteLength, clips: meta };
}
const high = await character([0, 1], { color: 1024, normal: 1024, orm: 512 }, `${ID}.glb`), lite = await character([1], { color: 512, normal: 512, orm: 256 }, `${ID}.lite.glb`), clips = await animations(`${ID}.clips.glb`);
const kb = (b) => Math.round(b / 1024), total = high.bytes + lite.bytes + clips.bytes; console.log(JSON.stringify({ high: [kb(high.bytes), high.textures, high.triangles], lite: [kb(lite.bytes), lite.textures, lite.triangles], clips: kb(clips.bytes), totalKB: kb(total) }, null, 1));
const MF = join(OUT, 'manifest.json'), old = existsSync(MF) ? JSON.parse(readFileSync(MF)).characters : {};
writeFileSync(MF, JSON.stringify({ generatedBy: 'scripts/conditionals-people', copyright: COPY, characters: Object.fromEntries(Object.entries({ ...old, [ID]: { high, lite, clips, totalBytes: total } }).sort()) }, null, 2) + '\n');
