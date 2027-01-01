/* Every English sentence the player reads or builds, gathered here so it can be
   reviewed in one place. `es` is the Spanish help shown only on request.
   Result cards: `yes` = what really happens, `no` = a grammatical but false
   prediction, `bad` = two wrong verb forms of OTHER true consequences (one is
   drawn per game), each with its reason and the same sentence corrected (`fix`). */
import type { ActionId, DifficultyId, Kind, Stumble } from './rules';
import type { Tx } from '@/lib/gameLang';

export interface Line { en: string; es: string }
export interface BadLine extends Line { why: Tx; fix: Line }
export interface Trio { yes: Line; no: Line; bad: readonly BadLine[] }

export const L = (en: string, es: string): Line => ({ en, es });
/** Wrong form, its Spanish meaning (also the meaning of the fix), the corrected English and why. */
export const B = (en: string, es: string, fix: string, why: Tx): BadLine => ({ en, es, fix: { en: fix, es }, why });

type W = [string, string];
export const WILL =(ok: string): W => [`After "will" use the base form of the verb: "${ok}".`, `Después de "will" va el verbo en forma base: "${ok}".`];
export const NO_TO = (ok: string): W => [`After "will" there is no "to": "${ok}".`, `Después de "will" no va "to": "${ok}".`];
export const NO_BE = (ok: string): W => [`Do not put "be" before another base verb: "${ok}".`, `No pongas "be" antes de otro verbo en forma base: "${ok}".`];
export const SUBJ = (ok: string): W => [`An English verb needs a subject: "${ok}".`, `En inglés el verbo necesita sujeto: "${ok}".`];
export const NEG = (ok: string): W => [`Make the negative with "won’t" + base form: "${ok}".`, `El negativo se forma con "won’t" + forma base: "${ok}".`];
export const CAN = (ok: string): W => [`"Will" and "can" cannot go together: "${ok}".`, `"Will" y "can" no van juntos: "${ok}".`];
export const MUST = (ok: string): W => [`"Will" and "must" cannot go together: "${ok}".`, `"Will" y "must" no van juntos: "${ok}".`];
export const GOING = (ok: string): W => [`"Going to" needs "am/is/are" before it: "${ok}".`, `"Going to" necesita "am/is/are" delante: "${ok}".`];
export const NOT_WOULD = (ok: string): W => [`In the "if" part use "had" + past participle, not "would have": "${ok}".`, `En la parte con "if" va "had" + participio, no "would have": "${ok}".`];
export const PART =(ok: string): W => [`Use the past participle here: "${ok}".`, `Aquí va el participio: "${ok}".`];

/* ---------- First conditional: the real actions ---------- */

export interface ActionText {
  /** The condition card. */
  cond: Line;
  /** Medium: the same condition with another linker. */
  medium?: Line;
  /** Hard: a more formal version. */
  hard?: Line;
  /** Short name for the path summary. */
  name: Tx;
  out: Record<string, Trio>;
}

export const ACTIONS: Record<ActionId, ActionText> = {
  'cross-bridge': {
    cond: L('If we try to walk across the broken bridge', 'Si intentamos cruzar por el puente roto'),
    name: ['Walked onto the bridge', 'Pisaron el puente'],
    out: {
      strong: {
        yes: L('it will fall and the planks will drift down to the net', 'se caerá y las tablas se irán a la red'),
        no: L('it will fall, but the planks will stay close to the bank', 'se caerá, pero las tablas quedarán cerca de la orilla'),
        bad: [
          B('the rope going to fall into the water', 'la cuerda se va a caer al agua', 'the rope is going to fall into the water', GOING('the rope is going to fall')),
          B('we will can’t use the bridge again', 'no podremos volver a usar el puente', 'we won’t be able to use the bridge again', CAN('we won’t be able to use')),
        ],
      },
      slow: {
        yes: L('it will fall and the planks will float close to the bank', 'se caerá y las tablas flotarán cerca de la orilla'),
        no: L('it will fall and the planks will drift all the way to the net', 'se caerá y las tablas se irán hasta la red'),
        bad: [
          B('we will must pick up the planks from the water', 'tendremos que recoger las tablas del agua', 'we will have to pick up the planks from the water', MUST('we will have to pick up')),
          B('the rope will fell into the water', 'la cuerda caerá al agua', 'the rope will fall into the water', WILL('will fall')),
        ],
      },
      none: {
        yes: L('it will fall and the rope will land in the water', 'se caerá y la cuerda caerá al agua'),
        no: L('it will move a lot, but it will be strong enough for us', 'se moverá mucho, pero será lo bastante fuerte para nosotros'),
        bad: [
          B('we will to fall into the river', 'nos caeremos al río', 'we will fall into the river', NO_TO('we will fall')),
          B('will be impossible to use it again', 'será imposible volver a usarlo', 'it will be impossible to use it again', SUBJ('it will be impossible')),
        ],
      },
    },
  },
  'untie-rope': {
    cond: L('If we untie the rope from the bridge', 'Si desatamos la cuerda del puente'),
    name: ['Untied the bridge rope', 'Desataron la cuerda del puente'],
    out: {
      strong: {
        yes: L('we will get the rope, but the planks will drift to the net', 'conseguiremos la cuerda, pero las tablas se irán a la red'),
        no: L('we will get the rope and the planks will stay close to the bank', 'conseguiremos la cuerda y las tablas quedarán cerca de la orilla'),
        bad: [
          B('the bridge no will stay up without it', 'el puente no se sostendrá sin ella', 'the bridge won’t stay up without it', NEG('the bridge won’t stay up')),
          B('the bridge will fell into the river', 'el puente se caerá al río', 'the bridge will fall into the river', WILL('will fall')),
        ],
      },
      slow: {
        yes: L('we will get the rope and the planks will float nearby', 'conseguiremos la cuerda y las tablas flotarán cerca'),
        no: L('we will get the rope, but the planks will drift to the net', 'conseguiremos la cuerda, pero las tablas se irán a la red'),
        bad: [
          B('the bridge will be fall into the river', 'el puente se caerá al río', 'the bridge will fall into the river', NO_BE('the bridge will fall')),
          B('will be easy to pick up the planks', 'será fácil recoger las tablas', 'it will be easy to pick up the planks', SUBJ('it will be easy')),
        ],
      },
      none: {
        yes: L('we will get the rope, but the bridge will fall', 'conseguiremos la cuerda, pero el puente se caerá'),
        no: L('the bridge will fall and we will lose the rope', 'el puente se caerá y perderemos la cuerda'),
        bad: [
          B('we will can use the rope later', 'podremos usar la cuerda después', 'we will be able to use the rope later', CAN('we will be able to use')),
          B('we will having a rope for the raft', 'tendremos una cuerda para la balsa', 'we will have a rope for the raft', WILL('we will have')),
        ],
      },
    },
  },
  'recover-rope': {
    cond: L('If we pull the rope out of the water', 'Si sacamos la cuerda del agua'),
    name: ['Recovered the rope', 'Recuperaron la cuerda'],
    out: {
      main: {
        yes: L('we will be able to tie it across the river', 'podremos amarrarla de un lado a otro del río'),
        no: L('it will be wet, so we won’t be able to use it', 'estará mojada, así que no podremos usarla'),
        bad: [
          B('we will don’t need to look for another rope', 'no tendremos que buscar otra cuerda', 'we won’t need to look for another rope', NEG('we won’t need')),
          B('it will be help us to guide the raft', 'nos ayudará a guiar la balsa', 'it will help us to guide the raft', NO_BE('it will help')),
        ],
      },
    },
  },
  'place-crank': {
    cond: L('If we put the crank on the gate', 'Si ponemos la manivela en la compuerta'),
    medium: L('Provided that we put the crank on the gate', 'Siempre que pongamos la manivela en la compuerta'),
    hard: L('As long as we put the crank on the gate', 'Siempre y cuando pongamos la manivela en la compuerta'),
    name: ['Put the crank on', 'Pusieron la manivela'],
    out: {
      main: {
        yes: L('we will be able to close it', 'podremos cerrarla'),
        no: L('the current will slow down straight away', 'la corriente bajará de inmediato'),
        bad: [
          B('the gate will is ready to close', 'la compuerta estará lista para cerrarse', 'the gate will be ready to close', WILL('will be ready')),
          B('will be possible to slow down the river', 'será posible frenar el río', 'it will be possible to slow down the river', SUBJ('it will be possible')),
        ],
      },
    },
  },
  'close-gate': {
    cond: L('If we close the gate', 'Si cerramos la compuerta'),
    medium: L('Provided that we close the gate', 'Siempre que cerremos la compuerta'),
    hard: L('Should we close the gate', 'En caso de que cerremos la compuerta'),
    name: ['Closed the gate', 'Cerraron la compuerta'],
    out: {
      main: {
        yes: L('the current will slow down', 'la corriente bajará'),
        no: L('the river will stop completely', 'el río se detendrá por completo'),
        bad: [
          B('will be safer to cross the river', 'será más seguro cruzar el río', 'it will be safer to cross the river', SUBJ('it will be safer')),
          B('the river no will carry things away', 'el río no se llevará las cosas', 'the river won’t carry things away', NEG('the river won’t carry')),
        ],
      },
    },
  },
  'collect-planks': {
    cond: L('If we pick up the floating planks', 'Si recogemos las tablas que flotan'),
    name: ['Picked up the planks', 'Recogieron las tablas'],
    out: {
      main: {
        yes: L('we will have wood to strengthen the raft', 'tendremos madera para reforzar la balsa'),
        no: L('the raft will carry three people straight away', 'la balsa llevará a tres personas de inmediato'),
        bad: [
          B('we will can tie them to the raft', 'podremos amarrarlas a la balsa', 'we will be able to tie them to the raft', CAN('we will be able to tie')),
          B('they no will float away', 'no se las llevará el agua', 'they won’t float away', NEG('they won’t float away')),
        ],
      },
    },
  },
  'fetch-planks': {
    cond: L('If we walk down to the net to get the planks', 'Si bajamos a la red por las tablas'),
    name: ['Fetched the planks from the net', 'Trajeron las tablas de la red'],
    out: {
      main: {
        yes: L('we will get them back, but it will cost us three tides', 'las recuperaremos, pero nos costará tres mareas'),
        no: L('we will get them back, and it won’t cost us a single tide', 'las recuperaremos y no nos costará ni una marea'),
        bad: [
          B('we will must carry them back up the river', 'tendremos que traerlas río arriba', 'we will have to carry them back up the river', MUST('we will have to carry')),
          B('will be a long walk, but we will get the planks', 'será una caminata larga, pero conseguiremos las tablas', 'it will be a long walk, but we will get the planks', SUBJ('it will be a long walk')),
        ],
      },
    },
  },
  reinforce: {
    cond: L('If we tie the planks to the raft', 'Si amarramos las tablas a la balsa'),
    medium: L('Provided that we tie the planks to the raft', 'Siempre que amarremos las tablas a la balsa'),
    hard: L('If we use the rope to tie the planks to the raft', 'Si usamos la cuerda para amarrar las tablas a la balsa'),
    name: ['Strengthened the raft', 'Reforzaron la balsa'],
    out: {
      main: {
        yes: L('it will be able to carry three people', 'podrá llevar a tres personas'),
        no: L('it will be able to carry all six of us at once', 'podrá llevarnos a los seis a la vez'),
        bad: [
          B('we going to need fewer trips', 'vamos a necesitar menos viajes', 'we are going to need fewer trips', GOING('we are going to need')),
          B('it will becomes much stronger', 'se volverá mucho más fuerte', 'it will become much stronger', WILL('it will become')),
        ],
      },
      // Case 2 has five people, not six.
      five: {
        yes: L('it will be able to carry three people', 'podrá llevar a tres personas'),
        no: L('it will be able to carry all five of us at once', 'podrá llevarnos a los cinco a la vez'),
        bad: [
          B('we going to need fewer trips', 'vamos a necesitar menos viajes', 'we are going to need fewer trips', GOING('we are going to need')),
          B('it will becomes much stronger', 'se volverá mucho más fuerte', 'it will become much stronger', WILL('it will become')),
        ],
      },
    },
  },
  'tie-guide': {
    cond: L('If we tie the rope across the river', 'Si amarramos la cuerda de un lado a otro del río'),
    medium: L('Provided that we tie the rope across the river', 'Siempre que amarremos la cuerda de un lado a otro del río'),
    hard: L('Should we tie the rope across the river', 'En caso de que amarremos la cuerda de un lado a otro del río'),
    name: ['Tied a guide rope', 'Amarraron la cuerda guía'],
    out: {
      main: {
        yes: L('each crossing will take only one tide', 'cada viaje costará solo una marea'),
        no: L('we will be able to cross without rowing', 'podremos cruzar sin remar'),
        bad: [
          B('will be easier to cross the river', 'será más fácil cruzar el río', 'it will be easier to cross the river', SUBJ('it will be easier')),
          B('the rope will be help the rower', 'la cuerda ayudará a quien reme', 'the rope will help the rower', NO_BE('the rope will help')),
        ],
      },
    },
  },
  'untie-raft': {
    cond: L('If we take the rope off the raft', 'Si quitamos la cuerda de la balsa'),
    name: ['Took the rope off the raft', 'Quitaron la cuerda de la balsa'],
    out: {
      main: {
        yes: L('the planks will come off and we will have the rope back', 'las tablas se soltarán y recuperaremos la cuerda'),
        no: L('the planks will stay on and we will have the rope back', 'las tablas seguirán en su sitio y recuperaremos la cuerda'),
        bad: [
          B('we will can use it somewhere else', 'podremos usarla en otro sitio', 'we will be able to use it somewhere else', CAN('we will be able to use')),
          B('the raft will carries only two people', 'la balsa llevará solo a dos personas', 'the raft will carry only two people', WILL('will carry')),
        ],
      },
    },
  },
  'untie-guide': {
    cond: L('If we untie the rope from both banks', 'Si desatamos la cuerda de las dos orillas'),
    name: ['Untied the guide rope', 'Desataron la cuerda guía'],
    out: {
      main: {
        yes: L('we will be able to use it for something else', 'podremos usarla para otra cosa'),
        no: L('each crossing will still take only one tide', 'cada viaje seguirá costando solo una marea'),
        bad: [
          B('each crossing will takes two tides again', 'cada viaje volverá a costar dos mareas', 'each crossing will take two tides again', WILL('will take')),
          B('we will to get the rope back', 'recuperaremos la cuerda', 'we will get the rope back', NO_TO('we will get')),
        ],
      },
    },
  },
  'fetch-raft': {
    cond: L('If we walk down to the net to get the raft', 'Si bajamos a la red por la balsa'),
    name: ['Brought the raft back', 'Trajeron la balsa de vuelta'],
    out: {
      main: {
        yes: L('we will get it back, but it will cost us two tides', 'la recuperaremos, pero nos costará dos mareas'),
        no: L('we will get it back, but it will be too damaged to use', 'la recuperaremos, pero estará demasiado dañada para usarla'),
        bad: [
          B('we will can use it when the river is calm', 'podremos usarla cuando el río esté calmado', 'we will be able to use it when the river is calm', CAN('we will be able to use')),
          B('will take us some time to pull it back', 'nos llevará un tiempo traerla', 'it will take us some time to pull it back', SUBJ('it will take us some time')),
        ],
      },
    },
  },
  launch: {
    cond: L('If we push the raft into the river now', 'Si echamos la balsa al río ahora'),
    name: ['Pushed the raft into the river', 'Echaron la balsa al río'],
    out: {
      main: {
        yes: L('the current will carry it down to the net', 'la corriente la llevará hasta la red'),
        no: L('we will be able to start crossing straight away', 'podremos empezar a cruzar de inmediato'),
        bad: [
          B('we will must go down to the net to get it', 'tendremos que bajar a la red a buscarla', 'we will have to go down to the net to get it', MUST('we will have to go')),
          B('the raft no will reach the other side', 'la balsa no llegará al otro lado', 'the raft won’t reach the other side', NEG('the raft won’t reach')),
        ],
      },
      guide: {
        yes: L('the current will tear it away and we will have to tie the rope again', 'la corriente la arrancará y habrá que volver a amarrar la cuerda'),
        no: L('the guide rope will hold it next to the bank, so we will be able to cross', 'la cuerda guía la sujetará junto a la orilla y podremos cruzar'),
        bad: [
          B('the rope no will be strong enough to hold it', 'la cuerda no será lo bastante fuerte para sujetarla', 'the rope won’t be strong enough to hold it', NEG('the rope won’t be')),
          B('the raft will ends up stuck in the net down the river', 'la balsa terminará atascada en la red, río abajo', 'the raft will end up stuck in the net down the river', WILL('will end up')),
        ],
      },
    },
  },
};

/** Shown under the sentence when the world does its thing. */
export const AFTER: Partial<Record<ActionId, Tx>> = {
  'cross-bridge': ['Splash! Nobody is hurt: everyone swims back.', '¡Al agua! Nadie se hace daño: todos vuelven nadando.'],
  launch: ['The raft is now stuck in the net downstream.', 'La balsa quedó en la red, río abajo.'],
};

/* ---------- Verb gaps (zero conditional, the crossing, the epilogue) ---------- */

export interface Gap {
  /** Sentence with ___ where the verb goes. */
  frame: Line;
  yes: string;
  others: readonly { text: string; why: Tx }[];
}
export const gap = (en: string, es: string, yes: string, ...others: [string, string, string][]): Gap => ({
  frame: L(en, es), yes, others: others.map(([text, whyEn, whyEs]) => ({ text, why: [whyEn, whyEs] })),
});

/* ---------- Zero conditional: laws ---------- */

export type LawId = 'fire' | 'rower' | 'bank' | 'bridge' | 'current';
export interface Experiment extends Gap { id: LawId; button: Tx; note?: Tx }

export function experiments(d: DifficultyId): Experiment[] {
  const fire: Experiment = {
    id: 'fire', button: ['Put a spark near a drop of fuel', 'Acercar una chispa a una gota de combustible'],
    ...(d === 'medium'
      ? gap('Fuel doesn’t burn unless fire ___ it.', 'El combustible no arde a menos que el fuego lo toque.', 'touches',
          ['touch', 'With "fire" the present takes -s: "touches".', 'Con "fire" el presente lleva -s: "touches".'],
          ['doesn’t touch', '"Unless" already means "if not": the verb is positive, "touches".', '"Unless" ya significa "si no": el verbo va en afirmativo, "touches".'])
      : gap('If fire touches fuel, the fuel ___.', 'Si el fuego toca el combustible, el combustible arde.', 'burns',
          ['burn', 'A law uses the present, with -s for "the fuel": "burns".', 'Una ley usa presente, con -s para "the fuel": "burns".'],
          ['is burn', 'Do not use "is" with the base form: "the fuel burns".', 'No se usa "is" con la forma base: "the fuel burns".'])),
  };
  const rowerGap = d === 'medium'
    ? gap('The raft doesn’t cross the river unless somebody ___.', 'La balsa no cruza el río a menos que alguien reme.', 'rows',
        ['row', 'With "somebody" the present takes -s: "rows".', 'Con "somebody" el presente lleva -s: "rows".'],
        ['doesn’t row', '"Unless" already means "if not": the verb is positive, "rows".', '"Unless" ya significa "si no": el verbo va en afirmativo, "rows".'])
    : d === 'hard'
      ? gap('Only if somebody rows ___ the river.', 'Solo si alguien rema cruza la balsa el río.', 'does the raft cross',
          ['the raft crosses', 'After "Only if…" at the start, the main clause is inverted: "does the raft cross".', 'Con "Only if…" al principio se invierte la principal: "does the raft cross".'],
          ['does the raft crosses', 'After "does" use the base form: "cross".', 'Después de "does" va la forma base: "cross".'])
      : gap('If nobody rows, the raft ___ the river.', 'Si nadie rema, la balsa no cruza el río.', 'doesn’t cross',
          ['don’t cross', '"The raft" takes "doesn’t": "doesn’t cross".', '"The raft" lleva "doesn’t": "doesn’t cross".'],
          ['doesn’t crosses', 'After "doesn’t" use the base form: "cross".', 'Después de "doesn’t" va la forma base: "cross".']);
  const rower: Experiment = {
    id: 'rower', button: ['Let a fuel carrier get on the raft alone', 'Dejar que alguien con combustible suba solo a la balsa'],
    note: ['A fuel carrier needs both hands to hold the can, so nobody can row.', 'Quien lleva combustible necesita las dos manos para el bidón, así que nadie puede remar.'],
    ...rowerGap,
  };
  const bank: Experiment = {
    id: 'bank', button: ['Leave a lamp and a fuel can on the bank without a guard', 'Dejar en la orilla una lámpara y un bidón sin ningún vigilante'],
    ...gap('If oil lamps and fuel cans are left together without a guard, the fuel ___ fire.',
      'Si las lámparas y los bidones quedan juntos sin un vigilante, el combustible se incendia.', 'catches',
      ['catch', '"The fuel" takes the present with -s: "catches".', '"The fuel" lleva presente con -s: "catches".'],
      ['is catch', 'Do not use "is" with the base form: "the fuel catches".', 'No se usa "is" con la forma base: "the fuel catches".']),
  };
  return d === 'hard' ? [fire, rower, bank] : [fire, rower];
}

/** Every law as it appears in the notebook. */
export function lawLine(id: LawId, d: DifficultyId): Line {
  const found = experiments(d).find((e) => e.id === id);
  if (found) return L(found.frame.en.replace('___', found.yes), found.frame.es);
  if (id === 'bridge') return L('If you walk on the broken bridge or untie its rope, it falls.', 'Si caminas por el puente roto o desatas su cuerda, se cae.');
  return d === 'medium'
    ? L('The current carries things away unless the gate is closed.', 'La corriente se lleva las cosas a menos que la compuerta esté cerrada.')
    : L('If the current is strong, it carries things away.', 'Si la corriente es fuerte, se lleva las cosas.');
}

/* ---------- The crossing ---------- */

export const PEOPLE: Record<Kind, { one: string; many: string; es: string; esMany: string; the: string; chip: Tx }> = {
  X: { one: 'a lamp carrier', many: 'two lamp carriers', the: 'the lamp carrier', es: 'una persona con lámpara', esMany: 'dos personas con lámpara', chip: ['X · lamp · rows', 'X · lámpara · rema'] },
  Y: { one: 'a guard', many: 'two guards', the: 'the guard', es: 'un vigilante', esMany: 'dos vigilantes', chip: ['Y · guard · rows', 'Y · vigilante · rema'] },
  Z: { one: 'a fuel carrier', many: 'two fuel carriers', the: 'the fuel carrier', es: 'una persona con combustible', esMany: 'dos personas con combustible', chip: ['Z · fuel · can’t row', 'Z · bidón · no rema'] },
};

export type TripSituation = 'out' | 'back-alone' | 'back-with';
/** Verb to complete the first time each new situation appears. {load} is filled in by the game. */
export function tripPrompt(s: TripSituation, d: DifficultyId): Gap {
  if (s === 'out') {
    const others: [string, string, string][] = [
      ['will leave', `After "${d === 'medium' ? 'provided that' : 'if'}" use the present, not "will": "the raft leaves".`, `Después de "${d === 'medium' ? 'provided that' : 'if'}" va presente, no "will": "the raft leaves".`],
      ['leave', 'With "the raft" the present takes -s: "leaves".', 'Con "the raft" el presente lleva -s: "leaves".'],
    ];
    return d === 'medium'
      ? gap('Provided that the raft ___ with {load} on board, it will reach the other side.', 'Siempre que la balsa salga con {load}, llegará al otro lado.', 'leaves', ...others)
      : gap('If the raft ___ with {load} on board, it will reach the other side.', 'Si la balsa sale con {load}, llegará al otro lado.', 'leaves', ...others);
  }
  if (s === 'back-alone') {
    return d === 'medium'
      ? gap('Unless somebody takes the raft back, the others ___ able to cross.', 'A menos que alguien devuelva la balsa, los demás no podrán cruzar.', 'won’t be',
          ['won’t to be', 'No "to" after "won’t": "won’t be".', 'Después de "won’t" no va "to": "won’t be".'],
          ['don’t will be', 'The negative of "will" is "won’t": "won’t be".', 'El negativo de "will" es "won’t": "won’t be".'])
      : gap('If {load} takes the raft back, it ___ ready for the next group.', 'Si {load} devuelve la balsa, quedará lista para el siguiente grupo.', 'will be',
          ['will to be', 'No "to" after "will": "will be".', 'Después de "will" no va "to": "will be".'],
          ['going to be', '"Going to" also needs "is". Here: "will be".', '"Going to" también necesita "is". Aquí: "will be".']);
  }
  return gap('If we take {load} back, they ___ again later.', 'Si devolvemos a {load}, tendrán que volver a cruzar después.', 'will have to cross',
    ['will must cross', '"Will" and "must" cannot go together: "will have to cross".', '"Will" y "must" no van juntos: "will have to cross".'],
    ['will have cross', 'Use "will have to" + base form: "will have to cross".', 'Se usa "will have to" + forma base: "will have to cross".']);
}

export const NOBODY_ROWS: Line = L('If nobody rows, the raft doesn’t cross the river.', 'Si nadie rema, la balsa no cruza el río.');
export const HANDS_FULL: Tx = ['A fuel carrier holds the can with both hands and can’t row.', 'Quien lleva combustible sujeta el bidón con las dos manos y no puede remar.'];
export const STUCK_HINT: Line = L('You are going round in circles. What if the raft could carry one more person?', 'Estás dando vueltas en círculo. ¿Y si la balsa pudiera llevar una persona más?');

/* ---------- Second conditional: "What if…?" ---------- */

export type WhatIfId = 'stronger' | 'rope' | 'gate' | 'bridge';
export interface WhatIf { cond: Line; yes: Line; bad: readonly (Line & { why: Tx })[] }

export const WOULD: Tx = ['An imaginary situation uses the past in the "if" part and "would" (not "will") in the result.', 'Una situación imaginaria usa pasado en la parte con "if" y "would" (no "will") en el resultado.'];
const bare = (ok: string): Tx => [`After "would" use the base form of the verb: "${ok}".`, `Después de "would" va el verbo en forma base: "${ok}".`];

/** In a second conditional the cards share the idea: only the verb form changes.
    verbs = [right, with "will", then other wrong forms]. */
export const second = (cond: Line, verbs: string[], rest: string, es: string, base: string): WhatIf => ({
  cond,
  yes: L(`${verbs[0]} ${rest}`, es),
  bad: verbs.slice(1).map((v, i) => ({ ...L(`${v} ${rest}`, es), why: i === 0 ? WOULD : bare(base) })),
});

export const whatIf = (id: WhatIfId, slow: boolean): WhatIf => {
  if (id === 'stronger')
    return second(L('If the raft were stronger', 'Si la balsa fuera más fuerte'), ['it would carry', 'it will carry', 'it would carries', 'it would to carry', 'it would carried'], 'three people', 'llevaría a tres personas', 'would carry');
  if (id === 'rope')
    return second(L('If there were a rope across the river', 'Si hubiera una cuerda de un lado a otro del río'), ['each crossing would take', 'each crossing will take', 'each crossing would takes', 'each crossing would took', 'each crossing would to take'], 'only one tide', 'cada viaje costaría solo una marea', 'would take');
  if (id === 'gate')
    return second(L('If the gate were closed', 'Si la compuerta estuviera cerrada'), ['the current would be', 'the current will be', 'the current would is', 'the current would been', 'the current would to be'], 'much slower', 'la corriente sería mucho más lenta', 'would be');
  return slow
    ? second(L('If the bridge fell now', 'Si el puente se cayera ahora'), ['the planks would float', 'the planks will float', 'the planks would floating', 'the planks would floated', 'the planks would be float'], 'close to the bank', 'las tablas flotarían cerca de la orilla', 'would float')
    : second(L('If the bridge fell now', 'Si el puente se cayera ahora'), ['the planks would drift', 'the planks will drift', 'the planks would drifting', 'the planks would drifted', 'the planks would be drift'], 'down to the net', 'las tablas se irían a la red', 'would drift');
};

/* ---------- Third conditional: explain the cause and go back ---------- */

export interface Cause extends Trio { whyNot: Tx }

export function cause(k: Stumble, how: ActionId | 'trip'): Cause {
  if (k === 'planks')
    return {
      yes: L('If we had closed the gate first, the planks wouldn’t have drifted away.', 'Si hubiéramos cerrado antes la compuerta, las tablas no se habrían ido.'),
      no: how === 'untie-rope'
        ? L('If we had untied the rope more slowly, the planks wouldn’t have drifted away.', 'Si hubiéramos desatado la cuerda más despacio, las tablas no se habrían ido.')
        : L('If we had walked more slowly, the planks wouldn’t have drifted away.', 'Si hubiéramos caminado más despacio, las tablas no se habrían ido.'),
      bad: [
        B('If we would have slowed the river down first, the planks wouldn’t have drifted away.', 'Si antes hubiéramos frenado el río, las tablas no se habrían ido.', 'If we had slowed the river down first, the planks wouldn’t have drifted away.', NOT_WOULD('If we had slowed')),
        B('If we had leave the bridge alone, the planks wouldn’t have drifted away.', 'Si no hubiéramos tocado el puente, las tablas no se habrían ido.', 'If we had left the bridge alone, the planks wouldn’t have drifted away.', PART('If we had left')),
      ],
      whyNot: ['It was the strong current that took them, not the way you did it.', 'Se las llevó la corriente fuerte, no la forma de hacerlo.'],
    };
  if (k === 'raft')
    return {
      yes: L('Had we closed the gate first, the current wouldn’t have dragged the raft away.', 'De haber cerrado antes la compuerta, la corriente no se habría llevado la balsa.'),
      no: L('Had we pushed the raft in more gently, the current wouldn’t have dragged it away.', 'De haber empujado la balsa con más suavidad, la corriente no se la habría llevado.'),
      bad: [
        B('Had we wait until the river was calmer, the current wouldn’t have dragged the raft away.', 'De haber esperado a que el río se calmara, la corriente no se habría llevado la balsa.', 'Had we waited until the river was calmer, the current wouldn’t have dragged the raft away.', PART('Had we waited')),
        B('Had we left the raft on the bank, the current wouldn’t have drag it away.', 'De haber dejado la balsa en la orilla, la corriente no se la habría llevado.', 'Had we left the raft on the bank, the current wouldn’t have dragged it away.', PART('wouldn’t have dragged')),
      ],
      whyNot: ['The strong current took it, not the way we pushed it.', 'Se la llevó la corriente fuerte, no la forma de empujarla.'],
    };
  if (k === 'flare')
    return {
      yes: L('If we hadn’t put a lamp and a fuel can on the raft together, there wouldn’t have been a fire.', 'Si no hubiéramos puesto juntos en la balsa una lámpara y un bidón, no habría habido fuego.'),
      no: L('If the rower had rowed faster, there wouldn’t have been a fire.', 'Si quien remaba hubiera remado más rápido, no habría habido fuego.'),
      bad: [
        B('If we would have kept the lamp away from the fuel, there wouldn’t have been a fire.', 'Si hubiéramos alejado la lámpara del combustible, no habría habido fuego.', 'If we had kept the lamp away from the fuel, there wouldn’t have been a fire.', NOT_WOULD('If we had kept')),
        B('If we had taken the lamp and the fuel separately, there wouldn’t had been a fire.', 'Si hubiéramos llevado la lámpara y el combustible por separado, no habría habido fuego.', 'If we had taken the lamp and the fuel separately, there wouldn’t have been a fire.', ['After "would(n’t)" comes "have", never "had": "wouldn’t have been".', 'Después de "would(n’t)" va "have", nunca "had": "wouldn’t have been".']),
      ],
      whyNot: ['Speed doesn’t matter: fuel burns when fire touches it.', 'La velocidad no importa: el combustible arde cuando el fuego lo toca.'],
    };
  return {
    yes: L('Had a guard stayed with the lamps and the fuel, the fire wouldn’t have started.', 'De haberse quedado un vigilante con las lámparas y el combustible, el fuego no habría empezado.'),
    no: L('Had we crossed more quickly, the fire wouldn’t have started.', 'De haber cruzado más rápido, el fuego no habría empezado.'),
    bad: [
      B('Had we leave a guard on that bank, the fire wouldn’t have started.', 'De haber dejado un vigilante en esa orilla, el fuego no habría empezado.', 'Had we left a guard on that bank, the fire wouldn’t have started.', PART('Had we left')),
      B('Hadn’t we left the lamps and the fuel alone, the fire wouldn’t have started.', 'De no haber dejado solos las lámparas y el combustible, el fuego no habría empezado.', 'Had we not left the lamps and the fuel alone, the fire wouldn’t have started.', ['In this inversion "not" goes after the subject: "Had we not left".', 'En esta inversión "not" va después del sujeto: "Had we not left".']),
    ],
    whyNot: ['Time was not the problem: there was no guard on that bank.', 'El problema no era el tiempo: en esa orilla no había vigilante.'],
  };
}

export const MISHAP: Record<Stumble, Tx> = {
  planks: ['The current carried the planks down to the net.', 'La corriente se llevó las tablas a la red.'],
  raft: ['The current carried the raft down to the net.', 'La corriente se llevó la balsa a la red.'],
  flare: ['Whoosh! A lamp next to a fuel can: a big flame, smoke and dirty clothes. Everyone goes back to the bank.', '¡Fush! Lámpara junto a bidón: una gran llama, humo y ropa sucia. Todos vuelven a la orilla.'],
  bankfire: ['Whoosh! A lamp and a fuel can were left on a bank without a guard. Everyone goes back.', '¡Fush! Quedaron lámpara y bidón en una orilla sin vigilante. Todos vuelven.'],
};

/* ---------- Mixed conditionals: the epilogue (hard) ---------- */

const past: [string, string] = ['The result is about now: "would" + base form, not "will".', 'El resultado habla del presente: "would" + forma base, no "will".'];
const form = (ok: string): [string, string] => [`Check the verb after "would": "${ok}".`, `Revisa el verbo después de "would": "${ok}".`];
export const mixed = (en: string, es: string, yes: string, wrong1: string, wrong2: string): Gap =>
  gap(en, es, yes, [wrong1, ...past], [wrong2, ...form(yes)]);

export function epilogue(h: { reinforced: boolean; guide: boolean; burnt: boolean; neededRaft: boolean }): Gap[] {
  const out = [
    mixed('If you hadn’t closed the gate, everyone ___ on the wrong bank.', 'Si no hubieras cerrado la compuerta, todos seguirían en la orilla equivocada.', 'would still be', 'will still be', 'would still been'),
    h.reinforced
      ? h.neededRaft
        ? mixed('If you hadn’t strengthened the raft, you ___ to get everyone across.', 'Si no hubieras reforzado la balsa, seguirías intentando pasar a todos.', 'would still be trying', 'will still be trying', 'would still trying')
        : mixed('If you hadn’t strengthened the raft, you ___ back and forth.', 'Si no hubieras reforzado la balsa, seguirías remando de un lado a otro.', 'would still be rowing', 'will still be rowing', 'would still rowing')
      : mixed('If you had strengthened the raft, your rowers ___ so tired now.', 'Si hubieras reforzado la balsa, tus remeros no estarían tan cansados ahora.', 'wouldn’t be', 'won’t be', 'wouldn’t been'),
  ];
  out.push(
    h.burnt
      ? mixed('If you had kept the lamps away from the fuel, your clothes ___ of smoke now.', 'Si hubieras alejado las lámparas del combustible, tu ropa no olería a humo ahora.', 'wouldn’t smell', 'won’t smell', 'wouldn’t smelled')
      : h.guide
        ? mixed('If you hadn’t tied the guide rope, you ___ the river.', 'Si no hubieras amarrado la cuerda guía, seguirías peleando con el río.', 'would still be fighting', 'will still be fighting', 'would still fighting')
        : h.reinforced
          ? mixed('If you had used the rope as a guide, the planks ___ on the raft now.', 'Si hubieras usado la cuerda como guía, las tablas no estarían ahora en la balsa.', 'wouldn’t be', 'won’t be', 'wouldn’t been')
          : mixed('If you had tied a guide rope, you ___ more time to rest now.', 'Si hubieras amarrado una cuerda guía, ahora tendrías más tiempo para descansar.', 'would have', 'will have', 'would had'),
  );
  return out;
}

/* ---------- Words to tap ---------- */

export const GLOSSARY: Record<string, Line> = {
  gate: L('a metal door that stops the water', 'compuerta'),
  crank: L('a handle you turn', 'manivela'),
  raft: L('a simple flat boat', 'balsa'),
  planks: L('long flat pieces of wood', 'tablas'),
  bank: L('the side of a river', 'orilla'),
  current: L('the movement of the water', 'corriente'),
  drift: L('to move slowly with the water', 'ir a la deriva'),
  net: L('it stops things that float down the river', 'red'),
  tide: L('one turn in this game', 'marea: un turno del juego'),
};
