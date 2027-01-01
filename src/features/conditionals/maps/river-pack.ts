/* Map 1, the river: its rules (river.ts) and its sentences (../sentences.ts) joined for the game. */
import { ACTION_CUE } from '../feedback';
import { total, type RiverWorld } from '../rules';
import {
  ACTIONS, AFTER, cause, epilogue, experiments, GLOSSARY, HANDS_FULL, L, lawLine, MISHAP, NOBODY_ROWS, PEOPLE, STUCK_HINT, tripPrompt, whatIf,
} from '../sentences';
import { LIFT_HELP } from '../sentences-lift';
import { LIGHTS, touches } from '../view';
import type { Tx } from '@/lib/gameLang';
import type { MapPack } from './pack';
import { RIVER } from './river';
import { loadText } from './words';

// the chip of PEOPLE begins with the letter of the group
const chip = (x: Tx): Tx => [x[0].replace(/^. · /, ''), x[1].replace(/^. · /, '')];

export const RIVER_PACK: MapPack<RiverWorld> = {
  id: 'river', enabled: true, title: L('The river', 'El río'), def: RIVER,

  intro: {
    story: [L('A broken bridge, a fast river and people who must get across.', 'Un puente roto, un río con fuerza y gente que tiene que cruzar.')],
    goal: L('The world obeys your sentences: spend as few tides as you can.', 'El mundo obedece tus oraciones: gasta las menos mareas posibles.'),
    rules: () => [],
  },
  // these three are about the machine, not about a map
  help: LIFT_HELP.slice(0, 3),
  glossary: GLOSSARY,
  forms: { gates: 'gate', cranks: 'crank', rafts: 'raft', banks: 'bank', drifts: 'drift', drifted: 'drift', nets: 'net', tides: 'tide' },
  parts: {
    bridge: L('the bridge', 'el puente'), rope: L('the rope', 'la cuerda'), crank: L('the crank', 'la manivela'), gate: L('the gate', 'la compuerta'),
    planks: L('the planks', 'las tablas'), raft: L('the raft', 'la balsa'), net: L('the net', 'la red'),
  },
  crew: {
    X: { one: chip(PEOPLE.X.chip), two: ['lamp · row', 'lámpara · reman'] },
    Y: { one: chip(PEOPLE.Y.chip), two: ['guards · row', 'vigilantes · reman'] },
    Z: { one: chip(PEOPLE.Z.chip), two: ['fuel · can’t row', 'bidón · no reman'] },
  },
  ui: {
    board: ['Go to the raft and start crossing', 'Ir a la balsa y empezar a cruzar'],
    ready: ['Ready to cross', 'Listos para cruzar'],
    whoGoes: ['Who crosses?', '¿Quién cruza?'],
    whoReturns: ['Who goes back?', '¿Quién vuelve?'],
    done: ['Far bank', 'Otra orilla'],
    trip: ['this crossing', 'este viaje'],
    go: ['Cross', 'Cruzar'],
    return: ['Go back', 'Volver a cruzar'],
    here: ['People on this bank', 'Personas en esta orilla'],
    experiment: ['Before the trip: find the law', 'Antes del viaje: descubre la ley'],
  },

  boarding({ state, rules }, riders) {
    const back = state.raftSide === 1;
    if (!riders.length) {
      return {
        state: 'empty',
        say: back
          ? ['The raft is on this side now, but the others still need it. Touch someone who can row, then press Go back.', 'La balsa está ahora en esta orilla, pero los demás todavía la necesitan. Toca a alguien que pueda remar y pulsa Volver a cruzar.']
          : ['Touch the people who will cross. Somebody must row.', 'Toca a las personas que van a cruzar. Alguien tiene que remar.'],
      };
    }
    if (riders.every((r) => !rules.def.rowers.includes(r.k))) {
      const names = riders.map((r) => r.name), full = riders.length >= rules.seats(state);
      const who = (and: string) => names.join(` ${and} `);
      return {
        state: 'warn',
        say: [
          `${who('and')} can’t row. ${full ? 'Take one person off and add someone who can.' : 'Add someone who can.'}`,
          `${who('y')} no ${names.length > 1 ? 'pueden' : 'puede'} remar. ${full ? 'Baja a una persona y sube a alguien que sí pueda.' : 'Sube a alguien que sí pueda.'}`,
        ],
      };
    }
    return { state: 'ready', say: back ? ['Ready? Press Go back.', '¿Listos? Pulsa Volver a cruzar.'] : ['Ready? Press Cross.', '¿Listos? Pulsa Cruzar.'] };
  },
  drives: ({ rules }, k) => rules.def.rowers.includes(k),
  elsewhere: () => ['on the other bank', 'en la otra orilla'],

  actions: ACTIONS,
  lights: LIGHTS,
  touches,
  cues: ACTION_CUE,
  outcome: (v, id, outcome) => (id === 'reinforce' && total(v.rules.def.people) === 5 ? 'five' : outcome),
  after: (id) => AFTER[id],
  effect: (_, r) => ({ sign: r.splash ? { type: 'splash' } : undefined, laws: [...(r.splash ? ['bridge'] as const : []), ...(r.stumble ? ['current'] as const : [])] }),

  mood: ({ vars: v }) => ({ calm: v.current === 'slow', lost: v.planks === 'net' || v.raft === 'net', fallen: v.bridge === 'fallen' }),

  experiments,
  sign: (law) => (law === 'rower' ? { type: 'nobody' } : { type: 'spark' }),
  law: lawLine,

  tripPrompt,
  tripLine(load, from) {
    const single = total(load) === 1, who = load.X ? 'X' : load.Y ? 'Y' : 'Z';
    return {
      en: `If ${loadText(load)} ${single ? 'takes' : 'take'} the raft ${from === 0 ? 'across' : 'back'}, ${single ? PEOPLE[who].the : 'they'} will reach the ${from === 0 ? 'far' : 'near'} bank.`,
      es: `Si ${loadText(load, true)} ${single ? 'lleva' : 'llevan'} la balsa ${from === 0 ? 'al otro lado' : 'de vuelta'}, ${single ? 'llegará' : 'llegarán'} a la orilla ${from === 0 ? 'de enfrente' : 'de partida'}.`,
    };
  },
  tripLaws: () => [],
  refused: (_, kind, load) => (kind === 'nobody-rows' ? { message: NOBODY_ROWS, note: load.Z ? HANDS_FULL : undefined, sign: { type: 'nobody' }, law: 'rower' } : null),
  mishap: (kind) => (kind === 'flare' ? { stumble: kind, law: 'fire', path: ['A fire on the raft', 'Fuego en la balsa'] }
    : kind === 'bankfire' ? { stumble: kind, law: 'fire', path: ['A fire on the bank', 'Fuego en la orilla'] } : null),
  path: {
    leg: (from) => (from === 0 ? ['Across', 'Ida'] : ['Back', 'Vuelta']),
    finished: (n) => [`They finished: ${n} ${n === 1 ? 'crossing' : 'crossings'}`, `Terminaron: ${n} ${n === 1 ? 'viaje' : 'viajes'}`],
    recalled: ['Called everyone back', 'Llamaron a todos de vuelta'],
  },
  arrived: ['Everybody got across!', '¡Todos cruzaron!'],
  wayName(key, d) {
    const guide: Tx = key[1] === 'G' ? ['guide rope', 'cuerda guía'] : ['no guide rope', 'sin cuerda guía'];
    const raft: Tx = key[0] === 'R' ? ['strong raft', 'balsa reforzada'] : ['basic raft', 'balsa sin reforzar'];
    return d === 'easy' ? guide : [`${raft[0]} + ${guide[0]}`, `${raft[1]} + ${guide[1]}`];
  },
  stuck: STUCK_HINT,

  whatIfs({ state: { vars: v } }) {
    const out: RiverWorld['whatIf'][] = [];
    if (v.planks !== 'raft' && v.planks !== 'none') out.push('stronger');
    if (v.rope !== 'guide') out.push('rope');
    if (v.current === 'strong') out.push('gate');
    if (v.bridge === 'hanging' && v.planks === 'bridge') out.push('bridge');
    return out;
  },
  whatIf: (id, s) => whatIf(id, s.vars.current === 'slow'),
  /** What the imagined change would really mean, without spending anything. */
  whatIfFacts({ state, rules: r, difficulty }, id) {
    const hard = difficulty === 'hard';
    const two = r.crossings('base');
    const three = r.crossings('reinforced');
    if (id === 'stronger') {
      const need: Tx = hard
        ? ['To make this real, you need the planks, the rope and 1 tide.', 'Para hacerlo realidad necesitas las tablas, la cuerda y 1 marea.']
        : ['To make this real, you need the planks and 1 tide.', 'Para hacerlo realidad necesitas las tablas y 1 marea.'];
      const then: Tx = two === null
        ? [`Then ${three} crossings are enough. With two seats you could never get everybody across.`, `Entonces bastan ${three} viajes. Con dos puestos nunca podrías pasar a todos.`]
        : [`Then ${three} crossings are enough instead of ${two}.`, `Entonces bastan ${three} viajes en vez de ${two}.`];
      return [`${need[0]} ${then[0]}`, `${need[1]} ${then[1]}`];
    }
    if (id === 'rope') {
      const n = state.vars.planks === 'raft' && !hard ? three : two;
      const also: Tx = hard
        ? ['The same rope can’t hold the planks too.', 'La misma cuerda no puede sujetar también las tablas.']
        : ['', ''];
      const then: Tx = n === null
        ? ['It would make each crossing cheaper, but it would not add a seat.', 'Haría más barato cada viaje, pero no añadiría ningún puesto.']
        : [`Then ${n} crossings cost ${n} tides instead of ${n * 2}.`, `Entonces ${n} viajes cuestan ${n} mareas en vez de ${n * 2}.`];
      return [`To make this real, you need the rope and 1 tide. ${then[0]} ${also[0]}`.trim(), `Para hacerlo realidad necesitas la cuerda y 1 marea. ${then[1]} ${also[1]}`.trim()];
    }
    if (id === 'gate')
      return ['To make this real, put the crank on and close the gate (1 tide each). Then the raft can cross and the planks won’t drift away.', 'Para hacerlo realidad, pon la manivela y cierra la compuerta (1 marea cada una). La balsa podrá cruzar y las tablas no se irán.'];
    return state.vars.current === 'slow'
      ? ['To make this real: 1 tide to bring the bridge down, and 1 more to pick up the planks.', 'Para hacerlo realidad: 1 marea para tumbar el puente y 1 más para recoger las tablas.']
      : ['To make this real: 1 tide to bring the bridge down, and 3 more to bring the planks back from the net.', 'Para hacerlo realidad: 1 marea para tumbar el puente y 3 más para traer las tablas de la red.'];
  },
  cause,
  mishapText: MISHAP,
  epilogue: ({ rules: r, state }, { burnt }) => epilogue({ ...r.way(state), burnt, neededRaft: r.crossings('base') === null }),
};
