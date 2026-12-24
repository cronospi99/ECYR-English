/**
 * "Where Is It?" · personas — utilidades de Node para medir a los personajes Rocketbox con su malla real (sin
 * navegador ni GPU): carga los .glb publicados, reproduce sus clips con la misma clase Character del juego y devuelve
 * los vértices con la piel aplicada. Las texturas KTX2 se sustituyen por texturas vacías (aquí solo importa la forma).
 * Lo usan scripts/test-where-is-it-people.mjs (auditoría) y scripts/test-where-is-it-people-bake.mjs (siluetas).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.self ??= globalThis;
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), createElementNS: () => ({ style: {} }) };
export const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
export const T = await jiti.import('three/webgpu');
const { GLTFLoader } = await jiti.import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await jiti.import('three/addons/libs/meshopt_decoder.module.js');
const { Character } = await jiti.import(path.join(ROOT, 'src/lib/characters/character.ts'));
const { ROCKETBOX_CATALOG } = await jiti.import(path.join(ROOT, 'src/lib/characters/catalog.ts'));
export const CATALOG = ROCKETBOX_CATALOG;
const DIR = path.join(ROOT, 'public/models/rocketbox');

await MeshoptDecoder.ready;
const ktx = { load: (_u, ok) => ok(new T.Texture()), detectSupport() { return this; }, dispose() {} };
async function glb(file) {
  const b = fs.readFileSync(path.join(DIR, file));
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  return l.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
}
let anim = null;
/** Igual que CharacterLibrary.load: clips del género escalados a la altura de cadera del personaje. */
export async function template(id, lite = false) {
  anim ??= await glb('animations.glb');
  const meta0 = anim.scene.userData.rocketboxClips ?? {};
  const g = await glb(`${id}${lite ? '.lite' : ''}.glb`);
  const info = g.scene.userData.rocketbox ?? {};
  const gender = info.gender ?? 'f', hipsY = info.hipsY ?? 0.92;
  const ratio = hipsY / (meta0[`${gender}_idle`]?.rootY ?? hipsY);
  const clips = new Map(), meta = new Map();
  for (const clip of anim.animations) {
    if (!clip.name.startsWith(`${gender}_`)) continue;
    const short = clip.name.slice(2);
    if (meta0[clip.name]) meta.set(short, meta0[clip.name]);
    clips.set(short, Math.abs(ratio - 1) < 0.004 ? clip : new T.AnimationClip(clip.name, clip.duration, clip.tracks.map((t) => {
      if (t.name !== 'Bip01.position') return t;
      const c = t.clone();
      for (let i = 0; i < c.values.length; i++) c.values[i] *= ratio;
      return c;
    })));
  }
  return { id, scene: g.scene, gender, hipsY, lite, clips, meta, ratio };
}
export const newCharacter = (tpl, opts) => new Character(tpl, opts);

/** Pose exacta de un clip en el segundo `t`. */
export function poseAt(c, clip, t) {
  c.play(clip, { fade: 0, once: false });
  const a = c.mixer.clipAction(c.template.clips.get(clip));
  a.time = t;
  c.mixer.update(0);
  c.root.updateMatrixWorld(true);
}
const v = new T.Vector3();
/** Vértices con piel (mundo) de un LOD, uno de cada `step`; `dense` añade el centro de cada triángulo. */
export function skinned(c, { lod = 0, dense = false } = {}) {
  const out = [];
  c.model.traverse((m) => {
    if (!m.isSkinnedMesh || !new RegExp(`_LOD${c.template.lite ? 1 : lod}`).test(m.name + (m.parent?.name ?? ''))) return;
    const pos = m.geometry.attributes.position, base = out.length;
    for (let i = 0; i < pos.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z); }
    if (dense && m.geometry.index) {
      const ix = m.geometry.index;
      for (let i = 0; i < ix.count; i += 3) {
        const a = base + ix.getX(i) * 3, b = base + ix.getX(i + 1) * 3, d = base + ix.getX(i + 2) * 3;
        for (let k = 0; k < 3; k++) out.push((out[a + k] + out[b + k] + out[d + k]) / 3);
      }
    }
  });
  return Float32Array.from(out);
}
/** Parte del cuerpo de cada punto de `skinned(c, { dense: true })`, por su hueso dominante. */
export function partsOf(c, { lod = 0 } = {}) {
  const out = [];
  const name = (n) => (/Hand|Finger|Thumb/.test(n) ? 'manos' : /Arm|Clavicle/i.test(n) ? 'brazos' : /Foot|Toe/.test(n) ? 'pies' : /Calf/.test(n) ? 'pantorrillas' : /Thigh/.test(n) ? 'muslos' : /Pelvis/.test(n) ? 'cadera' : /Head|Neck|Eye|Jaw|Mouth|Lip|Brow|Cheek|Tongue|Nose|Lid/i.test(n) ? 'cabeza' : /Spine/.test(n) ? 'espalda' : `otro:${n}`);
  c.model.traverse((m) => {
    if (!m.isSkinnedMesh || !new RegExp(`_LOD${c.template.lite ? 1 : lod}`).test(m.name + (m.parent?.name ?? ''))) return;
    const g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, base = out.length;
    for (let i = 0; i < g.attributes.position.count; i++) {
      let b = 0, w = -1;
      for (let k = 0; k < 4; k++) { const q = sw.getComponent(i, k); if (q > w) { w = q; b = si.getComponent(i, k); } }
      out.push(name(m.skeleton.bones[b].name));
    }
    if (g.index) for (let i = 0; i < g.index.count; i += 3) out.push(out[base + g.index.getX(i)]);
  });
  return out;
}
