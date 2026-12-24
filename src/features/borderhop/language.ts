/**
 * Border Hop — capa de inglés: modales (can / should / must), vocabulario de clima y de comida e intensifiers.
 * Cada país tiene un clima (CLIMATES) y un plato típico (data/countryLang.ts); de ahí salen los retos de cada turno.
 * Los retos son de dos tipos: 'choice' (3 opciones, el profe toca la que dice el estudiante) y 'say' (respuesta
 * libre en voz alta, con un ejemplo que se muestra al final y el profe marca ✓ / ✗).
 */
import type { GlyphName } from '@/components/icons';
import { COUNTRY_LANG } from './data/countryLang';

export type Focus = 'modals' | 'weather' | 'food' | 'intensifiers';
export const FOCI: readonly Focus[] = ['modals', 'weather', 'food', 'intensifiers'];
export const FOCUS_LABEL: Record<Focus, { en: string; es: string; emoji: string }> = {
  modals: { en: 'Can · Should · Must', es: 'Can · Should · Must', emoji: '🧭' },
  weather: { en: 'Weather', es: 'Clima', emoji: '⛅' },
  food: { en: 'Food', es: 'Comida', emoji: '🍲' },
  intensifiers: { en: 'Intensifiers', es: 'Intensificadores', emoji: '💥' },
};
/** Interface icon for each topic (toggles and challenge tags); the emoji above stays as a text fallback. */
export const FOCUS_ICON: Record<Focus, GlyphName> = { modals: 'compass', weather: 'sun', food: 'apple', intensifiers: 'burst' };

export type Climate = 'TR' | 'SV' | 'DS' | 'MD' | 'TM' | 'HS' | 'CN' | 'SB' | 'PL' | 'HL';
export type FoodKind =
  | 'a rice dish' | 'a pastry' | 'a soup' | 'a stew' | 'a meat dish' | 'a vegetable dish' | 'a fish dish' | 'a pancake'
  | 'a dessert' | 'a corn dish' | 'a salad' | 'a porridge' | 'a bean dish' | 'a potato dish' | 'a side dish' | 'a cheese'
  | 'a sandwich' | 'a bread' | 'a snack' | 'a pasta dish' | 'a noodle dish' | 'a dip' | 'a dumpling' | 'a cookie'
  | 'a cake' | 'a cheese dish' | 'a bread dish' | 'a grain dish';

export const KIND_ES: Record<FoodKind, string> = {
  'a rice dish': 'un plato de arroz', 'a pastry': 'una masa horneada o frita (como una empanada)', 'a soup': 'una sopa', 'a stew': 'un guiso',
  'a meat dish': 'un plato de carne', 'a vegetable dish': 'un plato de verduras', 'a fish dish': 'un plato de pescado', 'a pancake': 'una especie de panqueque o tortita',
  'a dessert': 'un postre', 'a corn dish': 'un plato de maíz', 'a salad': 'una ensalada', 'a porridge': 'una especie de mazamorra o papilla espesa',
  'a bean dish': 'un plato de fríjoles o leguminosas', 'a potato dish': 'un plato de papa', 'a side dish': 'un acompañamiento', 'a cheese': 'un queso',
  'a sandwich': 'un sándwich', 'a bread': 'un pan', 'a snack': 'un pasabocas o comida callejera', 'a pasta dish': 'un plato de pasta',
  'a noodle dish': 'un plato de fideos', 'a dip': 'una salsa para untar', 'a dumpling': 'una especie de empanadita o bola de masa rellena', 'a cookie': 'una galleta',
  'a cake': 'un pastel o torta', 'a cheese dish': 'un plato de queso', 'a bread dish': 'un plato hecho con pan', 'a grain dish': 'un plato de granos',
};

interface ClimateInfo {
  label: string; es: string;
  /** frases con ___ ; {c} = país */
  must: string; can: string; too: string;
  /** ejemplo para describir el clima con un intensifier */
  say: string;
}

export const CLIMATES: Record<Climate, ClimateInfo> = {
  TR: { label: 'Hot and humid, with a lot of rain', es: 'Caluroso y húmedo, con mucha lluvia',
    must: "It's very hot and humid in {c}, so you ___ drink a lot of water.", can: 'Good news! In {c} you ___ swim in warm water.',
    too: "At midday it's ___ hot to play football in the sun.", say: "It's really hot and humid in {c}." },
  SV: { label: 'Hot and sunny, with a dry season and a rainy season', es: 'Caluroso y soleado, con temporada seca y temporada de lluvias',
    must: 'The sun is very strong in {c}, so you ___ use sunscreen.', can: 'Good news! In {c} you ___ enjoy sunny days most of the year.',
    too: "At midday it's ___ hot to walk far in the sun.", say: "It's very sunny and hot in {c}." },
  DS: { label: 'Hot and dry, with very little rain', es: 'Caluroso y seco, casi sin lluvia',
    must: "It's extremely hot and dry in {c}, so you ___ drink a lot of water.", can: 'Good news! In {c} you ___ see the desert.',
    too: "In summer it's ___ hot to walk outside at midday.", say: "It's extremely hot and dry in {c} in summer." },
  MD: { label: 'Hot, dry summers and mild, rainy winters', es: 'Veranos calurosos y secos, inviernos suaves y lluviosos',
    must: 'The summer sun is very strong in {c}, so you ___ use sunscreen.', can: 'Good news! In {c} you ___ swim in the sea in summer.',
    too: "In winter the sea is ___ cold to swim in.", say: "It's really hot and sunny in {c} in summer." },
  TM: { label: 'Mild and cloudy, with rain all year', es: 'Templado y nublado, con lluvia todo el año',
    must: 'It rains a lot in {c}, so you ___ pack a raincoat.', can: 'Good news! In {c} you ___ walk in big green parks.',
    too: "In winter the sea is ___ cold to swim in.", say: "It's very cloudy and rainy in {c}." },
  HS: { label: 'Hot, humid summers and cool winters', es: 'Veranos calurosos y húmedos, inviernos frescos',
    must: 'Summer is very hot and humid in {c}, so you ___ drink a lot of water.', can: 'Good news! In {c} you ___ enjoy warm summer nights outside.',
    too: "In summer it's ___ humid to run at midday.", say: "It's really hot and humid in {c} in summer." },
  CN: { label: 'Warm summers and very cold, snowy winters', es: 'Veranos templados e inviernos muy fríos y con nieve',
    must: 'Winter is very cold in {c}, so you ___ wear a warm coat.', can: 'Good news! In {c} you ___ go ice skating in winter.',
    too: "In winter it's ___ cold to swim in the lakes.", say: "It's extremely cold and snowy in {c} in winter." },
  SB: { label: 'Cold, windy and wet, with long winters', es: 'Frío, con viento y lluvia, e inviernos largos',
    must: "It's cold and windy in {c}, so you ___ wear a warm, waterproof jacket.", can: 'Good news! In {c} you ___ see the northern lights in winter.',
    too: "It's ___ cold to swim in the sea most of the year.", say: "It's really windy and cold in {c}." },
  PL: { label: 'Extremely cold, with lots of snow and ice', es: 'Extremadamente frío, con mucha nieve y hielo',
    must: "It's extremely cold in {c} in winter, so you ___ wear very warm clothes.", can: 'Good news! In {c} you ___ see the northern lights in winter.',
    too: "It's ___ cold to swim in the sea most of the year.", say: "It's extremely cold and snowy in {c} in winter." },
  HL: { label: 'Cool in the mountains, with cold nights', es: 'Fresco en las montañas, con noches frías',
    must: 'Nights are cold in the mountains of {c}, so you ___ take a warm jacket.', can: 'Good news! In {c} you ___ hike in the mountains.',
    too: "At night it's ___ cold to sleep outside without a blanket.", say: "It's quite cool in the mountains of {c}, and the nights are really cold." },
};

/** Platos que en inglés van en plural ("Momos are…"). */
const PLURAL = new Set([
  'waffles', 'salteñas', 'empanadas', 'pupusas', 'croissants', 'pretzels', 'baleadas', 'tacos', 'momos', 'stroopwafels', 'pierogi',
  'pelmeni', 'sarmale', 'cepelinai', 'cevapi', 'draniki', 'brochettes', 'hoppers', 'Swedish meatballs', 'hamburgers', 'arepas',
  'Karelian pies', 'pastéis de nata', 'luqaimat', 'bryndzové halušky', 'beans with plantains', 'grey peas with bacon', 'cassava leaves', 'buuz',
]);

export interface CountryLang { climate: Climate; dish: string; kind: FoodKind; adj: string; plural: boolean }
export function countryLang(code: string): CountryLang | null {
  const r = COUNTRY_LANG[code];
  return r ? { climate: r[0], dish: r[1], kind: r[2], adj: r[3], plural: PLURAL.has(r[1]) } : null;
}

export interface Challenge {
  id: string;
  focus: Focus[];
  kind: 'choice' | 'say';
  /** instrucción corta encima de la frase */
  label: string;
  prompt: string;
  options?: string[];
  answer?: string;
  /** respuesta modelo (say) o frase completa (choice) */
  example: string;
  /** explicación corta en español */
  tip: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (s: string, c: string) => s.replace(/\{c\}/g, c);
function shuffle<T>(a: T[], rnd: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; }
  return b;
}
const MODALS = ['can', 'should', 'must'];

/** Familias de comida: las opciones falsas salen de familias distintas para que no haya dos respuestas posibles
 * (por ejemplo, "a soup" y "a potato dish" para el ajiaco). Solo se usan como distractores tipos muy claros. */
const FOOD_GROUP: Record<FoodKind, string> = {
  'a soup': 'soup', 'a stew': 'soup', 'a porridge': 'soup',
  'a dessert': 'sweet', 'a cake': 'sweet', 'a cookie': 'sweet',
  'a pastry': 'dough', 'a bread': 'dough', 'a bread dish': 'dough', 'a sandwich': 'dough', 'a dumpling': 'dough', 'a pancake': 'dough', 'a snack': 'dough',
  'a rice dish': 'starch', 'a pasta dish': 'starch', 'a noodle dish': 'starch', 'a grain dish': 'starch', 'a corn dish': 'starch', 'a potato dish': 'starch',
  'a meat dish': 'protein', 'a fish dish': 'protein', 'a bean dish': 'protein',
  'a vegetable dish': 'veg', 'a salad': 'veg', 'a side dish': 'veg',
  'a cheese': 'dairy', 'a cheese dish': 'dairy', 'a dip': 'dip',
};
/** Climas parecidos (p. ej. Japón y Colombia) nunca salen juntos como opciones. */
const CLIMATE_GROUP: Record<Climate, string> = { TR: 'hot', SV: 'hot', HS: 'hot', DS: 'dry', MD: 'dry', TM: 'mild', HL: 'mild', CN: 'cold', SB: 'cold', PL: 'cold' };
const SAFE_FOOD: FoodKind[] = ['a dessert', 'a sandwich', 'a salad', 'a cookie', 'a cheese', 'a soup', 'a noodle dish', 'a bread'];
function foodDistractors(kind: FoodKind, rnd: () => number): FoodKind[] {
  const out: FoodKind[] = [];
  const used = new Set([FOOD_GROUP[kind]]);
  for (const k of shuffle(SAFE_FOOD, rnd)) {
    if (used.has(FOOD_GROUP[k])) continue;
    out.push(k); used.add(FOOD_GROUP[k]);
    if (out.length === 2) break;
  }
  return out;
}

type Gen = (name: string, L: CountryLang, rnd: () => number) => Challenge;

const GENS: Gen[] = [
  // must: obligación / necesidad por el clima
  (c, L, rnd) => {
    const s = fill(CLIMATES[L.climate].must, c);
    return { id: 'must', focus: ['modals', 'weather'], kind: 'choice', label: 'Choose the best modal', prompt: s, options: shuffle(MODALS, rnd), answer: 'must', example: s.replace('___', 'must'),
      tip: 'Must = es necesario, una obligación fuerte. Aquí no es solo un consejo: sin eso lo pasas mal.' };
  },
  // should: consejo sobre la comida
  (c, L, rnd) => {
    const s = `My advice for visitors to ${c}: you ___ try ${L.dish}!`;
    return { id: 'should', focus: ['modals', 'food'], kind: 'choice', label: 'Choose the best modal', prompt: s, options: shuffle(MODALS, rnd), answer: 'should', example: s.replace('___', 'should'),
      tip: 'Should = un consejo o una recomendación ("deberías"). "My advice" es la pista.' };
  },
  // can: posibilidad
  (c, L, rnd) => {
    const s = fill(CLIMATES[L.climate].can, c);
    return { id: 'can', focus: ['modals', 'weather'], kind: 'choice', label: 'Choose the best modal', prompt: s, options: shuffle(MODALS, rnd), answer: 'can', example: s.replace('___', 'can'),
      tip: 'Can = es posible, se puede. No es obligación (must) ni consejo (should).' };
  },
  // too + adj + to
  (c, L, rnd) => {
    const s = `${cap(c)}: ${fill(CLIMATES[L.climate].too, c)}`;
    return { id: 'too', focus: ['intensifiers', 'weather'], kind: 'choice', label: 'Choose the right word', prompt: s, options: shuffle(['too', 'very', 'really'], rnd), answer: 'too', example: s.replace('___', 'too'),
      tip: 'Too + adjetivo + to… = demasiado, tanto que no se puede. Very y really solo dan fuerza, no dicen que sea imposible.' };
  },
  // really + adj (positivo)
  (c, L, rnd) => {
    const s = `${cap(L.dish)} from ${c} ${L.plural ? 'are' : 'is'} ___ ${L.adj}. Everybody loves ${L.plural ? 'them' : 'it'}!`;
    return { id: 'really', focus: ['intensifiers', 'food'], kind: 'choice', label: 'Choose the right word', prompt: s, options: shuffle(['really', 'too', 'enough'], rnd), answer: 'really', example: s.replace('___', 'really'),
      tip: 'Really / very / so dan fuerza a un adjetivo. Too suena a problema ("demasiado") y enough va después del adjetivo.' };
  },
  // tipo de comida
  (c, L, rnd) => {
    const opts = shuffle([L.kind, ...foodDistractors(L.kind, rnd)], rnd);
    return { id: 'food', focus: ['food'], kind: 'choice', label: 'Food vocabulary', prompt: `${cap(L.dish)} ${L.plural ? 'are a famous food' : 'is a famous food'} from ${c}. What kind of food ${L.plural ? 'are they' : 'is it'}?`,
      options: opts, answer: L.kind, example: `${cap(L.dish)} ${L.plural ? 'are' : 'is'} ${L.plural ? `a kind of ${L.kind.replace(/^a /, '')}` : L.kind}.`,
      tip: `${cap(L.kind)} = ${KIND_ES[L.kind]}.` };
  },
  // clima típico
  (c, L, rnd) => {
    const me = CLIMATES[L.climate];
    const used = new Set([CLIMATE_GROUP[L.climate]]);
    const others: string[] = [];
    for (const k of shuffle(Object.keys(CLIMATES) as Climate[], rnd)) {
      if (used.has(CLIMATE_GROUP[k]) || others.length === 2) continue;
      others.push(CLIMATES[k].label); used.add(CLIMATE_GROUP[k]);
    }
    return { id: 'weather', focus: ['weather'], kind: 'choice', label: 'Weather vocabulary', prompt: `What's the weather usually like in ${c}?`,
      options: shuffle([me.label, ...others], rnd), answer: me.label, example: `The weather in ${c}: ${me.label.charAt(0).toLowerCase() + me.label.slice(1)}.`,
      tip: `${me.label} = ${me.es}.` };
  },
  // en voz alta: consejo con should / must
  (c, L) => ({ id: 'say-advice', focus: ['modals', 'food'], kind: 'say', label: 'Say it out loud', prompt: `Give a tourist in ${c} one piece of advice. Use should or must.`,
    example: `You should try ${L.dish}. ${L.plural ? "They're" : "It's"} really ${L.adj}! And you must ${CLIMATES[L.climate].must.split('so you ___ ')[1] ?? 'be careful.'}`,
    tip: 'Should para consejos, must para lo que es necesario.' }),
  // en voz alta: describir el clima con un intensifier
  (c, L) => ({ id: 'say-weather', focus: ['weather', 'intensifiers'], kind: 'say', label: 'Say it out loud', prompt: `Describe the weather in ${c}. Use very, really, so or extremely.`,
    example: fill(CLIMATES[L.climate].say, c), tip: 'Intensifier + adjetivo: very hot, really cold, so windy, extremely dry.' }),
  // en voz alta: qué se puede hacer
  (c, L) => ({ id: 'say-can', focus: ['modals', 'weather'], kind: 'say', label: 'Say it out loud', prompt: `What can you do in ${c}? Make a sentence with can.`,
    example: fill(CLIMATES[L.climate].can, c).replace('Good news! ', '').replace('___', 'can'), tip: 'Can + verbo en forma base: you can swim, you can hike (sin "to").' }),
];

/** Un reto para el país, de los temas activos; evita repetir el último tipo. */
export function makeChallenge(name: string, code: string, foci: readonly Focus[], rnd: () => number = Math.random, lastId?: string): Challenge | null {
  const L = countryLang(code);
  if (!L || foci.length === 0) return null;
  const all = GENS.map((g) => g(name, L, rnd));
  let pool = all.filter((ch) => ch.focus.some((f) => foci.includes(f)));
  if (pool.length > 1 && lastId) pool = pool.filter((ch) => ch.id !== lastId);
  if (!pool.length) return null;
  return pool[Math.floor(rnd() * pool.length)]!;
}

/** Todos los retos posibles de un país (para pruebas). */
export function allChallenges(name: string, code: string, rnd: () => number = Math.random): Challenge[] {
  const L = countryLang(code);
  return L ? GENS.map((g) => g(name, L, rnd)) : [];
}
