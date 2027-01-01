/* Everything else the player reads in The Ballast Room: cases, accidents, hints and the notebook. Nobody is ever hurt. */
import { crewName } from '../../crew';
import { L, type Line } from '../../sentences';
import type { World } from '../worlds';
import { caseOf, weights } from './cases';
import type { PlaceId, Trouble } from './room';
import type { Say } from './say';
import type { Hint, Tool } from './session';
import { PLACES, group, pieceName } from './text';

const X = crewName('X'), Y = crewName('Y'), Z = crewName('Z'), X2 = crewName('X', 1), Y2 = crewName('Y', 1), Z2 = crewName('Z', 1);

/* ---------- the six cases ---------- */
export interface CaseStory { title: Line; story: Line; goal: Line; known: Record<string, Line>; won: Line }
const hollow = L('Some are solid and some are hollow, so their looks tell you nothing.', 'Unas son macizas y otras huecas: por fuera no se nota.');
const sides = L('The two sides of the sub must weigh the same.', 'Los dos lados del submarino deben pesar lo mismo.');
const panTwo = L('The scale takes up to two pieces on each side.', 'La balanza admite hasta dos piezas por lado.');
const same = (en: string, es: string) => L(`The other eight ${en} all weigh the same.`, `${es} pesan lo mismo.`);

export const STORIES: Record<string, CaseStory> = {
  lead: {
    title: L('The Heavy Barrel', 'El barril pesado'),
    story: L(`The sub is as light as a cork today. ${Y} filled one of these nine barrels with lead, but nobody marked it.`, `Hoy el submarino flota como un corcho. ${Y} llenó de plomo uno de estos nueve barriles, pero nadie lo marcó.`),
    goal: L('Find the heavy barrel and put it under the keel.', 'Encuentra el barril pesado y ponlo bajo la quilla.'),
    known: {
      'one-lead': L('One barrel is heavier than the others.', 'Un barril pesa más que los demás.'), 'rest-same': same('barrels', 'Los otros ocho'),
      'pan-four': L('The scale takes up to four barrels on each side.', 'La balanza admite hasta cuatro barriles por lado.'), 'keel-lead': L('Without the heavy barrel, the sub can’t go down.', 'Sin el barril pesado, el submarino no baja.'),
    },
    won: L('Down it goes, slow and steady. Good work!', 'Baja despacio y sin moverse. ¡Buen trabajo!'),
  },
  straight: {
    title: L('Straight Down', 'Derecho al fondo'),
    story: L(`${X} found four bronze pieces for the ballast. Each side of the sub carries two of them.`, `${X} encontró cuatro piezas de bronce para el lastre. Cada lado del submarino lleva dos.`),
    goal: L('Put two pieces on each side so that both sides weigh the same.', 'Pon dos piezas en cada lado para que los dos pesen lo mismo.'),
    known: { 'weights-four': L('They weigh 10, 20, 30 and 40 kilos. Nobody knows which is which.', 'Pesan 10, 20, 30 y 40 kilos. Nadie sabe cuál es cuál.'), hollow, 'pan-two': panTwo, 'sides-same': sides },
    won: L('It goes down as straight as an arrow.', 'Baja derecho como una flecha.'),
  },
  odd: {
    title: L('The Odd Crate', 'La caja distinta'),
    story: L(`Nine crates arrived this morning and one of them isn’t like the others. ${Z} doesn’t want it on board.`, `Esta mañana llegaron nueve cajas y una no es como las demás. ${Z} no la quiere a bordo.`),
    goal: L('Find the odd crate and leave it on the quay.', 'Encuentra la caja distinta y déjala en el muelle.'),
    known: {
      'one-odd': L('The odd crate could be heavier or lighter. Nobody knows.', 'La caja distinta puede pesar más o menos. Nadie lo sabe.'), 'rest-same': same('crates', 'Las otras ocho'),
      'pan-three': L('The scale takes up to three crates on each side.', 'La balanza admite hasta tres cajas por lado.'), 'leave-odd': L('The others go on board, four on each side.', 'Las demás van a bordo, cuatro en cada lado.'),
    },
    won: L('Four and four, and it doesn’t wobble. The odd crate can wait.', 'Cuatro y cuatro, sin un solo bamboleo. La caja distinta puede esperar.'),
  },
  shelves: {
    title: L('Mind the Shelf', 'Cuidado con el estante'),
    story: L(`${X2} and ${Y2} are leaving for a month. Their luggage is closed and the shelves in the sub are old.`, `${X2} y ${Y2} se van un mes. Su equipaje está cerrado y los estantes del submarino son viejos.`),
    goal: L('One piece goes on the top shelf, two on the middle shelf and two in the keel.', 'Una pieza va en el estante de arriba, dos en el del medio y dos en la quilla.'),
    known: {
      'weights-luggage': L('The pieces weigh 10, 20, 40, 60 and 70 kilos.', 'Las piezas pesan 10, 20, 40, 60 y 70 kilos.'),
      'shelf-plates': L('The top shelf holds up to 40 kilos and the middle shelf up to 80. The keel needs 50 or more.', 'El estante de arriba aguanta hasta 40 kilos y el del medio hasta 80. La quilla necesita 50 o más.'),
      'pan-one': L('The scale takes one piece on each side.', 'La balanza admite una pieza por lado.'), 'trial-two': L('You can also try one or two pieces on a test shelf.', 'También puedes probar una o dos piezas en un estante de prueba.'),
    },
    won: L('Nothing falls, nothing creaks. Have a good trip!', 'Nada se cae, nada cruje. ¡Buen viaje!'),
  },
  law: {
    title: L('Small, Medium, Big', 'Pequeño, mediano, grande'),
    story: L(`${Z2} bought three barrels at a very strange shop. Their weights follow a rule, but nobody remembers which one.`, `${Z2} compró tres barriles en una tienda muy rara. Sus pesos siguen una regla, pero nadie recuerda cuál.`),
    goal: L('Two pieces go on each side and one in the keel. Both sides must weigh the same.', 'Van dos piezas en cada lado y una en la quilla. Los dos lados deben pesar lo mismo.'),
    known: {
      'weights-law': L('The five pieces weigh 20, 30, 40, 70 and 90 kilos.', 'Las cinco piezas pesan 20, 30, 40, 70 y 90 kilos.'),
      'barrel-law': L('There are only two options: the bigger the barrel, the heavier it is, or the bigger the barrel, the lighter it is.', 'Solo hay dos opciones: cuanto más grande es el barril, más pesa, o cuanto más grande es el barril, menos pesa.'),
      'dial-colours': L('Amber on the dial means slightly heavier: 10 or 20 kilos more. Red means far heavier.', 'Ámbar en la esfera es «slightly heavier»: 10 o 20 kilos más. Rojo es «far heavier».'), 'pan-two': panTwo, 'sides-same': sides,
    },
    won: L('The more you weigh, the less you guess. Perfect!', 'Cuanto más pesas, menos adivinas. ¡Perfecto!'),
  },
  arm: {
    title: L('The Long Arm', 'El brazo largo'),
    story: L(`One side of the sub is broken. ${X} built a long arm, and whatever hangs from it counts twice.`, `Un lado del submarino está roto. ${X} construyó un brazo largo, y lo que cuelga de él cuenta el doble.`),
    goal: L('The piece on the left must be twice as heavy as the piece on the right.', 'La pieza de la izquierda debe pesar el doble que la de la derecha.'),
    known: {
      'weights-five': L('The pieces weigh 10, 20, 30, 40 and 50 kilos. Three of them stay in the keel.', 'Las piezas pesan 10, 20, 30, 40 y 50 kilos. Tres se quedan en la quilla.'), hollow,
      'long-arm': L('The right side hangs from the long arm, so it counts twice.', 'El lado derecho cuelga del brazo largo: cuenta el doble.'),
      'long-hook': L('The scale has a long hook too. What hangs there also counts twice.', 'La balanza también tiene un gancho largo. Lo que cuelga ahí cuenta el doble.'), 'pan-two': panTwo,
    },
    won: L('One side is twice as heavy as the other, and the sub goes down straight.', 'Un lado pesa el doble que el otro, y el submarino baja derecho.'),
  },
};
export const storyOf = (id: string) => STORIES[id];

/** The rules count in tens of kilos. */
export const KG = 10;

/* ---------- accidents ---------- */
export function troubleLine(t: Trouble): Line {
  if (t.fault === 'gives-way') return L(`Crack! ${PLACES[t.place].en.replace('the', 'The')} gives way and the luggage slides into the net.`, `¡Crac! ${PLACES[t.place].es.replace('el', 'El')} cede y el equipaje resbala hasta la red.`);
  if (t.fault === 'bobs') return L('The keel is too light. The sub bobs on the water like a cork.', 'La quilla pesa muy poco. El submarino se queda flotando como un corcho.');
  return t.side === 'left' ? L('The left side is too heavy. The sub leans over and comes back up.', 'El lado izquierdo pesa demasiado. El submarino se inclina y vuelve a subir.') : L('The right side is too heavy. The sub leans over and comes back up.', 'El lado derecho pesa demasiado. El submarino se inclina y vuelve a subir.');
}
/** What each piece could weigh, for the clerk's example. Where only one is different, only that one is told. */
export function worldLines(caseId: string, w: World): { piece: string; name: Line; kg: Line }[] {
  const c = caseOf(caseId), kg = weights(c, w), usual = caseId === 'lead' || caseId === 'odd' ? 2 : null;
  return c.room.pieces.filter((p) => kg[p] !== usual).map((p) => ({
    piece: p, name: pieceName(caseId, p),
    kg: usual ? (kg[p] > usual ? L('heavier than the others', `pesa más que ${caseId === 'lead' ? 'los' : 'las'} demás`) : L('lighter than the others', 'pesa menos que las demás')) : L(`${kg[p] * KG} kg`, `${kg[p] * KG} kg`),
  }));
}

/* ---------- machine ---------- */
export const TOOLS = {
  scale: L('The scale', 'La balanza'), long: L('The long hook', 'El gancho largo'),
  top: L('Top shelf test', 'Prueba del estante de arriba'), middle: L('Middle shelf test', 'Prueba del estante del medio'), keel: L('Keel test', 'Prueba de la quilla'),
} as const;
export const toolLine = (t: Tool): Line => (t.k === 'load' ? TOOLS[t.place as 'top'] : TOOLS[t.k]);
/** What is written on the plate of each place. */
export function plateOf(caseId: string, place: PlaceId): Line {
  const c = caseOf(caseId), p = c.room.places.find((x) => x.id === place)!, n = p.slots[1];
  const many = n === 1 ? L('1 piece', '1 pieza') : L(`${n} pieces`, `${n} piezas`);
  const limit = caseId !== 'lead' && p.most ? L(`up to ${p.most * KG} kg`, `hasta ${p.most * KG} kg`) : caseId !== 'lead' && p.least ? L(`${p.least * KG} kg or more`, `${p.least * KG} kg o más`) : c.room.boom && p.part === 'right' ? L('counts twice', 'cuenta el doble') : null;
  return limit ? L(`${many.en} · ${limit.en}`, `${many.es} · ${limit.es}`) : many;
}
export const LOAD_TITLE: Record<PlaceId, Line> = {
  keel: L('In the keel', 'En la quilla'), left: L('Left side', 'Lado izquierdo'), right: L('Right side', 'Lado derecho'), top: L('Top shelf', 'Estante de arriba'), middle: L('Middle shelf', 'Estante del medio'), quay: L('Stays on the quay', 'Se queda en el muelle'),
};

/* ---------- hints ---------- */
const count = (n: number) => (n === 1 ? L('one', 'una') : L(['', '', 'two', 'three', 'four'][n], ['', '', 'dos', 'tres', 'cuatro'][n]));
export function hintLine(h: Hint): Line {
  switch (h.k) {
    case 'check': return L(`Look at line ${h.entry + 1} on the board. Is that what the scale showed?`, `Mira la línea ${h.entry + 1} del tablero. ¿Es eso lo que mostró la balanza?`);
    case 'poor': return L(`Line ${h.entry + 1} is true, but the scale showed more than that.`, `La línea ${h.entry + 1} es verdad, pero la balanza mostró más que eso.`);
    case 'blank': return L(`Line ${h.entry + 1} is empty. Say what the scale showed.`, `La línea ${h.entry + 1} está vacía. Di qué mostró la balanza.`);
    case 'load': return L('The board says enough. Load the sub.', 'El tablero ya dice lo suficiente. Carga el submarino.');
    case 'place': return L(`Read the board again and think about ${PLACES[h.place].en}.`, `Vuelve a leer el tablero y piensa en ${PLACES[h.place].es}.`);
    case 'weigh': {
      if (h.tool.k === 'load') return h.left === 1 ? L(`Try one piece on the test for ${PLACES[h.tool.place].en}. Which one could still go there?`, `Prueba una pieza en ${PLACES[h.tool.place].es}. ¿Cuál podría ir ahí todavía?`) : L(`Try two pieces together on the test for ${PLACES[h.tool.place].en}.`, `Prueba dos piezas juntas en ${PLACES[h.tool.place].es}.`);
      if (h.tool.k === 'long') return L('Use the long hook. Which piece could be twice as heavy as another?', 'Usa el gancho largo. ¿Qué dos piezas podrían ser una el doble de la otra?');
      const a = count(Math.min(h.left, h.right)), b = count(Math.max(h.left, h.right));
      return h.left === h.right ? L(`Use the scale: ${a.en} against ${a.en}. Choose the ones you know least about.`, `Usa la balanza: ${a.es} contra ${a.es}. Elige las que menos conoces.`) : L(`Use the scale: ${a.en} against ${b.en}.`, `Usa la balanza: ${a.es} contra ${b.es}.`);
    }
  }
}

/* ---------- the notebook ---------- */
export type Rule = 'er' | 'est' | 'as' | 'too' | 'degree' | 'twice' | 'the-the';
export const RULE_OF: Record<Say, Rule> = {
  heavier: 'er', lighter: 'er', more: 'er', less: 'er', same: 'as', differ: 'as', as: 'as', 'not-as': 'as', slightly: 'degree', far: 'degree', twice: 'twice', 'more-twice': 'twice', 'less-twice': 'twice',
  heaviest: 'est', lightest: 'est', 'too-heavy': 'too', 'light-enough': 'too', 'heavy-enough': 'too', 'not-heavy-enough': 'too', 'rule-up': 'the-the', 'rule-down': 'the-the',
};
export const RULES: Record<Rule, { shape: string; means: Line; example: Line }> = {
  er: { shape: 'heavier than · weighs more than', means: L('Two things, and one has more.', 'Dos cosas, y una tiene más.'), example: L('My bag is heavier than yours.', 'Mi bolso pesa más que el tuyo.') },
  est: { shape: 'the heaviest of all', means: L('More than every other one. Be sure before you say it.', 'Más que cada una de las demás. Hay que estar seguro para decirlo.'), example: L('This is the lightest phone of all.', 'Este es el teléfono más liviano de todos.') },
  as: { shape: 'as heavy as · isn’t as heavy as', means: L('“As… as” says they are equal. “Isn’t as… as” says the first one has less.', '«As… as» dice que son iguales. «Isn’t as… as» dice que la primera tiene menos.'), example: L('A cat isn’t as heavy as a dog.', 'Un gato no pesa tanto como un perro.') },
  too: { shape: 'too heavy for · light enough for', means: L('“Too” goes before the adjective and is a problem. “Enough” goes after it and is good news.', '«Too» va antes del adjetivo y es un problema. «Enough» va después y es buena noticia.'), example: L('The sofa is too big for the lift, but the chair is small enough.', 'El sofá es demasiado grande para el ascensor, pero la silla cabe.') },
  degree: { shape: 'slightly heavier · far heavier', means: L('How much more: a little, or a lot.', 'Cuánto más: un poco o muchísimo.'), example: L('Today is slightly colder than yesterday.', 'Hoy hace un poco más de frío que ayer.') },
  twice: { shape: 'twice as heavy as', means: L('Exactly the double. “More than” or “less than” can go before “twice”.', 'Exactamente el doble. Delante de «twice» pueden ir «more than» o «less than».'), example: L('The new bridge is twice as long as the old one.', 'El puente nuevo mide el doble que el viejo.') },
  'the-the': { shape: 'the bigger…, the heavier…', means: L('Two things that change together.', 'Dos cosas que cambian a la vez.'), example: L('The more you practise, the easier it gets.', 'Cuanto más practicas, más fácil resulta.') },
};
export const WORDS: readonly Line[] = [
  L('ballast', 'lastre: peso que se pone para que baje derecho'), L('scale', 'balanza'), L('keel', 'quilla: la parte de abajo del submarino'), L('barrel', 'barril'), L('crate', 'caja de madera'), L('shelf', 'estante'),
  L('lead', 'plomo'), L('hollow', 'hueco'), L('luggage', 'equipaje'), L('lean', 'inclinarse'), L('lever', 'palanca'),
];
export { group };
