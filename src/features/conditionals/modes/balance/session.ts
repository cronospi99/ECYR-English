/* One case of Balance: what has been weighed, what the board says about it and where each piece goes.
   Pure functions: old session in, new session out. No text: only keys.

   fill the pans (free) -> weigh (1 tide) -> say what it showed (1 sentence) -> ... -> load the sub (free) -> pull the lever
   The board holds what was SAID, not what was seen. If the board does not prove the loading, the clerk does not sign it
   and shows another way it could be. If it proves it with something that was never shown, it goes wrong before everybody. */
import { caseOf, type BalanceLevel, type Case } from './cases';
import { allowed, complete, inPlace, measureId, placeOf, read, trouble, type Loading, type Measure, type PieceId, type PlaceId, type Reading, type Trouble } from './room';
import { claimsFor, meaning, plainClaim, readClaim, shady, slipsOf, troubleClaim, type Claim, type Slip } from './say';
import { both, createSolver, inside, isEmpty, sizeOfSet, type Worlds } from './solver';
import type { World } from '../worlds';

export type Random = () => number;
/** `again`: writing a second sentence about the same measure. */
export const COST = { measure: 1, again: 1, refused: 1, mishap: 2 } as const;
/** Tides over the best possible for 3 and 2 stars, and how many sentences can be taken back (null = all). */
export const LEVEL: Record<BalanceLevel, { three: number; two: number; undos: number | null }> = {
  easy: { three: 1, two: 3, undos: null }, medium: { three: 0, two: 3, undos: 2 }, hard: { three: 0, two: 3, undos: 1 },
};

/* ---------- a case, worked out once ---------- */
function createCase(def: Case) {
  const solver = createSolver(def.room), sets = new Map<string, Worlds>();
  const setOf = (id: string): Worlds => { let s = sets.get(id); if (!s) sets.set(id, (s = solver.setOf(meaning(def, readClaim(id))))); return s; };
  const optimum = solver.best(solver.everything).togo;
  const stars = (tides: number): 1 | 2 | 3 => (tides <= optimum + LEVEL[def.level].three ? 3 : tides <= optimum + LEVEL[def.level].two ? 2 : 1);
  const good = (l: Loading): Worlds => solver.setOf((w) => !trouble(def.room, l, w));
  /** The places the player fills, in the order they light up. */
  const open = def.only ? [def.only] : def.room.places.map((p) => p.id);
  return { def, solver, setOf, optimum, stars, good, open };
}
export type CaseRules = ReturnType<typeof createCase>;
const cache = new Map<string, CaseRules>();
export function caseRules(id: string): CaseRules {
  let r = cache.get(id);
  if (!r) cache.set(id, (r = createCase(caseOf(id))));
  return r;
}

/* ---------- the session ---------- */
export interface Card { claim: string; slip?: Slip }
/** One line of the board. */
export interface Entry {
  /** What was weighed and what the scale showed, or the accident that showed it. */
  seen: { k: 'measure'; m: Measure; reading: Reading } | { k: 'accident'; loading: Loading; trouble: Trouble };
  /** What is written, if anything. */
  claim: string | null;
  /** It still has its free sentence. */
  due: boolean;
  /** Cards already dealt: opening it again shows the same ones, while the rest of the board says the same. */
  cards?: { board: string; list: Card[] };
}
export type Tool = { k: 'scale' } | { k: 'long' } | { k: 'load'; place: PlaceId; limit: 'most' | 'least' };
export type Review = { type: 'form'; claim: string; slip: Slip } | { type: 'sense'; said: string; seen: string };
export type Phase =
  | { k: 'bench' }
  | { k: 'say'; entry: number; cards: Card[]; slip?: Slip; /** The broken card just tried. */ tried?: number }
  | { k: 'load' }
  /** The board does not prove it: a world where everything written is true and it goes wrong. */
  | { k: 'refused'; world: World; trouble: Trouble }
  /** These lines cannot all be true. */
  | { k: 'clash'; lines: number[] }
  /** It went wrong: because of these lines. */
  | { k: 'sink'; world: World; trouble: Trouble; lines: number[] }
  | { k: 'end'; world: World; stars: 1 | 2 | 3 };
export interface Session {
  caseId: string;
  entries: Entry[];
  tool: Tool;
  left: PieceId[];
  right: PieceId[];
  /** Where the pieces that are already in place go. */
  loading: Loading;
  /** The place being filled. */
  lit: PlaceId;
  spent: number;
  mishaps: number;
  /** Loadings that were already refused with the same board: asking again costs nothing. */
  paid: string[];
  /** Before each sentence or crossing out, newest last, and the tide it took. */
  history: { entries: Entry[]; cost: number }[];
  undosLeft: number | null;
  phase: Phase;
  review: Review[];
  sentences: number;
  firstTry: number;
}
export const rules = (s: Session) => caseRules(s.caseId);

export function newSession(caseId: string): Session {
  const r = caseRules(caseId);
  return { caseId, entries: [], tool: { k: 'scale' }, left: [], right: [], loading: {}, lit: r.open[0], spent: 0, mishaps: 0, paid: [], history: [], undosLeft: LEVEL[r.def.level].undos, phase: { k: 'bench' }, review: [], sentences: 0, firstTry: 0 };
}

/* ---------- what is known ---------- */
const sentenceOf = (c: Case, e: Entry): Claim => (e.seen.k === 'measure' ? plainClaim(c, e.seen.m, e.seen.reading) : troubleClaim(c, e.seen.loading, e.seen.trouble));
/** The worlds left by everything that was seen. */
export function truth(s: Session, but = -1): Worlds {
  const r = rules(s);
  return s.entries.reduce((w, e, i) => (i === but ? w : both(w, e.seen.k === 'measure' ? r.solver.setOf((x) => read(r.def.room, (e.seen as { m: Measure }).m, x) === (e.seen as { reading: Reading }).reading) : r.setOf(sentenceOf(r.def, e).id))), r.solver.everything);
}
/** The worlds left by everything that is written. */
export const written = (s: Session, but = -1): Worlds => s.entries.reduce((w, e, i) => (i === but || !e.claim ? w : both(w, rules(s).setOf(e.claim))), rules(s).solver.everything);
/** Lines that say something the scales never showed. */
export const unfounded = (s: Session): number[] => { const w = truth(s); return s.entries.flatMap((e, i) => (e.claim && !inside(w, rules(s).setOf(e.claim)) ? [i] : [])); };

/* ---------- the cards ---------- */
function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export type Worth = 'full' | 'poor' | 'false' | 'rash';
/** full = true and as much as the scale showed; poor = true, but it leaves something out; false = the scale shows the opposite;
    rash = it may be, nobody has seen it. null: it is not offered. */
export function worth(s: Session, entry: number, id: string): Worth | null {
  const r = rules(s), e = s.entries[entry], seen = truth(s), said = r.setOf(id), before = written(s, entry), c = readClaim(id);
  if (!isEmpty(both(seen, r.solver.setOf(shady(r.def, c))))) return null;
  if (inside(seen, said)) return inside(both(before, said), r.setOf(sentenceOf(r.def, e).id)) ? 'full' : 'poor';
  return isEmpty(both(seen, said)) ? 'false' : 'rash';
}
/** Three sentences that work and one that is broken. One says everything the scale showed; the others say something false, too
    much or too little. The broken one repeats the idea of any of the three, so that it gives nothing away. */
export function deal(s: Session, entry: number, rnd: Random): Card[] {
  const r = rules(s), e = s.entries[entry];
  if (e.seen.k !== 'measure') return [];
  const m = e.seen.m, on = m.k === 'scale' ? [...m.left, ...m.right] : m.pieces, of: Record<Worth, Claim[]> = { full: [], poor: [], false: [], rash: [] };
  for (const c of shuffle(claimsFor(r.def, m), rnd)) {
    const w = worth(s, entry, c.id);
    if (!w) continue;
    // "the heaviest" about something that is not on the scale: only when it is true
    if (w !== 'full' && (c.say === 'heaviest' || c.say === 'lightest') && !on.includes(c.a[0])) continue;
    of[w].push(c);
  }
  const plain = sentenceOf(r.def, e), out: Claim[] = [];
  const same = (a: Claim, b: Claim) => { const x = r.setOf(a.id), y = r.setOf(b.id); return inside(x, y) && inside(y, x); };
  const take = (list: readonly Claim[]) => {
    const left = list.filter((c) => !out.some((o) => same(o, c)));
    const pick = left.find((c) => !out.some((o) => o.say === c.say)) ?? left[0];
    if (pick) out.push(pick);
    return !!pick;
  };
  // a deduction that is worth as much as what was seen is good news: it comes out half of the time
  const bright = of.full.filter((c) => !same(c, plain));
  take(bright.length && rnd() < 0.5 ? bright : of.full.length ? of.full : [plain]);
  take(of.false);
  take(rnd() < 0.5 ? of.rash : of.poor);
  for (const list of [of.rash, of.poor, of.false]) if (out.length < 3) take(list);
  const model = out[Math.floor(rnd() * out.length)], slips = slipsOf(model);
  return shuffle<Card>([...out.map((c) => ({ claim: c.id })), { claim: model.id, slip: slips[Math.floor(rnd() * slips.length)] }], rnd);
}

/* ---------- moves ---------- */
const note = (s: Session, r: Review): Session => (s.review.some((x) => JSON.stringify(x) === JSON.stringify(r)) ? s : { ...s, review: [...s.review, r] });
/** Once a sentence has jammed, it has to be said well. */
const isFree = (s: Session) => s.phase.k !== 'end' && !(s.phase.k === 'say' && s.phase.slip);
const put = (s: Session, i: number, e: Entry) => s.entries.map((x, j) => (j === i ? e : x));
const most = (s: Session) => (s.tool.k === 'long' ? 1 : s.tool.k === 'load' ? rules(s).def.room.trial : rules(s).def.room.pan);

/** What can be used in this case. */
export function toolsOf(c: Case): Tool[] {
  const out: Tool[] = [{ k: 'scale' }];
  if (c.room.longArm) out.push({ k: 'long' });
  if (c.room.trial) for (const p of c.room.places) for (const limit of ['most', 'least'] as const) if (p[limit] !== undefined) out.push({ k: 'load', place: p.id, limit });
  return out;
}
export function choose(s: Session, tool: Tool): Session {
  if (!isFree(s)) return s;
  const n: Session = { ...s, tool, phase: { k: 'bench' } }, top = most(n);
  return { ...n, left: s.left.slice(0, top), right: tool.k === 'load' ? [] : s.right.slice(0, top) };
}
/** Touches a piece on the bench: shelf -> left pan -> right pan -> shelf again. A full pan is skipped. */
export function touch(s: Session, p: PieceId): Session {
  if (s.phase.k !== 'bench' || !rules(s).def.room.pieces.includes(p)) return s;
  const top = most(s), without = (g: PieceId[]) => g.filter((x) => x !== p), was = s.left.includes(p) ? 'left' : s.right.includes(p) ? 'right' : 'shelf', left = without(s.left), right = without(s.right);
  const fits = { left: left.length < top, right: s.tool.k !== 'load' && right.length < top };
  const to = was === 'shelf' ? (fits.left ? 'left' : fits.right ? 'right' : 'shelf') : was === 'left' ? (fits.right ? 'right' : 'shelf') : 'shelf';
  return { ...s, left: to === 'left' ? [...left, p] : left, right: to === 'right' ? [...right, p] : right };
}
export const empty = (s: Session): Session => (s.phase.k === 'bench' ? { ...s, left: [], right: [] } : s);
/** What is ready to be weighed, or null. */
export function measureOf(s: Session): Measure | null {
  const m: Measure = s.tool.k === 'load' ? { k: 'load', pieces: s.left, place: s.tool.place, limit: s.tool.limit } : { k: 'scale', left: s.left, right: s.right, ...(s.tool.k === 'long' ? { long: true } : {}) };
  return allowed(rules(s).def.room, m) ? m : null;
}
const sameMeasure = (a: Measure, b: Measure) => { const key = (m: Measure) => (m.k === 'scale' ? [m.left, m.right].map((g) => [...g].sort().join('+'))[m.long ? 'slice' : 'sort']().join('|') + (m.long ? '*' : '') : measureId({ ...m, pieces: [...m.pieces].sort() })); return key(a) === key(b); };
/** The line of the board about this same measure, or -1. */
export const already = (s: Session) => { const m = measureOf(s); return m ? s.entries.findIndex((e) => e.seen.k === 'measure' && sameMeasure(e.seen.m, m)) : -1; };

/** Weighs what is on the pans: the scale answers, and it can be told once for free. */
export function weigh(s: Session, rnd: Random = Math.random): Session {
  const m = s.phase.k === 'bench' ? measureOf(s) : null;
  if (!m || already(s) >= 0) return s;
  const reading = rules(s).solver.reply(truth(s), m), entry = s.entries.length;
  const n: Session = { ...s, spent: s.spent + COST.measure, entries: [...s.entries, { seen: { k: 'measure', m, reading }, claim: null, due: true }] };
  return open(n, entry, rnd);
}
/** Opens a line of the board to write it, or to write it again. */
export function open(s: Session, entry: number, rnd: Random = Math.random): Session {
  const e = s.entries[entry];
  if (!isFree(s) || !e || e.seen.k !== 'measure') return s;
  const board = s.entries.map((x, i) => (i === entry ? '' : x.claim ?? '')).join(), cards = e.cards?.board === board ? e.cards.list : deal(s, entry, rnd);
  return { ...s, entries: put(s, entry, { ...e, cards: { board, list: cards } }), phase: { k: 'say', entry, cards } };
}
/** What the next sentence about this line costs. */
export const priceOf = (e: Entry) => (e.due ? 0 : COST.again);
export function answer(s: Session, i: number): Session {
  const p = s.phase, card = p.k === 'say' ? p.cards[i] : undefined;
  if (p.k !== 'say' || !card) return s;
  // A broken sentence jams the machine; it costs no tide.
  if (card.slip) return note({ ...s, phase: { ...p, slip: card.slip, tried: i } }, { type: 'form', claim: card.claim, slip: card.slip });
  // Any other is written as it is, true or not: the sub will tell.
  const e = s.entries[p.entry];
  return {
    ...s, spent: s.spent + priceOf(e), history: [...s.history, { entries: s.entries, cost: priceOf(e) }],
    entries: put(s, p.entry, { ...e, claim: card.claim, due: false, cards: undefined }), left: [], right: [], phase: { k: 'bench' }, sentences: s.sentences + 1, firstTry: s.firstTry + (p.slip ? 0 : 1),
  };
}
/** Crosses a line out. Free: the tide it cost is not given back. What was seen is still there, to be told again. */
export function strike(s: Session, entry: number): Session {
  const e = s.entries[entry];
  if (!isFree(s) || !e?.claim || e.seen.k !== 'measure') return s;
  return { ...s, history: [...s.history, { entries: s.entries, cost: 0 }], entries: put(s, entry, { ...e, claim: null, cards: undefined }), phase: s.phase.k === 'load' ? s.phase : { k: 'bench' } };
}
export const canUndo = (s: Session) => isFree(s) && s.history.length > 0 && s.undosLeft !== 0;
/** Takes back the last sentence (and the tide of writing it again) or the last crossing out. What was seen stays seen and paid. */
export function undo(s: Session): Session {
  if (!canUndo(s)) return s;
  const h = s.history[s.history.length - 1];
  return { ...s, entries: [...h.entries, ...s.entries.slice(h.entries.length)], spent: s.spent - h.cost, history: s.history.slice(0, -1), undosLeft: s.undosLeft === null ? null : s.undosLeft - 1, phase: { k: 'bench' } };
}

/* ---------- loading the sub ---------- */
export const toLoad = (s: Session): Session => (isFree(s) ? { ...s, phase: { k: 'load' } } : s);
/** Back to the scale. */
export const back = (s: Session): Session => (isFree(s) ? { ...s, phase: { k: 'bench' } } : s);
const room = (s: Session) => rules(s).def.room;
const full = (s: Session, l: Loading, id: PlaceId) => inPlace(room(s), l, id).length >= placeOf(room(s), id).slots[1];
export const light = (s: Session, place: PlaceId): Session => (s.phase.k === 'load' && rules(s).open.includes(place) ? { ...s, lit: place } : s);
/** Puts a piece in the lit place, or takes it out of the one where it is. */
export function stow(s: Session, p: PieceId): Session {
  if (s.phase.k !== 'load' || !room(s).pieces.includes(p)) return s;
  const r = rules(s);
  if (s.loading[p]) { const l = { ...s.loading }; const was = l[p]; delete l[p]; return { ...s, loading: l, lit: was }; }
  let l: Record<PieceId, PlaceId> = { ...s.loading };
  // only one piece to choose: the new one takes the place of the old one
  if (r.def.only && full(s, l, s.lit)) l = {};
  if (full(s, l, s.lit)) return s;
  l[p] = s.lit;
  const next = full(s, l, s.lit) ? r.open.find((id) => !full(s, l, id)) ?? s.lit : s.lit;
  return { ...s, loading: l, lit: next };
}
/** The whole loading: where only one thing is chosen, the rest goes where it has to. */
export function whole(s: Session): Loading | null {
  const r = rules(s), l: Record<PieceId, PlaceId> = { ...s.loading };
  if (r.def.only) {
    if (!full(s, l, r.def.only)) return null;
    for (const p of r.def.room.pieces) if (!l[p]) l[p] = r.def.room.places.find((x) => x.id !== r.def.only && !full(s, l, x.id))!.id;
  }
  return complete(r.def.room, l) ? l : null;
}
const first = (r: CaseRules, w: Worlds): World => r.solver.list(w)[0];
/** The fewest lines that cannot all be true. */
function clash(s: Session): number[] {
  const r = rules(s), lines = s.entries.flatMap((e, i) => (e.claim ? [i] : []));
  for (let n = 1; n <= lines.length; n++) {
    const pick = (from: number, now: number[], w: Worlds): number[] | null => {
      if (isEmpty(w)) return now;
      if (now.length === n) return null;
      for (let i = from; i < lines.length; i++) { const got = pick(i + 1, [...now, lines[i]], both(w, r.setOf(s.entries[lines[i]].claim!))); if (got) return got; }
      return null;
    };
    const got = pick(0, [], r.solver.everything);
    if (got) return got;
  }
  return [];
}
/** Pulls the lever: the clerk reads the board first. */
export function pull(s: Session): Session {
  const l = s.phase.k === 'load' ? whole(s) : null;
  if (!l) return s;
  const r = rules(s), good = r.good(l), said = written(s), seen = truth(s), bad = (w: Worlds): Worlds => w.map((x, i) => x & ~good[i]);
  const key = JSON.stringify([r.def.room.pieces.map((p) => l[p]), s.entries.map((e) => e.claim)]), free = s.paid.includes(key);
  const pay = (cost: number): Session => ({ ...s, spent: s.spent + (free ? 0 : cost), paid: free ? s.paid : [...s.paid, key] });
  if (isEmpty(said)) return { ...pay(COST.refused), phase: { k: 'clash', lines: clash(s) } };
  if (!inside(said, good)) {
    // better an example that could still be true
    const honest = bad(both(said, seen)), world = first(r, isEmpty(honest) ? bad(said) : honest);
    return { ...pay(COST.refused), phase: { k: 'refused', world, trouble: trouble(r.def.room, l, world)! } };
  }
  if (inside(seen, good)) { const n = s; return { ...n, phase: { k: 'end', world: first(r, seen), stars: r.stars(n.spent) } }; }
  const lines = unfounded(s), world = first(r, bad(seen)), t = trouble(r.def.room, l, world)!;
  let n: Session = { ...pay(COST.mishap), mishaps: s.mishaps + 1, phase: { k: 'sink', world, trouble: t, lines } };
  for (const i of lines) n = note(n, { type: 'sense', said: s.entries[i].claim!, seen: sentenceOf(r.def, s.entries[i]).id });
  // the accident showed something: it stays on the board
  const entry: Entry = { seen: { k: 'accident', loading: l, trouble: t }, claim: null, due: false };
  entry.claim = troubleClaim(r.def, l, t).id;
  return { ...n, entries: [...s.entries, entry] };
}

/* ---------- help ---------- */
/** Help on request: what to do next and what to look at, never what to say. */
export type Hint =
  /** This line does not say what the scale showed / leaves something out / has nothing written. */
  | { k: 'check' | 'poor' | 'blank'; entry: number }
  /** What to use and how many pieces on each side. */
  | { k: 'weigh'; tool: Tool; left: number; right: number }
  | { k: 'load' }
  /** This place is not right yet. */
  | { k: 'place'; place: PlaceId };
export function hint(s: Session): Hint | null {
  if (s.phase.k === 'end' || s.phase.k === 'say') return null;
  const r = rules(s), wrong = unfounded(s);
  if (wrong.length) return { k: 'check', entry: wrong[0] };
  const seen = truth(s), said = written(s), proven = r.solver.loadings.filter((x) => inside(said, x.good)).map((x) => x.l);
  if (proven.length) {
    if (s.phase.k !== 'load') return { k: 'load' };
    const off = (l: Loading) => r.def.room.pieces.filter((p) => s.loading[p] && s.loading[p] !== l[p]), near = proven.reduce((a, b) => (off(b).length < off(a).length ? b : a)), bad = off(near)[0];
    return { k: 'place', place: bad ? s.loading[bad] : s.lit };
  }
  const blank = s.entries.findIndex((e) => !e.claim);
  if (blank >= 0) return { k: 'blank', entry: blank };
  const poor = s.entries.findIndex((e) => !inside(r.setOf(e.claim!), r.setOf(sentenceOf(r.def, e).id)) && !inside(said, r.setOf(sentenceOf(r.def, e).id)));
  if (poor >= 0) return { k: 'poor', entry: poor };
  const next = r.solver.best(seen).next;
  if (!next || next.k === 'fit') return { k: 'load' };
  return next.k === 'load' ? { k: 'weigh', tool: { k: 'load', place: next.place, limit: next.limit }, left: next.pieces.length, right: 0 } : { k: 'weigh', tool: { k: next.long ? 'long' : 'scale' }, left: next.left.length, right: next.right.length };
}
/** How many possibilities the board leaves: for the music and the gauge. */
export const openWorlds = (s: Session) => sizeOfSet(written(s)) / Math.max(1, rules(s).solver.worlds.length);
export { caseOf };
