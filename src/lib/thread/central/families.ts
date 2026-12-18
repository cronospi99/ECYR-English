/**
 * Familias de temas: cada familia sabe cómo "meter" su estructura en la historia central.
 * Se reconocen por el nombre del punto gramatical del libro o por lo que el docente escriba
 * (en español o inglés: "verbo to be", "preposiciones in on", "invitaciones con would you like"...).
 * Cada una devuelve su escena (con la estructura en **negrita**), una versión fácil, frases modelo,
 * una escalera de 4 preguntas atadas a la historia, su línea en la cadena y su parte de la misión.
 */
import type { Ladder, Person, ThemeDef } from './types';

export interface FamilyCtx {
  t: ThemeDef;
  who: string;
  label: string;
  examples: string[];
  /** Texto con el que se reconoció la familia (para variantes, p. ej. 2.º vs 3.er condicional). */
  text: string;
}

export interface FamilyOut {
  role_es: string;
  connect_es: string;
  scene: string;
  easy: string;
  model: string[];
  ladder: Ladder[];
  everyone: { q: string; a: string };
  relay: string;
  ask: { q: string; a: string };
  hook: string;
  close: string;
  mission_en: string;
  success_es: string;
  board: string[];
}

export interface Family {
  id: string;
  name_es: string;
  /** 0 presentar · 1 el problema (pasado) · 2 la búsqueda · 3 ayuda y plan · 4 reflexión. */
  phase: 0 | 1 | 2 | 3 | 4;
  /** En la cadena de preguntas: menor = habla antes. */
  chain: number;
  test: RegExp;
  build: (c: FamilyCtx) => FamilyOut;
  generic?: boolean;
}

/* ---------- utilidades de inglés ---------- */
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const subj = (p: Person) => p.pron;
const Subj = (p: Person) => cap(p.pron);
const sp = (s: { prep: string; place: string }) => `${s.prep} ${s.place}`;
/** Pronombre del objeto perdido. */
const mIt = (t: ThemeDef) => t.missing.pron;
const mObj = (t: ThemeDef) => (t.missing.pron === 'it' ? 'it' : t.missing.pron === 'he' ? 'him' : 'her');
/** "the cake" -> "cake" ("no cake"). */
const bare = (np: string) => np.replace(/^the /i, '');
const plural = (np: string) => /^the [a-z]+s$/i.test(np) && !/ss$/i.test(np);
const be = (np: string) => (plural(np) ? 'are' : 'is');
const who = (t: ThemeDef, i: 0 | 1 | 2) => t.cast[i];
const L = (step: Ladder['step'], q: string, a: string): Ladder => ({ step, q, a });

/* ---------- familias ---------- */
export const FAMILIES: Family[] = [
  {
    id: 'wh',
    name_es: 'Preguntas WH',
    phase: 2,
    chain: 0,
    test: /\bwh\b|wh-?\s?questions?|question words|questions? with\s*[\"“']?how|preguntas?\s+(con\s+)?wh|palabras interrogativas|preguntas abiertas|what,? where|where,? when/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const S = cap(t.missing.short);
      return {
        role_es: 'El detective: hace las preguntas que mueven la historia',
        connect_es: `Nadie sabe dónde está ${t.missing.short}: sus preguntas con where / who / when / what abren cada pista y los demás responden con su propio tema.`,
        scene: `${a.name} has a lot of questions. "**Where** is ${t.missing.short}? **Who** saw ${mObj(t)} last? **When** is ${t.event.name}? **What** can we do?" ${b.name} answers: "${b.name === who(t, t.missing.lastBy).name ? 'I' : who(t, t.missing.lastBy).name} saw ${mObj(t)} ${sp(t.missing.last)}."`,
        easy: `"**Where** is ${t.missing.short}?" "**Who** is ${c.name}?" "${Subj(c)} is ${c.role}."`,
        model: [`Where is ${t.missing.short}?`, `Who is ${c.name}?`, `When is ${t.event.name}?`],
        ladder: [
          L('Reconoce', 'Which question word asks about a place: what, where or when?', 'Where.'),
          L('Responde', `When is ${t.event.name}?`, `It is on ${t.event.day} at ${t.event.time}.`),
          L('Produce', `Make two questions about ${t.missing.short}: one with "Where" and one with "Who".`, `Where is ${t.missing.short}? Who saw ${mObj(t)} last?`),
          L('Pregunta', `Ask a classmate a question about ${c.name} with "Who" or "What".`, `Who is ${c.name}? — ${Subj(c)} is ${c.role}.`),
        ],
        everyone: { q: `Who is ${c.name}?`, a: `${Subj(c)} is ${c.role}.` },
        relay: `${S} isn't here! Where is ${mObj(t) === 'it' ? 'it' : mIt(t)}? Who knows?`,
        ask: { q: `Who is ${b.name}?`, a: `${Subj(b)} is ${b.role}.` },
        hook: `I don't know! Where is ${t.missing.short}?`,
        close: `Where was ${mObj(t)}? ${cap(sp(t.missing.found))}!`,
        mission_en: 'Write 3 questions (Where / Who / When / What) for the search team.',
        success_es: 'Escribe y dice 3 preguntas con palabra WH + verbo en el orden correcto.',
        board: ['Where = lugar · Who = persona · When = tiempo · What = cosa', 'WH + is/are + sujeto?', 'WH + do/does + sujeto + verbo?'],
      };
    },
  },
  {
    id: 'deduction',
    name_es: 'Modales de deducción',
    phase: 2,
    chain: 1,
    test: /deduction|speculat|must be|might be|can'?t be|could be|probability|deducci|especulaci|certainty|possibility|maybe|probably|perhaps/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const it = cap(mIt(t));
      const [d0, d1, d2] = t.missing.decoys;
      return {
        role_es: 'El que deduce: adivina dónde puede estar',
        connect_es: `Con must / might / can't convierte cada pista de la búsqueda en una deducción que el grupo comprueba.`,
        scene: `"${cap(t.missing.short)} **must be** ${sp(d0)}," says ${b.name}. "No, ${mIt(t)} **can't be** there, we looked there. ${it} **might be** ${sp(d2)}," says ${a.name}.`,
        easy: `"${it} **might be** ${sp(d1)}."`,
        model: [`It must be ${sp(d0)}.`, `It might be ${sp(d1)}.`, `It can't be ${sp(d2)}.`],
        ladder: [
          L('Reconoce', `${b.name} says "It must be ${sp(d0)}". Is ${subj(b)} sure or just guessing?`, 'Almost sure (must = 90%).'),
          L('Responde', `Where might ${t.missing.short} be?`, `${it} might be ${sp(d2)}.`),
          L('Produce', 'Make two guesses: one with "might" and one with "can\'t".', `It might be ${sp(d1)}. It can't be ${sp(d0)}.`),
          L('Pregunta', 'Ask a classmate where they think it is.', `Where might ${mObj(t)} be? — ${it} might be ${sp(d1)}.`),
        ],
        everyone: { q: `Where can ${t.missing.short} be?`, a: `Maybe ${sp(d1)}.` },
        relay: `${it} must be ${sp(d0)}... or ${mIt(t)} might be ${sp(d2)}!`,
        ask: { q: `Where might ${t.missing.short} be?`, a: `${it} might be ${sp(d1)}.` },
        hook: `${it} must be somewhere near here. ${it} might be ${sp(d1)}!`,
        close: `So it couldn't have been ${sp(d0)}: it was ${sp(t.missing.found)}!`,
        mission_en: 'Write the detective notes: 3 deductions with must / might / can\'t.',
        success_es: 'Usa must, might y can\'t + be + lugar con sentido lógico.',
        board: ['must be = casi seguro ✓', 'might / may / could be = es posible', "can't be = imposible ✗"],
      };
    },
  },
  {
    id: 'there',
    name_es: 'There is / there are',
    phase: 0,
    chain: 3,
    test: /there is|there are|there's|there was|there were|\bhay\b/i,
    build: ({ t }) => {
      const [t0, t1, t2] = t.things;
      const m = t.mass;
      const massLine = m.much === 'not much' ? `**there isn't** much ${m.name} ${m.where}` : `**there is** ${m.much} ${m.name} ${m.where}`;
      return {
        role_es: 'El que describe el lugar',
        connect_es: `Pinta el escenario: con there is / there are dice qué hay en el lugar… y qué falta: ${t.missing.short}.`,
        scene: `${cap(t.at)}, **there are** ${t0.n} ${t0.name} ${sp(t0.spot)} and **there are** ${t1.n} ${t1.name} ${sp(t1.spot)}. ${cap(massLine)}. But ${t.missing.short} isn't there!`,
        easy: `**There are** ${t0.n} ${t0.name}. **There is** no ${bare(t.missing.short)}!`,
        model: [`There are ${t0.n} ${t0.name} ${sp(t0.spot)}.`, `There is no ${bare(t.missing.short)}.`, `Are there ${t2.name} ${sp(t2.spot)}? Yes, there are.`],
        ladder: [
          L('Reconoce', `"There are ${t1.n} ${t1.name}." Why "there are" and not "there is"?`, `Because ${t1.name} is plural.`),
          L('Responde', `How many ${t0.name} are there ${sp(t0.spot)}?`, `There are ${t0.n}.`),
          L('Produce', 'Describe the place with "there is" and "there are".', `There are ${t2.n} ${t2.name} ${sp(t2.spot)}. There is no ${bare(t.missing.short)}.`),
          L('Pregunta', 'Ask a classmate "Is there...? / Are there...?" about the place.', `Are there ${t1.name} ${sp(t1.spot)}? — Yes, there are.`),
        ],
        everyone: { q: `How many ${t0.name} are there?`, a: `There are ${t0.n}.` },
        relay: `There are ${t0.n} ${t0.name}, but there's no ${bare(t.missing.short)}!`,
        ask: { q: `How many ${t1.name} are there?`, a: `There are ${t1.n}.` },
        hook: `There are ${t0.n} ${t0.name}, but there's no ${bare(t.missing.short)}!`,
        close: `Now there is ${bare(t.missing.short) === t.missing.short ? t.missing.short : t.missing.name}, and everything is perfect!`,
        mission_en: 'Draw the place and write 3 sentences with "there is / there are".',
        success_es: 'Usa there is con singular/incontable y there are con plural.',
        board: ['There is + singular · There are + plural', "There isn't / There aren't", 'Is there...? Are there...?'],
      };
    },
  },
  {
    id: 'be',
    name_es: 'Verbo to be',
    phase: 0,
    chain: 2,
    test: /to be\b|verb\s*["“']?be\b|verbo\s+(to\s+)?be|\bser\s+(o|y)\s+estar|\bam,?\s+is,?\s+are\b|subject pronouns|pronombres personales/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const S = cap(t.missing.short);
      return {
        role_es: 'Presenta a los personajes',
        connect_es: `Abre la historia: con am / is / are presenta a ${a.name}, ${b.name} y ${c.name}, cómo están hoy y qué falta (${S} isn't here!).`,
        scene: `This **is** ${a.name}. ${Subj(a)} **is** ${a.age} years old, and ${subj(a)} **is** ${a.role}. Today ${subj(a)} **is** ${a.feel}. ${b.name} **is** ${b.role}. ${Subj(b)} **is** ${b.trait}, but ${subj(b)} **isn't** ${b.feel === 'hungry' ? 'happy' : 'calm'} today. And ${t.missing.short}? ${S} **isn't** here!`,
        easy: `${a.name} **is** ${a.role}. ${Subj(a)} **is** ${a.feel}. ${S} **isn't** here.`,
        model: [`${a.name} is ${a.feel}.`, `${a.name} and ${b.name} are ${t.at}.`, `${S} isn't here.`],
        ladder: [
          L('Reconoce', `Is ${a.name} happy or ${a.feel} today?`, `${Subj(a)} is ${a.feel}.`),
          L('Responde', `How old is ${c.name}?`, `${Subj(c)} is ${c.age} (years old).`),
          L('Produce', `Describe ${b.name} with "is" and "isn't".`, `${Subj(b)} is ${b.trait}. ${Subj(b)} isn't ${b.age < 30 ? 'old' : 'young'}.`),
          L('Pregunta', `Ask a classmate about ${c.name} with "Is ${subj(c)}...?"`, `Is ${subj(c)} ${c.trait}? — Yes, ${subj(c)} is.`),
        ],
        everyone: { q: `How is ${a.name} today?`, a: `${Subj(a)} is ${a.feel}.` },
        relay: `${S} isn't here, and ${a.name} is ${a.feel}!`,
        ask: { q: `Is ${a.name} ${a.feel}?`, a: `Yes, ${subj(a)} is.` },
        hook: `${S} isn't here, and ${a.name} is very ${a.feel}!`,
        close: `${S} is here! ${a.name} isn't ${a.feel} now: ${subj(a)} is happy!`,
        mission_en: 'Write the character cards: 2 sentences about each character with am / is / are (and one with "isn\'t").',
        success_es: 'Usa am/is/are con el sujeto correcto y hace la forma negativa (isn\'t / aren\'t).',
        board: ['I am · he / she / it is · we / you / they are', "is not = isn't · are not = aren't", 'Is she...? — Yes, she is. / No, she isn\'t.'],
      };
    },
  },
  {
    id: 'prep_time',
    name_es: 'Preposiciones de tiempo',
    phase: 0,
    chain: 4,
    test: /prepositions? of time|time expressions|expresiones de tiempo|preposici[oó]n(es)? de tiempo|(in|on|at).{0,25}(time|tiempo|days?|months?|hours?|d[ií]as|meses|horas|fechas)/i,
    build: ({ t }) => {
      const r = who(t, t.routine.who);
      return {
        role_es: 'El que pone la hora y la fecha',
        connect_es: `Todo en la historia tiene una hora: con in / on / at dice cuándo es ${t.event.name} y cuánto tiempo queda.`,
        scene: `${cap(t.event.name)} is **on** ${t.event.day} **at** ${t.event.time}. It is **in** ${t.event.month}, and ${r.name} is ready **in** the morning. But **at** ten o'clock there is a problem!`,
        easy: `${cap(t.event.name)} is **on** ${t.event.day} **at** ${t.event.time}.`,
        model: [`It is on ${t.event.day}.`, `It is at ${t.event.time}.`, `It is in ${t.event.month}.`],
        ladder: [
          L('Reconoce', 'Which preposition goes with days: in, on or at?', `On (on ${t.event.day}).`),
          L('Responde', `What time is ${t.event.name}?`, `It is at ${t.event.time}.`),
          L('Produce', `Say when ${t.event.name} is with on, at and in.`, `It is on ${t.event.day}, at ${t.event.time}, in ${t.event.month}.`),
          L('Pregunta', 'Ask a classmate "When is your birthday?"', "When is your birthday? — It's in May. / It's on May 3rd."),
        ],
        everyone: { q: `When is ${t.event.name}?`, a: `On ${t.event.day}.` },
        relay: `${cap(t.event.name)} is on ${t.event.day} at ${t.event.time}!`,
        ask: { q: `What time is ${t.event.name}?`, a: `It's at ${t.event.time}.` },
        hook: `We have time: ${t.event.name} is on ${t.event.day} at ${t.event.time}.`,
        close: `At ${t.event.time} on ${t.event.day}, everything was ready!`,
        mission_en: `Write the schedule for ${t.event.name}: 3 times with in / on / at.`,
        success_es: 'Usa at + hora, on + día/fecha, in + mes/año/parte del día.',
        board: ["at + hora (at five o'clock)", 'on + día / fecha (on Saturday)', 'in + mes, año, parte del día (in June, in the morning)'],
      };
    },
  },
  {
    id: 'prep_place',
    name_es: 'Preposiciones de lugar',
    phase: 2,
    chain: 5,
    test: /prepositions?|preposici|\bin\b\W+(o|or|y|and|,|\/)?\W*\b(on|not)\b|\bunder\b|next to|behind|in front of|between/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const [d0, d1, d2] = t.missing.decoys;
      const [t0, t1] = t.things;
      const it = mIt(t);
      return {
        role_es: 'El buscador: sabe dónde está cada cosa',
        connect_es: `${a.name} y ${b.name} buscan ${t.missing.short}: cada lugar que revisan es una pista con in / on / under / next to.`,
        scene: `${a.name} and ${b.name} look for ${t.missing.short}. "Is ${it} **${sp(d0)}**?" No. "Is ${it} **${sp(d1)}**?" No! The ${t0.name} are **${sp(t0.spot)}** and the ${t1.name} are **${sp(t1.spot)}**... but where is ${t.missing.short}?`,
        easy: `The ${t0.name} are **${sp(t0.spot)}**. Is ${t.missing.short} **${sp(d0)}**? No!`,
        model: [`${cap(t.missing.short)} isn't ${sp(d0)}.`, `The ${t0.name} are ${sp(t0.spot)}.`, `Maybe ${it} is ${sp(d2)}.`],
        ladder: [
          L('Reconoce', `"The ${t1.name} are ${sp(t1.spot)}." Which word is the preposition?`, `${cap(t1.spot.prep)}.`),
          L('Responde', `Where are the ${t0.name}?`, `They are ${sp(t0.spot)}.`),
          L('Produce', `Where can ${t.missing.short} be? Give two ideas with in, on or under.`, `Maybe ${it} is ${sp(d0)}. Maybe ${it} is ${sp(d2)}.`),
          L('Pregunta', `Ask a classmate "Is ${it}...?" with a preposition.`, `Is ${it} ${sp(d1)}? — No, ${it} isn't.`),
        ],
        everyone: { q: `Where are the ${t0.name}?`, a: `${cap(sp(t0.spot))}.` },
        relay: `Maybe ${t.missing.short} is ${sp(d0)}... or ${sp(d2)}!`,
        ask: { q: `Where are the ${t1.name}?`, a: `They are ${sp(t1.spot)}.` },
        hook: `Hmm... maybe ${t.missing.short} is ${sp(d0)}!`,
        close: `${cap(t.missing.short)} was ${sp(t.missing.found)}, not ${sp(d0)}!`,
        mission_en: 'Draw the map of the place and write where 3 things are (in / on / under / next to).',
        success_es: 'Ubica 3 cosas con la preposición correcta y responde "Where is...?".',
        board: ['in = dentro · on = encima · under = debajo', 'next to = al lado · behind = detrás', 'Where is...? — It is in / on / under...'],
      };
    },
  },
  {
    id: 'cond23',
    name_es: 'Condicional 2 y 3 · wish',
    phase: 4,
    chain: 20,
    test: /second conditional|third conditional|conditional (type )?(2|3|ii|iii)\b|unreal|\bwish(es)?\b|regrets?|if only|would have|hypothetic|condicional (2|3|segundo|tercer|mixto)|ojal[aá]/i,
    build: ({ t, text }) => {
      const [a, b] = t.cast;
      const c = t.cond;
      if (/wish|regret|if only|ojal/i.test(text) && !/conditional|condicional/i.test(text)) {
        const m = t.missing.short;
        const f = sp(t.missing.found);
        return {
          role_es: 'El que desea y lamenta',
          connect_es: 'Pone los deseos y lamentos de la historia: lo que quisieran que fuera distinto ahora (I wish + pasado) y lo que lamentan del pasado (I wish + had / If only).',
          scene: `When everything is over, ${a.name} laughs: "**If only** we **had looked** ${f} first! I **wish** I **hadn't been** so nervous." ${b.name} smiles: "I **wish** every day **were** this exciting!"`,
          easy: `"**If only** we **had looked** ${f} first!"`,
          model: [`I wish I knew where ${m} was.`, `If only we had looked ${f} first!`, 'I wish every day were this exciting.'],
          ladder: [
            L('Reconoce', `"If only we had looked ${f} first!" Is this about the past or the present?`, "About the past: it's a regret."),
            L('Responde', `What does ${b.name} wish?`, `${Subj(b)} wishes every day were this exciting.`),
            L('Produce', 'At the end, say a regret with "I wish I had..." or "If only...".', `I wish we had looked ${f} first.`),
            L('Pregunta', 'Ask a classmate "What do you wish you could do?"', 'What do you wish you could do? — I wish I could fly.'),
          ],
          everyone: { q: `What does ${a.name} regret?`, a: `Not looking ${f} first.` },
          relay: `We found ${m}! If only we had looked ${f} first!`,
          ask: { q: 'What do you wish you had done yesterday?', a: 'I wish I had studied more.' },
          hook: `I don't know! I wish I knew where ${m} is.`,
          close: 'I wish every day were this exciting!',
          mission_en: 'Write 2 wishes for the characters: one with "I wish + past" and one regret with "I wish I had...".',
          success_es: 'I wish + pasado (deseo sobre el presente) · I wish / If only + had + participio (lamento).',
          board: ['I wish + pasado → deseo sobre el presente', 'I wish / If only + had + participio → lamento'],
        };
      }
      const third = /third|3|iii|would have|tercer|mixed|mixto|past/i.test(text);
      const line = third ? `If ${c.if3}, ${c.would3}.` : `If ${c.if2}, ${c.would2}.`;
      return {
        role_es: third ? 'El que imagina otro pasado' : 'El que imagina',
        connect_es: third
          ? 'Al final, mira hacia atrás: con el tercer condicional dice qué habría pasado si alguien hubiera actuado distinto.'
          : 'Imagina situaciones irreales alrededor de la historia: qué haría cada uno si las cosas fueran distintas.',
        scene: `"**If** ${c.if2}, ${c.would2}," says ${b.name}. When everything is over, ${a.name} laughs: "**If** ${c.if3}, ${c.would3}!"`,
        easy: `"**If** I **were** ${a.name}, I **would** look ${sp(t.missing.decoys[0])}."`,
        model: third ? [`If ${c.if3}, ${c.would3}.`, `I wish we had looked ${sp(t.missing.found)} first.`, `If I had been there, I would have helped.`] : [`If ${c.if2}, ${c.would2}.`, `If I were ${a.name}, I would ask for help.`, `I wish I had more time.`],
        ladder: third
          ? [
              L('Reconoce', `"If ${c.if3}..." Is this about the past or the future?`, 'About the past (it didn\'t happen).'),
              L('Responde', `What would have happened if ${c.if3}?`, `${cap(c.would3)}.`),
              L('Produce', `Finish: "If ${b.name} had looked ${sp(t.missing.found)} first, ..."`, `..., ${subj(b)} would have found ${mObj(t)} sooner.`),
              L('Pregunta', 'Ask a classmate "What would you have done if...?"', 'What would you have done if you had lost your phone? — I would have called it.'),
            ]
          : [
              L('Reconoce', `"If ${c.if2}..." Is it real or imaginary?`, 'Imaginary.'),
              L('Responde', `What would happen if ${c.if2}?`, `${cap(c.would2)}.`),
              L('Produce', `Finish: "If I were ${a.name}, I would..."`, `If I were ${a.name}, I would look ${sp(t.missing.decoys[1])}.`),
              L('Pregunta', 'Ask a classmate "What would you do if...?"', 'What would you do if you won the lottery? — I would travel.'),
            ],
        everyone: { q: `If you were ${a.name}, where would you look?`, a: `I would look ${sp(t.missing.decoys[1])}.` },
        relay: line,
        ask: third ? { q: `What would you have done if you had lost ${t.missing.short}?`, a: 'I would have asked for help.' } : { q: `What would you do if you were ${a.name}?`, a: 'I would ask the neighbors for help.' },
        hook: `If I were ${a.name}, I would look ${sp(t.missing.decoys[1])}!`,
        close: line,
        mission_en: third ? 'Write 2 sentences about what would have happened if the characters had acted differently.' : 'Write 2 "If I were..." sentences giving the characters ideas.',
        success_es: third ? 'If + had + participio, would have + participio.' : 'If + pasado (were), would + verbo base.',
        board: third ? ['If + had + participio, would have + participio', 'I wish + had + participio'] : ['If + pasado, would + verbo', 'If I were you, I would...', 'I wish + pasado'],
      };
    },
  },
  {
    id: 'cond1',
    name_es: 'Condicional 0 y 1',
    phase: 3,
    chain: 14,
    test: /first conditional|zero conditional|conditional (type )?(0|1|i|zero)\b|condicional (0|1|cero|primer|real)|if \+ present|if.{0,20}will/i,
    build: ({ t }) => {
      const [a] = t.cast;
      const c = t.cond;
      return {
        role_es: 'El que prevé lo que va a pasar',
        connect_es: 'Mientras buscan, prevé consecuencias reales: si pasa esto, pasará aquello.',
        scene: `"**If** ${c.if1}, ${c.will1}," says ${a.name}. "And **if** we find ${t.missing.short}, everything **will be** perfect!" Everybody knows that **if** ${c.zeroIf}, ${c.zeroThen}.`,
        easy: `"**If** we find ${t.missing.short}, we **will** celebrate!"`,
        model: [`If ${c.if1}, ${c.will1}.`, `If we find ${t.missing.short}, we will celebrate.`, `If ${c.zeroIf}, ${c.zeroThen}.`],
        ladder: [
          L('Reconoce', `Complete: "If ${c.zeroIf}, ..."`, `..., ${c.zeroThen}.`),
          L('Responde', `What will happen if ${c.if1}?`, `If ${c.if1}, ${c.will1}.`),
          L('Produce', `Finish: "If we find ${t.missing.short}, ..."`, `If we find ${t.missing.short}, we will celebrate.`),
          L('Pregunta', 'Ask a classmate "What will you do if...?"', 'What will you do if it rains tomorrow? — I will stay at home.'),
        ],
        everyone: { q: `What will happen if ${c.if1}?`, a: `${cap(c.will1)}.` },
        relay: `If we find ${t.missing.short}, we will celebrate!`,
        ask: { q: `What will you do if ${c.if1}?`, a: `If ${c.if1}, I will ${c.will1.replace(/^we will /, '')}.` },
        hook: `If we find ${t.missing.short}, everything will be perfect!`,
        close: `We found ${mObj(t)}, so we will celebrate tonight!`,
        mission_en: 'Write 2 sentences for the plan: "If ..., we will ...".',
        success_es: 'If + presente, will + verbo (y el condicional cero con verdades generales).',
        board: ['If + presente, will + verbo', 'Condicional 0: If + presente, presente', "unless = if ... not"],
      };
    },
  },
  {
    id: 'invite',
    name_es: 'Invitaciones · would you like',
    phase: 3,
    chain: 10,
    test: /would you like|invitation|invitaci|invitar|offers?\b|ofrecer|ofrecimiento|suggestions?|sugerencias|\blet'?s\b|shall we|why don'?t we|yes\/no questions with\s*["“']?would|requests? with\s*["“']?would|\bwould\b/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const o = t.offers;
      return {
        role_es: 'El anfitrión: invita y ofrece ayuda',
        connect_es: `Con would you like... llama a los vecinos y amigos: gracias a sus invitaciones llega la ayuda (y la celebración del final).`,
        scene: `${a.name} calls the neighbors. "Hello! **Would you like to** ${o.act}?" "Yes, **I'd love to**!" Then ${c.name} asks ${b.name}: "**Would you like** ${o.drink}?" "Yes, please!"`,
        easy: `"**Would you like** ${o.drink}?" "Yes, please!"`,
        model: [`Would you like ${o.thing}?`, `Would you like to ${o.act2}?`, "Yes, I'd love to! / Sorry, I can't."],
        ladder: [
          L('Reconoce', `${c.name} says: "Would you like ${o.drink}?" What does ${subj(c)} offer?`, `${cap(o.drink)}.`),
          L('Responde', `Would you like ${o.thing}?`, 'Yes, please! / No, thank you.'),
          L('Produce', `Invite ${b.name} to ${o.act2}.`, `${b.name}, would you like to ${o.act2}?`),
          L('Pregunta', `Invite a classmate to ${t.event.name} and wait for the answer.`, `Would you like to come to ${t.event.name}? — Yes, I'd love to!`),
        ],
        everyone: { q: `Would you like ${o.drink}?`, a: 'Yes, please!' },
        relay: `Would you like to ${o.act}?`,
        ask: { q: `Would you like to come to ${t.event.name}?`, a: "Yes, I'd love to! / Sorry, I can't." },
        hook: `Not yet... would you like to ${o.act}?`,
        close: `Would you like ${o.thing}? Let's celebrate!`,
        mission_en: `Write the invitation message for ${t.event.name} with "Would you like to...?" and two possible answers.`,
        success_es: 'Invita con Would you like + sustantivo / to + verbo y responde aceptando o rechazando con cortesía.',
        board: ['Would you like + cosa? (a drink)', 'Would you like to + verbo? (to come)', "Yes, I'd love to! · Sorry, I can't. I have to..."],
      };
    },
  },
  {
    id: 'used_to',
    name_es: 'Used to',
    phase: 0,
    chain: 6,
    test: /used to|be used to|get used to|sol[ií]a|past habits|h[aá]bitos (del|en el) pasado/i,
    build: ({ t }) => {
      const u = who(t, t.usedTo.who);
      return {
        role_es: 'El que cuenta el pasado de los personajes',
        connect_es: `Da la historia de fondo: lo que ${u.name} solía hacer antes explica cómo es hoy.`,
        scene: `When ${subj(u)} was young, ${u.name} **used to** ${t.usedTo.base}. ${Subj(u)} **didn't use to** worry about anything, but today ${subj(u)} is ${u.feel}.`,
        easy: `${u.name} **used to** ${t.usedTo.base}.`,
        model: [`${u.name} used to ${t.usedTo.base}.`, `${Subj(u)} didn't use to worry.`, 'I used to play outside every day.'],
        ladder: [
          L('Reconoce', `Did ${u.name} use to ${t.usedTo.base}?`, `Yes, ${subj(u)} did.`),
          L('Responde', `What did ${u.name} use to do?`, `${Subj(u)} used to ${t.usedTo.base}.`),
          L('Produce', 'Say something you used to do when you were a child.', 'I used to watch cartoons every morning.'),
          L('Pregunta', 'Ask a classmate "Did you use to...?"', 'Did you use to play football? — Yes, I did. / No, I didn\'t.'),
        ],
        everyone: { q: `What did ${u.name} use to do?`, a: `${Subj(u)} used to ${t.usedTo.base}.` },
        relay: `${u.name} used to ${t.usedTo.base}!`,
        ask: { q: `Did ${u.name} use to ${t.usedTo.base}?`, a: `Yes, ${subj(u)} did.` },
        hook: `${u.name} used to ${t.usedTo.base}, but today ${subj(u)} is ${u.feel}!`,
        close: `${u.name} used to ${t.usedTo.base}, and tonight ${subj(u)} is very happy.`,
        mission_en: 'Write 2 sentences about a character\'s past with "used to / didn\'t use to".',
        success_es: 'used to + verbo base; negativa didn\'t use to; pregunta Did ... use to...?',
        board: ['used to + verbo base', "didn't use to + verbo", 'Did you use to...?'],
      };
    },
  },
  {
    id: 'likes',
    name_es: 'Gustos · like + -ing',
    phase: 0,
    chain: 7,
    test: /\b(like|love|hate|enjoy)s?\b|gustos|gustar|preferencias|likes? and dislikes|verbs? (followed by|\+) gerunds?|verbs? of (preference|liking)|would rather|would prefer|\bprefer\b/i,
    build: ({ t }) => {
      const l = who(t, t.likes.who);
      return {
        role_es: 'El que cuenta lo que les gusta',
        connect_es: `Hace que los personajes se sientan reales: qué le encanta y qué odia a ${l.name} (y a los compañeros).`,
        scene: `${l.name} **loves** ${t.likes.ing}, but ${subj(l)} **hates** ${t.likes.hates}. ${Subj(l)} **doesn't like** problems... and today there is a big problem!`,
        easy: `${l.name} **loves** ${t.likes.ing}.`,
        model: [`${l.name} loves ${t.likes.ing}.`, `${Subj(l)} hates ${t.likes.hates}.`, `I like ${t.likes.ing} too!`],
        ladder: [
          L('Reconoce', `Does ${l.name} like ${t.likes.ing}?`, `Yes, ${subj(l)} loves it.`),
          L('Responde', `What does ${l.name} hate?`, `${Subj(l)} hates ${t.likes.hates}.`),
          L('Produce', 'Say one thing you love and one thing you hate (verb + -ing).', 'I love dancing. I hate getting up early.'),
          L('Pregunta', `Ask a classmate "Do you like ${t.likes.ing}?"`, `Do you like ${t.likes.ing}? — Yes, I do. / Not really.`),
        ],
        everyone: { q: `What does ${l.name} love?`, a: `${cap(t.likes.ing)}.` },
        relay: `${l.name} loves ${t.likes.ing}, but ${subj(l)} hates ${t.likes.hates}!`,
        ask: { q: `Do you like ${t.likes.ing}?`, a: 'Yes, I do. / Not really.' },
        hook: `${l.name} hates ${t.likes.hates}, and this problem is terrible!`,
        close: `Now ${l.name} is ${t.likes.ing}, and ${subj(l)} loves it!`,
        mission_en: 'Write a "likes and dislikes" card for one character and for you.',
        success_es: 'like / love / hate / enjoy + verbo con -ing; tercera persona con -s (loves).',
        board: ['love / like / enjoy / hate + verbo-ing', "He likes... · He doesn't like...", 'Do you like...ing?'],
      };
    },
  },
  {
    id: 'present_cont',
    name_es: 'Presente continuo',
    phase: 2,
    chain: 8,
    test: /present continuous|present progressive|presente (continuo|progresivo)|right now|at the moment|en este momento|ahora mismo/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const [x0, x1, x2] = t.actions;
      const n = (i: 0 | 1 | 2) => who(t, i);
      return {
        role_es: 'El reportero en vivo: cuenta lo que pasa ahora',
        connect_es: 'Narra la búsqueda como en vivo: qué está haciendo cada personaje en este momento.',
        scene: `Right now, ${n(x0.who).name} **is ${x0.v.ing}** ${x0.obj}, and ${n(x1.who).name} **is ${x1.v.ing}** ${x1.obj}. ${a.name} and ${b.name} **are looking** for ${t.missing.short} everywhere!`,
        easy: `${a.name} and ${b.name} **are looking** for ${t.missing.short}.`,
        model: [`${n(x0.who).name} is ${x0.v.ing} ${x0.obj}.`, `They are looking for ${t.missing.short}.`, `I'm not looking ${sp(t.missing.decoys[0])}.`],
        ladder: [
          L('Reconoce', `Is ${n(x0.who).name} ${x0.v.ing} ${x0.obj} right now?`, `Yes, ${subj(n(x0.who))} is.`),
          L('Responde', `What is ${n(x1.who).name} doing?`, `${Subj(n(x1.who))} is ${x1.v.ing} ${x1.obj}.`),
          L('Produce', `Say what ${a.name} and ${b.name} are doing now.`, `They are looking for ${t.missing.short}.`),
          L('Pregunta', 'Ask a classmate about a character: "What is ... doing?"', `What is ${n(x2.who).name} doing? — ${Subj(n(x2.who))} is ${x2.v.ing} ${x2.obj}.`),
        ],
        everyone: { q: `What are ${a.name} and ${b.name} doing?`, a: `They are looking for ${t.missing.short}.` },
        relay: `Right now, everybody is looking for ${t.missing.short}!`,
        ask: { q: `What is ${n(x1.who).name} doing?`, a: `${Subj(n(x1.who))} is ${x1.v.ing} ${x1.obj}.` },
        hook: `Right now, ${a.name} and ${b.name} are looking for ${t.missing.short}!`,
        close: `Now everybody is smiling and celebrating!`,
        mission_en: 'Write a "live report": 3 sentences about what people are doing right now.',
        success_es: 'am / is / are + verbo-ing para acciones de este momento.',
        board: ['am / is / are + verbo-ing', "He isn't working · Are they...?", 'now · right now · at the moment'],
      };
    },
  },
  {
    id: 'present_perfect',
    name_es: 'Presente perfecto',
    phase: 2,
    chain: 9,
    test: /present perfect|presente perfecto|have\s*\+\s*(past )?participle|\bever\b|\bnever\b|already|\byet\b|\bsince\b/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const [d0, d1] = t.missing.decoys;
      const o = mObj(t);
      return {
        role_es: 'El que lleva la cuenta de lo hecho',
        connect_es: 'Hace el balance de la búsqueda: dónde ya han buscado y qué todavía no han encontrado.',
        scene: `${a.name} **has looked** ${sp(d0)}, and ${b.name} **has checked** ${sp(d1)}. They **haven't found** ${t.missing.short} **yet**. "**Have** you **seen** ${o}?" ${a.name} asks everybody.`,
        easy: `They **haven't found** ${t.missing.short} **yet**.`,
        model: [`We have looked ${sp(d0)}.`, `We haven't found ${o} yet.`, `Have you seen ${t.missing.short}?`],
        ladder: [
          L('Reconoce', `Has ${a.name} looked ${sp(d0)}?`, `Yes, ${subj(a)} has.`),
          L('Responde', `Have they found ${t.missing.short} yet?`, `No, they haven't found ${o} yet.`),
          L('Produce', 'Say two places they have already looked.', `They have looked ${sp(d0)} and ${sp(d1)}.`),
          L('Pregunta', 'Ask a classmate "Have you ever lost something important?"', 'Have you ever lost something important? — Yes, I have. / No, I haven\'t.'),
        ],
        everyone: { q: `Have they found ${t.missing.short}?`, a: 'No, not yet.' },
        relay: `We have looked ${sp(d0)}, but we haven't found ${o} yet!`,
        ask: { q: `Have you ever lost something important?`, a: 'Yes, I have. / No, I haven\'t.' },
        hook: `Not yet: we haven't found ${t.missing.short} yet!`,
        close: `We have found ${o}! It has been a crazy day.`,
        mission_en: 'Write the search checklist: 3 sentences with "have already / haven\'t ... yet".',
        success_es: 'have / has + participio; usa already, yet, ever correctamente.',
        board: ['have / has + participio (looked, seen, found)', "haven't ... yet · have already ...", 'Have you ever...?'],
      };
    },
  },
  {
    id: 'past_perfect',
    name_es: 'Pasado perfecto',
    phase: 4,
    chain: 19,
    test: /past perfect|pluscuamperfecto|pasado perfecto|had\s*\+\s*(past )?participle|had already/i,
    build: ({ t }) => {
      const [a] = t.cast;
      const [x0, x1] = t.actions;
      const n0 = who(t, x0.who);
      const n1 = who(t, x1.who);
      return {
        role_es: 'El que ordena los hechos',
        connect_es: 'Reconstruye la línea de tiempo: qué ya había pasado cuando empezó el problema.',
        scene: `When ${a.name} arrived, ${n0.name} **had** already **${x0.v.pp}** ${x0.obj}, but ${t.missing.short} **had disappeared**. Nobody **had seen** ${mObj(t)} since the morning.`,
        easy: `${cap(t.missing.short)} **had disappeared**.`,
        model: [`${n0.name} had already ${x0.v.pp} ${x0.obj}.`, `${cap(t.missing.short)} had disappeared.`, `Nobody had seen ${mObj(t)}.`],
        ladder: [
          L('Reconoce', `Had ${n0.name} ${x0.v.pp} ${x0.obj} before ${a.name} arrived?`, `Yes, ${subj(n0)} had.`),
          L('Responde', `What had happened to ${t.missing.short}?`, `${cap(mIt(t))} had disappeared.`),
          L('Produce', 'Say what had happened before the problem started.', `${n1.name} had ${x1.v.pp} ${x1.obj}.`),
          L('Pregunta', 'Ask a classmate "Had you ever ... before this course?"', 'Had you ever studied English before? — Yes, I had.'),
        ],
        everyone: { q: `What had happened to ${t.missing.short}?`, a: 'It had disappeared.' },
        relay: `When we arrived, ${t.missing.short} had disappeared!`,
        ask: { q: `What had ${n1.name} done before the problem?`, a: `${Subj(n1)} had ${x1.v.pp} ${x1.obj}.` },
        hook: `When we arrived, ${t.missing.short} had already disappeared!`,
        close: `Somebody had moved ${mObj(t)} ${sp(t.missing.found)}!`,
        mission_en: 'Write the timeline of the day: 2 sentences with "had + participle".',
        success_es: 'had + participio para la acción anterior a otra en el pasado.',
        board: ['had + participio', 'When I arrived, they had already...', 'before / after / by the time'],
      };
    },
  },
  {
    id: 'past_cont',
    name_es: 'Pasado continuo',
    phase: 1,
    chain: 12,
    test: /past continuous|past progressive|pasado (continuo|progresivo)|was\/were\s*\+?\s*-?ing|\bwhile\b|when vs\.? while/i,
    build: ({ t }) => {
      const [x0, x1] = t.actions;
      const n0 = who(t, x0.who);
      const n1 = who(t, x1.who);
      return {
        role_es: 'El testigo: qué hacía cada uno cuando pasó',
        connect_es: 'Cuenta el momento exacto del problema: qué estaba haciendo cada personaje cuando desapareció.',
        scene: `At ten o'clock, ${n0.name} **was ${x0.v.ing}** ${x0.obj} and ${n1.name} **was ${x1.v.ing}** ${x1.obj} when somebody shouted: "${cap(t.missing.short)} isn't here!"`,
        easy: `${n0.name} **was ${x0.v.ing}** ${x0.obj}.`,
        model: [`${n0.name} was ${x0.v.ing} ${x0.obj}.`, `${n1.name} was ${x1.v.ing} ${x1.obj} when the problem started.`, 'I was sleeping at ten o\'clock.'],
        ladder: [
          L('Reconoce', `Was ${n0.name} ${x0.v.ing} ${x0.obj} at ten?`, `Yes, ${subj(n0)} was.`),
          L('Responde', `What was ${n1.name} doing when the problem started?`, `${Subj(n1)} was ${x1.v.ing} ${x1.obj}.`),
          L('Produce', 'Say what two characters were doing at ten o\'clock.', `${n0.name} was ${x0.v.ing} ${x0.obj}, and ${n1.name} was ${x1.v.ing} ${x1.obj}.`),
          L('Pregunta', 'Ask a classmate "What were you doing at ... yesterday?"', 'What were you doing at eight last night? — I was watching TV.'),
        ],
        everyone: { q: `What was ${n0.name} doing at ten?`, a: `${Subj(n0)} was ${x0.v.ing} ${x0.obj}.` },
        relay: `At ten, ${n0.name} was ${x0.v.ing} ${x0.obj} when the problem started!`,
        ask: { q: `What was ${n1.name} doing at ten?`, a: `${Subj(n1)} was ${x1.v.ing} ${x1.obj}.` },
        hook: `${n0.name} was ${x0.v.ing} ${x0.obj} when ${t.missing.short} disappeared!`,
        close: `While everybody was looking, ${t.missing.short} was ${sp(t.missing.found)}!`,
        mission_en: 'Write a witness statement: what 2 people were doing when the problem started.',
        success_es: 'was / were + verbo-ing (acción en progreso) + when + pasado simple.',
        board: ['was / were + verbo-ing', 'I was ...ing when + pasado simple', 'while + acción larga'],
      };
    },
  },
  {
    id: 'passive',
    name_es: 'Voz pasiva',
    phase: 1,
    chain: 13,
    test: /passive|voz pasiva|pasiva|by \+ agent|was made|is made/i,
    build: ({ t }) => {
      const [x0, x1, x2, x3] = t.actions;
      const pv = (x: typeof x0) => `${cap(x.obj)} **${x.plural ? 'were' : 'was'} ${x.v.pp}** by ${who(t, x.who).name}`;
      const plain = (x: typeof x0) => `${cap(x.obj)} ${x.plural ? 'were' : 'was'} ${x.v.pp} by ${who(t, x.who).name}`;
      return {
        role_es: 'El que cuenta qué se hizo (y por quién)',
        connect_es: 'Pone el foco en las cosas: qué se preparó, por quién… y qué no se ha encontrado.',
        scene: `Everything was prepared: ${pv(x0).replace(/^./, (s) => s.toLowerCase())}, and ${pv(x2).replace(/^./, (s) => s.toLowerCase())}. But where **was** ${t.missing.short} **left**? ${cap(t.missing.short)} **hasn't been found** yet!`,
        easy: `${pv(x0)}.`,
        model: [`${plain(x0)}.`, `${plain(x3)}.`, `${cap(t.missing.short)} hasn't been found yet.`],
        ladder: [
          L('Reconoce', `${x0.plural ? 'Were' : 'Was'} ${x0.obj} ${x0.v.pp} by ${who(t, x0.who).name}?`, `Yes, ${x0.plural ? 'they were' : 'it was'}.`),
          L('Responde', `Say it in the passive: "${who(t, x1.who).name} ${x1.v.past} ${x1.obj}."`, `${plain(x1)}.`),
          L('Produce', `Say what was done for ${t.event.name} with the passive.`, `${plain(x2)}.`),
          L('Pregunta', 'Ask a classmate a passive question: "When was ... built?"', 'When was your school built? — It was built in 1990.'),
        ],
        everyone: { q: `Who ${x0.v.past} ${x0.obj}?`, a: `${who(t, x0.who).name}.` },
        relay: `${plain(x0)}, but ${t.missing.short} hasn't been found!`,
        ask: { q: `Who ${x0.plural ? 'were' : 'was'} ${x0.obj} ${x0.v.pp} by?`, a: `By ${who(t, x0.who).name}.` },
        hook: `${plain(x0)}, but ${t.missing.short} hasn't been found yet!`,
        close: `${cap(t.missing.short)} was found ${sp(t.missing.found)}!`,
        mission_en: 'Write the report of what was done: 3 sentences in the passive.',
        success_es: 'be + participio (was made, were bought) y by + quién lo hizo.',
        board: ['be + participio', 'It was made by... · They were bought by...', "It hasn't been found yet."],
      };
    },
  },
  {
    id: 'reported',
    name_es: 'Estilo indirecto',
    phase: 4,
    chain: 21,
    test: /reported speech|indirect speech|reported questions|reporting|tell.{0,8}say|say.{0,8}tell|estilo indirecto|discurso indirecto|said that|told .{0,10}that/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const lb = who(t, t.missing.lastBy);
      return {
        role_es: 'El cronista que cuenta lo que dijo cada uno',
        connect_es: 'Al final narra la historia como un periodista: lo que dijo cada personaje.',
        scene: `The next day, ${c.name} tells the story: "${lb.name} **said that** ${t.missing.short} **was** ${sp(t.missing.last)}. ${b.name} **told** us **that** ${subj(b)} **was** very ${b.feel}, and ${a.name} **asked** where ${t.missing.short} **was**."`,
        easy: `${lb.name} **said that** ${t.missing.short} **was** ${sp(t.missing.last)}.`,
        model: [`${lb.name} said that ${mIt(t)} was ${sp(t.missing.last)}.`, `${b.name} told us that ${subj(b)} was ${b.feel}.`, `${a.name} asked where ${mIt(t)} was.`],
        ladder: [
          L('Reconoce', `"${lb.name} said that ${mIt(t)} was ${sp(t.missing.last)}." Direct or reported speech?`, 'Reported speech.'),
          L('Responde', `${b.name} said: "I am ${b.feel}." Report it.`, `${b.name} said that ${subj(b)} was ${b.feel}.`),
          L('Produce', `Report what ${c.name} said: "We will find ${mObj(t)}."`, `${c.name} said that they would find ${mObj(t)}.`),
          L('Pregunta', 'Ask a classmate what their partner said, and report the answer.', 'What did your partner say? — They said that they were tired.'),
        ],
        everyone: { q: `What did ${lb.name} say?`, a: `That ${mIt(t)} was ${sp(t.missing.last)}.` },
        relay: `${lb.name} said that ${t.missing.short} was ${sp(t.missing.last)}!`,
        ask: { q: `What did ${b.name} tell you?`, a: `${Subj(b)} told me that ${subj(b)} was ${b.feel}.` },
        hook: `${lb.name} said that ${t.missing.short} was ${sp(t.missing.last)}...`,
        close: `${a.name} said that it was the best day of the year!`,
        mission_en: 'Write the newspaper story: report what 3 characters said.',
        success_es: 'said / told + that + tiempo un paso atrás (is → was, will → would).',
        board: ['say → said (that) · tell somebody → told me (that)', 'is → was · will → would · can → could', 'asked + where/if + sujeto + verbo'],
      };
    },
  },
  {
    id: 'relative',
    name_es: 'Cláusulas relativas',
    phase: 0,
    chain: 11,
    test: /relative clauses?|relative pronouns?|relative structures|whereby|who,? which|which,? that|defining|non-defining|\bwhose\b|cl[aá]usulas? relativas?|pronombres relativos/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const rel = t.missing.pron === 'it' ? 'which' : 'who';
      return {
        role_es: 'El que identifica a cada uno',
        connect_es: 'Identifica personajes y cosas con who / which / that, como en un juego de "¿quién es?".',
        scene: `${a.name} is the person **who** ${a.looks}. ${b.name} is the one **who** ${b.looks}. ${cap(t.missing.short)}, **${rel}** is ${t.missing.desc}, is the ${t.missing.pron === 'it' ? 'thing' : 'one'} **that** everybody is looking for.`,
        easy: `${a.name} is the person **who** ${a.looks}.`,
        model: [`${a.name} is the person who ${a.looks}.`, `${cap(t.missing.short)} is the ${t.missing.pron === 'it' ? 'thing' : 'one'} that everybody wants.`, `${c.name} is the one who ${c.looks}.`],
        ladder: [
          L('Reconoce', `Who is the person who ${c.looks}?`, `${c.name}.`),
          L('Responde', `What is ${t.missing.short} like?`, `${cap(mIt(t))} is ${t.missing.desc}.`),
          L('Produce', `Describe ${b.name} with "who".`, `${b.name} is the person who ${b.looks}.`),
          L('Pregunta', 'Play "Who is it?": ask a classmate with a relative clause.', `Who is the person who ${a.looks}? — It's ${a.name}.`),
        ],
        everyone: { q: `Who is the person who ${a.looks}?`, a: `${a.name}.` },
        relay: `We need ${t.missing.short}, ${rel} is ${t.missing.desc}!`,
        ask: { q: `Who is the person who ${b.looks}?`, a: `It's ${b.name}.` },
        hook: `${cap(t.missing.short)}, ${rel} is ${t.missing.desc}, is missing!`,
        close: `The person who found ${mObj(t)} is the hero of the day!`,
        mission_en: 'Write 3 "Who is it?" clues with who / which / that.',
        success_es: 'who para personas, which para cosas, that para ambas.',
        board: ['who = personas · which = cosas · that = ambas', 'where = lugares · whose = de quién', 'She is the person who...'],
      };
    },
  },
  {
    id: 'quant',
    name_es: 'Cuantificadores · how much / how many',
    phase: 2,
    chain: 15,
    test: /quantifiers?|cuantificadores|countable|uncountable|non-?count|count nouns|expressions? of quantity|contables|incontables|how much|how many|some.{0,4}any|a lot of|a few|a little|much.{0,4}many/i,
    build: ({ t }) => {
      const [t0, t1, t2] = t.things;
      const m = t.mass;
      const ans = m.much === 'not much' ? "There isn't much." : `There is ${m.much === 'a lot of' ? 'a lot' : 'a little'}.`;
      return {
        role_es: 'El que cuenta y revisa cantidades',
        connect_es: 'Hace el inventario: cuánto hay de cada cosa (y que falta lo más importante).',
        scene: `"**How many** ${t0.name} are there?" "There are ${t0.n}." "**How much** ${m.name} is there ${m.where}?" "${ans}" There are **some** ${t1.name} ${sp(t1.spot)}, but there's no ${bare(t.missing.short)}!`,
        easy: `"**How many** ${t0.name} are there?" "${cap(t0.n)}."`,
        model: [`How many ${t0.name} are there? ${cap(t0.n)}.`, `How much ${m.name} is there? ${ans}`, `There are some ${t1.name}.`],
        ladder: [
          L('Reconoce', `${cap(m.name)}: countable or uncountable?`, `Uncountable (how much ${m.name}).`),
          L('Responde', `How many ${t0.name} are there?`, `There are ${t0.n}.`),
          L('Produce', 'Describe the place with "some" and "any".', `There are some ${t1.name}. There aren't any ${t2.name} ${sp(t.missing.decoys[0])}.`),
          L('Pregunta', 'Ask a classmate "How much...? / How many...?"', `How many ${t2.name} are there? — There are ${t2.n}.`),
        ],
        everyone: { q: `How many ${t0.name} are there?`, a: `${cap(t0.n)}.` },
        relay: `There are ${t0.n} ${t0.name}, but no ${bare(t.missing.short)}!`,
        ask: { q: `How much ${m.name} is there?`, a: ans },
        hook: `We have ${t0.n} ${t0.name}, but no ${bare(t.missing.short)}!`,
        close: `Now we have everything: a lot of happy people!`,
        mission_en: 'Write the shopping/inventory list with how much / how many, some / any.',
        success_es: 'how many + plural, how much + incontable; some en afirmativas, any en negativas y preguntas.',
        board: ['How many + plural? · How much + incontable?', 'some en afirmativas · any en negativas y preguntas', 'a lot of · a few (contable) · a little (incontable)'],
      };
    },
  },
  {
    id: 'compare',
    name_es: 'Comparativos y superlativos',
    phase: 0,
    chain: 7,
    test: /comparative|superlative|comparisons?|comparativ|superlativ|-er than|\bthan\b|the most|as .{1,15} as/i,
    build: ({ t }) => {
      const [a] = t.cast;
      const [c0, c1] = t.compare;
      const A0 = cap(c0.a);
      const A1 = cap(c1.a);
      return {
        role_es: 'El que compara',
        connect_es: 'Compara lugares, equipos y cosas de la historia: qué es más grande, mejor o el más importante.',
        scene: `${A0} **${be(c0.a)} ${c0.er} than** ${c0.b}, and ${c1.a} **${be(c1.a)} ${c1.er} than** ${c1.b}. For ${a.name}, ${c1.a} ${be(c1.a)} **${c1.est}** ${c1.group}... but today ${t.missing.short} is **the most important** thing!`,
        easy: `${A0} **${be(c0.a)} ${c0.er} than** ${c0.b}.`,
        model: [`${A0} ${be(c0.a)} ${c0.er} than ${c0.b}.`, `${A1} ${be(c1.a)} ${c1.est} ${c1.group}.`, `${cap(t.missing.short)} is the most important thing today.`],
        ladder: [
          L('Reconoce', `Is ${c0.a} ${c0.er} than ${c0.b}?`, `Yes, ${c0.a} ${be(c0.a)} ${c0.er} than ${c0.b}.`),
          L('Responde', `Which is ${c1.er}: ${c1.a} or ${c1.b}?`, `${A1} ${be(c1.a)} ${c1.er} than ${c1.b}.`),
          L('Produce', 'Compare two things in the story with "-er than" or "more ... than".', `${A0} ${be(c0.a)} ${c0.er} than ${c0.b}.`),
          L('Pregunta', `Ask a classmate "What is ${c0.est} ${c0.group}?"`, `What is ${c0.est} ${c0.group}? — ${A0}!`),
        ],
        everyone: { q: `Which is ${c0.er}: ${c0.a} or ${c0.b}?`, a: `${A0}.` },
        relay: `${A0} ${be(c0.a)} ${c0.er} than ${c0.b}!`,
        ask: { q: `What is ${c1.est} ${c1.group}?`, a: `${A1}!` },
        hook: `Today ${t.missing.short} is the most important thing of all!`,
        close: `This is the best day of the year!`,
        mission_en: 'Write 2 comparisons and 1 superlative about the story.',
        success_es: 'adjetivo-er / more + adjetivo + than; the + -est / the most.',
        board: ['corto: bigger than · the biggest', 'largo: more delicious than · the most delicious', 'good → better → the best · bad → worse → the worst'],
      };
    },
  },
  {
    id: 'requests',
    name_es: 'Peticiones corteses',
    phase: 3,
    chain: 10,
    test: /requests?|would you mind|could you|peticiones|pedir (un )?favor/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const d2 = t.missing.decoys[2];
      return {
        role_es: 'El que pide ayuda con cortesía',
        connect_es: `Consigue ayuda para la búsqueda pidiendo favores con could you / would you mind.`,
        scene: `${a.name} knocks on ${c.name}'s door. "**Could you** help us, please? **Would you mind looking** ${sp(d2)}?" "Of course!" "And **can you** call ${b.name}, please?"`,
        easy: `"**Could you** help us, please?"`,
        model: ['Could you help us, please?', `Would you mind looking ${sp(d2)}?`, 'Can you call the neighbors, please?'],
        ladder: [
          L('Reconoce', 'Which is more polite: "Help me!" or "Could you help me, please?"', 'Could you help me, please?'),
          L('Responde', `${a.name} asks: "Could you look ${sp(d2)}, please?" Answer politely.`, 'Sure! / Of course. / Sorry, I can\'t right now.'),
          L('Produce', `Ask ${c.name} politely to ${t.offers.act}.`, `Could you ${t.offers.act}, please?`),
          L('Pregunta', 'Ask a classmate for a favor with "Would you mind + -ing?"', 'Would you mind opening the window? — No, not at all.'),
        ],
        everyone: { q: `What does ${a.name} ask ${c.name}?`, a: 'Could you help us, please?' },
        relay: `Could you help us look for ${t.missing.short}, please?`,
        ask: { q: `Would you mind looking ${sp(d2)}?`, a: 'No problem!' },
        hook: `Not yet! Could you help us, please?`,
        close: `Thank you so much for your help!`,
        mission_en: 'Write 3 polite requests for the helpers (Can / Could you...? Would you mind...?).',
        success_es: "Could / Can you + verbo base, please? · Would you mind + verbo-ing?",
        board: ['Can / Could you + verbo, please?', 'Would you mind + verbo-ing?', "Sure! · Of course · Sorry, I can't."],
      };
    },
  },
  {
    id: 'indefinite',
    name_es: 'Pronombres indefinidos',
    phase: 2,
    chain: 6,
    test: /indefinite pronouns?|pronombres indefinidos|somebody|someone|anything|nobody|everywhere|something/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const it = mIt(t);
      return {
        role_es: 'El que busca por todas partes',
        connect_es: 'La búsqueda vive de nobody / everywhere / something: nadie sabe nada y buscan en todas partes.',
        scene: `**Nobody** knows where ${t.missing.short} is. ${a.name} and ${b.name} look **everywhere**, but they can't find ${mObj(t)} **anywhere**. "Is there **anything** ${sp(t.missing.decoys[0])}?" "No, **nothing**." "**Somebody** must know!"`,
        easy: `**Nobody** knows where ${t.missing.short} is.`,
        model: [`Nobody knows where ${it} is.`, 'They look everywhere.', `There is nothing ${sp(t.missing.decoys[0])}.`],
        ladder: [
          L('Reconoce', '"Nobody knows." How many people know?', 'Zero: no people.'),
          L('Responde', `Where do ${a.name} and ${b.name} look?`, 'Everywhere.'),
          L('Produce', 'Use "somebody", "nothing" and "everywhere" in the story.', `Somebody knows. There is nothing ${sp(t.missing.decoys[1])}. We looked everywhere.`),
          L('Pregunta', 'Ask a classmate "Is there anything / anybody...?"', 'Is there anything in your bag? — Yes, something! / No, nothing.'),
        ],
        everyone: { q: `Does anybody know where ${t.missing.short} is?`, a: 'No, nobody knows.' },
        relay: `Nobody knows where ${t.missing.short} is, and we looked everywhere!`,
        ask: { q: `Is there anything ${sp(t.missing.decoys[1])}?`, a: 'No, nothing.' },
        hook: 'Nobody knows! We looked everywhere.',
        close: `Somebody found ${mObj(t)}, and everybody is happy!`,
        mission_en: 'Write 3 sentences for the search with somebody / anything / nobody / everywhere.',
        success_es: 'some- en afirmativas, any- en negativas y preguntas, no- con verbo afirmativo.',
        board: ['some-: somebody, something, somewhere', 'any-: anybody? not anything', 'no-: nobody, nothing · every-: everybody, everywhere'],
      };
    },
  },
  {
    id: 'sequence',
    name_es: 'Secuencia y cláusulas de tiempo',
    phase: 4,
    chain: 19,
    test: /sequence|sequencing|secuencia|first,? then|after that|adverbial clauses of time|time clauses|cl[aá]usulas de tiempo|connectors? of time/i,
    build: ({ t }) => {
      const lb = who(t, t.missing.lastBy);
      const [d0, d1] = t.missing.decoys;
      const o = mObj(t);
      return {
        role_es: 'El narrador que ordena la historia',
        connect_es: 'Al final vuelve a contar toda la historia en orden: first, then, after that, finally (y when / before / after).',
        scene: `${t.cast[2].name} tells the story: "**First**, ${lb.name} saw ${t.missing.short} ${sp(t.missing.last)}. **Then**, ${mIt(t)} disappeared! **After** we looked ${sp(d0)}, we looked ${sp(d1)}. **Finally**, we found ${o} ${sp(t.missing.found)}."`,
        easy: `**First**, ${t.missing.short} disappeared. **Finally**, we found ${o}!`,
        model: [`First, ${lb.name} saw ${o} ${sp(t.missing.last)}.`, `Then, we looked ${sp(d0)}.`, `Finally, we found ${o}.`],
        ladder: [
          L('Reconoce', 'What happened first?', `${lb.name} saw ${o} ${sp(t.missing.last)}.`),
          L('Responde', 'What happened finally?', `They found ${o} ${sp(t.missing.found)}.`),
          L('Produce', 'Tell the story in 3 steps with first, then and finally.', `First, ${mIt(t)} disappeared. Then, they looked ${sp(d0)}. Finally, they found ${o}.`),
          L('Pregunta', 'Ask a classmate "What did you do first this morning?"', 'What did you do first this morning? — First, I had breakfast. Then...'),
        ],
        everyone: { q: 'What happened first?', a: `${cap(t.missing.short)} disappeared.` },
        relay: `First, ${t.missing.short} disappeared. Then, everybody looked for ${o}!`,
        ask: { q: 'What happened after that?', a: `After that, we looked ${sp(d0)}.` },
        hook: 'First we have a problem... then we find the solution!',
        close: `Finally, ${t.event.name} was perfect!`,
        mission_en: 'Write the story in 4 steps: first, then, after that, finally.',
        success_es: 'Ordena los hechos con conectores de secuencia y when / before / after.',
        board: ['First, ... · Then, ... · After that, ... · Finally, ...', 'when / before / after + oración', 'After we looked..., we...'],
      };
    },
  },
  {
    id: 'reason',
    name_es: 'Because / so',
    phase: 1,
    chain: 12,
    test: /\bbecause\b|clauses? of reason|reason and (result|condition)|\bso\b.{0,6}(because|result)|porque|causa y efecto|cause and effect/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      return {
        role_es: 'El que explica por qué',
        connect_es: 'Explica las causas y consecuencias de la historia con because y so.',
        scene: `${a.name} is ${a.feel} **because** ${t.missing.short} isn't here. ${cap(t.event.name)} is on ${t.event.day}, **so** they need ${mObj(t)}! ${b.name} wants to help **because** ${subj(b)} is ${b.trait}.`,
        easy: `${a.name} is ${a.feel} **because** ${t.missing.short} isn't here.`,
        model: [`${a.name} is ${a.feel} because ${t.missing.short} isn't here.`, `They need help, so they call their friends.`, `${b.name} helps because ${subj(b)} is ${b.trait}.`],
        ladder: [
          L('Reconoce', `Why is ${a.name} ${a.feel}?`, `Because ${t.missing.short} isn't here.`),
          L('Responde', `Why does ${b.name} want to help?`, `Because ${subj(b)} is ${b.trait}.`),
          L('Produce', 'Finish: "We need help, so..."', '..., so we call our friends.'),
          L('Pregunta', 'Ask a classmate "Why...?" and answer with "because".', 'Why are you studying English? — Because I want to travel.'),
        ],
        everyone: { q: `Why is ${a.name} ${a.feel}?`, a: `Because ${t.missing.short} isn't here.` },
        relay: `${a.name} is ${a.feel} because ${t.missing.short} isn't here!`,
        ask: { q: `Why does ${b.name} help?`, a: `Because ${subj(b)} is ${b.trait}.` },
        hook: `No, because ${t.missing.short} isn't here!`,
        close: `Everybody is happy because ${t.missing.short} is back!`,
        mission_en: 'Write 2 sentences with "because" (reason) and 1 with "so" (result).',
        success_es: 'because + causa; so + consecuencia.',
        board: ['because = porque (causa)', 'so = así que (consecuencia)', 'Why...? — Because...'],
      };
    },
  },
  {
    id: 'indirect_q',
    name_es: 'Preguntas indirectas',
    phase: 2,
    chain: 1,
    test: /indirect (requests? and )?questions?|embedded questions?|preguntas indirectas|do you know where|could you tell me|i wonder/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      return {
        role_es: 'El investigador cortés',
        connect_es: 'Pregunta a los vecinos con cortesía: do you know where… / could you tell me when…',
        scene: `${a.name} asks the neighbors: "**Do you know where** ${t.missing.short} **is**? **Could you tell me when** you saw ${mObj(t)}?" ${c.name} thinks: "**I wonder if** ${b.name} knows."`,
        easy: `"**Do you know where** ${t.missing.short} **is**?"`,
        model: [`Do you know where ${t.missing.short} is?`, `Could you tell me when ${t.event.name} is?`, `I wonder if ${b.name} knows.`],
        ladder: [
          L('Reconoce', 'Which is correct: "Do you know where is it?" or "Do you know where it is?"', 'Do you know where it is?'),
          L('Responde', `Make it polite: "Where is ${t.missing.short}?"`, `Do you know where ${t.missing.short} is?`),
          L('Produce', `Ask ${c.name} politely when ${t.event.name} is.`, `Could you tell me when ${t.event.name} is?`),
          L('Pregunta', 'Ask a classmate an indirect question.', "Do you know what time it is? — Yes, it's ten o'clock."),
        ],
        everyone: { q: `Do you know where ${t.missing.short} is?`, a: "No, I don't know where it is." },
        relay: `Excuse me, do you know where ${t.missing.short} is?`,
        ask: { q: `Could you tell me when ${t.event.name} is?`, a: `It's on ${t.event.day} at ${t.event.time}.` },
        hook: `I don't know. Do you know where ${t.missing.short} is?`,
        close: `Now we know where ${mIt(t)} was: ${sp(t.missing.found)}!`,
        mission_en: 'Write 3 polite questions for the neighbors (Do you know...? Could you tell me...?).',
        success_es: 'Después de "Do you know / Could you tell me", el orden es sujeto + verbo (where it is).',
        board: ['Do you know where + sujeto + verbo?', 'Could you tell me when / what / if...?', 'I wonder if...'],
      };
    },
  },
  {
    id: 'tags',
    name_es: 'Question tags',
    phase: 2,
    chain: 2,
    test: /tag questions?|question tags?|preguntas? (de )?confirmaci[oó]n|coletillas/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      const it = mIt(t);
      return {
        role_es: 'El que confirma la información',
        connect_es: 'Confirma cada pista con question tags antes de seguir buscando.',
        scene: `"${cap(t.missing.short)} was ${sp(t.missing.last)}, **wasn't ${it}**?" asks ${a.name}. "Yes. But ${it} isn't there now, **is ${it}**?" "You didn't move ${mObj(t)}, **did you**, ${b.name}?"`,
        easy: `"${cap(t.missing.short)} isn't here, **is ${it}**?"`,
        model: [`${cap(t.missing.short)} was ${sp(t.missing.last)}, wasn't ${it}?`, `You didn't move ${mObj(t)}, did you?`, `${cap(t.event.name)} is on ${t.event.day}, isn't it?`],
        ladder: [
          L('Reconoce', `"${b.name} is ${b.trait}, isn't ${subj(b)}?" Is the speaker asking for new information or for confirmation?`, 'For confirmation.'),
          L('Responde', `Complete: "${cap(t.event.name)} is on ${t.event.day}, ...?"`, "isn't it?"),
          L('Produce', `Make a tag question about ${t.missing.short}.`, `${cap(t.missing.short)} isn't here, is ${it}?`),
          L('Pregunta', 'Check information about a classmate with a tag question.', "You like coffee, don't you? — Yes, I do."),
        ],
        everyone: { q: `${cap(t.missing.short)} isn't here, is ${it}?`, a: `No, ${it} isn't.` },
        relay: `${cap(t.missing.short)} was ${sp(t.missing.last)}, wasn't ${it}?`,
        ask: { q: `You didn't move ${t.missing.short}, did you?`, a: "No, I didn't!" },
        hook: `${cap(t.missing.short)} isn't here, is ${it}?`,
        close: `It was a great day, wasn't it?`,
        mission_en: 'Write 3 tag questions to check the facts of the story.',
        success_es: 'Afirmativa → tag negativo; negativa → tag positivo, con el mismo auxiliar.',
        board: ["It's here, isn't it? · It isn't here, is it?", 'You saw it, didn\'t you?', 'Mismo auxiliar + pronombre'],
      };
    },
  },
  {
    id: 'contrast',
    name_es: 'Contraste · although / however',
    phase: 2,
    chain: 13,
    test: /contrast|concession|contrasting|although|however|even though|despite|in spite of|contraste|concesi[oó]n/i,
    build: ({ t }) => {
      const [a, b] = t.cast;
      return {
        role_es: 'El que muestra el contraste',
        connect_es: 'Muestra la tensión de la historia: lo intentan todo, pero el problema sigue.',
        scene: `**Although** they look everywhere, they can't find ${t.missing.short}. ${a.name} is ${a.feel}; **however**, ${b.name} stays positive. They are tired, **but** they don't give up. **Despite** the problem, ${t.event.name} is still on!`,
        easy: `They look everywhere, **but** they can't find ${mObj(t)}.`,
        model: [`Although they look everywhere, they can't find ${mObj(t)}.`, `${a.name} is ${a.feel}; however, ${b.name} stays positive.`, 'Despite the problem, they continue.'],
        ladder: [
          L('Reconoce', 'Which word shows contrast: because, although or so?', 'Although.'),
          L('Responde', `Join with "although": "They look everywhere. They can't find ${mObj(t)}."`, `Although they look everywhere, they can't find ${mObj(t)}.`),
          L('Produce', `Use "however" to compare ${a.name} and ${b.name}.`, `${a.name} is ${a.feel}; however, ${b.name} stays positive.`),
          L('Pregunta', 'Ask a classmate about their city and answer with "although".', 'What is your city like? — Although it is small, it is beautiful.'),
        ],
        everyone: { q: `Do they find ${t.missing.short}?`, a: 'No, not yet.' },
        relay: `Although we look everywhere, we can't find ${t.missing.short}!`,
        ask: { q: `How does ${b.name} feel, although there is a problem?`, a: `${Subj(b)} stays positive.` },
        hook: `Although we have a problem, we don't give up!`,
        close: `Although it was a difficult day, it ended perfectly.`,
        mission_en: 'Write 2 sentences with although / however / despite about the story.',
        success_es: 'although + oración; however entre oraciones (con ; o punto); despite + sustantivo / -ing.',
        board: ['although + sujeto + verbo', 'However, ... (nueva oración)', 'despite / in spite of + sustantivo o -ing'],
      };
    },
  },
  {
    id: 'phrasal',
    name_es: 'Phrasal verbs',
    phase: 2,
    chain: 9,
    test: /phrasal verbs?|verbos frasales/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      return {
        role_es: 'El que narra con phrasal verbs',
        connect_es: 'La búsqueda está llena de phrasal verbs: look for, give up, find out, turn up…',
        scene: `${a.name} and ${b.name} **look for** ${t.missing.short} all morning. They are tired, but they don't **give up**. "Let's **find out** what happened," says ${c.name}. "Don't worry. ${cap(mIt(t))} will **turn up**!"`,
        easy: `They **look for** ${t.missing.short}. They don't **give up**.`,
        model: [`They look for ${t.missing.short}.`, "They don't give up.", 'Let\'s find out what happened.'],
        ladder: [
          L('Reconoce', 'What does "look for" mean in Spanish?', 'Buscar.'),
          L('Responde', `Do ${a.name} and ${b.name} give up?`, "No, they don't give up."),
          L('Produce', 'Use "find out" and "look for" in a sentence about the story.', `They want to find out where ${mIt(t)} is, so they look for ${mObj(t)} everywhere.`),
          L('Pregunta', 'Ask a classmate a question with a phrasal verb.', 'What time do you get up? — I get up at six.'),
        ],
        everyone: { q: `What are they looking for?`, a: `${cap(t.missing.short)}.` },
        relay: `We look for ${t.missing.short}, and we never give up!`,
        ask: { q: 'Do you give up easily?', a: 'No, I never give up!' },
        hook: `Not yet, but we won't give up!`,
        close: `${cap(t.missing.short)} turned up ${sp(t.missing.found)}!`,
        mission_en: 'Write 3 sentences about the search with phrasal verbs (look for, give up, find out, turn up...).',
        success_es: 'Usa phrasal verbs con su significado correcto (y el objeto en el lugar correcto si son separables).',
        board: ['look for = buscar · give up = rendirse', 'find out = averiguar · turn up = aparecer', 'pick up · put away · look after'],
      };
    },
  },
  {
    id: 'purpose',
    name_es: 'Propósito · to / so that',
    phase: 3,
    chain: 15,
    test: /purpose|prop[oó]sito|in order to|so that|para qu[eé]|infinitives? (of|for) purpose/i,
    build: ({ t }) => {
      const [a, b, c] = t.cast;
      const d2 = t.missing.decoys[2];
      return {
        role_es: 'El que explica para qué hace cada uno las cosas',
        connect_es: 'Explica el plan de ayuda: cada personaje hace algo con un propósito.',
        scene: `${a.name} calls the neighbors **to ask** for help. ${b.name} goes to ${d2.place} **to look** for ${t.missing.short}, and ${c.name} writes a message **so that** everybody knows.`,
        easy: `${a.name} calls the neighbors **to ask** for help.`,
        model: [`${a.name} calls the neighbors to ask for help.`, `${b.name} goes to ${d2.place} to look for ${mObj(t)}.`, 'I study English to travel.'],
        ladder: [
          L('Reconoce', `Why does ${a.name} call the neighbors?`, 'To ask for help.'),
          L('Responde', `Why does ${b.name} go to ${d2.place}?`, `To look for ${t.missing.short}.`),
          L('Produce', 'Say why you study English, with "to".', 'I study English to get a better job.'),
          L('Pregunta', 'Ask a classmate "Why do you...?" and answer with "to".', 'Why do you get up early? — To go to the gym.'),
        ],
        everyone: { q: `Why does ${a.name} call the neighbors?`, a: 'To ask for help.' },
        relay: `We call the neighbors to ask for help!`,
        ask: { q: 'Why do you study English?', a: 'To travel / to get a better job.' },
        hook: `Not yet! We are here to find ${t.missing.short}.`,
        close: `We came here to celebrate, and we did!`,
        mission_en: 'Write the help plan: 3 actions with "to" or "so that".',
        success_es: 'to + verbo base / in order to / so that + oración para el propósito.',
        board: ['to + verbo (para)', 'in order to + verbo', 'so that + sujeto + can / will'],
      };
    },
  },
  {
    id: 'articles',
    name_es: 'Artículos a / an / the',
    phase: 0,
    chain: 3,
    test: /articles?\b|art[ií]culos?|\ba,? an,? (and )?the\b/i,
    build: ({ t }) => {
      const noun = t.missing.pron === 'it' ? bare(t.missing.short) : 'dog';
      const art = /^[aeiou]/i.test(t.missing.adj) ? 'an' : 'a';
      const wrong = art === 'a' ? 'an' : 'a';
      const [t0] = t.things;
      return {
        role_es: 'El que presenta las cosas',
        connect_es: `Presenta el objeto perdido y el lugar: primero "${art} ${t.missing.adj} ${noun}", después "the ${noun}".`,
        scene: `There is **a** problem ${t.at}. The family has **${art}** ${t.missing.adj} ${noun}, and **the** ${noun} is very important. But now **the** ${noun} is missing! **The** ${t0.name} are ${sp(t0.spot)}, but where is ${t.missing.short}?`,
        easy: `It is **${art}** ${t.missing.adj} ${noun}. **The** ${noun} is missing!`,
        model: [`It's ${art} ${t.missing.adj} ${noun}.`, `The ${noun} is missing.`, `The ${t0.name} are ${sp(t0.spot)}.`],
        ladder: [
          L('Reconoce', `"${art} ${t.missing.adj} ${noun}" or "${wrong} ${t.missing.adj} ${noun}"?`, `${cap(art)} ${t.missing.adj} ${noun}.`),
          L('Responde', `Complete: "There are ${t0.n} ${t0.name}. ___ ${t0.name} are ${sp(t0.spot)}."`, 'The.'),
          L('Produce', `Describe ${t.missing.short} with "a / an" and "the".`, `It's ${art} ${t.missing.adj} ${noun}. The ${noun} is ${t.missing.desc}.`),
          L('Pregunta', 'Ask a classmate "Do you have a / an...?"', 'Do you have an umbrella? — Yes, I do.'),
        ],
        everyone: { q: `Is it ${art} ${t.missing.adj} ${noun}?`, a: 'Yes, it is.' },
        relay: `It's ${art} ${t.missing.adj} ${noun}, and the ${noun} is missing!`,
        ask: { q: `Where are the ${t0.name}?`, a: `They are ${sp(t0.spot)}.` },
        hook: `No! The ${noun} is missing!`,
        close: `The ${noun} is here, and it is a perfect day!`,
        mission_en: 'Write 3 sentences about the objects in the story with a / an / the.',
        success_es: 'a/an la primera vez (an antes de vocal), the cuando ya sabemos cuál.',
        board: ['a + consonante · an + vocal (an old box)', 'the = ya sabemos cuál', 'Sin artículo: plurales en general'],
      };
    },
  },
  {
    id: 'can',
    name_es: 'Can / can\'t (habilidad)',
    phase: 3,
    chain: 16,
    test: /\bcan\b|can'?t|cannot|ability|abilities|habilidad(es)?|\bpoder\b|could for (past )?ability/i,
    build: ({ t }) => {
      const cw = who(t, t.can.who);
      const asker = t.cast[(t.can.who + 1) % 3];
      return {
        role_es: 'El que reparte las tareas según lo que cada uno sabe hacer',
        connect_es: 'Organiza la ayuda: quién puede hacer qué para resolver el problema.',
        scene: `${cw.name} **can** ${t.can.yes}, but ${subj(cw)} **can't** ${t.can.no}. ${asker.name} asks: "**Can** you help us find ${t.missing.short}?" "Yes, I **can**!"`,
        easy: `${cw.name} **can** ${t.can.yes}.`,
        model: [`${cw.name} can ${t.can.yes}.`, `${Subj(cw)} can't ${t.can.no}.`, 'Can you help us? Yes, I can!'],
        ladder: [
          L('Reconoce', `Can ${cw.name} ${t.can.yes}?`, `Yes, ${subj(cw)} can.`),
          L('Responde', `Can ${cw.name} ${t.can.no}?`, `No, ${subj(cw)} can't.`),
          L('Produce', `Say what you can and can't do to help ${t.cast[0].name}.`, "I can run fast. I can't drive."),
          L('Pregunta', 'Ask a classmate "Can you...?"', `Can you ${t.can.yes}? — Yes, I can. / No, I can't.`),
        ],
        everyone: { q: `Can ${cw.name} ${t.can.no}?`, a: `No, ${subj(cw)} can't.` },
        relay: `${cw.name} can ${t.can.yes}, but ${subj(cw)} can't ${t.can.no}!`,
        ask: { q: `Can you ${t.can.yes}?`, a: "Yes, I can. / No, I can't." },
        hook: `I can help! I can look ${sp(t.missing.decoys[2])}.`,
        close: `We can celebrate now!`,
        mission_en: 'Write the team list: who can do what (2 with "can", 1 with "can\'t").',
        success_es: 'can / can\'t + verbo base (sin to, sin -s).',
        board: ['can + verbo base (he can swim)', "can't = cannot", 'Can you...? — Yes, I can. / No, I can\'t.'],
      };
    },
  },
  {
    id: 'rules',
    name_es: 'Obligación y permiso',
    phase: 3,
    chain: 17,
    test: /\bmust\b|mustn'?t|have to|has to|don'?t have to|supposed to|expected to|necessity|obligation|prohibition|permission|allowed|deber|obligaci[oó]n|permiso|prohibici[oó]n|reglas|rules/i,
    build: ({ t }) => {
      const r = t.rules;
      return {
        role_es: 'El que pone las reglas',
        connect_es: `Pone orden en el caos: qué hay que hacer, qué está prohibido y qué está permitido ${t.at}.`,
        scene: `The rules ${t.at} are clear: you **must** ${r.must}, and you **mustn't** ${r.mustnt}. You **don't have to** ${r.dontHave}, but you **can** ${r.can}.`,
        easy: `You **mustn't** ${r.mustnt}.`,
        model: [`You must ${r.must}.`, `You mustn't ${r.mustnt}.`, `You don't have to ${r.dontHave}.`],
        ladder: [
          L('Reconoce', `Can you ${r.mustnt}?`, `No! You mustn't ${r.mustnt}.`),
          L('Responde', `Do you have to ${r.dontHave}?`, `No, you don't have to ${r.dontHave}.`),
          L('Produce', 'Write one new rule with "must" or "have to".', `You have to ${r.must}.`),
          L('Pregunta', 'Ask a classmate about rules at home or at work: "Do you have to...?"', 'Do you have to wear a uniform? — Yes, I do.'),
        ],
        everyone: { q: `Can you ${r.can}?`, a: 'Yes, you can.' },
        relay: `Remember: you mustn't ${r.mustnt}!`,
        ask: { q: `Do you have to ${r.dontHave}?`, a: "No, you don't." },
        hook: `Not yet! And remember: we must ${r.must}.`,
        close: `We followed the rules, and everything was perfect.`,
        mission_en: `Write the rules for ${t.event.name}: must, mustn't, don't have to, can.`,
        success_es: "must / have to (obligación), mustn't (prohibido), don't have to (no es necesario).",
        board: ['must / have to = obligación', "mustn't = prohibido", "don't have to = no es necesario · can = permitido"],
      };
    },
  },
  {
    id: 'should',
    name_es: 'Consejos · should',
    phase: 3,
    chain: 18,
    test: /should|advice|ought to|had better|suggestions?|sugerencias|recommendations?|consejos?|recomendaci|aconsejar/i,
    build: ({ t }) => {
      const aw = who(t, t.advice.who);
      const giver = t.cast[(t.advice.who + 1) % 3];
      return {
        role_es: 'El consejero',
        connect_es: `${aw.name} tiene un problema: con should / shouldn't le da consejos (y al grupo para la búsqueda).`,
        scene: `${aw.name} ${t.advice.problem}. ${giver.name} says: "You **should** ${t.advice.should}. You **shouldn't** ${t.advice.shouldnt}. And we **should** look ${sp(t.missing.decoys[2])}!"`,
        easy: `"You **should** ${t.advice.should}."`,
        model: [`You should ${t.advice.should}.`, `You shouldn't ${t.advice.shouldnt}.`, `We should look ${sp(t.missing.decoys[2])}.`],
        ladder: [
          L('Reconoce', `Should ${aw.name} ${t.advice.shouldnt}?`, `No, ${subj(aw)} shouldn't.`),
          L('Responde', `What should ${aw.name} do?`, `${Subj(aw)} should ${t.advice.should}.`),
          L('Produce', `Give ${aw.name} one more piece of advice.`, 'You should ask for help.'),
          L('Pregunta', 'Ask a classmate for advice: "I\'m nervous. What should I do?"', "I'm nervous. What should I do? — You should breathe and relax."),
        ],
        everyone: { q: `What should ${aw.name} do?`, a: `${Subj(aw)} should ${t.advice.should}.` },
        relay: `${aw.name}, you should ${t.advice.should}!`,
        ask: { q: `What should ${aw.name} do?`, a: `${Subj(aw)} should ${t.advice.should}.` },
        hook: `We should look ${sp(t.missing.decoys[2])}!`,
        close: `${aw.name} listened to the advice, and everything was OK.`,
        mission_en: 'Write 3 pieces of advice for the characters with should / shouldn\'t.',
        success_es: 'should / shouldn\'t + verbo base para dar consejos.',
        board: ['should + verbo base', "shouldn't = no deberías", 'What should I do?'],
      };
    },
  },
  {
    id: 'future',
    name_es: 'Futuro · going to / will',
    phase: 3,
    chain: 19,
    test: /going to|\bwill\b|future|futuro|plans?\b|planes|predictions?|predicci|ir a\b/i,
    build: ({ t }) => {
      const [x0, x1] = t.actions;
      const n0 = who(t, x0.who);
      const n1 = who(t, x1.who);
      const c = t.cast[2];
      return {
        role_es: 'El que hace el plan',
        connect_es: 'Organiza el plan de rescate: qué va a hacer cada uno y qué predicen que pasará.',
        scene: `They make a plan: ${n0.name} **is going to** ${x0.v.base} ${x0.obj}, and ${n1.name} **is going to** ${x1.v.base} ${x1.obj}. "Don't worry," says ${c.name}. "We **will** find ${t.missing.short}!"`,
        easy: `"We **are going to** find ${t.missing.short}!"`,
        model: [`${n0.name} is going to ${x0.v.base} ${x0.obj}.`, `I'm going to look ${sp(t.missing.decoys[0])}.`, `We will find ${mObj(t)}!`],
        ladder: [
          L('Reconoce', `Is ${n0.name} going to ${x0.v.base} ${x0.obj}?`, `Yes, ${subj(n0)} is.`),
          L('Responde', `What is ${n1.name} going to do?`, `${Subj(n1)} is going to ${x1.v.base} ${x1.obj}.`),
          L('Produce', `Make a plan to find ${t.missing.short} with "going to".`, `I'm going to look ${sp(t.missing.decoys[0])}.`),
          L('Pregunta', 'Ask a classmate "What are you going to do this weekend?"', "What are you going to do this weekend? — I'm going to visit my family."),
        ],
        everyone: { q: `What is ${n1.name} going to do?`, a: `${Subj(n1)} is going to ${x1.v.base} ${x1.obj}.` },
        relay: `Don't worry! We will find ${t.missing.short}!`,
        ask: { q: 'What are you going to do this weekend?', a: "I'm going to..." },
        hook: `We're going to find ${t.missing.short}, I promise!`,
        close: `Next year, we are going to do it again!`,
        mission_en: 'Write the plan: 3 sentences with "going to" (plans) and 1 with "will" (prediction).',
        success_es: 'be going to + verbo para planes; will + verbo para predicciones y promesas.',
        board: ['am / is / are going to + verbo = plan', 'will + verbo = predicción / promesa', "I'm not going to... · won't"],
      };
    },
  },
  {
    id: 'past_simple',
    name_es: 'Pasado simple',
    phase: 1,
    chain: 11,
    test: /past simple|simple past|pasado simple|was\s*\/\s*were|was and were|was,? were|regular verbs|irregular verbs|verbos (regulares|irregulares)|\bpasado\b|\bpast\b|\bdid\b|-ed\b/i,
    build: ({ t }) => {
      const [x0, , , x3] = t.actions;
      const n0 = who(t, x0.who);
      const n3 = who(t, x3.who);
      const lb = who(t, t.missing.lastBy);
      const b = t.before;
      return {
        role_es: 'El que cuenta qué pasó ayer',
        connect_es: 'Reconstruye lo que pasó antes del problema: dónde lo vieron por última vez.',
        scene: `Yesterday, ${n0.name} **${x0.v.past}** ${x0.obj}, and ${n3.name} **${x3.v.past}** ${x3.obj}. ${lb.name} **saw** ${t.missing.short} ${sp(t.missing.last)}. ${b.when}, ${b.subj} **${b.v.past}**. ${b.then}`,
        easy: `${lb.name} **saw** ${t.missing.short} ${sp(t.missing.last)}.`,
        model: [`${n0.name} ${x0.v.past} ${x0.obj}.`, `${lb.name} saw ${mObj(t)} ${sp(t.missing.last)}.`, `${cap(b.subj)} ${b.v.past}.`],
        ladder: [
          L('Reconoce', `Did ${n0.name} ${x0.v.base} ${x0.obj} yesterday?`, `Yes, ${subj(n0)} did.`),
          L('Responde', `Where did ${lb.name} see ${t.missing.short}?`, `${Subj(lb)} saw ${mObj(t)} ${sp(t.missing.last)}.`),
          L('Produce', `Tell what happened: ${b.when.toLowerCase()}, ${b.subj}...`, `${b.when}, ${b.subj} ${b.v.past}. ${b.then}`),
          L('Pregunta', `Ask ${lb.name} a question with "Did you...?"`, `Did you see ${mObj(t)} ${sp(t.missing.last)}? — Yes, I did.`),
        ],
        everyone: { q: `Where did ${lb.name} see ${t.missing.short}?`, a: `${cap(sp(t.missing.last))}.` },
        relay: `${lb.name} saw ${t.missing.short} ${sp(t.missing.last)} yesterday!`,
        ask: { q: `Where did ${lb.name} see ${t.missing.short}?`, a: `${Subj(lb)} saw ${mObj(t)} ${sp(t.missing.last)}.` },
        hook: `${lb.name} saw ${t.missing.short} ${sp(t.missing.last)} yesterday, but now ${mIt(t)} isn't there!`,
        close: `What a day! We looked everywhere and we found ${mObj(t)}.`,
        mission_en: 'Write the "what happened" part: 3 sentences in the past simple (one negative).',
        success_es: 'Verbos en pasado (regulares -ed e irregulares); did + verbo base en preguntas y negativas.',
        board: ['regular: look → looked · irregular: see → saw', "didn't + verbo base", 'Did you...? — Yes, I did.'],
      };
    },
  },
  {
    id: 'present_simple',
    name_es: 'Presente simple',
    phase: 0,
    chain: 6,
    test: /present simple|simple present|presente simple|routines?|rutinas?|daily|third person|tercera persona|adverbs of frequency|adverbios de frecuencia|always|usually/i,
    build: ({ t }) => {
      const r = who(t, t.routine.who);
      const [i0, i1, i2] = t.routine.items;
      return {
        role_es: 'El que cuenta la rutina de los personajes',
        connect_es: `Muestra el día normal de ${r.name}… para que se note que hoy todo es diferente.`,
        scene: `Every day, ${r.name} **${i0.s}**. ${Subj(r)} **${i1.s}**, and ${subj(r)} **${i2.s}**. ${Subj(r)} **doesn't** like surprises... but today is different!`,
        easy: `Every day, ${r.name} **${i0.s}**.`,
        model: [`${r.name} ${i0.s}.`, `${Subj(r)} doesn't like surprises.`, `Does ${subj(r)} ${i2.base}? Yes, ${subj(r)} does.`],
        ladder: [
          L('Reconoce', `Does ${r.name} ${i0.base}?`, `Yes, ${subj(r)} does.`),
          L('Responde', `What does ${r.name} do every day?`, `${Subj(r)} ${i1.s}.`),
          L('Produce', `Say two things ${r.name} does every day.`, `${Subj(r)} ${i0.s}, and ${subj(r)} ${i2.s}.`),
          L('Pregunta', 'Ask a classmate about their routine with "Do you...?"', `Do you ${i0.base}? — Yes, I do. / No, I don't.`),
        ],
        everyone: { q: `What does ${r.name} do every day?`, a: `${Subj(r)} ${i0.s}.` },
        relay: `Every day, ${r.name} ${i0.s}... but not today!`,
        ask: { q: `Does ${r.name} ${i2.base}?`, a: `Yes, ${subj(r)} does.` },
        hook: `Every day ${r.name} ${i0.s}, but today is different!`,
        close: `Tomorrow ${r.name} ${i0.s} again, but ${subj(r)} never forgets this day.`,
        mission_en: 'Write a character\'s daily routine: 3 sentences in the present simple (one negative).',
        success_es: 'Presente simple con -s en tercera persona; do/does en preguntas y negativas.',
        board: ['I / you / we / they work · he / she works', "doesn't + verbo base", 'Does she...? — Yes, she does.'],
      };
    },
  },
  {
    id: 'demonstratives',
    name_es: 'This / that / these / those',
    phase: 2,
    chain: 5,
    test: /\bthis,? that\b|this\s*\/\s*that|these,? (and )?those|demonstrativ/i,
    build: ({ t }) => {
      const [t0, t1] = t.things;
      return {
        role_es: 'El que señala las cosas',
        connect_es: 'En la búsqueda señala lo que ve cerca y lejos: ¿es esto lo que buscan?',
        scene: `"Look! **These** are the ${t0.name}, and **those** are the ${t1.name}." "And **that**? Is **that** ${t.missing.short}?" "No, it isn't. **This** is a box!"`,
        easy: `"**These** are the ${t0.name}."`,
        model: [`These are the ${t0.name}.`, `Those are the ${t1.name}.`, `Is that ${t.missing.short}?`],
        ladder: [
          L('Reconoce', `"These ${t0.name}" — near or far?`, 'Near (these = cerca, plural).'),
          L('Responde', 'Point far away: what are those?', `Those are the ${t1.name}.`),
          L('Produce', 'Point to things in the classroom with this / that / these / those.', 'This is my pen. Those are the windows.'),
          L('Pregunta', 'Ask a classmate "What\'s this / that in English?"', "What's this in English? — It's a ruler."),
        ],
        everyone: { q: 'What are these?', a: `They are the ${t0.name}.` },
        relay: `Look! These are the ${t0.name}, but where is ${t.missing.short}?`,
        ask: { q: "What's that?", a: `That's ${t.missing.short}!` },
        hook: `This isn't ${t.missing.short}! Where is it?`,
        close: `Look! This is ${t.missing.short}!`,
        mission_en: 'Label 4 things in the picture with this / that / these / those.',
        success_es: 'this/these = cerca, that/those = lejos; singular y plural.',
        board: ['this (cerca, 1) · these (cerca, +1)', 'that (lejos, 1) · those (lejos, +1)', 'What is this? · What are those?'],
      };
    },
  },
  {
    id: 'imperative',
    name_es: 'Imperativo · instrucciones',
    phase: 3,
    chain: 17,
    test: /imperatives?|imperativo|instructions|instrucciones|commands|[oó]rdenes|directions/i,
    build: ({ t }) => {
      const [a] = t.cast;
      const [d0, d1] = t.missing.decoys;
      return {
        role_es: 'El capitán que da instrucciones',
        connect_es: 'Dirige la búsqueda: da las órdenes que todos siguen.',
        scene: `${a.name} gives instructions: "**Look** ${sp(d0)}! **Check** ${sp(d1)}! **Don't** ${t.rules.mustnt}! **Be** quick!"`,
        easy: `"**Look** ${sp(d0)}!"`,
        model: [`Look ${sp(d0)}!`, `Don't ${t.rules.mustnt}!`, 'Please, help us!'],
        ladder: [
          L('Reconoce', `"Look ${sp(d0)}!" Is it an instruction or a question?`, 'An instruction.'),
          L('Responde', `What does ${a.name} say? Give one of the instructions.`, `Look ${sp(d0)}!`),
          L('Produce', `Give the team two instructions to find ${t.missing.short}, one with "Don't".`, `Check ${sp(d1)}! Don't ${t.rules.mustnt}!`),
          L('Pregunta', 'Give a classmate an instruction for the classroom.', 'Please, open the door. — OK!'),
        ],
        everyone: { q: `Where does ${a.name} say to look?`, a: `${cap(sp(d0))}.` },
        relay: `Look ${sp(d0)}! Don't ${t.rules.mustnt}!`,
        ask: { q: 'What do I do?', a: `Check ${sp(d1)}!` },
        hook: `Look ${sp(d0)}, quick!`,
        close: `Come here, everybody! Let's celebrate!`,
        mission_en: 'Write the instructions for the search team: 3 positive and 1 negative.',
        success_es: "Verbo base al inicio para dar instrucciones; Don't + verbo para prohibir.",
        board: ['Verbo base: Look! Open! Come!', "Don't + verbo: Don't run!", "Let's + verbo"],
      };
    },
  },
];

/** Familia genérica: cuando el tema no se reconoce. Usa los ejemplos del libro. */
export const GENERIC: Family = {
  id: 'generic',
  name_es: 'Tema propio',
  phase: 2,
  chain: 12,
  test: /$^/,
  generic: true,
  build: ({ t, label, examples }) => {
    const [a] = t.cast;
    const ex = examples.filter((e) => e && e.length < 140);
    const e0 = ex[0] ?? `${a.name} needs help.`;
    const e1 = ex[1] ?? `We need ${t.missing.short}.`;
    return {
      role_es: 'Aporta su tema a la búsqueda',
      connect_es: `Tu tema («${label}») entra en la búsqueda con los ejemplos del libro. Para una conexión más fina, usa «Mejorar con IA».`,
      scene: `${a.name} finds a note ${sp(t.missing.decoys[0])}. It says: "**${e0}**" ${ex[1] ? `Then ${t.cast[1].name} reads another one: "**${e1}**"` : `Is it a clue?`}`,
      easy: `The note says: "**${e0}**"`,
      model: [e0, e1, ex[2] ?? `Where is ${t.missing.short}?`],
      ladder: [
        L('Reconoce', `Read the note: "${e0}" — find the part of your topic.`, e0),
        L('Responde', `Use your topic to say something about ${a.name}.`, ex[2] ?? e1),
        L('Produce', `Make your own sentence about ${t.missing.short} with your topic.`, '(respuesta libre con el tema)'),
        L('Pregunta', 'Ask a classmate a question that uses your topic.', '(pregunta libre con el tema)'),
      ],
      everyone: { q: `Where is ${t.missing.short}?`, a: "We don't know yet!" },
      relay: e0,
      ask: { q: `Where is ${t.missing.short}?`, a: "I don't know!" },
      hook: e0,
      close: e1,
      mission_en: `Write 2 sentences for the mission using your topic (${label}).`,
      success_es: 'Usa la estructura de su tema en 2 frases con sentido dentro de la historia.',
      board: ex.slice(0, 3),
    };
  },
};

/** Orden de reconocimiento: de lo más específico a lo más general. */
const ORDER = [
  'indirect_q', 'tags', 'wh', 'deduction', 'there', 'cond23', 'past_perfect', 'used_to', 'cond1', 'invite', 'passive', 'reported', 'requests', 'relative',
  'phrasal', 'sequence', 'contrast', 'purpose', 'reason', 'indefinite', 'articles',
  'prep_time', 'be', 'prep_place', 'present_cont', 'past_cont', 'present_simple', 'present_perfect', 'quant', 'compare', 'likes',
  'demonstratives', 'imperative', 'rules', 'should', 'can', 'future', 'past_simple',
];
const ORDERED = ORDER.map((id) => FAMILIES.find((f) => f.id === id)).filter((f): f is Family => !!f);

/** Temas avanzados que ninguna familia representa bien: mejor genérico (y la IA) que una conexión equivocada. */
const NO_FIT = /participles? as adjectives|compound adjectives|past participles? as|emphasis with|as though|distancing|semi-modals|inverted|for habits|assumption|characteristic|future (forms )?in the past|future perfect|past modals|inversion|cleft|subjunctive|nominali|ellipsis|hedging|causative|have something done|stative|fronting|alternatives to if|implied conditionals|mixed conditionals|noun clauses/i;

export function matchFamily(text: string): Family {
  if (NO_FIT.test(text)) return GENERIC;
  // Atajos para nombres que mezclan dos estructuras.
  const pick = (id: string) => FAMILIES.find((f) => f.id === id) ?? GENERIC;
  if (/past simple|simple past|was\s*\/\s*were/i.test(text) && !/continuous|perfect|progressive|participle|passive/i.test(text)) return pick('past_simple');
  if (/\bfuture\b|going to/i.test(text) && !/perfect|in the past|conditional|contrast|speculation|deduction|passive/i.test(text)) return pick('future');
  return ORDERED.find((f) => f.test.test(text)) ?? GENERIC;
}

export const familyById = (id: string) => FAMILIES.find((f) => f.id === id) ?? GENERIC;
