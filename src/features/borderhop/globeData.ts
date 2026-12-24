/**
 * Border Hop — del TopoJSON (world-atlas 50m o 110m) a los búferes del planeta vectorial.
 * Puro (sin DOM): corre en un Web Worker (globe.worker.ts) o, si no hay workers, en el hilo principal.
 */
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Geometry } from 'geojson';
import { fixCrimea } from './crimea';
import { ringsOf, segments, tessellate } from './globeMesh';

export interface PlanetData {
  /** Por forma del mapa: nombre e id (ISO numérico) para saber qué país jugable es. */
  names: string[];
  ids: (string | null)[];
  /** Relleno de países (esfera unidad), con el rango de vértices de cada forma. */
  position: Float32Array;
  index: Uint32Array;
  ranges: Int32Array;
  /** Fronteras entre países y costas, como segmentos xyz. */
  borders: Float32Array;
  coasts: Float32Array;
  /** Contorno de cada forma (para resaltar los países en juego): segmentos + rango por forma (en floats). */
  outlines: Float32Array;
  outlineRanges: Int32Array;
}

/**
 * @param merge nombre de forma → clave del país al que se une (p. ej. "N. Cyprus" → "196"): la frontera
 *   entre dos formas del mismo país no se dibuja.
 */
export function buildPlanet(source: Topology, merge: Record<string, string> = {}): PlanetData {
  const topo = fixCrimea(source);
  const coll = topo.objects.countries as GeometryCollection<{ name: string }>;
  const fc = feature(topo, coll);
  const names = coll.geometries.map((g) => (g.properties as { name?: string } | undefined)?.name ?? '');
  const ids = coll.geometries.map((g) => (g.id == null ? null : String(g.id)));
  const key = (g: { properties?: unknown; id?: string | number }) => {
    const n = (g.properties as { name?: string } | undefined)?.name ?? '';
    return merge[n] ?? (g.id == null ? `name:${n}` : String(g.id));
  };
  const geoms = fc.features.map((f) => f.geometry as Geometry);
  const land = tessellate(geoms);
  const borders = segments(mesh(topo, coll, (a, b) => a !== b && key(a) !== key(b)).coordinates, 1);
  const coasts = segments(mesh(topo, coll, (a, b) => a === b).coordinates, 1);

  const parts: Float32Array[] = [];
  const outlineRanges = new Int32Array(geoms.length * 2);
  let at = 0;
  geoms.forEach((g, i) => {
    const s = segments(ringsOf(g), 1);
    parts.push(s);
    outlineRanges[i * 2] = at;
    outlineRanges[i * 2 + 1] = s.length;
    at += s.length;
  });
  const outlines = new Float32Array(at);
  at = 0;
  for (const p of parts) { outlines.set(p, at); at += p.length; }

  return { names, ids, position: land.position, index: land.index, ranges: land.ranges, borders, coasts, outlines, outlineRanges };
}

/** Búferes que se pueden transferir al hilo principal sin copiarlos. */
export const transferables = (d: PlanetData) =>
  [d.position.buffer, d.index.buffer, d.ranges.buffer, d.borders.buffer, d.coasts.buffer, d.outlines.buffer, d.outlineRanges.buffer] as ArrayBuffer[];
