/** Personajes 3D realistas (Microsoft Rocketbox, MIT): carga, caché, LOD y animación. Ver docs/rocketbox.md. */
export { CharacterLibrary, ROCKETBOX_BASE, ROCKETBOX_VERSION, type LibraryOptions } from './library';
export { Character, type Expression, type ClipMeta } from './character';
export { loadGLTF, releaseGLTF, disposeObject, cacheStats, BASIS_PATH } from './loader';
export { ROCKETBOX_CATALOG, ROCKETBOX_INFO, type CharacterInfo, type CharacterRole } from './catalog';
import { ROCKETBOX_CATALOG } from './catalog';
export const ROCKETBOX_CHARACTERS = ROCKETBOX_CATALOG.map((c) => c.id);
export type RocketboxId = (typeof ROCKETBOX_CATALOG)[number]['id'];
