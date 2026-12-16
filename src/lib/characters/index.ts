/** Personajes 3D realistas (Microsoft Rocketbox, MIT): carga, caché, LOD y animación. Ver docs/rocketbox.md. */
export { CharacterLibrary, ROCKETBOX_BASE, ROCKETBOX_VERSION, type LibraryOptions } from './library';
export { Character, type Expression, type ClipMeta } from './character';
export { loadGLTF, releaseGLTF, disposeObject, cacheStats, BASIS_PATH } from './loader';
export const ROCKETBOX_CHARACTERS = ['female-adult-01', 'male-adult-01', 'medical-female-01', 'police-male-01'] as const;
export type RocketboxId = (typeof ROCKETBOX_CHARACTERS)[number];
