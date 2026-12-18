/**
 * "Find Them!" — rasgos de personaje, vocabulario inglés por valor y generador aleatorio con semilla.
 * Ver docs/spec-find-them.md y docs/plan-juegos-futuros.md §2.
 */

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export interface TraitWord {
  /** Palabra o expresión inglesa que describe el valor. */
  word: string;
  cefr: Cefr;
  /** Legible en pantalla grande (~45–90 px de alto) según spec §3. */
  safe: boolean;
}

export const GENDERS = ['female', 'male'] as const;
export const AGES = ['child', 'teen', 'adult', 'middle', 'senior'] as const;
export const HEIGHTS = ['short', 'average', 'tall'] as const;
export const BUILDS = ['slim', 'medium', 'muscular', 'stocky', 'lanky'] as const;
export const SKINS = ['fair', 'light', 'olive', 'tan', 'brown', 'dark'] as const;
export const HAIR_STYLES = [
  'bald', 'short', 'long', 'ponytail', 'bun', 'curly', 'wavy', 'straight', 'spiky', 'receding',
] as const;
export const HAIR_COLORS = ['black', 'brown', 'blond', 'red', 'grey', 'white'] as const;
export const FACIAL_HAIRS = ['none', 'beard', 'moustache', 'stubble'] as const;
export const GLASSES = ['none', 'round', 'square', 'sun'] as const;
export const HATS = ['none', 'cap', 'beanie', 'sunhat'] as const;
export const TOPS = ['tshirt', 'shirt', 'hoodie', 'jacket', 'dress', 'sweater'] as const;
export const CLOTH_COLORS = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white', 'black',
] as const;
export const PATTERNS = ['plain', 'stripes', 'dots', 'checks', 'flowers'] as const;
export const BOTTOMS = ['jeans', 'trousers', 'shorts', 'skirt', 'none'] as const;
export const BOTTOM_COLORS = ['blue', 'black', 'grey', 'brown', 'khaki', 'navy'] as const;
export const SHOES = ['sneakers', 'boots', 'sandals'] as const;
export const ACCESSORIES = ['scarf', 'backpack', 'umbrella'] as const;
export const FLAGS = ['freckles', 'scar', 'tattoo', 'earrings', 'watch'] as const;

export type Gender = (typeof GENDERS)[number];
export type Age = (typeof AGES)[number];
export type Height = (typeof HEIGHTS)[number];
export type Build = (typeof BUILDS)[number];
export type Skin = (typeof SKINS)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];
export type HairColor = (typeof HAIR_COLORS)[number];
export type FacialHair = (typeof FACIAL_HAIRS)[number];
export type Glasses = (typeof GLASSES)[number];
export type Hat = (typeof HATS)[number];
export type Top = (typeof TOPS)[number];
export type ClothColor = (typeof CLOTH_COLORS)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Bottoms = (typeof BOTTOMS)[number];
export type BottomColor = (typeof BOTTOM_COLORS)[number];
export type Shoes = (typeof SHOES)[number];
export type Accessory = (typeof ACCESSORIES)[number];
export type Flag = (typeof FLAGS)[number];
export const POSTURES = ['standing', 'sitting_on', 'standing_next_to', 'waiting_at', 'standing_in_front_of'] as const;
export type Posture = (typeof POSTURES)[number];
export const EYES = ['brown', 'blue', 'green'] as const;
export type Eyes = (typeof EYES)[number];

/** Descripción completa (y verdad de juego) de un personaje. Las arrugas se derivan de `age`. */
export interface Traits {
  gender: Gender;
  age: Age;
  height: Height;
  build: Build;
  skin: Skin;
  hairStyle: HairStyle;
  /** `null` si es calvo. */
  hairColor: HairColor | null;
  facialHair: FacialHair;
  /** Color del vello facial; `null` si no tiene. */
  beardColor: HairColor | null;
  glasses: Glasses;
  hat: Hat;
  hatColor: ClothColor | null;
  top: Top;
  topColor: ClothColor;
  topPattern: Pattern;
  /** `'none'` solo con vestido (las piernas quedan al aire bajo la falda del vestido). */
  bottoms: Bottoms;
  bottomsColor: BottomColor | null;
  shoes: Shoes;
  accessories: Accessory[];
  /** Color de bufanda / mochila / paraguas. */
  accessoryColor: ClothColor;
  /** Solo `plain` o `stripes` se aplican (a la bufanda). */
  accessoryPattern: Pattern;
  freckles: boolean;
  scar: boolean;
  /** Tatuaje en el antebrazo (solo visible con manga corta). */
  tattoo: boolean;
  earrings: boolean;
  watch: boolean;
  /** Preset "A1 · Clases 37–38": postura respecto a un ancla de la escena (ver anchors.ts). Ausente = de pie sin ancla. */
  posture?: Posture;
  /** Id del ancla: tipo (`bench`) o instancia (`bench-2`). Solo con `posture` distinta de `standing`. */
  anchorId?: string;
  /** Color de ojos (solo preset A1-9, modo guess, retrato ampliado). */
  eyes?: Eyes;
  // ── Wear Them! (vestir por estaciones). La multitud nunca los usa: el generador no los pone. ──
  /** Prenda exterior sobre la superior: abrigo, impermeable con capucha o chaqueta acolchada. */
  outer?: Outer;
  outerColor?: WearColor;
  /** Guantes (con dedos) o mitones. */
  handwear?: Handwear;
  handwearColor?: WearColor;
  /** Orejeras: su color (ausente = sin orejeras). */
  earmuffs?: WearColor;
  /** Con `top: 'tshirt'`: camiseta sin mangas (tank top). */
  sleeveless?: boolean;
  /** Color de las botas (por defecto, marrón). */
  bootsColor?: WearColor;
  /** Botas de invierno (cuello de borreguito y cordones) en vez de botines. */
  winterBoots?: boolean;
  /** Color del paraguas cuando también lleva bufanda (por defecto, `accessoryColor`). */
  umbrellaColor?: ClothColor;
  /** Reloj de oro (esfera azul) en vez de acero (esfera blanca). */
  watchColor?: 'gold' | 'silver';
  /** Collar con dije (metal). */
  necklace?: 'gold' | 'silver';
  /** Corbata (solo sobre camisa, sin prenda exterior): su color. */
  tie?: ClothColor;
  /** Bolso de mano en la mano derecha de la imagen: su color. */
  handbag?: WearColor;
  /** Pulsera de eslabones en la muñeca derecha (metal). */
  bracelet?: 'gold' | 'silver';
  /** Corbatín (moño) sobre camisa, sin prenda exterior: su color. */
  bowTie?: ClothColor;
  /** Diadema (balaca) sobre el pelo: su color. */
  headband?: WearColor;
  /** Mochila a la espalda (sin prenda exterior): su color. */
  backpack?: ClothColor;
}

/** Wear Them!: prendas y colores extra (marrón, gris, azul marino y beige además de la paleta de tela). */
export const OUTERS = ['coat', 'raincoat', 'puffer'] as const;
export type Outer = (typeof OUTERS)[number];
export const HANDWEARS = ['gloves', 'mittens'] as const;
export type Handwear = (typeof HANDWEARS)[number];
export const WEAR_COLORS = [...CLOTH_COLORS, 'brown', 'grey', 'navy', 'beige'] as const;
export type WearColor = (typeof WEAR_COLORS)[number];

const w = (word: string, cefr: Cefr, safe: boolean): TraitWord => ({ word, cefr, safe });
const colorWords = (safe: boolean) => ({
  red: w('red', 'A1', safe), orange: w('orange', 'A1', safe), yellow: w('yellow', 'A1', safe),
  green: w('green', 'A1', safe), blue: w('blue', 'A1', safe), purple: w('purple', 'A1', safe),
  pink: w('pink', 'A1', safe), white: w('white', 'A1', safe), black: w('black', 'A1', safe),
});

/** Vocabulario inglés por rasgo y valor (nivel MCER y si es legible en pantalla grande). */
export const VOCAB = {
  gender: { female: w('woman', 'A1', false), male: w('man', 'A1', false) },
  age: {
    child: w('child', 'A1', true), teen: w('teenage', 'A2', false), adult: w('young', 'A1', false),
    middle: w('middle-aged', 'C1', false), senior: w('old', 'A1', false),
  },
  height: { short: w('short', 'A1', true), average: w('average height', 'B1', true), tall: w('tall', 'A1', true) },
  build: {
    slim: w('slim', 'B1', true), medium: w('medium build', 'A2', true), muscular: w('muscular', 'B2', true),
    stocky: w('stocky', 'C1', true), lanky: w('lanky', 'C1', true),
  },
  skin: {
    fair: w('fair', 'B2', false), light: w('light', 'B1', false), olive: w('olive', 'B2', false),
    tan: w('tanned', 'B2', false), brown: w('brown', 'A2', false), dark: w('dark', 'A2', false),
  },
  hairStyle: {
    bald: w('bald', 'B1', true), short: w('short', 'A1', true), long: w('long', 'A1', true),
    ponytail: w('ponytail', 'B1', false), bun: w('bun', 'B2', false), curly: w('curly', 'A2', false),
    wavy: w('wavy', 'B2', false), straight: w('straight', 'A2', false), spiky: w('spiky', 'B2', false),
    receding: w('receding hairline', 'C1', false),
  },
  hairColor: {
    black: w('black', 'A1', true), brown: w('brown', 'A1', true), blond: w('blond', 'A1', true),
    red: w('red', 'A1', true), grey: w('grey', 'A2', true), white: w('white', 'A1', true),
  },
  facialHair: {
    none: w('clean-shaven', 'C1', false), beard: w('beard', 'A2', false),
    moustache: w('moustache', 'B1', false), stubble: w('stubble', 'C1', false),
  },
  glasses: {
    none: w('no glasses', 'A2', false), round: w('round glasses', 'A2', false),
    square: w('square glasses', 'A2', false), sun: w('sunglasses', 'B1', false),
  },
  hat: { none: w('no hat', 'A1', true), cap: w('cap', 'A2', true), beanie: w('woolly hat', 'B1', true), sunhat: w('sun hat', 'B1', true) },
  hatColor: colorWords(true),
  top: {
    tshirt: w('T-shirt', 'A1', false), shirt: w('shirt', 'A1', false), hoodie: w('hoodie', 'B1', false),
    jacket: w('jacket', 'A2', false), dress: w('dress', 'A1', false), sweater: w('jumper', 'B1', false),
  },
  topColor: colorWords(true),
  topPattern: {
    plain: w('plain', 'B1', true), stripes: w('striped', 'B1', true), dots: w('spotted', 'B1', false),
    checks: w('checked', 'B1', true), flowers: w('flowery', 'B2', false),
  },
  bottoms: {
    jeans: w('jeans', 'A1', false), trousers: w('trousers', 'A1', false), shorts: w('shorts', 'A1', true),
    skirt: w('skirt', 'A1', true), none: w('(covered by the dress)', 'A1', false),
  },
  bottomsColor: {
    blue: w('blue', 'A1', false), black: w('black', 'A1', false), grey: w('grey', 'A2', false),
    brown: w('brown', 'A1', false), khaki: w('khaki', 'C1', false), navy: w('navy blue', 'B1', false),
  },
  shoes: { sneakers: w('trainers', 'A2', false), boots: w('boots', 'A2', false), sandals: w('sandals', 'A2', false) },
  accessories: { scarf: w('scarf', 'A2', true), backpack: w('backpack', 'A2', true), umbrella: w('umbrella', 'A2', false) },
  accessoryColor: colorWords(true),
  accessoryPattern: { plain: w('plain', 'B1', true), stripes: w('striped', 'B1', true), dots: w('spotted', 'B1', false), checks: w('checked', 'B1', false), flowers: w('flowery', 'B2', false) },
  freckles: { true: w('freckles', 'B1', false) },
  scar: { true: w('scar', 'B2', false) },
  tattoo: { true: w('tattoo', 'B2', false) },
  earrings: { true: w('earrings', 'A2', false) },
  watch: { true: w('watch', 'A1', false) },
} as const satisfies Record<string, Record<string, TraitWord>>;

/** Valores enumerados de cada rasgo (para matrices de prueba y para el solver). */
export const TRAIT_VALUES = {
  gender: GENDERS, age: AGES, height: HEIGHTS, build: BUILDS, skin: SKINS, hairStyle: HAIR_STYLES,
  hairColor: HAIR_COLORS, facialHair: FACIAL_HAIRS, glasses: GLASSES, hat: HATS, top: TOPS,
  topColor: CLOTH_COLORS, topPattern: PATTERNS, bottoms: BOTTOMS, bottomsColor: BOTTOM_COLORS,
  shoes: SHOES, accessories: ACCESSORIES, flags: FLAGS,
} as const;

// ───────────────────────────── RNG ─────────────────────────────

export type Rng = () => number;

/** PRNG determinista de 32 bits (devuelve [0,1)). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)] as T;
}
function weighted<T>(rng: Rng, entries: ReadonlyArray<readonly [T, number]>): T {
  let total = 0;
  for (const [, wt] of entries) total += wt;
  let r = rng() * total;
  for (const [v, wt] of entries) {
    r -= wt;
    if (r < 0) return v;
  }
  return (entries[entries.length - 1] as readonly [T, number])[0];
}

// ─────────────────────────── plausibilidad ───────────────────────────

const ADULT_AGES: readonly Age[] = ['adult', 'middle', 'senior'];

/** Aplica las reglas de plausibilidad (niños sin barba, calvo sin color de pelo, etc.). Pura. */
export function normalizeTraits(input: Traits): Traits {
  const t: Traits = { ...input, accessories: [...new Set(input.accessories)].slice(0, 3) };

  if (t.gender === 'male') {
    if (t.top === 'dress') t.top = 'shirt';
    if (t.bottoms === 'skirt') t.bottoms = 'trousers';
  }
  if (t.gender === 'female') {
    t.facialHair = 'none';
    if (t.hairStyle === 'receding') t.hairStyle = 'wavy';
    if (t.hairStyle === 'bald') t.hairStyle = 'short';
  }
  if (t.age === 'child') {
    if (t.build === 'muscular' || t.build === 'lanky') t.build = 'medium';
    if (t.height === 'tall') t.height = 'average';
    t.tattoo = false;
  }
  if (t.age === 'child' || t.age === 'teen') {
    t.facialHair = 'none';
    if (t.hairStyle === 'bald' || t.hairStyle === 'receding') t.hairStyle = 'short';
    if (t.hairColor === 'grey' || t.hairColor === 'white') t.hairColor = 'brown';
    t.tattoo = false;
  }
  if (t.hat !== 'none' && (t.hairStyle === 'bun' || t.hairStyle === 'spiky')) t.hairStyle = 'short';
  if (t.build === 'lanky' && t.height === 'short') t.height = 'average';

  if (t.top === 'dress') t.bottoms = 'none';
  else if (t.bottoms === 'none') t.bottoms = 'trousers';
  t.bottomsColor = t.bottoms === 'none' ? null : (t.bottomsColor ?? 'blue');

  t.hairColor = t.hairStyle === 'bald' ? null : (t.hairColor ?? 'brown');
  t.beardColor = t.facialHair === 'none' ? null : (t.beardColor ?? t.hairColor ?? 'brown');
  t.hatColor = t.hat === 'none' ? null : (t.hatColor ?? 'red');
  if (!(t.top === 'tshirt' || t.top === 'dress') || !ADULT_AGES.includes(t.age)) t.tattoo = false;
  if (t.accessoryPattern !== 'stripes') t.accessoryPattern = 'plain';
  return t;
}

// ─────────────────────────── generador ───────────────────────────

export interface RandomTraitsOptions {
  age?: Age;
  gender?: Gender;
  /** Rasgos forzados; se vuelve a normalizar después. */
  fixed?: Partial<Traits>;
}

export function randomTraits(rng: Rng, opts: RandomTraitsOptions = {}): Traits {
  const gender = opts.gender ?? (rng() < 0.5 ? 'female' : 'male');
  const f = gender === 'female';
  const age: Age =
    opts.age ??
    weighted(rng, [['child', 0.07], ['teen', 0.1], ['adult', 0.46], ['middle', 0.22], ['senior', 0.15]] as const);
  const adultish = ADULT_AGES.includes(age);
  const older = age === 'middle' || age === 'senior';

  const hairStyle = weighted<HairStyle>(
    rng,
    f
      ? [['short', 0.15], ['long', 0.3], ['ponytail', 0.12], ['bun', 0.08], ['curly', 0.12], ['wavy', 0.12], ['straight', 0.11]]
      : [
          ['short', 0.34], ['long', 0.05], ['ponytail', 0.04], ['bun', 0.02], ['curly', 0.1], ['wavy', 0.06],
          ['straight', 0.07], ['spiky', 0.1], ['receding', older ? 0.14 : 0.03], ['bald', older ? 0.18 : 0.06],
        ],
  );
  const hairColor: HairColor =
    age === 'senior'
      ? weighted(rng, [['grey', 0.6], ['white', 0.4]] as const)
      : age === 'middle'
        ? weighted(rng, [['black', 0.28], ['brown', 0.33], ['blond', 0.1], ['red', 0.05], ['grey', 0.24]] as const)
        : weighted(rng, [['black', 0.26], ['brown', 0.36], ['blond', 0.22], ['red', 0.16]] as const);

  const facialHair: FacialHair =
    f || !adultish
      ? 'none'
      : weighted(rng, [['none', 0.58], ['beard', 0.15], ['moustache', 0.1], ['stubble', 0.17]] as const);

  const top: Top = weighted<Top>(rng, [
    ['tshirt', 0.28], ['shirt', 0.15], ['hoodie', 0.12], ['jacket', 0.1], ['sweater', 0.13], ['dress', f ? 0.22 : 0],
  ]);
  const bottoms: Bottoms =
    top === 'dress'
      ? 'none'
      : weighted<Bottoms>(rng, [['jeans', 0.38], ['trousers', 0.25], ['shorts', 0.17], ['skirt', f ? 0.2 : 0]]);

  const hat = weighted<Hat>(rng, [['none', 0.7], ['cap', 0.1], ['beanie', 0.09], ['sunhat', 0.11]]);
  const topColor = pick(rng, CLOTH_COLORS);
  const accessories = ACCESSORIES.filter((a) => rng() < (a === 'scarf' ? 0.13 : a === 'backpack' ? 0.14 : 0.08)).slice(0, 2);
  const accCandidates = CLOTH_COLORS.filter((c) => c !== topColor);

  const base: Traits = {
    gender,
    age,
    height: age === 'child' ? pick(rng, ['short', 'average'] as const) : pick(rng, HEIGHTS),
    build: age === 'child' ? pick(rng, ['slim', 'medium', 'stocky'] as const) : pick(rng, BUILDS),
    skin: pick(rng, SKINS),
    hairStyle,
    hairColor: hairStyle === 'bald' ? null : hairColor,
    facialHair,
    beardColor: facialHair === 'none' ? null : hairStyle === 'bald' ? pick(rng, HAIR_COLORS.slice(0, 4)) : hairColor,
    glasses: weighted<Glasses>(rng, [['none', 0.78], ['round', 0.08], ['square', 0.09], ['sun', 0.05]]),
    hat,
    hatColor: hat === 'none' ? null : pick(rng, CLOTH_COLORS),
    top,
    topColor,
    topPattern: weighted<Pattern>(rng, [['plain', 0.42], ['stripes', 0.2], ['dots', 0.12], ['checks', 0.14], ['flowers', f ? 0.12 : 0.03]]),
    bottoms,
    bottomsColor: bottoms === 'none' ? null : pick(rng, BOTTOM_COLORS),
    shoes: weighted<Shoes>(rng, [['sneakers', 0.5], ['boots', 0.25], ['sandals', 0.25]]),
    accessories,
    accessoryColor: pick(rng, accCandidates),
    accessoryPattern: rng() < 0.4 ? 'stripes' : 'plain',
    freckles: rng() < (age === 'child' || hairColor === 'red' ? 0.35 : 0.1),
    scar: rng() < 0.06,
    tattoo: adultish && rng() < 0.1,
    earrings: rng() < (f ? 0.2 : 0.04),
    watch: rng() < 0.14,
  };
  return normalizeTraits({ ...base, ...opts.fixed });
}

// ─────────────────── preset "A1 · Clases 37–38 (Unit 9)" ───────────────────

/**
 * Mapea unos rasgos genéricos al vocabulario cerrado de la unidad 9 (spec §2). Pura y determinista salvo
 * `eyesRoll` (0–1). No afecta a los niveles normales: solo la llama el generador del preset.
 */
export function mapUnit9(input: Traits, eyesRoll: number): Traits {
  const t: Traits = { ...input, accessories: input.accessories.filter((a) => a === 'backpack') };
  if (t.age === 'teen') t.age = 'adult';
  if (t.hairStyle === 'wavy') t.hairStyle = 'curly';
  else if (t.hairStyle === 'ponytail' || t.hairStyle === 'bun') t.hairStyle = 'long';
  else if (t.hairStyle === 'spiky' || t.hairStyle === 'receding') t.hairStyle = 'short';
  // pelo: viejo = gris (o calvo); joven y mediana edad sin canas
  if (t.hairStyle !== 'bald') {
    if (t.age === 'senior') t.hairColor = 'grey';
    else if (t.hairColor === 'white' || t.hairColor === 'grey') t.hairColor = t.age === 'middle' ? 'black' : 'brown';
  }
  // complexión: sin stocky/lanky; fornido solo en hombres adultos
  if (t.build === 'stocky') t.build = 'medium';
  if (t.build === 'lanky') t.build = 'slim';
  if (t.build === 'muscular' && (t.gender === 'female' || t.age === 'child')) t.build = 'medium';
  if (t.age === 'child') { t.build = t.build === 'slim' ? 'slim' : 'medium'; if (t.height === 'tall') t.height = 'average'; }
  // ropa
  if (t.top === 'hoodie') t.top = 'sweater';
  t.topPattern = 'plain';
  t.accessoryPattern = 'plain';
  t.freckles = false; t.scar = false; t.tattoo = false; t.earrings = false; t.watch = false;
  if (t.facialHair === 'stubble') t.facialHair = 'none';
  if (t.glasses === 'sun') t.glasses = 'round';
  if (t.hairStyle === 'bald') t.hat = 'none';
  if (t.hat === 'none') t.hatColor = null;
  t.hairColor = t.hairStyle === 'bald' ? null : t.hairColor ?? 'brown';
  t.beardColor = t.facialHair === 'none' ? null : t.hairColor ?? 'brown';
  if (t.hat !== 'none' && t.hatColor === null) t.hatColor = 'red';
  t.eyes = input.eyes ?? (eyesRoll < 0.5 ? 'brown' : eyesRoll < 0.75 ? 'blue' : 'green');
  return t;
}

/** Persona del preset: genérico + mapeo cerrado. */
export function randomTraitsUnit9(rng: Rng, opts: RandomTraitsOptions = {}): Traits {
  return mapUnit9(randomTraits(rng, opts), rng());
}
