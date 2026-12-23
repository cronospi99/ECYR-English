/* What the Two Truths & a Lie tutorial says, for the number of truths and lies the teacher has set.
   It follows the real rules in live.ts: check it if those change (scripts/test-tutorials.mjs compares them). */
import type { Step } from '@/features/tutorials/timeline';

const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ES = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

export interface TruthsSet { truths: number; lies: number; voteS: number }

/** Short phrases, one idea each: the narrator asks, whispers and cheers (the moods of timeline.ts) instead of reading a text. */
export function truthsSteps({ truths, lies }: TruthsSet): Step[] {
  const one = lies === 1;
  return [
    { id: 'truths', title: ['Your truths', 'Tus verdades'], min: 3.4 + truths * 0.4, beats: [
      { mood: 'hype', say: 'Take out your phone!', es: '¡Saca tu celular!' },
      { say: `Write ${EN[truths]} true things about you, in the green boxes.`, es: `Escribe ${ES[truths]} cosas verdaderas sobre ti, en los recuadros verdes.` },
    ] },
    { id: 'lies', title: one ? ['Your lie', 'Tu mentira'] : ['Your lies', 'Tus mentiras'], min: 3 + lies * 0.5, beats: [
      { mood: 'low', say: one ? 'Now the fun part: write one lie, in the red box.' : `Now the fun part: write ${EN[lies]} lies, in the red boxes.`, es: one ? 'Ahora lo divertido: escribe una mentira, en el recuadro rojo.' : `Ahora lo divertido: escribe ${ES[lies]} mentiras, en los recuadros rojos.` },
      { mood: 'hype', say: one ? 'Make it easy to believe!' : 'Make them easy to believe!', es: one ? '¡Que sea fácil de creer!' : '¡Que sean fáciles de creer!' },
    ] },
    { id: 'send', title: ['Send to the sphere', 'Enviar a la esfera'], min: 4.4, beats: [
      { mood: 'hype', say: 'Press send, and watch!', es: '¡Toca enviar y mira!' },
      { say: 'Your sentences fly up and build the sphere.', es: 'Tus frases salen volando y arman la esfera.' },
    ] },
    { id: 'spin', title: ['The sphere lights up', 'La esfera se enciende'], pad: 0.15, beats: [
      { mood: 'ask', say: 'Everybody ready?', es: '¿Ya están todos?', gap: 0.3 },
      { say: 'The sphere lights up, it spins,', es: 'La esfera se enciende, gira', gap: 0.08 },
      { mood: 'hype', say: 'and it breaks open!', es: '¡y se rompe!' },
    ] },
    { id: 'cards', title: ['One student', 'Un estudiante'], beats: [
      { say: 'Look! All the sentences of one student.', es: '¡Mira! Todas las frases de un estudiante.' },
      { mood: 'low', say: one ? 'But one of them is a lie!' : `But ${EN[lies]} of them are lies!`, es: one ? '¡Pero una es mentira!' : `¡Pero ${ES[lies]} son mentira!` },
    ] },
    { id: 'vote', title: ['Vote', 'Votar'], beats: [
      { mood: 'ask', say: one ? 'Which one is it?' : 'Which ones are they?', es: one ? '¿Cuál es?' : '¿Cuáles son?' },
      { mood: 'hype', say: one ? 'Tap the lie on your phone!' : `Tap the ${EN[lies]} lies!`, es: one ? '¡Toca la mentira en tu celular!' : `¡Toca las ${ES[lies]} mentiras!` },
      { say: 'Not sure? You can change your vote.', es: '¿Tienes dudas? Puedes cambiar tu voto.' },
    ] },
    { id: 'mine', title: ['Your own round', 'Tu propia ronda'], beats: [
      { mood: 'ask', say: 'Are the sentences yours?', es: '¿Las frases son tuyas?' },
      { mood: 'low', say: "Then don't vote. Keep the secret!", es: 'Entonces no votes. ¡Guarda el secreto!' },
    ] },
    { id: 'points', title: ['Points', 'Puntos'], beats: one ? [
      { mood: 'hype', say: 'Find the lie, and win one hundred points!', es: '¡Encuentra la mentira y ganas cien puntos!' },
      { mood: 'low', say: "Choose a true one, or don't vote, and you lose fifty.", es: 'Si eliges una verdadera, o no votas, pierdes cincuenta.' },
    ] : [
      { mood: 'hype', say: 'Each lie you find gives you one hundred points!', es: '¡Cada mentira que encuentras te da cien puntos!' },
      { mood: 'low', say: 'Each true sentence you choose takes away fifty.', es: 'Cada frase verdadera que eliges te quita cincuenta.' },
      { say: 'No vote? You lose fifty too.', es: '¿No votas? También pierdes cincuenta.' },
    ] },
    { id: 'choice', title: ['Talk or go on?', '¿Hablar o seguir?'], beats: [
      { say: 'Now, choose with your teacher.', es: 'Ahora, elige con tu docente.' },
      { mood: 'ask', say: 'Discussion Time, or the next round?', es: '¿Discussion Time o la siguiente ronda?' },
    ] },
    { id: 'talk', title: ['Discussion Time', 'Discussion Time'], min: 5, beats: [
      { say: 'Discussion Time? The game waits.', es: '¿Discussion Time? El juego espera.' },
      { mood: 'hype', say: 'So talk! Why did you choose that sentence?', es: '¡A hablar! ¿Por qué elegiste esa frase?' },
    ] },
    { id: 'next', title: ['No discussion', 'Sin discusión'], min: 3, beats: [
      { mood: 'hype', say: 'No discussion? Straight to the next round!', es: '¿Sin discusión? ¡Directo a la siguiente ronda!' },
    ] },
    { id: 'win', title: ['The podium', 'El podio'], min: 4.4, pad: 0.9, beats: [
      { mood: 'hype', say: 'At the end, the best players win the podium!', es: '¡Al final, los mejores ganan el podio!' },
      { mood: 'hype', say: "Ready? Let's play!", es: '¿Listos? ¡A jugar!' },
    ] },
  ];
}
/** Where the lies go among the n sentences shown (never two together when there is room). */
export function lieSpots(truths: number, lies: number): number[] {
  const n = truths + lies;
  return lies === 1 ? [1] : lies === 2 ? [1, n - 1] : [1, 3, n - 1];
}
