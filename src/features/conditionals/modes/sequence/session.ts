/* One case of Sequence: what has been said, what it has cost and what the machine did with it.
   Pure functions: old session in, new session out. No text: only keys.

   touch a manoeuvre (free) -> choose a sentence about it (1 tide) -> ... -> pull the lever
   The lever is free when the plan is good. If some order that was never ruled out is bad, the machine takes it:
   it costs tides, everything goes back to the start and the plan stays, to be completed or corrected. */
import { LEVELS, CASES, sentencesOf, type Case, type SequenceLevel } from './cases';
import { isSignal, createLock, meaning, readSentence, smallest, type Connector, type Move, type Run, type Sentence, type Verdict } from './plan';
import { createSolver } from './solver';
import { cuesOf, reelOf, type Cue, type Reel } from './reel';
import type { Fault, SignalId, StepId } from './machine';

export type Random = () => number;

/* ---------- settings ---------- */
export const COST = { sentence: 1, mishap: 2 } as const;
/** Tides over the best possible for 3 and 2 stars, and how many sentences can be taken back (null = all). */
export const LEVEL: Record<SequenceLevel, { three: number; two: number; undos: number | null }> = {
  easy: { three: 1, two: 3, undos: null }, medium: { three: 1, two: 4, undos: 2 }, hard: { three: 1, two: 5, undos: 1 },
};

/** Wrong forms that can be offered: the idea is right and the sentence does not work.
    - clause-will: «As soon as the light WILL turn green», «Before we'LL open»
    - with-to: «Before TO open», «After TO fill»
    - bare: «As soon as the bell RING»                 (only with an instrument, always singular)
    - missing-as: «As soon the bell rings»
    - by-for-until: «We'll keep the pump running BY the bell rings»
    - missing-time: «BY the tide turns, we'll have closed the gate»
    - participle: «we'll have CLOSE the gate»          (only where it cannot be right)
    Not used, because it can be good English: «We'll have closed the gate UNTIL the tide turns» (how long it stays closed). */
export type Slip = 'clause-will' | 'with-to' | 'bare' | 'missing-as' | 'by-for-until' | 'missing-time' | 'participle';
/** Base form and participle are the same word ("spread the net"), or the base form is also an adjective ("have the gate open"). */
const SAME_PARTICIPLE: readonly StepId[] = ['set-net', 'open-outer', 'open-inner', 'open-vent'];
export function slipsOf({ say, step, of }: Sentence): Slip[] {
  const out: Slip[] = ['clause-will'];
  if (say === 'before' || (say === 'after' && !isSignal(of))) out.push('with-to');
  if (isSignal(of)) out.push('bare');
  if (say === 'as-soon-as') out.push('missing-as');
  if (say === 'until') out.push('by-for-until');
  if (say === 'by-the-time') { out.push('missing-time'); if (!SAME_PARTICIPLE.includes(step)) out.push('participle'); }
  return out;
}

/* ---------- a case, worked out once ---------- */

/** What each accident is about. A sentence between two of these names the cause; with only one, it is near it. */
export const ABOUT: Record<Fault, readonly (StepId | SignalId)[]> = {
  surge: ['open-outer', 'fill', 'bell', 'light'], spill: ['open-inner', 'close-inner', 'fill', 'drain', 'light'],
  drop: ['release', 'hook', 'fill', 'drain', 'needle', 'bell', 'light'], snap: ['release', 'needle'], hose: ['charge', 'release'],
  adrift: ['set-net', 'release', 'open-outer'], sinks: ['charge', 'release', 'open-outer'],
  bubbles: ['close-vent', 'open-vent', 'close-outer', 'open-outer', 'fill', 'bell', 'light'], vacuum: ['open-vent', 'drain', 'valve'],
  overflow: ['fill', 'bell', 'light'], whirl: ['fill', 'bell', 'light'], strain: ['close-outer', 'drain'], 'dry-pump': ['drain'],
  smoke: ['open-vent', 'heat', 'valve'], cold: ['heat', 'open-inner'], late: ['tide', 'release', 'open-outer'], unfinished: [],
};

/** Why it went wrong, for «You never said that…» or «You said that…». */
export type Reason =
  /** A missing sentence that would have ruled this order out. */
  | { why: 'unsaid'; line: Sentence }
  /** These lines cannot all be part of a plan that works. */
  | { why: 'said'; lines: string[] }
  /** They wait for an instrument that never speaks. */
  | { why: 'silence'; lines: string[]; signal: SignalId }
  /** No order can obey them all. */
  | { why: 'clash'; lines: string[] };

function createCase(def: Case) {
  const lock = createLock(def.plant, def.steps), sentences = sentencesOf(def), solver = createSolver(lock, sentences);
  const verdicts = new Map<string, Verdict>();
  const read = (plan: readonly string[]) => plan.map(readSentence);
  function judge(plan: readonly string[]): Verdict {
    const k = [...plan].sort().join();
    let v = verdicts.get(k);
    if (!v) verdicts.set(k, (v = lock.judge(read(plan))));
    return v;
  }
  /** The lines that can stay: without the fewest that spoil the plan. */
  function keep(plan: readonly string[]): string[] {
    if (solver.fits(read(plan))) return [...plan];
    const out = smallest(plan, (some) => solver.fits(read(plan.filter((x) => !some.includes(x)))));
    return plan.filter((x) => !out.includes(x));
  }
  const togo = (plan: readonly string[]) => solver.togo(read(plan));
  const optimum = togo([]);
  const stars = (tides: number): 1 | 2 | 3 => (tides <= optimum + LEVEL[def.level].three ? 3 : tides <= optimum + LEVEL[def.level].two ? 2 : 1);

  /** useful = one sentence less to go; wrong = no plan that works has it; idle = true, and it saves nothing. */
  function worth(plan: readonly string[], s: Sentence): 'useful' | 'wrong' | 'idle' {
    const base = keep(plan), rest = togo([...base, s.id]);
    return rest === Infinity ? 'wrong' : rest < togo(base) ? 'useful' : 'idle';
  }
  /** What can be said about a manoeuvre that the plan does not say already. */
  function open(plan: readonly string[], step: StepId): Sentence[] {
    const said = read(plan).map(meaning);
    return sentences.filter((s) => s.step === step && !said.includes(meaning(s)));
  }

  function reason(plan: readonly string[], v: Verdict): Reason | null {
    if (v.kind === 'safe') return null;
    if (v.kind === 'stuck') return v.waiting ? { why: 'silence', lines: v.clash, signal: v.waiting } : { why: 'clash', lines: v.clash };
    if (!solver.fits(read(plan))) return { why: 'said', lines: smallest(plan, (some) => !solver.fits(read(some))) };
    const about = ABOUT[v.fault], last = v.run.moves[v.run.moves.length - 1], hand = last.k === 'beat' ? null : last.step;
    const broken = (moves: readonly Move[], s: Sentence) => !lock.obeys(moves, s);
    let best: Sentence | null = null, top = -1;
    for (const s of sentences) {
      if (!broken(v.order, s) || !solver.fits([...read(plan), s])) continue;
      const points = (broken(v.run.moves, s) ? 32 : 0) + (worth(plan, s) === 'useful' ? 8 : 0) + (about.includes(s.step) && about.includes(s.of) ? 16 : about.includes(s.step) || about.includes(s.of) ? 4 : 0) + (s.step === hand || s.of === hand ? 2 : 0) + (s.say === 'before' || s.say === 'until' ? 1 : 0);
      if (points > top) { top = points; best = s; }
    }
    return best && { why: 'unsaid', line: best };
  }
  const reel = (run: Run): Reel => reelOf(def.plant, def.steps, run);
  return { def, lock, sentences, solver, judge, keep, togo, optimum, stars, worth, open, reason, reel, cues: (r: Reel): Cue[] => cuesOf(r, def.plant) };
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
export const casesOf = (level: SequenceLevel): string[] => CASES.filter((c) => c.level === level).map((c) => c.id);
export { LEVELS };

/* ---------- the session ---------- */

export interface Card { line: string; slip?: Slip }
export type Review = { type: 'form'; line: string; slip: Slip } | { type: 'order'; fault: Fault | null; reason: Reason };
export type Phase =
  | { k: 'plan' }
  | { k: 'say'; step: StepId; cards: Card[]; slip?: Slip; /** The broken card just tried. */ tried?: number }
  /** It went wrong (or never ended): show the reel, then why. */
  | { k: 'run'; verdict: Exclude<Verdict, { kind: 'safe' }>; reason: Reason | null }
  | { k: 'end'; run: Run; stars: 1 | 2 | 3 };

export interface Session {
  caseId: string;
  /** What has been said, in order. */
  plan: string[];
  /** Tides of what has been said and not taken back, and of what went wrong. */
  spent: number;
  lost: number;
  mishaps: number;
  /** Plans that already went wrong: pulling again with the same one shows it again and costs nothing. */
  failed: string[];
  /** Before each sentence or crossing out, newest last. */
  history: { plan: string[]; spent: number }[];
  undosLeft: number | null;
  /** Cards already dealt for this plan: touching again shows the same ones. */
  dealt: Partial<Record<StepId, Card[]>>;
  phase: Phase;
  review: Review[];
  sentences: number;
  firstTry: number;
}
export const rules = (s: Session) => caseRules(s.caseId);
export const tidesOf = (s: Session) => s.spent + s.lost;

export function newSession(caseId: string): Session {
  return { caseId, plan: [], spent: 0, lost: 0, mishaps: 0, failed: [], history: [], undosLeft: LEVEL[caseRules(caseId).def.level].undos, dealt: {}, phase: { k: 'plan' }, review: [], sentences: 0, firstTry: 0 };
}

function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const note = (s: Session, r: Review): Session => (s.review.some((x) => JSON.stringify(x) === JSON.stringify(r)) ? s : { ...s, review: [...s.review, r] });
/** Once a sentence has jammed, it has to be said well. */
const isFree = (s: Session) => s.phase.k === 'plan' || s.phase.k === 'run' || (s.phase.k === 'say' && !s.phase.slip);

/** Three sentences that work and one that is broken. If this manoeuvre needs something, it is among them;
    there is also one that does not help, unless every sentence left does. The broken one repeats the idea of any of the three, by chance: if it were
    always the useful one, the repeated idea would give it away. */
export function deal(caseId: string, plan: readonly string[], step: StepId, rnd: Random): Card[] {
  const r = caseRules(caseId), of: Record<'useful' | 'wrong' | 'idle', Sentence[]> = { useful: [], wrong: [], idle: [] };
  for (const s of shuffle(r.open(plan, step), rnd)) of[r.worth(plan, s)].push(s);
  const out: Sentence[] = [];
  /** A different connector if possible: the choice is about what each one promises. */
  const take = (list: readonly Sentence[]) => {
    const left = list.filter((s) => !out.some((o) => meaning(o) === meaning(s)));
    const pick = left.find((s) => !out.some((o) => o.say === s.say)) ?? left[0];
    if (pick) out.push(pick);
    return !!pick;
  };
  take(of.useful);
  take(of.wrong);
  take(of.idle);
  // a second useful one is welcome, but never three: something has to be thrown away
  for (const list of [of.useful, of.wrong, of.idle]) if (out.length < 3) take(list);
  for (const list of [of.wrong, of.idle, of.useful]) while (out.length < 3 && take(list));
  if (!out.length) return [];
  const model = out[Math.floor(rnd() * out.length)], slips = slipsOf(model);
  return shuffle<Card>([...out.map((s) => ({ line: s.id })), { line: model.id, slip: slips[Math.floor(rnd() * slips.length)] }], rnd);
}

/** Touches a manoeuvre of the board (free). */
export function touch(s: Session, step: StepId, rnd: Random = Math.random): Session {
  if (!isFree(s) || !rules(s).def.steps.includes(step)) return s;
  const cards = s.dealt[step] ?? deal(s.caseId, s.plan, step, rnd);
  return { ...s, dealt: { ...s.dealt, [step]: cards }, phase: { k: 'say', step, cards } };
}
const write = (s: Session, plan: string[], spent: number): Session =>
  ({ ...s, plan, spent, history: [...s.history, { plan: s.plan, spent: s.spent }], dealt: {}, phase: { k: 'plan' } });

export function answer(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'say') return s;
  const card = p.cards[i];
  if (!card) return s;
  // A broken sentence jams the machine; it costs no tide.
  if (card.slip) return note({ ...s, phase: { ...p, slip: card.slip, tried: i } }, { type: 'form', line: card.line, slip: card.slip });
  // Any other is taken as it is, good or not: the lever will tell.
  return { ...write(s, [...s.plan, card.line], s.spent + COST.sentence), sentences: s.sentences + 1, firstTry: s.firstTry + (p.slip ? 0 : 1) };
}
export const back = (s: Session): Session => (isFree(s) ? { ...s, phase: { k: 'plan' } } : s);

/** Pulls the lever: the machine takes the worst order that the plan allows. */
export function pull(s: Session): Session {
  if (!isFree(s)) return s;
  const r = rules(s), verdict = r.judge(s.plan);
  if (verdict.kind === 'safe') return { ...s, phase: { k: 'end', run: verdict.run, stars: r.stars(tidesOf(s)) } };
  const reason = r.reason(s.plan, verdict), key = [...s.plan].sort().join(), paid = s.failed.includes(key);
  const n: Session = { ...s, lost: s.lost + (paid ? 0 : COST.mishap), mishaps: s.mishaps + (paid ? 0 : 1), failed: paid ? s.failed : [...s.failed, key], phase: { k: 'run', verdict, reason } };
  return reason ? note(n, { type: 'order', fault: (verdict.kind === 'fault' ? verdict.fault : verdict.run.fault) ?? null, reason }) : n;
}
/** What the machine did or is doing, to be played. */
export function reelNow(s: Session): Reel | null {
  return s.phase.k === 'run' ? rules(s).reel(s.phase.verdict.run) : s.phase.k === 'end' ? rules(s).reel(s.phase.run) : null;
}

/** Crosses a line out. Free, always possible: the tide it cost is not given back. */
export function strike(s: Session, line: string): Session {
  return isFree(s) && s.plan.includes(line) ? write(s, s.plan.filter((x) => x !== line), s.spent) : s;
}
export const canUndo = (s: Session) => s.phase.k !== 'end' && isFree(s) && s.history.length > 0 && s.undosLeft !== 0;
/** Takes back the last sentence (its tide too) or the last crossing out. What went wrong stays paid. */
export function undo(s: Session): Session {
  if (!canUndo(s)) return s;
  return { ...s, ...s.history[s.history.length - 1], history: s.history.slice(0, -1), undosLeft: s.undosLeft === null ? null : s.undosLeft - 1, dealt: {}, phase: { k: 'plan' } };
}

/** Help on request: which manoeuvre to look at and what to ask oneself about it, never what to say. */
export type Hint =
  /** order = what has to be done before or after; signal = what it waits for; end = when it stops; deadline = it must not be late. */
  | { k: 'say'; step: StepId; about: 'order' | 'signal' | 'end' | 'deadline' }
  /** Something said about this manoeuvre does not fit. */
  | { k: 'check'; step: StepId }
  | { k: 'pull' };
const ASKS: Record<Connector, (s: Sentence) => 'order' | 'signal' | 'end' | 'deadline'> = {
  before: () => 'order', after: (s) => (isSignal(s.of) ? 'signal' : 'order'), when: () => 'signal', 'as-soon-as': (s) => (isSignal(s.of) ? 'signal' : 'order'), until: () => 'end', 'by-the-time': () => 'deadline',
};
export function hint(s: Session): Hint | null {
  if (s.phase.k === 'end') return null;
  const r = rules(s), good = r.keep(s.plan), spoils = s.plan.find((x) => !good.includes(x));
  if (spoils) return { k: 'check', step: readSentence(spoils).step };
  const [next] = r.solver.missing(s.plan.map(readSentence));
  return next ? { k: 'say', step: next.step, about: ASKS[next.say](next) } : { k: 'pull' };
}
