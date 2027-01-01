/* Where the menu pictures live. `vault-*` are stills of the 3D hatch, shown until it is ready. */
export type ArtName = 'vault-wide' | 'vault-tall' | 'marble' | 'copper';
export const art = (name: ArtName) => new URL(`${import.meta.env.BASE_URL}images/conditionals/${name}.webp`, document.baseURI).href; // absolute: also used from CSS variables
