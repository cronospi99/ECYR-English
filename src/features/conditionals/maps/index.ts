/* The maps of Conditions, in playing order. To open a map: `enabled: true` in its pack. */
import type { World } from '../rules';
import { LIFT_PACK } from './lift-pack';
import type { MapId, MapPack, Worlds } from './pack';
import { RIVER_PACK } from './river-pack';

export type { Law, MapId, MapPack, Scene, Sign, Worlds } from './pack';

const PACKS: { [M in MapId]: MapPack<Worlds[M]> } = { river: RIVER_PACK, lift: LIFT_PACK };
const ORDER: readonly MapId[] = ['river', 'lift'];

/** A map read without knowing which one it is. */
export type AnyPack = MapPack<World>;
export const mapOf = <M extends MapId>(id: M): MapPack<Worlds[M]> => PACKS[id];
/** The one place where the types are joined: `W` is the World of the map with that id. */
export const packOf = <W extends World>(x: { mapId: MapId }) => PACKS[x.mapId] as unknown as MapPack<W>;

export const MAPS: readonly AnyPack[] = ORDER.map((id) => packOf<World>({ mapId: id }));

/** The open map after this one, or null if it was the last. */
export function nextMap(id: MapId): MapId | null {
  return ORDER.slice(ORDER.indexOf(id) + 1).find((m) => PACKS[m].enabled) ?? null;
}
