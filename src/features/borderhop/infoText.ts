/** Border Hop — textos y vecinos de la ficha de un país (puro: se prueba en scripts/test-border-hop.mjs). */
import { isSeaLink, type World } from './graph';
import type { CountryFacts } from './data/countryInfo';

/** Países que en inglés llevan "the". */
const WITH_THE = new Set(['Central African Republic', 'Dominican Republic', 'Gambia', 'Netherlands', 'Philippines', 'Republic of the Congo', 'United Arab Emirates', 'United Kingdom', 'United States']);
export const withArticle = (name: string) => (WITH_THE.has(name) ? `the ${name}` : name);

/** Frase modelo (A2) para hablar: "People from Peru are Peruvian. They speak Spanish." */
export function modelSentence(name: string, info: CountryFacts): string | null {
  const out: string[] = [];
  const n = info.nationality;
  if (n) out.push(`People from ${withArticle(name)} are ${n === 'New Zealander' ? 'New Zealanders' : n}.`);
  const l = info.languages;
  if (l?.length) {
    const more = info.moreLanguages || l.length > 3;
    out.push(more && l.length > 1 ? `They speak ${l[0]}, ${l[1]} and other languages.` : l.length === 3 ? `They speak ${l[0]}, ${l[1]} and ${l[2]}.` : `They speak ${l.join(' and ')}.`);
  }
  return out.length ? out.join(' ') : null;
}

/** Vecinos por tierra y conexiones por mar del mapa del juego, en orden alfabético. */
export function neighboursOf(world: World, code: string): { land: string[]; sea: string[] } {
  const name = (c: string) => world.countries.get(c)?.name ?? c;
  const all = [...(world.adj.get(code) ?? [])].sort((a, b) => name(a).localeCompare(name(b)));
  return { land: all.filter((c) => !isSeaLink(world, code, c)), sea: all.filter((c) => isSeaLink(world, code, c)) };
}
