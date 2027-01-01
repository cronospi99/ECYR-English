/* Every English sentence of map 2, the Pressure Lift, gathered here so it can be
   reviewed in one place. Same shapes and helpers as ./sentences (map 1, the river).
   `es` is the Spanish help shown only on request.
   Weights: lamp carrier 1, guard 2, fuel carrier 3. Tank: empty 1, half 3, full 6 (5 in two hard cases). */
import type { Tx } from '@/lib/gameLang';
import type { LiftAction, LiftStumble, LiftWhatIf } from './maps/lift';
import { KINDS, total, type Counts, type DifficultyId, type Kind } from './rules';
import {
  B, CAN, GOING, L, MUST, NEG, NO_BE, NO_TO, NOT_WOULD, PART, PEOPLE, SUBJ, WILL, gap, mixed, second,
  type ActionText, type Cause, type Gap, type Line, type TripSituation, type WhatIf,
} from './sentences';

/* ---------- First conditional: the real actions ---------- */

export const LIFT_ACTIONS: Record<LiftAction, ActionText> = {
  'free-cable': {
    cond: L('If we free the jammed cable', 'Si soltamos el cable trabado'),
    medium: L('Provided that we free the jammed cable', 'Siempre que soltemos el cable trabado'),
    hard: L('Should we free the jammed cable', 'En caso de que soltemos el cable trabado'),
    name: ['Freed the cable', 'Soltaron el cable'],
    out: {
      main: {
        yes: L('the cabin and the tank will be able to move', 'la cabina y el tanque podrán moverse'),
        no: L('the cabin will go up to the deck straight away', 'la cabina subirá a la cubierta de inmediato'),
        bad: [
          B('the cabin will still needs a heavier tank', 'la cabina todavía necesitará un tanque más pesado', 'the cabin will still need a heavier tank', WILL('will still need')),
          B('the cable no will hold the cabin in place', 'el cable no mantendrá la cabina trabada', 'the cable won’t hold the cabin in place', NEG('the cable won’t hold')),
        ],
      },
    },
  },
  'start-generator': {
    cond: L('If we start the generator', 'Si encendemos el generador'),
    medium: L('As long as we start the generator', 'Siempre y cuando encendamos el generador'),
    hard: L('Should we start the generator', 'En caso de que encendamos el generador'),
    name: ['Started the generator', 'Encendieron el generador'],
    out: {
      main: {
        yes: L('the pump and the lights will get power', 'la bomba y las luces recibirán corriente'),
        no: L('the pump, the lights and the brake will get power', 'la bomba, las luces y el freno recibirán corriente'),
        bad: [
          B('we will can use the pump', 'podremos usar la bomba', 'we will be able to use the pump', CAN('we will be able to use')),
          B('the brake no will have any power', 'el freno no tendrá corriente', 'the brake won’t have any power', NEG('the brake won’t have')),
        ],
      },
    },
  },
  'feed-pump-light': {
    cond: L('If we send the power to the pump and the lights', 'Si mandamos la corriente a la bomba y a las luces'),
    medium: L('As long as we send power to the pump and lights', 'Siempre que mandemos corriente a la bomba y las luces'),
    hard: L('Should we send the power to the pump and lights', 'En caso de que mandemos la corriente a la bomba y las luces'),
    name: ['Powered pump and lights', 'Corriente a bomba y luces'],
    out: {
      main: {
        yes: L('they will work, but the brake will lose its power', 'funcionarán, pero el freno se quedará sin corriente'),
        no: L('they will work, and the brake will keep its power', 'funcionarán y el freno seguirá con corriente'),
        bad: [
          B('going up will costs only one tide', 'subir costará solo una marea', 'going up will cost only one tide', WILL('will cost')),
          B('will be easy to see on the way down', 'será fácil ver al bajar', 'it will be easy to see on the way down', SUBJ('it will be easy')),
        ],
      },
    },
  },
  'feed-pump-brake': {
    cond: L('If we send the power to the pump and the brake', 'Si mandamos la corriente a la bomba y al freno'),
    medium: L('As long as we send power to the pump and brake', 'Siempre que mandemos corriente a la bomba y al freno'),
    hard: L('Should we send the power to the pump and brake', 'En caso de que mandemos la corriente a la bomba y al freno'),
    name: ['Powered pump and brake', 'Corriente a bomba y freno'],
    out: {
      main: {
        yes: L('they will work, but the lights will go out', 'funcionarán, pero las luces se apagarán'),
        no: L('they will work, and the lights will stay on', 'funcionarán y las luces seguirán encendidas'),
        bad: [
          B('going down will takes an extra tide', 'bajar costará una marea más', 'going down will take an extra tide', WILL('will take')),
          B('the brake going to have power', 'el freno va a tener corriente', 'the brake is going to have power', GOING('the brake is going to have')),
        ],
      },
    },
  },
  'feed-brake-light': {
    cond: L('If we send the power to the brake and the lights', 'Si mandamos la corriente al freno y a las luces'),
    medium: L('As long as we send power to the brake and lights', 'Siempre que mandemos corriente al freno y a las luces'),
    hard: L('Should we send the power to the brake and lights', 'En caso de que mandemos la corriente al freno y las luces'),
    name: ['Powered brake and lights', 'Corriente a freno y luces'],
    out: {
      main: {
        yes: L('they will work, but the pump will stop', 'funcionarán, pero la bomba se detendrá'),
        no: L('they will work, and the pump will keep going', 'funcionarán y la bomba seguirá andando'),
        bad: [
          B('going up will be cost an extra tide', 'subir costará una marea más', 'going up will cost an extra tide', NO_BE('going up will cost')),
          B('we will can’t drain the lobby', 'no podremos vaciar el vestíbulo', 'we won’t be able to drain the lobby', CAN('we won’t be able to drain')),
        ],
      },
    },
  },
  'feed-all': {
    cond: L('If we try to power all three circuits', 'Si intentamos dar corriente a los tres circuitos'),
    medium: L('Supposing we try to power all three circuits', 'Suponiendo que intentemos alimentar los tres circuitos'),
    hard: L('Should we try to power all three circuits', 'En caso de que intentemos alimentar los tres circuitos'),
    name: ['Tried all three circuits', 'Probaron los tres circuitos'],
    out: {
      main: {
        yes: L('a fuse will blow and all the power will go off', 'saltará un fusible y se cortará toda la corriente'),
        no: L('all three circuits will work at the same time', 'los tres circuitos funcionarán a la vez'),
        bad: [
          B('we will must start the generator again', 'habrá que volver a encender el generador', 'we will have to start the generator again', MUST('we will have to start')),
          B('the pump no will work at all', 'la bomba no funcionará para nada', 'the pump won’t work at all', NEG('the pump won’t work')),
        ],
      },
    },
  },
  'drain-lobby': {
    cond: L('If we run the pump in the lobby', 'Si ponemos a andar la bomba en el vestíbulo'),
    medium: L('Provided that we run the pump in the lobby', 'Siempre que pongamos a andar la bomba del vestíbulo'),
    hard: L('Should we run the pump in the lobby', 'En caso de que usemos la bomba del vestíbulo'),
    name: ['Drained the lobby', 'Vaciaron el vestíbulo'],
    out: {
      main: {
        yes: L('it will take the water out of the lobby', 'sacará el agua del vestíbulo'),
        no: L('it will take the water out of the tank', 'sacará el agua del tanque'),
        bad: [
          B('the water no will be so high', 'el agua no estará tan alta', 'the water won’t be so high', NEG('the water won’t be')),
          B('will be safer to open the doors', 'será más seguro abrir las puertas', 'it will be safer to open the doors', SUBJ('it will be safer')),
        ],
      },
    },
  },
  'close-top': {
    cond: L('If we close the top doors', 'Si cerramos las puertas de arriba'),
    medium: L('Provided that we close the top doors', 'Siempre que cerremos las puertas de arriba'),
    hard: L('Should we close the top doors', 'En caso de que cerremos las puertas de arriba'),
    name: ['Closed the top doors', 'Cerraron las puertas de arriba'],
    out: {
      main: {
        yes: L('we will be able to open the bottom ones and keep the sea out', 'podremos abrir las de abajo sin que entre el mar'),
        no: L('the water in the lobby will start to go down straight away', 'el agua del vestíbulo empezará a bajar de inmediato'),
        bad: [
          B('the sea no will get in through the top of the shaft', 'el mar no entrará por arriba del pozo', 'the sea won’t get in through the top of the shaft', NEG('the sea won’t get in')),
          B('the shaft will stays safe from the waves above', 'el pozo quedará a salvo de las olas de arriba', 'the shaft will stay safe from the waves above', WILL('will stay')),
        ],
      },
    },
  },
  'open-bottom': {
    cond: L('If we open the bottom doors', 'Si abrimos las puertas de abajo'),
    medium: L('As long as we open the bottom doors', 'Siempre que abramos las puertas de abajo'),
    hard: L('Should we open the bottom doors', 'En caso de que abramos las puertas de abajo'),
    name: ['Opened the bottom doors', 'Abrieron las puertas de abajo'],
    out: {
      main: {
        yes: L('the way into the cabin will be open', 'quedará abierto el paso a la cabina'),
        no: L('the sea will rush straight into the cabin', 'el mar entrará de golpe en la cabina'),
        bad: [
          B('no water will gets in from the lobby', 'no entrará agua desde el vestíbulo', 'no water will get in from the lobby', WILL('will get')),
          B('will be possible to walk into the cabin', 'será posible entrar en la cabina', 'it will be possible to walk into the cabin', SUBJ('it will be possible')),
        ],
      },
      flood: {
        yes: L('the water from the lobby will flood the cabin', 'el agua del vestíbulo inundará la cabina'),
        no: L('the water from the lobby will stay out of the cabin', 'el agua del vestíbulo no entrará en la cabina'),
        bad: [
          B('we will must empty the cabin with buckets', 'tendremos que vaciar la cabina con baldes', 'we will have to empty the cabin with buckets', MUST('we will have to empty')),
          B('the floor of the cabin going to get wet', 'el piso de la cabina se va a mojar', 'the floor of the cabin is going to get wet', GOING('the floor of the cabin is going to get')),
        ],
      },
      both: {
        yes: L('the sea will rush down the shaft and flood the cabin', 'el mar bajará de golpe por el pozo e inundará la cabina'),
        no: L('the sea will stay outside and the cabin will be dry', 'el mar se quedará fuera y la cabina estará seca'),
        bad: [
          B('the lobby will be fill with cold sea water', 'el vestíbulo se llenará de agua fría del mar', 'the lobby will fill with cold sea water', NO_BE('the lobby will fill')),
          B('the two doors no will stay open for long', 'las dos puertas no seguirán abiertas mucho rato', 'the two doors won’t stay open for long', NEG('the two doors won’t stay')),
        ],
      },
    },
  },
  'fill-half': {
    cond: L('If we fill the tank halfway', 'Si llenamos el tanque hasta la mitad'),
    medium: L('Provided that we fill the tank halfway', 'Siempre que llenemos el tanque hasta la mitad'),
    hard: L('Should we fill the tank halfway', 'En caso de que llenemos el tanque hasta la mitad'),
    name: ['Half filled the tank', 'Llenaron medio tanque'],
    out: {
      main: {
        yes: L('it will be heavier than a guard', 'pesará más que un vigilante'),
        no: L('it will be heavier than a fuel carrier', 'pesará más que alguien con bidón'),
        bad: [
          B('it will weighs the same as a fuel carrier', 'pesará lo mismo que alguien con bidón', 'it will weigh the same as a fuel carrier', WILL('will weigh')),
          B('it will can’t lift a fuel carrier', 'no podrá subir a alguien con bidón', 'it won’t be able to lift a fuel carrier', CAN('it won’t be able to lift')),
        ],
      },
    },
  },
  'fill-full': {
    cond: L('If we fill the tank to the top', 'Si llenamos el tanque hasta arriba'),
    medium: L('Provided that we fill the tank to the top', 'Siempre que llenemos el tanque hasta arriba'),
    hard: L('Should we fill the tank to the top', 'En caso de que llenemos el tanque hasta arriba'),
    name: ['Filled the tank', 'Llenaron el tanque'],
    out: {
      main: {
        yes: L('it will be heavier than a fuel carrier', 'pesará más que alguien con bidón'),
        no: L('it will be heavier than any three people', 'pesará más que tres personas cualesquiera'),
        bad: [
          B('it will be weigh more than a guard', 'pesará más que un vigilante', 'it will weigh more than a guard', NO_BE('it will weigh')),
          B('we going to have a very heavy tank', 'vamos a tener un tanque muy pesado', 'we are going to have a very heavy tank', GOING('we are going to have')),
        ],
      },
    },
  },
  'oil-brake': {
    cond: L('If we oil the rusty brake', 'Si aceitamos el freno oxidado'),
    medium: L('As long as we oil the rusty brake', 'Siempre que aceitemos el freno oxidado'),
    hard: L('Should we oil the rusty brake', 'En caso de que aceitemos el freno oxidado'),
    name: ['Oiled the brake', 'Aceitaron el freno'],
    out: {
      main: {
        yes: L('the rust will come off and we will be able to tighten it', 'el óxido saldrá y podremos ajustarlo'),
        no: L('the rust will come off and it will be tight straight away', 'el óxido saldrá y quedará ajustado de inmediato'),
        bad: [
          B('it will takes us two whole tides to do the job', 'nos llevará dos mareas enteras hacerlo', 'it will take us two whole tides to do the job', WILL('it will take')),
          B('the wheel of the brake will can turn again', 'la rueda del freno podrá girar otra vez', 'the wheel of the brake will be able to turn again', CAN('will be able to turn')),
        ],
      },
    },
  },
  'tighten-brake': {
    cond: L('If we tighten the brake', 'Si ajustamos el freno'),
    medium: L('Provided that we tighten the brake', 'Siempre que ajustemos el freno'),
    hard: L('Should we tighten the brake', 'En caso de que ajustemos el freno'),
    name: ['Tightened the brake', 'Ajustaron el freno'],
    out: {
      main: {
        yes: L('it will hold a bigger difference in weight', 'aguantará una diferencia de peso mayor'),
        no: L('it will hold any difference in weight at all', 'aguantará cualquier diferencia de peso'),
        bad: [
          B('the cabin will be run away less easily', 'la cabina se desbocará con menos facilidad', 'the cabin will run away less easily', NO_BE('the cabin will run')),
          B('will be safer to travel in the cabin', 'será más seguro viajar en la cabina', 'it will be safer to travel in the cabin', SUBJ('it will be safer')),
        ],
      },
    },
  },
  'bail-cabin': {
    cond: L('If we empty the cabin with buckets', 'Si vaciamos la cabina con baldes'),
    medium: L('Provided that we empty the cabin with buckets', 'Siempre que vaciemos la cabina con baldes'),
    hard: L('Should we empty the cabin with buckets', 'En caso de que vaciemos la cabina con baldes'),
    name: ['Bailed out the cabin', 'Sacaron el agua de la cabina'],
    out: {
      main: {
        yes: L('it will be dry again, but we will lose two tides', 'volverá a estar seca, pero perderemos dos mareas'),
        no: L('it will be dry again, and we won’t lose any tides', 'volverá a estar seca y no perderemos mareas'),
        bad: [
          B('we will can ride in it again', 'podremos volver a viajar en ella', 'we will be able to ride in it again', CAN('we will be able to ride')),
          B('the water no will stay inside it', 'el agua no se quedará dentro', 'the water won’t stay inside it', NEG('the water won’t stay')),
        ],
      },
    },
  },
  'winch-down': {
    cond: L('If we bring the cabin down with the winch', 'Si bajamos la cabina con el cabrestante'),
    medium: L('Supposing we bring the cabin down with the winch', 'Suponiendo que bajemos la cabina con el cabrestante'),
    hard: L('Should we bring the cabin down with the winch', 'En caso de que bajemos la cabina con el cabrestante'),
    name: ['Wound the cabin down', 'Bajaron la cabina a manivela'],
    out: {
      main: {
        yes: L('it will get to the lobby, but we will lose five tides', 'llegará al vestíbulo, pero perderemos cinco mareas'),
        no: L('it will get to the lobby with everyone from the deck', 'llegará al vestíbulo con toda la gente de la cubierta'),
        bad: [
          B('we will must turn the handle for a long time', 'tendremos que girar la manija mucho rato', 'we will have to turn the handle for a long time', MUST('we will have to turn')),
          B('the cabin will arrives down there empty', 'la cabina llegará abajo vacía', 'the cabin will arrive down there empty', WILL('will arrive')),
        ],
      },
      stranded: {
        yes: L('we will get the cabin back, but we will lose five tides', 'recuperaremos la cabina, pero perderemos cinco mareas'),
        no: L('we will get the cabin back, and we won’t lose any time', 'recuperaremos la cabina y no perderemos tiempo'),
        bad: [
          B('it will be take a very long time to turn the handle', 'llevará muchísimo tiempo girar la manija', 'it will take a very long time to turn the handle', NO_BE('it will take')),
          B('we will to need a lot of patience at the winch', 'necesitaremos mucha paciencia en el cabrestante', 'we will need a lot of patience at the winch', NO_TO('we will need')),
        ],
      },
    },
  },
};

/** Shown under the sentence when the world does its thing. */
export const LIFT_AFTER: Partial<Record<LiftAction, Tx>> = {
  'feed-all': ['Pop! The fuse blew. Nobody is hurt, but the generator is off.', '¡Pum! Saltó el fusible. Nadie se hizo daño, pero el generador quedó apagado.'],
  'winch-down': ['Slow and heavy work, but the cabin is back in the lobby.', 'Un trabajo lento y pesado, pero la cabina volvió al vestíbulo.'],
};

/* ---------- Zero conditional: the laws of the notebook ---------- */

export type LiftLawId = 'balance' | 'brake' | 'doors' | 'circuits' | 'empties' | 'down' | 'lever' | 'by-hand' | 'dark';
export interface LiftExperiment extends Gap { id: LiftLawId; button: Tx; note?: Tx }

/** The law of each id at this difficulty. "lever" only applies in hard. */
export function liftLaw(id: LiftLawId, d: DifficultyId): LiftExperiment {
  switch (id) {
    case 'balance':
      return {
        id, button: ['Hang a heavy tank against a light cabin', 'Colgar un tanque pesado contra una cabina liviana'],
        ...(d === 'hard'
          ? gap('Only if the tank is heavier ___ up.', 'Solo si el tanque pesa más sube la cabina.', 'does the cabin go',
              ['the cabin goes', 'After "Only if…" at the start, the main clause is inverted: "does the cabin go".', 'Con "Only if…" al principio se invierte la principal: "does the cabin go".'],
              ['does the cabin goes', 'After "does" use the base form: "go".', 'Después de "does" va la forma base: "go".'])
          : d === 'medium'
            ? gap('The cabin doesn’t go up unless the tank ___ more than it.', 'La cabina no sube a menos que el tanque pese más que ella.', 'weighs',
                ['weigh', 'With "the tank" the present takes -s: "weighs".', 'Con "the tank" el presente lleva -s: "weighs".'],
                ['doesn’t weigh', '"Unless" already means "if not": the verb is positive, "weighs".', '"Unless" ya significa "si no": el verbo va en afirmativo, "weighs".'])
            : gap('If the tank is heavier than the cabin, the cabin ___ up.', 'Si el tanque pesa más que la cabina, la cabina sube.', 'goes',
                ['go', 'A law uses the present, with -s for "the cabin": "goes".', 'Una ley usa presente, con -s para "the cabin": "goes".'],
                ['is go', 'Do not use "is" with the base form: "the cabin goes".', 'No se usa "is" con la forma base: "the cabin goes".'])),
      };
    case 'brake':
      return {
        id, button: ['Give the worn brake a very big difference', 'Darle al freno gastado una diferencia muy grande'],
        ...(d === 'hard'
          ? gap('Unless the brake ___ the difference in weight, the cabin runs away.', 'A menos que el freno aguante la diferencia de peso, la cabina se desboca.', 'holds',
              ['doesn’t hold', '"Unless" already means "if not": the verb is positive, "holds".', '"Unless" ya significa "si no": el verbo va en afirmativo, "holds".'],
              ['will hold', 'After "unless" use the present, not "will": "holds".', 'Después de "unless" va presente, no "will": "holds".'])
          : d === 'medium'
            ? gap('The cabin runs away if the brake ___ hold the difference.', 'La cabina se desboca si el freno no puede aguantar la diferencia.', 'can’t',
                ['doesn’t can', '"Can" makes its own negative: "can’t".', '"Can" forma solo su negativo: "can’t".'],
                ['can’t to', 'No "to" after "can’t": "can’t hold".', 'Después de "can’t" no va "to": "can’t hold".'])
            : gap('If the difference in weight is too big, the cabin ___ away.', 'Si la diferencia de peso es demasiado grande, la cabina se desboca.', 'runs',
                ['run', 'With "the cabin" the present takes -s: "runs".', 'Con "the cabin" el presente lleva -s: "runs".'],
                ['is run', 'Do not use "is" with the base form: "the cabin runs".', 'No se usa "is" con la forma base: "the cabin runs".'])),
      };
    case 'doors':
      return {
        id, button: ['Check the warning sign on the shaft', 'Revisar el letrero de aviso del pozo'],
        ...(d === 'hard'
          ? gap('Only if one door is closed ___ out of the shaft.', 'Solo si una puerta está cerrada se queda el mar fuera del pozo.', 'does the sea stay',
              ['the sea stays', 'After "Only if…" at the start, the main clause is inverted: "does the sea stay".', 'Con "Only if…" al principio se invierte la principal: "does the sea stay".'],
              ['does the sea stays', 'After "does" use the base form: "stay".', 'Después de "does" va la forma base: "stay".'])
          : d === 'medium'
            ? gap('The sea stays out as long as one of the doors ___ closed.', 'El mar se queda fuera siempre que una de las puertas esté cerrada.', 'is',
                ['are', 'The subject is "one", so the verb is singular: "is".', 'El sujeto es "one", así que el verbo va en singular: "is".'],
                ['will be', 'After "as long as" use the present, not "will": "is".', 'Después de "as long as" va presente, no "will": "is".'])
            : gap('If both doors are open, the sea ___ into the shaft.', 'Si las dos puertas están abiertas, el mar entra en el pozo.', 'rushes',
                ['rush', 'With "the sea" the present takes -s: "rushes".', 'Con "the sea" el presente lleva -s: "rushes".'],
                ['is rush', 'Do not use "is" with the base form: "the sea rushes".', 'No se usa "is" con la forma base: "the sea rushes".'])),
      };
    case 'circuits':
      return {
        id, button: ['Read the plate on the generator', 'Leer la placa del generador'],
        ...(d === 'hard'
          ? gap('If the generator ___ all three circuits at once, a fuse blows.', 'Si el generador alimenta los tres circuitos a la vez, salta un fusible.', 'feeds',
              ['will feed', 'After "if" use the present, not "will": "feeds".', 'Después de "if" va presente, no "will": "feeds".'],
              ['feed', 'With "the generator" the present takes -s: "feeds".', 'Con "the generator" el presente lleva -s: "feeds".'])
          : d === 'medium'
            ? gap('The generator can’t feed a third circuit unless it ___ another.', 'El generador no puede alimentar un tercer circuito a menos que suelte otro.', 'drops',
                ['drop', 'With "it" the present takes -s: "drops".', 'Con "it" el presente lleva -s: "drops".'],
                ['doesn’t drop', '"Unless" already means "if not": the verb is positive, "drops".', '"Unless" ya significa "si no": el verbo va en afirmativo, "drops".'])
            : gap('If the generator is on, it ___ two of the three circuits.', 'Si el generador está encendido, alimenta dos de los tres circuitos.', 'feeds',
                ['feed', 'With "it" the present takes -s: "feeds".', 'Con "it" el presente lleva -s: "feeds".'],
                ['is feeds', 'Do not use "is" before "feeds": "it feeds".', 'No se usa "is" delante de "feeds": "it feeds".'])),
      };
    case 'empties':
      return {
        id, button: ['Watch the tank arrive at the bottom', 'Mirar cómo llega el tanque abajo'],
        ...(d === 'easy'
          ? gap('If the tank gets to the bottom, it ___ into the lobby.', 'Si el tanque llega abajo, se vacía en el vestíbulo.', 'empties',
              ['empty', 'With "it" the present takes -s: "empties".', 'Con "it" el presente lleva -s: "empties".'],
              ['emptying', '"Emptying" cannot be the verb by itself: "it empties".', '"Emptying" solo no puede ser el verbo: "it empties".'])
          : gap('The tank doesn’t empty until it ___ the bottom.', 'El tanque no se vacía hasta que llega abajo.', 'reaches',
              ['will reach', 'After "until" use the present, not "will": "reaches".', 'Después de "until" va presente, no "will": "reaches".'],
              ['reach', 'With "it" the present takes -s: "reaches".', 'Con "it" el presente lleva -s: "reaches".'])),
      };
    case 'down':
      return {
        id, button: ['Let a lamp carrier try to ride down alone', 'Dejar que alguien con lámpara intente bajar a solas'],
        note: ['The empty tank weighs 1, the same as one lamp carrier.', 'El tanque vacío pesa 1, igual que una persona con lámpara.'],
        ...(d === 'hard'
          ? gap('Unless you ___ more than the empty tank, you can’t ride down.', 'A menos que peses más que el tanque vacío, no puedes bajar.', 'weigh',
              ['don’t weigh', '"Unless" already means "if not": the verb is positive, "weigh".', '"Unless" ya significa "si no": el verbo va en afirmativo, "weigh".'],
              ['will weigh', 'After "unless" use the present, not "will": "you weigh".', 'Después de "unless" va presente, no "will": "you weigh".'])
          : d === 'medium'
            ? gap('The cabin doesn’t go down unless it ___ more than the empty tank.', 'La cabina no baja a menos que pese más que el tanque vacío.', 'weighs',
                ['weigh', 'With "it" the present takes -s: "weighs".', 'Con "it" el presente lleva -s: "weighs".'],
                ['doesn’t weigh', '"Unless" already means "if not": the verb is positive, "weighs".', '"Unless" ya significa "si no": el verbo va en afirmativo, "weighs".'])
            : gap('If the cabin is heavier than the empty tank, it ___ down.', 'Si la cabina pesa más que el tanque vacío, baja.', 'goes',
                ['go', 'With "it" the present takes -s: "goes".', 'Con "it" el presente lleva -s: "goes".'],
                ['is go', 'Do not use "is" with the base form: "it goes".', 'No se usa "is" con la forma base: "it goes".'])),
      };
    case 'lever':
      return {
        id, button: ['Leave the lever without a guard', 'Dejar la palanca sin vigilante'],
        ...gap('If anybody is still in the lobby, a guard ___ at the lever.', 'Si todavía queda alguien en el vestíbulo, un vigilante tiene que quedarse en la palanca.', 'has to stay',
          ['have to stay', 'With "a guard" use "has to": "has to stay".', 'Con "a guard" se usa "has to": "has to stay".'],
          ['must to stay', 'No "to" after "must": "must stay" or "has to stay".', 'Después de "must" no va "to": "must stay" o "has to stay".']),
      };
    case 'by-hand':
      return {
        id, button: ['Go up while the pump has no power', 'Subir con la bomba sin corriente'],
        ...(d === 'hard'
          ? gap('Only if the pump has power ___ up in one tide.', 'Solo si la bomba tiene corriente podemos subir en una marea.', 'can we go',
              ['we can go', 'After "Only if…" at the start, the main clause is inverted: "can we go".', 'Con "Only if…" al principio se invierte la principal: "can we go".'],
              ['can we to go', 'No "to" after "can": "can we go".', 'Después de "can" no va "to": "can we go".'])
          : d === 'medium'
            ? gap('Going up takes an extra tide unless the pump ___ power.', 'Subir cuesta una marea más a menos que la bomba tenga corriente.', 'has',
                ['have', 'With "the pump" use "has".', 'Con "the pump" se usa "has".'],
                ['doesn’t have', '"Unless" already means "if not": the verb is positive, "has".', '"Unless" ya significa "si no": el verbo va en afirmativo, "has".'])
            : gap('If the pump has no power, going up ___ an extra tide.', 'Si la bomba no tiene corriente, subir cuesta una marea más.', 'costs',
                ['cost', 'With "going up" the present takes -s: "costs".', 'Con "going up" el presente lleva -s: "costs".'],
                ['is cost', 'Do not use "is" with the base form: "going up costs".', 'No se usa "is" con la forma base: "going up costs".'])),
      };
    case 'dark':
      return {
        id, button: ['Go down while the lights are off', 'Bajar con las luces apagadas'],
        ...(d === 'hard'
          ? gap('Unless the lights ___ on, going down takes an extra tide.', 'A menos que las luces estén encendidas, bajar cuesta una marea más.', 'are',
              ['aren’t', '"Unless" already means "if not": the verb is positive, "are".', '"Unless" ya significa "si no": el verbo va en afirmativo, "are".'],
              ['will be', 'After "unless" use the present, not "will": "are".', 'Después de "unless" va presente, no "will": "are".'])
          : gap('If the lights are off, going down ___ an extra tide.', 'Si las luces están apagadas, bajar cuesta una marea más.', 'costs',
              ['cost', 'With "going down" the present takes -s: "costs".', 'Con "going down" el presente lleva -s: "costs".'],
              ['is cost', 'Do not use "is" with the base form: "going down costs".', 'No se usa "is" con la forma base: "going down costs".'])),
      };
  }
}

/** Laws the player completes before the first ride. The others are learnt when they happen. */
export function liftExperiments(d: DifficultyId): LiftExperiment[] {
  const ids: LiftLawId[] = d === 'hard' ? ['balance', 'down', 'lever'] : ['balance', 'down'];
  return ids.map((id) => liftLaw(id, d));
}

/** A law as it appears in the notebook. */
export function liftLawLine(id: LiftLawId, d: DifficultyId): Line {
  const law = liftLaw(id, d);
  return L(law.frame.en.replace('___', law.yes), law.frame.es);
}

/* ---------- The rides ---------- */

/** Verb to complete the first time each new situation appears ("out" = up, "back" = down).
    {load} is filled in by the game. */
export function liftTripPrompt(s: TripSituation, d: DifficultyId): Gap {
  if (s === 'out') {
    const linker = d === 'easy' ? 'if' : d === 'medium' ? 'provided that' : 'as long as';
    const others: [string, string, string][] = [
      ['will leave', `After "${linker}" use the present, not "will": "the cabin leaves".`, `Después de "${linker}" va presente, no "will": "the cabin leaves".`],
      ['leave', 'With "the cabin" the present takes -s: "leaves".', 'Con "the cabin" el presente lleva -s: "leaves".'],
    ];
    return d === 'easy'
      ? gap('If the cabin ___ with {load} inside, the tank will go down.', 'Si la cabina sale con {load}, el tanque bajará.', 'leaves', ...others)
      : d === 'medium'
        ? gap('Provided that the cabin ___ with {load} inside, the tank will go down.', 'Siempre que la cabina salga con {load}, el tanque bajará.', 'leaves', ...others)
        : gap('As long as the cabin ___ with {load} inside, the tank will go down.', 'Siempre y cuando la cabina salga con {load}, el tanque bajará.', 'leaves', ...others);
  }
  if (s === 'back-alone') {
    return d === 'easy'
      ? gap('If {load} takes the cabin down, it ___ ready for the next group.', 'Si {load} baja la cabina, quedará lista para el siguiente grupo.', 'will be',
          ['will to be', 'No "to" after "will": "will be".', 'Después de "will" no va "to": "will be".'],
          ['going to be', '"Going to" also needs "is". Here: "will be".', '"Going to" también necesita "is". Aquí: "will be".'])
      : gap('Unless the cabin goes back down, the others ___ able to go up.', 'A menos que la cabina vuelva a bajar, los demás no podrán subir.', 'won’t be',
          ['won’t to be', 'No "to" after "won’t": "won’t be".', 'Después de "won’t" no va "to": "won’t be".'],
          ['don’t will be', 'The negative of "will" is "won’t": "won’t be".', 'El negativo de "will" es "won’t": "won’t be".']);
  }
  return gap('If we take {load} down, they ___ up again later.', 'Si bajamos a {load}, tendrán que volver a subir después.', 'will have to go',
    ['will must go', '"Will" and "must" cannot go together: "will have to go".', '"Will" y "must" no van juntos: "will have to go".'],
    ['will have go', 'Use "will have to" + base form: "will have to go".', 'Se usa "will have to" + forma base: "will have to go".']);
}

/** The sentence the game writes for a completed ride (from: 0 = going up, 1 = going down). */
export function liftTripLine(load: Counts, from: 0 | 1): Line {
  const parts = (es: boolean) => {
    const list = KINDS.filter((k) => load[k] > 0).map((k) => {
      const p = PEOPLE[k];
      return es ? (load[k] === 1 ? p.es : p.esMany) : load[k] === 1 ? p.one : p.many;
    });
    return list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')}${es ? ' y ' : ' and '}${list[list.length - 1]}`;
  };
  const single = total(load) === 1;
  return {
    en: `If ${parts(false)} ${single ? 'rides' : 'ride'} ${from === 0 ? 'up' : 'down'}, the tank will go ${from === 0 ? 'down' : 'up'}.`,
    es: `Si ${parts(true)} ${single ? (from === 0 ? 'sube' : 'baja') : from === 0 ? 'suben' : 'bajan'}, el tanque ${from === 0 ? 'bajará' : 'subirá'}.`,
  };
}

export type LiftTripMessage = 'level-up' | 'level-down' | 'too-heavy' | 'too-light' | 'runaway' | 'no-lever' | 'empty' | 'too-many' | 'not-there' | 'no-raft';
/** Why nothing moved (or why it ran away). "level" has one text going up and another going down. */
export const LIFT_TRIP: Record<LiftTripMessage, Line> = {
  'level-up': L('If the cabin weighs the same as the tank, it doesn’t move.', 'Si la cabina pesa lo mismo que el tanque, no se mueve.'),
  'level-down': L('If you don’t weigh more than the empty tank, you can’t go down.', 'Si no pesan más que el tanque vacío, no pueden bajar.'),
  'too-heavy': L('If the cabin is heavier than the tank, it doesn’t go up.', 'Si la cabina pesa más que el tanque, no sube.'),
  'too-light': L('If the cabin is lighter than the empty tank, it doesn’t go down.', 'Si la cabina pesa menos que el tanque vacío, no baja.'),
  runaway: L('If the difference is too big, the emergency brake stops the cabin.', 'Si la diferencia es demasiado grande, el freno de emergencia detiene la cabina.'),
  'no-lever': L('If people are still in the lobby, a guard has to stay at the lever.', 'Si queda gente en el vestíbulo, un vigilante tiene que quedarse en la palanca.'),
  empty: L('If nobody gets into the cabin, there is no ride.', 'Si nadie sube a la cabina, no hay viaje.'),
  'too-many': L('If more than three people get in, the cabin doesn’t move.', 'Si entran más de tres personas, la cabina no se mueve.'),
  'not-there': L('If somebody is on the other floor, they can’t get in here.', 'Si alguien está en el otro piso, no puede entrar desde aquí.'),
  'no-raft': L('If the cabin isn’t ready, it doesn’t move.', 'Si la cabina no está lista, no se mueve.'),
};

/** What is still missing before the cabin can leave. */
export type LiftMissing = 'cable' | 'power' | 'doors' | 'tank' | 'wet';
export const LIFT_MISSING: Record<LiftMissing, Line> = {
  cable: L('If the cable is jammed, nothing moves.', 'Si el cable está trabado, nada se mueve.'),
  power: L('If the generator is off, the cabin can’t leave.', 'Si el generador está apagado, la cabina no puede salir.'),
  doors: L('If the bottom doors are closed, nobody can get in.', 'Si las puertas de abajo están cerradas, nadie puede entrar.'),
  tank: L('If the tank is empty, the cabin doesn’t go up.', 'Si el tanque está vacío, la cabina no sube.'),
  wet: L('If the cabin is full of water, nobody can ride in it.', 'Si la cabina está llena de agua, nadie puede viajar en ella.'),
};

export const LIFT_STUCK_HINT: Line = L('You are going round in circles. What if the brake could hold more?', 'Estás dando vueltas en círculo. ¿Y si el freno aguantara más?');

/* ---------- Second conditional: "What if…?" ---------- */

export function liftWhatIf(id: LiftWhatIf): WhatIf {
  if (id === 'full-tank')
    return second(L('If the tank were full', 'Si el tanque estuviera lleno'), ['it would weigh', 'it will weigh', 'it would weighs', 'it would to weigh', 'it would weighed'], 'more than two guards', 'pesaría más que dos vigilantes', 'would weigh');
  if (id === 'tight-brake')
    return second(L('If the brake were tighter', 'Si el freno estuviera más ajustado'), ['it would hold', 'it will hold', 'it would holds', 'it would held', 'it would to hold'], 'a bigger difference', 'aguantaría una diferencia mayor', 'would hold');
  if (id === 'brake-current')
    return second(L('If the brake had power', 'Si el freno tuviera corriente'), ['it would be', 'it will be', 'it would is', 'it would been', 'it would to be'], 'much stronger', 'sería mucho más fuerte', 'would be');
  return second(L('If the lobby and the cabin were dry', 'Si el vestíbulo y la cabina estuvieran secos'), ['we would have', 'we will have', 'we would had', 'we would having', 'we would to have'], 'less work to do', 'tendríamos menos trabajo', 'would have');
}

/** What it would take to make it true. */
export const LIFT_WHATIF_NEEDS: Record<LiftWhatIf, Tx> = {
  'full-tank': ['To make this real, you need a free cable, the pump and 1 tide.', 'Para hacerlo realidad necesitas el cable libre, la bomba y 1 marea.'],
  'tight-brake': ['To make this real, tighten the brake (1 tide). A rusty brake needs oil first (2 tides).', 'Para hacerlo realidad, ajusta el freno (1 marea). Si está oxidado, primero necesita aceite (2 mareas).'],
  'brake-current': ['To make this real, send power to the brake (1 tide). The pump or the lights will stop.', 'Para hacerlo realidad, manda corriente al freno (1 marea). La bomba o las luces se apagarán.'],
  'dry-lobby': ['To make this real, run the pump (1 tide). A wet cabin needs buckets too (2 tides).', 'Para hacerlo realidad, usa la bomba (1 marea). Una cabina mojada además necesita baldes (2 mareas).'],
};

/** What the search says after imagining it (tides = how many it would save; 0 = none). */
export const liftSaves = (tides: number): Tx =>
  tides === 0
    ? ['It would not save you a single tide.', 'No te ahorraría ni una marea.']
    : tides === 1
      ? ['It would save you 1 tide.', 'Te ahorraría 1 marea.']
      : [`It would save you ${tides} tides.`, `Te ahorraría ${tides} mareas.`];

/* ---------- Third conditional: explain the cause and go back ---------- */

export function liftCause(k: LiftStumble): Cause {
  if (k === 'cabin-flood')
    return {
      yes: L('If we had drained the lobby first, the cabin wouldn’t have got wet.', 'Si hubiéramos vaciado antes el vestíbulo, la cabina no se habría mojado.'),
      no: L('If we had opened the doors slowly, the cabin wouldn’t have got wet.', 'Si hubiéramos abierto las puertas despacio, la cabina no se habría mojado.'),
      bad: [
        B('If we would have used the pump first, the cabin wouldn’t have got wet.', 'Si antes hubiéramos usado la bomba, la cabina no se habría mojado.', 'If we had used the pump first, the cabin wouldn’t have got wet.', NOT_WOULD('If we had used')),
        B('If we had waited for the pump, the cabin wouldn’t have get wet.', 'Si hubiéramos esperado a la bomba, la cabina no se habría mojado.', 'If we had waited for the pump, the cabin wouldn’t have got wet.', PART('wouldn’t have got')),
      ],
      whyNot: ['The lobby water was still high: slow or fast, it gets in.', 'El agua del vestíbulo seguía alta: despacio o rápido, entra.'],
    };
  if (k === 'both-doors')
    return {
      yes: L('Had we closed the top doors first, the sea wouldn’t have rushed in.', 'De haber cerrado antes las puertas de arriba, el mar no habría entrado.'),
      no: L('Had we drained the lobby first, the sea wouldn’t have rushed in.', 'De haber vaciado antes el vestíbulo, el mar no habría entrado.'),
      bad: [
        B('Had we shut the top doors, the sea wouldn’t had rushed in.', 'De haber cerrado las puertas de arriba, el mar no habría entrado.', 'Had we shut the top doors, the sea wouldn’t have rushed in.', ['After "wouldn’t" comes "have", never "had": "wouldn’t have rushed".', 'Después de "wouldn’t" va "have", nunca "had": "wouldn’t have rushed".']),
        B('Had we keep one door closed, the sea wouldn’t have rushed in.', 'De haber dejado una puerta cerrada, el mar no habría entrado.', 'Had we kept one door closed, the sea wouldn’t have rushed in.', PART('Had we kept')),
      ],
      whyNot: ['The sea came in from the top, not from the lobby.', 'El mar entró por arriba, no desde el vestíbulo.'],
    };
  if (k === 'fuse')
    return {
      yes: L('If we had powered only two circuits, the fuse wouldn’t have blown.', 'Si hubiéramos alimentado solo dos circuitos, el fusible no habría saltado.'),
      no: L('If we had started the generator later, the fuse wouldn’t have blown.', 'Si hubiéramos encendido el generador más tarde, el fusible no habría saltado.'),
      bad: [
        B('If we would have chosen just two circuits, the fuse wouldn’t have blown.', 'Si hubiéramos elegido solo dos circuitos, el fusible no habría saltado.', 'If we had chosen just two circuits, the fuse wouldn’t have blown.', NOT_WOULD('If we had chosen')),
        B('If we had left one circuit off, the fuse wouldn’t have blew.', 'Si hubiéramos dejado un circuito apagado, el fusible no habría saltado.', 'If we had left one circuit off, the fuse wouldn’t have blown.', PART('wouldn’t have blown')),
      ],
      whyNot: ['Time doesn’t matter: three circuits are always too many.', 'El momento no importa: tres circuitos siempre son demasiados.'],
    };
  if (k === 'stranded')
    return {
      yes: L('If a guard had stayed upstairs, we wouldn’t have needed the winch.', 'Si un vigilante se hubiera quedado arriba, no habríamos necesitado el cabrestante.'),
      no: L('If the cable had been longer, we wouldn’t have needed the winch.', 'Si el cable hubiera sido más largo, no habríamos necesitado el cabrestante.'),
      bad: [
        B('If we had leave a guard upstairs, we wouldn’t have needed the winch.', 'Si hubiéramos dejado un vigilante arriba, no habríamos necesitado el cabrestante.', 'If we had left a guard upstairs, we wouldn’t have needed the winch.', PART('If we had left')),
        B('If someone heavier had stayed, we wouldn’t had needed the winch.', 'Si alguien más pesado se hubiera quedado, no habríamos necesitado el cabrestante.', 'If someone heavier had stayed, we wouldn’t have needed the winch.', ['After "wouldn’t" comes "have", never "had": "wouldn’t have needed".', 'Después de "wouldn’t" va "have", nunca "had": "wouldn’t have needed".']),
      ],
      whyNot: ['The cable was fine: nobody upstairs was heavy enough to ride down.', 'El cable estaba bien: arriba nadie pesaba lo suficiente para bajar.'],
    };
  return {
    yes: L('Had the difference been smaller, the cabin wouldn’t have run away.', 'De haber sido menor la diferencia, la cabina no se habría desbocado.'),
    no: L('Had we shut the doors more gently, the cabin wouldn’t have run away.', 'De haber cerrado las puertas con más suavidad, la cabina no se habría desbocado.'),
    bad: [
      B('Had we balance the weights better, the cabin wouldn’t have run away.', 'De haber equilibrado mejor los pesos, la cabina no se habría desbocado.', 'Had we balanced the weights better, the cabin wouldn’t have run away.', PART('Had we balanced')),
      B('Hadn’t the difference been so big, the cabin wouldn’t have run away.', 'De no haber sido tan grande la diferencia, la cabina no se habría desbocado.', 'Had the difference not been so big, the cabin wouldn’t have run away.', ['In this inversion "not" goes after the subject: "Had the difference not been".', 'En esta inversión "not" va después del sujeto: "Had the difference not been".']),
    ],
    whyNot: ['The doors had nothing to do with it: the difference in weight was too big.', 'Las puertas no tuvieron que ver: la diferencia de peso era demasiado grande.'],
  };
}

export const LIFT_MISHAP: Record<LiftStumble, Tx> = {
  brake: ['Clank! The cabin ran too fast and the emergency brake stopped it. Nobody is hurt.', '¡Clanc! La cabina corrió demasiado y el freno de emergencia la detuvo. Nadie se hizo daño.'],
  'cabin-flood': ['Splosh! The lobby water poured into the cabin.', '¡Plaf! El agua del vestíbulo se metió en la cabina.'],
  'both-doors': ['Whoosh! Both doors were open and the sea rushed down the shaft. The doors slammed shut.', '¡Fush! Las dos puertas quedaron abiertas y el mar bajó por el pozo. Las puertas se cerraron de golpe.'],
  fuse: ['Pop! Three circuits were too many and the fuse blew.', '¡Pum! Tres circuitos eran demasiados y saltó el fusible.'],
  stranded: ['Nobody upstairs was heavy enough to bring the cabin down.', 'Arriba nadie pesaba lo suficiente para bajar la cabina.'],
};

/* ---------- Mixed conditionals: the epilogue (hard) ---------- */

export function liftEpilogue(h: { brake: boolean; lights: boolean; stumbled: boolean }): Gap[] {
  const out = [
    mixed('If we hadn’t freed the cable, we ___ in the lobby now.', 'Si no hubiéramos soltado el cable, ahora seguiríamos en el vestíbulo.', 'would still be', 'will still be', 'would still been'),
    h.brake
      ? mixed('If we hadn’t tightened the brake, it ___ loose now.', 'Si no hubiéramos ajustado el freno, ahora seguiría flojo.', 'would still be', 'will still be', 'would still been')
      : mixed('If we had tightened the brake, it ___ so loose now.', 'Si hubiéramos ajustado el freno, ahora no estaría tan flojo.', 'wouldn’t be', 'won’t be', 'wouldn’t been'),
    h.lights
      ? mixed('If we had turned off the lights, the lobby ___ dark now.', 'Si hubiéramos apagado las luces, el vestíbulo estaría oscuro ahora.', 'would be', 'will be', 'would been')
      : mixed('If we had left the lights on, the lobby ___ so dark now.', 'Si hubiéramos dejado las luces encendidas, el vestíbulo no estaría tan oscuro ahora.', 'wouldn’t be', 'won’t be', 'wouldn’t been'),
  ];
  if (h.stumbled) out.push(mixed('If nothing had gone wrong, we ___ more time now.', 'Si nada hubiera salido mal, ahora tendríamos más tiempo.', 'would have', 'will have', 'would had'));
  return out;
}

/* ---------- Words to tap ---------- */

export const LIFT_GLOSSARY: Record<string, Line> = {
  lift: L('it carries people up and down', 'ascensor'),
  cabin: L('the small room of a lift', 'cabina'),
  tank: L('a big container for water', 'tanque'),
  counterweight: L('a weight that balances another', 'contrapeso'),
  cable: L('a very strong metal rope', 'cable'),
  jammed: L('stuck and unable to move', 'trabado'),
  shaft: L('the tall space where a lift moves', 'pozo del ascensor'),
  brake: L('it slows or stops something', 'freno'),
  tighten: L('to make something tight', 'ajustar, apretar'),
  rusty: L('covered in brown stuff because of water', 'oxidado'),
  generator: L('a machine that makes electricity', 'generador'),
  circuit: L('a path for electricity', 'circuito'),
  fuse: L('a small part that breaks to stop too much electricity', 'fusible'),
  pump: L('a machine that moves water', 'bomba de agua'),
  drain: L('to take the water out', 'vaciar, desaguar'),
  flood: L('to fill a place with water', 'inundar'),
  lobby: L('the entrance hall of a hotel', 'vestíbulo'),
  deck: L('an open floor near the sea', 'cubierta'),
  winch: L('a machine with a handle that pulls a cable', 'cabrestante'),
  lever: L('a bar you pull to control a machine', 'palanca'),
  guard: L('a person who watches and protects', 'vigilante'),
  tide: L('one turn in this game', 'marea: un turno del juego'),
};

/* ---------- Names of the pieces, people and introduction ---------- */

export type LiftPart =
  | 'cabin' | 'tank' | 'pulley' | 'cable' | 'shaft' | 'brake' | 'generator' | 'pump' | 'lights' | 'lobby' | 'topDoors' | 'bottomDoors' | 'lever' | 'winch' | 'deck';
export const LIFT_PARTS: Record<LiftPart, Line> = {
  cabin: L('the cabin', 'la cabina'),
  tank: L('the water tank (counterweight)', 'el tanque de agua (contrapeso)'),
  pulley: L('the pulley', 'la polea'),
  cable: L('the cable', 'el cable'),
  shaft: L('the shaft', 'el pozo'),
  brake: L('the brake', 'el freno'),
  generator: L('the generator', 'el generador'),
  pump: L('the pump', 'la bomba'),
  lights: L('the lights', 'las luces'),
  lobby: L('the lobby', 'el vestíbulo'),
  topDoors: L('the top doors', 'las puertas de arriba'),
  bottomDoors: L('the bottom doors', 'las puertas de abajo'),
  lever: L('the lever', 'la palanca'),
  winch: L('the winch', 'el cabrestante'),
  deck: L('the dry deck', 'la cubierta seca'),
};

export const LIFT_CHIPS: Record<Kind, Tx> = {
  X: ['lamp · weighs 1', 'lámpara · pesa 1'],
  Y: ['guard · weighs 2', 'vigilante · pesa 2'],
  Z: ['fuel · weighs 3', 'bidón · pesa 3'],
};

export const LIFT_INTRO: { title: Line; story: readonly Line[]; goal: Line; leverRule: Line } = {
  title: L('The Pressure Lift', 'El ascensor de presión'),
  story: [
    L('The sea is getting into an old hotel.', 'El mar está entrando en un viejo hotel.'),
    L('The lift has no motor. A cabin and a water tank hang from one cable.', 'El ascensor no tiene motor. Una cabina y un tanque de agua cuelgan de un mismo cable.'),
    L('If one goes down, the other goes up.', 'Si uno baja, el otro sube.'),
  ],
  goal: L('Get everyone up to the dry deck.', 'Lleva a todos a la cubierta seca.'),
  leverRule: L('A guard must stay at the lever while anyone is in the lobby.', 'Un vigilante debe quedarse en la palanca mientras haya alguien en el vestíbulo.'),
};

export const LIFT_HELP: readonly Line[] = [
  L('Choose an action and then say what will happen.', 'Elige una acción y di qué pasará.'),
  L('If the grammar is wrong, the machine jams.', 'Si la gramática está mal, la máquina se atasca.'),
  L('Every action costs tides, so plan before you act.', 'Cada acción cuesta mareas, así que planifica antes de actuar.'),
  L('Count the weights: the heavier side goes down.', 'Cuenta los pesos: el lado más pesado baja.'),
  L('A ride is only safe if the brake can hold the difference.', 'Un viaje solo es seguro si el freno aguanta la diferencia.'),
];
