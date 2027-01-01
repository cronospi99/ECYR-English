/* The sentences of The Ballast Room, right and broken, built from their parts. `es` is the help shown on request.
   What each sentence promises is in say.ts. Two or more things on one side are always "together": what the scale shows is
   their weight in all, not the weight of each. */
import type { Line } from '../../sentences';
import type { Tx } from '@/lib/gameLang';
import { caseOf } from './cases';
import type { PieceId, PlaceId } from './room';
import { readClaim, type Slip } from './say';

export interface BrokenLine extends Line { why: Tx; fix: Line }

/* ---------- things ---------- */
/** What the nine numbered pieces are in each case. */
const NUMBER: Record<string, { one: string; many: string; es: string; esMany: string }> = {
  lead: { one: 'barrel', many: 'barrels', es: 'el barril', esMany: 'los barriles' },
  odd: { one: 'crate', many: 'crates', es: 'la caja', esMany: 'las cajas' },
};
export const THINGS: Record<string, { en: string; es: string }> = {
  anchor: { en: 'the anchor', es: 'el ancla' }, bell: { en: 'the bell', es: 'la campana' }, wheel: { en: 'the wheel', es: 'el timón' },
  lantern: { en: 'the lantern', es: 'el farol' }, horn: { en: 'the horn', es: 'la bocina' },
  trunk: { en: 'the trunk', es: 'el baúl' }, sack: { en: 'the sack', es: 'el saco' }, drum: { en: 'the drum', es: 'el bidón' },
  basket: { en: 'the basket', es: 'la canasta' }, suitcase: { en: 'the suitcase', es: 'la maleta' },
  small: { en: 'the small barrel', es: 'el barril pequeño' }, medium: { en: 'the medium barrel', es: 'el barril mediano' }, big: { en: 'the big barrel', es: 'el barril grande' },
};
const SIZES = ['small', 'medium', 'big'], SIZES_ES: Record<string, string> = { small: 'pequeño', medium: 'mediano', big: 'grande' };
const numberOf = (p: PieceId) => Number(p.slice(1));
const listEn = (l: readonly string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const listEs = (l: readonly string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

/** One or more pieces, always in the same order: "barrels 1, 2 and 5", "the anchor and the bell", "the small and medium barrels". */
export function group(caseId: string, pieces: readonly PieceId[]): Line {
  const order = caseOf(caseId).room.pieces, g = [...pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b)), n = NUMBER[caseId];
  if (n) { const list = g.map((p) => String(numberOf(p))); return g.length === 1 ? { en: `${n.one} ${list[0]}`, es: `${n.es} ${list[0]}` } : { en: `${n.many} ${listEn(list)}`, es: `${n.esMany} ${listEs(list)}` }; }
  const sizes = g.filter((p) => SIZES.includes(p)), rest = g.filter((p) => !SIZES.includes(p));
  const barrels = sizes.length > 1 ? [{ en: `the ${listEn(sizes)} barrels`, es: `los barriles ${listEs(sizes.map((p) => SIZES_ES[p]))}` }] : sizes.map((p) => THINGS[p]);
  const all = [...barrels, ...rest.map((p) => THINGS[p])];
  // with "and" already inside, the second "and" needs a comma
  const join = (l: string[], and: string) => (barrels.length && sizes.length > 1 && l.length > 1 ? `${l[0]}, ${and} ${l.slice(1).join(` ${and} `)}` : l.length < 3 ? l.join(` ${and} `) : `${l.slice(0, -1).join(', ')} ${and} ${l[l.length - 1]}`);
  return { en: join(all.map((x) => x.en), 'and'), es: join(all.map((x) => x.es), 'y') };
}
/** Short name for a button. */
export function pieceName(caseId: string, p: PieceId): Line {
  const n = NUMBER[caseId];
  if (n) return { en: `${n.one} ${numberOf(p)}`, es: `${n.es.replace(/^(el|la) /, '')} ${numberOf(p)}` };
  const t = THINGS[p];
  return { en: t.en.replace(/^the /, ''), es: t.es.replace(/^(el|la) /, '') };
}
export const PLACES: Record<PlaceId, Line> = {
  top: { en: 'the top shelf', es: 'el estante de arriba' }, middle: { en: 'the middle shelf', es: 'el estante del medio' }, keel: { en: 'the keel', es: 'la quilla' },
  left: { en: 'the left side', es: 'el lado izquierdo' }, right: { en: 'the right side', es: 'el lado derecho' }, quay: { en: 'the quay', es: 'el muelle' },
};

/* ---------- sentences ---------- */
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
interface Parts { /** Subject, verb and the rest. */ s: string; v: string; rest: string; front: string; end: string; es: string }
function parts(caseId: string, id: string): Parts {
  const { say, a, b, place } = readClaim(id), A = group(caseId, a), B = group(caseId, b), P = place ? PLACES[place] : null, many = a.length > 1;
  const is = many ? 'are' : 'is', isnt = many ? 'aren’t' : 'isn’t', weigh = many ? 'weigh' : 'weighs', pesa = many ? 'pesan' : 'pesa';
  const front = many ? 'Together, ' : '', end = !many && b.length > 1 ? ' together' : '', total = many ? 'En total, ' : '', juntos = !many && b.length > 1 ? ` junt${ending(caseId, b)}` : '';
  const of = (v: string, rest: string, es: string): Parts => ({ s: A.en, v, rest, front, end, es: capital(`${total}${A.es} ${es}${juntos}.`) });
  switch (say) {
    case 'heavier': return of(is, `heavier than ${B.en}`, `${pesa} más que ${B.es}`);
    case 'lighter': return of(is, `lighter than ${B.en}`, `${pesa} menos que ${B.es}`);
    case 'more': return of(weigh, `more than ${B.en}`, `${pesa} más que ${B.es}`);
    case 'less': return of(weigh, `less than ${B.en}`, `${pesa} menos que ${B.es}`);
    case 'same': return of(weigh, `the same as ${B.en}`, `${pesa} lo mismo que ${B.es}`);
    case 'differ': return of(many ? 'don’t weigh' : 'doesn’t weigh', `the same as ${B.en}`, `no ${pesa} lo mismo que ${B.es}`);
    case 'as': return of(is, `as heavy as ${B.en}`, `${pesa} tanto como ${B.es}`);
    case 'not-as': return of(isnt, `as heavy as ${B.en}`, `no ${pesa} tanto como ${B.es}`);
    case 'slightly': return of(is, `slightly heavier than ${B.en}`, `${pesa} un poco más que ${B.es}`);
    case 'far': return of(is, `far heavier than ${B.en}`, `${pesa} muchísimo más que ${B.es}`);
    case 'twice': return of(is, `twice as heavy as ${B.en}`, `${pesa} el doble que ${B.es}`);
    case 'more-twice': return of(is, `more than twice as heavy as ${B.en}`, `${pesa} más del doble que ${B.es}`);
    case 'less-twice': return of(is, `less than twice as heavy as ${B.en}`, `${pesa} menos del doble que ${B.es}`);
    case 'heaviest': return of(is, 'the heaviest of all', 'es lo que más pesa de todo');
    case 'lightest': return of(is, 'the lightest of all', 'es lo que menos pesa de todo');
    case 'too-heavy': return of(is, `too heavy for ${P!.en}`, `${pesa} demasiado para ${P!.es}`);
    case 'light-enough': return of(is, `light enough for ${P!.en}`, `${many ? 'son' : 'es'} lo bastante livian${ending(caseId, a)} para ${P!.es}`);
    case 'heavy-enough': return of(is, `heavy enough for ${P!.en}`, `${pesa} lo suficiente para ${P!.es}`);
    case 'not-heavy-enough': return of(isnt, `heavy enough for ${P!.en}`, `no ${pesa} lo suficiente para ${P!.es}`);
    case 'rule-up': return { s: 'The bigger the barrel,', v: 'the heavier', rest: 'it is', front: '', end: '', es: 'Cuanto más grande es el barril, más pesa.' };
    case 'rule-down': return { s: 'The bigger the barrel,', v: 'the lighter', rest: 'it is', front: '', end: '', es: 'Cuanto más grande es el barril, menos pesa.' };
  }
}
const FEMALE = ['bell', 'horn', 'basket', 'suitcase', 'anchor'];
/** The ending of a Spanish adjective for these things: -o, -a, -os, -as. */
const ending = (caseId: string, a: readonly PieceId[]) => (a.every((p) => FEMALE.includes(p) || caseId === 'odd') ? 'a' : 'o') + (a.length > 1 ? 's' : '');
const write = (p: Parts, s = p.s, v = p.v, rest = p.rest) => `${capital(`${p.front}${s} ${v} ${rest}`.trim())}${p.end}.`;
/** A right sentence. */
export function balanceLine(caseId: string, id: string): Line { const p = parts(caseId, id); return { en: write(p), es: p.es }; }

/** A broken card, with why and the same sentence corrected. Only for the slips of slipsOf(). */
export function brokenLine(caseId: string, id: string, slip: Slip): BrokenLine {
  const p = parts(caseId, id), fix = balanceLine(caseId, id), { say } = readClaim(id), swap = (from: string, to: string) => { const rest = p.rest.replace(from, to); if (rest === p.rest) throw new Error(`No "${slip}" in "${p.rest}"`); return write(p, p.s, p.v, rest); };
  const adj = say === 'lighter' || say === 'light-enough' || say === 'lightest' || say === 'rule-down' ? 'light' : 'heavy', er = adj === 'light' ? 'lighter' : 'heavier', est = adj === 'light' ? 'lightest' : 'heaviest';
  const out = (en: string, why: Tx): BrokenLine => ({ en, es: fix.es, why, fix });
  switch (slip) {
    case 'double': return out(swap(er, `more ${er}`), [`Short adjectives take -er and no "more": "${er} than".`, `Los adjetivos cortos llevan -er, sin "more": "${er} than".`]);
    case 'that': return out(swap('than', 'that'), ['Use "than" to compare, not "that".', 'Para comparar se usa "than", no "that".']);
    case 'as-than': return out(swap('heavy as', 'heavy than'), ['"As" goes with "as": "as heavy as".', '"As" va con otro "as": "as heavy as".']);
    case 'as-missing': return out(swap('heavy as', 'heavy'), ['The second "as" is missing: "as heavy as".', 'Falta el segundo "as": "as heavy as".']);
    case 'twice-bare': return out(swap('twice as heavy', 'twice heavy'), ['After "twice" you need both: "twice as heavy as".', 'Después de "twice" van los dos "as": "twice as heavy as".']);
    case 'same-that': return out(swap('same as', 'same that'), ['"The same" goes with "as": "the same as".', '"The same" va con "as": "the same as".']);
    case 'very': return out(swap('far heavier', 'very heavier'), ['"Very" can’t go before "heavier". Use "far" or "much".', '"Very" no va delante de "heavier". Se usa "far" o "much".']);
    case 'slight': return out(swap('slightly', 'slight'), ['Before an adjective use "slightly", with -ly.', 'Delante de un adjetivo va "slightly", con -ly.']);
    case 'er-of-all': return out(swap(est, er), [`With "of all" use the superlative: "the ${est}".`, `Con "of all" va el superlativo: "the ${est}".`]);
    case 'too-much': return out(swap('too heavy', 'too much heavy'), ['Before an adjective use only "too": "too heavy".', 'Delante de un adjetivo va solo "too": "too heavy".']);
    case 'enough-first': return out(swap(`${adj} enough`, `enough ${adj}`), [`"Enough" goes after the adjective: "${adj} enough".`, `"Enough" va después del adjetivo: "${adj} enough".`]);
    case 'to-for': return out(swap(' for ', ' to '), [`Before a thing use "for": "${say === 'too-heavy' ? 'too heavy' : `${adj} enough`} for ${PLACES[readClaim(id).place!].en}".`, `Delante de una cosa va "for": "${say === 'too-heavy' ? 'too heavy' : `${adj} enough`} for ${PLACES[readClaim(id).place!].en}".`]);
    case 'rule-the': return out(write(p, p.s, er), [`This pattern needs "the" twice: "the bigger…, the ${er}…".`, `Esta estructura lleva "the" dos veces: "the bigger…, the ${er}…".`]);
    case 'rule-est': return out(write(p, 'The biggest the barrel,', `the ${est}`), [`This pattern uses two comparatives: "the bigger…, the ${er}…".`, `Esta estructura lleva dos comparativos: "the bigger…, the ${er}…".`]);
  }
}
