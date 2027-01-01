/* One case of Testimony: what has been heard, what the file says about it and who is marked as a liar.
   Pure functions: old session in, new session out. No text: only keys.

   call a tube (1 tide) -> file what was said (1 sentence) -> ... -> tie two records that cannot both be true -> new lines open
   -> ... -> mark every witness -> seal the file
   The file holds what was WRITTEN, not what was heard. A bad record hides a contradiction or invents one, and the file can
   only be sealed when it proves who lied and every record says what its witness said. */
import { left, type World } from '../worlds';
import { labelIn, type Case, type Line, type TestimonyLevel } from './cases';
import type { Label, Who } from './people';
import { caseRules, slipsOf, weight, type Claim } from './solver';
import type { Slip } from './text';

export type { Claim } from './solver';
export { caseRules } from './solver';
export type Random = () => number;
/** `again`: writing a record a second time. `loose`: tying two records that fit together. */
export const COST = { call: 1, again: 1, loose: 1, refused: 1, mishap: 2 } as const;
/** Tides over the best possible for 3 and 2 stars, and how many records can be taken back (null = all). */
export const LEVEL: Record<TestimonyLevel, { three: number; two: number; undos: number | null }> = {
  easy: { three: 1, two: 4, undos: null }, medium: { three: 1, two: 4, undos: 2 }, hard: { three: 1, two: 4, undos: 1 },
};

/** One record of the file: a line that was heard and what is written about it, if anything. */
export interface Entry {
  line: string;
  claim: Claim | null;
  /** It still has its free sentence. */
  due: boolean;
  /** Cards already dealt: opening it again shows the same ones. */
  cards?: Claim[];
}
export type Review = { type: 'form'; claim: Claim } | { type: 'sense'; said: Claim; line: string };
export type Phase =
  | { k: 'desk' }
  | { k: 'file'; entry: number; cards: Claim[]; slip?: Slip; /** The broken card just tried. */ tried?: number }
  /** A contradiction: the lines that it opens. */
  | { k: 'clash'; pair: Pair; opened: string[] }
  /** They fit together: a world where both are true. */
  | { k: 'loose'; pair: Pair; world: World }
  /** The file says so, but nobody said that: these records are wrong. */
  | { k: 'objection'; pair: Pair; wrong: number[] }
  | { k: 'judge' }
  /** The file does not prove it: everything written is true and it could be this. */
  | { k: 'refused'; world: World }
  /** With these marks, these records cannot all stand. Without marks, they cannot stand at all. */
  | { k: 'against'; lines: number[]; marked: boolean }
  /** The verdict is proven, but by something nobody said. */
  | { k: 'sink'; lines: number[] }
  | { k: 'end'; world: World; stars: 1 | 2 | 3 };
/** Places in the file, the lower one first. */
export type Pair = readonly [number, number];
export interface Session {
  caseId: string;
  entries: Entry[];
  /** Records picked to be tied. */
  picked: number[];
  threads: Pair[];
  /** Lines opened by a contradiction. */
  opened: string[];
  marks: Partial<Record<Who, Label>>;
  spent: number;
  mishaps: number;
  /** Things already refused with the same file: asking again costs nothing. */
  paid: string[];
  /** Before each record, newest last, and the tide it took. */
  history: { entry: number; was: Entry; cost: number; threads: Pair[] }[];
  undosLeft: number | null;
  phase: Phase;
  review: Review[];
  sentences: number;
  firstTry: number;
}
export const rules = (s: Session) => caseRules(s.caseId);
export const starsFor = (c: Case, best: number, tides: number): 1 | 2 | 3 => (tides <= best + LEVEL[c.level].three ? 3 : tides <= best + LEVEL[c.level].two ? 2 : 1);

export function newSession(caseId: string): Session {
  const c = caseRules(caseId).def;
  return { caseId, entries: [], picked: [], threads: [], opened: [], marks: {}, spent: 0, mishaps: 0, paid: [], history: [], undosLeft: LEVEL[c.level].undos, phase: { k: 'desk' }, review: [], sentences: 0, firstTry: 0 };
}

/* ---------- what is known ---------- */
/** open = it can be called; heard = it is in the file; shut = it waits for a contradiction. */
export function stateOf(s: Session, l: Line): 'open' | 'heard' | 'shut' {
  return s.entries.some((e) => e.line === l.id) ? 'heard' : !l.after || s.opened.includes(l.id) ? 'open' : 'shut';
}
export const faithful = (e: Entry) => !!e.claim && e.claim.told === 0;
/** Records that do not say what was said. */
export const wrongOnes = (s: Session): number[] => s.entries.flatMap((e, i) => (e.claim && !faithful(e) ? [i] : []));
const claimsOf = (s: Session) => s.entries.flatMap((e) => (e.claim ? [e.claim] : []));
/** The worlds left by everything that is written. */
export const written = (s: Session): World[] => rules(s).fits(claimsOf(s));
/** The same, if every record said what was said. */
export const heard = (s: Session): World[] => rules(s).fits(s.entries.map((e) => ({ line: e.line, told: 0 })));
export const tied = (s: Session, a: number, b: number) => s.threads.some(([x, y]) => x === Math.min(a, b) && y === Math.max(a, b));

/* ---------- the cards ---------- */
function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const FORMS = { that: 4, if: 2, wh: 1, order: 1, own: 2, warn: 1, offer: 1 } as const;
export const formsOf = (l: Line, told: number) => { const r = l.told[told].report; return r.k === 'that' && r.to ? 1 : FORMS[r.k]; };
/** What was said, two things that were not, and one of the three again with a mistake. Each one in any of its good forms. */
export function deal(c: Case, id: string, rnd: Random): Claim[] {
  const l = c.lines.find((x) => x.id === id)!, pick = (told: number): Claim => ({ line: id, told, form: Math.floor(rnd() * formsOf(l, told)) });
  const others = shuffle(l.told.map((_, i) => i).slice(1), rnd), first = others[0], second = others.slice(1).find((i) => l.told[i].twist !== l.told[first].twist) ?? others[1];
  const model = [0, first, second][Math.floor(rnd() * 3)], slips = slipsOf(l.told[model].report);
  return shuffle<Claim>([pick(0), pick(first), pick(second), { line: id, told: model, form: 0, slip: slips[Math.floor(rnd() * slips.length)] }], rnd);
}

/* ---------- moves ---------- */
const note = (s: Session, r: Review): Session => (s.review.some((x) => JSON.stringify(x) === JSON.stringify(r)) ? s : { ...s, review: [...s.review, r] });
/** Once a sentence has jammed, it has to be said well. */
const isFree = (s: Session) => s.phase.k !== 'end' && !(s.phase.k === 'file' && s.phase.slip);
const put = (s: Session, i: number, e: Entry) => s.entries.map((x, j) => (j === i ? e : x));
const pay = (s: Session, key: string, cost: number): Session => (s.paid.includes(key) ? s : { ...s, spent: s.spent + cost, paid: [...s.paid, key] });
const sheet = (s: Session) => s.entries.map((e) => `${e.line}${e.claim?.told ?? '-'}`).sort().join();

/** Opens a tube: the witness speaks, and it can be filed once for free. */
export function call(s: Session, id: string, rnd: Random = Math.random): Session {
  const c = rules(s).def, l = c.lines.find((x) => x.id === id);
  if (!l || !isFree(s) || stateOf(s, l) !== 'open') return s;
  const entry = s.entries.length, cards = deal(c, id, rnd);
  return { ...s, spent: s.spent + COST.call, picked: [], entries: [...s.entries, { line: id, claim: null, due: true, cards }], phase: { k: 'file', entry, cards } };
}
/** Opens a record to write it, or to write it again. Listening again is free. */
export function open(s: Session, entry: number, rnd: Random = Math.random): Session {
  const e = s.entries[entry];
  if (!isFree(s) || !e) return s;
  const cards = e.cards ?? deal(rules(s).def, e.line, rnd);
  return { ...s, picked: [], entries: put(s, entry, { ...e, cards }), phase: { k: 'file', entry, cards } };
}
export const priceOf = (e: Entry) => (e.due ? 0 : COST.again);
export function answer(s: Session, i: number): Session {
  const p = s.phase, card = p.k === 'file' ? p.cards[i] : undefined;
  if (p.k !== 'file' || !card) return s;
  // A broken sentence jams the typewriter; it costs no tide.
  if (card.slip) return note({ ...s, phase: { ...p, slip: card.slip, tried: i } }, { type: 'form', claim: card });
  // Any other is filed as it is, true or not: the file will tell.
  const e = s.entries[p.entry], same = e.claim?.told === card.told;
  const cost = same ? 0 : priceOf(e);
  return {
    ...s, spent: s.spent + cost, history: same ? s.history : [...s.history, { entry: p.entry, was: e, cost, threads: s.threads }],
    threads: same ? s.threads : s.threads.filter((t) => !t.includes(p.entry)),
    entries: put(s, p.entry, { ...e, claim: card, due: false, cards: undefined }), phase: { k: 'desk' }, sentences: s.sentences + 1, firstTry: s.firstTry + (p.slip ? 0 : 1),
  };
}
export const canUndo = (s: Session) => isFree(s) && s.history.length > 0 && s.undosLeft !== 0;
/** Takes back the last record (and the tide of writing it again). What was heard stays heard and paid. */
export function undo(s: Session): Session {
  if (!canUndo(s)) return s;
  const h = s.history[s.history.length - 1];
  return { ...s, entries: put(s, h.entry, h.was), threads: h.threads, picked: [], spent: s.spent - h.cost, history: s.history.slice(0, -1), undosLeft: s.undosLeft === null ? null : s.undosLeft - 1, phase: { k: 'desk' } };
}
/** Back to the desk from anywhere. */
export const back = (s: Session): Session => (isFree(s) && s.phase.k !== 'desk' ? { ...s, picked: [], phase: { k: 'desk' } } : s);

/** Picks a record to tie it to another one; a third one takes the place of the first. */
export function pick(s: Session, entry: number): Session {
  if (s.phase.k !== 'desk' || !s.entries[entry]?.claim) return s;
  return { ...s, picked: s.picked.includes(entry) ? s.picked.filter((x) => x !== entry) : [...s.picked, entry].slice(-2) };
}
export const pairOf = (s: Session): Pair | null => (s.picked.length === 2 ? ([...s.picked].sort((a, b) => a - b) as unknown as Pair) : null);
/** Ties the two records picked: "these can't both be true". */
export function tie(s: Session): Session {
  const pair = pairOf(s);
  if (s.phase.k !== 'desk' || !pair || tied(s, ...pair)) return s;
  const r = rules(s), [a, b] = pair, x = s.entries[a], y = s.entries[b], key = `tie:${[x, y].map((e) => `${e.line}${e.claim!.told}`).sort().join('+')}`;
  if (!r.clash(x.claim!, y.claim!)) return { ...pay(s, key, COST.loose), picked: [], phase: { k: 'loose', pair, world: r.together(x.claim!, y.claim!) } };
  const wrong = pair.filter((i) => !faithful(s.entries[i]));
  if (wrong.length) {
    let n: Session = { ...pay(s, key, COST.mishap), mishaps: s.mishaps + 1, picked: [], phase: { k: 'objection', pair, wrong } };
    for (const i of wrong) n = note(n, { type: 'sense', said: s.entries[i].claim!, line: s.entries[i].line });
    return n;
  }
  const opened = r.opens(r.line(x.line).by, r.line(y.line).by).filter((id) => !s.opened.includes(id) && !s.entries.some((e) => e.line === id));
  return { ...s, picked: [], threads: [...s.threads, pair], opened: [...s.opened, ...opened], phase: { k: 'clash', pair, opened } };
}

/* ---------- the verdict ---------- */
export const toJudge = (s: Session): Session => (isFree(s) && claimsOf(s).length > 0 ? { ...s, picked: [], phase: { k: 'judge' } } : s);
/** Marks a witness; the same mark again takes it off. */
export function mark(s: Session, who: Who, label: Label): Session {
  const c = rules(s).def;
  if (s.phase.k !== 'judge' || !c.who.includes(who) || !c.labels.includes(label)) return s;
  const marks = { ...s.marks };
  if (marks[who] === label) delete marks[who]; else marks[who] = label;
  return { ...s, marks };
}
export const complete = (s: Session) => rules(s).def.who.every((w) => s.marks[w]);
/** The fewest records that cannot stand together in these worlds, by their place in the file. */
function conflict(s: Session, from: readonly World[]): number[] {
  const r = rules(s), lines = s.entries.flatMap((e, i) => (e.claim ? [i] : [])), holds = new Map(lines.map((i) => [i, weight(r.line(s.entries[i].line), r.told(s.entries[i].claim!))]));
  for (let n = 1; n <= lines.length; n++) {
    const search = (at: number, now: number[], w: readonly World[]): number[] | null => {
      if (!w.length) return now;
      if (now.length === n) return null;
      for (let i = at; i < lines.length; i++) { const got = search(i + 1, [...now, lines[i]], left(w, [{ holds: holds.get(lines[i])! }])); if (got) return got; }
      return null;
    };
    const got = search(0, [], from);
    if (got) return got;
  }
  return [];
}
/** Seals the file: the clerk reads it first. */
export function seal(s: Session): Session {
  if (s.phase.k !== 'judge' || !complete(s)) return s;
  const r = rules(s), all = written(s), key = `seal:${sheet(s)}:${r.def.who.map((w) => s.marks[w]).join()}`;
  const marked = r.worlds.filter((w) => r.agrees(w, s.marks));
  if (!marked.length) return s; // two liars where there is only one: the desk does not let it through (see `allowed`)
  if (!all.length) return { ...pay(s, key, COST.refused), phase: { k: 'against', lines: conflict(s, r.worlds), marked: false } };
  const good = all.filter((w) => r.agrees(w, s.marks));
  if (!good.length) return { ...pay(s, key, COST.refused), phase: { k: 'against', lines: conflict(s, marked), marked: true } };
  if (good.length < all.length) {
    const real = heard(s).filter((w) => all.includes(w)), other = all.filter((w) => !r.agrees(w, s.marks));
    // better an example that could still be true
    return { ...pay(s, key, COST.refused), phase: { k: 'refused', world: other.find((w) => real.includes(w)) ?? other[0] } };
  }
  const lines = wrongOnes(s);
  if (!lines.length) return { ...s, phase: { k: 'end', world: r.truth[0], stars: starsFor(r.def, r.optimum, s.spent) } };
  let n: Session = { ...pay(s, key, COST.mishap), mishaps: s.mishaps + 1, phase: { k: 'sink', lines } };
  for (const i of lines) n = note(n, { type: 'sense', said: s.entries[i].claim!, line: s.entries[i].line });
  return n;
}
/** The marks that are on fit what everybody knows from the start (one liar only, for instance). */
export const allowed = (s: Session) => { const r = rules(s); return r.worlds.some((w) => r.def.who.every((x) => !s.marks[x] || labelIn(w, x) === s.marks[x])); };

/* ---------- help ---------- */
/** Help on request: what to do next and what to look at, never what to write or who lies. */
export type Hint =
  /** There is something heard that is not in the file. */
  | { k: 'blank'; entry: number }
  /** Some record does not say what was said. */
  | { k: 'check' }
  /** Two records cannot both be true and nobody has tied them. */
  | { k: 'tie' }
  /** One of these two lies and there is only one liar: ask somebody else. */
  | { k: 'others'; pair: readonly [Who, Who] }
  | { k: 'call' }
  /** The file says enough. */
  | { k: 'judge' }
  /** Look at the contradictions first. */
  | { k: 'mark' };
export function hint(s: Session): Hint | null {
  const p = s.phase.k;
  if (p === 'end' || p === 'file') return null;
  const r = rules(s), blank = s.entries.findIndex((e) => !e.claim);
  if (blank >= 0) return { k: 'blank', entry: blank };
  if (r.settled(heard(s))) return wrongOnes(s).length ? { k: 'check' } : p === 'judge' ? { k: 'mark' } : { k: 'judge' };
  if (wrongOnes(s).length && s.entries.length > 1) return { k: 'check' };
  const shut = r.def.lines.some((l) => stateOf(s, l) === 'shut');
  if (shut) for (const [a, x] of s.entries.entries()) for (const [b, y] of s.entries.entries()) if (a < b && !tied(s, a, b) && r.clash(x.claim!, y.claim!) && r.opens(r.line(x.line).by, r.line(y.line).by).some((id) => stateOf(s, r.line(id)) === 'shut')) return { k: 'tie' };
  if ('liar' in r.def.vars && !('slow' in r.def.vars) && s.threads.length) { const [a, b] = s.threads[0]; return { k: 'others', pair: [r.line(s.entries[a].line).by, r.line(s.entries[b].line).by] }; }
  return { k: 'call' };
}
/** How many possibilities the file leaves, 0..1: for the music and the lamp. */
export const openWorlds = (s: Session) => written(s).length / rules(s).worlds.length;
