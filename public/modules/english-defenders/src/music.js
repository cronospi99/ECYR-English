// Soundtrack de English Defenders: las mismas ocho pistas de siempre (MP3), tocadas por compases con el reproductor
// común (tracks.js): una parte tranquila mientras se siembra y en los descansos, la pista completa con tambores en
// vivo durante la oleada, y más tambores en la última. Los efectos (audio.js) usan su pulso y sus acordes.
//   bpm, lead (dónde cae el primer compás, en segundos) y chords (las tres notas que más suenan en cada compás) se
//   midieron sobre los propios archivos. Los archivos no se tocaron.
// Si ninguna pista carga, suena la banda sintetizada de antes (music-classic.js).
import { TrackBand } from './tracks.js';
import * as classic from './music-classic.js';

const TRACKS = [
  { title: "Boots on the Cobblestone", emoji: '🥾', src: 'assets/music/boots_on_the_cobblestone.mp3', bpm: 130, bars: 16, lead: 1.213, marching: true, home: [10, 2, 5],
    chords: [[3, 10, 5], [5, 2, 0], [0, 9, 3], [10, 5, 2], [10, 3, 2], [10, 3, 2], [5, 0, 2], [3, 10, 2], [3, 10, 7], [10, 3, 2], [5, 0, 9], [10, 5, 2], [3, 2, 10], [10, 3, 7], [5, 0, 2], [3, 2, 10]],
    cuts: { menu: [[0, 16]], calm: [[0, 4]], battle: [[4, 16]], final: [[4, 16]] } },
  { title: "Quest for the Summit", emoji: '🏔️', src: 'assets/music/quest_for_the_summit.mp3', bpm: 140, bars: 16, lead: 0.925, marching: true, home: [11, 3, 6],
    chords: [[4, 11, 6], [6, 1, 5], [11, 8, 6], [4, 0, 8], [0, 6, 11], [0, 8, 3], [0, 6, 5], [4, 0, 8], [0, 6, 11], [8, 0, 2], [0, 2, 6], [4, 0, 8], [0, 6, 11], [8, 0, 2], [0, 6, 10], [6, 1, 0]],
    cuts: { menu: [[0, 16]], calm: [[3, 7]], battle: [[0, 16]], final: [[0, 16]] } },
  { title: "Sunny Side Dash", emoji: '🌞', src: 'assets/music/sunny_side_dash.mp3', bpm: 130, bars: 16, lead: 1.201, marching: true, home: [2, 6, 9],
    chords: [[2, 11, 7], [9, 2, 6], [2, 7, 11], [9, 4, 2], [11, 2, 4], [2, 9, 1], [9, 4, 0], [7, 2, 6], [0, 7, 3], [7, 2, 11], [0, 4, 1], [2, 6, 9], [0, 7, 3], [2, 5, 10], [4, 1, 0], [2, 9, 6]],
    cuts: { menu: [[0, 16]], calm: [[0, 4]], battle: [[4, 16]], final: [[4, 16]] } },
  { title: "Parade on Gilded Hills", emoji: '🎺', src: 'assets/music/parade_on_gilded_hills.mp3', bpm: 130, bars: 16, lead: 0.52, marching: true, home: [10, 2, 5],
    chords: [[3, 10, 2], [5, 1, 0], [0, 2, 4], [0, 9, 4], [0, 5, 10], [10, 2, 3], [10, 2, 0], [2, 10, 5], [3, 2, 5], [2, 10, 5], [0, 3, 5], [10, 5, 2], [5, 3, 8], [5, 3, 0], [0, 5, 2], [5, 10, 2]],
    cuts: { menu: [[0, 16]], calm: [[8, 12]], battle: [[0, 16]], final: [[0, 16]] } },
  { title: "A Cartographer's First Map", emoji: '🗺️', src: 'assets/music/a_cartographers_first_map.mp3', bpm: 130, bars: 16, lead: 1.207, marching: true, home: [2, 6, 9],
    chords: [[2, 7, 11], [2, 9, 6], [4, 9, 11], [2, 10, 6], [11, 9, 7], [10, 2, 3], [4, 9, 0], [2, 7, 6], [2, 7, 9], [9, 2, 6], [4, 11, 1], [2, 6, 9], [2, 7, 10], [2, 9, 6], [4, 11, 9], [2, 6, 9]],
    cuts: { menu: [[0, 16]], calm: [[0, 4]], battle: [[4, 16]], final: [[4, 16]] } },
  { title: "Victory at the Plaza", emoji: '🏆', src: 'assets/music/victory_at_the_plaza.mp3', bpm: 120, bars: 14, lead: 0.44, marching: true, home: [1, 5, 8],
    chords: [[5, 6, 1], [5, 1, 8], [1, 5, 8], [10, 6, 3], [0, 3, 8], [10, 6, 1], [5, 8, 1], [3, 0, 8], [1, 5, 6], [1, 5, 8], [1, 5, 6], [3, 1, 0], [1, 5, 6], [1, 8, 3]],
    cuts: { menu: [[0, 14]], calm: [[10, 14]], battle: [[0, 10]], final: [[0, 10]] } },
  { title: "Grand Quest Reset", emoji: '🔄', src: 'assets/music/grand_quest_reset.mp3', bpm: 140, bars: 17, lead: 0.919, marching: true, home: [1, 4, 8],
    chords: [[6, 11, 3], [1, 9, 8], [11, 3, 4], [4, 8, 9], [6, 10, 11], [1, 8, 4], [1, 6, 10], [1, 6, 2], [2, 4, 6], [1, 0, 2], [1, 0, 2], [1, 4, 0], [1, 4, 0], [1, 0, 3], [1, 0, 2], [1, 8, 4], [9, 4, 1]],
    cuts: { menu: [[0, 7], [9, 17]], calm: [[9, 13]], battle: [[0, 7], [9, 17]], final: [[0, 7], [9, 17]] } },
  { title: "The Hero's Quiet Return", emoji: '🌙', src: 'assets/music/the_heros_quiet_return.mp3', bpm: 120, bars: 14, lead: 1.45, marching: true, home: [1, 4, 8],
    chords: [[1, 6, 10], [1, 8, 4], [4, 9, 1], [8, 3, 11], [4, 3, 6], [1, 4, 8], [4, 9, 6], [3, 8, 10], [6, 1, 3], [1, 8, 3], [1, 11, 4], [3, 8, 11], [6, 1, 3], [1, 8, 3]],
    cuts: { menu: [[0, 14]], calm: [[10, 14]], battle: [[0, 10]], final: [[0, 10]] } },
];

export const band = new TrackBand(TRACKS);
let trackIdx = 0, playing = false, fallback = false, scene = 'menu', rests = 0;
// 'auto' = rotar toda la playlist; un número = repetir esa pista concreta
let selMode = localStorage.getItem('ed:track') || 'auto';
const pick = () => (selMode !== 'auto' ? Number(selMode) % TRACKS.length : trackIdx % TRACKS.length);
band.onFail = () => { if (playing && !fallback) { fallback = true; band.stop(); classic.startFallback(); } };

export function startMusic() {
  if (playing) return;
  playing = true; fallback = false;
  band.setScene(scene); band.play(pick());
}
export function stopMusic() { playing = false; if (fallback) classic.stopMusic(); fallback = false; band.stop(); }
export function isMusicPlaying() { return playing; }
export function setMusicVolume(v) { band.setVolume(Math.max(0, Math.min(1, v))); classic.setMusicVolume(v); }

/** El juego avisa en qué momento va: 'menu', 'calm', 'battle' o 'final'. La parte cambia en el siguiente compás. */
export function musicScene(s) {
  if (s === scene) return;
  const before = scene; scene = s;
  if (selMode === 'auto' && s === 'calm' && before !== 'menu' && ++rests % 2 === 0) trackIdx++; // otra pista cada dos descansos
  if (s === 'menu') { rests = 0; trackIdx++; }
  band.setScene(s);
  if (playing && !fallback && band.current !== pick()) band.play(pick());
}
/** Hay una pregunta en pantalla: la música se va al fondo para poder leer. */
export function musicReading(on) { band.reading(on); }

// ---- Selección de pista (para el menú y el HUD) ----
export function getTracks() { return TRACKS.map((t) => ({ title: t.title, emoji: t.emoji })); }
export function getTrackSelection() { return selMode; }
export function selectTrack(mode) {
  selMode = (mode === 'auto') ? 'auto' : (Number(mode) % TRACKS.length + TRACKS.length) % TRACKS.length;
  localStorage.setItem('ed:track', String(selMode));
  if (selMode !== 'auto') trackIdx = Number(selMode);
  if (playing && !fallback) band.play(pick());
}
