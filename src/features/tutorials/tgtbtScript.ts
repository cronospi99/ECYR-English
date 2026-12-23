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

export function tgtbtSteps({ teams, boards }: TgtbtSet): Step[] {
  const many = teams.length > 1, two = teams.length === 2;
  return [
    { id: 'board', title: ['The board', 'El tablero'], min: 7,
      say: 'Sixteen words appear on the board. Some of them are impostors: they look like English, but they are not real words.',
      es: 'En el tablero salen dieciséis palabras. Algunas son impostoras: parecen inglés, pero no son palabras reales.' },
    many
      ? { id: 'turn', title: ['Your turn', 'Tu turno'],
          say: `The teams take turns. When the timer starts, you have fifteen seconds. If the time ends, ${two ? 'the other team plays' : 'the next team plays'}.`,
          es: `Los equipos juegan por turnos. Cuando arranca el reloj, tienes quince segundos. Si se acaba el tiempo, juega ${two ? 'el otro equipo' : 'el siguiente equipo'}.` }
      : { id: 'turn', title: ['The timer', 'El reloj'],
          say: 'Press start timer, and you have fifteen seconds to choose a word.',
          es: 'Toca «Start timer» y tienes quince segundos para elegir una palabra.' },
    { id: 'pick', title: ['Tap a word', 'Toca una palabra'],
      say: 'Read the words, and tap the one you think is an impostor.',
      es: 'Lee las palabras y toca la que creas que es impostora.' },
    { id: 'hit', title: ['An impostor!', '¡Una impostora!'], min: 5.5,
      say: `You found an impostor! ${many ? 'Your team wins' : 'You win'} one hundred points. This one copies a real word.`,
      es: `¡Encontraste una impostora! ${many ? 'Tu equipo gana' : 'Ganas'} cien puntos. Esta imita una palabra real.` },
    { id: 'miss', title: ['A real word', 'Una palabra real'], min: 8,
      say: 'Be careful! If the word is real, you lose fifty points. But you learn it: you see its meaning in Spanish and its synonyms.',
      es: '¡Cuidado! Si la palabra es real, pierdes cincuenta puntos. Pero la aprendes: ves su significado en español y sus sinónimos.' },
    boards > 1
      ? { id: 'all', title: ['Next board', 'Siguiente tablero'], min: 8,
          say: 'Find all the impostors to finish the board. On the next board, they look even more like real words.',
          es: 'Encuentren todas las impostoras para terminar el tablero. En el siguiente, se parecen aún más a palabras reales.' }
      : { id: 'all', title: ['Finish the board', 'Terminar el tablero'], min: 6,
          say: 'Find all the impostors to finish the board.',
          es: 'Encuentren todas las impostoras para terminar el tablero.' },
    { id: 'win', title: ['The podium', 'El podio'], pad: 1.4,
      say: `${many ? 'At the end, the team with the most points wins.' : 'At the end, you see your points on the podium.'} Are you ready? Let's play!`,
      es: `${many ? 'Al final, gana el equipo con más puntos.' : 'Al final, ves tus puntos en el podio.'} ¿Listos? ¡A jugar!` },
  ];
}
