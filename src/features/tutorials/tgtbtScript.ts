/* What the Too Good to Be True tutorial says, for the game the teacher has set up (teams and boards).
   It follows the rules of public/modules/two-truths/too-good-to-be-true.html (scripts/test-tutorials.mjs compares them). */
import type { Step } from './timeline';

export const HIT = 100, MISS = 50, TURN_SECS = 15, CARDS = 16;

export interface TgtbtSet { teams: string[]; boards: number; /** impostors on the first board and on the second */ fakes: number; next: number; solo: boolean }

/** The game's message, cleaned: only what the tutorial uses, within the game's own limits. */
export function readSet(d: Record<string, unknown>): TgtbtSet {
  const int = (v: unknown, lo: number, hi: number, def: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def; };
  const names = Array.isArray(d.teams) ? d.teams.slice(0, 4).map((x, i) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 18) || `Team ${'ABCD'[i]}`) : [];
  return { teams: names.length ? names : ['Team A', 'Team B'], boards: int(d.boards, 1, 5, 3), fakes: int(d.fakes, 3, 8, 3), next: int(d.next, 3, 8, 5), solo: d.solo === true };
}

/** Short phrases, one idea each, with the narrator's moods (timeline.ts). */
export function tgtbtSteps({ teams, boards }: TgtbtSet): Step[] {
  const many = teams.length > 1, two = teams.length === 2;
  return [
    { id: 'board', title: ['The board', 'El tablero'], min: 6, beats: [
      { mood: 'hype', say: 'Look! Sixteen words on the board.', es: '¡Mira! Dieciséis palabras en el tablero.' },
      { mood: 'low', say: 'They all look like English…', es: 'Todas parecen inglés…' },
      { say: 'but some are impostors! They are not real words.', es: '¡pero algunas son impostoras! No son palabras reales.' },
    ] },
    many
      ? { id: 'turn', title: ['Your turn', 'Tu turno'], beats: [
          { say: 'The teams take turns.', es: 'Los equipos juegan por turnos.' },
          { mood: 'hype', say: 'Start the timer: fifteen seconds!', es: '¡Arranca el reloj: quince segundos!' },
          { mood: 'low', say: `Too slow? ${two ? 'The other team plays.' : 'The next team plays.'}`, es: `¿Muy lentos? Juega ${two ? 'el otro equipo' : 'el siguiente equipo'}.` },
        ] }
      : { id: 'turn', title: ['The timer', 'El reloj'], beats: [
          { mood: 'hype', say: 'Start the timer!', es: '¡Arranca el reloj!' },
          { say: 'You have fifteen seconds to choose a word.', es: 'Tienes quince segundos para elegir una palabra.' },
        ] },
    { id: 'pick', title: ['Tap a word', 'Toca una palabra'], pad: 0.12, beats: [
      { mood: 'ask', say: 'Read the words. Which one looks strange?', es: 'Lee las palabras. ¿Cuál se ve rara?' },
      { mood: 'hype', say: 'Tap it!', es: '¡Tócala!' },
    ] },
    { id: 'hit', title: ['An impostor!', '¡Una impostora!'], beats: [
      { mood: 'hype', say: 'Yes! An impostor!', es: '¡Sí! ¡Una impostora!' },
      { mood: 'hype', say: `One hundred points for ${many ? 'your team' : 'you'}!`, es: `¡Cien puntos para ${many ? 'tu equipo' : 'ti'}!` },
      { say: 'This one copies a real word.', es: 'Esta imita una palabra real.' },
    ] },
    { id: 'miss', title: ['A real word', 'Una palabra real'], pad: 0.5, beats: [
      { mood: 'low', say: 'But be careful!', es: '¡Pero cuidado!' },
      { say: 'A real word? You lose fifty points.', es: '¿Una palabra real? Pierdes cincuenta puntos.' },
      { mood: 'hype', say: 'But you learn it: in Spanish, and with synonyms!', es: '¡Pero la aprendes: en español y con sinónimos!' },
    ] },
    boards > 1
      ? { id: 'all', title: ['Next board', 'Siguiente tablero'], min: 5.6, beats: [
          { say: 'Find all the impostors to finish the board.', es: 'Encuentren todas las impostoras para terminar el tablero.', gap: 0.3 },
          { mood: 'low', say: 'On the next one, they look even more real!', es: 'En el siguiente, ¡parecen aún más reales!' },
        ] }
      : { id: 'all', title: ['Finish the board', 'Terminar el tablero'], min: 4.4, beats: [
          { say: 'Find all the impostors, and you finish the board!', es: 'Encuentren todas las impostoras y ¡terminan el tablero!' },
        ] },
    { id: 'win', title: ['The podium', 'El podio'], min: 4.2, pad: 0.9, beats: [
      { mood: 'hype', say: many ? 'The team with the most points wins!' : 'At the end, you see your points on the podium!', es: many ? '¡Gana el equipo con más puntos!' : '¡Al final, ves tus puntos en el podio!' },
      { mood: 'hype', say: "Ready? Let's play!", es: '¿Listos? ¡A jugar!' },
    ] },
  ];
}
