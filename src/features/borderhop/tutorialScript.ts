/* What the Border Hop tutorial says. It follows the real rules in game.ts and the points in CountryCard.tsx
   (scripts/test-tutorials.mjs compares them). The example is a real Easy route: Colombia → Spain. */
import type { Step } from '@/features/tutorials/timeline';

export const EXAMPLE = { start: '170', end: '724', green: '076', gray: '012', yellow: '504', last: '250' } as const;

export function borderHopSteps(): Step[] {
  return [
    { id: 'goal', title: ['The goal', 'La meta'], beats: [
      { mood: 'hype', say: 'Look! Two countries on the planet.', es: '¡Mira! Dos países en el planeta.' },
      { say: 'Join them. Jump from border to border!', es: 'Únelos. ¡Salta de frontera en frontera!' },
    ] },
    { id: 'route', title: ['Your route', 'Tu ruta'], min: 6, beats: [
      { say: 'First, pick Easy, Normal or Hard.', es: 'Primero, elige Easy, Normal o Hard.' },
      { say: 'In Free mode, pick a continent and country for each side.', es: 'En modo libre, elige un continente y un país para cada lado.' },
    ] },
    { id: 'turn', title: ['Your turn', 'Tu turno'], min: 5.5, beats: [
      { mood: 'ask', say: 'Who is next? The wheel decides!', es: '¿Quién sigue? ¡La ruleta decide!' },
      { say: 'Say a country in English. Your teacher types it.', es: 'Di un país en inglés. Tu docente lo escribe.' },
    ] },
    { id: 'colors', title: ['The colors', 'Los colores'], min: 11, beats: [
      { mood: 'hype', say: 'Brazil is on the best route. Green, three points!', es: 'Brazil está en la mejor ruta. ¡Verde, tres puntos!' },
      { mood: 'low', say: 'Algeria is not connected yet. Gray, no points.', es: 'Algeria todavía no conecta. Gris, sin puntos.' },
      { say: 'Morocco makes the route longer. Yellow, one point.', es: 'Morocco alarga la ruta. Amarillo, un punto.' },
      { mood: 'hype', say: 'And look! Now Algeria is yellow too.', es: '¡Y mira! Ahora Algeria también es amarillo.' },
    ] },
    { id: 'challenge', title: ['The challenge', 'El reto'], min: 7, beats: [
      { say: 'Tap the bubble to open the card.', es: 'Toca la burbuja para abrir la tarjeta.' },
      { mood: 'ask', say: 'Can, should or must?', es: '¿Can, should o must?' },
      { mood: 'hype', say: 'A good answer gives you two more points!', es: '¡Una buena respuesta te da dos puntos más!' },
    ] },
    { id: 'help', title: ['Hints and tries', 'Pistas e intentos'], min: 6, beats: [
      { mood: 'ask', say: 'Need help? The hint gives you the name in Spanish.', es: '¿Necesitas ayuda? La pista te da el nombre en español.' },
      { mood: 'low', say: 'Watch the yellow dots. They are your tries.', es: 'Mira los puntos amarillos. Son tus intentos.' },
    ] },
    { id: 'again', title: ['Open a card', 'Abrir una ficha'], min: 6.5, beats: [
      { say: 'Now tap a country you already said.', es: 'Ahora toca un país que ya dijeron.' },
      { mood: 'hype', say: 'See its flag, its capital and its language!', es: '¡Mira su bandera, su capital y su idioma!' },
    ] },
    { id: 'win', title: ['You win', 'Ganar'], min: 5.5, pad: 0.9, beats: [
      { mood: 'hype', say: 'France! Its territory French Guiana is next to Brazil.', es: '¡France! Su territorio, la Guayana Francesa, está junto a Brazil.' },
      { say: 'Use fewer countries and hints for a better score.', es: 'Usa menos países y pistas para un mejor puntaje.' },
      { mood: 'hype', say: "Ready? Let's hop!", es: '¿Listos? ¡A saltar!' },
    ] },
  ];
}
