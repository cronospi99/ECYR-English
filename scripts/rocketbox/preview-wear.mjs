#!/usr/bin/env node
globalThis.WEAR_DEBUG = !!process.env.WEAR_DEBUG;
globalThis.NOSMOOTH = !!process.env.NOSMOOTH;
globalThis.NOBIL = !!process.env.NOBIL;
globalThis.NOVMED = !!process.env.NOVMED;
globalThis.BL = process.env.BL ? Number(process.env.BL) : undefined;
globalThis.RELAX = process.env.RELAX ? Number(process.env.RELAX) : undefined;
/**
 * Vista previa sin GPU de la ropa 3D de Wear Them! (para revisar ajuste, cortes y ropa propia que asoma).
 * Renderiza por software (z-buffer, sombreado sencillo) un personaje Rocketbox posado con sus prendas,
 * desde delante, 3/4, lado y detrás, y guarda un PNG por conjunto en .cache/wear-preview/.
 *
 *   node scripts/rocketbox/preview-wear.mjs <id> <season> <seed> [--pose=idle|bind] [--t=1.2] [--zoom=full|head|feet|hands|top]
 *
 * Necesita el clon de Microsoft Rocketbox (para regenerar el atlas de color: las texturas del GLB son KTX2,
 * que Node no decodifica). ROCKETBOX_SRC = carpeta del clon (por defecto /home/claude/microsoft/microsoft-rocketbox).
 */
import { mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createJiti } from '../../node_modules/jiti/lib/jiti.mjs';
import { CHARACTERS } from './characters.mjs';
import { buildAtlas } from './lib/atlas.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const DIR = join(ROOT, 'public/models/rocketbox');
const OUT = join(ROOT, '.cache/wear-preview');
const SRC = process.env.ROCKETBOX_SRC ?? '/home/claude/microsoft/microsoft-rocketbox';

const jiti = createJiti(import.meta.url, { alias: { '@': join(ROOT, 'src') } });
const THREE = await jiti.import('three');
const { GLTFLoader } = await jiti.import('three/examples/jsm/loaders/GLTFLoader.js');
const G = await jiti.import(join(ROOT, 'src/lib/characters/garments.ts'));
const O = await jiti.import(join(ROOT, 'src/features/findthem/wear/real/outfit3d.ts'));
const W = await jiti.import(join(ROOT, 'src/features/findthem/wear/wearData.ts'));

const args = process.argv.slice(2);
const flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const pos = args.filter((a) => !a.startsWith('--'));
const id = pos[0] ?? 'female-adult-01';
const season = pos[1] ?? 'winter';
const seed = Number(pos[2] ?? 1);
const pose = flag('pose', 'idle');
const tPose = Number(flag('t', '1.2'));
const zoom = flag('zoom', 'full');
const stepN = flag('step', '');

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function plain(file) {
  const doc = await io.read(file);
  for (const t of doc.getRoot().listTextures()) t.dispose();
  for (const e of doc.getRoot().listExtensionsUsed()) if (e instanceof KHRTextureBasisu || e instanceof EXTMeshoptCompression) e.dispose();
  const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
  return new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
}

// ── personaje ──
const C = CHARACTERS.find((c) => c.id === id);
if (!C) throw new Error(`Personaje desconocido: ${id}`);
const gltf = await plain(join(DIR, `${id}.glb`));
const scene = gltf.scene;
scene.updateMatrixWorld(true);
const find = (part) => {
  let out = null;
  scene.traverse((m) => { if (!out && m.isSkinnedMesh && /_LOD0/.test(m.name + (m.parent?.name ?? '')) && new RegExp(part).test(m.material.name)) out = m; });
  return out;
};
const body = find('body'), hair = find('hair');
const index = G.indexBody(id, body, hair);

// atlas de color desde las fuentes
const texDir = join(SRC, 'Assets/Avatars', C.src, 'Textures');
const files = readdirSync(texDir);
const prefix = files.find((f) => /_body_color\.tga$/.test(f)).split('_')[0];
const parts = [...new Set(files.map((f) => f.match(new RegExp(`^${prefix}_([a-z]+)_color(?:_[ab])?\\.tga$`))?.[1]).filter(Boolean))]
  .filter((p) => ['body', 'head', 'opacity', 'equipment', 'pistol', 'helmet', 'tools'].includes(p));
const atlas = await buildAtlas(texDir, prefix, parts);
const tex = await sharp(atlas.color).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const TW = tex.info.width, TH = tex.info.height, TD = tex.data;
const sample = (u, v) => {
  const x = Math.min(TW - 1, Math.max(0, Math.floor(u * TW))), y = Math.min(TH - 1, Math.max(0, Math.floor(v * TH)));
  const o = (y * TW + x) * 4;
  return [TD[o] / 255, TD[o + 1] / 255, TD[o + 2] / 255, TD[o + 3] / 255];
};
const srgb2lin = (c) => Math.pow(c, 2.2);
let skin = [0.6, 0.45, 0.38];
if (index.skinUV.length) {
  const acc = [0, 0, 0];
  for (const [u, v] of index.skinUV) { const s = sample(u, v); for (let k = 0; k < 3; k++) acc[k] += s[k] / index.skinUV.length; }
  skin = acc;
}

// ── prendas ──
const outf = W.makeOutfit(season, C.gender === 'f' ? 'woman' : 'man', seed);
let traits = stepN === '' ? (outf.steps.at(-1)?.after ?? outf.start) : stepN === 'start' ? outf.start : outf.steps[Number(stepN)].after;
const only = flag('only', '');
// --add=backpack:red,bowTie:blue  pone prendas extra sobre el conjunto (para revisar accesorios)
for (const a of (flag('add', '') || '').split(',').filter(Boolean)) { const [k, c] = a.split(':'); traits = W.ITEMS[k].apply(traits, c ?? null); }
const worn = (args.includes('--bare') ? [] : O.outfit(index, traits)).filter((g) => !only || only.split(',').some((k) => g.key.startsWith(k)));
const meshes = [];
// cuerpo tapado por la ropa (como en el juego: no se dibuja)
const covered = new Uint8Array(index.n);
for (const g of worn) for (const part of g.parts) for (const i of part.geo.userData.cover ?? []) covered[i] = 1;
// pelo aplastado bajo un gorro (como en el juego)
for (const g of worn) for (const part of g.parts) {
  const sq = part.geo.userData.hairSquash;
  if (!sq || !hair) continue;
  hair.geometry = hair.geometry.clone();
  const HP = hair.geometry.attributes.position;
  for (let k = 0; k < sq.idx.length; k++) HP.setXYZ(sq.idx[k], sq.raw[k * 3], sq.raw[k * 3 + 1], sq.raw[k * 3 + 2]);
  HP.needsUpdate = true;
}
// una bufanda tapa el cuello alzado del abrigo (como en el juego: no se dibuja)
const noCollar = worn.some((g) => g.parts.some((pt) => pt.geo.userData.hidesCollar));
const hexRGB = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
for (const g of worn) for (const part of g.parts) {
  if (noCollar && part.geo.userData.collar) continue;
  const color = args.includes('--tint') ? [0.2, 0.75, 0.3] : part.fabric === 'skin' ? skin : hexRGB(part.color);
  if (part.hang) {
    const m = new THREE.Mesh(part.geo);
    scene.add(m);
    meshes.push({ mesh: m, color, fabric: part.fabric, hang: true, key: g.key });
  } else {
    const sm = new THREE.SkinnedMesh(part.geo);
    sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale);
    body.parent.add(sm);
    sm.bind(body.skeleton, body.bindMatrix);
    meshes.push({ mesh: sm, color, fabric: part.fabric, key: g.key });
  }
}

// ── pose ──
if (pose !== 'bind') {
  const anim = await plain(join(DIR, 'animations.glb'));
  const meta = anim.scene.userData.rocketboxClips;
  const ratio = scene.userData.rocketbox.hipsY / meta[`${C.gender}_idle`].rootY;
  const src = anim.animations.find((a) => a.name === `${C.gender}_${pose}`);
  const tracks = src.tracks.map((t) => { if (t.name !== 'Bip01.position') return t; const k = t.clone(); for (let i = 0; i < k.values.length; i++) k.values[i] *= ratio; return k; });
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(new THREE.AnimationClip(src.name, src.duration, tracks)).play();
  mixer.setTime(Math.min(tPose, src.duration - 0.01));
}
scene.updateMatrixWorld(true);
const hand = body.skeleton.bones.find((b) => b.name === 'Bip01_R_Hand'), finger = body.skeleton.bones.find((b) => b.name === 'Bip01_R_Finger2');
for (const m of meshes) if (m.hang && hand) {
  const p = hand.getWorldPosition(new THREE.Vector3());
  if (finger) p.lerp(finger.getWorldPosition(new THREE.Vector3()), 0.55);
  m.mesh.position.copy(p);
  m.mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
}
scene.updateMatrixWorld(true);

// ── geometría posada (mundo) ──
const v = new THREE.Vector3();
function posed(mesh, geoN = false) {
  const geo = mesh.geometry;
  const P = geo.attributes.position, n = P.count;
  const out = new Float32Array(n * 3);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  for (let i = 0; i < n; i++) {
    if (mesh.isSkinnedMesh) mesh.getVertexPosition(i, v); else v.fromBufferAttribute(P, i);
    v.applyMatrix4(mesh.matrixWorld);
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
  }
  const idx = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  // normales suavizadas por posición (las costuras de UV no deben verse)
  const nrm = new Float32Array(n * 3);
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q], b = idx[q + 1], c = idx[q + 2];
    const ax = out[a * 3], ay = out[a * 3 + 1], az = out[a * 3 + 2];
    const e1x = out[b * 3] - ax, e1y = out[b * 3 + 1] - ay, e1z = out[b * 3 + 2] - az;
    const e2x = out[c * 3] - ax, e2y = out[c * 3 + 1] - ay, e2z = out[c * 3 + 2] - az;
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    for (const k of [a, b, c]) { nrm[k * 3] += nx; nrm[k * 3 + 1] += ny; nrm[k * 3 + 2] += nz; }
  }
  const key = (i) => `${Math.round(out[i * 3] * 4e3)},${Math.round(out[i * 3 + 1] * 4e3)},${Math.round(out[i * 3 + 2] * 4e3)}`;
  const grp = new Map();
  for (let i = 0; i < n; i++) { const k = key(i); const g = grp.get(k); if (g) g.push(i); else grp.set(k, [i]); }
  for (const g of grp.values()) {
    let x = 0, y = 0, z = 0;
    for (const i of g) { x += nrm[i * 3]; y += nrm[i * 3 + 1]; z += nrm[i * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of g) { nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l; }
  }
  // prendas: normales de la geometría (como en el juego), llevadas por la piel
  const N = geo.attributes.normal;
  if (geoN && N) {
    const sk = mesh.isSkinnedMesh ? mesh.skeleton : null;
    const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
    const mats = sk ? sk.bones.map((b, j) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[j])) : null;
    const acc = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    const nn = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      nn.fromBufferAttribute(N, i);
      if (sk && SI) {
        acc.copy(new THREE.Matrix4().makeScale(0, 0, 0));
        const e = acc.elements; e.fill(0);
        for (let k = 0; k < 4; k++) {
          const w = SW.getComponent(i, k); if (!w) continue;
          tmp.multiplyMatrices(mats[SI.getComponent(i, k)], mesh.bindMatrix);
          for (let q = 0; q < 16; q++) e[q] += tmp.elements[q] * w;
        }
        nn.transformDirection(acc);
      } else nn.transformDirection(mesh.matrixWorld);
      nrm[i * 3] = nn.x; nrm[i * 3 + 1] = nn.y; nrm[i * 3 + 2] = nn.z;
    }
  }
  const U = geo.attributes.uv;
  let uv = null;
  if (U) { uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); } }
  return { pos: out, nrm, idx, uv };
}
const draw = [];
// cuerpo y pelo del LOD0 (con textura)
scene.traverse((m) => {
  if (m.isSkinnedMesh && /_LOD0/.test(m.name + (m.parent?.name ?? '')) && !meshes.some((x) => x.mesh === m)) {
    const d = { ...posed(m), tex: true, alpha: /hair|opacity/i.test(m.material.name), name: m.material.name };
    if (m === body && !args.includes('--nohide')) {
      const keep = [];
      for (let q = 0; q < d.idx.length; q += 3) if (!(covered[d.idx[q]] && covered[d.idx[q + 1]] && covered[d.idx[q + 2]])) keep.push(d.idx[q], d.idx[q + 1], d.idx[q + 2]);
      d.idx = Uint32Array.from(keep);
    }
    draw.push(d);
  }
});
for (const m of meshes) draw.push({ ...posed(m.mesh, true), color: m.color, fabric: m.fabric, name: m.key });

// ── cámara y raster ──
const H = index.marks.height;
const ZOOM = {
  full: { y0: -0.02, y1: H + 0.04, x: 0 },
  head: { y0: index.marks.neckY - 0.12, y1: H + 0.06, x: 0 },
  top: { y0: index.marks.hipY - 0.15, y1: H * 0.97, x: 0 },
  chest: { y0: index.marks.chestY - 0.12, y1: index.marks.neckY + 0.04, x: 0 },
  feet: { y0: -0.04, y1: index.marks.kneeY + 0.12, x: 0 },
  hands: { y0: index.marks.hipY - 0.35, y1: index.marks.chestY + 0.05, x: 0 },
}[zoom];
const S = 2; // supermuestreo
const VW = zoom === 'full' ? 300 : 360, VH = zoom === 'full' ? 640 : 420;
const views = [['front', 0], ['3/4', 0.7], ['side', Math.PI / 2], ['back', Math.PI]];
const fov = 20 * Math.PI / 180;

function render(yaw) {
  const w = VW * S, h = VH * S;
  const color = new Float32Array(w * h * 3).fill(0);
  const depth = new Float32Array(w * h).fill(Infinity);
  for (let i = 0; i < w * h; i++) { const t = (i / w | 0) / h; color[i * 3] = 0.93 - 0.08 * t; color[i * 3 + 1] = 0.94 - 0.08 * t; color[i * 3 + 2] = 0.96 - 0.06 * t; }
  const span = ZOOM.y1 - ZOOM.y0;
  const cy = (ZOOM.y0 + ZOOM.y1) / 2;
  const aspect = w / h;
  const dist = (span / 2) / Math.tan(fov / 2) * 1.02;
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  // cámara en +Z girada por yaw alrededor de Y, mirando al centro
  const camX = sinY * dist, camZ = cosY * dist;
  const f = 1 / Math.tan(fov / 2);
  // luz fija a la cámara: arriba-izquierda-delante
  const L = [-0.45, 0.65, 0.62]; const ll = Math.hypot(...L);
  const Lw = [(L[0] * cosY + L[2] * sinY) / ll, L[1] / ll, (-L[0] * sinY + L[2] * cosY) / ll];
  for (const d of draw) {
    const n = d.pos.length / 3;
    const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const X = d.pos[i * 3] - camX, Y = d.pos[i * 3 + 1] - cy, Z = d.pos[i * 3 + 2] - camZ;
      // a espacio de cámara: la cámara mira hacia -Z local
      const xc = X * cosY - Z * sinY, zc = X * sinY + Z * cosY;
      const depthC = -zc; // > 0 delante
      sz[i] = depthC;
      sx[i] = (xc * f / aspect / depthC * 0.5 + 0.5) * w;
      sy[i] = (-Y * f / depthC * 0.5 + 0.5) * h;
    }
    const idx = d.idx;
    for (let q = 0; q < idx.length; q += 3) {
      const a = idx[q], b = idx[q + 1], c = idx[q + 2];
      const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
      if (minX > maxX || minY > maxY) continue;
      const iz0 = 1 / sz[a], iz1 = 1 / sz[b], iz2 = 1 / sz[c];
      for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
        const X = px + 0.5, Y = py + 0.5;
        let b0 = (x1 - X) * (y2 - Y) - (x2 - X) * (y1 - Y);
        let b1 = (x2 - X) * (y0 - Y) - (x0 - X) * (y2 - Y);
        let b2 = (x0 - X) * (y1 - Y) - (x1 - X) * (y0 - Y);
        b0 /= area; b1 /= area; b2 /= area;
        if (b0 < 0 || b1 < 0 || b2 < 0) continue;
        const iz = b0 * iz0 + b1 * iz1 + b2 * iz2;
        const z = 1 / iz;
        const o = py * w + px;
        if (z >= depth[o]) continue;
        const p0 = b0 * iz0 * z, p1 = b1 * iz1 * z, p2 = b2 * iz2 * z;
        let alb;
        if (d.tex && d.uv) {
          const u = d.uv[a * 2] * p0 + d.uv[b * 2] * p1 + d.uv[c * 2] * p2, vv = d.uv[a * 2 + 1] * p0 + d.uv[b * 2 + 1] * p1 + d.uv[c * 2 + 1] * p2;
          const s = sample(u, vv);
          if (d.alpha && s[3] < 0.5) continue;
          alb = s;
        } else alb = d.color;
        let nx = d.nrm[a * 3] * p0 + d.nrm[b * 3] * p1 + d.nrm[c * 3] * p2;
        let ny = d.nrm[a * 3 + 1] * p0 + d.nrm[b * 3 + 1] * p1 + d.nrm[c * 3 + 1] * p2;
        let nz = d.nrm[a * 3 + 2] * p0 + d.nrm[b * 3 + 2] * p1 + d.nrm[c * 3 + 2] * p2;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        // dos caras: la normal mira a la cámara
        const wx = d.pos[a * 3] * p0 + d.pos[b * 3] * p1 + d.pos[c * 3] * p2, wz = d.pos[a * 3 + 2] * p0 + d.pos[b * 3 + 2] * p1 + d.pos[c * 3 + 2] * p2;
        const vx = camX - wx, vz = camZ - wz;
        let back = false;
        if (nx * vx + nz * vz + ny * 0 < 0 && Math.abs(nx * vx + nz * vz) > 1e-4) { nx = -nx; ny = -ny; nz = -nz; back = true; }
        const lam = Math.max(0, nx * Lw[0] + ny * Lw[1] + nz * Lw[2]);
        const hemi = 0.5 + 0.5 * ny;
        const vl = Math.hypot(vx, vz) || 1;
        const rim = Math.pow(1 - Math.max(0, (nx * vx + nz * vz) / vl), 3) * 0.25;
        const k = (0.32 + 0.18 * hemi + 0.75 * lam) * (back ? 0.55 : 1) + rim;
        depth[o] = z;
        for (let ch = 0; ch < 3; ch++) color[o * 3 + ch] = Math.pow(Math.min(1, srgb2lin(alb[ch]) * k), 1 / 2.2);
      }
    }
  }
  const buf = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h * 3; i++) buf[i] = Math.max(0, Math.min(255, Math.round(color[i] * 255)));
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } }).resize(VW, VH, { kernel: 'lanczos3' }).png().toBuffer();
}

mkdirSync(OUT, { recursive: true });
const tiles = [];
for (const [, yaw] of views) tiles.push(await render(yaw));
const name = args.includes('--bare') ? `${id}-bare-${pose}.png` : `${id}-${season}-${seed}${stepN !== '' ? `-s${stepN}` : ''}-${pose}${zoom !== 'full' ? `-${zoom}` : ''}.png`;
await sharp({ create: { width: VW * 4, height: VH, channels: 3, background: '#fff' } })
  .composite(tiles.map((t, i) => ({ input: t, left: i * VW, top: 0 })))
  .png().toFile(join(OUT, name));
console.log(join(OUT, name));
console.log('prendas:', worn.map((g) => g.key).join(' | '));
