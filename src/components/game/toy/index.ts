/**
 * Kit "juguete" para juegos a pantalla completa (Where Is It? y Find Them!). Temas: `home` (casa) y `fair` (feria).
 *
 *   <GameShell theme="fair" title="Find Them!" playing={phase !== 'menu'} testId="…">   // una sola vez, en la raíz de la página
 *     <TopBar onQuit={() => nav('/games')} quitTestId="…" center={…} />
 *     …menú, partida o <LoadingScreen theme="fair" progress={0.4} label="…" />
 *   </GameShell>
 *
 * - La ruta va fuera de AppShell. No envolver la partida en GameStage: al desmontarse cierra la pantalla completa. Llamar
 *   además a enterFullscreen() en el toque de Jugar.
 * - ToyButton (tone sun|go|paper|ink|hint|wood, size sm|md|xl, `to` = enlace, `studs`), ChoiceGroup (`block` cubos, `tag` llaveros).
 *   `data={{ k: v }}` añade atributos data-*. TopBar: `center` y `right` (junto al idioma, p. ej. el marcador). ResultNote: `className`.
 * - SayCard (note|ticket), RoundTrack (trail|bunting), ScoreTag, ResultNote, EndCard + starsFor(), LoadingScreen.
 * - Música: useTune('fair') en la página, useTuneScene('think') en la partida, toyFx('right', racha) y <TuneButton /> en TopBar.
 * - Entrada escalonada: className="ty-in" style={{ '--n': 0,1,2… }}. Títulos: className="ty-h". Solo para lectores: "ty-sr".
 * - Colores y tamaños: variables de .ty en toy.css (--ink, --paper, --sun, --go, --f-say, --f-main, --f-min…).
 */
export { GameShell, ToyBackdrop, TopBar, type ToyTheme } from './GameShell';
export { ChoiceGroup, ToyButton, radioKeys, type ToyChoice, type ToyTone } from './controls';
export { EndCard, LoadingScreen, ResultNote, RoundTrack, SayCard, ScoreTag, starsFor } from './play';
export { TuneButton, toyFx, useTune, useTuneScene } from './tune';
export { INK, LoadingHouse, LoadingWheel, Seal, Star } from './art';
