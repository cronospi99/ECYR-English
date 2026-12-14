/**
 * Border Hop — geometría vectorial del planeta (pura: sin DOM; solo usa el triangulador de three).
 *
 * - tessellate(): rellena cada país con triángulos sobre la esfera. Triangula en lon/lat (earcut) y
 *   subdivide toda arista de más de `maxEdge` grados para que la malla siga la curvatura. La decisión
 *   de partir una arista depende solo de sus dos extremos, así que los triángulos vecinos la parten
 *   igual y no quedan grietas (sin uniones en T).
 * - segments(): líneas (fronteras, costas, contornos) como pares de puntos, densificadas cada `step`°.
 *
 * Posiciones en la esfera unidad con la misma convención que latLng() de globe.ts (y la textura
 * equirectangular): la escala de cada malla pone el radio.
 */
import { ShapeUtils, Vector2 } from 'three';
import type { Geometry, Position } from 'geojson';

const D2R = Math.PI / 180;

export function toXYZ(lon: number, lat: number, out: Float32Array | number[], o: number) {
  const phi = (90 - lat) * D2R, th = (lon + 180) * D2R, s = Math.sin(phi);
  out[o] = -s * Math.cos(th);
  out[o + 1] = Math.cos(phi);
  out[o + 2] = s * Math.sin(th);
}

export function polygonsOf(g: Geometry | null | undefined): Position[][][] {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}

const atPole = (lat: number) => Math.abs(lat) > 89.99;
const onAntimeridian = (lon: number) => Math.abs(lon) > 179.999;

/**
 * Prepara un anillo para triangularlo en el plano lon/lat.
 * - Anillos que cruzan el antimeridiano (Chukotka, Fiyi): el mapa cuantizado mezcla −180 y 180 en el mismo
 *   anillo; se "desenrolla" la longitud para que sea continua.
 * - Anillos que rodean un polo (la costa de la Antártida): al desenrollarlos no cierran (avanzan 360°);
 *   se cierran pasando por el polo para que el relleno llegue hasta él.
 * - Anillos que están enteros sobre el polo (el mapa 50m usa uno como "exterior" de la Antártida) no
 *   tienen área: se devuelve null.
 */
function prepareRing(ring: Position[]): { ring: Position[]; polar: boolean } | null {
  if (ring.every((p) => atPole(p[1]))) return null;
  const out: Position[] = [];
  let off = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[i - 1];
    if (q && !(atPole(p[1]) && atPole(q[1]))) {
      const d = p[0] - q[0];
      if (d > 180) off -= 360; else if (d < -180) off += 360;
    }
    out.push([p[0] + off, p[1]]);
  }
  if (off === 0) return { ring: out, polar: false };
  // encircles a pole: drop the (now shifted) closing point and close through the pole
  out.pop();
  while (out.length && atPole(out[out.length - 1][1])) out.pop();
  const pole = out.reduce((s, p) => s + p[1], 0) < 0 ? -90 : 90;
  const first = out[0], last = out[out.length - 1];
  out.push([last[0], pole], [first[0], pole], [first[0], first[1]]);
  return { ring: out, polar: true };
}

export interface LandMesh {
  /** xyz en la esfera unidad (sirve también como normal). */
  position: Float32Array;
  index: Uint32Array;
  /** Por forma: [primer vértice, número de vértices]. */
  ranges: Int32Array;
}

/** Rellena cada geometría (una por forma del mapa) con triángulos sobre la esfera. */
export function tessellate(geoms: readonly (Geometry | null | undefined)[], maxEdge = 2.5): LandMesh {
  const pos: number[] = [];
  const idx: number[] = [];
  const ranges = new Int32Array(geoms.length * 2);
  // chord on the unit sphere for maxEdge degrees; edges are also split in longitude every 20° so the
  // fans that close Antarctica through the pole (zero length in 3D) still follow the sphere
  const chord = 2 * Math.sin((maxEdge * D2R) / 2), chord2 = chord * chord;

  geoms.forEach((g, gi) => {
    const first = pos.length / 3;
    for (const poly of polygonsOf(g)) {
      const prepared = poly.map(prepareRing).filter((r) => r !== null && r.ring.length >= 4) as { ring: Position[]; polar: boolean }[];
      if (!prepared.length) continue;
      // a ring around the pole is always the outer one (in the 50m map it comes as a "hole")
      const outer = Math.max(0, prepared.findIndex((r) => r.polar));
      if (outer > 0) prepared.unshift(...prepared.splice(outer, 1));
      const rings = prepared.map((r) => r.ring.map(([x, y]) => new Vector2(x, y)));
      // triangulateShape quita el punto de cierre repetido de cada anillo (modifica los arreglos)
      const faces = ShapeUtils.triangulateShape(rings[0], rings.slice(1));
      const lon: number[] = [], lat: number[] = [], xyz: number[] = [];
      const add = (x: number, y: number) => { lon.push(x); lat.push(y); toXYZ(x, y, xyz, xyz.length); };
      for (const r of rings) for (const v of r) add(v.x, v.y);
      const mid = new Map<number, number>();
      // local point (ring point or midpoint) → index in the merged buffer
      const made = new Map<number, number>();
      const vertAny = (i: number) => {
        let k = made.get(i);
        if (k === undefined) {
          k = pos.length / 3;
          pos.push(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]);
          made.set(i, k);
        }
        return k;
      };
      const long = (a: number, b: number) => {
        if (Math.abs(lon[a] - lon[b]) > 20) return true;
        const dx = xyz[a * 3] - xyz[b * 3], dy = xyz[a * 3 + 1] - xyz[b * 3 + 1], dz = xyz[a * 3 + 2] - xyz[b * 3 + 2];
        return dx * dx + dy * dy + dz * dz > chord2;
      };
      const midpoint = (a: number, b: number) => {
        const key = a < b ? a * 67108864 + b : b * 67108864 + a;
        let m = mid.get(key);
        if (m === undefined) {
          m = lon.length;
          add((lon[a] + lon[b]) / 2, (lat[a] + lat[b]) / 2);
          mid.set(key, m);
        }
        return m;
      };
      const emit = (a: number, b: number, c: number) => {
        const A = vertAny(a), B = vertAny(b), C = vertAny(c);
        // outward winding: (B−A)×(C−A) must point away from the centre
        const ax = pos[A * 3], ay = pos[A * 3 + 1], az = pos[A * 3 + 2];
        const ux = pos[B * 3] - ax, uy = pos[B * 3 + 1] - ay, uz = pos[B * 3 + 2] - az;
        const vx = pos[C * 3] - ax, vy = pos[C * 3 + 1] - ay, vz = pos[C * 3 + 2] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * ax + ny * ay + nz * az >= 0) idx.push(A, B, C); else idx.push(A, C, B);
      };
      const split = (a: number, b: number, c: number, depth: number): void => {
        const ab = long(a, b), bc = long(b, c), ca = long(c, a);
        if (depth > 12 || (!ab && !bc && !ca)) { emit(a, b, c); return; }
        const d = depth + 1;
        if (ab && bc && ca) {
          const m1 = midpoint(a, b), m2 = midpoint(b, c), m3 = midpoint(c, a);
          split(a, m1, m3, d); split(m1, b, m2, d); split(m3, m2, c, d); split(m1, m2, m3, d);
        } else if (ab && bc) {
          const m1 = midpoint(a, b), m2 = midpoint(b, c);
          split(m1, b, m2, d); split(a, m1, m2, d); split(a, m2, c, d);
        } else if (bc && ca) {
          const m2 = midpoint(b, c), m3 = midpoint(c, a);
          split(m3, m2, c, d); split(a, b, m2, d); split(a, m2, m3, d);
        } else if (ca && ab) {
          const m3 = midpoint(c, a), m1 = midpoint(a, b);
          split(a, m1, m3, d); split(m1, b, c, d); split(m1, c, m3, d);
        } else if (ab) {
          const m = midpoint(a, b); split(a, m, c, d); split(m, b, c, d);
        } else if (bc) {
          const m = midpoint(b, c); split(a, b, m, d); split(a, m, c, d);
        } else {
          const m = midpoint(c, a); split(a, b, m, d); split(m, b, c, d);
        }
      };
      for (const [a, b, c] of faces) split(a, b, c, 0);
    }
    ranges[gi * 2] = first;
    ranges[gi * 2 + 1] = pos.length / 3 - first;
  });
  return { position: new Float32Array(pos), index: new Uint32Array(idx), ranges };
}

/**
 * Líneas como segmentos (pares de puntos xyz), densificadas cada `step` grados para que sigan la
 * esfera. Omite los cortes artificiales del mapa (a lo largo del antimeridiano y sobre el polo).
 */
export function segments(lines: Iterable<Position[]>, step = 1): Float32Array {
  const out: number[] = [];
  const a3 = [0, 0, 0], b3 = [0, 0, 0];
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [x0, y0] = line[i - 1];
      let [x1] = line[i];
      const y1 = line[i][1];
      if (onAntimeridian(x0) && onAntimeridian(x1)) continue;
      if (atPole(y0) && atPole(y1)) continue;
      if (x1 - x0 > 180) x1 -= 360; else if (x1 - x0 < -180) x1 += 360;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / step));
      toXYZ(x0, y0, a3, 0);
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        toXYZ(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, b3, 0);
        out.push(a3[0], a3[1], a3[2], b3[0], b3[1], b3[2]);
        a3[0] = b3[0]; a3[1] = b3[1]; a3[2] = b3[2];
      }
    }
  }
  return new Float32Array(out);
}

/** Todos los anillos de una geometría (contorno de un país, con sus islas y huecos). */
export function* ringsOf(g: Geometry | null | undefined): Generator<Position[]> {
  for (const poly of polygonsOf(g)) for (const r of poly) yield r;
}
