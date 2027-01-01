/* Every sentence of the Deduction mode, gathered here so it can be reviewed in one place.
   Keys are those of ./cases.ts and ./session.ts. `es` is the Spanish help shown only on request.
   Easy: must / might / can't + be. Medium: ... have + participle. Hard: ... have been + -ing / participle.
   The three cards and the broken one are built from the parts of each statement. */
import type { Tx } from '@/lib/gameLang';
import { crewName } from '../../crew';
import { B, L, type BadLine, type Line } from '../../sentences';
import type { Certainty } from '../worlds';
import type { Slip } from './session';

const X = crewName('X');
const Y = crewName('Y');
const Z = crewName('Z');

/* ---------- the parts of a statement ---------- */

/** Spanish: subject, infinitive ("estar en...") and subjunctive ("esté en..."). */
interface Es { s: string; inf: string; sub: string }
type Parts = { s: string; rest: string; es: Es };
export type Form = Parts & (
  | { g: 'present'; base: 'be' | 'have'; third: 'is' | 'has' }
  | { g: 'past'; pp: string; past: string }
  | { g: 'continuous'; ing: string; bare: string }
  | { g: 'passive'; pp: string; bare: string }
);

const es = (s: string, inf: string, sub: string): Es => ({ s, inf, sub });
const be = (s: string, rest: string, help: Es): Form => ({ g: 'present', base: 'be', third: 'is', s, rest, es: help });
const have = (s: string, rest: string, help: Es): Form => ({ g: 'present', base: 'have', third: 'has', s, rest, es: help });
const past = (s: string, pp: string, simple: string, rest: string, help: Es): Form => ({ g: 'past', s, pp, past: simple, rest, es: help });
const doing = (s: string, ing: string, bare: string, rest: string, help: Es): Form => ({ g: 'continuous', s, ing, bare, rest, es: help });
const done = (s: string, pp: string, bare: string, rest: string, help: Es): Form => ({ g: 'passive', s, pp, bare, rest, es: help });

/* ---------- the keys of each case ---------- */

interface Keys { known: string; clue: string; lead: string; prop: string; vars: Record<string, string> }
type Who = 'X' | 'Y' | 'Z';

interface CaseKeys {
  crank: {
    known: 'guard-off-raft' | 'lamp-always-lit';
    clue: 'full-hands' | 'dusty-bridge' | 'dark-gate' | 'empty-raft';
    lead: 'empty-raft';
    prop: 'z-has-it' | 'x-has-it' | 'on-bridge' | 'on-raft' | 'at-gate';
    vars: { who: Who; place: 'raft' | 'bridge' | 'gate' };
  };
  lamp: {
    known: 'bridge-means-filled' | 'full-can-is-heavy';
    clue: 'dry-glass' | 'shut-door' | 'level-raft';
    lead: 'level-raft';
    prop: 'lamp-wet' | 'lamp-open' | 'lamp-empty' | 'can-on-raft' | 'can-on-bridge';
    vars: { fault: 'wet' | 'open' | 'empty'; can: 'raft' | 'bridge' | 'gate' };
  };
  raft: {
    known: 'rain-at-midnight' | 'light-at-dawn';
    clue: 'no-wet-prints' | 'lamp-on-raft' | 'gate-book' | 'knot-in-rope' | 'mended-plank';
    lead: 'mended-plank';
    prop: 'at-midnight' | 'at-dawn' | 'at-dusk' | 'z-used-it' | 'y-used-it' | 'forgot-to-tie';
    vars: { who: Who; when: 'dusk' | 'midnight' | 'dawn'; how: 'forgot' | 'loose' };
  };
  oar: {
    known: 'no-bridge-in-the-dark' | 'only-x-has-a-hand-lamp' | 'x-stays-by-the-lamp' | 'z-stays-by-the-can' | 'rain-before-dark';
    clue: 'still-net' | 'hidden-hook' | 'lamp-ring-on-bridge' | 'dry-ring-of-can' | 'dusty-planks';
    lead: 'dusty-planks';
    prop: 'to-the-net' | 'to-the-bridge' | 'to-the-gate' | 'before-dark' | 'x-took-it' | 'z-took-it';
    vars: { who: Who; place: 'bridge' | 'gate' | 'net'; light: 'before' | 'after' };
  };
  rope: {
    known: 'one-each' | 'only-wind-rubs' | 'lamp-leaves-soot' | 'can-leaves-a-ring' | 'wind-kills-a-flame';
    clue: 'frayed-end' | 'knot-in-ring' | 'lamp-burnt-all-night' | 'clean-ceiling' | 'no-ring-at-gate';
    lead: 'no-ring-at-gate';
    prop: 'rope-cut' | 'rope-untied' | 'x-on-bridge' | 'x-at-gate' | 'x-on-raft' | 'y-at-gate' | 'z-at-gate';
    vars: { X: 'bridge' | 'gate' | 'raft'; Y: 'bridge' | 'gate' | 'raft'; Z: 'bridge' | 'gate' | 'raft'; rope: 'cut' | 'untied' | 'rubbed'; sky: 'rain' | 'wind' };
  };
  can: {
    known: 'one-job-each' | 'no-bridge-in-rain' | 'z-never-rows' | 'bell-in-fog';
    clue: 'wet-bench' | 'wrapped-bell' | 'folded-blanket' | 'muddy-boots' | 'cobwebs';
    lead: 'cobwebs';
    prop: 'in-the-rain' | 'in-the-fog' | 'over-the-bridge' | 'z-moved-it' | 'x-asleep' | 'y-asleep' | 'z-asleep';
    vars: { moved: Who; light: Who; asleep: Who; route: 'bridge' | 'raft'; sky: 'rain' | 'fog' | 'clear' };
  };
}
export type CaseId = keyof CaseKeys;

export interface CaseText<K extends Keys = Keys> {
  title: Line;
  question: Line;
  known: Record<K['known'], Line>;
  /** Only what can be seen, never what it means. */
  clues: Record<K['clue'], Line>;
  /** Why go and look at a clue that was out of sight. */
  leads: Record<K['lead'], Line>;
  props: Record<K['prop'], Form>;
  /** 0 = the solution, 1 and 2 = the decoys. */
  endings: readonly [Form, Form, Form];
  closing: Line;
  /** Notebook and counterexample. */
  vars: { [N in keyof K['vars']]: { name: Line; values: Record<K['vars'][N] & string, Line> } };
}

const who = { X: L(X, X), Y: L(Y, Y), Z: L(Z, Z) };
const places = { raft: L('on the raft', 'en la balsa'), bridge: L('on the bridge', 'en el puente'), gate: L('at the gate', 'en la compuerta') };
const jobs = { bridge: places.bridge, gate: places.gate, raft: places.raft };

/* ---------- the six cases ---------- */

export const CASE_TEXT: { [I in CaseId]: CaseText<CaseKeys[I]> } = {
  crank: {
    title: L('The Missing Crank', 'La manivela perdida'),
    question: L('Where is the crank, and who has it?', '¿Dónde está la manivela y quién la tiene?'),
    known: {
      'guard-off-raft': L(`${Y} never takes the crank onto the raft.`, `${Y} nunca lleva la manivela a la balsa.`),
      'lamp-always-lit': L(`${X} always carries a lamp, and it is always on.`, `${X} siempre lleva una lámpara, y siempre está encendida.`),
    },
    clues: {
      'full-hands': L(`${Z} is holding the fuel can with both hands.`, `${Z} sujeta el bidón con las dos manos.`),
      'dusty-bridge': L('The bridge is covered in dust, with no marks in it.', 'El puente está cubierto de polvo, sin ninguna marca.'),
      'dark-gate': L('There is no light at the gate.', 'No hay ninguna luz en la compuerta.'),
      'empty-raft': L('There is nothing on the raft.', 'No hay nada en la balsa.'),
    },
    leads: { 'empty-raft': L('The crank might be on the raft. Let’s look there.', 'Puede que la manivela esté en la balsa. Miremos allí.') },
    props: {
      'z-has-it': have(Z, 'the crank', es(Z, 'tener la manivela', 'tenga la manivela')),
      'x-has-it': have(X, 'the crank', es(X, 'tener la manivela', 'tenga la manivela')),
      'on-bridge': be('The crank', 'on the bridge', es('la manivela', 'estar en el puente', 'esté en el puente')),
      'on-raft': be('The crank', 'on the raft', es('la manivela', 'estar en la balsa', 'esté en la balsa')),
      'at-gate': be('The crank', 'at the gate', es('la manivela', 'estar en la compuerta', 'esté en la compuerta')),
    },
    endings: [
      have(Y, 'the crank at the gate', es(Y, 'tener la manivela en la compuerta', 'tenga la manivela en la compuerta')),
      have(X, 'the crank on the raft', es(X, 'tener la manivela en la balsa', 'tenga la manivela en la balsa')),
      have(Z, 'the crank at the gate', es(Z, 'tener la manivela en la compuerta', 'tenga la manivela en la compuerta')),
    ],
    closing: L(`${Y} has the crank at the gate. Now the gate can be closed.`, `${Y} tiene la manivela en la compuerta. Ya se puede cerrar.`),
    vars: { who: { name: L('Who has it', 'Quién la tiene'), values: who }, place: { name: L('Where it is', 'Dónde está'), values: places } },
  },

  lamp: {
    title: L('The Dark Lamp', 'La lámpara apagada'),
    question: L('Why is the dock lamp out, and where is the fuel can?', '¿Por qué está apagada la lámpara del muelle y dónde está el bidón?'),
    known: {
      'bridge-means-filled': L('When the can is on the bridge, the lamp is always full.', 'Cuando el bidón está en el puente, la lámpara siempre está llena.'),
      'full-can-is-heavy': L('The fuel can is very heavy. It makes the raft lean to one side.', 'El bidón pesa mucho. Inclina la balsa hacia un lado.'),
    },
    clues: {
      'dry-glass': L('There are no drops of water on the lamp.', 'No hay gotas de agua en la lámpara.'),
      'shut-door': L('The lamp’s little door is locked.', 'La puertita de la lámpara tiene el seguro puesto.'),
      'level-raft': L('The raft is sitting flat on the water.', 'La balsa está plana sobre el agua.'),
    },
    leads: { 'level-raft': L('The can might be on the raft. Let’s look there.', 'Puede que el bidón esté en la balsa. Miremos allí.') },
    props: {
      'lamp-wet': be('The lamp', 'wet', es('la lámpara', 'estar mojada', 'esté mojada')),
      'lamp-open': be('The lamp', 'open', es('la lámpara', 'estar abierta', 'esté abierta')),
      'lamp-empty': be('The lamp', 'empty', es('la lámpara', 'estar vacía', 'esté vacía')),
      'can-on-raft': be('The can', 'on the raft', es('el bidón', 'estar en la balsa', 'esté en la balsa')),
      'can-on-bridge': be('The can', 'on the bridge', es('el bidón', 'estar en el puente', 'esté en el puente')),
    },
    endings: [
      be('The lamp', 'empty, and the can must be at the gate', es('la lámpara', 'estar vacía, y el bidón debe de estar en la compuerta', 'esté vacía, y el bidón esté en la compuerta')),
      be('The lamp', 'empty, and the can must be on the raft', es('la lámpara', 'estar vacía, y el bidón debe de estar en la balsa', 'esté vacía, y el bidón esté en la balsa')),
      be('The lamp', 'wet, and the can must be at the gate', es('la lámpara', 'estar mojada, y el bidón debe de estar en la compuerta', 'esté mojada, y el bidón esté en la compuerta')),
    ],
    closing: L('The lamp was empty. The can is at the gate, so the lamp can be filled.', 'La lámpara estaba vacía. El bidón está en la compuerta, así que se puede llenar.'),
    vars: {
      fault: { name: L('What is wrong with the lamp', 'Qué le pasa a la lámpara'), values: { wet: L('it is wet', 'está mojada'), open: L('it is open', 'está abierta'), empty: L('it is empty', 'está vacía') } },
      can: { name: L('Where the can is', 'Dónde está el bidón'), values: places },
    },
  },

  raft: {
    title: L('The Raft in the Net', 'La balsa en la red'),
    question: L('Who used the raft last, when, and how did they leave it?', '¿Quién usó la balsa por última vez, cuándo y cómo la dejó?'),
    known: {
      'rain-at-midnight': L('It only rained at midnight, and the ground was dry again long before dawn. Walking here in the rain leaves muddy footprints.', 'Solo llovió a medianoche, y el suelo ya estaba seco mucho antes del amanecer. Caminar hasta aquí con lluvia deja huellas de barro.'),
      'light-at-dawn': L('Whoever rows at dusk or at midnight takes a hand lamp. At dawn nobody takes one.', 'Quien rema al anochecer o a medianoche lleva una lámpara de mano. Al amanecer nadie la lleva.'),
    },
    clues: {
      'no-wet-prints': L('There are no muddy footprints on the dock.', 'No hay huellas de barro en el muelle.'),
      'lamp-on-raft': L('The last rower’s hand lamp is still on the raft.', 'La lámpara de mano de quien remó por última vez sigue en la balsa.'),
      'gate-book': L(`The gate book says ${Z} was at the gate from dusk until after midnight.`, `El libro de la compuerta dice que ${Z} estuvo allí desde el anochecer hasta pasada la medianoche.`),
      'knot-in-rope': L('The raft’s rope still has a knot in it.', 'La cuerda de la balsa todavía tiene un nudo.'),
      'mended-plank': L(`${Y}’s tools are next to a plank that was mended at dusk.`, `Las herramientas de ${Y} están junto a una tabla reparada al anochecer.`),
    },
    leads: { 'mended-plank': L(`${Y} might have used the raft. Let’s see what ${Y} was doing.`, `Puede que ${Y} haya usado la balsa. Veamos qué estaba haciendo.`) },
    props: {
      'at-midnight': past('The last trip', 'begun', 'began', 'at midnight', es('el último viaje', 'haber empezado a medianoche', 'haya empezado a medianoche')),
      'at-dawn': past('The last trip', 'begun', 'began', 'at dawn', es('el último viaje', 'haber empezado al amanecer', 'haya empezado al amanecer')),
      'at-dusk': past('The last trip', 'begun', 'began', 'at dusk', es('el último viaje', 'haber empezado al anochecer', 'haya empezado al anochecer')),
      'z-used-it': past(Z, 'taken', 'took', 'the raft out last', es(Z, 'haber sido la última persona en usar la balsa', 'haya sido la última persona en usar la balsa')),
      'y-used-it': past(Y, 'taken', 'took', 'the raft out last', es(Y, 'haber sido la última persona en usar la balsa', 'haya sido la última persona en usar la balsa')),
      'forgot-to-tie': past('The last rower', 'gone', 'went', 'off without tying up the raft', es('quien remó por última vez', 'haberse ido sin amarrar la balsa', 'se haya ido sin amarrar la balsa')),
    },
    endings: [
      past(X, 'taken', 'took', 'the raft at dusk and tied it loosely', es(X, 'haber usado la balsa al anochecer y haberla atado flojo', 'haya usado la balsa al anochecer')),
      past(Y, 'taken', 'took', 'the raft at dusk and tied it loosely', es(Y, 'haber usado la balsa al anochecer y haberla atado flojo', 'haya usado la balsa al anochecer')),
      past(X, 'taken', 'took', 'the raft at midnight and tied it loosely', es(X, 'haber usado la balsa a medianoche y haberla atado flojo', 'haya usado la balsa a medianoche')),
    ],
    closing: L(`${X} used the raft at dusk, and the loose knot slowly came undone. Everyone is fine.`, `${X} usó la balsa al anochecer y el nudo flojo se fue soltando. Todos están bien.`),
    vars: {
      who: { name: L('Who used it last', 'Quién la usó por última vez'), values: who },
      when: { name: L('When', 'Cuándo'), values: { dusk: L('at dusk', 'al anochecer'), midnight: L('at midnight', 'a medianoche'), dawn: L('at dawn', 'al amanecer') } },
      how: { name: L('How it was left', 'Cómo quedó'), values: { forgot: L('not tied at all', 'sin amarrar'), loose: L('tied loosely', 'con el nudo flojo') } },
    },
  },

  oar: {
    title: L('The Missing Oar', 'El remo perdido'),
    question: L('Who took the oar, where did it go, and was the dock lamp still on?', '¿Quién se llevó el remo, adónde fue a parar, y seguía encendida la lámpara del muelle?'),
    known: {
      'no-bridge-in-the-dark': L('When the dock lamp is out, nobody goes onto the broken bridge, not even with a hand lamp.', 'Con la lámpara del muelle apagada, nadie sube al puente roto, ni siquiera con una lámpara de mano.'),
      'only-x-has-a-hand-lamp': L(`Only ${X} has a hand lamp. Without a light, nobody can find anything on the dock.`, `Solo ${X} tiene una lámpara de mano. Sin luz, nadie encuentra nada en el muelle.`),
      'x-stays-by-the-lamp': L(`${X} never walks away from the hand lamp.`, `${X} nunca se aleja de la lámpara de mano.`),
      'z-stays-by-the-can': L(`${Z} never walks away from the fuel can.`, `${Z} nunca se aleja del bidón.`),
      'rain-before-dark': L('The oar was there when the rain started. It rained until the dock lamp went out.', 'El remo estaba allí cuando empezó a llover. Llovió hasta que se apagó la lámpara del muelle.'),
    },
    clues: {
      'still-net': L('There is nothing at all in the net.', 'No hay absolutamente nada en la red.'),
      'hidden-hook': L('The hook for the oar is hidden behind some crates.', 'El gancho del remo está escondido detrás de unas cajas.'),
      'lamp-ring-on-bridge': L(`${X}’s hand lamp has left fresh marks only at the foot of the bridge.`, `La lámpara de mano de ${X} dejó marcas recientes solo al pie del puente.`),
      'dry-ring-of-can': L(`There is a dry ring on the wet ground, the size of ${Z}’s fuel can.`, `En el suelo mojado hay un círculo seco, del tamaño del bidón de ${Z}.`),
      'dusty-planks': L('There are no footprints in the soft moss on the bridge planks.', 'No hay huellas en el musgo blando de las tablas del puente.'),
    },
    leads: { 'dusty-planks': L('The oar might have gone onto the bridge. Let’s check the planks.', 'Puede que el remo haya ido a parar al puente. Revisemos las tablas.') },
    props: {
      'to-the-net': past('The oar', 'gone', 'went', 'into the net', es('el remo', 'haber ido a parar a la red', 'haya ido a parar a la red')),
      'to-the-bridge': past('The oar', 'gone', 'went', 'onto the bridge',es('el remo', 'haber ido a parar al puente', 'haya ido a parar al puente')),
      'to-the-gate': past('The oar', 'gone', 'went', 'to the gate', es('el remo', 'haber ido a parar a la compuerta', 'haya ido a parar a la compuerta')),
      'before-dark': past('The oar', 'gone', 'went', 'missing before the lamp went out', es('el remo', 'haber desaparecido antes de que se apagara la lámpara', 'haya desaparecido antes de que se apagara la lámpara')),
      'x-took-it': past(X, 'taken', 'took', 'the oar', es(X, 'haberse llevado el remo', 'se haya llevado el remo')),
      'z-took-it': past(Z, 'taken', 'took', 'the oar', es(Z, 'haberse llevado el remo', 'se haya llevado el remo')),
    },
    endings: [
      past(Y, 'taken', 'took', 'the oar to the gate before the lamp went out', es(Y, 'haber llevado el remo a la compuerta antes de que se apagara la lámpara', 'haya llevado el remo a la compuerta antes de que se apagara la lámpara')),
      past(X, 'taken', 'took', 'the oar onto the bridge before the lamp went out', es(X, 'haber llevado el remo al puente antes de que se apagara la lámpara', 'haya llevado el remo al puente antes de que se apagara la lámpara')),
      past(Z, 'taken', 'took', 'the oar to the gate after the lamp went out', es(Z, 'haber llevado el remo a la compuerta después de que se apagara la lámpara', 'haya llevado el remo a la compuerta después de que se apagara la lámpara')),
    ],
    closing: L(`${Y} took the oar to the gate before the lamp went out, to help, and forgot to say so.`, `${Y} llevó el remo a la compuerta antes de que se apagara la lámpara, para ayudar, y olvidó avisar.`),
    vars: {
      who: { name: L('Who took it', 'Quién se lo llevó'), values: who },
      place: { name: L('Where it went', 'Adónde fue'), values: { bridge: L('onto the bridge', 'al puente'), gate: L('to the gate', 'a la compuerta'), net: L('into the net', 'a la red') } },
      light: { name: L('When it was taken', 'Cuándo se lo llevaron'), values: { before: L('before the lamp went out', 'antes de que se apagara la lámpara'), after: L('after the lamp went out', 'después de que se apagara la lámpara') } },
    },
  },

  rope: {
    title: L('The Fallen Rope', 'La cuerda caída'),
    question: L('How did the bridge rope come down, and where was everyone working?', '¿Cómo se cayó la cuerda del puente y dónde trabajaba cada quien?'),
    known: {
      'one-each': L(`${X}, ${Y} and ${Z} worked in three different places: bridge, gate and raft.`, `${X}, ${Y} y ${Z} trabajaron en tres lugares distintos: puente, compuerta y balsa.`),
      'only-wind-rubs': L('The rope can only rub against the posts when it is windy.', 'La cuerda solo puede rozar contra los postes cuando hay viento.'),
      'lamp-leaves-soot': L(`${X} always works with a lamp. At the gate, it leaves black marks on the low ceiling.`, `${X} siempre trabaja con una lámpara. En la compuerta, deja marcas negras en el techo bajo.`),
      'can-leaves-a-ring': L(`${Z} always takes the fuel can to work, and it leaves a ring on the floor.`, `${Z} siempre lleva el bidón al trabajo, y este deja un círculo en el suelo.`),
      'wind-kills-a-flame': L('Rain doesn’t put the lamps out, but on the open bridge the wind does.', 'La lluvia no apaga las lámparas, pero en el puente descubierto el viento sí.'),
    },
    clues: {
      'frayed-end': L('The end of the rope is rough and full of loose threads.', 'La punta de la cuerda está áspera y llena de hilos sueltos.'),
      'knot-in-ring': L('The knot is still on the iron ring.', 'El nudo sigue en la argolla de hierro.'),
      'lamp-burnt-all-night': L(`${X}’s lamp stayed on all night.`, `La lámpara de ${X} estuvo encendida toda la noche.`),
      'clean-ceiling': L('The ceiling at the gate is perfectly clean.', 'El techo de la compuerta está perfectamente limpio.'),
      'no-ring-at-gate': L('There is no ring on the floor by the gate wheel.', 'No hay ningún círculo en el suelo junto a la rueda de la compuerta.'),
    },
    leads: { 'no-ring-at-gate': L(`${Z} might have been working at the gate. Let’s check the floor.`, `Puede que ${Z} haya estado trabajando en la compuerta. Revisemos el suelo.`) },
    props: {
      'rope-cut': done('The rope', 'slashed', 'slash', 'with a knife', es('la cuerda', 'haber sido cortada con un cuchillo', 'haya sido cortada con un cuchillo')),
      'rope-untied': done('The rope', 'untied', 'untie', 'by hand', es('la cuerda', 'haber sido desatada a mano', 'haya sido desatada a mano')),
      'x-on-bridge': doing(X, 'working', 'work', 'on the bridge', es(X, 'haber estado trabajando en el puente', 'haya estado trabajando en el puente')),
      'x-at-gate': doing(X, 'working', 'work', 'at the gate', es(X, 'haber estado trabajando en la compuerta', 'haya estado trabajando en la compuerta')),
      'x-on-raft': doing(X, 'working', 'work', 'on the raft', es(X, 'haber estado trabajando en la balsa', 'haya estado trabajando en la balsa')),
      'y-at-gate': doing(Y, 'working', 'work', 'at the gate', es(Y, 'haber estado trabajando en la compuerta', 'haya estado trabajando en la compuerta')),
      'z-at-gate': doing(Z, 'working', 'work', 'at the gate', es(Z, 'haber estado trabajando en la compuerta', 'haya estado trabajando en la compuerta')),
    },
    endings: [
      done('The rope', 'damaged', 'damage', `by the wind while ${Z} was on the bridge`, es('la cuerda', `haber sido dañada por el viento mientras ${Z} estaba en el puente`, `haya sido dañada por el viento mientras ${Z} estaba en el puente`)),
      done('The rope', 'damaged', 'damage', `by the wind while ${Y} was on the bridge`, es('la cuerda', `haber sido dañada por el viento mientras ${Y} estaba en el puente`, `haya sido dañada por el viento mientras ${Y} estaba en el puente`)),
      done('The rope', 'untied', 'untie', `by hand while ${Z} was on the bridge`, es('la cuerda', `haber sido desatada a mano mientras ${Z} estaba en el puente`, `haya sido desatada a mano mientras ${Z} estaba en el puente`)),
    ],
    closing: L('Nobody broke it: the wind rubbed it against the posts until it gave way.', 'Nadie la rompió: el viento la fue rozando contra los postes hasta que cedió.'),
    vars: {
      X: { name: L(`Where ${X} was`, `Dónde estaba ${X}`), values: jobs },
      Y: { name: L(`Where ${Y} was`, `Dónde estaba ${Y}`), values: jobs },
      Z: { name: L(`Where ${Z} was`, `Dónde estaba ${Z}`), values: jobs },
      rope: { name: L('What happened to the rope', 'Qué le pasó a la cuerda'), values: { cut: L('it was cut', 'la cortaron'), untied: L('it was untied', 'la desataron'), rubbed: L('it was rubbed until it broke', 'se rozó hasta romperse') } },
      sky: { name: L('The weather', 'El tiempo'), values: { rain: L('rainy', 'lluvioso'), wind: L('windy', 'ventoso') } },
    },
  },

  can: {
    title: L('The Travelling Can', 'El bidón viajero'),
    question: L('The can is on the other bank. Who moved it, how, and what were the others doing?', 'El bidón está en la otra orilla. ¿Quién lo movió, cómo, y qué hacían los demás?'),
    known: {
      'one-job-each': L('One person moved the can, one held the light and one was asleep.', 'Una persona movió el bidón, otra sostuvo la luz y otra dormía.'),
      'no-bridge-in-rain': L('Nobody crosses the bridge in the rain.', 'Nadie cruza el puente bajo la lluvia.'),
      'z-never-rows': L(`If the can went by raft, the person who rowed moved it. ${Z} never rows.`, `Si el bidón fue en balsa, lo movió quien remaba. ${Z} nunca rema.`),
      'bell-in-fog': L('In fog, the person who is rowing always rings the raft’s bell.', 'Con niebla, quien rema siempre toca la campana de la balsa.'),
    },
    clues: {
      'wet-bench': L('The cushion on the rower’s bench is completely dry.', 'El cojín del banco de remar está completamente seco.'),
      'wrapped-bell': L('The raft’s bell is still wrapped in cloth.', 'La campana de la balsa sigue envuelta en tela.'),
      'folded-blanket': L(`${Y}’s blanket is still neatly folded.`, `La manta de ${Y} sigue bien doblada.`),
      'muddy-boots': L(`${Z}’s boots are covered in fresh mud.`, `Las botas de ${Z} están cubiertas de barro fresco.`),
      cobwebs: L('There are unbroken cobwebs across the bridge.', 'Hay telarañas intactas a lo ancho del puente.'),
    },
    leads: { cobwebs: L('The can might have been brought over the bridge. Let’s look there.', 'Puede que hayan llevado el bidón por el puente. Miremos allí.') },
    props: {
      'in-the-rain': doing('It', 'pouring', 'pour', 'with rain that night', es('', 'haber estado lloviendo a cántaros esa noche', 'haya estado lloviendo a cántaros esa noche')),
      'in-the-fog': done('The can', 'taken', 'take', 'across in the fog', es('el bidón', 'haber sido llevado al otro lado con niebla', 'haya sido llevado al otro lado con niebla')),
      'over-the-bridge': done('The can', 'brought', 'bring', 'over the bridge', es('el bidón', 'haber sido llevado por el puente', 'haya sido llevado por el puente')),
      'z-moved-it': done('The can', 'brought', 'bring', `across by ${Z}`, es('el bidón', `haber sido llevado al otro lado por ${Z}`, `haya sido llevado al otro lado por ${Z}`)),
      'x-asleep': doing(X, 'sleeping', 'sleep', 'at the time', es(X, 'haber estado durmiendo en ese momento', 'haya estado durmiendo en ese momento')),
      'y-asleep': doing(Y, 'sleeping', 'sleep', 'at the time', es(Y, 'haber estado durmiendo en ese momento', 'haya estado durmiendo en ese momento')),
      'z-asleep': doing(Z, 'sleeping', 'sleep', 'at the time', es(Z, 'haber estado durmiendo en ese momento', 'haya estado durmiendo en ese momento')),
    },
    endings: [
      done('The can', 'taken', 'take', `across on the raft by ${Y} while ${X} was asleep`, es('el bidón', `haber sido llevado en la balsa por ${Y} mientras ${X} dormía`, `haya sido llevado en la balsa por ${Y} mientras ${X} dormía`)),
      done('The can', 'brought', 'bring', `over the bridge by ${Z} while ${X} was asleep`, es('el bidón', `haber cruzado el puente en manos de ${Z} mientras ${X} dormía`, `haya cruzado el puente en manos de ${Z} mientras ${X} dormía`)),
      done('The can', 'taken', 'take', `across on the raft by ${Y} while ${Z} was asleep`, es('el bidón', `haber sido llevado en la balsa por ${Y} mientras ${Z} dormía`, `haya sido llevado en la balsa por ${Y} mientras ${Z} dormía`)),
    ],
    closing: L(`${Y} rowed the can across while ${Z} held the light. ${X} slept through it all.`, `${Y} llevó el bidón remando al otro lado mientras ${Z} sostenía la luz. ${X} no se enteró: dormía.`),
    vars: {
      moved: { name: L('Who moved the can', 'Quién movió el bidón'), values: who },
      light: { name: L('Who held the light', 'Quién sostuvo la luz'), values: who },
      asleep: { name: L('Who was asleep', 'Quién dormía'), values: who },
      route: { name: L('How it crossed', 'Cómo cruzó'), values: { bridge: L('over the bridge', 'por el puente'), raft: L('on the raft', 'en la balsa') } },
      sky: { name: L('The weather', 'El tiempo'), values: { rain: L('rainy', 'lluvioso'), fog: L('foggy', 'con niebla'), clear: L('clear', 'despejado') } },
    },
  },
};

/* ---------- building the cards ---------- */

const MODAL: Record<Certainty, string> = { must: 'must', might: 'might', cant: 'can’t' };
const join = (...words: string[]) => words.filter(Boolean).join(' ');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function verbOf(f: Form): string {
  if (f.g === 'present') return f.base;
  if (f.g === 'past') return `have ${f.pp}`;
  if (f.g === 'continuous') return `have been ${f.ing}`;
  return `have been ${f.pp}`;
}
const english = (f: Form, modal: string, verb: string) => `${join(f.s, modal, verb, f.rest)}.`;
function spanish({ es: h }: Form, say: Certainty): string {
  const text = say === 'might' ? join('Puede que', h.s, h.sub) : join(h.s, say === 'must' ? 'debe de' : 'no puede', h.inf);
  return `${capital(text)}.`;
}
const sentence = (f: Form, say: Certainty): Line => L(english(f, MODAL[say], verbOf(f)), spanish(f, say));

/** The wrong verb phrase and why; null if this slip does not exist for this form. */
function broken(f: Form, say: Certainty, slip: Slip): { modal: string; verb: string; why: Tx } | null {
  const modal = MODAL[say], right = `${modal} ${verbOf(f)}`;
  const wrong = (verb: string, en: string, esWhy: string) => ({ modal, verb, why: [`${en}: "${right}".`, `${esWhy}: "${right}".`] as Tx });
  if (slip === 'mustnt')
    return say !== 'cant' ? null : {
      modal: 'mustn’t', verb: verbOf(f),
      why: [`"Mustn’t" usually means that something is not allowed. When you are sure it is not true, use "can’t": "${right}".`, `"Mustn’t" normalmente significa que algo está prohibido. Si es seguro que no es verdad, se usa "can’t": "${right}".`],
    };
  if (f.g === 'present') {
    if (slip === 'with-to') return wrong(`to ${f.base}`, `No "to" after "${modal}"`, `Después de "${modal}" no va "to"`);
    if (slip === 'inflected') return wrong(f.third, `After "${modal}" use the base form`, `Después de "${modal}" va la forma base`);
  }
  if (f.g === 'past') {
    if (slip === 'past-form') return wrong(`have ${f.past}`, 'After "have" use the past participle', 'Después de "have" va el participio');
    if (slip === 'had') return wrong(`had ${f.pp}`, `After "${modal}" use "have", never "had"`, `Después de "${modal}" va "have", nunca "had"`);
  }
  if (f.g === 'continuous') {
    if (slip === 'no-been') return wrong(`have ${f.ing}`, 'The continuous needs "have been" + -ing', 'La forma continua necesita "have been" + -ing');
    if (slip === 'no-ing') return wrong(`have been ${f.bare}`, 'After "have been" this action needs -ing', 'Después de "have been" esta acción necesita -ing');
  }
  if (f.g === 'passive') {
    if (slip === 'no-been') return wrong(`have ${f.pp}`, 'The subject receives the action, so the passive needs "been"', 'El sujeto recibe la acción, así que la pasiva necesita "been"');
    if (slip === 'no-participle') return wrong(`have been ${f.bare}`, 'The passive needs the past participle', 'La pasiva necesita el participio');
  }
  return null;
}

export const caseText = (id: string): CaseText => CASE_TEXT[id as CaseId] as unknown as CaseText;

/** A correct card: this statement with this degree of certainty. */
export const claimLine = (caseId: string, prop: string, say: Certainty): Line => sentence(caseText(caseId).props[prop], say);
/** A conclusion card (0 = the solution, 1 and 2 = the decoys). */
export const endingLine = (caseId: string, ending: 0 | 1 | 2): Line => sentence(caseText(caseId).endings[ending], 'must');
/** The broken card and its correction. `prop` null = the conclusion (as in Review). */
export function slipLine(caseId: string, prop: string | null, say: Certainty, slip: Slip): BadLine {
  const t = caseText(caseId), f = prop === null ? t.endings[0] : t.props[prop];
  const b = broken(f, say, slip);
  if (!b) throw new Error(`No "${slip}" form of ${caseId}/${prop ?? 'conclusion'} (${say})`);
  return B(english(f, b.modal, b.verb), spanish(f, say), sentence(f, say).en, b.why);
}

/* ---------- messages ---------- */

export type Message = 'right' | 'under' | 'over' | 'against' | 'dead-end' | 'new-place' | 'wrong-conclusion' | 'spent';
export const MESSAGES: Record<Message, Line> = {
  right: L('Good deduction. It goes in the notebook.', 'Buena deducción. Queda anotada en el cuaderno.'),
  under: L('That is true, but you can be surer than that.', 'Es cierto, pero se puede afirmar con más seguridad.'),
  over: L('You can’t be so sure yet. This is possible too.', 'Todavía no se puede asegurar tanto. Esto también es posible.'),
  against: L('That can’t be right. Look at these clues again.', 'Eso no puede ser. Mira otra vez estas pistas.'),
  'dead-end': L('Yes, it is possible. But it doesn’t lead anywhere new.', 'Sí, es posible. Pero no lleva a ningún sitio nuevo.'),
  'new-place': L('Good thinking. Now there is a new place to look.', 'Bien pensado. Ahora hay un lugar nuevo que mirar.'),
  'wrong-conclusion': L('That story doesn’t fit the clues. Check these again.', 'Esa historia no encaja con las pistas. Revisa estas.'),
  spent: L('There is nothing more to learn from this clue.', 'De esta pista ya no se puede sacar nada más.'),
};
