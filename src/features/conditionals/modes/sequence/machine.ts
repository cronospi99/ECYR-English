/* The Tidal Lock as a machine: a chamber between the city (dry) and the sea, in whole numbers and whole beats.
   Pure and deterministic. Nothing here knows which order is right: it only knows what water, air and weight do,
   and says so when something goes wrong. Nobody is ever hurt.

   Time: what a hand does (a gate, a valve, a hook) takes no time; water and air move one unit per beat. */

/* ---------- constants ---------- */
/** Water level of the chamber: 0 = dry like the city, SEA = level with the sea. */
export const SEA = 4;
/** With less water than this, whatever is loose falls to the floor. */
export const FLOAT = 2;
/** A floating load that is still tied stands this much water, and no more. */
export const PULL = 3;
/** Air squeezed in (or sucked out) that the valves cannot hold. */
export const SQUEEZE = 2;
/** Beats to fill the air tanks of the bathyscaphe, and to warm the cabin of the divers. */
export const CHARGED = 3, WARM = 3;

/* ---------- pieces ---------- */
export type StepId =
  | 'close-inner' | 'open-inner' | 'close-outer' | 'open-outer' | 'open-vent' | 'close-vent'
  | 'release' | 'hook' | 'set-net' | 'fill' | 'drain' | 'charge' | 'heat';
/** These last: they start, run and stop. The others are done at once. */
export const PROCESS = ['fill', 'drain', 'charge', 'heat'] as const satisfies readonly StepId[];
export type ProcessId = (typeof PROCESS)[number];
export const isProcess = (id: StepId): id is ProcessId => (PROCESS as readonly string[]).includes(id);

/** Water and pumps of a case that run until they are told to stop. */
export const isTold = (id: StepId, p: Plant) => (id === 'fill' || id === 'drain') && !p.selfStop.includes(id);

/** What the instruments tell, each one once. */
export type SignalId =
  /** Level with the sea. */ | 'bell'
  /** The needle of the gauge gets to the green line. */ | 'needle'
  /** The lamp turns green: it is safe (each case says for what). */ | 'light'
  /** High water is over. */ | 'tide'
  /** The spring of the air valve gives out. */ | 'valve';

/** One lock: how it is set up and what it has to do. */
export interface Plant {
  /** Out to sea, or home to the city. */
  way: 'out' | 'in';
  load: 'bathyscaphe' | 'cargo' | 'divers';
  start: Partial<Lock>;
  /** Water and pumps that stop by themselves; the others run until they are told. */
  selfStop: readonly ProcessId[];
  needle?: number;
  light?: number;
  /** The bell is there but does not ring. */
  mute?: boolean;
  /** An old seal: when nothing pushes the water, the level goes down. */
  leak?: boolean;
  /** Beat at which the tide turns. */
  tide?: number;
  /** Beats the air valve stays open: it can only be used once. */
  valve?: number;
}

/** Everything about the lock at one moment. Gates and the like: 1 = open. */
export interface Lock {
  water: number;
  /** Air against normal: more than 0 squeezed, less than 0 sucked out. */
  air: number;
  inner: 0 | 1;
  outer: 0 | 1;
  /** 2 = the spring gave out: it stays shut. */
  vent: 0 | 1 | 2;
  /** The load is held by the chains (or the net). */
  held: 0 | 1;
  /** The boats wait outside with the net spread. */
  net: 0 | 1;
  load: 'chamber' | 'sea' | 'city';
  charge: number;
  warmth: number;
  /** Beats left to the air valve; beats since the lever was pulled, while a tide is awaited. */
  valve: number;
  clock: number;
}
const EMPTY: Lock = { water: 0, air: 0, inner: 0, outer: 0, vent: 0, held: 1, net: 0, load: 'chamber', charge: 0, warmth: 0, valve: 0, clock: 0 };
export const startOf = (p: Plant): Lock => ({ ...EMPTY, ...p.start });
export const keyOf = (l: Lock) =>
  ((((((((((l.water * 5 + l.air + 2) * 2 + l.inner) * 2 + l.outer) * 3 + l.vent) * 2 + l.held) * 2 + l.net) * 3 + (l.load === 'chamber' ? 0 : l.load === 'sea' ? 1 : 2)) * 4 + l.charge) * 4 + l.warmth) * 10 + l.valve) * 10 + l.clock;

/* ---------- what can go wrong ---------- */
/** From the most to the least dramatic: of all that may happen, the machine shows the first of this list. */
export const FAULTS = [
  /** A gate to the sea opened with less water inside: the sea hits. */ 'surge',
  /** Water ran into the city. */ 'spill',
  /** Loose with no water under it: it lands on its rubber feet. */ 'drop',
  /** The ropes held down something that floats, and they snap. */ 'snap',
  /** The air hose was still on. */ 'hose',
  /** The cargo went off with the current. */ 'adrift',
  /** Without air in its tanks it goes down, and has to be fished out. */ 'sinks',
  /** Air and water fight in the pipe: bubbles everywhere. */ 'bubbles',
  /** Air sucked out: the walls creak and the pump stops. */ 'vacuum',
  /** More water than fits. */ 'overflow',
  /** The gate is open and the filling pump still pushes: a whirlpool spins the load. */ 'whirl',
  /** The pump tries to empty the sea. */ 'strain',
  /** The pump has nothing left to pump and overheats. */ 'dry-pump',
  /** The stove has no air. */ 'smoke',
  /** The door opened before the cabin was warm. */ 'cold',
  /** The tide turned with the load still inside. */ 'late',
  /** All done, and the load is where it was. */ 'unfinished',
] as const;
export type Fault = (typeof FAULTS)[number];

export interface Change { lock: Lock; fault?: Fault }
export interface Beat extends Change { signals: SignalId[]; stopped: ProcessId[] }

/** What a hand does, at once. Starting and stopping a process moves nothing by itself. */
export function act(l: Lock, id: StepId, running: ReadonlySet<StepId>, p: Plant): Change {
  const n = { ...l };
  switch (id) {
    case 'close-inner': n.inner = 0; return { lock: n };
    case 'close-outer': n.outer = 0; return { lock: n };
    case 'set-net': n.net = 1; return { lock: n };
    case 'hook': n.held = 1; return { lock: n };
    case 'close-vent': n.vent = 0; return { lock: n };
    case 'open-vent':
      n.vent = 1; n.air = 0; n.valve = p.valve ?? 0;
      return { lock: n, fault: l.outer ? 'bubbles' : undefined }; // the sea goes up the air pipe
    case 'open-outer':
      n.outer = 1; n.water = SEA; n.air = 0;
      return { lock: n, fault: l.water < SEA || l.inner ? 'surge' : l.vent === 1 || l.air !== 0 ? 'bubbles' : undefined };
    case 'open-inner':
      n.inner = 1;
      return { lock: n, fault: l.water > 0 ? 'spill' : p.load === 'divers' && l.warmth < WARM ? 'cold' : undefined };
    case 'release':
      n.held = 0;
      return { lock: n, fault: l.water < FLOAT ? 'drop' : running.has('charge') ? 'hose' : undefined };
    default: return { lock: n };
  }
}

/** One beat: water, air, load, and then what the instruments say. */
export function beat(l: Lock, running: ReadonlySet<StepId>, p: Plant): Beat {
  const n = { ...l }, stopped: ProcessId[] = [], signals: SignalId[] = [];
  let fault: Fault | undefined;
  const wrong = (f: Fault) => { fault ??= f; };
  const squeeze = (d: 1 | -1) => {
    if (n.vent === 1) return;
    n.air = Math.max(-SQUEEZE, Math.min(SQUEEZE, n.air + d));
    if (Math.abs(n.air) >= SQUEEZE) wrong(d > 0 ? 'bubbles' : 'vacuum');
  };
  const piped = p.start.vent !== undefined; // without an air pipe of its own, the chamber breathes by itself
  if (running.has('fill') && !l.outer) {
    if (l.inner) wrong('spill');
    else if (l.water >= SEA) wrong('overflow');
    else { n.water++; if (piped) squeeze(1); }
  } else if (running.has('fill')) wrong('whirl');
  if (running.has('drain')) {
    if (l.outer) wrong('strain');
    else if (l.water <= 0) wrong('dry-pump');
    else { n.water--; if (piped) squeeze(-1); }
  }
  if (p.leak && !running.has('fill') && !l.outer && l.water > 0) n.water--;
  if (running.has('charge')) n.charge = Math.min(CHARGED, n.charge + 1);
  if (running.has('heat')) { if (l.vent === 1) n.warmth = Math.min(WARM, n.warmth + 1); else wrong('smoke'); }

  if (n.load === 'chamber') {
    if (!n.held && n.water < FLOAT) wrong('drop');
    if (n.held && p.load === 'cargo' && n.water >= PULL) wrong('snap');
    if (p.way === 'out' && !n.held && n.outer) {
      n.load = 'sea';
      if (p.load === 'cargo' && !n.net) wrong('adrift');
      if (p.start.charge !== undefined && n.charge < CHARGED) wrong('sinks');
    }
    if (p.way === 'in' && n.inner && !n.outer && n.water === 0) n.load = 'city';
  }

  if (running.has('fill') && p.selfStop.includes('fill') && n.water >= SEA) stopped.push('fill');
  if (running.has('drain') && p.selfStop.includes('drain') && n.water <= 0) stopped.push('drain');
  if (running.has('charge') && n.charge >= CHARGED) stopped.push('charge');
  if (running.has('heat') && n.warmth >= WARM) stopped.push('heat');

  const gets = (to: number | undefined) => to !== undefined && n.water === to && l.water !== to;
  if (!p.mute && gets(SEA)) signals.push('bell');
  if (gets(p.needle)) signals.push('needle');
  if (gets(p.light)) signals.push('light');
  if (l.valve > 0 && --n.valve === 0) { n.vent = 2; signals.push('valve'); }
  if (p.tide !== undefined && l.clock < p.tide && ++n.clock === p.tide) {
    signals.push('tide');
    if (n.load === 'chamber') wrong('late');
  }
  return { lock: n, fault, signals, stopped };
}
export const arrived = (l: Lock, p: Plant) => l.load === (p.way === 'out' ? 'sea' : 'city');
/** Instruments of a lock that can speak at all. */
export function signalsOf(p: Plant): SignalId[] {
  return [
    ...(p.mute ? [] : ['bell' as const]), ...(p.needle !== undefined ? ['needle' as const] : []), ...(p.light !== undefined ? ['light' as const] : []),
    ...(p.tide !== undefined ? ['tide' as const] : []), ...(p.valve !== undefined ? ['valve' as const] : []),
  ];
}
