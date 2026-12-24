/**
 * Border Hop — del mapa (TopoJSON de world-atlas) al grafo de países jugables.
 * Puro: sin DOM ni three.js, para poder probarlo en Node (scripts/test-border-hop.mjs).
 */
import { feature, neighbors } from 'topojson-client';
import { geoArea, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, Geometry, MultiPolygon, Polygon } from 'geojson';
import { fixCrimea } from './crimea';
import { COUNTRIES, type CountryInfo } from './data/countries';
import { EXTRA_LINKS, LAND_EXTRA, linkKey, MODAL_ONLY, NOT_PLAYABLE, SHAPE_CODE } from './data/links';

export interface Shape {
  /** Código del país jugable al que pertenece la forma, o null si no se juega. */
  code: string | null;
  feature: Feature<Geometry>;
}

export interface World {
  countries: Map<string, CountryInfo>;
  /** Conexiones (simétricas) entre países jugables. */
  adj: Map<string, Set<string>>;
  /** Las conexiones de `adj` que se cruzan por mar (claves de linkKey). Las demás son por tierra. */
  sea: Set<string>;
  /** Todas las formas del mapa, jugables o no, para pintar el globo. */
  shapes: Shape[];
  /** Punto [lon, lat] donde va el marcador de cada país (centro de su parte más grande). */
  anchor: Map<string, [number, number]>;
}

export const BY_CODE: ReadonlyMap<string, CountryInfo> = new Map(COUNTRIES.map((c) => [c.code, c]));

/**
 * País jugable de una forma del mapa (por su nombre y su id ISO numérico), o null si no se juega.
 * La usan el grafo (mapa 110m) y el globo (mapa 50m, mismos ids y nombres).
 */
export function playableCode(name: string, id: unknown): string | null {
  const code = SHAPE_CODE[name] ?? (id == null ? null : String(id));
  if (code && MODAL_ONLY[code]) return code;
  return code && BY_CODE.has(code) && !NOT_PLAYABLE.has(code) ? code : null;
}

export function buildWorld(source: Topology): World {
  const topo = fixCrimea(source);
  const coll = topo.objects.countries as GeometryCollection<{ name: string }>;
  const geoms = coll.geometries;
  const codeOf = geoms.map((g) => playableCode((g.properties as { name?: string } | undefined)?.name ?? '', g.id));

  const adj = new Map<string, Set<string>>(COUNTRIES.map((c) => [c.code, new Set<string>()]));
  const link = (a: string, b: string) => {
    if (a === b) return;
    const A = adj.get(a), B = adj.get(b);
    if (!A || !B) throw new Error(`Border Hop: unknown country in link ${a}–${b}`);
    A.add(b); B.add(a);
  };
  neighbors(geoms).forEach((list, i) => {
    const a = codeOf[i];
    if (a) for (const j of list) { const b = codeOf[j]; if (b) link(a, b); }
  });
  const sea = new Set<string>();
  for (const [a, b] of EXTRA_LINKS) {
    link(a, b);
    if (!LAND_EXTRA.has(linkKey(a, b))) sea.add(linkKey(a, b));
  }

  const fc = feature(topo, coll);
  const shapes: Shape[] = fc.features.map((f, i) => ({ code: codeOf[i], feature: f as Feature<Geometry> }));

  const anchor = new Map<string, [number, number]>();
  shapes.forEach((s, i) => {
    if (!s.code) return;
    // a merged shape (N. Cyprus, Somaliland) never moves the marker of the main shape
    const main = geoms[i].id != null && String(geoms[i].id) === s.code;
    if (!main && anchor.has(s.code)) return;
    anchor.set(s.code, largestPartCentroid(s.feature.geometry));
  });

  for (const [c, at] of Object.entries(MODAL_ONLY)) if (!anchor.has(c)) anchor.set(c, at);

  return { countries: new Map(BY_CODE), adj, sea, shapes, anchor };
}

/** ¿Se cruza por mar la conexión entre estos dos países? */
export const isSeaLink = (world: Pick<World, 'sea'>, a: string, b: string) => world.sea.has(linkKey(a, b));

function largestPartCentroid(g: Geometry): [number, number] {
  if (g.type === 'Polygon') return geoCentroid(g);
  if (g.type === 'MultiPolygon') {
    const m = g as MultiPolygon;
    let best: Polygon | null = null, area = -1;
    for (const coords of m.coordinates) {
      const p: Polygon = { type: 'Polygon', coordinates: coords };
      const a = geoArea(p);
      if (a > area) { area = a; best = p; }
    }
    if (best) return geoCentroid(best);
  }
  return geoCentroid(g);
}

/**
 * País jugable (o del modo "Travel rules") que está en un punto del planeta [lon, lat], o null si es mar o un
 * país que no se juega. `tiny`: países sin forma en el mapa 110m (ciudades-estado como Singapur): cuentan si el punto
 * cae a menos de ~1.1° de su marcador, antes que el país grande que los rodea.
 */
export function countryAt(world: Pick<World, 'shapes' | 'anchor'>, lng: number, lat: number, tiny?: Iterable<string>): string | null {
  const pt: [number, number] = [lng, lat];
  if (tiny) for (const c of tiny) { const a = world.anchor.get(c); if (a && geoDistance(a, pt) < 0.02) return c; }
  for (const s of world.shapes) if (s.code && geoContains(s.feature, pt)) return s.code;
  return null;
}
