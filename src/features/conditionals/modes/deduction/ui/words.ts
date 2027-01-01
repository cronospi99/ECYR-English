/* Words of the Deduction screens that are not sentences of a case: names of the places that can be touched,
   the topics as gaps to fill and the short rules of the notebook. A place never says what is to be seen there. */
import { crewName } from '../../../crew';
import { L, type Line } from '../../../sentences';
import type { Certainty } from '../../worlds';
import type { Grammar } from '../cases';
import { caseText } from '../sentences';

const X = crewName('X'), Y = crewName('Y'), Z = crewName('Z');
const PLACES: Record<string, Record<string, Line>> = {
  crank: {
    'full-hands': L(`${Z}’s hands`, `Las manos de ${Z}`), 'dusty-bridge': L('The bridge', 'El puente'),
    'dark-gate': L('The gate', 'La compuerta'), 'empty-raft': L('The raft', 'La balsa'),
  },
  lamp: {
    'dry-glass': L('The lamp glass', 'El vidrio de la lámpara'), 'shut-door': L('The lamp door', 'La puertita de la lámpara'),
    'level-raft': L('The raft', 'La balsa'),
  },
  raft: {
    'no-wet-prints': L('The dock', 'El muelle'), 'lamp-on-raft': L('The raft', 'La balsa'), 'gate-book': L('The gate book', 'El libro de la compuerta'),
    'knot-in-rope': L('The raft’s rope', 'La cuerda de la balsa'), 'mended-plank': L('The bridge', 'El puente'),
  },
  oar: {
    'still-net': L('The net', 'La red'), 'hidden-hook': L('The oar’s hook', 'El gancho del remo'), 'lamp-ring-on-bridge': L('The foot of the bridge', 'El pie del puente'),
    'dry-ring-of-can': L('The wet ground', 'El suelo mojado'), 'dusty-planks': L('The bridge planks', 'Las tablas del puente'),
  },
  rope: {
    'frayed-end': L('The end of the rope', 'La punta de la cuerda'), 'knot-in-ring': L('The iron ring', 'La argolla de hierro'),
    'lamp-burnt-all-night': L(`${X}’s lamp`, `La lámpara de ${X}`), 'clean-ceiling': L('The gate ceiling', 'El techo de la compuerta'),
    'no-ring-at-gate': L('The gate floor', 'El suelo de la compuerta'),
  },
  can: {
    'wet-bench': L('The rower’s bench', 'El banco de remar'), 'wrapped-bell': L('The bell', 'La campana'), 'folded-blanket': L(`${Y}’s blanket`, `La manta de ${Y}`),
    'muddy-boots': L(`${Z}’s boots`, `Las botas de ${Z}`), cobwebs: L('The bridge', 'El puente'),
  },
};
export const placeOf = (caseId: string, clue: string): Line => PLACES[caseId]?.[clue] ?? L(clue, clue);

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What can be talked about, as a sentence with its verb still missing. */
export function topicLine(caseId: string, prop: string): Line {
  const f = caseText(caseId).props[prop];
  return L(`${f.s} … ${f.rest}`, capital(f.es.s ? `${f.es.s}: ${f.es.inf}` : f.es.inf));
}

/** The notebook's rules: each one is written the first time it is used well. */
export const SURE: Record<Certainty, { word: string; means: Line }> = {
  must: { word: 'must', means: L('The clues leave no other option. You are sure it is true.', 'Las pistas no dejan otra opción. Es seguro que es verdad.') },
  might: { word: 'might', means: L('It is possible, but the clues don’t decide it yet.', 'Es posible, pero las pistas todavía no lo deciden.') },
  cant: { word: 'can’t', means: L('A clue says the opposite. You are sure it is not true.', 'Una pista dice lo contrario. Es seguro que no es verdad.') },
};
export const SHAPE: Record<Grammar, { name: Line; shape: string; example: Line }> = {
  present: { name: L('Now', 'Ahora'), shape: 'must / might / can’t + be', example: L('The office must be closed.', 'La oficina debe de estar cerrada.') },
  past: { name: L('Before now', 'Antes'), shape: 'must / might / can’t + have + participle', example: L('The train must have left.', 'El tren debe de haber salido.') },
  continuous: { name: L('In progress before now', 'En curso, antes'), shape: 'must / might / can’t + have been + -ing', example: L('They might have been waiting.', 'Puede que hayan estado esperando.') },
  passive: { name: L('The subject receives the action', 'El sujeto recibe la acción'), shape: 'must / might / can’t + have been + participle', example: L('The letter can’t have been opened.', 'La carta no puede haber sido abierta.') },
};
