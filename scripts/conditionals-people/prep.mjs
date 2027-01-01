#!/usr/bin/env node
/**
 * Paso 1 de los personajes de «Conditionals»: cuerpo Microsoft Rocketbox (MIT, ver public/models/conditionals/LICENSE.md)
 * → datos planos para esculpir encima con Python (wardrobe.py).
 *   node scripts/conditionals-people/prep.mjs <carpeta de trabajo> [cuerpo]   (la carpeta lleva el id: watchman-y, lantern-x o fuel-z)
 * Escribe body.json + body.bin (malla, 3 gestos, esqueleto completo con dedos), texturas PNG y los clips de Rocketbox
 * que sirven de base (m_*.json/bin). Usa las fuentes ya descargadas por scripts/rocketbox (.cache/rocketbox/src).
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..'), RB = join(ROOT, 'scripts/rocketbox');
const req = createRequire(join(RB, 'package.json'));
const imp = (m) => import(pathToFileURL(req.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core');
const sharp = req('sharp');
const { blendshapeChannels } = await import('../rocketbox/lib/fbx-blendshapes.mjs');
const { readTGA } = await import('../rocketbox/lib/tga.mjs');
const { reduceMorphs } = await import('../rocketbox/lib/mesh.mjs');

const OUT = resolve(process.argv[2] ?? join(ROOT, '.cache/conditionals-people'));
const SRC = join(process.env.ROCKETBOX_SRC ?? join(ROOT, '.cache/rocketbox/src'), 'Assets');
const AVATARS = { 'watchman-y': 'Professions/Gardener_Male_01', 'lantern-x': 'Adults/Female_Adult_11', 'fuel-z': 'Adults/Male_Adult_06' };
const avatar = process.argv[3] ?? AVATARS[basename(OUT)], sex = /Female/.test(avatar) ? 'f' : 'm';
mkdirSync(OUT, { recursive: true });
const io = new NodeIO();
const toGlb = (fbx, out) => { execFileSync(join(RB, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF'), ['-b', '--anim-framerate', 'bake30', '-i', fbx, '-o', out], { stdio: 'ignore' }); return io.read(`${out}.glb`); };

class Bin { constructor() { this.parts = []; this.n = 0; }
  add(a) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = this.n; this.parts.push(b); this.n += b.length; const pad = -this.n & 3; if (pad) { this.parts.push(Buffer.alloc(pad)); this.n += pad; }
    return { at, n: a.length, t: { Float32Array: 'f4', Uint32Array: 'u4', Uint16Array: 'u2', Uint8Array: 'u1' }[a.constructor.name] }; } }

{ // cuerpo
  const dir = join(SRC, 'Avatars', avatar), name = basename(avatar), fbx = join(dir, 'Export', `${name}_facial.fbx`);
  const doc = await toGlb(fbx, join(OUT, 'raw')), root = doc.getRoot();
  const mn = root.listNodes().find((n) => n.getMesh() && n.getSkin()), mesh = mn.getMesh(), skin = mn.getSkin();
  reduceMorphs(doc, mesh, blendshapeChannels(fbx));
  const nodes = root.listNodes(), bin = new Bin();
  const j = { avatar, nodes: nodes.map((n) => ({ name: n.getName(), parent: nodes.indexOf(n.getParentNode()), t: n.getTranslation(), r: n.getRotation(), s: n.getScale() })),
    joints: skin.listJoints().map((n) => nodes.indexOf(n)), ibm: bin.add(skin.getInverseBindMatrices().getArray()), prims: [] };
  for (const p of mesh.listPrimitives()) {
    const a = (s) => bin.add(p.getAttribute(s).getArray());
    j.prims.push({ part: p.getMaterial().getName(), pos: a('POSITION'), nrm: a('NORMAL'), uv: a('TEXCOORD_0'), jnt: a('JOINTS_0'), wgt: a('WEIGHTS_0'), idx: bin.add(p.getIndices().getArray()),
      morphs: Object.fromEntries(p.listTargets().map((t) => [t.getName(), bin.add(t.getAttribute('POSITION').getArray())])) });
  }
  writeFileSync(join(OUT, 'body.json'), JSON.stringify(j)); writeFileSync(join(OUT, 'body.bin'), Buffer.concat(bin.parts));
  for (const f of readdirSync(join(dir, 'Textures'))) { const t = readTGA(join(dir, 'Textures', f)); await sharp(t.data, { raw: { width: t.width, height: t.height, channels: 4 } }).png().toFile(join(OUT, f.replace(/^[a-z]+\d+_/, '').replace('.tga', '.png'))); }
  console.log(j.prims.map((p) => `${p.part}: ${p.idx.n / 3} tri`).join(' · '), '·', j.joints.length, 'huesos');
}
for (const [short, file] of [['idle', `static/${sex}_idle_neutral_01`], ['walk', `xy/${sex}_walk_neutral_01`]]) {
  const doc = await toGlb(join(SRC, 'Animations', `all_animations_max_motextr_${file}.max.fbx`), join(OUT, `a_${short}`)), bin = new Bin();
  const nodes = doc.getRoot().listNodes(), an = doc.getRoot().listAnimations()[0];
  const ch = an.listChannels().map((c) => ({ node: c.getTargetNode().getName(), path: c.getTargetPath(), t: bin.add(c.getSampler().getInput().getArray()), v: bin.add(c.getSampler().getOutput().getArray()) }));
  writeFileSync(join(OUT, `m_${short}.json`), JSON.stringify({ nodes: nodes.map((n) => ({ name: n.getName(), parent: nodes.indexOf(n.getParentNode()), t: n.getTranslation(), r: n.getRotation(), s: n.getScale() })), ch }));
  writeFileSync(join(OUT, `m_${short}.bin`), Buffer.concat(bin.parts)); console.log(short, ch.length, 'canales');
}
