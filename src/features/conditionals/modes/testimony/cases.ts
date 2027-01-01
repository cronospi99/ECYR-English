/* The six cases of The Records Room: who was there, what each one said and what every possible report of it means. No
   answers here: who lies comes out of the worlds (worlds.ts), and how many tides it takes, out of solver.ts.

   A witness who tells the truth always does; one who lies never says anything true. What the tubes recorded that night is
   different: it was really said, and nobody knew the tubes were on, so it is a fact of its own. */
import type { Line as Say } from '../../sentences';
import { about, all, not, type Domains, type Prop } from '../worlds';
import { nameOf, type Label, type Who } from './people';
import type { Report, Words } from './text';

export type TestimonyLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly TestimonyLevel[] = ['easy', 'medium', 'hard'];
/** What a report changes when it is not what was said. */
export type Twist = 'person' | 'tense' | 'time' | 'place' | 'verb' | 'word';
/** One way to write down a line, and what the file says from then on. */
export interface Told {
  report: Report;
  /** What it says about that night. null: nothing that can be checked. */
  says: Prop | null;
  /** The same, if the speaker's watch is an hour behind. Only where the report gives an hour. */
  late?: Prop;
  /** null: this is what was said. */
  twist: Twist | null;
}
export interface Line {
  id: string;
  kind: 'say' | 'tape';
  by: Who;
  /** Whom the words of a recording were for. */
  to?: Who;
  /** Somebody in this list has to be caught in a contradiction before this line opens. */
  after?: readonly Who[];
  /** The question of the clerk, or the label of the recording. */
  ask: Words;
  quote: Words;
  /** What was really said, in its good shapes, first; then what it is easily confused with. */
  told: readonly Told[];
}
export interface Case {
  id: string;
  level: TestimonyLevel;
  who: readonly Who[];
  vars: Domains;
  base: readonly Prop[];
  labels: readonly Label[];
  lines: readonly Line[];
  /** What happened that night in this world, in one sentence. */
  tell: (w: Readonly<Record<string, string | number>>) => Say;
  /** Keys of what everybody knows, for the writer (story.ts). */
  known: readonly string[];
}

const C = nameOf('X1'), J = nameOf('X2'), P = nameOf('Y1'), S = nameOf('Y2'), T = nameOf('Z1'), H = nameOf('Z2');
const ok = (report: Report, says: Prop | null, late?: Prop): Told => ({ report, says, late, twist: null });
const no = (twist: Twist, report: Report, says: Prop | null = null, late?: Prop): Told => ({ report, says, late, twist });
const that = (by: Who, en: string, es: string, to?: Who): Report => ({ k: 'that', by, clause: [en, es], ...(to ? { to } : {}) });
/** Exactly one of them lies. */
const LIAR = (who: readonly Who[]) => ({ liar: [...who] });
const EACH = (who: readonly Who[]) => Object.fromEntries(who.map((w) => [`is:${w}`, ['honest', 'liar'] as const]));

/* ---------- 1. Who rang the bell? ---------- */
const bell = (() => {
  const who = ['X1', 'Y1', 'Z1'] as const, vars = { ringer: ['X1', 'Y1', 'Z1'], bed: ['full', 'empty'], boots: ['yes', 'no'], ...LIAR(who) } as const, is = about(vars);
  const lines: Line[] = [
    {
      id: 'c1', kind: 'say', by: 'X1', ask: ['Who rang the bell?', '¿Quién tocó la campana?'], quote: [`${P} rang the bell.`, `${P} tocó la campana.`],
      told: [
        ok(that('X1', `${P} had rung the bell`, `${P} había tocado la campana`), is({ ringer: 'Y1' })),
        no('person', that('X1', 'she had rung the bell', 'ella había tocado la campana'), is({ ringer: 'X1' })),
        no('person', that('Y1', `${C} had rung the bell`, `${C} había tocado la campana`), is({ ringer: 'X1' })),
        no('tense', that('X1', `${P} would ring the bell`, `${P} tocaría la campana`)),
      ],
    },
    {
      id: 'p1', kind: 'say', by: 'Y1', ask: ['Where were you at eleven?', '¿Dónde estabas a las once?'], quote: ['I was in bed at eleven.', 'Yo estaba en la cama a las once.'],
      told: [
        ok(that('Y1', 'he had been in bed at eleven', 'él había estado en la cama a las once'), is({ bed: 'full' })),
        no('person', that('Y1', `${C} had been in bed at eleven`, `${C} había estado en la cama a las once`), not(is({ ringer: 'X1' }))),
        no('person', that('X1', `${P} had been in bed at eleven`, `${P} había estado en la cama a las once`), is({ bed: 'full' })),
        no('tense', that('Y1', 'he would be in bed at eleven', 'él estaría en la cama a las once')),
      ],
    },
    {
      id: 't1', kind: 'say', by: 'Z1', after: ['X1', 'Y1'], ask: [`Was ${P}’s bed empty?`, `¿La cama de ${P} estaba vacía?`], quote: [`${P}’s bed was empty.`, `La cama de ${P} estaba vacía.`],
      told: [
        ok(that('Z1', `${P}’s bed had been empty`, `la cama de ${P} había estado vacía`), is({ bed: 'empty' })),
        no('person', that('Z1', `${C}’s bed had been empty`, `la cama de ${C} había estado vacía`)),
        no('person', that('Y1', `${T}’s bed had been empty`, `la cama de ${T} había estado vacía`)),
        no('tense', that('Z1', `${P}’s bed would be empty`, `la cama de ${P} estaría vacía`)),
      ],
    },
    {
      id: 'c2', kind: 'say', by: 'X1', after: ['X1', 'Y1'], ask: ['How do you know?', '¿Cómo lo sabes?'], quote: [`I heard ${P}’s boots on the stairs.`, `Oí las botas de ${P} en la escalera.`],
      told: [
        ok(that('X1', `she had heard ${P}’s boots on the stairs`, `ella había oído las botas de ${P} en la escalera`), is({ boots: 'yes' })),
        no('person', that('Y1', `he had heard ${C}’s boots on the stairs`, `él había oído las botas de ${C} en la escalera`)),
        no('tense', that('X1', `she could hear ${P}’s boots on the stairs`, `ella oía en ese momento las botas de ${P} en la escalera`)),
      ],
    },
    {
      id: 'p2', kind: 'say', by: 'Y1', after: ['X1', 'Y1'], ask: ['Did you hear the bell?', '¿Oíste la campana?'], quote: ['I slept all night.', 'Dormí toda la noche.'],
      told: [
        ok(that('Y1', 'he had slept all night', 'él había dormido toda la noche'), is({ bed: 'full' })),
        no('person', that('Y1', `${T} had slept all night`, `${T} había dormido toda la noche`), not(is({ ringer: 'Z1' }))),
        no('tense', that('Y1', 'he was going to sleep all night', 'él iba a dormir toda la noche')),
      ],
    },
  ];
  return {
    id: 'bell', level: 'easy', who, vars, base: [not(is({ ringer: 'Y1', bed: 'full' }))], labels: ['honest', 'liar'], lines, known: ['one-bell', 'one-liar-3', 'not-in-bed'],
    tell: (w) => ({ en: `${nameOf(w.ringer as Who)} rang the bell, and ${w.ringer === 'Y1' ? 'his' : `${P}’s`} bed was ${w.bed === 'full' ? 'not empty' : 'empty'}.`, es: `${nameOf(w.ringer as Who)} tocó la campana y ${w.ringer === 'Y1' ? 'su cama' : `la cama de ${P}`} ${w.bed === 'full' ? 'no estaba vacía' : 'estaba vacía'}.` }),
  } satisfies Case as Case;
})();

/* ---------- 2. The captain's cake ---------- */
const cake = (() => {
  const who = ['X2', 'Y2', 'Y1', 'Z2'] as const, vars = { simon: ['kitchen', 'cabin'], left: ['before', 'after'], music: ['early', 'late'], ...LIAR(who) } as const, is = about(vars);
  const lines: Line[] = [
    {
      id: 'j1', kind: 'say', by: 'X2', ask: ['Who was in the kitchen at nine?', '¿Quién estaba en la cocina a las nueve?'], quote: [`${S} was in the kitchen at nine.`, `${S} estaba en la cocina a las nueve.`],
      told: [
        ok(that('X2', `${S} had been in the kitchen at nine`, `${S} había estado en la cocina a las nueve`), is({ simon: 'kitchen' })),
        no('person', that('X2', 'she had been in the kitchen at nine', 'ella había estado en la cocina a las nueve'), is({ simon: 'cabin' })),
        no('person', that('Y2', `${J} had been in the kitchen at nine`, `${J} había estado en la cocina a las nueve`), is({ simon: 'cabin' })),
        no('tense', that('X2', `${S} would be in the kitchen at nine`, `${S} estaría en la cocina a las nueve`)),
      ],
    },
    {
      id: 's1', kind: 'say', by: 'Y2', ask: ['Where were you at nine?', '¿Dónde estabas a las nueve?'], quote: ['I was in my cabin at nine.', 'Yo estaba en mi camarote a las nueve.'],
      told: [
        ok(that('Y2', 'he had been in his cabin at nine', 'él había estado en su camarote a las nueve'), is({ simon: 'cabin' })),
        no('person', that('Y2', `${J} had been in her cabin at nine`, `${J} había estado en su camarote a las nueve`)),
        no('person', that('X2', `${S} had been in his cabin at nine`, `${S} había estado en su camarote a las nueve`), is({ simon: 'cabin' })),
        no('tense', that('Y2', 'he was going to be in his cabin at nine', 'él iba a estar en su camarote a las nueve')),
      ],
    },
    {
      id: 'p1', kind: 'say', by: 'Y1', ask: ['Where were you at nine?', '¿Dónde estabas a las nueve?'], quote: [`${H} and I were in the library at nine.`, `${H} y yo estábamos en la biblioteca a las nueve.`],
      told: [
        ok(that('Y1', `he and ${H} had been in the library at nine`, `él y ${H} habían estado en la biblioteca a las nueve`), null),
        no('person', that('Y1', `${J} and ${H} had been in the library at nine`, `${J} y ${H} habían estado en la biblioteca a las nueve`)),
        no('tense', that('Y1', `he and ${H} would be in the library at nine`, `él y ${H} estarían en la biblioteca a las nueve`)),
      ],
    },
    {
      id: 'p2', kind: 'say', by: 'Y1', after: ['X2', 'Y2'], ask: [`When did ${S} leave the kitchen?`, `¿Cuándo salió ${S} de la cocina?`], quote: [`${S} left the kitchen before the music stopped.`, `${S} salió de la cocina antes de que parara la música.`],
      told: [
        ok(that('Y1', `${S} had left the kitchen before the music stopped`, `${S} había salido de la cocina antes de que parara la música`), is({ left: 'before' })),
        no('person', that('Y2', `${P} had left the kitchen before the music stopped`, `${P} había salido de la cocina antes de que parara la música`)),
        no('time', that('Y1', `${S} had left the kitchen after the music stopped`, `${S} había salido de la cocina después de que parara la música`), is({ left: 'after' })),
        no('person', that('Y1', 'he had left the kitchen before the music stopped', 'él había salido de la cocina antes de que parara la música')),
      ],
    },
    {
      id: 'h1', kind: 'say', by: 'Z2', after: ['X2', 'Y2'], ask: ['When did the music stop?', '¿Cuándo paró la música?'], quote: ['The music stopped at half past eight.', 'La música paró a las ocho y media.'],
      told: [
        ok(that('Z2', 'the music had stopped at half past eight', 'la música había parado a las ocho y media'), is({ music: 'early' })),
        no('tense', that('Z2', 'the music would stop at half past eight', 'la música pararía a las ocho y media')),
        no('word', that('Z2', 'the music had started at half past eight', 'la música había empezado a las ocho y media'), is({ music: 'late' })),
        no('person', that('Y2', 'the music had stopped at half past eight', 'la música había parado a las ocho y media'), is({ music: 'early' })),
      ],
    },
    {
      id: 's2', kind: 'say', by: 'Y2', after: ['X2', 'Y2'], ask: ['Did you eat the cake?', '¿Te comiste el pastel?'], quote: ['I didn’t touch the cake.', 'Yo no toqué el pastel.'],
      told: [
        ok(that('Y2', 'he hadn’t touched the cake', 'él no había tocado el pastel'), is({ simon: 'cabin' })),
        no('tense', that('Y2', 'he wouldn’t touch the cake', 'él no tocaría el pastel')),
        no('person', that('Y2', `${J} hadn’t touched the cake`, `${J} no había tocado el pastel`)),
      ],
    },
    {
      id: 'j2', kind: 'say', by: 'X2', after: ['X2', 'Y2'], ask: [`Did you see ${S}?`, `¿Viste a ${S}?`], quote: [`I saw ${S} next to the cake at nine.`, `Vi a ${S} al lado del pastel a las nueve.`],
      told: [
        ok(that('X2', `she had seen ${S} next to the cake at nine`, `ella había visto a ${S} al lado del pastel a las nueve`), is({ simon: 'kitchen' })),
        no('person', that('Y2', `he had seen ${J} next to the cake at nine`, `él había visto a ${J} al lado del pastel a las nueve`), is({ simon: 'cabin' })),
        no('tense', that('X2', `she would see ${S} next to the cake at nine`, `ella vería a ${S} al lado del pastel a las nueve`)),
      ],
    },
  ];
  return {
    // in the kitchen at nine, he cannot have left before half past eight; in his cabin at nine, he had left before any later hour
    id: 'cake', level: 'easy', who, vars, base: [not(is({ simon: 'kitchen', left: 'before', music: 'early' })), not(is({ simon: 'cabin', left: 'after', music: 'late' }))], labels: ['honest', 'liar'], lines, known: ['cake-nine', 'one-liar-4', 'simon-cooked'],
    tell: (w) => ({ en: `At nine, ${S} was in ${w.simon === 'kitchen' ? 'the kitchen' : 'his cabin'}. The music stopped at half past ${w.music === 'early' ? 'eight' : 'nine'}.`, es: `A las nueve, ${S} estaba en ${w.simon === 'kitchen' ? 'la cocina' : 'su camarote'}. La música paró a las ${w.music === 'early' ? 'ocho' : 'nueve'} y media.` }),
  } satisfies Case as Case;
})();

/* ---------- 3. The lost key ---------- */
const key = (() => {
  const who = ['Y1', 'Y2', 'Z2'] as const, vars = { key: ['Y1', 'Y2', 'Z2'], gave: ['yes', 'no'], ...EACH(who) }, is = about(vars);
  const lines: Line[] = [
    {
      id: 'p1', kind: 'say', by: 'Y1', ask: ['Who had the key?', '¿Quién tenía la llave?'], quote: [`${S} kept the key.`, `${S} se quedó con la llave.`],
      told: [
        ok(that('Y1', `${S} had kept the key`, `${S} se había quedado con la llave`), is({ key: 'Y2' })),
        no('person', that('Y1', 'he had kept the key', 'él se había quedado con la llave'), is({ key: 'Y1' })),
        no('person', that('Y2', `${P} had kept the key`, `${P} se había quedado con la llave`), is({ key: 'Y1' })),
        no('tense', that('Y1', `${S} would keep the key`, `${S} se quedaría con la llave`)),
      ],
    },
    {
      id: 's1', kind: 'say', by: 'Y2', ask: ['What did you do with the key?', '¿Qué hiciste con la llave?'], quote: [`I gave the key to ${H} at nine.`, `Le di la llave a ${H} a las nueve.`],
      told: [
        ok(that('Y2', `he had given the key to ${H} at nine`, `él le había dado la llave a ${H} a las nueve`), is({ gave: 'yes' })),
        no('person', that('Y2', `${H} had given him the key at nine`, `${H} le había dado la llave a él a las nueve`), is({ key: 'Y2' })),
        no('person', that('Z2', `${S} had given the key to ${P} at nine`, `${S} le había dado la llave a ${P} a las nueve`), is({ key: 'Y1' })),
        no('tense', that('Y2', `he would give the key to ${H} at nine`, `él le daría la llave a ${H} a las nueve`)),
      ],
    },
    {
      id: 'h1', kind: 'say', by: 'Z2', ask: ['Did you have the key?', '¿Tuviste tú la llave?'], quote: ['I never had the key.', 'Yo nunca tuve la llave.'],
      told: [
        ok(that('Z2', 'he had never had the key', 'él nunca había tenido la llave'), not(is({ key: 'Z2' }))),
        no('person', that('Z2', `${S} had never had the key`, `${S} nunca había tenido la llave`), all(not(is({ key: 'Y2' })), is({ gave: 'no' }))),
        no('person', that('Y2', `${H} had never had the key`, `${H} nunca había tenido la llave`), not(is({ key: 'Z2' }))),
        no('word', that('Z2', 'he had always had the key', 'él siempre había tenido la llave'), is({ key: 'Z2', gave: 'no' })),
      ],
    },
    {
      id: 'ts', kind: 'tape', by: 'Y2', to: 'Z2', after: who, ask: [`Ten o’clock: ${S} to ${H}`, `Las diez: ${S} a ${H}`], quote: ['Do you have the key?', '¿Tienes la llave?'],
      told: [
        ok({ k: 'if', by: 'Y2', to: 'Z2', clause: ['he had the key', 'tenía la llave'] }, all(not(is({ key: 'Y2' })), is({ gave: 'no' }))),
        no('person', { k: 'if', by: 'Z2', to: 'Y2', clause: ['he had the key', 'tenía la llave'] }, not(is({ key: 'Z2' }))),
        no('tense', { k: 'if', by: 'Y2', to: 'Z2', clause: ['he had had the key', 'había tenido la llave'] }),
        no('verb', { k: 'that', by: 'Y2', to: 'Z2', clause: [`${P} had the key`, `${P} tenía la llave`] }, is({ key: 'Y1' })),
      ],
    },
    {
      id: 'th', kind: 'tape', by: 'Z2', to: 'Y1', after: who, ask: [`Ten o’clock: ${H} to ${P}`, `Las diez: ${H} a ${P}`], quote: ['Where is the key?', '¿Dónde está la llave?'],
      told: [
        ok({ k: 'wh', by: 'Z2', to: 'Y1', clause: ['where the key was', 'dónde estaba la llave'], turned: 'where was the key' }, not(is({ key: 'Z2' }))),
        no('person', { k: 'wh', by: 'Y1', to: 'Z2', clause: ['where the key was', 'dónde estaba la llave'], turned: 'where was the key' }, not(is({ key: 'Y1' }))),
        no('tense', { k: 'wh', by: 'Z2', to: 'Y1', clause: ['where the key had been', 'dónde había estado la llave'], turned: 'where had the key been' }),
        no('verb', { k: 'order', by: 'Z2', to: 'Y1', act: ['keep the key', 'se quedara con la llave'] }, is({ key: 'Y1' })),
      ],
    },
    {
      id: 'tp', kind: 'tape', by: 'Y1', to: 'Y2', after: who, ask: [`Ten o’clock: ${P} to ${S}`, `Las diez: ${P} a ${S}`], quote: [`Please don’t tell ${H}!`, `¡Por favor, no se lo digas a ${H}!`],
      told: [
        ok({ k: 'order', by: 'Y1', to: 'Y2', verb: 'asked', neg: true, act: [`tell ${H}`, `se lo dijera a ${H}`] }, null),
        no('person', { k: 'order', by: 'Y2', to: 'Y1', verb: 'asked', neg: true, act: [`tell ${H}`, `se lo dijera a ${H}`] }),
        no('verb', { k: 'if', by: 'Y1', to: 'Y2', clause: [`he had told ${H}`, `se lo había dicho a ${H}`] }),
        no('word', { k: 'order', by: 'Y1', to: 'Y2', verb: 'asked', act: [`tell ${H}`, `se lo dijera a ${H}`] }),
      ],
    },
  ];
  return {
    id: 'key', level: 'medium', who, vars, base: [not(is({ gave: 'yes', key: ['Y1', 'Y2'] }))], labels: ['honest', 'liar'], lines, known: ['key-one', 'key-kept', 'any-liars', 'tapes', 'ask-rule'],
    tell: (w) => ({ en: `${nameOf(w.key as Who)} had the key, and ${S} ${w.gave === 'yes' ? 'gave it to' : 'didn’t give it to'} ${w.key === 'Z2' ? 'him' : H}.`, es: `${nameOf(w.key as Who)} tenía la llave y ${S} ${w.gave === 'yes' ? 'se la dio' : 'no se la dio'}${w.key === 'Z2' ? '' : ` a ${H}`}.` }),
  } satisfies Case as Case;
})();

/* ---------- 4. The open valve ---------- */
const valve = (() => {
  const who = ['Z1', 'X1', 'X2', 'Z2'] as const, vars = { when: ['ten', 'later', 'never'], by: ['Z1', 'X1', 'X2', 'Z2', 'nobody'], ...EACH(who) }, is = about(vars), open = not(is({ when: 'ten' }));
  const lines: Line[] = [
    {
      id: 't1', kind: 'say', by: 'Z1', ask: ['Did you close the valve?', '¿Cerraste la válvula?'], quote: ['I closed the valve at ten.', 'Cerré la válvula a las diez.'],
      told: [
        ok(that('Z1', 'he had closed the valve at ten', 'él había cerrado la válvula a las diez'), is({ when: 'ten', by: 'Z1' })),
        no('person', that('Z1', `${C} had closed the valve at ten`, `${C} había cerrado la válvula a las diez`), is({ when: 'ten', by: 'X1' })),
        no('tense', that('Z1', 'he would close the valve at ten', 'él cerraría la válvula a las diez')),
        no('word', that('Z1', 'he had opened the valve at ten', 'él había abierto la válvula a las diez'), open),
      ],
    },
    {
      id: 'c1', kind: 'say', by: 'X1', ask: ['Was the valve open or closed?', '¿La válvula estaba abierta o cerrada?'], quote: ['The valve was open at half past ten.', 'La válvula estaba abierta a las diez y media.'],
      told: [
        ok(that('X1', 'the valve had been open at half past ten', 'la válvula había estado abierta a las diez y media'), open),
        no('tense', that('X1', 'the valve would be open at half past ten', 'la válvula estaría abierta a las diez y media')),
        no('person', that('Z1', 'the valve had been open at half past ten', 'la válvula había estado abierta a las diez y media'), open),
        no('word', that('X1', 'the valve had been closed at half past ten', 'la válvula había estado cerrada a las diez y media'), is({ when: 'ten' })),
      ],
    },
    {
      id: 'j1', kind: 'say', by: 'X2', ask: ['Who closed the valve?', '¿Quién cerró la válvula?'], quote: [`${H} closed the valve.`, `${H} cerró la válvula.`],
      told: [
        ok(that('X2', `${H} had closed the valve`, `${H} había cerrado la válvula`), is({ by: 'Z2' })),
        no('person', that('X2', 'she had closed the valve', 'ella había cerrado la válvula'), is({ by: 'X2' })),
        no('person', that('Z2', `${J} had closed the valve`, `${J} había cerrado la válvula`), is({ by: 'X2' })),
        no('tense', that('X2', `${H} would close the valve`, `${H} cerraría la válvula`)),
      ],
    },
    {
      id: 'h1', kind: 'say', by: 'Z2', ask: ['Did you touch the valve?', '¿Tocaste la válvula?'], quote: ['I never touched the valve.', 'Yo nunca toqué la válvula.'],
      told: [
        ok(that('Z2', 'he had never touched the valve', 'él nunca había tocado la válvula'), not(is({ by: 'Z2' }))),
        no('person', that('Z2', `${J} had never touched the valve`, `${J} nunca había tocado la válvula`), not(is({ by: 'X2' }))),
        no('tense', that('Z2', 'he would never touch the valve', 'él nunca tocaría la válvula')),
        no('person', that('X2', `${H} had never touched the valve`, `${H} nunca había tocado la válvula`), not(is({ by: 'Z2' }))),
      ],
    },
    {
      id: 'tt', kind: 'tape', by: 'Z1', to: 'Z2', after: ['Z1'], ask: [`Quarter past ten: ${T} to ${H}`, `Las diez y cuarto: ${T} a ${H}`], quote: ['Close the valve!', '¡Cierra la válvula!'],
      told: [
        ok({ k: 'order', by: 'Z1', to: 'Z2', act: ['close the valve', 'cerrara la válvula'] }, open),
        no('verb', { k: 'that', by: 'Z1', to: 'Z2', clause: ['the valve was closed', 'la válvula estaba cerrada'] }, is({ when: 'ten' })),
        no('person', { k: 'order', by: 'Z2', to: 'Z1', act: ['close the valve', 'cerrara la válvula'] }, open),
        no('word', { k: 'order', by: 'Z1', to: 'Z2', neg: true, act: ['close the valve', 'cerrara la válvula'] }, open),
      ],
    },
    {
      id: 'th', kind: 'tape', by: 'Z2', to: 'X2', after: ['Z2'], ask: [`Eleven o’clock: ${H} to ${J}`, `Las once: ${H} a ${J}`], quote: ['Did you close the valve?', '¿Cerraste la válvula?'],
      told: [
        ok({ k: 'if', by: 'Z2', to: 'X2', clause: ['she had closed the valve', 'ella había cerrado la válvula'] }, not(is({ by: 'Z2' }))),
        no('verb', { k: 'order', by: 'Z2', to: 'X2', verb: 'asked', act: ['close the valve', 'cerrara la válvula'] }, open),
        no('person', { k: 'if', by: 'X2', to: 'Z2', clause: ['he had closed the valve', 'él había cerrado la válvula'] }, not(is({ by: 'X2' }))),
        no('tense', { k: 'if', by: 'Z2', to: 'X2', clause: ['she would close the valve', 'ella cerraría la válvula'] }, open),
      ],
    },
    {
      id: 'tj', kind: 'tape', by: 'X2', to: 'X1', after: ['X2'], ask: [`Midnight: ${J} to ${C}`, `Medianoche: ${J} a ${C}`], quote: ['What is that noise?', '¿Qué es ese ruido?'],
      told: [
        ok({ k: 'wh', by: 'X2', to: 'X1', clause: ['what that noise was', 'qué era ese ruido'], turned: 'what was that noise' }, null),
        no('person', { k: 'wh', by: 'X1', to: 'X2', clause: ['what that noise was', 'qué era ese ruido'], turned: 'what was that noise' }),
        no('tense', { k: 'wh', by: 'X2', to: 'X1', clause: ['what that noise had been', 'qué había sido ese ruido'], turned: 'what had that noise been' }),
        no('verb', { k: 'order', by: 'X2', to: 'X1', neg: true, act: ['make that noise', 'hiciera ese ruido'] }),
      ],
    },
  ];
  return {
    id: 'valve', level: 'medium', who, vars, base: [(w) => (w.when === 'never') === (w.by === 'nobody')], labels: ['honest', 'liar'], lines, known: ['valve-once', 'any-liars', 'tapes', 'ask-rule', 'order-rule'],
    tell: (w) => (w.by === 'nobody' ? { en: 'Nobody closed the valve that night.', es: 'Nadie cerró la válvula esa noche.' } : { en: `${nameOf(w.by as Who)} closed the valve ${w.when === 'ten' ? 'at ten' : 'after half past ten'}.`, es: `${nameOf(w.by as Who)} cerró la válvula ${w.when === 'ten' ? 'a las diez' : 'después de las diez y media'}.` }),
  } satisfies Case as Case;
})();

/* ---------- 5. The captain's compass ---------- */
const compass = (() => {
  const who = ['Y1', 'Y2', 'X1', 'Z2'] as const, vars = { taker: ['Y1', 'Y2', 'X1', 'Z2'], day: ['before', 'same'], ...EACH(who) }, is = about(vars);
  const lines: Line[] = [
    {
      id: 'p1', kind: 'say', by: 'Y1', ask: ['Did you take the compass?', '¿Te llevaste la brújula?'], quote: ['I didn’t take the compass.', 'Yo no me llevé la brújula.'],
      told: [
        ok({ k: 'own', by: 'Y1', verb: 'denied', ing: 'taking the compass', act: 'take the compass', clause: ['he had taken the compass', 'haberse llevado la brújula'] }, not(is({ taker: 'Y1' }))),
        no('verb', { k: 'own', by: 'Y1', verb: 'admitted', ing: 'taking the compass', act: 'take the compass', clause: ['he had taken the compass', 'haberse llevado la brújula'] }, is({ taker: 'Y1' })),
        no('person', { k: 'own', by: 'Y2', verb: 'denied', ing: 'taking the compass', act: 'take the compass', clause: ['he had taken the compass', 'haberse llevado la brújula'] }, not(is({ taker: 'Y2' }))),
        no('tense', { k: 'offer', by: 'Y1', verb: 'promised', act: ['take the compass', 'llevarse la brújula'], ing: 'taking the compass' }),
      ],
    },
    {
      id: 's1', kind: 'say', by: 'Y2', ask: ['What do you know about the compass?', '¿Qué sabes de la brújula?'], quote: ['All right. I took the compass yesterday.', 'Está bien. Me llevé la brújula ayer.'],
      told: [
        ok({ k: 'own', by: 'Y2', verb: 'admitted', ing: 'taking the compass the day before', act: 'take the compass the day before', clause: ['he had taken the compass the day before', 'haberse llevado la brújula el día anterior'] }, is({ taker: 'Y2', day: 'before' })),
        no('time', { k: 'own', by: 'Y2', verb: 'admitted', ing: 'taking the compass yesterday', act: 'take the compass yesterday', clause: ['he had taken the compass yesterday', 'haberse llevado la brújula ayer'] }, is({ taker: 'Y2' })),
        no('person', that('Y2', `${P} had taken the compass the day before`, `${P} se había llevado la brújula el día anterior`), is({ taker: 'Y1', day: 'before' })),
        no('verb', { k: 'own', by: 'Y2', verb: 'denied', ing: 'taking the compass the day before', act: 'take the compass the day before', clause: ['he had taken the compass the day before', 'haberse llevado la brújula el día anterior'] }, not(is({ taker: 'Y2', day: 'before' }))),
      ],
    },
    {
      id: 'c1', kind: 'say', by: 'X1', ask: ['When did you last see the compass?', '¿Cuándo viste la brújula por última vez?'], quote: ['The compass was here this morning.', 'La brújula estaba aquí esta mañana.'],
      told: [
        ok(that('X1', 'the compass had been at the dock that morning', 'la brújula había estado en el muelle esa mañana'), is({ day: 'same' })),
        no('place', that('X1', 'the compass had been here that morning', 'la brújula había estado aquí esa mañana')),
        no('time', that('X1', 'the compass had been at the dock this morning', 'la brújula había estado en el muelle esta mañana')),
        no('tense', that('X1', 'the compass would be at the dock the next morning', 'la brújula estaría en el muelle a la mañana siguiente')),
      ],
    },
    {
      id: 'h1', kind: 'say', by: 'Z2', ask: ['Did you see a box?', '¿Viste alguna caja?'], quote: [`${P} left here with a box this morning.`, `${P} salió de aquí con una caja esta mañana.`],
      told: [
        ok(that('Z2', `${P} had left the dock with a box that morning`, `${P} había salido del muelle con una caja esa mañana`), is({ taker: 'Y1', day: 'same' })),
        no('time', that('Z2', `${P} had left the dock with a box this morning`, `${P} había salido del muelle con una caja esta mañana`)),
        no('person', that('Y1', `${H} had left the dock with a box that morning`, `${H} había salido del muelle con una caja esa mañana`), is({ taker: 'Z2', day: 'same' })),
        no('place', that('Z2', `${P} had left here with a box that morning`, `${P} había salido de aquí con una caja esa mañana`)),
      ],
    },
    {
      id: 'tc', kind: 'tape', by: 'X1', to: 'Z2', after: ['X1'], ask: [`Friday, six in the morning: ${C} to ${H}`, `Viernes, seis de la mañana: ${C} a ${H}`], quote: ['Don’t touch the compass! The glass is broken.', '¡No toques la brújula! El vidrio está roto.'],
      told: [
        ok({ k: 'warn', by: 'X1', to: 'Z2', act: ['touch the compass', 'tocara la brújula'] }, is({ day: 'same' })),
        no('person', { k: 'warn', by: 'Z2', to: 'X1', act: ['touch the compass', 'tocara la brújula'] }, is({ day: 'same' })),
        no('verb', { k: 'own', by: 'X1', verb: 'denied', ing: 'touching the compass', act: 'touch the compass', clause: ['she had touched the compass', 'haber tocado la brújula'] }, not(is({ taker: 'X1' }))),
        no('verb', that('X1', 'somebody had taken the compass', 'alguien se había llevado la brújula', 'Z2'), is({ day: 'before' })),
      ],
    },
    {
      id: 'ts', kind: 'tape', by: 'Y2', to: 'Y1', after: ['Y1', 'Y2'], ask: [`Friday, seven in the morning: ${S} to ${P}`, `Viernes, siete de la mañana: ${S} a ${P}`], quote: ['I’ll carry that box for you.', 'Yo te llevo esa caja.'],
      told: [
        ok({ k: 'offer', by: 'Y2', verb: 'offered', act: [`carry the box for ${P}`, `llevarle la caja a ${P}`], ing: `carrying the box for ${P}` }, is({ taker: 'Y1' })),
        no('person', { k: 'offer', by: 'Y1', verb: 'offered', act: [`carry the box for ${S}`, `llevarle la caja a ${S}`], ing: `carrying the box for ${S}` }, is({ taker: 'Y2' })),
        no('verb', { k: 'order', by: 'Y2', to: 'Y1', verb: 'asked', act: ['carry the box for him', 'le llevara la caja'] }, is({ taker: 'Y2' })),
        no('verb', { k: 'own', by: 'Y2', verb: 'denied', ing: `carrying the box for ${P}`, act: `carry the box for ${P}`, clause: [`he had carried the box for ${P}`, `haberle llevado la caja a ${P}`] }),
      ],
    },
    {
      id: 'th', kind: 'tape', by: 'Z2', to: 'Y2', after: ['Z2'], ask: [`Friday, eight in the morning: ${H} to ${S}`, `Viernes, ocho de la mañana: ${H} a ${S}`], quote: ['Are you coming back tomorrow?', '¿Vas a volver mañana?'],
      told: [
        ok({ k: 'if', by: 'Z2', to: 'Y2', clause: ['he was coming back the next day', 'iba a volver al día siguiente'] }, null),
        no('time', { k: 'if', by: 'Z2', to: 'Y2', clause: ['he was coming back tomorrow', 'iba a volver mañana'] }),
        no('verb', { k: 'order', by: 'Z2', to: 'Y2', act: ['come back the next day', 'volviera al día siguiente'] }),
        no('person', { k: 'if', by: 'Y2', to: 'Z2', clause: ['he was coming back the next day', 'iba a volver al día siguiente'] }),
      ],
    },
  ];
  return {
    id: 'compass', level: 'hard', who, vars, base: [], labels: ['honest', 'liar'], lines, known: ['friday-dock', 'today-room', 'box', 'any-liars', 'tapes', 'warn-rule'],
    tell: (w) => ({ en: `${nameOf(w.taker as Who)} took the compass on ${w.day === 'same' ? 'Friday' : 'Thursday'}.`, es: `${nameOf(w.taker as Who)} se llevó la brújula el ${w.day === 'same' ? 'viernes' : 'jueves'}.` }),
  } satisfies Case as Case;
})();

/* ---------- 6. The slow watch ---------- */
const watch = (() => {
  const who = ['Y1', 'X2', 'Z1', 'Z2'] as const, vars = { untied: ['Y1', 'X2', 'Z1', 'Z2'], left: [9, 10, 11], liar: [...who], slow: [...who] } as const, is = about(vars);
  const lines: Line[] = [
    {
      id: 'p1', kind: 'say', by: 'Y1', ask: ['Who untied the boat?', '¿Quién desató el bote?'], quote: [`${J} untied the boat.`, `${J} desató el bote.`],
      told: [
        ok(that('Y1', `${J} had untied the boat`, `${J} había desatado el bote`), is({ untied: 'X2' })),
        no('verb', { k: 'own', by: 'Y1', verb: 'admitted', ing: 'untying the boat', act: 'untie the boat', clause: ['he had untied the boat', 'haber desatado el bote'] }, is({ untied: 'Y1' })),
        no('person', that('X2', `${P} had untied the boat`, `${P} había desatado el bote`), is({ untied: 'Y1' })),
        no('tense', that('Y1', `${J} would untie the boat`, `${J} desataría el bote`)),
      ],
    },
    {
      id: 'j1', kind: 'say', by: 'X2', ask: ['Did you untie the boat?', '¿Desataste tú el bote?'], quote: ['I didn’t untie the boat.', 'Yo no desaté el bote.'],
      told: [
        ok({ k: 'own', by: 'X2', verb: 'denied', ing: 'untying the boat', act: 'untie the boat', clause: ['she had untied the boat', 'haber desatado el bote'] }, not(is({ untied: 'X2' }))),
        no('verb', { k: 'own', by: 'X2', verb: 'admitted', ing: 'untying the boat', act: 'untie the boat', clause: ['she had untied the boat', 'haber desatado el bote'] }, is({ untied: 'X2' })),
        no('person', { k: 'own', by: 'Y1', verb: 'denied', ing: 'untying the boat', act: 'untie the boat', clause: ['he had untied the boat', 'haber desatado el bote'] }, not(is({ untied: 'Y1' }))),
        no('verb', { k: 'offer', by: 'X2', verb: 'offered', act: ['untie the boat', 'desatar el bote'], ing: 'untying the boat' }),
      ],
    },
    {
      id: 't1', kind: 'say', by: 'Z1', ask: ['When did the boat leave?', '¿Cuándo se fue el bote?'], quote: ['The boat left at nine.', 'El bote se fue a las nueve.'],
      told: [
        ok(that('Z1', 'the boat had left at nine', 'el bote se había ido a las nueve'), is({ left: 9 }), is({ left: 10 })),
        no('tense', that('Z1', 'the boat would leave at nine', 'el bote se iría a las nueve')),
        no('person', that('Z2', 'the boat had left at nine', 'el bote se había ido a las nueve'), is({ left: 9 }), is({ left: 10 })),
        no('word', that('Z1', 'the boat had arrived at nine', 'el bote había llegado a las nueve')),
      ],
    },
    {
      id: 'h1', kind: 'say', by: 'Z2', ask: ['What did you hear?', '¿Qué oíste?'], quote: ['The boat left when the bell rang.', 'El bote se fue cuando sonó la campana.'],
      told: [
        ok(that('Z2', 'the boat had left when the bell rang', 'el bote se había ido cuando sonó la campana'), is({ left: 10 })),
        no('tense', that('Z2', 'the boat would leave when the bell rang', 'el bote se iría cuando sonara la campana')),
        no('time', that('Z2', 'the boat had left before the bell rang', 'el bote se había ido antes de que sonara la campana'), is({ left: 9 })),
        no('person', that('Z1', 'the boat had left when the bell rang', 'el bote se había ido cuando sonó la campana'), is({ left: 10 })),
      ],
    },
    {
      id: 'j2', kind: 'say', by: 'X2', after: ['X2'], ask: ['When did you last see the boat?', '¿Cuándo viste el bote por última vez?'], quote: ['The boat was still here at half past nine.', 'El bote todavía estaba aquí a las nueve y media.'],
      told: [
        ok(that('X2', 'the boat had still been at the dock at half past nine', 'el bote todavía había estado en el muelle a las nueve y media'), is({ left: [10, 11] }), is({ left: 11 })),
        no('place', that('X2', 'the boat had still been here at half past nine', 'el bote todavía había estado aquí a las nueve y media')),
        no('tense', that('X2', 'the boat would still be at the dock at half past nine', 'el bote todavía estaría en el muelle a las nueve y media')),
        no('person', that('Y1', 'the boat had still been at the dock at half past nine', 'el bote todavía había estado en el muelle a las nueve y media'), is({ left: [10, 11] }), is({ left: 11 })),
      ],
    },
    {
      id: 'tj', kind: 'tape', by: 'X2', to: 'Z1', after: ['X2'], ask: [`Thursday, at the bell: ${J} to ${T}`, `Jueves, al sonar la campana: ${J} a ${T}`], quote: ['Who untied the boat?', '¿Quién desató el bote?'],
      told: [
        ok({ k: 'wh', by: 'X2', to: 'Z1', clause: ['who had untied the boat', 'quién había desatado el bote'] }, not(is({ untied: 'X2' }))),
        no('verb', { k: 'if', by: 'X2', to: 'Z1', clause: ['he had untied the boat', 'él había desatado el bote'] }, not(is({ untied: 'X2' }))),
        no('person', { k: 'wh', by: 'Z1', to: 'X2', clause: ['who had untied the boat', 'quién había desatado el bote'] }, not(is({ untied: 'Z1' }))),
        no('verb', that('X2', 'she had untied the boat', 'ella había desatado el bote', 'Z1'), is({ untied: 'X2' })),
      ],
    },
    {
      id: 'tt', kind: 'tape', by: 'Z1', to: 'Y1', after: ['Y1'], ask: [`Thursday, before dinner: ${T} to ${P}`, `Jueves, antes de la cena: ${T} a ${P}`], quote: ['Don’t pull that rope!', '¡No tires de esa cuerda!'],
      told: [
        ok({ k: 'warn', by: 'Z1', to: 'Y1', act: ['pull that rope', 'tirara de esa cuerda'] }, null),
        no('person', { k: 'warn', by: 'Y1', to: 'Z1', act: ['pull that rope', 'tirara de esa cuerda'] }),
        no('verb', { k: 'order', by: 'Z1', to: 'Y1', act: ['pull that rope', 'tirara de esa cuerda'] }),
        no('verb', { k: 'offer', by: 'Z1', verb: 'offered', act: ['pull that rope', 'tirar de esa cuerda'], ing: 'pulling that rope' }),
      ],
    },
    {
      id: 't2', kind: 'say', by: 'Z1', after: ['Z1'], ask: ['How do you know the time?', '¿Cómo sabes la hora?'], quote: ['I looked at my watch.', 'Miré mi reloj.'],
      told: [
        ok(that('Z1', 'he had looked at his watch', 'él había mirado su reloj'), null),
        no('person', that('Z1', `${H} had looked at his watch`, `${H} había mirado su reloj`)),
        no('tense', that('Z1', 'he would look at his watch', 'él miraría su reloj')),
      ],
    },
  ];
  return {
    id: 'watch', level: 'hard', who, vars, base: [(w) => w.liar !== w.slow], labels: ['honest', 'liar', 'slow'], lines, known: ['boat-thursday', 'watch-liar', 'watch-hour', 'bell-ten', 'friday-dock', 'today-room', 'tapes', 'ask-rule'],
    tell: (w) => ({ en: `${nameOf(w.untied as Who)} untied the boat, and it left at ${{ 9: 'nine', 10: 'ten', 11: 'eleven' }[w.left as 9]}.`, es: `${nameOf(w.untied as Who)} desató el bote, que se fue a las ${{ 9: 'nueve', 10: 'diez', 11: 'once' }[w.left as 9]}.` }),
  } satisfies Case as Case;
})();

export const CASES: readonly Case[] = [bell, cake, key, valve, compass, watch];
export const caseOf = (id: string): Case => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown case ${id}`);
  return c;
};
export const casesOf = (level: TestimonyLevel) => CASES.filter((c) => c.level === level).map((c) => c.id);
export const lineOf = (c: Case, id: string): Line => c.lines.find((l) => l.id === id)!;
/** What the world says about a witness. */
export function labelIn(w: Readonly<Record<string, string | number>>, who: Who): Label {
  if (w.liar !== undefined) return w.liar === who ? 'liar' : w.slow === who ? 'slow' : 'honest';
  return w[`is:${who}`] as Label;
}
