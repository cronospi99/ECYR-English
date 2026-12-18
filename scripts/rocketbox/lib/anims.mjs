/**
 * Animaciones compartidas: un solo .glb con los clips de mujer (f_*) y hombre (m_*) sobre el mismo
 * esqueleto Biped de Rocketbox. Solo se guardan rotaciones de los huesos conservados y la traslación
 * de "Bip01" (la raíz): así cada personaje mantiene sus proporciones.
 * - root 'xy' (caminar, correr): se quita el avance horizontal y se guarda la velocidad (m/s), para
 *   que el juego mueva al personaje exactamente a esa velocidad (sin pies que patinan).
 * - root 'xyz' (sentarse): se conserva el desplazamiento completo.
 */
import { NodeIO } from '@gltf-transform/core';

const ROOT = 'Bip01';
const BLEND = 0.6; // s de fundido al final de un bucle recortado

/** Recorta un canal a `max` segundos; si se repite, funde el final con el primer fotograma. */
function trim(times, values, size, max, loop) {
  const t0 = times[0];
  let n = times.findIndex((t) => t - t0 > max);
  if (n < 0) n = times.length;
  const T = Float32Array.from(times.subarray(0, n));
  const V = Float32Array.from(values.subarray(0, n * size));
  if (loop) {
    const end = T[n - 1] - t0;
    for (let i = 0; i < n; i++) {
      const x = (T[i] - t0 - (end - BLEND)) / BLEND;
      if (x <= 0) continue;
      const f = x * x * (3 - 2 * x);
      let dot = 0;
      if (size === 4) for (let k = 0; k < 4; k++) dot += V[i * 4 + k] * V[k];
      const sign = size === 4 && dot < 0 ? -1 : 1;
      for (let k = 0; k < size; k++) V[i * size + k] = V[i * size + k] * (1 - f) + V[k] * sign * f;
      if (size === 4) {
        const l = Math.hypot(V[i * 4], V[i * 4 + 1], V[i * 4 + 2], V[i * 4 + 3]) || 1;
        for (let k = 0; k < 4; k++) V[i * 4 + k] /= l;
      }
    }
  }
  return { times: T, values: V };
}

/**
 * Copia los clips de un .glb de FBX2glTF a `out`, renombrando el clip y filtrando canales.
 * @returns metadatos del clip (duración, velocidad, altura de la raíz en el primer fotograma)
 */
export async function appendClip(out, nodesByName, srcFile, clip, gender, keepJoints) {
  const src = await new NodeIO().read(srcFile);
  const anim = src.getRoot().listAnimations()[0];
  if (!anim) throw new Error(`Sin animación en ${srcFile}`);
  const name = `${gender}_${clip.name}`;
  const dst = out.createAnimation(name);
  const buffer = out.getRoot().listBuffers()[0];
  let duration = 0, speed = 0, rootY = 0;
  for (const ch of anim.listChannels()) {
    const node = ch.getTargetNode();
    const nodeName = node?.getName() ?? '';
    const path = ch.getTargetPath();
    const isRoot = nodeName === ROOT;
    if (!isRoot && !keepJoints.has(nodeName)) continue;
    if (path === 'scale' || path === 'weights') continue;
    if (path === 'translation' && !isRoot) continue;
    const s = ch.getSampler();
    let times = s.getInput().getArray().slice();
    let values = s.getOutput().getArray().slice();
    if (clip.maxDuration && times[times.length - 1] - times[0] > clip.maxDuration) {
      ({ times, values } = trim(times, values, path === 'rotation' ? 4 : 3, clip.maxDuration, clip.loop));
    }
    duration = Math.max(duration, times[times.length - 1] - times[0]);
    if (isRoot && path === 'translation') {
      rootY = values[1];
      if (clip.root === 'xy') {
        const n = times.length, T = times[n - 1] - times[0] || 1;
        const dx = values[(n - 1) * 3] - values[0], dz = values[(n - 1) * 3 + 2] - values[2];
        speed = Math.hypot(dx, dz) / T;
        const x0 = values[0], z0 = values[2];
        values = Float32Array.from(values);
        for (let i = 0; i < n; i++) {
          const f = (times[i] - times[0]) / T;
          values[i * 3] -= x0 + dx * f;
          values[i * 3 + 2] -= z0 + dz * f;
        }
      }
    }
    if (isRoot && path === 'translation' && clip.lift?.[gender]) {
      // los clips de silla de Rocketbox dejan los pies bajo el suelo: se sube la raíz (en rampa al sentarse)
      const L = clip.lift[gender], n = times.length, T = times[n - 1] - times[0] || 1;
      values = Float32Array.from(values);
      for (let i = 0; i < n; i++) {
        const f = clip.root === 'xyz' ? (times[i] - times[0]) / T : 1;
        values[i * 3 + 1] += L * f * f * (3 - 2 * f);
      }
    }
    if (times[0] !== 0) { const t0 = times[0]; for (let i = 0; i < times.length; i++) times[i] -= t0; }
    const target = nodesByName.get(nodeName);
    if (!target) continue;
    const input = out.createAccessor().setType('SCALAR').setArray(Float32Array.from(times)).setBuffer(buffer);
    const output = out.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(Float32Array.from(values)).setBuffer(buffer);
    const sampler = out.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    dst.addSampler(sampler).addChannel(out.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(sampler));
  }
  dst.setExtras({ loop: clip.loop, root: clip.root, speed: Number(speed.toFixed(4)), duration: Number(duration.toFixed(3)), rootY: Number(rootY.toFixed(4)) });
  return { name, duration, speed, rootY, loop: clip.loop, root: clip.root };
}
