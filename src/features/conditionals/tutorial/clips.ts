/* The clips of the tutorial: real pictures of the game, filmed from its own scene by
   scripts/film-conditionals-tutorial.mjs. Each one exists as webm, mp4 and a first picture. */
export const SECONDS = { river: 6, gate: 8, lost: 7.5, crew: 4, fire: 3.5, board: 6, cross: 5, imagine: 4, rewind: 4, win: 6 } as const;
export type ClipName = keyof typeof SECONDS;
export const CLIPS = Object.keys(SECONDS) as ClipName[];
export const LOOPS: readonly ClipName[] = ['river', 'crew', 'imagine'];

const files = import.meta.glob<string>('./film/*.{webm,mp4,webp}', { eager: true, query: '?url', import: 'default' });
export const clipUrl = (name: ClipName, ext: 'webm' | 'mp4' | 'webp'): string | undefined => files[`./film/${name}.${ext}`];
