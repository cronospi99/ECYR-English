/* What a sentence allows. A plan is a list of sentences; the worlds are the orders in which the lock can be worked
   (every hand, every wait). Each sentence throws orders away, and the machine takes the WORST of those left.

   What each connector promises (and nothing else):
   - before: «Before we OPEN THE GATE, we'll FILL the chamber»  the main action is finished when the other one begins.
   - after:  «After we FILL the chamber / the bell rings, we'll OPEN» not until then; perhaps much later.
   - when:   «When the bell rings, we'll OPEN»  the same as `after`, with an instrument. It never says "at once":
             in the cases that use it, time does no harm, so both ways of hearing it give the same result.
   - until:  «We'll keep the pump running UNTIL the needle…»  it stops right then, not before and not later. Says nothing
             about when it starts. If the needle was already there, it stops as soon as it starts.
   - as soon as: «As soon as the bell rings, we'll OPEN»  begins in that same beat: not one beat passes. Other hands may
             still get in between in that beat: for that there are other sentences.
   - by the time: «By the time the tide turns, we'll have OPENED»  finished at that moment or earlier; it may be much
             earlier, and it may overlap with anything. If that moment never comes, it asks for nothing.
   Starting, stopping and opening take no time; only the beats do.

   «Let the water in» has no end of its own: «after we let the water in» could mean two moments. So with what runs until
   it is told, only its start can be named (before) and only an instrument ends it (until). See sentencesOf (cases.ts). */
import { FAULTS, PROCESS, act, arrived, beat, isProcess, isTold, keyOf, signalsOf, startOf, type Fault, type Lock, type Plant, type ProcessId, type SignalId, type StepId } from './machine';

export type Connector = 'before' | 'after' | 'when' | 'until' | 'as-soon-as' | 'by-the-time';
export const SIGNALS: readonly SignalId[] = ['bell', 'needle', 'light', 'tide', 'valve'];
export const isSignal = (x: StepId | SignalId): x is SignalId => (SIGNALS as readonly string[]).includes(x);

/** «Before we [of], we'll [step]»: `step` is the main clause, `of` what comes after the connector. */
export interface Sentence { id: string; say: Connector; step: StepId; of: StepId | SignalId }
export const sentence = (say: Connector, step: StepId, of: StepId | SignalId): Sentence => ({ id: `${say}:${step}:${of}`, say, step, of });
export function readSentence(id: string): Sentence {
  const [say, step, of] = id.split(':') as [Connector, StepId, StepId | SignalId];
  return { id, say, step, of };
}
/** Two sentences with the same key promise exactly the same, in other words. */
export function meaning({ say, step, of }: Sentence): string {
  if (say === 'before') return `${step}<${of}`;
  if (say === 'after' || say === 'when') return `${of}<${step}`;
  return `${say}:${step}:${of}`;
}

/* ---------- orders ---------- */
export type Move =
  | { k: 'start' | 'stop'; step: StepId }
  /** A beat passes; `signals` and `stopped` are what happens in it by itself. */
  | { k: 'beat'; signals: readonly SignalId[]; stopped: readonly ProcessId[] };

export interface Run { moves: readonly Move[]; fault?: Fault }
export type Verdict =
  /** Every order left is good; `run` is the one carried out. */
  | { kind: 'safe'; run: Run }
  /** The worst order left, up to the moment it goes wrong. `order` goes on to the end: it obeys every sentence. */
  | { kind: 'fault'; fault: Fault; run: Run; order: readonly Move[] }
  /** No order obeys all the sentences. `clash`: the fewest that cannot be obeyed. `waiting`: they wait for something that never comes. */
  | { kind: 'stuck'; run: Run; clash: string[]; waiting?: SignalId };

type Bits = number;
interface Node { lock: Lock; done: Bits; from: number; move: Move | null }

export function createLock(plant: Plant, steps: readonly StepId[]) {
  const bit = new Map<string, Bits>();
  let next = 1;
  const give = (k: string) => { bit.set(k, next); next *= 2; };
  for (const s of steps) { give(`s:${s}`); give(`e:${s}`); }
  const all = next - 1;
  for (const s of SIGNALS) give(`x:${s}`);
  const begun = (s: StepId) => bit.get(`s:${s}`)!, ended = (s: StepId) => bit.get(`e:${s}`)!;
  const anchor = (of: StepId | SignalId) => (isSignal(of) ? bit.get(`x:${of}`)! : ended(of));
  const processes = PROCESS.filter((p) => steps.includes(p)), speaking = signalsOf(plant);
  const level = speaking.filter((s) => s === 'bell' || s === 'needle' || s === 'light');
  const runningOf = (done: Bits) => processes.filter((p) => done & begun(p) && !(done & ended(p)));
  const sets = new Map<string, ReadonlySet<StepId>>();
  const asSet = (list: readonly StepId[]) => { const k = list.join(); let v = sets.get(k); if (!v) sets.set(k, (v = new Set(list))); return v; };

  /** The sentences as tests on what has happened so far. */
  function compile(lines: readonly Sentence[]) {
    const needs: [Bits, Bits][] = [], prompt: [Bits, Bits][] = [], stops: [Bits, StepId][] = [], due: [Bits, Bits][] = [];
    for (const { say, step, of } of lines) {
      if (say === 'before') needs.push([ended(step), begun(of as StepId)]);
      else if (say === 'after' || say === 'when') needs.push([anchor(of), begun(step)]);
      else if (say === 'as-soon-as') prompt.push([anchor(of), begun(step)]);
      else if (say === 'until') stops.push([anchor(of), step]);
      else due.push([anchor(of), ended(step)]);
    }
    return {
      start: (done: Bits, s: StepId) => { const b = begun(s); return needs.every(([a, x]) => x !== b || done & a) && prompt.every(([a, x]) => x !== b || done & a); },
      stop: (done: Bits, s: StepId) => stops.every(([a, p]) => p !== s || done & a),
      /** May a beat pass? Not with something to be done at once. */
      wait: (done: Bits) => prompt.every(([a, x]) => !(done & a) || done & x) && stops.every(([a, p]) => !(done & a && done & begun(p)) || done & ended(p)),
      /** What a moment brings: too soon for what had to follow it, or too late for what had to be finished. */
      comes: (before: Bits, after: Bits) => {
        const fresh = after & ~before;
        return prompt.every(([a, x]) => !(fresh & a) || !(before & x)) && due.every(([a, x]) => !(fresh & a) || after & x);
      },
    };
  }
  type Law = ReturnType<typeof compile>;

  const bitsOf = (m: Move): Bits => {
    if (m.k === 'beat') return [...m.signals.map((s) => bit.get(`x:${s}`)!), ...m.stopped.map(ended)].reduce((a, b) => a | b, 0);
    return m.k === 'stop' ? ended(m.step) : isProcess(m.step) ? begun(m.step) : begun(m.step) | ended(m.step);
  };
  /** The hands that can move now, in the order of the case. */
  function hands(done: Bits, law: Law, afterFault: boolean): Move[] {
    const out: Move[] = [];
    for (const s of steps) {
      if (!(done & begun(s))) { if (law.start(done, s)) out.push({ k: 'start', step: s }); }
      else if (!(done & ended(s)) && (afterFault || !isProcess(s) || isTold(s, plant)) && law.stop(done, s)) out.push({ k: 'stop', step: s });
    }
    return out.filter((m) => law.comes(done, done | bitsOf(m)));
  }

  /** Once something has gone wrong: is there an order that obeys every sentence and begins like this? From here on
      water no longer counts (the instruments may speak at any moment), only what was said. */
  function ending(done0: Bits, lock: Lock, law: Law): Move[] | null {
    const seen = new Set<number>();
    const go = (done: Bits, clock: number, valve: number): Move[] | null => {
      if ((done & all) === all) return [];
      const k = (done * 11 + clock) * 11 + valve;
      if (seen.has(k)) return null;
      seen.add(k);
      for (const m of hands(done, law, true)) {
        const rest = go(done | bitsOf(m), clock, m.k === 'start' && m.step === 'open-vent' ? plant.valve ?? 0 : valve);
        if (rest) return [m, ...rest];
      }
      if (!law.wait(done)) return null;
      const timed: SignalId[] = [], c = plant.tide !== undefined ? Math.min(plant.tide, clock + 1) : 0, v = Math.max(0, valve - 1);
      if (plant.tide !== undefined && clock < plant.tide && c === plant.tide) timed.push('tide');
      if (valve === 1) timed.push('valve');
      const quiet = level.filter((s) => !(done & bit.get(`x:${s}`)!));
      for (const more of [[], ...quiet.map((s) => [s]), ...(quiet.length > 1 ? [quiet] : [])]) {
        const m: Move = { k: 'beat', signals: [...more, ...timed], stopped: [] }, after = done | bitsOf(m);
        if (!law.comes(done, after)) continue;
        const rest = go(after, c, v);
        if (rest) return [m, ...rest];
      }
      return null;
    };
    return go(done0, lock.clock, lock.valve);
  }

  /** Every order that obeys these sentences, as far as the first thing that goes wrong. */
  function explore(lines: readonly Sentence[], onlySafe = false) {
    const law = compile(lines), nodes: Node[] = [{ lock: startOf(plant), done: 0, from: -1, move: null }];
    const seen = new Set<number>([keyOf(nodes[0].lock) * 131072 * 2]);
    const faults: { node: number; move: Move; fault: Fault; lock: Lock; done: Bits }[] = [];
    let good = -1;
    const visit = (lock: Lock, done: Bits, from: number, move: Move) => {
      const k = keyOf(lock) * 131072 * 2 + done;
      if (!seen.has(k)) { seen.add(k); nodes.push({ lock, done, from, move }); }
    };
    for (let i = 0; i < nodes.length; i++) {
      const { lock, done } = nodes[i];
      if ((done & all) === all) {
        // everything is done: let the water settle and look where the load is
        let l = lock, fault: Fault | undefined;
        for (let n = 0; n < 4 && !fault; n++) { const b = beat(l, asSet([]), plant); l = b.lock; fault = b.fault; }
        if (!fault && !arrived(l, plant)) fault = 'unfinished';
        if (fault) faults.push({ node: i, move: { k: 'beat', signals: [], stopped: [] }, fault, lock: l, done });
        else if (good < 0) { good = i; if (onlySafe) break; }
        continue;
      }
      const running = asSet(runningOf(done));
      for (const m of hands(done, law, false)) {
        const after = done | bitsOf(m), r = m.k === 'start' ? act(lock, m.step, running, plant) : { lock };
        if ('fault' in r && r.fault) faults.push({ node: i, move: m, fault: r.fault, lock: r.lock, done: after });
        else visit(r.lock, after, i, m);
      }
      if (!law.wait(done)) continue;
      const b = beat(lock, running, plant), fresh = b.signals.filter((s) => !(done & bit.get(`x:${s}`)!));
      const m: Move = { k: 'beat', signals: fresh, stopped: b.stopped }, after = done | bitsOf(m);
      if (!law.comes(done, after)) continue;
      if (b.fault) faults.push({ node: i, move: m, fault: b.fault, lock: b.lock, done: after });
      else visit(b.lock, after, i, m);
    }
    const path = (i: number): Move[] => { const out: Move[] = []; for (let n = i; nodes[n].move; n = nodes[n].from) out.push(nodes[n].move!); return out.reverse(); };
    return { law, nodes, faults, good, path };
  }

  const size = (n: Bits) => { let c = 0; for (let x = n; x; x &= x - 1) c++; return c; };
  /** Can everything end well with these sentences? */
  const feasible = (lines: readonly Sentence[]) => explore(lines, true).good >= 0;
  /** Is there any order at all, good or bad, that obeys them? */
  const possible = (lines: readonly Sentence[]) => { const e = explore(lines); return e.good >= 0 || e.faults.some((f) => ending(f.done, f.lock, e.law)); };

  /** Several bad orders that these sentences allow, each of them to the end: at most one for each way of going wrong. */
  function dangers(lines: readonly Sentence[], limit = 12): (readonly Move[])[] {
    const e = explore(lines), out: Move[][] = [], seen = new Set<string>();
    for (const f of e.faults) {
      const kind = `${f.fault}:${f.move.k === 'beat' ? '' : f.move.step}`;
      if (seen.has(kind)) continue;
      const rest = ending(f.done, f.lock, e.law);
      if (!rest) continue;
      seen.add(kind);
      out.push([...e.path(f.node), f.move, ...rest]);
      if (out.length === limit) break;
    }
    return out;
  }

  function judge(lines: readonly Sentence[]): Verdict {
    const e = explore(lines);
    const ranked = e.faults.map((f, i) => ({ f, i })).sort((a, b) => FAULTS.indexOf(a.f.fault) - FAULTS.indexOf(b.f.fault) || a.i - b.i);
    for (const { f } of ranked) {
      const rest = ending(f.done, f.lock, e.law);
      if (!rest) continue;
      const moves = [...e.path(f.node), f.move];
      return { kind: 'fault', fault: f.fault, run: { moves, fault: f.fault }, order: [...moves, ...rest] };
    }
    if (e.good >= 0) return { kind: 'safe', run: { moves: e.path(e.good) } };
    // as far as the machine can go: the order with most things done, and what becomes of it
    const last = e.nodes.reduce((b, n, i) => (size(n.done) > size(e.nodes[b].done) ? i : b), 0);
    let at = last, hit = e.faults.find((f) => f.node === at);
    for (let i = e.nodes.findIndex((n) => n.from === at && n.move?.k === 'beat'); !hit && i >= 0; i = e.nodes.findIndex((n) => n.from === at && n.move?.k === 'beat')) { at = i; hit = e.faults.find((f) => f.node === at && f.move.k === 'beat'); }
    const clash = smallest(lines, (some) => !possible(some)), dead = clash.map((s) => s.of).find((o): o is SignalId => isSignal(o) && !speaking.includes(o));
    return { kind: 'stuck', run: { moves: hit ? [...e.path(at), hit.move] : e.path(at), fault: hit?.fault }, clash: clash.map((s) => s.id), waiting: dead };
  }
  /** Does this order obey the sentence? */
  function obeys(order: readonly Move[], line: Sentence): boolean {
    const law = compile([line]);
    let done = 0;
    for (const m of order) {
      if (m.k === 'start' && !law.start(done, m.step)) return false;
      if (m.k === 'stop' && !law.stop(done, m.step)) return false;
      if (m.k === 'beat' && !law.wait(done)) return false;
      const after = done | bitsOf(m);
      if (!law.comes(done, after)) return false;
      if (m.k === 'beat' && m.stopped.some((p) => !law.stop(after, p))) return false;
      done = after;
    }
    return true;
  }
  return { plant, steps, judge, dangers, feasible, possible, obeys, explore };
}
export type LockRules = ReturnType<typeof createLock>;

/** The smallest group (first in order) that passes the test; all of them if none smaller does. */
export function smallest<T>(list: readonly T[], test: (some: readonly T[]) => boolean): T[] {
  for (let n = 1; n < list.length; n++) for (const some of choose(list, n)) if (test(some)) return some;
  return [...list];
}
export function* choose<T>(list: readonly T[], n: number, from = 0): Generator<T[]> {
  if (n === 0) { yield []; return; }
  for (let i = from; i <= list.length - n; i++) for (const rest of choose(list, n - 1, i + 1)) yield [list[i], ...rest];
}
