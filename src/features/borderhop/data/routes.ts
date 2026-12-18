/**
 * Border Hop, modo libre: rutas listas para elegir o sacar al azar. Ninguna es corta (5 o más países
 * en medio por la ruta óptima), para que en cada país haya tiempo de conversar con la clase.
 * "medium" = 5–7 países en medio; "long" = 8–11; "xlong" = 12 o más. scripts/test-border-hop.mjs revisa que se cumpla.
 */
import { COUNTRIES, type Continent } from './countries';

export type RouteSize = 'medium' | 'long' | 'xlong';
export interface PresetRoute { start: string; end: string; size: RouteSize }

/** Mínimo de países en medio para una ruta precargada. */
export const PRESET_MIN_BETWEEN = 5;
/** Desde aquí una ruta cuenta como larga. */
export const LONG_FROM = 8;
/** Desde aquí una ruta cuenta como larguísima. */
export const XLONG_FROM = 12;

/** Continentes habitados, en el orden en que se muestran. */
export const CONTINENTS: readonly { code: Continent; en: string; es: string; icon: string }[] = [
  { code: 'NA', en: 'North America', es: 'Norteamérica', icon: '🌎' },
  { code: 'SA', en: 'South America', es: 'Sudamérica', icon: '🦙' },
  { code: 'EU', en: 'Europe', es: 'Europa', icon: '🏰' },
  { code: 'AF', en: 'Africa', es: 'África', icon: '🌍' },
  { code: 'AS', en: 'Asia', es: 'Asia', icon: '🌏' },
  { code: 'OC', en: 'Oceania', es: 'Oceanía', icon: '🦘' },
];

const NAMED: [from: string, to: string, size: RouteSize][] = [
  ['Mexico', 'Chile', 'medium'],
  ['Guatemala', 'Uruguay', 'medium'],
  ['Canada', 'Colombia', 'medium'],
  ['Portugal', 'China', 'medium'],
  ['Spain', 'India', 'medium'],
  ['Morocco', 'Japan', 'medium'],
  ['Germany', 'Saudi Arabia', 'medium'],
  ['Italy', 'Thailand', 'medium'],
  ['Egypt', 'Vietnam', 'medium'],
  ['Mauritania', 'South Africa', 'medium'],
  ['Colombia', 'Kenya', 'long'],
  ['Colombia', 'Australia', 'long'],
  ['Peru', 'Saudi Arabia', 'long'],
  ['Argentina', 'Indonesia', 'long'],
  ['Mexico', 'South Korea', 'xlong'],
  ['Cuba', 'India', 'xlong'],
  ['United States', 'Egypt', 'xlong'],
  ['United Kingdom', 'New Zealand', 'long'],
  ['China', 'Senegal', 'long'],
  ['Norway', 'South Africa', 'long'],
  // larguísimas (12 o más en medio)
  ['Lesotho', 'New Zealand', 'xlong'],
  ['South Africa', 'New Zealand', 'xlong'],
  ['Namibia', 'New Zealand', 'xlong'],
  ['Madagascar', 'Papua New Guinea', 'xlong'],
  ['Guatemala', 'Madagascar', 'xlong'],
  ['Haiti', 'Eswatini', 'xlong'],
  ['Belize', 'Lesotho', 'xlong'],
  ['Dominican Republic', 'Madagascar', 'xlong'],
  ['Jamaica', 'South Africa', 'xlong'],
  ['Cuba', 'Madagascar', 'xlong'],
  ['United States', 'Lesotho', 'xlong'],
  ['Canada', 'South Africa', 'xlong'],
  ['Costa Rica', 'Mozambique', 'xlong'],
  ['Brunei', 'South Africa', 'xlong'],
  ['Indonesia', 'Lesotho', 'xlong'],
  ['Thailand', 'Lesotho', 'xlong'],
  ['South Korea', 'South Africa', 'xlong'],
  ['Philippines', 'Namibia', 'xlong'],
  ['Australia', 'South Africa', 'xlong'],
  ['Australia', 'Guatemala', 'xlong'],
  ['New Zealand', 'Mexico', 'xlong'],
  ['New Zealand', 'Cuba', 'xlong'],
  ['Norway', 'Lesotho', 'xlong'],
  ['Sweden', 'Eswatini', 'xlong'],
  ['Ukraine', 'Lesotho', 'xlong'],
  ['Ecuador', 'Madagascar', 'xlong'],
  ['Chile', 'Eswatini', 'xlong'],
  // largas nuevas
  ['Russia', 'South Africa', 'long'],
  ['Portugal', 'New Zealand', 'long'],
  ['Ireland', 'South Africa', 'long'],
  ['Finland', 'South Africa', 'long'],
  ['Japan', 'South Africa', 'long'],
  ['Chile', 'South Africa', 'long'],
  ['Bolivia', 'Madagascar', 'long'],
  ['Panama', 'Malawi', 'long'],
  ['Mexico', 'Papua New Guinea', 'xlong'],
  ['Australia', 'Mexico', 'xlong'],
  ['New Zealand', 'Brazil', 'long'],
  ['Australia', 'Peru', 'long'],
  // medias nuevas
  ['Japan', 'Chile', 'medium'],
  ['India', 'Chile', 'medium'],
  ['Egypt', 'Chile', 'medium'],
];

const CODE = new Map(COUNTRIES.map((c) => [c.name, c.code]));
const code = (name: string) => {
  const c = CODE.get(name);
  if (!c) throw new Error(`Border Hop routes: unknown country "${name}"`);
  return c;
};

export const PRESET_ROUTES: readonly PresetRoute[] = NAMED.map(([a, b, size]) => ({ start: code(a), end: code(b), size }));

/** Una ruta precargada al azar, distinta de la actual si se puede. */
export function randomPreset(current?: { start: string; end: string } | null, rnd: () => number = Math.random): PresetRoute {
  const pool = PRESET_ROUTES.filter((r) => !current || r.start !== current.start || r.end !== current.end);
  return pool[Math.floor(rnd() * pool.length)]!;
}
