/**
 * "Wear Them!" (modo de Find Them!): vestir a un personaje según la estación oyendo/leyendo frases como
 * "She is wearing a brown coat." Todo el vocabulario sale del banco de ropa de ECYR (Foundations ·
 * Clothes, `foundations-clothing.json`): cada prenda enlaza su tarjeta (`clothingId`) y su traducción.
 */
import { mulberry32, type BottomColor, type ClothColor, type Traits, type WearColor, type WearLayer } from './traits';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const SEASONS: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'];
export const SEASON_META: Record<Season, { en: string; es: string; icon: 'snow' | 'flower' | 'sun' | 'tree' }> = {
  winter: { en: 'Winter', es: 'Invierno', icon: 'snow' },
  spring: { en: 'Spring', es: 'Primavera', icon: 'flower' },
  summer: { en: 'Summer', es: 'Verano', icon: 'sun' },
  autumn: { en: 'Autumn', es: 'Otoño', icon: 'tree' },
};

/** Hueco del cuerpo: una prenda por hueco (la nueva sustituye a la anterior). */
export type Slot = 'top' | 'bottoms' | 'outer' | 'feet' | 'neck' | 'head' | 'ears' | 'hands' | 'eyes' | 'carry' | 'acc';

export interface WearItem {
  key: string;
  /** Palabra inglesa (US) tal como está en el banco de ropa; `uk` si difiere. */
  en: string;
  uk?: string;
  es: string;
  /** Sustantivo plural (jeans, gloves): sin artículo. */
  pl?: boolean;
  art?: 'a' | 'an';
  /** Tarjeta fotográfica del banco de ropa (public/visuals/clothing/<id>.webp), si hay una de esa prenda. */
  clothingId?: string;
  slot: Slot;
  layer: WearLayer;
  /** Colores posibles (vacío = la frase no lleva color: "sunglasses", "sandals"). */
  colors: readonly WearColor[];
  /** "is carrying" en vez de "is wearing". */
  carry?: boolean;
  /** Solo para personajes femeninos (vestido, falda). */
  fem?: boolean;
  apply: (t: Traits, c: WearColor | null) => Traits;
  /** Solo se puede poner si encaja con lo que ya lleva (la corbata va sobre camisa, el reloj no va bajo guantes…). */
  fits?: (t: Traits) => boolean;
}

const TOP_C: readonly ClothColor[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black'];
const asCloth = (c: WearColor | null, d: ClothColor = 'blue'): ClothColor => ((TOP_C as readonly string[]).includes(c ?? '') || c === 'white' ? (c as ClothColor) : d);
const asBottom = (c: WearColor | null): BottomColor => (c === 'beige' ? 'khaki' : (['blue', 'black', 'grey', 'brown', 'navy'] as const).find((x) => x === c) ?? 'blue');
const topPatch = (top: Traits['top'], sleeveless = false) => (t: Traits, c: WearColor | null): Traits => ({
  ...t, top, topColor: asCloth(c), sleeveless: sleeveless || undefined,
  ...(top === 'dress' ? { bottoms: 'none' as const, bottomsColor: null } : t.top === 'dress' ? { bottoms: 'trousers' as const, bottomsColor: 'grey' as const } : {}),
});

/**
 * Catálogo. Las palabras del banco de ropa de ECYR enlazan su tarjeta; los accesorios añadidos para Wear Them!
 * (pulsera, corbatín, diadema, mochila) usan el icono 3D de su prenda.
 */
export const ITEMS: Record<string, WearItem> = {
  coat: { key: 'coat', en: 'coat', es: 'abrigo', art: 'a', clothingId: 'winter-05', slot: 'outer', layer: 'outer', colors: ['brown', 'beige', 'black', 'navy', 'grey', 'red'], apply: (t, c) => ({ ...t, outer: 'coat', outerColor: c ?? 'beige' }) },
  downJacket: { key: 'downJacket', en: 'down jacket', uk: 'padded jacket', es: 'chaqueta de plumas', art: 'a', clothingId: 'winter-03', slot: 'outer', layer: 'outer', colors: ['red', 'blue', 'purple', 'black', 'green', 'yellow', 'navy'], apply: (t, c) => ({ ...t, outer: 'puffer', outerColor: c ?? 'red' }) },
  rainJacket: { key: 'rainJacket', en: 'rain jacket', uk: 'raincoat', es: 'impermeable', art: 'a', clothingId: 'spring-03', slot: 'outer', layer: 'outer', colors: ['yellow', 'red', 'green', 'blue', 'navy', 'orange'], apply: (t, c) => ({ ...t, outer: 'raincoat', outerColor: c ?? 'yellow' }) },
  sweater: { key: 'sweater', en: 'sweater', uk: 'jumper', es: 'suéter / saco', art: 'a', clothingId: 'winter-06', slot: 'top', layer: 'top', colors: ['red', 'green', 'blue', 'purple', 'orange', 'yellow', 'pink', 'black'], apply: topPatch('sweater') },
  hoodie: { key: 'hoodie', en: 'hoodie', es: 'buzo con capucha', art: 'a', clothingId: 'winter-07', slot: 'top', layer: 'top', colors: ['red', 'green', 'blue', 'purple', 'orange', 'black', 'pink'], apply: topPatch('hoodie') },
  jacket: { key: 'jacket', en: 'jacket', es: 'chaqueta', art: 'a', clothingId: 'autumn-04', slot: 'top', layer: 'top', colors: ['red', 'green', 'blue', 'black', 'orange', 'yellow'], apply: topPatch('jacket') },
  shirt: { key: 'shirt', en: 'shirt', es: 'camisa de botones', art: 'a', clothingId: 'spring-09', slot: 'top', layer: 'top', colors: ['blue', 'pink', 'green', 'purple', 'yellow', 'red'], apply: topPatch('shirt') },
  tshirt: { key: 'tshirt', en: 'T-shirt', es: 'camiseta', art: 'a', clothingId: 'summer-01', slot: 'top', layer: 'top', colors: ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'], apply: topPatch('tshirt') },
  tankTop: { key: 'tankTop', en: 'tank top', uk: 'vest', es: 'esqueleto / camiseta sin mangas', art: 'a', clothingId: 'summer-02', slot: 'top', layer: 'top', colors: ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black'], apply: topPatch('tshirt', true) },
  dress: { key: 'dress', en: 'dress', es: 'vestido', art: 'a', clothingId: 'spring-12', slot: 'top', layer: 'top', colors: ['red', 'yellow', 'green', 'blue', 'purple', 'pink', 'orange'], fem: true, apply: topPatch('dress') },
  jeans: { key: 'jeans', en: 'jeans', es: 'jean / bluyín', pl: true, clothingId: 'autumn-15', slot: 'bottoms', layer: 'bottoms', colors: ['blue', 'black'], apply: (t, c) => ({ ...t, bottoms: 'jeans', bottomsColor: asBottom(c) }) },
  pants: { key: 'pants', en: 'pants', uk: 'trousers', es: 'pantalón', pl: true, slot: 'bottoms', layer: 'bottoms', colors: ['brown', 'black', 'navy', 'beige'], apply: (t, c) => ({ ...t, bottoms: 'trousers', bottomsColor: asBottom(c) }) },
  shorts: { key: 'shorts', en: 'shorts', es: 'shorts / pantaloneta', pl: true, clothingId: 'summer-10', slot: 'bottoms', layer: 'bottoms', colors: ['blue', 'black', 'beige', 'brown', 'navy'], apply: (t, c) => ({ ...t, bottoms: 'shorts', bottomsColor: asBottom(c) }) },
  skirt: { key: 'skirt', en: 'skirt', es: 'falda', art: 'a', clothingId: 'spring-13', slot: 'bottoms', layer: 'bottoms', colors: ['blue', 'black', 'brown', 'navy', 'beige'], fem: true, apply: (t, c) => ({ ...t, bottoms: 'skirt', bottomsColor: asBottom(c) }) },
  winterBoots: { key: 'winterBoots', en: 'winter boots', uk: 'snow boots', es: 'botas de invierno', pl: true, clothingId: 'winter-23', slot: 'feet', layer: 'shoes', colors: ['brown', 'black', 'beige', 'grey'], apply: (t, c) => ({ ...t, shoes: 'boots', bootsColor: c ?? 'brown', winterBoots: true }) },
  ankleBoots: { key: 'ankleBoots', en: 'ankle boots', es: 'botines', pl: true, clothingId: 'autumn-23', slot: 'feet', layer: 'shoes', colors: ['brown', 'black', 'grey', 'red'], apply: (t, c) => ({ ...t, shoes: 'boots', bootsColor: c ?? 'brown', winterBoots: undefined }) },
  sneakers: { key: 'sneakers', en: 'sneakers', uk: 'trainers', es: 'tenis', pl: true, clothingId: 'spring-23', slot: 'feet', layer: 'shoes', colors: [], apply: (t) => ({ ...t, shoes: 'sneakers', bootsColor: undefined, winterBoots: undefined }) },
  sandals: { key: 'sandals', en: 'sandals', es: 'sandalias', pl: true, clothingId: 'summer-21', slot: 'feet', layer: 'shoes', colors: [], apply: (t) => ({ ...t, shoes: 'sandals', bootsColor: undefined, winterBoots: undefined }) },
  scarf: { key: 'scarf', en: 'scarf', es: 'bufanda', art: 'a', clothingId: 'winter-13', slot: 'neck', layer: 'scarf', colors: ['red', 'green', 'blue', 'purple', 'yellow', 'orange', 'pink'], apply: (t, c) => ({ ...t, accessories: [...t.accessories.filter((a) => a !== 'scarf'), 'scarf'], accessoryColor: asCloth(c, 'red') }) },
  beanie: { key: 'beanie', en: 'beanie', uk: 'beanie hat', es: 'gorro de lana', art: 'a', clothingId: 'winter-12', slot: 'head', layer: 'hat', colors: ['red', 'green', 'blue', 'purple', 'yellow', 'orange', 'pink', 'black'], apply: (t, c) => ({ ...t, hat: 'beanie', hatColor: asCloth(c, 'red'), earmuffs: undefined }) },
  cap: { key: 'cap', en: 'cap', es: 'gorra', art: 'a', clothingId: 'spring-20', slot: 'head', layer: 'hat', colors: ['red', 'green', 'blue', 'black', 'yellow', 'orange'], apply: (t, c) => ({ ...t, hat: 'cap', hatColor: asCloth(c, 'blue'), earmuffs: undefined }) },
  sunHat: { key: 'sunHat', en: 'sun hat', es: 'sombrero para el sol', art: 'a', clothingId: 'summer-18', slot: 'head', layer: 'hat', colors: ['yellow', 'white', 'pink', 'orange'], apply: (t, c) => ({ ...t, hat: 'sunhat', hatColor: asCloth(c, 'yellow'), earmuffs: undefined }) },
  earmuffs: { key: 'earmuffs', en: 'earmuffs', es: 'orejeras', pl: true, clothingId: 'winter-16', slot: 'head', layer: 'ears', colors: ['pink', 'white', 'grey', 'purple', 'red', 'blue'], apply: (t, c) => ({ ...t, hat: 'none', hatColor: null, earmuffs: c ?? 'pink' }) },
  gloves: { key: 'gloves', en: 'gloves', es: 'guantes', pl: true, clothingId: 'winter-14', slot: 'hands', layer: 'hands', colors: ['black', 'brown', 'grey', 'red', 'navy'], apply: (t, c) => ({ ...t, handwear: 'gloves', handwearColor: c ?? 'black' }) },
  mittens: { key: 'mittens', en: 'mittens', es: 'mitones', pl: true, clothingId: 'winter-15', slot: 'hands', layer: 'hands', colors: ['red', 'blue', 'green', 'purple', 'pink', 'yellow', 'white'], apply: (t, c) => ({ ...t, handwear: 'mittens', handwearColor: c ?? 'red' }) },
  sunglasses: { key: 'sunglasses', en: 'sunglasses', es: 'gafas de sol', pl: true, clothingId: 'summer-20', slot: 'eyes', layer: 'glasses', colors: [], apply: (t) => ({ ...t, glasses: 'sun' }) },
  // Accesorios: palabras que ya existen en ECYR (vocabulario visual A1 y banco de vocabulario A1–B1), sin tarjeta fotográfica.
  watch: { key: 'watch', en: 'watch', es: 'reloj de pulsera', art: 'a', slot: 'acc', layer: 'watch', colors: [], apply: (t) => ({ ...t, watch: true, watchColor: t.gender === 'female' ? 'gold' : 'silver' }), fits: (t) => !t.watch && !t.handwear },
  glasses: { key: 'glasses', en: 'glasses', es: 'gafas', pl: true, slot: 'acc', layer: 'glasses', colors: [], apply: (t) => ({ ...t, glasses: t.gender === 'female' ? 'round' : 'square' }), fits: (t) => t.glasses === 'none' },
  necklace: { key: 'necklace', en: 'necklace', es: 'collar', art: 'a', slot: 'acc', layer: 'necklace', colors: [], apply: (t) => ({ ...t, necklace: t.gender === 'female' ? 'gold' : 'silver' }), fits: (t) => !t.necklace && !t.outer && !t.accessories.includes('scarf') },
  earrings: { key: 'earrings', en: 'earrings', es: 'aretes', pl: true, slot: 'acc', layer: 'earrings', colors: [], fem: true, apply: (t) => ({ ...t, earrings: true }), fits: (t) => !t.earrings && !t.earmuffs && t.hat !== 'beanie' },
  tie: { key: 'tie', en: 'tie', es: 'corbata', art: 'a', slot: 'acc', layer: 'tie', colors: ['red', 'blue', 'green', 'purple', 'black'], apply: (t, c) => ({ ...t, tie: asCloth(c, 'red') }), fits: (t) => !t.tie && !t.bowTie && t.top === 'shirt' && !t.outer },
  handbag: { key: 'handbag', en: 'handbag', es: 'bolso / cartera', art: 'a', slot: 'acc', layer: 'bag', colors: ['black', 'brown', 'red', 'beige', 'navy', 'pink'], carry: true, fem: true, apply: (t, c) => ({ ...t, handbag: c ?? 'black' }), fits: (t) => !t.handbag && !t.backpack },
  bracelet: { key: 'bracelet', en: 'bracelet', es: 'pulsera / manilla', art: 'a', slot: 'acc', layer: 'jewel', colors: [], apply: (t) => ({ ...t, bracelet: t.gender === 'female' ? 'gold' : 'silver' }), fits: (t) => !t.bracelet && !t.handwear },
  bowTie: { key: 'bowTie', en: 'bow tie', es: 'corbatín / moño', art: 'a', slot: 'acc', layer: 'tie', colors: ['red', 'blue', 'black', 'purple', 'green'], apply: (t, c) => ({ ...t, bowTie: asCloth(c, 'red'), tie: undefined }), fits: (t) => !t.tie && !t.bowTie && t.top === 'shirt' && !t.outer },
  headband: { key: 'headband', en: 'headband', es: 'diadema / balaca', art: 'a', slot: 'acc', layer: 'hat', colors: ['pink', 'red', 'blue', 'yellow', 'purple', 'black', 'white'], fem: true, apply: (t, c) => ({ ...t, headband: c ?? 'pink' }), fits: (t) => !t.headband && t.hat === 'none' && !t.earmuffs },
  backpack: { key: 'backpack', en: 'backpack', uk: 'rucksack', es: 'mochila / morral', art: 'a', slot: 'acc', layer: 'backpack', colors: ['red', 'blue', 'green', 'black', 'yellow', 'purple', 'orange'], carry: true, apply: (t, c) => ({ ...t, backpack: asCloth(c, 'blue') }), fits: (t) => !t.backpack && !t.outer && !t.handbag },
  umbrella: { key: 'umbrella', en: 'umbrella', uk: 'brolly', es: 'paraguas / sombrilla', art: 'an', clothingId: 'autumn-25', slot: 'carry', layer: 'umbrella', colors: ['red', 'blue', 'green', 'yellow', 'purple', 'black', 'pink'], carry: true, apply: (t, c) => ({ ...t, accessories: [...t.accessories.filter((a) => a !== 'umbrella'), 'umbrella'], umbrellaColor: asCloth(c, 'blue') }) },
};

/** Orden en que se viste a la persona en cada estación (de dentro hacia fuera) y prendas posibles por paso. */
export const PLAN: Record<Season, { slot: Slot; items: string[]; optional?: boolean }[]> = {
  winter: [
    { slot: 'top', items: ['sweater', 'hoodie'] },
    { slot: 'bottoms', items: ['jeans', 'pants'] },
    { slot: 'feet', items: ['winterBoots'] },
    { slot: 'outer', items: ['coat', 'downJacket'] },
    { slot: 'neck', items: ['scarf'] },
    { slot: 'head', items: ['beanie', 'earmuffs'] },
    { slot: 'hands', items: ['gloves', 'mittens'] },
    { slot: 'acc', items: ['glasses', 'handbag'] },
  ],
  spring: [
    { slot: 'top', items: ['shirt', 'tshirt', 'hoodie', 'jacket', 'dress'] },
    { slot: 'bottoms', items: ['jeans', 'skirt', 'pants'] },
    { slot: 'feet', items: ['sneakers'] },
    { slot: 'outer', items: ['rainJacket'], optional: true },
    { slot: 'head', items: ['cap'], optional: true },
    { slot: 'eyes', items: ['sunglasses'], optional: true },
    { slot: 'carry', items: ['umbrella'] },
    { slot: 'acc', items: ['watch', 'tie', 'bowTie', 'necklace', 'glasses', 'earrings', 'headband'] },
    { slot: 'acc', items: ['watch', 'necklace', 'handbag', 'glasses', 'bracelet', 'backpack'] },
  ],
  summer: [
    { slot: 'top', items: ['tshirt', 'tankTop', 'dress', 'shirt'] },
    { slot: 'bottoms', items: ['shorts', 'skirt'] },
    { slot: 'feet', items: ['sandals'] },
    { slot: 'head', items: ['sunHat', 'cap'] },
    { slot: 'eyes', items: ['sunglasses'] },
    { slot: 'acc', items: ['watch', 'necklace', 'earrings', 'bracelet', 'headband'] },
    { slot: 'acc', items: ['handbag', 'watch', 'necklace', 'tie', 'backpack', 'bowTie'] },
  ],
  autumn: [
    { slot: 'top', items: ['sweater', 'hoodie', 'shirt'] },
    { slot: 'bottoms', items: ['jeans', 'pants', 'skirt'] },
    { slot: 'feet', items: ['ankleBoots'] },
    { slot: 'outer', items: ['coat', 'rainJacket'] },
    { slot: 'neck', items: ['scarf'], optional: true },
    { slot: 'head', items: ['beanie', 'cap'], optional: true },
    { slot: 'carry', items: ['umbrella'] },
    { slot: 'acc', items: ['watch', 'glasses', 'handbag', 'bracelet'] },
  ],
};

/** Prendas de cada estación (para el glosario y los distractores). */
export const seasonItems = (s: Season): WearItem[] => [...new Set(PLAN[s].flatMap((p) => p.items))].map((k) => ITEMS[k] as WearItem);

export type Who = 'man' | 'woman';
/** Ropa de partida (neutra): camiseta blanca y pantalón gris; el calzado de base cambia en el paso "feet". */
function baseTraits(who: Who, season: Season): Traits {
  return {
    gender: who === 'woman' ? 'female' : 'male', glasses: 'none', hat: 'none', hatColor: null, top: 'tshirt', topColor: 'white',
    bottoms: 'trousers', bottomsColor: 'grey', shoes: season === 'spring' ? 'sandals' : 'sneakers',
    accessories: [], accessoryColor: 'red', earrings: false, watch: false,
  };
}

export interface Step { item: WearItem; color: WearColor | null; /** Traits tras ponerse la prenda. */ after: Traits; before: Traits }
export interface Outfit { who: Who; season: Season; seed: number; steps: Step[]; start: Traits }

export function makeOutfit(season: Season, who: Who, seed: number): Outfit {
  const r = mulberry32(seed ^ 0x5bd1e995);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)] as T;
  const start = baseTraits(who, season);
  let cur = start;
  const steps: Step[] = [];
  let dress = false;
  const opt = PLAN[season].filter((p) => p.optional);
  const skip = new Set(opt.length > 1 ? [pick(opt).slot] : []);
  for (const p of PLAN[season]) {
    if (skip.has(p.slot)) continue;
    if (p.slot === 'bottoms' && dress) continue;
    const pool = p.items.map((k) => ITEMS[k] as WearItem).filter((it) => (who === 'woman' || !it.fem) && (!it.fits || it.fits(cur)));
    if (!pool.length) continue;
    const item = pick(pool);
    if (item.key === 'dress') dress = true;
    // un color que se note: distinto del que lleva ya (camiseta blanca, pantalón gris…)
    const cols = item.colors.filter((c) => c !== 'white' || item.slot !== 'top');
    const color = cols.length ? pick(cols) : null;
    const after = item.apply(cur, color);
    steps.push({ item, color, before: cur, after });
    cur = after;
  }
  return { who, season, seed, steps, start };
}

/** "He is wearing a brown coat." / "She is carrying a red umbrella." / "He is wearing sunglasses." */
export function sentence(who: Who, item: WearItem, color: WearColor | null, uk = false): string {
  const noun = uk && item.uk ? item.uk : item.en;
  const np = color ? `${color} ${noun}` : noun;
  const art = item.pl ? '' : `${color ? (/^[aeiou]/.test(color) ? 'an' : 'a') : item.art ?? 'a'} `;
  return `${who === 'woman' ? 'She' : 'He'} is ${item.carry ? 'carrying' : 'wearing'} ${art}${np}.`;
}
/** Etiqueta de la tarjeta: "brown coat", "sunglasses". */
export const label = (item: WearItem, color: WearColor | null) => (color ? `${color} ${item.en}` : item.en);

export const COLOR_ES: Record<WearColor, string> = {
  red: 'rojo', orange: 'naranja', yellow: 'amarillo', green: 'verde', blue: 'azul', purple: 'morado', pink: 'rosado',
  white: 'blanco', black: 'negro', brown: 'café', grey: 'gris', navy: 'azul oscuro', beige: 'beige',
};

/** Colores que en una tarjeta pequeña se confunden: no salen juntos en la misma prenda. */
const NEAR_COLORS: readonly (readonly [WearColor, WearColor])[] = [['navy', 'blue'], ['navy', 'black']];
const looksLike = (a: WearColor | null, b: WearColor | null) => a === b || NEAR_COLORS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
/**
 * Palabras generales y prendas que también se llaman así: un impermeable rojo es "a red jacket" y un jean es
 * "pants". Del mismo color no pueden salir como respuesta equivocada (la pista tendría dos respuestas).
 */
const ALSO_CALLED: Record<string, readonly string[]> = {
  jacket: ['rainJacket', 'downJacket'], coat: ['rainJacket', 'downJacket'], shirt: ['tshirt', 'tankTop'], pants: ['jeans'], glasses: ['sunglasses'],
};
/** ¿La frase del paso también describe esta tarjeta? */
export const alsoTrue = (step: Pick<Step, 'item' | 'color'>, item: WearItem, color: WearColor | null): boolean =>
  (item.key === step.item.key || !!ALSO_CALLED[step.item.key]?.includes(item.key)) && looksLike(step.color, color);

export interface Choice { item: WearItem; color: WearColor | null; correct: boolean; id: string }
/** Seis tarjetas: la correcta, la misma prenda en otros colores y otras prendas de la estación. */
export function choicesFor(step: Step, season: Season, who: Who, seed: number, n = 6): Choice[] {
  const r = mulberry32(seed ^ 0x27d4eb2f);
  const shuffle = <T,>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j] as T, a[i] as T]; } return a; };
  const out: Choice[] = [{ item: step.item, color: step.color, correct: true, id: `${step.item.key}:${step.color}` }];
  const has = (k: string, c: WearColor | null) => out.some((o) => o.item.key === k && o.color === c);
  const add = (item: WearItem, c: WearColor | null) => { if (out.length < n && !has(item.key, c) && !alsoTrue(step, item, c)) out.push({ item, color: c, correct: false, id: `${item.key}:${c}` }); };
  // misma prenda, otro color (obliga a leer el color)
  for (const c of shuffle(step.item.colors.filter((x) => !looksLike(step.color, x))).slice(0, 2)) add(step.item, c);
  // misma zona del cuerpo (obliga a leer la prenda), luego el resto de la estación
  const pool = seasonItems(season).filter((it) => who === 'woman' || !it.fem);
  const same = shuffle(pool.filter((it) => it.slot === step.item.slot && it.key !== step.item.key));
  const rest = shuffle(pool.filter((it) => it.slot !== step.item.slot));
  for (const it of [...same, ...rest]) {
    const cs = it.colors.filter((c) => (c !== 'white' || it.slot !== 'top') && !alsoTrue(step, it, c));
    if (cs.length) add(it, cs[Math.floor(r() * cs.length)] as WearColor);
    else if (!it.colors.length) add(it, null);
  }
  return shuffle(out);
}

/** Traits de maniquí para el icono de una prenda (se renderiza solo su capa). */
export function iconTraits(item: WearItem, color: WearColor | null, who: Who): Traits {
  const plain = baseTraits(who, 'winter');
  // la corbata solo se ve sobre camisa (el resto de la camisa no sale en el icono: se aísla la capa)
  if (item.key === 'tie' || item.key === 'bowTie') plain.top = 'shirt';
  return item.apply(plain, color);
}
