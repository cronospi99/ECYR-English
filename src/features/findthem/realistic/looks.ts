/**
 * Find Them! realista · modo "What do they look like?": pistas por apariencia física ("Find the woman with blond
 * hair who is wearing sunglasses").
 *
 * - Rasgos propios de cada personaje Rocketbox (pelo, barba, color de la prenda de arriba), sacados de sus texturas.
 *   Lo que no se distingue con seguridad queda en `null` (desconocido): nunca se usa en una pista y, al comprobar
 *   que la pista solo encaja con una persona, cuenta como "podría encajar".
 * - Rasgos puestos, los mismos de Wear Them! (palabras, colores y piezas 3D): gorra, gorro de lana (beanie),
 *   sombrero para el sol, gafas y gafas de sol. Quien lleva gorro no tiene color de pelo visible.
 * - Las repeticiones de un personaje llevan la ropa teñida con un color de tela de Wear Them!; si la ropa original
 *   es oscura el tinte no se lee bien y el color de la prenda queda desconocido.
 *
 * Sin three.js: lo usan el mundo 3D, la página y las pruebas en Node.
 */
import type { CharacterInfo, CharacterRole } from '@/lib/characters/catalog';
import type { Agent } from './crowd';

export type HairWord = 'black' | 'brown' | 'blond' | 'grey';
export type ColorWord = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'white' | 'black' | 'grey' | 'brown';
export type HatKind = 'cap' | 'beanie' | 'sunhat';
/** Colores de gorro de Wear Them! (ClothColor). */
export type HatColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'white' | 'black';
export type GlassesKind = 'none' | 'round' | 'square' | 'sun';

/** Rasgos propios de un personaje (de su textura). `null` = no se puede decir con seguridad. */
interface Base {
  hair: HairWord | 'bald' | null;
  curly?: boolean;
  beard: boolean | null;
  top: ColorWord | null;
  striped?: boolean;
  /** Ropa clara: el tinte se ve con su color. */
  light: boolean;
  /** Trae gorro, casco o sombrero propio (no se le pone otro y no se le ve el pelo). */
  ownHat?: boolean;
  /** Lleva jeans (null = no se distingue). */
  jeans?: boolean | null;
}

const B = (hair: Base['hair'], beard: Base['beard'], top: Base['top'], light: boolean, extra: Partial<Base> = {}): Base => ({ hair, beard, top, light, ...extra });

/** Revisado sobre los atlas de color de public/models/rocketbox (diciembre de 2026). */
export const BASE_LOOKS: Record<string, Base> = {
  'female-adult-01': B('blond', false, 'pink', true, { jeans: true }),
  'female-adult-03': B('black', false, 'purple', false, { jeans: false }),
  'female-adult-05': B('brown', false, 'pink', true, { jeans: true }),
  'female-adult-08': B('brown', false, 'grey', true, { jeans: true }),
  'female-adult-11': B('brown', false, 'brown', false, { curly: true, jeans: false }),
  'female-adult-14': B('brown', false, null, true, { jeans: true }),
  'male-adult-01': B('brown', false, 'white', true, { striped: true, jeans: false }),
  'male-adult-03': B('grey', false, 'grey', false),
  'male-adult-06': B('brown', false, 'red', false, { curly: true, jeans: null }),
  'male-adult-09': B('black', false, 'black', false, { jeans: true }),
  'male-adult-12': B('black', false, 'blue', false, { jeans: true }),
  'male-adult-15': B(null, true, 'white', true, { ownHat: true, jeans: false }),
  'male-adult-18': B('bald', false, 'grey', false),
  'female-child-01': B('blond', false, 'pink', true, { jeans: true }),
  'male-child-01': B('brown', false, 'blue', false, { jeans: true }),
  // oficios: nunca son el blanco de una pista de apariencia, pero cuentan al comprobar que la pista es única
  'medical-female-01': B('brown', false, 'white', true, { curly: true }),
  'police-male-01': B(null, true, 'blue', false, { ownHat: true, jeans: false }),
  'chef-female-01': B(null, false, 'white', true, { ownHat: true, jeans: false }),
  'construction-male-01': B(null, null, null, false, { ownHat: true, jeans: true }),
  'fire-male-01': B(null, null, null, false, { ownHat: true, jeans: false }),
  'gardener-male-01': B(null, true, null, false),
  'business-female-01': B('brown', false, 'black', false, { jeans: false }),
  'business-male-02': B('black', false, null, false, { jeans: false }),
  'pilot-male-01': B(null, false, 'black', false, { ownHat: true, jeans: false }),
  'medical-male-01': B('brown', false, 'white', true, { jeans: false }),
};
const UNKNOWN: Base = { hair: null, beard: null, top: null, light: false, jeans: null };

/** Colores de tela de Wear Them! para teñir las repeticiones (los que se leen bien de lejos). */
export const LOOK_TINTS: Partial<Record<ColorWord, number>> = {
  red: 0xb3262e, orange: 0xd8681f, yellow: 0xe8b51f, green: 0x2f7a46, blue: 0x2c5fa8, purple: 0x6a3d8f,
};
/** Colores de gorra / gorro / sombrero, como en Wear Them! (wearData). */
const HAT_COLORS: Record<HatKind, HatColor[]> = {
  cap: ['red', 'green', 'blue', 'black', 'yellow', 'orange'],
  beanie: ['red', 'green', 'blue', 'purple', 'yellow', 'orange', 'pink', 'black'],
  sunhat: ['yellow', 'white', 'pink', 'orange'],
};

/** Apariencia de una persona de la multitud. */
export interface Look {
  /** Color de pelo visible (null si no se ve o no se sabe). */
  hair: HairWord | null;
  bald: boolean | null;
  curly: boolean | null;
  beard: boolean | null;
  /** Color de la prenda de arriba (null si no se sabe). */
  top: ColorWord | null;
  striped: boolean | null;
  /** Gorro puesto (Wear Them!). `own` = el de su uniforme o el suyo propio (forma desconocida). */
  hat: HatKind | 'own' | null;
  hatColor: HatColor | null;
  glasses: GlassesKind;
  jeans: boolean | null;
  /** Talla puesta a esta copia (1 = la del modelo). */
  heightScale: number;
  widthScale: number;
  /** Altura y contextura medidas en la escena respecto a los demás adultos de su género (null = no es clara). */
  height: 'tall' | 'short' | 'average' | null;
  build: 'slim' | 'heavy' | 'medium' | null;
}

/** Apariencia de un personaje sin nada puesto y, si se repite, con la ropa teñida de `tint`. */
export function baseLook(info: CharacterInfo, tint: ColorWord | null): Look {
  const b = BASE_LOOKS[info.id] ?? UNKNOWN;
  const top = tint ? (b.light ? tint : null) : b.top;
  return {
    hair: b.ownHat || b.hair === 'bald' ? null : b.hair,
    bald: b.ownHat ? null : b.hair === null ? null : b.hair === 'bald',
    curly: b.ownHat || b.hair === null ? null : !!b.curly,
    beard: b.beard,
    top,
    // con tinte sobre ropa oscura no se distinguen las rayas
    striped: (tint && !b.light) || (!tint && b.top === null) ? null : !!b.striped,
    hat: b.ownHat ? 'own' : null,
    hatColor: null,
    glasses: 'none',
    // teñidos, los jeans dejan de verse azules (rojos, verdes…): no se usan en las pistas
    jeans: tint ? null : b.jeans ?? null,
    heightScale: 1, widthScale: 1,
    // la gente común la elige dressLook (y la escena ajusta la talla); los oficios se miden en la escena
    height: null, build: null,
  };
}

/** ¿Se le puede poner gorro o gafas (Wear Them!)? Solo a gente común y niños sin gorro propio. */
export const canWear = (info: CharacterInfo) => !info.role && !BASE_LOOKS[info.id]?.ownHat;

/**
 * Le pone (o no) gorro y gafas a una persona: más o menos la mitad lleva algo. Con `lite`, menos piezas
 * (cada una es un draw call más).
 */
export function dressLook(look: Look, info: CharacterInfo, R: () => number, lite: boolean): Look {
  if (!canWear(info)) return look;
  const out = { ...look };
  const p = lite ? 0.24 : 0.34;
  if (R() < p) {
    const kinds: HatKind[] = info.child ? ['cap', 'beanie'] : ['cap', 'beanie', 'sunhat'];
    const h = kinds[Math.floor(R() * kinds.length)];
    const cs = HAT_COLORS[h];
    out.hat = h;
    out.hatColor = cs[Math.floor(R() * cs.length)];
    // con gorro el pelo casi no se ve: no se usa en las pistas
    out.hair = null; out.curly = null; out.bald = null;
  }
  if (R() < p) out.glasses = R() < 0.5 ? 'sun' : info.gender === 'f' ? 'round' : 'square';
  // altura y contextura (solo adultos): se ajusta la talla en la escena (fitScale) para que se vean a simple vista
  if (!info.child) {
    const h = R(), w = R();
    out.height = h < 0.24 ? 'tall' : h < 0.48 ? 'short' : 'average';
    out.build = w < 0.24 ? 'heavy' : w < 0.46 ? 'slim' : 'medium';
  }
  return out;
}

/** Medidas de un cuerpo: altura (m) y ancho de cintura relativo a la altura. */
export interface BodyMeasure { height: number; width: number }

/**
 * Tallas respecto a la mediana de los adultos de su género: alto / bajo y robusto / delgado. La contextura solo
 * cambia tronco, brazos y piernas (Character.setBodyScale): por eso puede notarse sin deformar a nadie.
 */
export const SCALE = { tall: 1.1, short: 0.89, heavy: 1.34, slim: 0.84 } as const;
/** Banda de "estatura media" y "contextura media": quien no es alto, bajo, delgado ni robusto queda aquí dentro. */
const MID_H = [0.975, 1.025] as const, MID_W = [0.96, 1.04] as const;
/** Hasta dónde se cambia un cuerpo: más allá deja de parecer una persona (quien no llega, se describe como quede). */
const FIT_H = [0.88, 1.13] as const, FIT_W = [0.8, 1.38] as const;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * Talla que hay que poner a una copia para que se vea como dice su apariencia, partiendo de su cuerpo base y de
 * la mediana de los adultos de su género: el alto queda un 10 % por encima, el bajo un 11 % por debajo y los de
 * estatura media dentro de ±2,5 %; igual con la contextura. Con tope (FIT): por eso, después de ajustarla, la
 * escena vuelve a medir a la persona (classifyBody) y la describe como de verdad quedó.
 */
export function fitScale(base: BodyMeasure, median: BodyMeasure, look: Pick<Look, 'height' | 'build'>): { h: number; w: number } {
  const rh = base.height / median.height, rw = base.width / median.width;
  const th = look.height === 'tall' ? SCALE.tall : look.height === 'short' ? SCALE.short : clamp(rh, MID_H[0], MID_H[1]);
  const tw = look.build === 'heavy' ? SCALE.heavy : look.build === 'slim' ? SCALE.slim : clamp(rw, MID_W[0], MID_W[1]);
  return { h: clamp(th / rh, FIT_H[0], FIT_H[1]), w: clamp(tw / rw, FIT_W[0], FIT_W[1]) };
}

/**
 * Altura y contextura de quien no se ajustó (oficios): su cuerpo comparado con la mediana de su género, con zonas
 * muertas entre categorías (quien queda en medio no se describe por eso: null, "podría ser").
 */
export function classifyBody(m: BodyMeasure, median: BodyMeasure): Pick<Look, 'height' | 'build'> {
  const rh = m.height / median.height, rw = m.width / median.width;
  return {
    height: rh >= 1.06 ? 'tall' : rh <= 0.94 ? 'short' : rh >= MID_H[0] && rh <= MID_H[1] ? 'average' : null,
    build: rw >= 1.2 ? 'heavy' : rw <= 0.88 ? 'slim' : rw >= MID_W[0] && rw <= MID_W[1] ? 'medium' : null,
  };
}

// ───────────────────────────── pistas ─────────────────────────────

type Noun = 'woman' | 'man' | 'girl' | 'boy';
const NOUN: Record<Noun, { the: string; a: string; es: string; esA: string; f: boolean }> = {
  woman: { the: 'the woman', a: 'a woman', es: 'la mujer', esA: 'una mujer', f: true },
  man: { the: 'the man', a: 'a man', es: 'el hombre', esA: 'un hombre', f: false },
  girl: { the: 'the girl', a: 'a girl', es: 'la niña', esA: 'una niña', f: true },
  boy: { the: 'the boy', a: 'a boy', es: 'el niño', esA: 'un niño', f: false },
};
const nounOf = (i: CharacterInfo): Noun => (i.child ? (i.gender === 'f' ? 'girl' : 'boy') : i.gender === 'f' ? 'woman' : 'man');

const HAIR_ES: Record<HairWord, string> = { black: 'negro', brown: 'castaño', blond: 'rubio', grey: 'canoso' };
/** Color en español: [masculino, femenino]. */
const COLOR_ES: Record<ColorWord, [string, string]> = {
  red: ['rojo', 'roja'], orange: ['naranja', 'naranja'], yellow: ['amarillo', 'amarilla'], green: ['verde', 'verde'], blue: ['azul', 'azul'],
  purple: ['morado', 'morada'], pink: ['rosado', 'rosada'], white: ['blanco', 'blanca'], black: ['negro', 'negra'], grey: ['gris', 'gris'], brown: ['café', 'café'],
};
const HAT_EN: Record<HatKind, string> = { cap: 'cap', beanie: 'beanie', sunhat: 'sun hat' };
/** [frase en español con {c} para el color, ¿femenino?] — como en Wear Them! */
const HAT_ES: Record<HatKind, [string, boolean]> = { cap: ['una gorra {c}', true], beanie: ['un gorro de lana {c}', false], sunhat: ['un sombrero para el sol {c}', false] };

type Kind = 'adj' | 'with' | 'wear';
/** Un rasgo que se puede decir de una persona y la prueba de si otra persona lo tiene (null = no se sabe). */
interface Feature {
  key: string;
  /** Grupo para no repetir el mismo tipo de pista seguido. */
  group: 'hair' | 'beard' | 'glasses' | 'hat' | 'top' | 'height' | 'build' | 'jeans';
  kind: Kind;
  en: string;
  es: string;
  diff: number;
  test: (l: Look) => boolean | null;
}

/** Rasgos visibles de una persona, del más fácil de ver al más difícil. */
function features(l: Look, f: boolean): Feature[] {
  const out: Feature[] = [];
  if (l.height === 'tall' || l.height === 'short') {
    const h = l.height;
    out.push({ key: `height:${h}`, group: 'height', kind: 'adj', en: h, es: h === 'tall' ? (f ? 'alta' : 'alto') : f ? 'baja' : 'bajo', diff: 1.3, test: (o) => (o.height === null ? null : o.height === h) });
  }
  if (l.build === 'slim' || l.build === 'heavy') {
    const b = l.build;
    out.push({ key: `build:${b}`, group: 'build', kind: 'adj', en: b, es: b === 'slim' ? (f ? 'delgada' : 'delgado') : f ? 'robusta' : 'robusto', diff: 1.6, test: (o) => (o.build === null ? null : o.build === b) });
  }
  if (l.bald === true) out.push({ key: 'bald', group: 'hair', kind: 'adj', en: 'bald', es: f ? 'calva' : 'calvo', diff: 1, test: (o) => o.bald });
  if (l.hair) {
    const h = l.hair;
    out.push({
      key: `hair:${h}`, group: 'hair', kind: 'with', en: `${h} hair`, es: `el pelo ${HAIR_ES[h]}`,
      // negro y castaño se confunden más que rubio o canoso
      diff: h === 'blond' ? 1.2 : h === 'grey' ? 1.3 : 2.2,
      // sin color visible (gorro, sombrero) cuenta como "podría ser": con gorra a veces se ve el pelo
      test: (o) => (o.hair === null ? (o.bald === true ? false : null) : o.hair === h),
    });
  }
  if (l.curly === true) out.push({ key: 'curly', group: 'hair', kind: 'with', en: 'curly hair', es: 'el pelo rizado', diff: 1.8, test: (o) => o.curly });
  if (l.beard === true) out.push({ key: 'beard', group: 'beard', kind: 'with', en: 'a beard', es: 'barba', diff: 1.2, test: (o) => o.beard });
  if (l.glasses === 'sun') out.push({ key: 'sun', group: 'glasses', kind: 'wear', en: 'sunglasses', es: 'gafas de sol', diff: 1.3, test: (o) => o.glasses === 'sun' });
  else if (l.glasses !== 'none') out.push({ key: 'glasses', group: 'glasses', kind: 'wear', en: 'glasses', es: 'gafas', diff: 1.6, test: (o) => o.glasses === 'round' || o.glasses === 'square' });
  if (l.hat && l.hat !== 'own') {
    const h = l.hat, c = l.hatColor;
    const [esH, fem] = HAT_ES[h];
    // gorro sin color (más fácil de leer) y con color (hace falta si hay dos del mismo tipo)
    out.push({ key: `hat:${h}`, group: 'hat', kind: 'wear', en: `a ${HAT_EN[h]}`, es: esH.replace(' {c}', ''), diff: 1, test: (o) => (o.hat === 'own' ? (h === 'cap' ? null : false) : o.hat === h) });
    if (c) out.push({ key: `hat:${h}:${c}`, group: 'hat', kind: 'wear', en: `${c === 'orange' ? 'an' : 'a'} ${c} ${HAT_EN[h]}`, es: esH.replace('{c}', COLOR_ES[c][fem ? 1 : 0]), diff: 1.4, test: (o) => (o.hat === 'own' ? (h === 'cap' ? null : false) : o.hat === h && o.hatColor === c) });
  }
  if (l.top) {
    const c = l.top, st = l.striped === true;
    const en = st ? `${c === 'orange' ? 'an' : 'a'} ${c} striped top` : `${c === 'orange' ? 'an' : 'a'} ${c} top`;
    const es = `una camiseta ${COLOR_ES[c][1]}${st ? ' de rayas' : ''}`;
    out.push({ key: `top:${c}${st ? ':st' : ''}`, group: 'top', kind: 'wear', en, es, diff: st ? 1.7 : 1.5, test: (o) => (o.top === null ? null : o.top !== c ? false : st ? o.striped : true) });
  }
  if (l.jeans === true) out.push({ key: 'jeans', group: 'jeans', kind: 'wear', en: 'jeans', es: 'jeans', diff: 1.8, test: (o) => o.jeans });
  if (l.striped === true && !l.top) out.push({ key: 'striped', group: 'top', kind: 'wear', en: 'a striped top', es: 'una camiseta de rayas', diff: 1.6, test: (o) => o.striped });
  return out;
}

const join = (xs: string[], and: string) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${and} ${xs[xs.length - 1]}`);

/** "the woman with blond hair who is wearing sunglasses" / "la mujer con el pelo rubio que lleva gafas de sol". */
function phrase(noun: Noun, fs: Feature[], indefinite: boolean) {
  const n = NOUN[noun];
  const adj = fs.filter((x) => x.kind === 'adj');
  let withs = fs.filter((x) => x.kind === 'with');
  const wear = fs.filter((x) => x.kind === 'wear');
  // "curly hair" + "brown hair" → "curly brown hair" / "el pelo castaño rizado"
  const curly = withs.find((x) => x.key === 'curly'), color = withs.find((x) => x.key.startsWith('hair:'));
  let withEn = withs.map((x) => x.en), withEs = withs.map((x) => x.es);
  if (curly && color) {
    withs = withs.filter((x) => x !== curly);
    withEn = withs.map((x) => (x === color ? `curly ${x.en}` : x.en));
    withEs = withs.map((x) => (x === color ? `${x.es} rizado` : x.es));
  }
  const head = indefinite ? n.a : n.the;
  // orden de los adjetivos en inglés: altura, contextura, calvo ("the tall, slim, bald man")
  const order = ['height', 'build', 'hair'];
  adj.sort((x, y) => order.indexOf(x.group) - order.indexOf(y.group));
  const nounEn = adj.length ? head.replace(/(\w+)$/, `${adj.map((x) => x.en).join(', ')} $1`).replace(/^a (?=[aeiou])/, 'an ') : head;
  const nounEs = `${indefinite ? n.esA : n.es}${adj.length ? ` ${join(adj.map((x) => x.es), 'y')}` : ''}`;
  const en = `${nounEn}${withEn.length ? ` with ${join(withEn, 'and')}` : ''}${wear.length ? ` who is wearing ${join(wear.map((x) => x.en), 'and')}` : ''}`;
  const es = `${nounEs}${withEs.length ? ` con ${join(withEs, 'y')}` : ''}${wear.length ? ` que lleva ${join(wear.map((x) => x.es), 'y')}` : ''}`;
  return { en, es };
}

export interface LookQuestion {
  target: number;
  keys: string[];
  en: string;
  es: string;
  enShort: string;
  esShort: string;
  difficulty: number;
}

/** Combinaciones de 1 a 3 rasgos (sin dos del mismo grupo), ordenadas por dificultad. */
function combos(fs: Feature[]): Feature[][] {
  const out: Feature[][] = [];
  const n = fs.length;
  for (let i = 0; i < n; i++) {
    out.push([fs[i]]);
    for (let j = i + 1; j < n; j++) {
      if (fs[j].group === fs[i].group && !(fs[i].group === 'hair' && fs[j].group === 'hair' && (fs[i].key === 'curly' || fs[j].key === 'curly'))) continue;
      out.push([fs[i], fs[j]]);
      for (let k = j + 1; k < n; k++) {
        if (fs[k].group === fs[i].group || fs[k].group === fs[j].group) continue;
        out.push([fs[i], fs[j], fs[k]]);
      }
    }
  }
  const cost = (c: Feature[]) => c.reduce((s, x) => s + x.diff, 0) + (c.length - 1) * 0.8;
  return out.sort((a, b) => cost(a) - cost(b));
}

/** ¿Podría la persona `b` ser la de la pista? (mismo sustantivo y ningún rasgo claramente distinto). */
function couldBe(noun: Noun, fs: Feature[], b: Agent): boolean {
  if (nounOf(b.info) !== noun) return false;
  const l = lookOf(b);
  return fs.every((x) => x.test(l) !== false);
}

/** Lo que se ve de una persona. Sentada no se puede juzgar su estatura: ni se pide por ella ni se da por sabida. */
const lookOf = (a: Agent): Look => {
  const l = a.appearance ?? baseLook(a.info, null);
  return a.action === 'sitting' && l.height ? { ...l, height: null } : l;
};

/**
 * Arma `count` pistas de apariencia para la multitud, de fácil a difícil, sin repetir persona. Cada pista usa la
 * combinación más corta de rasgos que solo encaja con esa persona (los rasgos desconocidos de los demás cuentan
 * como si encajaran). Los oficios nunca son el blanco (se nombrarían por el oficio).
 */
export function makeLookQuestions(agents: Agent[], count: number, rand: () => number, used = new Set<number>()): LookQuestion[] {
  const pool: (LookQuestion & { groups: string[] })[] = [];
  for (const a of agents) {
    if (used.has(a.idx) || a.info.role) continue;
    const noun = nounOf(a.info);
    const l = lookOf(a);
    const fs = features(l, NOUN[noun].f);
    if (!fs.length) continue;
    for (const c of combos(fs)) {
      if (agents.some((b) => b !== a && couldBe(noun, c, b))) continue;
      const t = phrase(noun, c, false);
      let d = c.reduce((s, x) => s + x.diff, 0) + (c.length - 1) * 0.8;
      if (noun === 'woman' || noun === 'man') d += 0.6;
      if (a.moving) d += 0.8;
      pool.push({ target: a.idx, keys: c.map((x) => x.key), groups: c.map((x) => x.group), en: `Find ${t.en}.`, es: `${encuentra(t.es)}.`, enShort: t.en, esShort: t.es, difficulty: d + rand() * 0.6 });
      break;
    }
  }
  pool.sort((x, y) => x.difficulty - y.difficulty);
  const out: LookQuestion[] = [];
  const taken = new Set<number>();
  const seen = new Map<string, number>();
  for (let i = 0; i < count && pool.length; i++) {
    const want = pool.length === 1 ? 0 : Math.round((i / Math.max(1, count - 1)) * (pool.length - 1));
    let best = -1, bestScore = Infinity;
    pool.forEach((q, j) => {
      if (taken.has(q.target)) return;
      // variedad: que no todas las pistas sean de gafas o de pelo
      const repeat = q.groups.reduce((s, g) => s + (seen.get(g) ?? 0), 0);
      const s = Math.abs(j - want) + repeat * pool.length * 0.2;
      if (s < bestScore) { bestScore = s; best = j; }
    });
    if (best < 0) break;
    const q = pool[best];
    taken.add(q.target);
    for (const g of q.groups) seen.set(g, (seen.get(g) ?? 0) + 1);
    out.push({ target: q.target, keys: q.keys, en: q.en, es: q.es, enShort: q.enShort, esShort: q.esShort, difficulty: q.difficulty });
  }
  return out;
}

const encuentra = (s: string) => (s.startsWith('el ') ? `Encuentra al ${s.slice(3)}` : `Encuentra a ${s}`);

const ROLE_EN: Record<CharacterRole, [string, string, string]> = {
  doctor: ['a doctor', 'una doctora', 'un doctor'], nurse: ['a nurse', 'una enfermera', 'un enfermero'], police: ['a police officer', 'una policía', 'un policía'],
  chef: ['a chef', 'una chef', 'un chef'], construction: ['a construction worker', 'una obrera', 'un obrero'], firefighter: ['a firefighter', 'una bombera', 'un bombero'],
  gardener: ['a gardener', 'una jardinera', 'un jardinero'], business: ['a businessperson', 'una mujer de negocios', 'un hombre de negocios'],
  athlete: ['an athlete', 'una deportista', 'un deportista'], pilot: ['a pilot', 'una piloto', 'un piloto'],
};

/** Texto al tocar a otra persona: "No, that's a man with a beard who is wearing a cap." (hasta 2 rasgos). */
export function lookFeedback(a: Agent) {
  if (a.info.role) {
    const r = ROLE_EN[a.info.role];
    return { en: `No, that's ${r[0]}.`, es: `No, ${a.info.gender === 'f' ? 'esa es' : 'ese es'} ${a.info.gender === 'f' ? r[1] : r[2]}.` };
  }
  const noun = nounOf(a.info);
  const fs = features(lookOf(a), NOUN[noun].f).filter((x) => !(x.group === 'hat' && x.key.split(':').length === 2 && a.appearance?.hatColor));
  // los más visibles primero, uno por grupo
  const pick: Feature[] = [];
  for (const g of ['height', 'hat', 'glasses', 'hair', 'build', 'beard', 'top', 'jeans'] as const) {
    const f = fs.find((x) => x.group === g);
    if (f && pick.length < 2) pick.push(f);
  }
  const t = phrase(noun, pick, true);
  return { en: `No, that's ${t.en}.`, es: `No, ${NOUN[noun].f ? 'esa es' : 'ese es'} ${t.es}.` };
}

/** Para las pruebas: cuántas personas podrían encajar con una pista (por sus claves). */
export function countLookMatches(target: Agent, keys: string[], agents: Agent[]): number {
  const noun = nounOf(target.info);
  const fs = features(lookOf(target), NOUN[noun].f).filter((x) => keys.includes(x.key));
  return agents.filter((b) => couldBe(noun, fs, b)).length;
}
