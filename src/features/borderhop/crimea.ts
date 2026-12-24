/**
 * Border Hop — world-atlas dibuja Crimea como parte de Rusia. Aquí pasa a Ucrania (fronteras reconocidas por la ONU)
 * antes de construir el mapa. Es un polígono aparte: se une al de Ucrania sin tocar vecinos ni rutas. Puro.
 */
import { feature, mergeArcs } from 'topojson-client';
import { geoContains } from 'd3-geo';
import type { GeometryCollection, MultiPolygon, Polygon, Topology } from 'topojson-specification';

const RUSSIA = '643', UKRAINE = '804';
/** Un punto del centro de Crimea [lon, lat]. */
export const CRIMEA: [number, number] = [34.1, 45.2];

export function fixCrimea(topo: Topology): Topology {
  const coll = topo.objects.countries as GeometryCollection<{ name: string }>;
  const by = (id: string) => coll.geometries.find((g) => String(g.id) === id);
  const ru = by(RUSSIA), ua = by(UKRAINE);
  if (ru?.type !== 'MultiPolygon' || (ua?.type !== 'Polygon' && ua?.type !== 'MultiPolygon')) return topo;
  const at = ru.arcs.findIndex((arcs) => geoContains(feature(topo, { type: 'Polygon', arcs } as Polygon), CRIMEA));
  if (at < 0) return topo;
  const merged: MultiPolygon = mergeArcs(topo, [ua, { type: 'Polygon', arcs: ru.arcs[at]! }]);
  const geometries = coll.geometries.map((g) =>
    g === ru ? { ...ru, arcs: ru.arcs.filter((_, i) => i !== at) } : g === ua ? { ...ua, type: merged.type, arcs: merged.arcs } : g);
  return { ...topo, objects: { ...topo.objects, countries: { ...coll, geometries } as GeometryCollection } };
}
