/**
 * ¿El rayo del toque da en el cuerpo de esta persona? Se mira la malla que se está viendo (cuerpo, pelo, gorro y
 * gafas, con el detalle actual) en la pose del último fotograma dibujado. Solo se llama al tocar y con los pocos
 * candidatos cercanos al rayo: unos miles de vértices por persona.
 */
import * as T from 'three/webgpu';
import type { Character } from '@/lib/characters';

const m4 = new T.Matrix4();
let pos = new Float32Array(0);
let mats = new Float32Array(0);

/** Distancia (m) del origen del rayo al punto donde toca el cuerpo; null si pasa de largo. */
export function bodyHit(c: Character, origin: T.Vector3, dir: T.Vector3): number | null {
  let best = Infinity;
  c.model.traverseVisible((o) => {
    const m = o as T.SkinnedMesh;
    if (m.isSkinnedMesh) best = Math.min(best, meshHit(m, origin, dir));
  });
  return best < Infinity ? best : null;
}

function meshHit(mesh: T.SkinnedMesh, origin: T.Vector3, dir: T.Vector3): number {
  const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const sk = mesh.skeleton;
  if (!P || !SI || !SW || !sk?.boneMatrices) return Infinity;
  // matriz de cada hueso ya combinada con la de unión (la misma cuenta que hace el sombreador)
  const nb = sk.bones.length;
  if (mats.length < nb * 16) mats = new Float32Array(nb * 16);
  for (let b = 0; b < nb; b++) m4.fromArray(sk.boneMatrices as unknown as number[], b * 16).multiply(mesh.bindMatrix).toArray(mats, b * 16);
  const n = P.count;
  if (pos.length < n * 3) pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    let wx = 0, wy = 0, wz = 0;
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k);
      if (!w) continue;
      const o = SI.getComponent(i, k) * 16;
      wx += w * (mats[o] * x + mats[o + 4] * y + mats[o + 8] * z + mats[o + 12]);
      wy += w * (mats[o + 1] * x + mats[o + 5] * y + mats[o + 9] * z + mats[o + 13]);
      wz += w * (mats[o + 2] * x + mats[o + 6] * y + mats[o + 10] * z + mats[o + 14]);
    }
    pos[i * 3] = wx; pos[i * 3 + 1] = wy; pos[i * 3 + 2] = wz;
  }
  // Möller–Trumbore, sin descartar caras de espaldas
  const ix = g.index, tn = ix ? ix.count : n;
  const { x: ox, y: oy, z: oz } = origin, { x: dx, y: dy, z: dz } = dir;
  let best = Infinity;
  for (let q = 0; q + 2 < tn; q += 3) {
    const a = (ix ? ix.getX(q) : q) * 3, b = (ix ? ix.getX(q + 1) : q + 1) * 3, c = (ix ? ix.getX(q + 2) : q + 2) * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const e1x = pos[b] - ax, e1y = pos[b + 1] - ay, e1z = pos[b + 2] - az;
    const e2x = pos[c] - ax, e2y = pos[c + 1] - ay, e2z = pos[c + 2] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0 && t < best) best = t;
  }
  return best;
}
