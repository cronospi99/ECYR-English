/**
 * Border Hop, modo libre: 20 rutas listas para elegir o sacar al azar. Ninguna es corta (5 o más países
 * en medio por la ruta óptima), para que en cada país haya tiempo de conversar con la clase.
 * "medium" = 5–7 países en medio; "long" = 8 o más. scripts/test-border-hop.mjs revisa que se cumpla.
 */
import { COUNTRIES } from './countries';

export type RouteSize = 'medium' | 'long';
export interface PresetRoute { start: string; end: string; size: RouteSize }

/** Mínimo de países en medio para una ruta precargada. */
export const PRESET_MIN_BETWEEN = 5;
/** Desde aquí una ruta cuenta como larga. */
export const LONG_FROM = 8;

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
  ['Mexico', 'South Korea', 'long'],
  ['Cuba', 'India', 'long'],
  ['United States', 'Egypt', 'long'],
  ['United Kingdom', 'New Zealand', 'long'],
  ['China', 'Senegal', 'long'],
  ['Norway', 'South Africa', 'long'],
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
