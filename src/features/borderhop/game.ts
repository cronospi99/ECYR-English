/**
 * Border Hop — reglas del juego (puras, probadas en scripts/test-border-hop.mjs).
 *
 * Hay un país de salida y uno de llegada. El estudiante escribe países en inglés para unirlos.
 * - Verde: el país está unido a la ruta y queda en una ruta óptima (la más corta posible).
 * - Amarillo: está unido a la ruta, pero no en una ruta óptima.
 * - Gris: todavía no se une a la ruta (ni por el lado de la salida ni por el de la llegada).
 *   Si más adelante otro país lo une, pasa a verde o amarillo.
 * Se gana cuando la salida y la llegada quedan unidas. Hay un número máximo de intentos.
 *
 * Ruta óptima = vía continental: primero la que cruza el mar menos veces (cero si hay camino por tierra) y,
 * entre esas, la de menos países. Los cruces por mar (islas, Groenlandia…) se pueden usar para conectar,
 * pero un país al que solo se llega con un atajo por mar queda amarillo, no verde.
 */
import { isSeaLink, type World } from './graph';

export type Mark = 'start' | 'end' | 'green' | 'yellow' | 'gray';
/** 'free' = modo libre: el profesor elige la salida y la llegada, y no hay límite de intentos. */
export type Level = 'easy' | 'normal' | 'hard' | 'free';
export type FixedLevel = Exclude<Level, 'free'>;

/** Países que hay entre la salida y la llegada en la ruta óptima, y cuántos intentos de más se dan. */
export const LEVEL_RULES: Record<FixedLevel, { min: number; max: number; extra: number }> = {
  easy: { min: 1, max: 2, extra: 3 },
  normal: { min: 3, max: 4, extra: 4 },
  hard: { min: 5, max: 7, extra: 5 },
};

export interface Puzzle {
  start: string;
  end: string;
  level: Level;
  /** Pasos (fronteras) de la ruta óptima. */
  dist: number;
  /** Países intermedios de la ruta óptima (= dist − 1). */
  optimal: number;
  /** Cruces por mar que la ruta óptima no puede evitar (0 si se llega por tierra). */
  seaHops: number;
  /** Infinity en modo libre: la partida termina solo al llegar o al rendirse. */
  maxGuesses: number;
  /** Costo de la ruta óptima (ver routeCosts): cruces por mar × SEA_COST + pasos. */
  cost: number;
  cStart: Map<string, number>;
  cEnd: Map<string, number>;
}

/** Un cruce por mar pesa más que cualquier rodeo por tierra (el mapa tiene menos de 200 países). */
export const SEA_COST = 1000;
const stepCost = (world: World, a: string, b: string) => (isSeaLink(world, a, b) ? SEA_COST + 1 : 1);

/**
 * Costo de la mejor ruta (vía continental) desde `from` a cada país: cruces por mar × SEA_COST + pasos.
 * Con `allowed`, solo pasa por esos países. Dijkstra simple: son menos de 200 países.
 */
export function routeCosts(world: World, from: string | Iterable<string>, allowed?: Set<string>): Map<string, number> {
  return dijkstra(world, from, allowed).cost;
}

function dijkstra(world: World, from: string | Iterable<string>, allowed?: Set<string>, to?: string) {
  const cost = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const done = new Set<string>();
  for (const s of typeof from === 'string' ? [from] : from) { cost.set(s, 0); prev.set(s, null); }
  for (;;) {
    let x: string | null = null, cx = Infinity;
    for (const [c, v] of cost) if (!done.has(c) && v < cx) { cx = v; x = c; }
    if (x === null || x === to) break;
    done.add(x);
    for (const y of world.adj.get(x) ?? []) {
      if (done.has(y) || (allowed && !allowed.has(y))) continue;
      const cy = cx + stepCost(world, x, y);
      if (cy < (cost.get(y) ?? Infinity)) { cost.set(y, cy); prev.set(y, x); }
    }
  }
  return { cost, prev };
}

/** La mejor ruta (vía continental) de `from` (uno o varios países) a `to`, o null. Con `allowed`, solo por esos países. */
export function bestPath(world: World, from: string | Iterable<string>, to: string, allowed?: Set<string>): string[] | null {
  const { cost, prev } = dijkstra(world, from, allowed, to);
  if (!cost.has(to)) return null;
  const path: string[] = [];
  for (let c: string | null = to; c !== null; c = prev.get(c) ?? null) path.unshift(c);
  return path;
}

/** Países en medio por la ruta óptima entre dos países, o null si no se conectan. */
export function bestBetween(world: World, a: string, b: string): number | null {
  const c = routeCosts(world, a).get(b);
  return c == null ? null : Math.max(0, (c % SEA_COST) - 1);
}

export function bfs(adj: Map<string, Set<string>>, from: string | Iterable<string>, allowed?: Set<string>): Map<string, number> {
  const d = new Map<string, number>();
  const queue: string[] = [];
  for (const s of typeof from === 'string' ? [from] : from) { d.set(s, 0); queue.push(s); }
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i], dx = d.get(x)!;
    for (const y of adj.get(x) ?? []) {
      if (d.has(y) || (allowed && !allowed.has(y))) continue;
      d.set(y, dx + 1);
      queue.push(y);
    }
  }
  return d;
}

/** Una ruta más corta de `from` (uno o varios países) a `to`, o null. Con `allowed`, solo por esos países. */
export function shortestPath(adj: Map<string, Set<string>>, from: string | Iterable<string>, to: string, allowed?: Set<string>): string[] | null {
  const prev = new Map<string, string | null>();
  const queue: string[] = [];
  for (const s of typeof from === 'string' ? [from] : from) { prev.set(s, null); queue.push(s); }
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i];
    if (x === to) break;
    for (const y of adj.get(x) ?? []) {
      if (prev.has(y) || (allowed && !allowed.has(y))) continue;
      prev.set(y, x);
      queue.push(y);
    }
  }
  if (!prev.has(to)) return null;
  const path: string[] = [];
  for (let c: string | null = to; c !== null; c = prev.get(c) ?? null) path.unshift(c);
  return path;
}

export function makePuzzle(world: World, start: string, end: string, level: Level = 'normal'): Puzzle {
  const cStart = routeCosts(world, start), cEnd = routeCosts(world, end);
  const cost = cStart.get(end);
  if (cost == null) throw new Error(`Border Hop: ${start} and ${end} are not connected`);
  if (start === end) throw new Error('Border Hop: start and end are the same country');
  const dist = cost % SEA_COST, seaHops = Math.floor(cost / SEA_COST);
  const optimal = Math.max(0, dist - 1);
  const maxGuesses = level === 'free' ? Infinity : optimal + LEVEL_RULES[level].extra;
  return { start, end, level, dist, optimal, seaHops, maxGuesses, cost, cStart, cEnd };
}

/** Partida del modo libre (sin límite de intentos). */
export const isFree = (p: Puzzle) => p.level === 'free';

export function newPuzzle(world: World, level: FixedLevel, rnd: () => number = Math.random): Puzzle {
  const { min, max } = LEVEL_RULES[level];
  const codes = [...world.countries.keys()];
  for (let tries = 0; tries < 400; tries++) {
    const start = codes[Math.floor(rnd() * codes.length)];
    // routes of the fixed levels go all the way by land: no sea crossing at all
    const d = routeCosts(world, start);
    const ends = [...d].filter(([, n]) => n < SEA_COST && n - 1 >= min && n - 1 <= max).map(([c]) => c);
    if (ends.length) return makePuzzle(world, start, ends[Math.floor(rnd() * ends.length)], level);
  }
  throw new Error('Border Hop: no puzzle found');
}

export interface Board {
  marks: Map<string, Mark>;
  won: boolean;
  /** Con la partida ganada: la ruta que armó el estudiante (de la salida a la llegada). */
  route: string[] | null;
}

export function evaluate(world: World, p: Puzzle, guesses: readonly string[]): Board {
  const S = new Set([p.start, p.end, ...guesses]);
  const fromStart = bfs(world.adj, p.start, S), fromEnd = bfs(world.adj, p.end, S);
  const marks = new Map<string, Mark>([[p.start, 'start'], [p.end, 'end']]);
  for (const g of guesses) {
    if (g === p.start || g === p.end) continue;
    if (!fromStart.has(g) && !fromEnd.has(g)) marks.set(g, 'gray');
    else marks.set(g, isOptimal(p, g) ? 'green' : 'yellow');
  }
  const won = fromStart.has(p.end);
  return { marks, won, route: won ? bestPath(world, p.start, p.end, S) : null };
}

/** ¿Está el país en alguna ruta óptima entre la salida y la llegada? */
export const isOptimal = (p: Puzzle, code: string) => (p.cStart.get(code) ?? Infinity) + (p.cEnd.get(code) ?? Infinity) === p.cost;

/** Una ruta óptima completa (para mostrarla al final). */
export const optimalRoute = (world: World, p: Puzzle) => bestPath(world, p.start, p.end) ?? [p.start, p.end];

/**
 * Pista: el siguiente país de la mejor ruta (vía continental) desde lo que ya está unido a la salida hasta la llegada,
 * sin contar los que el estudiante ya dijo.
 */
export function hint(world: World, p: Puzzle, guesses: readonly string[]): string | null {
  const S = new Set([p.start, p.end, ...guesses]);
  const joined = [...bfs(world.adj, p.start, S).keys()];
  const path = bestPath(world, joined, p.end);
  return path?.find((c) => !S.has(c)) ?? null;
}

/** Puntaje 0–100 y XP de una partida terminada. */
export function result(p: Puzzle, guesses: number, hints: number, won: boolean) {
  if (!won) return { score: 0, xp: 3 };
  const over = Math.max(0, guesses - p.optimal);
  const score = Math.max(40, 100 - over * 10 - hints * 10);
  const bonus = p.level === 'hard' || (p.level === 'free' && p.optimal >= 5) ? 10 : p.level === 'normal' || p.level === 'free' ? 5 : 0;
  const xp = Math.max(5, 10 + bonus + (over === 0 && hints === 0 ? 10 : 0) - hints * 2);
  return { score, xp };
}

// ------------------------------------------------------------------------------------- answers

export const normalize = (s: string) =>
  s
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[.'’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '');

export type Answer =
  | { kind: 'country'; code: string; /** Escrito con un error pequeño de ortografía. */ fixed: boolean }
  | { kind: 'spanish'; code: string }
  | { kind: 'unknown' };

/**
 * Formas de responder. Hoy solo el nombre del país en inglés; aquí se puede agregar una capa de gramática
 * (p. ej. una frase completa como "I travel to Peru") sin tocar el resto del juego.
 */
export interface AnswerMode {
  id: string;
  parse(world: World, text: string): Answer;
}

export const NAME_MODE: AnswerMode = { id: 'name', parse: (world, text) => findCountry(world, text) };

const indexCache = new WeakMap<World, { en: Map<string, string>; es: Map<string, string> }>();
function indexOf(world: World) {
  let ix = indexCache.get(world);
  if (!ix) {
    const en = new Map<string, string>(), es = new Map<string, string>();
    for (const c of world.countries.values()) {
      for (const n of [c.name, ...c.aliases]) en.set(normalize(n), c.code);
      es.set(normalize(c.es), c.code);
    }
    ix = { en, es };
    indexCache.set(world, ix);
  }
  return ix;
}

export function findCountry(world: World, text: string): Answer {
  const q = normalize(text);
  if (!q) return { kind: 'unknown' };
  const { en, es } = indexOf(world);
  const exact = en.get(q);
  if (exact) return { kind: 'country', code: exact, fixed: false };
  const spanish = es.get(q);
  if (spanish) return { kind: 'spanish', code: spanish };
  // one typo for 5+ letters, two for long names
  const allowed = q.length >= 10 ? 2 : q.length >= 5 ? 1 : 0;
  if (allowed) {
    let best: string | null = null, bestD = allowed + 1;
    for (const [name, code] of en) {
      if (Math.abs(name.length - q.length) > allowed) continue;
      const d = levenshtein(q, name, allowed);
      if (d < bestD) { bestD = d; best = code; }
    }
    if (best) return { kind: 'country', code: best, fixed: true };
  }
  return { kind: 'unknown' };
}

/** Nombres en inglés que empiezan (o, si no hay, contienen) lo que va escrito. */
export function suggest(world: World, text: string, limit = 5): string[] {
  const q = normalize(text);
  if (q.length < 2) return [];
  const all = [...world.countries.values()];
  const starts = all.filter((c) => normalize(c.name).startsWith(q) || c.aliases.some((a) => normalize(a).startsWith(q)));
  const pool = starts.length ? starts : all.filter((c) => normalize(c.name).includes(q));
  return pool.sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit).map((c) => c.code);
}

function levenshtein(a: string, b: string, cap: number): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > cap) return cap + 1;
    prev = cur;
  }
  return prev[b.length];
}
