#!/usr/bin/env node
/**
 * Comprobaciones de los personajes convertidos sin navegador (three.js en Node):
 *   node scripts/rocketbox/check.mjs [--uv]
 * - Pies en el suelo: altura mínima de los pies en idle / walk / run (debe ser ≈ 0).
 * - Pies que no patinan: al caminar a la velocidad del clip (speed × proporción de cadera), el pie apoyado
 *   debe quedarse quieto en el mundo. Se mide su velocidad media mientras toca el suelo (cm/s).
 * - Altura del asiento en la pose "sit" (para ajustar la banca de la escena).
 * - ROCKETBOX_OUT=<carpeta>: comprueba los modelos de esa carpeta en vez de los de public/.
 * - Con --uv: dibuja las UV de cada personaje sobre su atlas de color en .cache/rocketbox/uv-<id>.png.
 */
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHARACTERS } from './characters.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const DIR = process.env.ROCKETBOX_OUT ? resolve(process.env.ROCKETBOX_OUT) : join(ROOT, 'public/models/rocketbox');
const OUT = join(ROOT, '.cache/rocketbox');
const wantUV = process.argv.includes('--uv');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

/** Lee un .glb, guarda sus texturas aparte y devuelve un glb sin compresión ni texturas que GLTFLoader entiende en Node. */
async function plain(file) {
  const doc = await io.read(file);
  const images = doc.getRoot().listTextures().map((t) => ({ name: t.getName(), image: t.getImage(), mime: t.getMimeType() }));
  for (const t of doc.getRoot().listTextures()) t.dispose();
  for (const e of doc.getRoot().listExtensionsUsed()) if (e instanceof KHRTextureBasisu || e instanceof EXTMeshoptCompression) e.dispose();
  const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  return { gltf, doc, images };
}

const anim = (await plain(join(DIR, 'animations.glb'))).gltf;
const meta = anim.scene.userData.rocketboxClips;
const v3 = new THREE.Vector3();
const rows = [];

for (const c of CHARACTERS) {
  const { gltf } = await plain(join(DIR, `${c.id}.glb`));
  const scene = gltf.scene;
  const hipsY = scene.userData.rocketbox.hipsY;
  const ratio = hipsY / meta[`${c.gender}_idle`].rootY;
  const lod0 = [];
  scene.traverse((o) => { if (o.isSkinnedMesh && /LOD0/.test(o.name + (o.parent?.name ?? ''))) lod0.push(o); });
  const bone = (n) => scene.getObjectByName(n.replace(/ /g, '_'));
  const feet = ['Bip01 L Toe0', 'Bip01 R Toe0', 'Bip01 L Foot', 'Bip01 R Foot'].map(bone);
  const mixer = new THREE.AnimationMixer(scene);
  const clip = (n) => {
    const src = anim.animations.find((a) => a.name === `${c.gender}_${n}`);
    const tracks = src.tracks.map((t) => {
      if (t.name !== 'Bip01.position') return t;
      const k = t.clone(); for (let i = 0; i < k.values.length; i++) k.values[i] *= ratio; return k;
    });
    return new THREE.AnimationClip(src.name, src.duration, tracks);
  };
  const sample = (name, fps = 60) => {
    mixer.stopAllAction();
    const cl = clip(name);
    const a = mixer.clipAction(cl); a.reset().play();
    const out = [];
    const n = Math.round(cl.duration * fps);
    for (let i = 0; i <= n; i++) {
      mixer.setTime(i / fps);
      scene.updateMatrixWorld(true);
      out.push({ t: i / fps, feet: feet.map((b) => b.getWorldPosition(new THREE.Vector3()).clone()) });
    }
    mixer.uncacheClip(cl);
    return out;
  };
  const minFoot = (s) => Math.min(...s.flatMap((f) => f.feet.slice(0, 2).map((p) => p.y)));
  // Altura de los dedos sobre el suelo en reposo (la malla del zapato queda por debajo del hueso)
  const mesh = lod0[0];
  const skinnedMinY = () => {
    let m = Infinity;
    for (const mm of lod0) {
      const pos = mm.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 3) { mm.getVertexPosition(i, v3); v3.applyMatrix4(mm.matrixWorld); if (v3.y < m) m = v3.y; }
    }
    return m;
  };
  const idle = sample('idle', 10);
  mixer.setTime(0); scene.updateMatrixWorld(true);
  const soleIdle = skinnedMinY();

  const slide = (name) => {
    const s = sample(name, 60);
    const speed = meta[`${c.gender}_${name}`].speed * ratio;
    const ground = minFoot(s);
    let sum = 0, n = 0, vzSum = 0;
    for (let i = 1; i < s.length; i++) {
      for (const k of [0, 1]) {
        const a = s[i - 1].feet[k], b = s[i].feet[k];
        if (a.y > ground + 0.03 || b.y > ground + 0.03) continue;
        const dt = s[i].t - s[i - 1].t;
        // el personaje avanza a "speed" en +Z (su frente): velocidad del pie en el mundo
        const vz = (b.z - a.z) / dt + speed;
        const vx = (b.x - a.x) / dt;
        sum += Math.hypot(vx, vz); vzSum += (b.z - a.z) / dt; n++;
      }
    }
    return { speed, ground, slide: n ? sum / n : NaN, contact: n / (2 * (s.length - 1)), fit: n ? -vzSum / n : NaN };
  };
  const walk = slide('walk');
  const run = slide('run');
  // asiento: vértices cerca de la pelvis en la pose sentada
  mixer.stopAllAction();
  const sit = mixer.clipAction(clip('sit')); sit.reset().play(); mixer.setTime(0.5); scene.updateMatrixWorld(true);
  const pelvis = bone('Bip01 Pelvis').getWorldPosition(new THREE.Vector3());
  const toeSit = Math.min(...feet.slice(0, 2).map((b) => b.getWorldPosition(new THREE.Vector3()).y));
  const lowest = { y: Infinity, bone: '' };
  let seat = Infinity, soleSit = Infinity;
  for (const mm of lod0) {
    const pos = mm.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 2) {
      mm.getVertexPosition(i, v3); v3.applyMatrix4(mm.matrixWorld);
      if (v3.y < soleSit) soleSit = v3.y;
      if (Math.abs(v3.x - pelvis.x) < 0.2 && v3.z < pelvis.z + 0.1 && v3.z > pelvis.z - 0.25 && v3.y > 0.25 && v3.y < seat) seat = v3.y;
    }
  }
  rows.push({ id: c.id, ratio: +ratio.toFixed(3), soleIdle: +soleIdle.toFixed(3), toeIdle: +minFoot(idle).toFixed(3),
    walkSpeed: +walk.speed.toFixed(2), walkSlide_cm_s: +(walk.slide * 100).toFixed(1), walkContact: +walk.contact.toFixed(2), walkFit: +walk.fit.toFixed(2), runFit: +run.fit.toFixed(2),
    runSpeed: +run.speed.toFixed(2), runSlide_cm_s: +(run.slide * 100).toFixed(1),
    seatY: +seat.toFixed(3), toeSit: +toeSit.toFixed(3), soleSit: +soleSit.toFixed(3), sitPelvisZ: +pelvis.z.toFixed(3) });

  if (wantUV) {
    // El atlas de color va en KTX2 (sharp no lo lee): se rearma el PNG desde las fuentes y se le dibujan las UV encima
    const { doc } = await plain(join(DIR, `${c.id}.glb`));
    const { buildAtlas } = await import('./lib/atlas.mjs');
    const src = process.env.ROCKETBOX_SRC ?? join(OUT, 'src');
    const texDir = join(src, 'Assets/Avatars', c.src, 'Textures');
    const files = readdirSync(texDir).filter((f) => f.endsWith('_color.tga'));
    const prefix = files[0].split('_')[0];
    const atlas = await buildAtlas(texDir, prefix, files.map((f) => f.split('_')[1]));
    const prims0 = doc.getRoot().listMeshes().find((m) => /LOD0/.test(m.getName()))?.listPrimitives()
      ?? doc.getRoot().listMeshes()[0].listPrimitives();
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">';
    for (const p of prims0) {
      const uv = p.getAttribute('TEXCOORD_0');
      const idx = p.getIndices().getArray();
      const el = [0, 0];
      const pt = (i) => { uv.getElement(i, el); return `${(el[0] * 1024).toFixed(1)},${(el[1] * 1024).toFixed(1)}`; };
      let d = '';
      for (let i = 0; i < idx.length; i += 3) d += `M${pt(idx[i])}L${pt(idx[i + 1])}L${pt(idx[i + 2])}Z`;
      svg += `<path d="${d}" fill="none" stroke="#00ff66" stroke-width="0.6" stroke-opacity="0.8"/>`;
    }
    svg += '</svg>';
    mkdirSync(OUT, { recursive: true });
    const file = join(OUT, `uv-${c.id}.png`);
    await sharp(atlas.color).composite([{ input: Buffer.from(svg) }]).png().toFile(file);
    console.log('UV →', file);
  }
}
console.table(rows);
writeFileSync(join(OUT, 'check.json'), JSON.stringify(rows, null, 2));
