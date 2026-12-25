/** Operaciones sobre el documento glTF de un personaje: morphs, huesos, UVs y LOD. */
import { joinPrimitives } from '@gltf-transform/functions';
import { FACIAL, FINGER_SEGMENT, MORPHS } from '../characters.mjs';

/** Sustituye los 175 morph targets de Rocketbox por los combinados de MORPHS (parpadeo, sonrisa, sorpresa). */
export function reduceMorphs(doc, mesh, channelNames) {
  const short = channelNames.map((n) => n.split('.').pop());
  const plan = Object.entries(MORPHS).map(([name, parts]) => ({
    name,
    parts: parts.map(([ch, w]) => {
      const i = short.indexOf(ch);
      if (i < 0) throw new Error(`No existe el canal ${ch} en el FBX facial`);
      return [i, w];
    }),
  }));
  for (const prim of mesh.listPrimitives()) {
    const targets = prim.listTargets();
    if (targets.length !== short.length) throw new Error(`Morph targets inesperados: ${targets.length} (FBX: ${short.length})`);
    const n = prim.getAttribute('POSITION').getCount();
    const fresh = plan.map(({ name, parts }) => {
      const out = new Float32Array(n * 3);
      for (const [i, w] of parts) {
        const a = targets[i].getAttribute('POSITION')?.getArray();
        if (!a) continue;
        for (let k = 0; k < out.length; k++) out[k] += a[k] * w;
      }
      const t = doc.createPrimitiveTarget(name);
      t.setAttribute('POSITION', doc.createAccessor(`${name}_pos`).setType('VEC3').setArray(out));
      return t;
    });
    for (const t of targets) { prim.removeTarget(t); }
    for (const t of fresh) prim.addTarget(t);
  }
  mesh.setWeights(plan.map(() => 0));
  mesh.setExtras({ ...mesh.getExtras(), targetNames: plan.map((p) => p.name) });
}

/**
 * Une primitivas sin perder los gestos: `joinPrimitives` de glTF-Transform descarta los morph targets (la cara no
 * parpadeaba ni sonreía, solo las pestañas), así que viajan como atributos y vuelven a su sitio después.
 */
export function joinKeepingMorphs(doc, prims) {
  const names = prims[0].listTargets().map((t) => t.getName()), tag = (i) => `_MORPH_${i}`;
  for (const p of prims) p.listTargets().forEach((t, i) => p.setAttribute(tag(i), t.getAttribute('POSITION')));
  const out = joinPrimitives(prims);
  names.forEach((name, i) => {
    out.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', out.getAttribute(tag(i))));
    out.setAttribute(tag(i), null);
  });
  return out;
}

/** Quita atributos que no se usan (color de vértice blanco, tangentes: three las deriva). */
export function stripAttributes(mesh) {
  for (const prim of mesh.listPrimitives()) {
    for (const s of ['COLOR_0', 'TANGENT', 'TEXCOORD_1']) if (prim.getAttribute(s)) prim.setAttribute(s, null);
    for (const t of prim.listTargets()) for (const s of ['NORMAL', 'TANGENT']) if (t.getAttribute(s)) t.setAttribute(s, null);
  }
}

/** Lleva las UV de una primitiva a su región [u, v, ancho, alto] del atlas. */
export function remapUVs(doc, prim, [ru, rv, rw, rh]) {
  const uv = prim.getAttribute('TEXCOORD_0');
  const a = uv.getArray();
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 2) {
    const u = Math.min(1, Math.max(0, a[i])), v = Math.min(1, Math.max(0, a[i + 1]));
    out[i] = ru + u * rw;
    out[i + 1] = rv + v * rh;
  }
  prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(out));
}

/**
 * Poda del esqueleto: los segmentos 2 y 3 de cada dedo se funden en el primero y los huesos faciales
 * en la cabeza (las expresiones van por morph targets). Reparte los pesos al hueso que queda,
 * conserva como mucho 4 influencias por vértice y renormaliza.
 * @returns nombres de los huesos que quedan
 */
export function pruneSkeleton(doc, skin) {
  const joints = skin.listJoints();
  const drop = (n) => FINGER_SEGMENT.test(n.getName()) || FACIAL.test(n.getName());
  const keptIndex = new Map();
  const kept = joints.filter((j) => !drop(j));
  kept.forEach((j, i) => keptIndex.set(j, i));
  const remap = joints.map((j) => {
    let n = j;
    while (n && !keptIndex.has(n)) n = n.getParentNode();
    if (!n) throw new Error(`El hueso ${j.getName()} no tiene antecesor conservado`);
    return keptIndex.get(n);
  });
  // matrices de bind inversas de los huesos conservados
  const ibm = skin.getInverseBindMatrices();
  const src = ibm.getArray();
  const dst = new Float32Array(kept.length * 16);
  kept.forEach((j, i) => dst.set(src.subarray(joints.indexOf(j) * 16, joints.indexOf(j) * 16 + 16), i * 16));
  ibm.setArray(dst);
  for (const j of joints) skin.removeJoint(j);
  for (const j of kept) skin.addJoint(j);
  // pesos
  const meshes = doc.getRoot().listNodes().filter((n) => n.getSkin() === skin).map((n) => n.getMesh()).filter(Boolean);
  for (const mesh of new Set(meshes)) {
    for (const prim of mesh.listPrimitives()) {
      const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
      const ja = J.getArray(), wa = W.getArray();
      const n = J.getCount();
      const jo = new Uint8Array(n * 4), wo = new Float32Array(n * 4);
      if (prim.getAttribute('JOINTS_1')) throw new Error('Más de 4 influencias por vértice: no soportado');
      const acc = new Map();
      for (let v = 0; v < n; v++) {
        acc.clear();
        for (let k = 0; k < 4; k++) {
          const w = wa[v * 4 + k];
          if (w <= 0) continue;
          const nj = remap[ja[v * 4 + k]];
          acc.set(nj, (acc.get(nj) ?? 0) + w);
        }
        const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
        top.forEach(([j, w], k) => { jo[v * 4 + k] = j; wo[v * 4 + k] = w / sum; });
      }
      prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(jo));
      prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(wo));
    }
  }
  for (const j of joints) if (!keptIndex.has(j)) j.dispose();
  return kept.map((j) => j.getName());
}

export const triangles = (prims) => prims.reduce((s, p) => s + (p.getIndices() ? p.getIndices().getCount() / 3 : p.getAttribute('POSITION').getCount() / 3), 0);

/** Copia profunda de una primitiva (accesores propios), para simplificarla sin tocar el original. */
export function deepClonePrimitive(doc, prim) {
  const c = doc.createPrimitive().setMaterial(prim.getMaterial()).setMode(prim.getMode());
  if (prim.getIndices()) c.setIndices(prim.getIndices().clone());
  for (const s of prim.listSemantics()) c.setAttribute(s, prim.getAttribute(s).clone());
  return c;
}
