/* What the Consequence Engine tutorial says. It tells the river, the map that can be
   played today, with one real move (story.ts). Short phrases, one idea each, with the
   narrator's moods (features/tutorials/timeline.ts). Names come from crew.ts.

   To add a map or a mode: one more chapter here and its drawing in scenes.tsx, with the
   same id. scripts/test-conditionals-tutorial.mjs compares every claim with the rules. */
import type { Step } from '@/features/tutorials/timeline';
import { CREW } from '../crew';
import { RIVER } from '../maps/river';

const { X, Z } = CREW, here = RIVER.difficulties.easy.people;
/** Everybody who can row in the level that is told here: naming only one of each group would not be true. */
const rowers = (['X', 'Y'] as const).flatMap((k) => CREW[k].people.slice(0, here[k])), last = rowers.pop();

export const CHAPTERS = [
  { id: 'goal', title: ['The goal', 'La meta'], beats: [
    { mood: 'hype', say: 'The bridge is broken, and the river is fast!', es: '¡El puente está roto y el río baja con fuerza!' },
    { say: 'Help everyone get across.', es: 'Ayuda a todos a cruzar.' },
    { mood: 'low', say: 'Here, your sentences move the world.', es: 'Aquí, tus oraciones mueven el mundo.' },
  ] },
  { id: 'move', title: ['Your move', 'Tu jugada'], beats: [
    { mood: 'ask', say: 'What will you try? Choose a condition.', es: '¿Qué vas a intentar? Elige una condición.' },
    { say: 'Let’s close the gate.', es: 'Cerremos la compuerta.' },
  ] },
  { id: 'result', title: ['The result', 'El resultado'], beats: [
    { mood: 'ask', say: 'Now, what will happen?', es: 'Y ahora, ¿qué pasará?' },
    { say: 'Read all three. Only one is right.', es: 'Lee las tres. Solo una es correcta.' },
  ] },
  { id: 'jam', title: ['A grammar mistake', 'Un error de gramática'], beats: [
    { mood: 'low', say: 'A grammar mistake? The machine jams.', es: '¿Un error de gramática? La máquina se atasca.' },
    { say: 'Read why, and try again. It costs nothing.', es: 'Lee por qué y vuelve a intentar. No cuesta nada.' },
  ] },
  { id: 'works', title: ['It happens', 'Sucede'], beats: [
    { mood: 'hype', say: 'Yes! The gate closes, and the river slows down!', es: '¡Sí! ¡La compuerta se cierra y el río se calma!' },
    { mood: 'low', say: 'Wrong prediction? The action still happens. You learn the truth.', es: '¿Predicción falsa? La acción se hace igual. Aprendes la verdad.' },
  ] },
  { id: 'tides', title: ['Think ahead', 'Piensa antes'], beats: [
    { say: 'Every action costs tides, so think ahead.', es: 'Cada acción cuesta mareas, así que piensa antes.' },
    { mood: 'low', say: 'Push the raft in too soon, and the river takes it.', es: 'Si echas la balsa muy pronto, el río se la lleva.' },
    { mood: 'hype', say: 'Fewer tides, more stars!', es: '¡Menos mareas, más estrellas!' },
  ] },
  { id: 'crew', title: ['Who can cross?', '¿Quién puede cruzar?'], beats: [
    { say: `${X.name} has a lamp, and ${Z.name} has fuel.`, es: `${X.name} lleva lámpara y ${Z.name} lleva combustible.` },
    { mood: 'hype', say: 'Never put them on the raft together!', es: '¡Nunca los pongas juntos en la balsa!' },
    { say: `Only ${rowers.join(', ')} and ${last} can row.`, es: `Solo ${rowers.join(', ')} y ${last} pueden remar.` },
  ] },
  { id: 'cross', title: ['The crossing', 'El cruce'], beats: [
    { say: 'Choose who gets on, and press Cross.', es: 'Elige quién sube y pulsa Cruzar.' },
    { mood: 'ask', say: 'New situation? Complete the sentence.', es: '¿Situación nueva? Completa la oración.' },
    { say: 'The raft won’t come back by itself. Someone must row it.', es: 'La balsa no vuelve sola. Alguien tiene que remar de regreso.' },
  ] },
  { id: 'powers', title: ['Extra help', 'Ayudas'], beats: [
    { say: 'Your notebook keeps the laws and your corrections.', es: 'Tu cuaderno guarda las leyes y tus correcciones.' },
    { mood: 'ask', say: 'In Medium and Hard, ask “What if…?” It’s free!', es: 'En Medio y Difícil, pregunta “What if…?” ¡Es gratis!' },
    { mood: 'low', say: 'In Hard, explain a mistake and go back in time.', es: 'En Difícil, explica un error y vuelve atrás en el tiempo.' },
  ] },
  { id: 'win', title: ['You win', 'Ganas'], pad: 0.9, beats: [
    { mood: 'hype', say: 'Everyone is across! You win!', es: '¡Todos cruzaron! ¡Ganaste!' },
    { say: 'Play again, and find another way.', es: 'Juega otra vez y busca otra forma.' },
    { mood: 'hype', say: 'Ready? Say it, and make it happen!', es: '¿Listos? ¡Dilo y haz que pase!' },
  ] },
] as const satisfies readonly Step[];

export type ChapterId = (typeof CHAPTERS)[number]['id'];
/** The chapters to tell, in order (all of them by default). */
export const consequenceSteps = (only?: readonly ChapterId[]): Step[] => CHAPTERS.filter((c) => !only || only.includes(c.id));
