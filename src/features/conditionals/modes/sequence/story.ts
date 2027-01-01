/* Everything else the player reads in The Tidal Lock: cases, accidents, explanations, hints, the
   notebook of rules, labels and the interface. Nobody is ever hurt. */
import { crewName } from '../../crew';
import { L, type Line } from '../../sentences';
import type { Fault, SignalId, StepId } from './machine';
import { isSignal, readSentence, type Connector } from './plan';
import type { Hint, Reason } from './session';
import { CASES } from './cases';
import { INSTRUMENTS, LOADS, basePhrase, manoeuvre, orderOf, sequenceLine, signalClause, tidyEn, tidyEs } from './text';

const X = crewName('X');
const Y = crewName('Y');
const Z = crewName('Z');

/* ---------- the six cases ---------- */

interface Known {
  maiden: 'hangs' | 'inner-open' | 'fill-stops' | 'bell-level';
  homecoming: 'hole' | 'outer-open' | 'pump-stops' | 'light-dry';
  crates: 'floats' | 'ropes' | 'current' | 'needle-float' | 'bell-level';
  silent: 'bell-mute' | 'leak' | 'vent-fill' | 'vent-shut' | 'light-level';
  'high-water': 'tide' | 'tanks' | 'hose' | 'vent-fill' | 'vent-shut' | 'bell-level';
  'one-breath': 'valve-once' | 'valve-five' | 'stove-air' | 'pump-air' | 'pump-stops' | 'bell-hangs';
}
export type SequenceCaseId = keyof Known;
export interface CaseStory<K extends string = string> {
  title: Line;
  story: Line;
  known: Record<K, Line>;
  /** Optional, very short: one line at the start and one at the end. */
  start: Line;
  won: Line;
}

const bellLevel = L('The bell rings when the water is as high as the sea.', 'La campana suena cuando el agua está a la altura del mar.');
const ventFill = L('The water pushes the air out, so the air valve must stay open while the water is coming in.', 'El agua empuja el aire hacia fuera: la válvula debe seguir abierta mientras entra agua.');
const ventShut = L('The air valve must be closed before the outer gate opens.', 'La válvula de aire debe estar cerrada antes de que se abra la compuerta exterior.');

export const STORIES: { [I in SequenceCaseId]: CaseStory<Known[I]> } = {
  maiden: {
    title: L('The First Trip', 'El primer viaje'),
    story: L('Our new sub is in the dry chamber. Help it get out to the sea.', 'Nuestro nuevo submarino está en la cámara seca. Ayúdalo a salir al mar.'),
    known: {
      hangs: L('The sub hangs on chains. It needs water under it before we release it.', 'El submarino cuelga de cadenas. Necesita agua debajo antes de soltarlo.'),
      'inner-open': L('The inner gate, on the city side, is open.', 'La compuerta interior, del lado de la ciudad, está abierta.'),
      'fill-stops': L('The filling pump stops by itself when the chamber is full.', 'La bomba de llenado para sola cuando la cámara está llena.'),
      'bell-level': bellLevel,
    },
    start: L(`${X}: “Ready? The sea is waiting.”`, `${X}: «¿Todo listo? El mar espera».`),
    won: L(`${Y}: “There it goes!”`, `${Y}: «¡Ahí va!».`),
  },
  homecoming: {
    title: L('Coming Home', 'El regreso a casa'),
    story: L('The sub is back with a hole in it, and the chamber is full of sea. Bring it into the city.', 'El submarino volvió con un agujero y la cámara está llena de mar. Mételo en la ciudad.'),
    known: {
      hole: L('The sub can’t float. If it isn’t hooked to the chains, it falls when the water goes.', 'El submarino no flota. Si no está enganchado a las cadenas, cae cuando se va el agua.'),
      'outer-open': L('The outer gate, on the sea side, is open.', 'La compuerta exterior, del lado del mar, está abierta.'),
      'pump-stops': L('The pump stops by itself when the chamber is dry.', 'La bomba para sola cuando la cámara está seca.'),
      'light-dry': L('The lamp turns green when the chamber is dry.', 'La lámpara se pone verde cuando la cámara está seca.'),
    },
    start: L(`${Z}: “Careful, it has a hole.”`, `${Z}: «Cuidado, tiene un agujero».`),
    won: L(`${X}: “Welcome home!”`, `${X}: «¡Por fin en casa!».`),
  },
  crates: {
    title: L('The Floating Crates', 'Las cajas flotantes'),
    story: L('These crates have to leave the city today. They float, and there is a strong current outside. The inner gate is still open.', 'Estas cajas tienen que salir hoy. Flotan, y afuera hay una corriente fuerte. La compuerta interior sigue abierta.'),
    known: {
      floats: L('The crates float. Right now they are tied to the floor.', 'Las cajas flotan. Ahora están atadas al suelo.'),
      ropes: L('If the water gets high while they are tied, the ropes snap.', 'Si el agua sube mucho mientras están atadas, las cuerdas se rompen.'),
      current: L('Outside, the current takes anything away unless the boats spread a net.', 'Afuera, la corriente se lleva todo si las barcas no extienden una red.'),
      'needle-float': L('The needle reaches the green line when there is just enough water to float.', 'La aguja llega a la línea verde cuando hay el agua justa para flotar.'),
      'bell-level': bellLevel,
    },
    start: L(`${Y}: “Watch those ropes.”`, `${Y}: «Ojo con esas cuerdas».`),
    won: L(`${Z}: “Every crate is in the net!”`, `${Z}: «¡Todas las cajas están en la red!».`),
  },
  silent: {
    title: L('The Silent Bell', 'La campana muda'),
    story: L('The sub must leave tonight, but the bell is broken and the chamber has a leak. The inner gate and the air valve are open.', 'El submarino tiene que salir esta noche, pero la campana está rota y la cámara tiene una fuga. La compuerta interior y la válvula de aire están abiertas.'),
    known: {
      'bell-mute': L('The bell is broken. It doesn’t ring.', 'La campana está rota. No suena.'),
      leak: L('Because of the leak, the level drops when no water is coming in.', 'Por la fuga, el nivel baja cuando no está entrando agua.'),
      'vent-fill': ventFill,
      'vent-shut': ventShut,
      'light-level': L('The lamp turns green when the water is as high as the sea.', 'La lámpara se pone verde cuando el agua está a la altura del mar.'),
    },
    start: L(`${X}: “No bell tonight. Use your eyes.”`, `${X}: «Esta noche no hay campana. Usa los ojos».`),
    won: L(`${Y}: “Quiet and clean.”`, `${Y}: «Sin ruido y sin fallos».`),
  },
  'high-water': {
    title: L('High Water', 'La marea alta'),
    story: L('The sub has to leave while the tide is still high. There is no time to do one job after another. The inner gate and the air valve are open.', 'El submarino debe salir mientras la marea siga alta. No hay tiempo para hacer una cosa detrás de otra. La compuerta interior y la válvula de aire están abiertas.'),
    known: {
      tide: L('The tide turns soon after you pull the lever. The sub must be out by then.', 'La marea cambia poco después de tirar de la palanca. El submarino ya debe haber salido.'),
      tanks: L('Without full air tanks, the sub sinks.', 'Sin los tanques de aire llenos, el submarino se hunde.'),
      hose: L('The air hose stays on the sub until the tanks are full.', 'La manguera de aire sigue en el submarino hasta que los tanques están llenos.'),
      'vent-fill': ventFill,
      'vent-shut': ventShut,
      'bell-level': bellLevel,
    },
    start: L(`${Z}: “The sea won’t wait for us.”`, `${Z}: «El mar no nos va a esperar».`),
    won: L(`${X}: “Just in time!”`, `${X}: «¡Justo a tiempo!».`),
  },
  'one-breath': {
    title: L('One Breath', 'Un solo respiro'),
    story: L('Two divers are coming home in a cold diving cabin. They step out as soon as the inner gate opens, and they must be warm by then. The outer gate is still open.', 'Dos buzos vuelven en una cabina fría. Saldrán en cuanto se abra la compuerta interior, y para entonces tienen que haber entrado en calor. La compuerta exterior sigue abierta.'),
    known: {
      'valve-once': L('The air valve opens only once. If the outer gate is open, the sea gets into the air pipe.', 'La válvula de aire solo se abre una vez. Si la compuerta exterior está abierta, el mar entra en el tubo de aire.'),
      'valve-five': L('It stays open for five beats. Then it closes by itself and never opens again.', 'Se queda abierta cinco pulsos. Luego se cierra sola y no vuelve a abrirse.'),
      'stove-air': L('The heater needs the air valve open, and it takes three beats to warm the cabin.', 'La estufa necesita la válvula de aire abierta y tarda tres pulsos en calentar la cabina.'),
      'pump-air': L('The pump needs air too: without it, the walls creak and the pump stops.', 'La bomba también necesita aire: sin él, las paredes crujen y la bomba se para.'),
      'pump-stops': L('The pump empties the chamber in four beats, and then it stops by itself.', 'La bomba vacía la cámara en cuatro pulsos y luego para sola.'),
      'bell-hangs': L('The divers’ cabin doesn’t rest on anything. Hook it, or it falls with the water.', 'La cabina de los buzos no se apoya en nada. Engánchala o caerá con el agua.'),
    },
    start: L(`${Y}: “One valve, two jobs.”`, `${Y}: «Una válvula, dos tareas».`),
    won: L(`${Z}: “Warm and dry. Well done!”`, `${Z}: «Sin frío y sin una gota de agua. ¡Bien hecho!».`),
  },
};
export const storyOf = (caseId: string): CaseStory => STORIES[caseId as SequenceCaseId] as unknown as CaseStory;

/** True in every case. */
export const LOCK_RULES: readonly Line[] = [
  L('Never let the sea into the city.', 'Nunca dejes entrar el mar en la ciudad.'),
  L('Open the outer gate only when the water inside is as high as the sea.', 'Abre la compuerta exterior solo cuando el agua de dentro esté a la altura del mar.'),
  L('Anything we release needs water under it.', 'Todo lo que soltemos necesita agua debajo.'),
];

/* ---------- accidents: what you see ---------- */

const loadOf = (caseId: string) => LOADS[CASES.find((c) => c.id === caseId)!.plant.load];

export function faultLine(caseId: string, fault: Fault): Line {
  const load = loadOf(caseId), Load = load.en.charAt(0).toUpperCase() + load.en.slice(1), Carga = load.es.charAt(0).toUpperCase() + load.es.slice(1);
  const it = load.many ? 'them' : 'it';
  const TABLE: Record<Fault, Line> = {
    surge: L('Boom! The sea burst in and shook the chamber. Nobody is hurt.', '¡Bum! El mar irrumpió y sacudió la cámara. Nadie se hizo daño.'),
    spill: L('Splash! Water ran into the city street. Out come the mops.', '¡Plaf! El agua llegó a la calle. ¡A secar el suelo!'),
    drop: L(`Thud! Without enough water under ${it}, ${load.en} landed hard. Nobody is hurt and nothing is broken.`, `¡Pum! Sin suficiente agua debajo, ${load.es} ${load.many ? 'cayeron' : 'cayó'} de golpe. Nadie se hizo daño y no se rompió nada.`),
    snap: L('Twang! The crates pulled upwards until the ropes snapped.', '¡Tras! Las cajas tiraron hacia arriba hasta que se rompieron las cuerdas.'),
    hose: L('Pop! The air hose was still on, and it flew around blowing bubbles.', '¡Pop! La manguera seguía puesta y salió volando entre burbujas.'),
    adrift: L('There was no net, so the current carried the crates away. The boats will fetch them.', 'No había red y la corriente se llevó las cajas. Las barcas irán a buscarlas.'),
    sinks: L('With too little air in its tanks, the sub sank to the sand. Time to fish it out.', 'Con poco aire en los tanques, el submarino se hundió en la arena. Toca rescatarlo.'),
    bubbles: L('Glug! Air and water met in the pipe. There are bubbles everywhere.', '¡Glu! El aire y el agua chocaron en el tubo. Hay burbujas por todas partes.'),
    vacuum: L('Creak! No air could get in, so the walls groaned and the pump stopped.', '¡Crac! No podía entrar aire: las paredes crujieron y la bomba se paró.'),
    overflow: L('The chamber was already full, and the water kept coming. It is pouring over the top.', 'La cámara ya estaba llena y el agua siguió entrando. Se desborda.'),
    whirl: L(`Whoosh! The pump pushed against the open sea, and ${load.en} started spinning.`, `¡Fush! La bomba empujó contra el mar abierto y ${load.es} ${load.many ? 'empezaron' : 'empezó'} a dar vueltas.`),
    strain: L('The pump tried to empty the whole sea. It is smoking and it has given up.', 'La bomba intentó vaciar el mar entero. Echa humo y se rindió.'),
    'dry-pump': L('The pump had no water left to move, and it got very hot.', 'A la bomba no le quedaba agua que sacar y se calentó mucho.'),
    smoke: L('Cough! The heater had no air, and the room filled with smoke. Everyone is fine.', '¡Cof! La estufa no tenía aire y todo se llenó de humo. Todos están bien.'),
    cold: L('The divers stepped out shivering and asked for blankets.', 'Los buzos salieron tiritando y pidieron mantas.'),
    late: L(`The tide turned with ${load.en} still inside. We have to try again.`, `La marea cambió con ${load.es} todavía dentro. Hay que intentarlo de nuevo.`),
    unfinished: L(`Every job is done, but ${load.en} ${load.many ? 'are' : 'is'} still here.`, `Todo está hecho, pero ${load.es} ${load.many ? 'siguen' : 'sigue'} aquí.`),
  };
  const line = TABLE[fault];
  return L(line.en.replace(/(^|[.!] )the (sub|crates|cabin)/, `$1${Load}`), line.es.replace(/(^|[.!] )(el submarino|las cajas|la cabina)/, `$1${Carga}`));
}

/* ---------- explanations: why ---------- */

const quote = (caseId: string, lines: readonly string[]) => ({
  en: lines.map((x) => `“${sequenceLine(caseId, x, orderOf(x)).en}”`).join(' '),
  es: lines.map((x) => `«${sequenceLine(caseId, x, orderOf(x)).es}»`).join(' '),
});

export function reasonLine(caseId: string, r: Reason): Line {
  const line = reasonWords(caseId, r);
  return r.why === 'unsaid' ? L(tidyEn(line.en), tidyEs(line.es)) : line;
}
function reasonWords(caseId: string, r: Reason): Line {
  if (r.why === 'unsaid') {
    const { say, step, of } = readSentence(r.line.id), v = manoeuvre(caseId, step);
    const job = basePhrase(v), trabajo = `${v.es.inf} ${v.es.rest}`;
    if (say === 'until') return L('You never said exactly when to stop letting the water in.', 'No dijiste exactamente cuándo había que dejar de meter agua.');
    if (isSignal(of)) {
      const i = INSTRUMENTS[of], when = signalClause(of);
      if (say === 'by-the-time') return L(`You never said this job had to be finished by the time ${when}: ${job}.`, `No dijiste que esta tarea debía estar terminada para cuando ${i.esSub}: ${trabajo}.`);
      if (say === 'as-soon-as') return L(`You never said to ${job} as soon as ${when}.`, `No dijiste que había que ${trabajo} en cuanto ${i.esSub}.`);
      return L(`You never said to wait until ${when} to ${job}.`, `No dijiste que, para ${trabajo}, había que esperar a que ${i.esSub}.`);
    }
    const other = manoeuvre(caseId, of), first = basePhrase(other), primero = `${other.es.inf} ${other.es.rest}`;
    if (say === 'before') return L(`You never said to ${job} before we ${first}.`, `No dijiste que había que ${trabajo} antes de ${primero}.`);
    if (say === 'as-soon-as') return L(`You never said to ${job} as soon as we ${first}.`, `No dijiste que había que ${trabajo} nada más ${primero}.`);
    return L(`You never said to ${job} only after we ${first}.`, `No dijiste que había que ${trabajo} solo después de ${primero}.`);
  }
  const q = quote(caseId, r.lines), one = r.lines.length === 1;
  if (r.why === 'silence') {
    const i = INSTRUMENTS[r.signal];
    return L(`You said ${q.en} But ${i.subject} never ${i.verb} here.`, `Dijiste ${q.es} Pero aquí ${r.signal === 'bell' ? 'la campana nunca suena' : `${i.esName} nunca avisa`}.`);
  }
  if (r.why === 'said')
    return one
      ? L(`You said ${q.en} No safe plan can include that sentence.`, `Dijiste ${q.es} Ningún plan seguro puede incluir esa oración.`)
      : L(`You said ${q.en} No safe plan can include all of these.`, `Dijiste ${q.es} Ningún plan seguro puede incluirlas todas.`);
  if (one) return L(`This can never happen: ${q.en}`, `Esto no puede pasar nunca: ${q.es}`);
  return L(`No order can follow all of this: ${q.en}`, `Ningún orden puede cumplir todo esto: ${q.es}`);
}

/* ---------- hints: where to look, never what to say ---------- */

export function hintLine(caseId: string, h: Hint): Line {
  if (h.k === 'pull') return L('Your plan looks safe. Pull the lever!', 'Tu plan parece seguro. ¡Tira de la palanca!');
  const v = manoeuvre(caseId, h.step), job = basePhrase(v), trabajo = `${v.es.inf} ${v.es.rest}`;
  if (h.k === 'check') return L(`Check what you said about this job: ${job}.`, `Revisa lo que dijiste sobre esta tarea: ${trabajo}.`);
  const ask = {
    order: L('What has to happen before it, or after it?', '¿Qué tiene que pasar antes o después?'),
    signal: L('Which instrument should we watch before we do it?', '¿Qué instrumento hay que mirar antes de hacerlo?'),
    end: L('When exactly should it stop?', '¿Cuándo exactamente debe parar?'),
    deadline: L('When would it be too late?', '¿Cuándo sería demasiado tarde?'),
  }[h.about];
  return L(`Think about this job: ${job}. ${ask.en}`, `Piensa en esta tarea: ${trabajo}. ${ask.es}`);
}

/* ---------- the notebook of rules ---------- */

export const NOTEBOOK: Record<Connector, { rule: Line; contrast: Line }> = {
  before: {
    rule: L('“Before”: the job in the main part is finished first.', '«Before»: la tarea de la parte principal se termina primero.'),
    contrast: L('“We’ll close A before we open B” means A first, then B.', '«We’ll close A before we open B»: primero A, después B.'),
  },
  after: {
    rule: L('“After”: we don’t start until that has happened. It can be much later.', '«After»: no empezamos hasta que eso pase. Puede ser mucho más tarde.'),
    contrast: L('“After” allows a wait. “As soon as” doesn’t.', '«After» permite esperar. «As soon as», no.'),
  },
  when: {
    rule: L('“When”: we wait for that moment, then we do it. Use the present, not “will”.', '«When»: esperamos ese momento y lo hacemos. Va en presente, sin «will».'),
    contrast: L('“When” names the moment. To say “with no delay at all”, use “as soon as”.', '«When» nombra el momento. Para decir «sin ninguna demora», se usa «as soon as».'),
  },
  until: {
    rule: L('“Until”: it goes on up to that moment, and stops right then.', '«Until»: sigue hasta ese momento y para justo ahí.'),
    contrast: L('“Until” is about going on. “By the time” is about being finished.', '«Until» habla de seguir. «By the time», de haber terminado.'),
  },
  'as-soon-as': {
    rule: L('“As soon as”: we start at that very moment, with no wait.', '«As soon as»: empezamos en ese mismo momento, sin esperar.'),
    contrast: L('“After” leaves time to wait. “As soon as” leaves none.', '«After» deja tiempo para esperar. «As soon as», ninguno.'),
  },
  'by-the-time': {
    rule: L('“By the time” + “will have done”: finished at that moment or earlier.', '«By the time» + «will have done»: terminado en ese momento o antes.'),
    contrast: L('It may be much earlier. “Until” would mean it goes on up to then.', 'Puede ser mucho antes. «Until» querría decir que sigue hasta entonces.'),
  },
};
/** The rules discovered with this plan, in the order they were first used. */
export const rulesFound = (plan: readonly string[]): Connector[] => [...new Set(plan.map((x) => readSentence(x).say))];

/* ---------- labels and interface ---------- */

export const PARTS: Record<'chamber' | 'inner-gate' | 'outer-gate' | 'pump' | 'air-valve' | 'air-pipe' | 'chains' | 'ropes' | 'net' | 'hose' | 'air-tanks' | 'heater' | 'lever' | 'city' | 'sea', Line> = {
  chamber: L('chamber', 'cámara'), 'inner-gate': L('inner gate (city)', 'compuerta interior (ciudad)'), 'outer-gate': L('outer gate (sea)', 'compuerta exterior (mar)'),
  pump: L('pump', 'bomba'), 'air-valve': L('air valve', 'válvula de aire'), 'air-pipe': L('air pipe', 'tubo de aire'), chains: L('chains', 'cadenas'),
  ropes: L('ropes', 'cuerdas'), net: L('net', 'red'), hose: L('air hose', 'manguera de aire'), 'air-tanks': L('air tanks', 'tanques de aire'),
  heater: L('heater', 'estufa'), lever: L('lever', 'palanca'), city: L('the city', 'la ciudad'), sea: L('the sea', 'el mar'),
};
export const SIGNAL_LABELS: Record<SignalId, Line> = {
  bell: L('bell', 'campana'), needle: L('needle', 'aguja'), light: L('lamp', 'lámpara'), tide: L('tide', 'marea'), valve: L('air valve', 'válvula de aire'),
};
export const stepLabel = (caseId: string, step: StepId): Line => {
  const v = manoeuvre(caseId, step), en = basePhrase(v), es = `${v.es.inf} ${v.es.rest}`;
  return L(en.charAt(0).toUpperCase() + en.slice(1), es.charAt(0).toUpperCase() + es.slice(1));
};

export type UiText = 'touch' | 'choose' | 'jam' | 'said' | 'lever' | 'strike' | 'undo' | 'no-undo' | 'hint' | 'notebook' | 'replay' | 'fix' | 'next' | 'tides' | 'won' | 'stars-3' | 'stars-2' | 'stars-1';
export const UI: Record<UiText, Line> = {
  touch: L('Touch a job to talk about it.', 'Toca una tarea para hablar de ella.'),
  choose: L('Choose a sentence for your plan. It costs one turn.', 'Elige una oración para tu plan. Cuesta un turno.'),
  jam: L('The machine jams. Try again.', 'La máquina se atasca. Inténtalo otra vez.'),
  said: L('Your plan', 'Tu plan'),
  lever: L('Pull the lever', 'Tirar de la palanca'),
  strike: L('Cross out', 'Tachar'),
  undo: L('Undo', 'Deshacer'),
  'no-undo': L('You can’t undo any more.', 'Ya no puedes deshacer.'),
  hint: L('Give me a hint', 'Dame una pista'),
  notebook: L('Rule notebook', 'Cuaderno de reglas'),
  replay: L('Watch again', 'Ver otra vez'),
  fix: L('Fix your plan', 'Arregla tu plan'),
  next: L('Next case', 'Siguiente caso'),
  tides: L('Turns', 'Turnos'),
  won: L('The lock worked!', '¡La esclusa funcionó!'),
  'stars-3': L('A perfect plan.', 'Un plan perfecto.'),
  'stars-2': L('A good plan, with a few extra turns.', 'Un buen plan, con algunos turnos de más.'),
  'stars-1': L('You made it through.', 'Lo conseguiste.'),
};
