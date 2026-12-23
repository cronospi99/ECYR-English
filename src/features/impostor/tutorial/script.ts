/* What the two Impostor tutorials say. It follows the real rules of classic/ClassicGame.tsx and
   game/engine.ts: check it if those change (scripts/test-tutorials.mjs compares them). */
import type { Step } from '@/features/tutorials/timeline';

/** Classic: points when the most voted player is an impostor, when the impostor escapes, and the guess bonus. */
export const CAUGHT = 1, ESCAPED = 2, GUESS = 1;

export function classicSteps(): Step[] {
  return [
    { id: 'join', title: ['Join', 'Entrar'], min: 5.5, beats: [
      { mood: 'hype', say: "Let's play Impostor!", es: '¡A jugar Impostor!' },
      { say: 'Scan the code with your phone.', es: 'Escanea el código con tu celular.' },
      { mood: 'low', say: 'No phones? The screen deals the cards.', es: '¿Sin celulares? La pantalla reparte las cartas.' },
    ] },
    { id: 'card', title: ['Your card', 'Tu carta'], min: 5.5, beats: [
      { mood: 'hype', say: 'Hold your card. Look in secret!', es: 'Mantén pulsada tu carta. ¡Mira en secreto!' },
      { say: 'Everybody gets the same word.', es: 'Todos reciben la misma palabra.' },
      { mood: 'low', say: 'Do not show it to anyone.', es: 'No se la muestres a nadie.' },
    ] },
    { id: 'impostor', title: ['The impostor', 'El impostor'], min: 6, beats: [
      { mood: 'low', say: 'But somebody is the impostor!', es: '¡Pero alguien es el impostor!' },
      { say: 'The impostor does not know your word.', es: 'El impostor no sabe tu palabra.' },
      { say: 'They only get a similar word, or a hint.', es: 'Solo recibe una palabra parecida o una pista.' },
    ] },
    { id: 'clue', title: ['One word each', 'Una palabra'], min: 7, beats: [
      { mood: 'hype', say: 'Take turns. Say one word about yours.', es: 'Por turnos: digan una palabra sobre la suya.' },
      { say: "Don't say your word. Don't repeat!", es: 'No digas tu palabra. ¡No repitas!' },
      { mood: 'ask', say: 'Impostor, can you fake it?', es: 'Impostor, ¿puedes fingir?' },
    ] },
    { id: 'discuss', title: ['Discussion', 'Debate'], min: 6.5, beats: [
      { mood: 'hype', say: 'Now talk! Who sounds strange?', es: '¡Ahora hablen! ¿Quién suena raro?' },
      { say: "Say: I think it's Leo, because…", es: 'Di: I think it\'s Leo, because…' },
    ] },
    { id: 'vote', title: ['Vote', 'Votar'], min: 6, beats: [
      { mood: 'ask', say: 'Who is the impostor? Vote!', es: '¿Quién es el impostor? ¡Voten!' },
      { say: 'Your teacher counts the votes on the screen.', es: 'Tu docente cuenta los votos en la pantalla.' },
    ] },
    { id: 'reveal', title: ['The truth', 'La verdad'], min: 8, beats: [
      { mood: 'hype', say: 'Open the hatch!', es: '¡Abran la compuerta!' },
      { mood: 'hype', say: 'Impostor caught? The others get one point.', es: '¿Impostor atrapado? Los demás ganan un punto.' },
      { mood: 'low', say: 'Wrong player, or a tie? The impostor gets two.', es: '¿Otro jugador o empate? El impostor gana dos.' },
    ] },
    { id: 'win', title: ['Scores', 'Puntos'], min: 5.5, pad: 0.9, beats: [
      { say: 'Impostor, guess the word for one extra point!', es: 'Impostor, ¡adivina la palabra y suma un punto!' },
      { mood: 'hype', say: "Most points wins. Ready? Let's play!", es: 'Gana quien tenga más puntos. ¿Listos? ¡A jugar!' },
    ] },
  ];
}

export function videoSteps(): Step[] {
  return [
    { id: 'join', title: ['Join', 'Entrar'], min: 6, beats: [
      { mood: 'hype', say: 'Welcome to the Impostor videogame!', es: '¡Bienvenidos al videojuego Impostor!' },
      { say: 'Scan the code and make your character.', es: 'Escanea el código y crea tu personaje.' },
      { say: 'You need three players or more.', es: 'Se necesitan tres jugadores o más.' },
    ] },
    { id: 'role', title: ['Secret role', 'Rol secreto'], min: 6, beats: [
      { mood: 'low', say: 'Look at your phone. Your role is secret!', es: 'Mira tu celular. ¡Tu rol es secreto!' },
      { say: 'Most players are good students.', es: 'Casi todos son buenos estudiantes.' },
      { mood: 'hype', say: 'But some are addicted to their phones!', es: '¡Pero algunos son adictos al celular!' },
    ] },
    { id: 'walk', title: ['Missions', 'Misiones'], min: 8, beats: [
      { say: 'Drag your finger to walk around the academy.', es: 'Arrastra el dedo para caminar por la academia.' },
      { mood: 'hype', say: 'Good students do English missions.', es: 'Los buenos estudiantes hacen misiones de inglés.' },
      { mood: 'low', say: 'Phone addicts only pretend.', es: 'Los adictos al celular solo fingen.' },
    ] },
    { id: 'danger', title: ['Danger!', '¡Peligro!'], min: 8, beats: [
      { mood: 'low', say: 'Careful! Phone addicts can eliminate you.', es: '¡Cuidado! Los adictos pueden eliminarte.' },
      { say: 'They hide in vents and turn off the lights.', es: 'Se esconden en conductos y apagan las luces.' },
      { mood: 'hype', say: 'Fire alarm? Two players must hold both panels!', es: '¿Alarma? ¡Dos jugadores deben mantener ambos paneles!' },
    ] },
    { id: 'meet', title: ['Meeting', 'Reunión'], min: 7, beats: [
      { mood: 'hype', say: 'Found a body? Report it!', es: '¿Encontraste un cuerpo? ¡Avisa!' },
      { say: 'Or ring the bell in Reception.', es: 'O toca el timbre en Recepción.' },
      { say: 'Then talk. Who was near the body?', es: 'Luego hablen. ¿Quién estaba cerca del cuerpo?' },
    ] },
    { id: 'vote', title: ['Vote', 'Votar'], min: 8, beats: [
      { mood: 'ask', say: 'Who is it? Vote on your phone, or skip.', es: '¿Quién es? Vota en tu celular o salta.' },
      { mood: 'hype', say: 'Most votes? That player is out!', es: '¿Más votos? ¡Ese jugador queda fuera!' },
      { mood: 'low', say: 'Out players are ghosts. Ghosts do missions too.', es: 'Los expulsados son fantasmas. También hacen misiones.' },
    ] },
    { id: 'win', title: ['Who wins?', '¿Quién gana?'], min: 8.5, beats: [
      { say: 'Good students: finish all missions, or remove every addict.', es: 'Buenos: terminen las misiones o saquen a todos los adictos.' },
      { mood: 'low', say: 'Addicts win when they are as many as you,', es: 'Los adictos ganan cuando son tantos como ustedes,', gap: 0.08 },
      { say: 'or when the fire alarm runs out.', es: 'o cuando se acaba el tiempo de la alarma.' },
    ] },
    { id: 'points', title: ['Points', 'Puntos'], min: 5, pad: 0.9, beats: [
      { say: 'Missions, good votes and winning give you points.', es: 'Misiones, buenos votos y ganar te dan puntos.' },
      { mood: 'hype', say: "Ready? Let's play!", es: '¿Listos? ¡A jugar!' },
    ] },
  ];
}
