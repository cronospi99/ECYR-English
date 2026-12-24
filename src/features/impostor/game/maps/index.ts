import { GameMap, type MapId, type MapSpec } from "../map";
import { academy } from "./academy";
import { airport } from "./airport";
import { campus } from "./campus";

export const MAP_SPECS: MapSpec[] = [campus, airport, academy];
const built = new Map<string, GameMap>();
/* one shared instance per map; anything unknown (an older host) falls back to the academy */
export function mapOf(id?: string): GameMap {
  const spec = MAP_SPECS.find((m) => m.id === id) || academy;
  let m = built.get(spec.id);
  if (!m) { m = new GameMap(spec); built.set(spec.id, m); }
  return m;
}
export const isMapId = (id: unknown): id is MapId => MAP_SPECS.some((m) => m.id === id);
/* "{room}" in a message → the place's name on this map */
export const placeName = (map: GameMap, id: string, es: boolean) => { const p = map.place(id); return es ? p.es : p.en; };
