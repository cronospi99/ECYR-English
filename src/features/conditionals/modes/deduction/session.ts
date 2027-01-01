/* One case of Deduction: what has been seen, what is written in the notebook and what it has cost.
   Pure functions, like ../../session.ts: old session in, new session out. No text: only keys.

   look (free) -> choose what to talk about -> answer with must / might / can't (1 tide) -> ... -> conclude (1 tide)

   A sentence is checked against the worlds left by the clues SEEN. Only what is written in the NOTEBOOK
   (a correct must or can't) closes the case; a correct might gives a reason to look somewhere new. */
import { certainty, equals, example, left, not, options, proofs, solved, worldsOf, type Certainty, type Prop, type Value, type World } from '../worlds';
import { CASES, type Case, type CaseClue, type CaseProp, type DeductionLevel, type Grammar } from './cases';

export type Random = () => number;

/* ---------- settings ---------- */
export const COST = { claim: 1, mistake: 1 } as const;
/** Tides over the best possible for 3 and 2 stars, and how many plays can be taken back (null = all). */
export const LEVEL: Record<DeductionLevel, { three: number; two: number; undos: number | null }> = {
  easy: { three: 1, two: 3, undos: null }, medium: { three: 1, two: 3, undos: 2 }, hard: { three: 1, two: 4, undos: 1 },
};
/** Wrong forms that can be offered: the idea is right and the sentence does not work. */
export type Slip = 'with-to' | 'inflected' | 'mustnt' | 'past-form' | 'had' | 'no-been' | 'no-ing' | 'no-participle';
export const SLIPS: Record<Grammar, readonly Slip[]> = {
  present: ['with-to', 'inflected', 'mustnt'],
  past: ['past-form', 'had', 'mustnt'],
  continuous: ['no-been', 'no-ing'],
  passive: ['no-been', 'no-participle'],
};

/* ---------- a case, worked out once ---------- */

export interface State {
  seen: readonly string[];
  /** Clues out of sight that the player has a reason to look at. */
  opened: readonly string[];
  /** The notebook: statements known to be true or false. */
  facts: readonly { prop: string; is: 'must' | 'cant' }[];
  tides: number;
}
export const START: State = { seen: [], opened: [], facts: [], tides: 0 };

export interface Verdict {
  /** right; under = true but weaker than what is known; over = more than what is known; against = a clue says the opposite. */
  kind: 'right' | 'under' | 'over' | 'against';
  said: Certainty;
  truth: Certainty;
  cost: number;
  /** What it achieves: a line in the notebook, a new place to look, or nothing. */
  gain: 'fact' | 'lead' | 'none';
  opens?: string;
  /** Clues that decide it: "The floor is dry, so…". Empty while it is only a "might". */
  proof: string[];
  /** over: a world that fits every clue seen and where the sentence is false. */
  world?: World;
}
export interface Step { look: string; prop: string; say: Certainty }

function createCase(def: Case) {
  const start = worldsOf({ vars: def.vars, base: def.known.flatMap((k) => k.holds ?? []) });
  const clue = (id: string): CaseClue => def.clues.find((c) => c.id === id)!;
  const prop = (id: string): CaseProp => def.props.find((p) => p.id === id)!;
  const sees = (s: State) => def.clues.filter((c) => s.seen.includes(c.id));
  const isOpen = (s: State, c: CaseClue) => !c.lead || s.opened.includes(c.id);

  /** What the clues seen allow, and what the notebook allows. */
  const known = (s: State) => left(start, sees(s));
  const notebook = (s: State) => left(start, s.facts.map((f) => ({ holds: f.is === 'must' ? prop(f.prop).holds : not(prop(f.prop).holds) })));
  const ready = (s: State) => solved(notebook(s));
  /** The shortest proof with the clues seen; if possible, one that uses the clue in hand. */
  function proof(s: State, p: Prop, hand?: string): string[] {
    const found = proofs(start, sees(s), p).map((g) => g.map((c) => c.id));
    return (found.find((g) => hand !== undefined && g.includes(hand)) ?? found[0]) ?? [];
  }
  const look = (s: State, id: string): State => (s.seen.includes(id) || !isOpen(s, clue(id)) ? s : { ...s, seen: [...s.seen, id] });
  /** What can be said with this clue in hand; what the notebook already settles is not asked again. */
  function topics(s: State, id: string): string[] {
    const c = clue(id);
    if (!isOpen(s, c)) return [c.lead!];
    const book = notebook(s);
    return c.says.filter((p) => certainty(book, prop(p).holds) === 'might');
  }

  function judge(s: State, id: string, said: Certainty, hand?: string): Verdict {
    const p = prop(id).holds, worlds = known(s), truth = certainty(worlds, p);
    if (said === truth) {
      const opens = truth === 'might' ? def.clues.find((c) => c.lead === id && !isOpen(s, c))?.id : undefined;
      const news = truth !== 'might' && certainty(notebook(s), p) === 'might';
      return { kind: 'right', said, truth, cost: COST.claim, gain: news ? 'fact' : opens ? 'lead' : 'none', opens, proof: proof(s, p, hand) };
    }
    if (said === 'might' && truth === 'must') return { kind: 'under', said, truth, cost: COST.claim, gain: 'none', proof: proof(s, p, hand) };
    const cost = COST.claim + COST.mistake;
    return truth === 'might'
      ? { kind: 'over', said, truth, cost, gain: 'none', proof: [], world: example(worlds, p, said === 'cant', def.solution) }
      : { kind: 'against', said, truth, cost, gain: 'none', proof: proof(s, p, hand) };
  }
  function apply(s: State, id: string, v: Verdict): State {
    return {
      ...s, tides: s.tides + v.cost,
      facts: v.gain === 'fact' && v.truth !== 'might' ? [...s.facts, { prop: id, is: v.truth }] : s.facts,
      opened: v.opens ? [...s.opened, v.opens] : s.opened,
    };
  }

  /** Every play that gets somewhere: a new line or a new place to look. */
  function plays(s: State): Step[] {
    const out: Step[] = [];
    for (const c of def.clues) {
      const at = look(s, c.id);
      for (const p of topics(at, c.id)) {
        const say = certainty(known(at), prop(p).holds);
        if (judge(at, p, say, c.id).gain !== 'none' && !out.some((o) => o.prop === p && o.say === say)) out.push({ look: c.id, prop: p, say });
      }
    }
    return out;
  }
  const play = (s: State, step: Step): State => {
    const at = look(s, step.look);
    return apply(at, step.prop, judge(at, step.prop, step.say, step.look));
  };
  /** Looking is free: the best player always looks at everything in sight. */
  const lookAround = (s: State): State => def.clues.reduce((n, c) => look(n, c.id), s);
  const keyOf = (s: State) => `${[...s.opened].sort()}|${s.facts.map((f) => f.prop).sort()}`;
  const memo = new Map<string, number>();
  /** Fewest tides still needed, the conclusion included (Infinity = stuck). */
  function togo(from: State): number {
    const s = lookAround(from), k = keyOf(s), old = memo.get(k);
    if (old !== undefined) return old;
    const best = ready(s) ? COST.claim : Math.min(Infinity, ...plays(s).map((x) => COST.claim + togo(play(s, x))));
    memo.set(k, best);
    return best;
  }
  const optimum = togo(START);
  const best = (from: State): Step | null => {
    const s = lookAround(from);
    return ready(s) ? null : plays(s).find((x) => COST.claim + togo(play(s, x)) === togo(s)) ?? null;
  };
  const stars = (tides: number): 1 | 2 | 3 => (tides <= optimum + LEVEL[def.level].three ? 3 : tides <= optimum + LEVEL[def.level].two ? 2 : 1);
  const endings: readonly World[] = [def.solution, ...def.decoys];
  return { def, start, clue, prop, isOpen, known, notebook, ready, proof, look, topics, judge, apply, plays, play, lookAround, togo, optimum, best, stars, endings };
}
export type CaseRules = ReturnType<typeof createCase>;

const cache = new Map<string, CaseRules>();
export function caseRules(id: string): CaseRules {
  let r = cache.get(id);
  if (!r) {
    const def = CASES.find((c) => c.id === id);
    if (!def) throw new Error(`Unknown case ${id}`);
    cache.set(id, (r = createCase(def)));
  }
  return r;
}
export const casesOf = (level: DeductionLevel): string[] => CASES.filter((c) => c.level === level).map((c) => c.id);

/* ---------- the session ---------- */

export interface Card { say: Certainty; slip?: Slip }
/** `ending`: 0 = the solution, 1 and 2 = the decoys of the case. */
export interface EndCard { ending: 0 | 1 | 2; slip?: Slip }
export type Review =
  | { type: 'form'; prop: string | null; say: Certainty; slip: Slip }
  | { type: 'certainty'; prop: string; said: Certainty; right: Certainty }
  | { type: 'conclusion'; ending: 1 | 2 };

export type Phase =
  | { k: 'look' }
  /** `locked`: out of sight; the only topic is the reason to go there. */
  | { k: 'clue'; clue: string; locked: boolean; topics: string[] }
  | { k: 'claim'; clue: string; prop: string; cards: Card[]; slip?: Slip }
  | { k: 'result'; clue: string; prop: string; verdict: Verdict }
  | { k: 'conclude'; cards: EndCard[]; slip?: Slip; wrong?: { ending: 1 | 2; proof: string[] } }
  | { k: 'end'; stars: 1 | 2 | 3 };

export interface Session {
  caseId: string;
  state: State;
  /** Before each paid play, newest last. */
  history: State[];
  phase: Phase;
  undosLeft: number | null;
  review: Review[];
  sentences: number;
  firstTry: number;
}

export const rules = (s: Session) => caseRules(s.caseId);

export function newSession(caseId: string): Session {
  return { caseId, state: START, history: [], phase: { k: 'look' }, undosLeft: LEVEL[caseRules(caseId).def.level].undos, review: [], sentences: 0, firstTry: 0 };
}

function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function slipFor(grammar: Grammar, say: Certainty, rnd: Random): Slip {
  const list = SLIPS[grammar].filter((x) => x !== 'mustnt' || say === 'cant');
  return list[Math.floor(rnd() * list.length)];
}
const sameReview = (a: Review, b: Review) => JSON.stringify(a) === JSON.stringify(b);
const note = (s: Session, r: Review): Session => (s.review.some((x) => sameReview(x, r)) ? s : { ...s, review: [...s.review, r] });
const pay = (s: Session, state: State): Session => ({ ...s, state, history: [...s.history, s.state] });
/** Once a sentence has jammed, the play has to be finished. */
const isFree = (s: Session) => s.phase.k === 'look' || s.phase.k === 'clue' || s.phase.k === 'result' || (s.phase.k === 'claim' && !s.phase.slip) || (s.phase.k === 'conclude' && !s.phase.slip);

/** Touches a clue (free). One that is out of sight asks for a reason to go there. */
export function look(s: Session, clue: string): Session {
  const r = rules(s);
  if (!isFree(s) || !r.def.clues.some((c) => c.id === clue)) return s;
  const state = r.look(s.state, clue);
  return { ...s, state, phase: { k: 'clue', clue, locked: !r.isOpen(state, r.clue(clue)), topics: r.topics(state, clue) } };
}

/** Chooses what to talk about: three degrees of certainty and one sentence that does not work. */
export function choose(s: Session, prop: string, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'clue' || !p.topics.includes(prop)) return s;
  const r = rules(s), truth = certainty(r.known(s.state), r.prop(prop).holds);
  const cards = shuffle<Card>([{ say: 'must' }, { say: 'might' }, { say: 'cant' }, { say: truth, slip: slipFor(r.prop(prop).grammar, truth, rnd) }], rnd);
  return { ...s, phase: { k: 'claim', clue: p.clue, prop, cards } };
}

export function answer(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'claim') return s;
  const card = p.cards[i];
  if (!card) return s;
  // A wrong form jams the machine; it costs no tide.
  if (card.slip) return note({ ...s, phase: { ...p, slip: card.slip } }, { type: 'form', prop: p.prop, say: card.say, slip: card.slip });
  const r = rules(s), verdict = r.judge(s.state, p.prop, card.say, p.clue);
  let n = pay(s, r.apply(s.state, p.prop, verdict));
  n = { ...n, sentences: s.sentences + 1, firstTry: s.firstTry + (verdict.kind === 'right' && !p.slip ? 1 : 0), phase: { k: 'result', clue: p.clue, prop: p.prop, verdict } };
  return verdict.kind === 'right' ? n : note(n, { type: 'certainty', prop: p.prop, said: card.say, right: verdict.truth });
}

/** Leaves a result or a clue without saying anything else. */
export const back = (s: Session): Session => (isFree(s) ? { ...s, phase: { k: 'look' } } : s);

/** The notebook leaves one answer only. */
export const canConclude = (s: Session) => isFree(s) && rules(s).ready(s.state);

export function openConclusion(s: Session, rnd: Random = Math.random): Session {
  if (!canConclude(s)) return s;
  const slip = slipFor(rules(s).def.grammar, 'must', rnd);
  return { ...s, phase: { k: 'conclude', cards: shuffle<EndCard>([{ ending: 0 }, { ending: 1 }, { ending: 2 }, { ending: 0, slip }], rnd) } };
}

export function conclude(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'conclude') return s;
  const card = p.cards[i];
  if (!card) return s;
  if (card.slip) return note({ ...s, phase: { ...p, slip: card.slip, wrong: undefined } }, { type: 'form', prop: null, say: 'must', slip: card.slip });
  const r = rules(s);
  if (card.ending !== 0) {
    const proof = r.proof(s.state, equals(r.endings[card.ending]));
    const n = pay(s, { ...s.state, tides: s.state.tides + COST.claim + COST.mistake });
    return note({ ...n, sentences: s.sentences + 1, phase: { ...p, slip: undefined, wrong: { ending: card.ending, proof } } }, { type: 'conclusion', ending: card.ending });
  }
  const state = { ...s.state, tides: s.state.tides + COST.claim };
  return {
    ...pay(s, state), sentences: s.sentences + 1, firstTry: s.firstTry + (p.slip || p.wrong ? 0 : 1), phase: { k: 'end', stars: r.stars(state.tides) },
  };
}

/* ---------- taking back, notebook and help ---------- */

export const canUndo = (s: Session) => s.phase.k !== 'end' && isFree(s) && s.history.length > 0 && s.undosLeft !== 0;
/** Takes back the last paid play, tides included. What is still in sight stays seen; mistakes stay in the review. */
export function undo(s: Session): Session {
  if (!canUndo(s)) return s;
  const was = s.history[s.history.length - 1], r = rules(s);
  const state = { ...was, seen: s.state.seen.filter((c) => r.isOpen(was, r.clue(c))) };
  return { ...s, state, history: s.history.slice(0, -1), undosLeft: s.undosLeft === null ? null : s.undosLeft - 1, phase: { k: 'look' } };
}

export interface Notebook {
  /** What each variable can still be, according to what is written. */
  options: Record<string, Value[]>;
  lines: { prop: string; is: 'must' | 'cant'; proof: string[] }[];
  seen: readonly string[];
  /** Clues in sight and not touched yet, and places that need a reason. */
  unseen: string[];
  locked: string[];
}
export function notebook(s: Session): Notebook {
  const r = rules(s), st = s.state;
  return {
    options: options(r.notebook(st)),
    lines: st.facts.map((f) => ({ ...f, proof: r.proof(st, r.prop(f.prop).holds) })),
    seen: st.seen,
    unseen: r.def.clues.filter((c) => r.isOpen(st, c) && !st.seen.includes(c.id)).map((c) => c.id),
    locked: r.def.clues.filter((c) => !r.isOpen(st, c)).map((c) => c.id),
  };
}

/** Help on request: where to look and what to think about, never how sure to be. */
export function hint(s: Session): { look: string; prop: string } | 'conclude' | null {
  if (s.phase.k === 'end') return null;
  if (rules(s).ready(s.state)) return 'conclude';
  const step = rules(s).best(s.state);
  return step && { look: step.look, prop: step.prop };
}
