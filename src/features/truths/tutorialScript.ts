/* What the Two Truths & a Lie tutorial says, for the number of truths and lies the teacher has set.
   It follows the real rules in live.ts: check it if those change (scripts/test-tutorials.mjs compares them). */
import type { Step } from '@/features/tutorials/timeline';

const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ES = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

export interface TruthsSet { truths: number; lies: number; voteS: number }

export function truthsSteps({ truths, lies }: TruthsSet): Step[] {
  const one = lies === 1;
  return [
    { id: 'truths', title: ['Your truths', 'Tus verdades'], min: 5.5,
      say: `On your phone, write ${EN[truths]} true sentences about you in the green boxes.`,
      es: `En tu celular, escribe ${ES[truths]} frases verdaderas sobre ti en los recuadros verdes.` },
    { id: 'lies', title: one ? ['Your lie', 'Tu mentira'] : ['Your lies', 'Tus mentiras'],
      say: one ? 'In the red box, write one lie. Make it easy to believe!' : `In the red boxes, write ${EN[lies]} lies. Make them easy to believe!`,
      es: one ? 'En el recuadro rojo, escribe una mentira. ¡Que sea fácil de creer!' : `En los recuadros rojos, escribe ${ES[lies]} mentiras. ¡Que sean fáciles de creer!` },
    { id: 'send', title: ['Send to the sphere', 'Enviar a la esfera'], min: 6,
      say: 'Press send. Your sentences fly to the big screen and build the sphere.',
      es: 'Toca enviar. Tus frases vuelan a la pantalla grande y arman la esfera.' },
    { id: 'spin', title: ['The sphere lights up', 'La esfera se enciende'], min: 6.5, pad: 0.3,
      say: 'When everybody finishes, the sphere lights up, spins, and breaks open.',
      es: 'Cuando todos terminan, la esfera se enciende, gira y se rompe.' },
    { id: 'cards', title: ['One student', 'Un estudiante'],
      say: `Now you see all the sentences of one student. ${one ? 'One of them is a lie!' : `${cap(EN[lies]!)} of them are lies!`}`,
      es: `Ahora ves todas las frases de un estudiante. ${one ? '¡Una es mentira!' : `¡${cap(ES[lies]!)} son mentira!`}` },
    { id: 'vote', title: ['Vote', 'Votar'],
      say: `${one ? 'Tap the lie on your phone.' : `Tap the ${EN[lies]} lies on your phone.`} You can change your vote until the time ends.`,
      es: `${one ? 'Toca la mentira en tu celular.' : `Toca las ${ES[lies]} mentiras en tu celular.`} Puedes cambiar tu voto hasta que acabe el tiempo.` },
    { id: 'mine', title: ['Your own round', 'Tu propia ronda'],
      say: "If the sentences are yours, you don't vote. Keep the secret!",
      es: 'Si las frases son tuyas, no votas. ¡Guarda el secreto!' },
    { id: 'points', title: ['Points', 'Puntos'],
      say: one ? "Find the lie and win one hundred points. If you choose a true sentence, or you don't vote, you lose fifty."
        : "Each lie you find gives you one hundred points. Each true sentence you choose takes away fifty. No vote? You lose fifty too.",
      es: one ? 'Encuentra la mentira y gana cien puntos. Si eliges una frase verdadera, o no votas, pierdes cincuenta.'
        : 'Cada mentira que encuentras te da cien puntos. Cada frase verdadera que eliges te quita cincuenta. ¿No votas? También pierdes cincuenta.' },
    { id: 'choice', title: ['Talk or go on?', '¿Hablar o seguir?'],
      say: 'Then you choose with your teacher: Discussion Time, or the next round?',
      es: 'Luego eliges con tu docente: ¿Discussion Time o la siguiente ronda?' },
    { id: 'talk', title: ['Discussion Time', 'Discussion Time'], min: 7,
      say: 'With Discussion Time, the game waits. Talk with your class: why did you choose that sentence?',
      es: 'Con Discussion Time, el juego espera. Habla con tu clase: ¿por qué elegiste esa frase?' },
    { id: 'next', title: ['No discussion', 'Sin discusión'], min: 4.5,
      say: 'Without it, the game goes straight to the next round.',
      es: 'Sin él, el juego pasa directo a la siguiente ronda.' },
    { id: 'win', title: ['The podium', 'El podio'], pad: 1.4,
      say: "After the last round, the best players go up on the podium. Are you ready? Let's play!",
      es: 'Después de la última ronda, los mejores suben al podio. ¿Listos? ¡A jugar!' },
  ];
}
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Where the lies go among the n sentences shown (never two together when there is room). */
export function lieSpots(truths: number, lies: number): number[] {
  const n = truths + lies;
  return lies === 1 ? [1] : lies === 2 ? [1, n - 1] : [1, 3, n - 1];
}
