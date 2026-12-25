/**
 * Simplificación con cuidado de la cara.
 *
 * `simplifyPrimitive` de glTF-Transform solo mide posiciones: al quitar un vértice no sabe que la foto de la cara
 * se estira, y en el LOD1 (8000 → 2500 triángulos) deformaba bocas, narices y cejas de todos los personajes.
 * Aquí el error incluye las UV y las normales (meshoptimizer `simplifyWithUpdate`, que además recoloca los
 * vértices que quedan), y la cabeza y el resto del cuerpo se simplifican por separado, cada uno con su cupo:
 * la cabeza recibe muchos más triángulos por centímetro y el cuerpo y la ropa lo compensan. Las costuras de UV
 * solo se simplifican a lo largo de la costura, y el anillo del cuello (compartido por las dos partes) no se toca.
 */
import { compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { ATLAS, CELLS, PAD } from '../characters.mjs';

const triCount = (ix) => ix.length / 3;

/** Representante de cada vértice por posición (los vértices duplicados por una costura comparten representante). */
const positionIds = (pos) => MeshoptSimplifier.generatePositionRemap(pos, 3);

/**
 * Triángulos que no se ven desde ningún lado (interior de la boca, dientes, lengua, cuencas): se dibuja la malla con
 * un z-buffer por software desde direcciones repartidas por toda la esfera y se anota qué triángulo gana cada píxel.
 * @param occluders índices de todo lo opaco (tapa) @param ix triángulos por los que se pregunta
 * @returns Uint8Array: 1 = visible
 */
export function visibleTriangles(pos, occluders, ix, { views = 110, size = 480 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const v of ix) for (let k = 0; k < 3; k++) { const x = pos[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const c = lo.map((a, k) => (a + hi[k]) / 2), r = Math.hypot(...lo.map((a, k) => hi[k] - a)) / 2;
  // los triángulos por los que se pregunta van primero: su número es su identificador
  const own = new Set(); for (let t = 0; t < ix.length; t += 3) own.add(`${ix[t]},${ix[t + 1]},${ix[t + 2]}`);
  const all = [...ix]; for (let t = 0; t < occluders.length; t += 3) if (!own.has(`${occluders[t]},${occluders[t + 1]},${occluders[t + 2]}`)) all.push(occluders[t], occluders[t + 1], occluders[t + 2]);
  const seen = new Uint8Array(ix.length / 3), depth = new Float32Array(size * size), id = new Int32Array(size * size), P = new Float32Array(pos.length);
  for (let i = 0; i < views; i++) {
    const z = 1 - (2 * i + 1) / views, a = i * 2.399963, s = Math.sqrt(1 - z * z), d = [Math.cos(a) * s, Math.sin(a) * s, z];
    const h = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let u = cross(h, d); const ul = Math.hypot(...u); u = u.map((x) => x / ul); const w = cross(d, u), k = size / (2 * r);
    for (let v = 0; v < pos.length; v += 3) {
      const x = pos[v] - c[0], y = pos[v + 1] - c[1], q = pos[v + 2] - c[2];
      P[v] = (x * u[0] + y * u[1] + q * u[2]) * k + size / 2; P[v + 1] = (x * w[0] + y * w[1] + q * w[2]) * k + size / 2; P[v + 2] = x * d[0] + y * d[1] + q * d[2];
    }
    depth.fill(-1e9); id.fill(-1);
    for (let t = 0; t < all.length; t += 3) {
      const A = all[t] * 3, B = all[t + 1] * 3, C = all[t + 2] * 3;
      const x0 = P[A], y0 = P[A + 1], x1 = P[B], y1 = P[B + 1], x2 = P[C], y2 = P[C + 1], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-6) continue;
      const mx = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), Mx = Math.min(size - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
      const my = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), My = Math.min(size - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
      for (let y = my; y <= My; y++) for (let x = mx; x <= Mx; x++) {
        const px = x + 0.5, py = y + 0.5;
        const b = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / area, g = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / area;
        if (b < 0 || g < 0 || b + g > 1) continue;
        const zz = P[A + 2] + b * (P[B + 2] - P[A + 2]) + g * (P[C + 2] - P[A + 2]), j = y * size + x;
        if (zz > depth[j]) { depth[j] = zz; id[j] = t / 3; }
      }
    }
    for (const t of id) if (t >= 0 && t < seen.length) seen[t] = 1;
  }
  return seen;
}

/** Deja los triángulos visibles y una vuelta de vecinos (para que no se abra una rendija en los labios o los párpados). */
export function dropHidden(pos, occluders, ix, where = () => true) {
  const seen = visibleTriangles(pos, occluders, ix), rep = positionIds(pos), near = new Set();
  for (let t = 0; t < seen.length; t++) if (seen[t]) for (let k = 0; k < 3; k++) near.add(rep[ix[t * 3 + k]]);
  const out = [];
  for (let t = 0; t < seen.length; t++) if (!where(t * 3) || seen[t] || near.has(rep[ix[t * 3]]) || near.has(rep[ix[t * 3 + 1]]) || near.has(rep[ix[t * 3 + 2]])) out.push(ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]);
  return Uint32Array.from(out);
}

/**
 * Simplifica un grupo de triángulos hasta `target` triángulos; mueve en `mesh` los vértices que quedan.
 * @param mesh { pos, nor, uv } arreglos Float32 compartidos por todos los grupos
 * @param z zona (ver simplifyZones) @param lock por vértice: 1 = fijo, 4 = importante (se colapsa más tarde).
 *   El 4 no sale en el README de meshoptimizer: se comprobó por su efecto con la versión fijada (1.3.0); si se
 *   actualiza la librería hay que volver a mirar las caras
 */
function reduce(mesh, ix, z, lock, error) {
  if (triCount(ix) <= z.target) return ix;
  const n = mesh.pos.length / 3;
  // solo los vértices del grupo: la escala del error sale del tamaño de la pieza, no del cuerpo entero
  const map = new Int32Array(n).fill(-1), back = [], local = new Uint32Array(ix.length);
  ix.forEach((v, i) => { if (map[v] < 0) { map[v] = back.length; back.push(v); } local[i] = map[v]; });
  const p = new Float32Array(back.length * 3), a = new Float32Array(back.length * 5), l = new Uint8Array(back.length);
  back.forEach((v, i) => {
    for (let k = 0; k < 3; k++) { p[i * 3 + k] = mesh.pos[v * 3 + k]; a[i * 5 + 2 + k] = mesh.nor[v * 3 + k]; }
    a[i * 5] = mesh.uv[v * 2]; a[i * 5 + 1] = mesh.uv[v * 2 + 1]; l[i] = lock[v];
  });
  const [count] = MeshoptSimplifier.simplifyWithUpdate(local, p, 3, a, 5, [z.uv, z.uv, z.normal, z.normal, z.normal], l, Math.floor(z.target) * 3, error);
  back.forEach((v, i) => {
    const m = Math.hypot(a[i * 5 + 2], a[i * 5 + 3], a[i * 5 + 4]) || 1;
    for (let k = 0; k < 3; k++) { mesh.pos[v * 3 + k] = p[i * 3 + k]; mesh.nor[v * 3 + k] = a[i * 5 + 2 + k] / m; }
    mesh.uv[v * 2] = a[i * 5]; mesh.uv[v * 2 + 1] = a[i * 5 + 1];
  });
  return local.slice(0, count).map((i) => back[i]);
}

const attr = (prim, s) => { const a = prim.getAttribute(s), n = a.getCount(), k = a.getElementSize(), out = new Float32Array(n * k), e = []; for (let i = 0; i < n; i++) { a.getElement(i, e); for (let j = 0; j < k; j++) out[i * k + j] = e[j]; } return out; };

/**
 * Simplifica una primitiva por zonas; cada triángulo va a la primera zona cuyo `test` acepta la UV de su centro y los
 * vértices que comparten dos zonas quedan fijos. Zona:
 *   test(u, v)      ¿es de esta zona?          target  triángulos como máximo
 *   uv, normal      peso de un error de UV (en unidades de atlas) y de normal frente al de posición
 *   hidden(u, v)    donde dé true, quita antes los triángulos que no se ven desde ningún lado
 *   important(mesh) vértices que conviene conservar (ojos, nariz, boca)
 */
export function simplifyZones(doc, prim, zones, { error = 1 } = {}) {
  const mesh = { pos: attr(prim, 'POSITION'), nor: attr(prim, 'NORMAL'), uv: attr(prim, 'TEXCOORD_0') };
  const ix = Uint32Array.from(prim.getIndices().getArray()), groups = zones.map(() => []);
  /** Centro en las UV del triángulo que empieza en la posición `t` de `list`. */
  const centre = (list, t) => [0, 1].map((k) => (mesh.uv[list[t] * 2 + k] + mesh.uv[list[t + 1] * 2 + k] + mesh.uv[list[t + 2] * 2 + k]) / 3);
  for (let t = 0; t < ix.length; t += 3) groups[zones.findIndex((z) => z.test(...centre(ix, t)))].push(ix[t], ix[t + 1], ix[t + 2]);
  const rep = positionIds(mesh.pos), owner = new Map(), lock = new Uint8Array(rep.length);
  groups.forEach((g, i) => { for (const v of g) { const o = owner.get(rep[v]); if (o === undefined) owner.set(rep[v], i); else if (o !== i) owner.set(rep[v], -1); } });
  for (let v = 0; v < rep.length; v++) if (owner.get(rep[v]) === -1) lock[v] = 1;
  for (const z of zones) if (z.important) for (const v of z.important(mesh)) if (!lock[v]) lock[v] = 4;
  const original = mesh.pos.slice(), out = groups.map((g, i) => {
    const part = Uint32Array.from(g), z = zones[i];
    return reduce(mesh, z.hidden && part.length ? dropHidden(original, ix, part, (t) => z.hidden(...centre(part, t))) : part, z, lock, error);
  });
  const set = (s, arr) => { const a = prim.getAttribute(s); prim.setAttribute(s, doc.createAccessor(a.getName()).setType(a.getType()).setArray(arr)); };
  set('POSITION', mesh.pos); set('NORMAL', mesh.nor); set('TEXCOORD_0', mesh.uv);
  const all = Uint32Array.from(out.flatMap((g) => [...g]));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(all));
  return out.map(triCount);
}

/** Hasta dónde sube la zona importante sobre el centro de los ojos (cejas), en metros. */
const BROW = 0.045;
const [HX, HY, HW, HH] = CELLS.head.map((v) => v / ATLAS);
/** ¿La UV (ya en el atlas) cae en la celda de la cabeza? */
export const inHead = (u, v) => u >= HX && u < HX + HW && v >= HY && v < HY + HH;

/**
 * Vértices de los ojos, la nariz y la boca. Los globos oculares ocupan siempre el mismo sitio de la textura de la
 * cabeza en todos los Rocketbox (u 0,21-0,32 · v 0,87-0,99); el resto es una caja alrededor (malla en metros, Z arriba, −Y al frente).
 */
export function faceVertices({ pos, uv }) {
  const eye = [0, 0, 0], out = []; let n = 0;
  for (let v = 0; v < pos.length / 3; v++) {
    const u = ((uv[v * 2] - HX) * ATLAS - PAD) / (HW * ATLAS - PAD * 2), w = ((uv[v * 2 + 1] - HY) * ATLAS - PAD) / (HH * ATLAS - PAD * 2);
    if (u > 0.2 && u < 0.33 && w > 0.86 && w <= 1) { for (let k = 0; k < 3; k++) eye[k] += pos[v * 3 + k]; n++; }
  }
  if (!n) return out;
  for (let v = 0; v < pos.length / 3; v++) {
    const x = pos[v * 3] - eye[0] / n, y = pos[v * 3 + 1] - eye[1] / n, z = pos[v * 3 + 2] - eye[2] / n;
    if (inHead(uv[v * 2], uv[v * 2 + 1]) && Math.abs(x) < 0.05 && y < 0.03 && z < BROW && z > -0.09) out.push(v);
  }
  return out;
}

/**
 * Cupos del LOD1. Con ~600 triángulos para la cabeza y sin mirar las UV (como antes) las caras salían deformadas; con
 * 820 y lo invisible fuera, la cara se parece a la original y el cuerpo también queda mejor que antes.
 */
const LOD1_HEAD = 820, LOD1_HAIR = 380;
const BODY = { test: () => true, uv: 2, normal: 0.05 };
/** Casco, equipo y herramientas (mitad inferior derecha del atlas): piezas rígidas, su interior no se ve nunca. */
const inGear = (u, v) => u > 0.5 && v > 0.5;

/** LOD0: solo se recorta el cuerpo; la cabeza queda como en la fuente (los gestos son morph targets de sus vértices). */
export function lod0(doc, opaque, max) {
  if (triCount(opaque.getIndices().getArray()) <= max) return;
  const uv = opaque.getAttribute('TEXCOORD_0').getArray(), ix = opaque.getIndices().getArray(); let head = 0;
  for (let t = 0; t < ix.length; t += 3) if (inHead((uv[ix[t] * 2] + uv[ix[t + 1] * 2] + uv[ix[t + 2] * 2]) / 3, (uv[ix[t] * 2 + 1] + uv[ix[t + 1] * 2 + 1] + uv[ix[t + 2] * 2 + 1]) / 3)) head++;
  simplifyZones(doc, opaque, [{ test: inHead, target: Infinity }, { ...BODY, target: max - head }]);
  compactPrimitive(opaque);
}

/** LOD1 (sin gestos: la boca no se abre): cabeza, cuerpo y pelo con su propio cupo. `hair` puede no existir. */
export function lod1(doc, opaque, hair, max, head = LOD1_HEAD) {
  let h = 0;
  if (hair) { [h] = simplifyZones(doc, hair, [{ test: () => true, uv: 2, normal: 0, target: LOD1_HAIR }]); compactPrimitive(hair); }
  simplifyZones(doc, opaque, [
    { test: inHead, uv: 3, normal: 0.3, target: head, hidden: () => true, important: faceVertices },
    { ...BODY, target: max - h - head, hidden: inGear },
  ]);
  compactPrimitive(opaque);
}
