/* Map 2, the Pressure Lift: its rules (lift.ts) and its sentences (../sentences-lift.ts) joined for the game. */
import type { Tx } from '@/lib/gameLang';
import { type State, type TripKind } from '../rules';
import {
  LIFT_ACTIONS, LIFT_AFTER, LIFT_CHIPS, LIFT_GLOSSARY, LIFT_HELP, LIFT_INTRO, LIFT_MISHAP, LIFT_PARTS, LIFT_STUCK_HINT, LIFT_TRIP, LIFT_WHATIF_NEEDS,
  liftCause, liftEpilogue, liftExperiments, liftLawLine, liftSaves, liftTripLine, liftTripPrompt, liftWhatIf, type LiftLawId, type LiftTripMessage,
} from '../sentences-lift';
import { LIFT, liftWhatIfs, type LiftWorld } from './lift';
import type { MapPack } from './pack';

const messageOf = (kind: TripKind<LiftWorld>, up: boolean): LiftTripMessage => (kind === 'level' ? (up ? 'level-up' : 'level-down') : kind as LiftTripMessage);
/** The law behind each ride that does not start. */
const LAW: Partial<Record<LiftTripMessage, LiftLawId>> = { 'level-up': 'balance', 'too-heavy': 'balance', 'level-down': 'down', 'too-light': 'down', 'no-lever': 'lever' };
const POWERED: Record<string, Tx> = { 'pump-light': ['pump and lights', 'bomba y luces'], 'pump-brake': ['pump and brake', 'bomba y freno'], 'brake-light': ['brake and lights', 'freno y luces'] };
const has = (s: State<LiftWorld>, circuit: string) => s.vars.power.includes(circuit);

const LIGHTS: MapPack<LiftWorld>['lights'] = {
  'free-cable': ['cable'], 'start-generator': ['generator'], 'feed-pump-light': ['panel', 'pump', 'light'], 'feed-pump-brake': ['panel', 'pump', 'brake'],
  'feed-brake-light': ['panel', 'brake', 'light'], 'feed-all': ['panel', 'generator'], 'drain-lobby': ['pump', 'lobby'], 'close-top': ['door-top'],
  'open-bottom': ['door-bottom'], 'fill-half': ['tank', 'pump'], 'fill-full': ['tank', 'pump'], 'oil-brake': ['brake'], 'tighten-brake': ['brake'],
  'bail-cabin': ['cabin'], 'winch-down': ['winch', 'cabin'], board: ['cabin'],
};

export const LIFT_PACK: MapPack<LiftWorld> = {
  id: 'lift', enabled: true, title: LIFT_INTRO.title, def: LIFT,

  intro: { story: LIFT_INTRO.story, goal: LIFT_INTRO.goal, rules: (d) => (LIFT.difficulties[d].lever ? [LIFT_INTRO.leverRule] : []) },
  help: LIFT_HELP,
  glossary: LIFT_GLOSSARY,
  forms: {
    lifts: 'lift', cabins: 'cabin', tanks: 'tank', cables: 'cable', brakes: 'brake', tightened: 'tighten', generators: 'generator', circuits: 'circuit', fuses: 'fuse',
    pumps: 'pump', drained: 'drain', flooded: 'flood', guards: 'guard', levers: 'lever', tides: 'tide',
  },
  parts: {
    cabin: LIFT_PARTS.cabin, tank: LIFT_PARTS.tank, cable: LIFT_PARTS.cable, brake: LIFT_PARTS.brake, lever: LIFT_PARTS.lever, generator: LIFT_PARTS.generator,
    panel: LIFT_PARTS.generator, pump: LIFT_PARTS.pump, winch: LIFT_PARTS.winch, light: LIFT_PARTS.lights, lobby: LIFT_PARTS.lobby,
    'door-top': LIFT_PARTS.topDoors, 'door-bottom': LIFT_PARTS.bottomDoors,
  },
  crew: {
    X: { one: LIFT_CHIPS.X, two: ['lamp · weigh 1 each', 'lámpara · pesan 1 cada una'] },
    Y: { one: LIFT_CHIPS.Y, two: ['guards · weigh 2 each', 'vigilantes · pesan 2 cada uno'] },
    Z: { one: LIFT_CHIPS.Z, two: ['fuel · weigh 3 each', 'bidón · pesan 3 cada uno'] },
  },
  ui: {
    board: ['Get into the cabin', 'Entrar en la cabina'],
    ready: ['Ready to go', 'Listos para salir'],
    whoGoes: ['Who goes up?', '¿Quién sube?'],
    whoReturns: ['Who goes down?', '¿Quién baja?'],
    done: ['Upstairs', 'Arriba'],
    trip: ['this ride', 'este viaje'],
    go: ['Go up', 'Subir'],
    return: ['Go down', 'Bajar'],
    here: ['People on this floor', 'Personas en este piso'],
    experiment: ['Before the ride: find the law', 'Antes del viaje: descubre la ley'],
  },

  boarding({ state, rules }, riders) {
    const down = state.raftSide === 1;
    if (riders.length) return { state: 'ready', say: down ? ['Ready? Press Go down.', '¿Listos? Pulsa Bajar.'] : ['Ready? Press Go up.', '¿Listos? Pulsa Subir.'] };
    const say: Tx = down
      ? ['The cabin is upstairs now, but the others still need it. Touch the people who will go down, then press Go down.', 'La cabina está ahora arriba, pero los demás todavía la necesitan. Toca a las personas que van a bajar y pulsa Bajar.']
      : ['Touch the people who will go up. Then press Go up.', 'Toca a las personas que van a subir. Después pulsa Subir.'];
    // the rule of the lever, only where the level has one
    return { state: 'empty', say: rules.def.lever ? [`${say[0]} A guard must stay at the lever.`, `${say[1]} Un vigilante debe quedarse en la palanca.`] : say };
  },
  drives: () => true,
  elsewhere: (raftSide) => (raftSide === 0 ? ['upstairs', 'arriba'] : ['in the lobby', 'en el vestíbulo']),

  actions: LIFT_ACTIONS,
  lights: LIGHTS,
  touches: (option, piece) => LIGHTS[option][0] === piece,
  // the sounds of the river that fit best, until this map has its own
  cues: {
    'free-cable': 'untieRaft', 'start-generator': 'placeCrank', 'feed-pump-light': 'closeGate', 'feed-pump-brake': 'closeGate', 'feed-brake-light': 'closeGate',
    'feed-all': 'crossBridge', 'drain-lobby': 'recoverRope', 'close-top': 'closeGate', 'open-bottom': 'launch', 'fill-half': 'collectPlanks', 'fill-full': 'collectPlanks',
    'oil-brake': 'guide', 'tighten-brake': 'reinforce', 'bail-cabin': 'fetchPlanks', 'winch-down': 'fetchRaft',
  },
  outcome: (_, __, outcome) => outcome,
  after: (id, stumble) => (stumble && stumble !== 'fuse' ? LIFT_MISHAP[stumble] : LIFT_AFTER[id]),
  effect: (id, { outcome }) => ({
    sign: id === 'feed-all' ? { type: 'spark' } : outcome === 'both' || outcome === 'flood' ? { type: 'splash' } : undefined,
    laws: outcome === 'both' ? ['doors'] : id === 'feed-all' || id === 'start-generator' ? ['circuits'] : [],
  }),
  mood: ({ vars: v }) => ({ calm: v.lobby === 'low', lost: v.cabin === 'wet', fallen: false }),

  experiments: liftExperiments,
  sign: (law) => ({ type: 'law', law }),
  law: liftLawLine,

  tripPrompt: liftTripPrompt,
  tripLine: liftTripLine,
  tripLaws: ({ state: s }) => (s.raftSide === 0 ? [...(has(s, 'pump') ? [] : ['by-hand'] as const), 'empties'] : has(s, 'light') ? [] : ['dark']),
  refused({ state }, kind) {
    if (kind === 'ok' || kind === 'runaway') return null;
    const message = messageOf(kind, state.raftSide === 0);
    return { message: LIFT_TRIP[message], sign: { type: 'refused', kind }, law: LAW[message] };
  },
  mishap: (kind) => (kind === 'runaway' ? { stumble: 'brake', law: 'brake', path: ['The cabin ran out of control', 'La cabina se desbocó'], sentence: LIFT_TRIP.runaway } : null),
  path: {
    leg: (from) => (from === 0 ? ['Up', 'Subida'] : ['Down', 'Bajada']),
    finished: (n) => [`They finished: ${n} ${n === 1 ? 'ride' : 'rides'}`, `Terminaron: ${n} ${n === 1 ? 'viaje' : 'viajes'}`],
    recalled: ['Called everyone back', 'Llamaron a todos de vuelta'],
  },
  arrived: ['Everybody is on the dry deck!', '¡Todos están en la cubierta seca!'],
  wayName(key) {
    const [brake, power] = key.split(':'), b: Tx = brake === 'T' ? ['tight brake', 'freno ajustado'] : ['loose brake', 'freno sin ajustar'];
    const on = POWERED[power] ?? POWERED['pump-light'];
    return [`${b[0]} + ${on[0]}`, `${b[1]} + ${on[1]}`];
  },
  stuck: LIFT_STUCK_HINT,

  whatIfs: ({ rules, state }) => liftWhatIfs(rules, state).map((w) => w.id),
  whatIf: (id) => liftWhatIf(id),
  whatIfFacts({ rules, state }, id): Tx {
    const need = LIFT_WHATIF_NEEDS[id], saves = liftSaves(liftWhatIfs(rules, state).find((w) => w.id === id)?.saves ?? 0);
    return [`${need[0]} ${saves[0]}`, `${need[1]} ${saves[1]}`];
  },
  cause: (k) => liftCause(k),
  mishapText: LIFT_MISHAP,
  /** The mistake was the ride that left somebody light alone upstairs, not the winch that came to the rescue. */
  rewindTo(history, k) {
    const last = history.length - 1;
    if (k !== 'stranded') return last;
    const ride = history.findLastIndex((s) => s.raftSide === 0);
    return ride < 0 ? last : ride;
  },
  epilogue: ({ rules, state }, { stumbled }) => liftEpilogue({ brake: rules.way(state).brake, lights: has(state, 'light'), stumbled }),
};
