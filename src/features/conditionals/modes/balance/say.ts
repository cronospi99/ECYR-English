/* What can be said about what the scale shows, and exactly what each sentence promises. No words here: see text.ts.

   heavier / more / lighter / less   one side weighs more                  not-as      A isn't as heavy as B: it is lighter
   same / as                         both weigh the same                   differ      they do not weigh the same (true and poor)
   slightly / far                    the colour of the dial: 1-2 or more   heaviest / lightest   more or less than each of the others
   twice / more-twice / less-twice   against the double, exactly           rule-up / rule-down   the law of a whole set of barrels
   too-heavy / light-enough          against the most a shelf holds        heavy-enough / not-heavy-enough   against the least a place needs */
import type { Prop, World } from '../worlds';
import type { Case } from './cases';
import { LONG_ARM, SLIGHT, placeOf, weightOf, type Measure, type PieceId, type PlaceId, type Reading, type Trouble } from './room';

export type Say =
  | 'heavier' | 'lighter' | 'more' | 'less' | 'same' | 'as' | 'not-as' | 'differ' | 'slightly' | 'far' | 'twice' | 'more-twice' | 'less-twice'
  | 'heaviest' | 'lightest' | 'too-heavy' | 'light-enough' | 'heavy-enough' | 'not-heavy-enough' | 'rule-up' | 'rule-down';
/** A sentence: what is said of `a`, against `b` or against a place. */
export interface Claim { id: string; say: Say; a: readonly PieceId[]; b: readonly PieceId[]; place?: PlaceId }
export function claim(say: Say, a: readonly PieceId[] = [], b: readonly PieceId[] = [], place?: PlaceId): Claim {
  return { id: [say, a.join('+'), b.join('+'), place ?? ''].join(':'), say, a, b, place };
}
export function readClaim(id: string): Claim {
  const [say, a, b, place] = id.split(':'), list = (s: string) => (s ? s.split('+') : []);
  return claim(say as Say, list(a), list(b), place || undefined);
}

/** When the sentence is true. */
export function meaning(c: Case, { say, a, b, place }: Claim): Prop {
  const r = c.room, W = (w: World, g: readonly PieceId[]) => weightOf(r, w, g), d = (w: World) => W(w, a) - W(w, b), others = (w: World, f: (x: number) => boolean) => r.pieces.every((p) => a.includes(p) || f(W(w, [p])));
  switch (say) {
    case 'heavier': case 'more': return (w) => d(w) > 0;
    case 'lighter': case 'less': case 'not-as': return (w) => d(w) < 0;
    case 'same': case 'as': return (w) => d(w) === 0;
    case 'differ': return (w) => d(w) !== 0;
    case 'slightly': return (w) => d(w) > 0 && d(w) <= SLIGHT;
    case 'far': return (w) => d(w) > SLIGHT;
    case 'twice': return (w) => W(w, a) === LONG_ARM * W(w, b);
    case 'more-twice': return (w) => W(w, a) > LONG_ARM * W(w, b);
    case 'less-twice': return (w) => W(w, a) < LONG_ARM * W(w, b);
    case 'heaviest': return (w) => others(w, (x) => x < W(w, a));
    case 'lightest': return (w) => others(w, (x) => x > W(w, a));
    case 'too-heavy': return (w) => W(w, a) > placeOf(r, place!).most!;
    case 'light-enough': return (w) => W(w, a) <= placeOf(r, place!).most!;
    case 'heavy-enough': return (w) => W(w, a) >= placeOf(r, place!).least!;
    case 'not-heavy-enough': return (w) => W(w, a) < placeOf(r, place!).least!;
    case 'rule-up': return (w) => c.law!.every((p, i) => !i || (w[c.law![i - 1]] as number) < (w[p] as number));
    case 'rule-down': return (w) => c.law!.every((p, i) => !i || (w[c.law![i - 1]] as number) > (w[p] as number));
  }
}
/** False, but somebody could defend it ("as heavy as" can mean "at least as heavy as"): never offered. */
export function shady(c: Case, { say, a, b }: Claim): Prop {
  const W = (w: World, g: readonly PieceId[]) => weightOf(c.room, w, g);
  if (say === 'as') return (w) => W(w, a) > W(w, b);
  if (say === 'twice') return (w) => W(w, a) > LONG_ARM * W(w, b);
  return () => false;
}

const PAIRS: readonly Say[] = ['heavier', 'lighter', 'more', 'less', 'same', 'as', 'not-as', 'differ', 'slightly', 'far'], DOUBLES: readonly Say[] = ['twice', 'more-twice', 'less-twice'];
/** Same both ways round: "A weighs the same as B". */
const EVEN: readonly Say[] = ['same', 'differ'];
/** Everything that can be said in front of a measure. */
export function claimsFor(c: Case, m: Measure): Claim[] {
  const out: Claim[] = [], can = (s: Say) => c.says.includes(s);
  if (m.k === 'load') {
    // the other places too: what one shelf shows says something, or nothing, about the next
    for (const p of c.room.places) for (const s of (p.most !== undefined ? ['too-heavy', 'light-enough'] : p.least !== undefined ? ['heavy-enough', 'not-heavy-enough'] : []) as Say[]) if (can(s)) out.push(claim(s, m.pieces, [], p.id));
    if (m.pieces.length === 1) for (const s of ['heaviest', 'lightest'] as const) if (can(s)) out.push(claim(s, m.pieces));
    return out;
  }
  if (m.k === 'fit') return out;
  for (const [a, b] of [[m.left, m.right], [m.right, m.left]]) for (const s of PAIRS) if (can(s) && !(EVEN.includes(s) && a === m.right)) out.push(claim(s, a, b));
  // the double is only about what hangs from the long hook
  if (m.long) for (const s of DOUBLES) if (can(s)) out.push(claim(s, m.left, m.right));
  for (const s of ['heaviest', 'lightest'] as const) if (can(s)) for (const p of c.room.pieces) out.push(claim(s, [p]));
  if (c.law && [...m.left, ...m.right].filter((p) => c.law!.includes(p)).length > 1) for (const s of ['rule-up', 'rule-down'] as const) if (can(s)) out.push(claim(s));
  return out;
}
/** The sentence that says all that a reading shows, in the grammar of the case. */
export function plainClaim(c: Case, m: Measure, x: Reading): Claim {
  const first = (...s: Say[]) => s.find((k) => c.says.includes(k)) ?? s[0];
  if (m.k === 'load') return claim(m.limit === 'most' ? (x === 'yes' ? 'light-enough' : 'too-heavy') : x === 'yes' ? 'heavy-enough' : 'not-heavy-enough', m.pieces, [], m.place);
  if (m.k === 'fit') throw new Error('nothing is said about openings');
  if (m.long) return claim(x === 'level' ? 'twice' : x === 'left' ? 'more-twice' : 'less-twice', m.left, m.right);
  if (x === 'level') return claim(first('as', 'same'), m.left, m.right);
  const [a, b] = x.startsWith('left') ? [m.left, m.right] : [m.right, m.left];
  return claim(x.endsWith('slightly') ? 'slightly' : x.endsWith('far') ? 'far' : 'heavier', a, b);
}
/** An accident teaches too: what it showed, as a sentence. */
export function troubleClaim(c: Case, l: Readonly<Record<PieceId, PlaceId>>, t: Trouble): Claim {
  const at = (f: (id: PlaceId) => boolean) => c.room.pieces.filter((p) => f(l[p])), part = (k: string) => at((id) => placeOf(c.room, id).part === k);
  if (t.fault === 'gives-way') return claim('too-heavy', at((id) => id === t.place), [], t.place);
  if (t.fault === 'bobs') return claim('not-heavy-enough', at((id) => id === t.place), [], t.place);
  const left = part('left'), right = part('right');
  if (c.room.boom) return claim(t.side === 'left' ? 'more-twice' : 'less-twice', left, right);
  return t.side === 'left' ? claim('heavier', left, right) : claim('heavier', right, left);
}

/** Wrong forms that can be offered: the idea is right and the sentence does not work in any English.
    - double: «is MORE HEAVIER than»              - that: «heavier THAT the bell»
    - as-than: «as heavy THAN», «twice as heavy THAN»   - as-missing: «as heavy the bell»     - twice-bare: «is twice HEAVY as»
    - same-that: «weighs the same THAT»           - very: «is VERY heavier than»            - slight: «is SLIGHT heavier than»
    - er-of-all: «is the HEAVIER of all»          - too-much: «is TOO MUCH heavy for»       - enough-first: «is ENOUGH LIGHT for»
    - to-for: «too heavy TO the top shelf»        - rule-the: «The bigger the barrel, HEAVIER it is»   - rule-est: «The BIGGEST the barrel, the HEAVIEST it is»
    Not used, because somebody says it: «twice heavier than», «two times heavier», «is heaviest», «isn't so heavy as», «the most heavy», «more heavy than». */
export type Slip = 'double' | 'that' | 'as-than' | 'as-missing' | 'twice-bare' | 'same-that' | 'very' | 'slight' | 'er-of-all' | 'too-much' | 'enough-first' | 'to-for' | 'rule-the' | 'rule-est';
const SLIPS: Record<Say, readonly Slip[]> = {
  heavier: ['double', 'that'], lighter: ['double', 'that'], more: ['that'], less: ['that'], same: ['same-that'], differ: ['same-that'],
  as: ['as-than', 'as-missing'], 'not-as': ['as-than', 'as-missing'], slightly: ['slight', 'that'], far: ['very', 'that'],
  twice: ['as-than', 'twice-bare'], 'more-twice': ['as-than', 'twice-bare'], 'less-twice': ['as-than', 'twice-bare'], heaviest: ['er-of-all'], lightest: ['er-of-all'],
  'too-heavy': ['too-much', 'to-for'], 'light-enough': ['enough-first', 'to-for'], 'heavy-enough': ['enough-first', 'to-for'], 'not-heavy-enough': ['enough-first', 'to-for'],
  'rule-up': ['rule-the', 'rule-est'], 'rule-down': ['rule-the', 'rule-est'],
};
export const slipsOf = (c: Claim): readonly Slip[] => SLIPS[c.say];
