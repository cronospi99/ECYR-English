/* How a report is written. A report is somebody's words, told by somebody else: who said it, to whom, with which verb and what.
   Here it becomes a sentence, in every form that is good English, and here are the mistakes each form invites. Pure text:
   what a report means for the case lives in cases.ts. */
import type { Line } from '../../sentences';
import { nameOf, type Who } from './people';

export type Words = readonly [en: string, es: string];
/** An action in the shapes that the reporting verbs ask for. `es` is the subjunctive for orders and the infinitive for the rest. */
export type Report =
  /** said (that) / told me (that). With `to`, the words were for somebody else: told somebody that. */
  | { k: 'that'; by: Who; to?: Who; clause: Words }
  /** asked somebody whether / if he had the key */
  | { k: 'if'; by: Who; to: Who; clause: Words }
  /** asked somebody where the key was; `turned` is the order of a direct question: "where was the key" */
  | { k: 'wh'; by: Who; to: Who; clause: Words; /** Missing when the question word is the subject: there is nothing to turn. */ turned?: string }
  /** told / asked somebody (not) to close the valve */
  | { k: 'order'; by: Who; to: Who; verb?: 'told' | 'asked'; neg?: boolean; act: Words }
  /** admitted / denied taking the lamp, or that he had taken it. In Spanish, an infinitive: «negó haber tomado…». */
  | { k: 'own'; by: Who; verb: 'admitted' | 'denied'; ing: string; act: string; clause: Words }
  /** warned somebody not to touch it */
  | { k: 'warn'; by: Who; to: Who; act: Words }
  /** offered to / promised to */
  | { k: 'offer'; by: Who; verb: 'offered' | 'promised'; act: Words; ing: string };

export type Slip = 'said-me' | 'told-that' | 'ask-to' | 'asked-that' | 'turned' | 'told-bare' | 'told-to' | 'said-order' | 'to-dont' | 'own-to' | 'own-me' | 'warn-to' | 'offer-ing' | 'offer-bare';
export interface Broken extends Line { why: Words; fix: Line }

const close = (s: string) => `${s}.`;
const ES_VERB = { admitted: 'admitió', denied: 'negó', offered: 'se ofreció a', promised: 'prometió' } as const;
/** Spanish leaves the subject out when it is the person who was named last. */
const bare = (s: string) => s.replace(/^(él|ella) (?!y )/, '');
const pers = (w: Who) => nameOf(w);

/** All the good ways to write it, always in the same order. */
export function forms(r: Report): Line[] {
  const by = pers(r.by);
  switch (r.k) {
    case 'that': {
      const en = r.clause[0], es = bare(r.clause[1]);
      if (r.to) return [{ en: close(`${by} told ${pers(r.to)} that ${en}`), es: close(`${by} le dijo a ${pers(r.to)} que ${es}`) }];
      return ([['said that', 'dijo que'], ['told me that', 'me dijo que'], ['said', 'dijo que'], ['told me', 'me dijo que']] as const).map(([v, e]) => ({ en: close(`${by} ${v} ${en}`), es: close(`${by} ${e} ${es}`) }));
    }
    case 'if': return ['whether', 'if'].map((v) => ({ en: close(`${by} asked ${pers(r.to)} ${v} ${r.clause[0]}`), es: close(`${by} le preguntó a ${pers(r.to)} si ${bare(r.clause[1])}`) }));
    case 'wh': return [{ en: close(`${by} asked ${pers(r.to)} ${r.clause[0]}`), es: close(`${by} le preguntó a ${pers(r.to)} ${r.clause[1]}`) }];
    case 'order': return [{ en: close(`${by} ${r.verb ?? 'told'} ${pers(r.to)} ${r.neg ? 'not to' : 'to'} ${r.act[0]}`), es: close(`${by} le ${r.verb === 'asked' ? 'pidió' : 'dijo'} a ${pers(r.to)} que ${r.neg ? 'no ' : ''}${r.act[1]}`) }];
    case 'own': return [`${r.verb} ${r.ing}`, `${r.verb} that ${r.clause[0]}`].map((v) => ({ en: close(`${by} ${v}`), es: close(`${by} ${ES_VERB[r.verb]} ${r.clause[1]}`) }));
    case 'warn': return [{ en: close(`${by} warned ${pers(r.to)} not to ${r.act[0]}`), es: close(`${by} le advirtió a ${pers(r.to)} que no ${r.act[1]}`) }];
    case 'offer': return [{ en: close(`${by} ${r.verb} to ${r.act[0]}`), es: close(`${by} ${ES_VERB[r.verb]} ${r.act[1]}`) }];
  }
}

/** The mistakes that fit a report: what a speaker of Spanish writes, and nobody can defend. */
export function slipsOf(r: Report): Slip[] {
  switch (r.k) {
    case 'that': return r.to ? ['told-to'] : ['said-me', 'told-that'];
    case 'if': return ['ask-to', 'asked-that'];
    case 'wh': return r.turned ? ['turned', 'ask-to'] : ['ask-to'];
    case 'order': return r.neg ? ['to-dont', 'told-to'] : r.verb === 'asked' ? ['told-bare', 'told-to'] : ['told-bare', 'told-to', 'said-order'];
    case 'own': return ['own-to', 'own-me'];
    case 'warn': return ['warn-to', 'to-dont'];
    case 'offer': return ['offer-ing', 'offer-bare'];
  }
}

/** The report with that mistake, what is wrong with it and how it should be. */
export function broken(r: Report, slip: Slip): Broken {
  const by = pers(r.by), to = 'to' in r && r.to ? pers(r.to) : '', all = forms(r);
  const out = (en: string, why: Words, fix = 0): Broken => ({ en: close(`${by} ${en}`), es: all[fix].es, why, fix: all[fix] });
  switch (slip) {
    case 'said-me': if (r.k === 'that') return out(`said me that ${r.clause[0]}`, ['“Say” never goes straight to a person: “said that…” or “told me that…”.', '«Say» nunca va seguido de la persona: «said that…» o «told me that…».'], 1); break;
    case 'told-that': if (r.k === 'that') return out(`told that ${r.clause[0]}`, ['“Tell” needs a person: “told me that…”. Without a person, use “said that…”.', '«Tell» necesita a la persona: «told me that…». Sin persona se usa «said that…».'], 1); break;
    case 'ask-to': if (r.k === 'if' || r.k === 'wh') return out(`asked to ${to} ${r.k === 'if' ? 'whether ' : ''}${r.clause[0]}`, [`“Ask” goes straight to the person, with no “to”: “asked ${to}…”.`, `«Ask» va directo a la persona, sin «to»: «asked ${to}…».`]); break;
    case 'asked-that': if (r.k === 'if') return out(`asked ${to} that ${r.clause[0]}`, ['A yes or no question becomes “whether…” or “if…”, never “that…”.', 'Una pregunta de sí o no se cuenta con «whether…» o «if…», nunca con «that…».']); break;
    case 'turned': if (r.k === 'wh') return out(`asked ${to} ${r.turned}`, [`It isn’t a question any more, so the order is the normal one: “${r.clause[0]}”.`, `Ya no es una pregunta, así que el orden es el normal: «${r.clause[0]}».`]); break;
    case 'told-bare': if (r.k === 'order') return out(`${r.verb ?? 'told'} ${to} ${r.act[0]}`, [`An order needs “to”: “${r.verb ?? 'told'} ${to} to ${r.act[0]}”.`, `Una orden necesita «to»: «${r.verb ?? 'told'} ${to} to ${r.act[0]}».`]); break;
    case 'told-to': {
      if (r.k === 'order') return out(`${r.verb ?? 'told'} to ${to} ${r.neg ? 'not to' : 'to'} ${r.act[0]}`, [`“${r.verb === 'asked' ? 'Ask' : 'Tell'}” goes straight to the person, with no “to” before the name.`, `«${r.verb === 'asked' ? 'Ask' : 'Tell'}» va directo a la persona, sin «to» antes del nombre.`]);
      if (r.k === 'that') return out(`told to ${to} that ${r.clause[0]}`, ['“Tell” goes straight to the person, with no “to” before the name.', '«Tell» va directo a la persona, sin «to» antes del nombre.']); break;
    }
    case 'said-order': if (r.k === 'order') return out(`said ${to} to ${r.act[0]}`, [`To give somebody an order, use “tell”: “told ${to} to ${r.act[0]}”.`, `Para dar una orden a alguien se usa «tell»: «told ${to} to ${r.act[0]}».`]); break;
    case 'to-dont': {
      if (r.k === 'order') return out(`${r.verb ?? 'told'} ${to} to don’t ${r.act[0]}`, [`The negative of “to ${r.act[0]}” is “not to ${r.act[0]}”.`, `La negación de «to ${r.act[0]}» es «not to ${r.act[0]}».`]);
      if (r.k === 'warn') return out(`warned ${to} to don’t ${r.act[0]}`, [`The negative of “to ${r.act[0]}” is “not to ${r.act[0]}”.`, `La negación de «to ${r.act[0]}» es «not to ${r.act[0]}».`]); break;
    }
    case 'own-to': if (r.k === 'own') return out(`${r.verb} to ${r.act}`, [`After “${r.verb === 'denied' ? 'deny' : 'admit'}” the verb ends in -ing: “${r.verb} ${r.ing}”.`, `Después de «${r.verb === 'denied' ? 'deny' : 'admit'}» el verbo termina en -ing: «${r.verb} ${r.ing}».`]); break;
    case 'own-me': if (r.k === 'own') return out(`${r.verb} me that ${r.clause[0]}`, [`“${r.verb === 'denied' ? 'Deny' : 'Admit'}” never goes straight to a person: “${r.verb} that…”.`, `«${r.verb === 'denied' ? 'Deny' : 'Admit'}» nunca va seguido de la persona: «${r.verb} that…».`], 1); break;
    case 'warn-to': if (r.k === 'warn') return out(`warned to ${to} not to ${r.act[0]}`, ['“Warn” goes straight to the person, with no “to” before the name.', '«Warn» va directo a la persona, sin «to» antes del nombre.']); break;
    case 'offer-ing': if (r.k === 'offer') return out(`${r.verb} ${r.ing}`, [`After “${r.verb === 'offered' ? 'offer' : 'promise'}” comes “to”: “${r.verb} to ${r.act[0]}”.`, `Después de «${r.verb === 'offered' ? 'offer' : 'promise'}» va «to»: «${r.verb} to ${r.act[0]}».`]); break;
    case 'offer-bare': if (r.k === 'offer') return out(`${r.verb} ${r.act[0]}`, [`“${r.verb === 'offered' ? 'Offer' : 'Promise'}” needs “to” before the verb: “${r.verb} to ${r.act[0]}”.`, `«${r.verb === 'offered' ? 'Offer' : 'Promise'}» necesita «to» antes del verbo: «${r.verb} to ${r.act[0]}».`]); break;
  }
  throw new Error(`${slip} does not fit ${r.k}`);
}
