/* Covers of the cases, taken from the real scene: scripts/shot-conditionals-sequence.mjs. */
export const picture = (id: string) => new URL(`${import.meta.env.BASE_URL}images/conditionals/sequence/${id}.webp`, document.baseURI).href;
