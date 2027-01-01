/* Everything The Records Room says: the cases, what everybody knows, why two records clash, hints, endings and the notebook. */
import type { Line } from '../../sentences';
import type { World } from '../worlds';
import { caseOf, lineOf, type Twist } from './cases';
import { nameOf, type Label, type Who } from './people';
import { caseRules, type Claim } from './solver';
import type { Hint } from './session';
import { broken, forms, type Broken, type Report } from './text';

const L = (en: string, es: string): Line => ({ en, es });
const C = nameOf('X1'), J = nameOf('X2'), P = nameOf('Y1'), S = nameOf('Y2'), T = nameOf('Z1'), H = nameOf('Z2');

export interface Story { title: Line; story: Line; goal: Line; known: Record<string, Line>; won: Line; /** What everybody is told at the end. */ truth: Line }
const KNOWN: Record<string, Line> = {
  'one-bell': L('One of these three people rang the bell.', 'Una de estas tres personas tocó la campana.'),
  'one-liar-3': L('Exactly one of them is lying. The other two are telling the truth.', 'Exactamente una de ellas miente. Las otras dos dicen la verdad.'),
  'not-in-bed': L('The bell rang at eleven, so the person who rang it wasn’t in bed.', 'La campana sonó a las once, así que quien la tocó no estaba en la cama.'),
  'cake-nine': L('Somebody ate the cake in the kitchen at nine. That person was alone there.', 'Alguien se comió el pastel en la cocina a las nueve. Esa persona estaba sola allí.'),
  'one-liar-4': L('Exactly one of the four is lying.', 'Exactamente una de las cuatro personas miente.'),
  'simon-cooked': L(`${S} cooked dinner. When he left the kitchen, he didn’t go back.`, `${S} hizo la cena. Cuando salió de la cocina, no volvió.`),
  'key-one': L('One of these three people had the key all night, from nine to midnight.', 'Una de estas tres personas tuvo la llave toda la noche, de nueve a doce.'),
  'key-kept': L('The person who had it at nine never gave it to anybody else.', 'Quien la tenía a las nueve no se la dio a nadie más.'),
  'any-liars': L('We don’t know how many of them are lying. A liar never says anything true.', 'No sabemos cuántos mienten. Quien miente nunca dice nada que sea verdad.'),
  tapes: L('The speaking tubes recorded them that night. They didn’t know it, so the recordings are always true.', 'Los tubos los grabaron esa noche. Ellos no lo sabían, así que las grabaciones siempre son verdad.'),
  'ask-rule': L('In a recording, nobody asks a question if they already know the answer.', 'En una grabación, nadie pregunta algo si ya sabe la respuesta.'),
  'order-rule': L('In a recording, nobody gives an order if the job is already done.', 'En una grabación, nadie da una orden si el trabajo ya está hecho.'),
  'valve-once': L('The valve was open all evening. If somebody closed it, nobody opened it again.', 'La válvula estuvo abierta toda la tarde. Si alguien la cerró, nadie la volvió a abrir.'),
  'friday-dock': L('The witnesses spoke last Friday, at the dock.', 'Los testigos hablaron el viernes pasado, en el muelle.'),
  'today-room': L('You are writing the file today, Monday, in the Records Room.', 'Tú escribes el expediente hoy, lunes, en la sala de archivos.'),
  box: L('Somebody took the compass from the dock in a box, on Thursday or on Friday.', 'Alguien se llevó la brújula del muelle en una caja, el jueves o el viernes.'),
  'warn-rule': L('In a recording, nobody warns people about something that isn’t there any more.', 'En una grabación, nadie advierte sobre algo que ya no está.'),
  'boat-thursday': L('Somebody untied the boat on Thursday night, and it left the dock at nine, at ten or at eleven.', 'Alguien desató el bote el jueves por la noche, y el bote se fue del muelle a las nueve, a las diez o a las once.'),
  'watch-liar': L('Exactly one of the four is lying. Another one has a slow watch.', 'Exactamente una de las cuatro personas miente. Otra tiene un reloj atrasado.'),
  'watch-hour': L('The slow watch is one hour behind: when it says nine, it is really ten. That person isn’t lying. Only the hour is wrong.', 'El reloj atrasado va una hora por detrás: cuando marca las nueve, en realidad son las diez. Esa persona no miente. Solo la hora está mal.'),
  'bell-ten': L('The bell rings at ten every night.', 'La campana suena a las diez todas las noches.'),
};
const knownOf = (id: string) => Object.fromEntries(caseOf(id).known.map((k) => [k, KNOWN[k]]));
const STORIES: Record<string, Omit<Story, 'known'>> = {
  bell: {
    title: L('The Midnight Joke', 'La broma de medianoche'),
    story: L('Last night the big bell rang at eleven and the whole city jumped out of bed. There was no danger at all.', 'Anoche la campana grande sonó a las once y toda la ciudad saltó de la cama. No había ningún peligro.'),
    goal: L('Find out who is lying.', 'Averigua quién miente.'),
    won: L(`“It was a joke,” ${P} said. “A very loud joke.”`, `«Era una broma», dijo ${P}. «Una broma muy ruidosa».`),
    truth: L(`${P} rang the bell. His bed was empty because he was upstairs, laughing.`, `${P} tocó la campana. Su cama estaba vacía porque él estaba arriba, riéndose.`),
  },
  cake: {
    title: L('The Captain’s Cake', 'El pastel del capitán'),
    story: L('The cook made a cake for the captain’s birthday. This morning there was only a plate and a lot of crumbs.', 'La cocina preparó un pastel para el cumpleaños del capitán. Esta mañana solo había un plato y un montón de migas.'),
    goal: L('Find out who is lying.', 'Averigua quién miente.'),
    won: L(`“I only wanted one slice,” ${J} said. “Then I wanted another one.”`, `«Solo quería una porción», dijo ${J}. «Después quise otra».`),
    truth: L(`${S} was in his cabin. ${J} ate the cake, and she is baking a new one right now.`, `${S} estaba en su camarote. ${J} se comió el pastel, y ahora mismo está horneando otro.`),
  },
  key: {
    title: L('The Lost Key', 'La llave perdida'),
    story: L('The key of the Records Room disappeared last night. This morning it was back on its hook, with a red ribbon.', 'La llave de la sala de archivos desapareció anoche. Esta mañana estaba otra vez en su gancho, con una cinta roja.'),
    goal: L('Find out who is lying and who isn’t.', 'Averigua quién miente y quién no.'),
    won: L(`“I lost it, and I was ashamed,” ${S} said. “I found it,” ${P} said, “and it was a good surprise.”`, `«La perdí y me dio vergüenza», dijo ${S}. «Yo la encontré», dijo ${P}, «y era una buena sorpresa».`),
    truth: L(`${P} had the key. ${S} never gave it to ${H}.`, `${P} tenía la llave. ${S} nunca se la dio a ${H}.`),
  },
  valve: {
    title: L('Wet Feet', 'Los pies mojados'),
    story: L('This morning there was water in the corridor of the Records Room. Somebody forgot the big valve in the tunnel.', 'Esta mañana había agua en el pasillo de la sala de archivos. Alguien se olvidó de la válvula grande del túnel.'),
    goal: L('Find out who is lying and who isn’t.', 'Averigua quién miente y quién no.'),
    won: L(`“I thought ${H} closed it,” ${T} said. “I thought so too,” ${J} said. ${H} is still drying his boots.`, `«Pensé que la había cerrado ${H}», dijo ${T}. «Yo también», dijo ${J}. ${H} todavía está secando sus botas.`),
    truth: L('Nobody closed the valve that night.', 'Nadie cerró la válvula esa noche.'),
  },
  compass: {
    title: L('The Captain’s Compass', 'La brújula del capitán'),
    story: L('The captain’s old compass disappeared from the dock last week, and the captain wants to know the truth.', 'La vieja brújula del capitán desapareció del muelle la semana pasada, y el capitán quiere saber la verdad.'),
    goal: L('Find out who is lying and who isn’t.', 'Averigua quién miente y quién no.'),
    won: L(`“I took it to the watchmaker, to change the glass,” ${P} said. “I lied to protect him,” ${S} said.`, `«La llevé al relojero, para cambiarle el vidrio», dijo ${P}. «Yo mentí para protegerlo», dijo ${S}.`),
    truth: L(`${P} took the compass on Friday. It is back now, and the glass is new.`, `${P} se llevó la brújula el viernes. Ya está de vuelta, y el vidrio es nuevo.`),
  },
  watch: {
    title: L('The Slow Watch', 'El reloj atrasado'),
    story: L('On Thursday night the small boat left the dock, all alone. The next day it was found next to the lighthouse.', 'El jueves por la noche el bote pequeño salió del muelle, sin nadie. Al día siguiente apareció junto al faro.'),
    goal: L('Find out who is lying and who has the slow watch.', 'Averigua quién miente y quién tiene el reloj atrasado.'),
    won: L(`“I needed the rope,” ${P} said. ${T} is buying a new watch this afternoon.`, `«Necesitaba la cuerda», dijo ${P}. ${T} va a comprar un reloj nuevo esta tarde.`),
    truth: L(`${P} untied the boat, and it left at ten. When ${T} looked at his watch, it said nine.`, `${P} desató el bote, que se fue a las diez. Cuando ${T} miró su reloj, marcaba las nueve.`),
  },
};
export const storyOf = (id: string): Story => ({ ...STORIES[id], known: knownOf(id) });

/* ---------- records ---------- */
export const reportOf = (caseId: string, c: Claim): Report => lineOf(caseOf(caseId), c.line).told[c.told].report;
export const recordLine = (caseId: string, c: Claim): Line => { const all = forms(reportOf(caseId, c)); return all[c.form % all.length]; };
export const brokenLine = (caseId: string, c: Claim): Broken => broken(reportOf(caseId, c), c.slip!);
/** The good report of a line, in its first shape. */
export const rightLine = (caseId: string, id: string): Line => recordLine(caseId, { line: id, told: 0, form: 0 });
/** What a wrong record changed. It is only said once the record has done its damage. */
export const TWIST: Record<Twist, Line> = {
  person: L('Look at the person: who spoke, and about whom?', 'Mira la persona: ¿quién habló, y de quién?'),
  tense: L('Look at the time of the verb: was it before, at that moment or later?', 'Mira el tiempo del verbo: ¿era antes, en ese momento o después?'),
  time: L('Look at the time words. The witness spoke on another day.', 'Mira las palabras de tiempo. El testigo habló otro día.'),
  place: L('Look at the place. “Here” was the dock for the witness, and now it is the Records Room.', 'Mira el lugar. «Here» era el muelle para el testigo, y ahora es la sala de archivos.'),
  verb: L('Look at the verb: did they ask it, say it, order it or offer it?', 'Mira el verbo: ¿lo preguntó, lo dijo, lo ordenó o lo ofreció?'),
  word: L('Read the words again: one of them changes everything.', 'Lee otra vez las palabras: una de ellas lo cambia todo.'),
};
/** In the easy and medium cases "another day" is not the trouble: the hour or the order is. */
export const twistLine = (caseId: string, c: Claim): Line => { const k = caseOf(caseId), t = lineOf(k, c.line).told[c.told].twist ?? 'word'; return t === 'time' && !k.known.includes('friday-dock') ? L('Look at the time: before, after or when?', 'Mira el tiempo: ¿antes, después o cuándo?') : t === 'time' && /before the bell/.test(recordLine(caseId, c).en) ? L('Look at the time: before, after or when?', 'Mira el tiempo: ¿antes, después o cuándo?') : TWIST[t]; };

/* ---------- contradictions ---------- */
const WHY: Record<string, Record<string, Line>> = {
  bell: {
    'c1-p1': L(`The bell rang at eleven. ${P} couldn’t be in bed and ring it.`, `La campana sonó a las once. ${P} no podía estar en la cama y tocarla.`),
    'c1-p2': L(`${P} couldn’t sleep all night and ring the bell at eleven.`, `${P} no podía dormir toda la noche y tocar la campana a las once.`),
    'p1-t1': L(`If ${P} was in bed, his bed wasn’t empty.`, `Si ${P} estaba en la cama, su cama no estaba vacía.`),
    't1-p2': L(`If ${P} slept all night, his bed wasn’t empty.`, `Si ${P} durmió toda la noche, su cama no estaba vacía.`),
  },
  cake: {
    'j1-s1': L(`At nine, ${S} couldn’t be in the kitchen and in his cabin.`, `A las nueve, ${S} no podía estar en la cocina y en su camarote.`),
    'j1-s2': L('The person who was in the kitchen at nine ate the cake.', 'Quien estaba en la cocina a las nueve se comió el pastel.'),
    's1-j2': L(`The cake was in the kitchen, not in ${S}’s cabin.`, `El pastel estaba en la cocina, no en el camarote de ${S}.`),
    's2-j2': L('The person who was with the cake at nine ate it.', 'Quien estaba con el pastel a las nueve se lo comió.'),
  },
  key: {
    'p1-s1': L(`${S} couldn’t keep the key and give it away.`, `${S} no podía quedarse con la llave y también darla.`),
    's1-h1': L(`If ${S} gave the key to ${H}, ${H} had it.`, `Si ${S} le dio la llave a ${H}, ${H} la tuvo.`),
    'p1-ts': L(`If ${S} had the key, he didn’t need to ask about it.`, `Si ${S} tenía la llave, no necesitaba preguntar por ella.`),
    's1-ts': L(`If ${S} gave the key to ${H} at nine, he didn’t need to ask at ten.`, `Si ${S} le dio la llave a ${H} a las nueve, no necesitaba preguntar a las diez.`),
    's1-th': L(`If ${H} had the key, he knew where it was.`, `Si ${H} tenía la llave, sabía dónde estaba.`),
  },
  valve: {
    't1-c1': L('A valve that was closed at ten wasn’t open at half past ten.', 'Una válvula cerrada a las diez no estaba abierta a las diez y media.'),
    't1-j1': L('Only one person closed the valve.', 'Solo una persona cerró la válvula.'),
    't1-tt': L('Nobody orders a job that is already done. At a quarter past ten, the valve was still open.', 'Nadie ordena un trabajo que ya está hecho. A las diez y cuarto, la válvula seguía abierta.'),
    'j1-h1': L(`${H} couldn’t close the valve without touching it.`, `${H} no podía cerrar la válvula sin tocarla.`),
    'j1-th': L(`If ${H} closed the valve, he didn’t need to ask about it.`, `Si ${H} cerró la válvula, no necesitaba preguntar por ella.`),
  },
  compass: {
    'p1-h1': L('The compass left the dock in a box.', 'La brújula salió del muelle en una caja.'),
    'p1-ts': L(`The compass left the dock in a box, and ${P} had that box.`, `La brújula salió del muelle en una caja, y esa caja la tenía ${P}.`),
    's1-c1': L('If it was gone the day before, it wasn’t there that morning.', 'Si ya no estaba desde el día anterior, no estaba allí esa mañana.'),
    's1-h1': L('Only one person took the compass.', 'Solo una persona se llevó la brújula.'),
    's1-tc': L('Nobody warns people about something that isn’t there. On Friday morning, the compass was still at the dock.', 'Nadie advierte sobre algo que no está. El viernes por la mañana, la brújula todavía estaba en el muelle.'),
    's1-ts': L(`The box was in ${P}’s hands, not in ${S}’s.`, `La caja estaba en las manos de ${P}, no en las de ${S}.`),
  },
  watch: {
    'p1-j1': L(`${J} untied the boat or she didn’t.`, `${J} desató el bote o no lo desató.`),
    'p1-tj': L(`If ${J} untied the boat, she didn’t need to ask who did it.`, `Si ${J} desató el bote, no necesitaba preguntar quién lo hizo.`),
    't1-h1': L('The bell rings at ten, not at nine.', 'La campana suena a las diez, no a las nueve.'),
    't1-j2': L('A boat that left at nine wasn’t there at half past nine.', 'Un bote que se fue a las nueve no estaba allí a las nueve y media.'),
  },
};
/** Why these two cannot both be true. */
export function whyLine(caseId: string, a: string, b: string): Line {
  const w = WHY[caseId]; const got = w[`${a}-${b}`] ?? w[`${b}-${a}`];
  if (!got) throw new Error(`No reason for ${caseId} ${a}-${b}`);
  return got;
}
/** What follows from it. */
export function soLine(caseId: string, a: string, b: string): Line {
  const c = caseOf(caseId), x = lineOf(c, a), y = lineOf(c, b), tape = x.kind === 'tape' ? y : y.kind === 'tape' ? x : null;
  if (tape) return L(`The recording is true, so ${nameOf(tape.by)} is lying.`, `La grabación es verdad, así que ${nameOf(tape.by)} miente.`);
  // only the hour is against the other one: it may be the watch
  if (c.labels.includes('slow') && (x.told[0].late || y.told[0].late)) return L('One of them is lying, or one of them has the slow watch.', 'Una de las dos personas miente, o una tiene el reloj atrasado.');
  return L(`${nameOf(x.by)} or ${nameOf(y.by)} is lying.`, `${nameOf(x.by)} o ${nameOf(y.by)} miente.`);
}

/* ---------- labels, worlds and hints ---------- */
export const LABEL: Record<Label, Line> = { honest: L('told the truth', 'dijo la verdad'), liar: L('lied', 'mintió'), slow: L('has the slow watch', 'tiene el reloj atrasado') };
export const SHORT: Record<Label, Line> = { honest: L('Truth', 'Verdad'), liar: L('Lie', 'Mentira'), slow: L('Slow watch', 'Reloj atrasado') };
export const worldLabels = (caseId: string, w: World): { who: Who; label: Label }[] => { const v = caseRules(caseId).verdict(w); return caseOf(caseId).who.map((who) => ({ who, label: v[who] })); };
export const factLine = (caseId: string, w: World): Line => caseOf(caseId).tell(w);

const pairEn = (a: Who, b: Who) => `${nameOf(a)} or ${nameOf(b)}`;
export function hintLine(h: Hint): Line {
  switch (h.k) {
    case 'blank': return L(`Record ${h.entry + 1} is empty. Write down what you heard.`, `La ficha ${h.entry + 1} está vacía. Escribe lo que oíste.`);
    case 'check': return L('One record doesn’t say what the witness said. Listen again: it’s free.', 'Una ficha no dice lo que dijo el testigo. Escucha otra vez: es gratis.');
    case 'tie': return L('Two records can’t both be true. Touch them and tie them together.', 'Hay dos fichas que no pueden ser verdad a la vez. Tócalas y átalas.');
    case 'others': return L(`${pairEn(...h.pair)} is lying, and there is only one liar. Who can you trust now?`, `${nameOf(h.pair[0])} o ${nameOf(h.pair[1])} miente, y solo miente una persona. ¿En quién puedes confiar ahora?`);
    case 'call': return L('Somebody hasn’t told you enough yet. Call another tube.', 'Alguien no te ha contado lo suficiente. Llama por otro tubo.');
    case 'judge': return L('The file says enough. Mark every witness and seal it.', 'El expediente ya dice lo suficiente. Marca a cada testigo y séllalo.');
    case 'mark': return L('Look at the knots first: who is in them? Then check if each mark fits all the records.', 'Mira primero los nudos: ¿quién está en ellos? Después comprueba si cada marca encaja con todas las fichas.');
  }
}

/* ---------- the notebook ---------- */
export type Rule = 'said' | 'told' | 'back' | 'would' | 'whether' | 'wh' | 'order' | 'own' | 'warn' | 'offer' | 'then' | 'where';
export interface RuleText { shape: string; means: Line; example: Line }
export const RULES: Record<Rule, RuleText> = {
  said: { shape: 'said (that)…', means: L('“Say” goes with the words, not with the person.', '«Say» va con las palabras, no con la persona.'), example: L(`${C} said that ${P} had rung the bell.`, `${C} dijo que ${P} había tocado la campana.`) },
  told: { shape: 'told me (that)…', means: L('“Tell” always needs a person, with no “to”.', '«Tell» siempre necesita una persona, sin «to».'), example: L(`${C} told me that ${P} had rung the bell.`, `${C} me dijo que ${P} había tocado la campana.`) },
  back: { shape: 'was → had been', means: L('The verb takes one step back in time. In everyday English you can also hear “said he was in bed”: that isn’t a mistake.', 'El verbo da un paso atrás en el tiempo. En inglés de todos los días también se oye «said he was in bed»: no es un error.'), example: L('“I was in bed.” He said he had been in bed.', '«Estaba en la cama». Dijo que había estado en la cama.') },
  whether: { shape: 'asked him whether / if…', means: L('For yes or no questions. “Ask” goes straight to the person, with no “to”.', 'Para preguntas de sí o no. «Ask» va directo a la persona, sin «to».'), example: L(`${S} asked ${H} whether he had the key.`, `${S} le preguntó a ${H} si tenía la llave.`) },
  wh: { shape: 'asked him where it was', means: L('It isn’t a question any more: first the person or thing, then the verb.', 'Ya no es una pregunta: primero la persona o cosa, después el verbo.'), example: L(`${H} asked ${P} where the key was.`, `${H} le preguntó a ${P} dónde estaba la llave.`) },
  order: { shape: 'told him (not) to…', means: L('For orders. For a request, “asked him to…”.', 'Para órdenes. Para pedir algo, «asked him to…».'), example: L(`${T} told ${H} to close the valve.`, `${T} le dijo a ${H} que cerrara la válvula.`) },
  would: { shape: 'will → would', means: L('What was still going to happen at that moment.', 'Lo que todavía iba a pasar en ese momento.'), example: L('“I’ll come back.” He said he would come back.', '«Volveré». Dijo que volvería.') },
  own: { shape: 'admitted / denied doing', means: L('Said yes, I did it, or no, I didn’t. The verb ends in -ing, or you use “that”.', 'Reconoció o negó haberlo hecho. El verbo termina en -ing, o se usa «that».'), example: L(`${P} denied taking the compass.`, `${P} negó haberse llevado la brújula.`) },
  warn: { shape: 'warned him not to…', means: L('Told somebody about a danger.', 'Le avisó a alguien de un peligro.'), example: L(`${C} warned ${H} not to touch the compass.`, `${C} le advirtió a ${H} que no tocara la brújula.`) },
  offer: { shape: 'offered to do', means: L('Said “I’ll do it for you”.', 'Dijo «yo te lo hago».'), example: L(`${S} offered to carry the box.`, `${S} se ofreció a llevar la caja.`) },
  then: { shape: 'yesterday → the day before', means: L('The witness spoke on another day, so today, yesterday and tomorrow change: that day, the day before, the next day.', 'El testigo habló otro día, así que hoy, ayer y mañana cambian: ese día, el día anterior, al día siguiente.'), example: L('“I took it yesterday.” He admitted taking it the day before.', '«Me la llevé ayer». Admitió habérsela llevado el día anterior.') },
  where: { shape: 'here → at the dock', means: L('You aren’t where the witness was, so “here” needs another word: there, or the name of the place.', 'No estás donde estaba el testigo, así que «here» necesita otra palabra: there, o el nombre del lugar.'), example: L('“It was here.” She said it had been at the dock.', '«Estaba aquí». Dijo que había estado en el muelle.') },
};
/** The rules that a good record uses. */
export function rulesIn(caseId: string, c: Claim): Rule[] {
  const r = reportOf(caseId, c), en = recordLine(caseId, c).en, quote = lineOf(caseOf(caseId), c.line).quote[0], out: Rule[] = [];
  if (r.k === 'that') { out.push(/ told /.test(en) ? 'told' : 'said'); if (/\bhad\b/.test(r.clause[0])) out.push('back'); if (/\bwould\b/.test(r.clause[0])) out.push('would'); }
  else if (r.k === 'if') out.push('whether'); else out.push(r.k);
  if (/yesterday|this morning|tomorrow/.test(quote) && c.told === 0) out.push('then');
  if (/\bhere\b/.test(quote) && c.told === 0) out.push('where');
  return out;
}

/** Hard words that can be tapped. */
export const WORDS: readonly { en: string; es: string }[] = [
  { en: 'witness', es: 'testigo' }, { en: 'file', es: 'expediente' }, { en: 'record', es: 'ficha, registro' }, { en: 'lie', es: 'mentir' }, { en: 'liar', es: 'mentiroso, mentirosa' }, { en: 'speaking tube', es: 'tubo acústico: se habla por un extremo y se oye en el otro' },
  { en: 'recording', es: 'grabación' }, { en: 'valve', es: 'válvula' }, { en: 'compass', es: 'brújula' }, { en: 'dock', es: 'muelle' }, { en: 'cabin', es: 'camarote' }, { en: 'untie', es: 'desatar' }, { en: 'rope', es: 'cuerda' }, { en: 'crumbs', es: 'migas' },
  { en: 'hook', es: 'gancho' }, { en: 'ribbon', es: 'cinta' }, { en: 'ashamed', es: 'avergonzado, avergonzada' }, { en: 'lighthouse', es: 'faro' }, { en: 'warn', es: 'advertir' }, { en: 'deny', es: 'negar' }, { en: 'admit', es: 'admitir, reconocer' }, { en: 'offer', es: 'ofrecer, ofrecerse' },
  { en: 'seal', es: 'sellar' }, { en: 'slow watch', es: 'reloj atrasado' }, { en: 'behind', es: 'por detrás, atrasado' }, { en: 'knot', es: 'nudo' }, { en: 'tie', es: 'atar' }, { en: 'boots', es: 'botas' }, { en: 'corridor', es: 'pasillo' }, { en: 'watchmaker', es: 'relojero' },
];
/** Other shapes of those words, as they appear. */
export const FORMS: Record<string, string> = { witnesses: 'witness', records: 'record', lying: 'lie', lied: 'lie', recordings: 'recording', untied: 'untie', untying: 'untie', warned: 'warn', warns: 'warn', denied: 'deny', admitted: 'admit', offered: 'offer', knots: 'knot', 'speaking tubes': 'speaking tube', tied: 'tie' };
