/* Where the menu pictures live. The stand-alone file injects them as data URIs. */
export type ArtName = 'menu-wide' | 'menu-tall' | 'door' | 'wheel' | 'bolt-l' | 'bolt-r' | 'beyond' | 'marble' | 'copper';
export const art = (name: ArtName) =>
  (window as { __CND_ART__?: Partial<Record<ArtName, string>> }).__CND_ART__?.[name] ?? new URL(`${import.meta.env.BASE_URL}images/conditionals/${name}.webp`, document.baseURI).href; // absolute: also used from CSS variables
