/* The sentences of The Tidal Lock, right and broken, built from their parts. Keys are those of
   ./plan.ts (`connector:manoeuvre:reference`) and ./session.ts (slips). `es` is the help shown on request.
   Meaning of each connector: see plan.ts. In the time part there is never "will". */
import type { Line } from '../../sentences';
import type { Tx } from '@/lib/gameLang';
import { CASES } from './cases';
import { isTold, type SignalId, type StepId } from './machine';
import { isSignal, readSentence, type Connector } from './plan';
import type { Slip } from './session';

export type Order = 'front' | 'back';
export const ORDERS: readonly Order[] = ['front', 'back'];
export interface BrokenLine extends Line { why: Tx; fix: Line }

/* ---------- manoeuvres ---------- */

/** English: "pump" + "the water out". Spanish: infinitive, "nosotros" future, subjunctive and participle + the rest. */
export interface Manoeuvre {
  base: string;
  participle: string;
  gerund: string;
  rest: string;
  es: { inf: string; fut: string; sub: string; pp: string; rest: string };
}
const m = (base: string, participle: string, gerund: string, rest: string, inf: string, fut: string, sub: string, pp: string, esRest: string): Manoeuvre =>
  ({ base, participle, gerund, rest, es: { inf, fut, sub, pp, rest: esRest } });

const open = (rest: string, esRest: string) => m('open', 'opened', 'opening', rest, 'abrir', 'abriremos', 'abramos', 'abierto', esRest);
const close = (rest: string, esRest: string) => m('close', 'closed', 'closing', rest, 'cerrar', 'cerraremos', 'cerremos', 'cerrado', esRest);

type Load = 'bathyscaphe' | 'cargo' | 'divers';
export const LOADS: Record<Load, { en: string; es: string; many: boolean }> = {
  bathyscaphe: { en: 'the sub', es: 'el submarino', many: false },
  cargo: { en: 'the crates', es: 'las cajas', many: true },
  divers: { en: 'the cabin', es: 'la cabina', many: false },
};

const caseOf = (caseId: string) => {
  const c = CASES.find((x) => x.id === caseId);
  if (!c) throw new Error(`Unknown case ${caseId}`);
  return c;
};

/** The words of a manoeuvre in this case: the load changes, and so does a pump that has to be told to stop. */
export function manoeuvre(caseId: string, step: StepId): Manoeuvre {
  const { plant } = caseOf(caseId), load = LOADS[plant.load];
  switch (step) {
    case 'open-inner': return open('the inner gate', 'la compuerta interior');
    case 'close-inner': return close('the inner gate', 'la compuerta interior');
    case 'open-outer': return open('the outer gate', 'la compuerta exterior');
    case 'close-outer': return close('the outer gate', 'la compuerta exterior');
    case 'open-vent': return open('the air valve', 'la válvula de aire');
    case 'close-vent': return close('the air valve', 'la válvula de aire');
    case 'release': return m('release', 'released', 'releasing', load.en, 'soltar', 'soltaremos', 'soltemos', 'soltado', load.es);
    case 'hook': return m('hook', 'hooked', 'hooking', load.en, 'enganchar', 'engancharemos', 'enganchemos', 'enganchado', load.es);
    case 'set-net': return m('spread', 'spread', 'spreading', 'the net', 'extender', 'extenderemos', 'extendamos', 'extendido', 'la red');
    case 'fill':
      return isTold('fill', plant)
        ? m('let', 'let', 'letting', 'the water in', 'dejar entrar', 'dejaremos entrar', 'dejemos entrar', 'dejado entrar', 'el agua')
        : m('fill', 'filled', 'filling', 'the chamber', 'llenar', 'llenaremos', 'llenemos', 'llenado', 'la cámara');
    case 'drain': return m('pump', 'pumped', 'pumping', 'the water out', 'sacar', 'sacaremos', 'saquemos', 'sacado', 'el agua');
    case 'charge': return m('fill', 'filled', 'filling', 'up the air tanks', 'llenar', 'llenaremos', 'llenemos', 'llenado', 'los tanques de aire');
    case 'heat': return m('warm', 'warmed', 'warming', 'up the cabin', 'calentar', 'calentaremos', 'calentemos', 'calentado', 'la cabina');
  }
}
export const basePhrase = (v: Manoeuvre) => `${v.base} ${v.rest}`;
export const participlePhrase = (v: Manoeuvre) => `${v.participle} ${v.rest}`;
export const gerundPhrase = (v: Manoeuvre) => `${v.gerund} ${v.rest}`;

/* ---------- instruments ---------- */

export interface Instrument { subject: string; verb: string; bare: string; rest: string; esSub: string; esName: string }
export const INSTRUMENTS: Record<SignalId, Instrument> = {
  bell: { subject: 'the bell', verb: 'rings', bare: 'ring', rest: '', esSub: 'suene la campana', esName: 'la campana' },
  needle: { subject: 'the needle', verb: 'reaches', bare: 'reach', rest: 'the green line', esSub: 'la aguja llegue a la línea verde', esName: 'la aguja' },
  light: { subject: 'the lamp', verb: 'turns', bare: 'turn', rest: 'green', esSub: 'la lámpara se ponga verde', esName: 'la lámpara' },
  tide: { subject: 'the tide', verb: 'turns', bare: 'turn', rest: '', esSub: 'cambie la marea', esName: 'la marea' },
  valve: { subject: 'the air valve', verb: 'closes', bare: 'close', rest: '', esSub: 'se cierre la válvula de aire', esName: 'la válvula de aire' },
};

const join = (...words: string[]) => words.filter(Boolean).join(' ');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const signalClause = (s: SignalId) => { const i = INSTRUMENTS[s]; return join(i.subject, i.verb, i.rest); };

/* ---------- sentences ---------- */

export const CONNECTOR_WORDS: Record<Connector, { en: string; es: string }> = {
  before: { en: 'before', es: 'antes de que' },
  after: { en: 'after', es: 'después de que' },
  when: { en: 'when', es: 'cuando' },
  until: { en: 'until', es: 'hasta que' },
  'as-soon-as': { en: 'as soon as', es: 'en cuanto' },
  'by-the-time': { en: 'by the time', es: 'para cuando' },
};

interface Pieces { word: string; clause: string; main: string; esWord: string; esClause: string; esMain: string }
function pieces(caseId: string, line: string): Pieces {
  const { say, step, of } = readSentence(line), v = manoeuvre(caseId, step), word = CONNECTOR_WORDS[say];
  const other = isSignal(of) ? null : manoeuvre(caseId, of);
  const done = say === 'by-the-time';
  const same = other !== null && (say === 'before' || say === 'after'); // Spanish: one subject, so infinitive
  return {
    word: word.en,
    clause: other ? `we ${basePhrase(other)}` : signalClause(of as SignalId),
    main: done ? `we’ll have ${participlePhrase(v)}` : `we’ll ${basePhrase(v)}`,
    esWord: same ? (say === 'before' ? 'antes de' : 'después de') : word.es,
    esClause: other ? `${same ? other.es.inf : other.es.sub} ${other.es.rest}` : INSTRUMENTS[of as SignalId].esSub,
    esMain: done ? `habremos ${v.es.pp} ${v.es.rest}` : `${v.es.fut} ${v.es.rest}`,
  };
}
const write = (order: Order, word: string, clause: string, main: string) =>
  order === 'front' ? `${capital(word)} ${clause}, ${main}.` : `${capital(main)} ${word} ${clause}.`;

/** The second time the same thing is named it is "it": "After we hook the cabin, we’ll warm it up". */
const again = (s: string, noun: string, swap: readonly (readonly [string, string])[]) => {
  const at = s.toLowerCase().indexOf(noun);
  if (at < 0) return s;
  const cut = at + noun.length;
  return s.slice(0, cut) + swap.reduce((r, [a, b]) => r.replace(a, b), s.slice(cut));
};
export const tidyEn = (s: string) => again(s, 'the cabin', [['warm up the cabin', 'warm it up'], ['hook the cabin', 'hook it']]);
export const tidyEs = (s: string) => again(s, 'la cabina', [['calentaremos la cabina', 'la calentaremos'], ['engancharemos la cabina', 'la engancharemos'], ['calentar la cabina', 'calentarla'], ['enganchar la cabina', 'engancharla']]);
/** "Until" always goes last: "Until the bell rings, we’ll let the water in" would also say when it starts. */
const shownIn = (line: string, order: Order): Order => (readSentence(line).say === 'until' ? 'back' : order);

/** Both orders are practised. The same sentence is always written in the same one. */
export function orderOf(line: string): Order {
  let n = 7;
  for (let i = 0; i < line.length; i++) n = (n * 31 + line.charCodeAt(i)) | 0;
  return (n >>> 3) % 2 ? 'front' : 'back';
}

/** A right sentence, in either order ("until" has only one). */
export function sequenceLine(caseId: string, line: string, order: Order = 'front'): Line {
  const p = pieces(caseId, line), shown = shownIn(line, order);
  return { en: tidyEn(write(shown, p.word, p.clause, p.main)), es: tidyEs(write(shown, p.esWord, p.esClause, p.esMain)) };
}

/* ---------- broken forms ---------- */

function breakIt(caseId: string, line: string, slip: Slip): { word: string; clause: string; main: string; why: Tx } {
  const p = pieces(caseId, line), { say, step, of } = readSentence(line);
  const out = { word: p.word, clause: p.clause, main: p.main };
  const signal = isSignal(of) ? INSTRUMENTS[of] : null;
  switch (slip) {
    case 'clause-will': {
      const clause = signal ? join(signal.subject, 'will', signal.bare, signal.rest) : p.clause.replace(/^we /, 'we will ');
      return { ...out, clause, why: [`No "will" after "${p.word}": "${p.word} ${p.clause}".`, `Después de "${p.word}" no va "will": "${p.word} ${p.clause}".`] };
    }
    case 'with-to': {
      const g = gerundPhrase(manoeuvre(caseId, of as StepId));
      return { ...out, clause: p.clause.replace(/^we /, 'to '), why: [`No "to" after "${p.word}": "${p.word} ${p.clause}" or "${p.word} ${g}".`, `Después de "${p.word}" no va "to": "${p.word} ${p.clause}" o "${p.word} ${g}".`] };
    }
    case 'bare':
      return { ...out, clause: join(signal!.subject, signal!.bare, signal!.rest), why: [`One thing takes -s in the present: "${p.clause}".`, `Con una sola cosa el presente lleva -s: "${p.clause}".`] };
    case 'missing-as':
      return { ...out, word: 'as soon', why: ['The words are "as soon as", with two "as".', 'La expresión es "as soon as", con dos "as".'] };
    case 'by-for-until':
      return { ...out, word: 'by', why: ['"By" cannot start this clause. To say when it stops, use "until".', '"By" no puede ir delante de esta oración. Para decir cuándo para, usa "until".'] };
    case 'missing-time':
      return { ...out, word: 'by', why: [`"By" needs "the time" here: "by the time ${p.clause}".`, `Aquí "by" necesita "the time": "by the time ${p.clause}".`] };
    case 'participle': {
      const v = manoeuvre(caseId, step);
      return { ...out, main: `we’ll have ${basePhrase(v)}`, why: [`After "will have" use the past participle: "${participlePhrase(v)}".`, `Después de "will have" va el participio: "${participlePhrase(v)}".`] };
    }
    default:
      throw new Error(`No "${slip}" form of ${say}`);
  }
}

/** A broken card, with why and the same sentence corrected. Only for the slips of slipsOf(). */
export function brokenLine(caseId: string, line: string, slip: Slip, order: Order = 'front'): BrokenLine {
  const b = breakIt(caseId, line, slip), fix = sequenceLine(caseId, line, order);
  return { en: tidyEn(write(shownIn(line, order), b.word, b.clause, b.main)), es: fix.es, why: b.why, fix };
}
