// @ts-nocheck
// Language Defenders soundtrack: five original tracks made for this game, synthesised from
// scratch by scripts/defenders-soundtrack.mjs (melodic dubstep, glitch hop and the menu theme).
// Each song is written in parts, and lib/soundtrack/tracks plays them by bars: its quiet bars while the player
// plants and rests, its build-up when a wave comes, its drop during the fight and the last drop in the final crowd.
// "auto" changes the song at each rest and keeps Moonrise for the menu; a fixed choice stays on that track.
// Nothing from the first game's adventure music is left here.
import { TrackBand } from '../../../lib/soundtrack/tracks';

const pc = (bars) => bars.map((c) => c.map((m) => m % 12));
const TRACKS = [
  { title: 'Dead Signal · dubstep', emoji: '🧟', src: '/defenders/music/dead_signal.mp3', bpm: 140, bars: 40, home: [5, 8, 0], chords: pc([[53, 56, 60], [49, 53, 56], [56, 60, 63], [51, 55, 58]]),
    cuts: { menu: [[2, 6], [26, 30]], calm: [[2, 6], [26, 30]], battle: [[8, 24]], final: [[32, 40], [16, 24]] }, enter: { battle: [6, 8], final: [30, 32] } },
  { title: 'Corridor Groove · glitch hop', emoji: '📟', src: '/defenders/music/corridor_groove.mp3', bpm: 105, bars: 32, home: [4, 7, 11], chords: pc([[52, 55, 59], [52, 55, 59], [48, 52, 55], [48, 52, 55], [55, 59, 62], [55, 59, 62], [50, 54, 57], [50, 54, 57]]),
    cuts: { menu: [[0, 4], [20, 24]], calm: [[0, 4], [20, 24]], battle: [[8, 20], [4, 8]], final: [[12, 20]] }, enter: { battle: [30, 32], final: [28, 32] } },
  { title: 'Neon Requiem · dubstep', emoji: '⚰️', src: '/defenders/music/neon_requiem.mp3', bpm: 145, bars: 40, home: [0, 3, 7], chords: pc([[48, 51, 55], [56, 60, 63], [51, 55, 58], [50, 55, 59]]),
    cuts: { menu: [[2, 6], [26, 30]], calm: [[2, 6], [26, 30]], battle: [[8, 24]], final: [[32, 40], [16, 24]] }, enter: { battle: [6, 8], final: [30, 32] } },
  { title: 'Static Hop · glitch hop', emoji: '📻', src: '/defenders/music/static_hop.mp3', bpm: 112, bars: 32, home: [9, 0, 4], chords: pc([[57, 60, 64], [57, 60, 64], [53, 57, 60], [53, 57, 60], [48, 52, 55], [48, 52, 55], [55, 59, 62], [55, 59, 62]]),
    cuts: { menu: [[0, 4], [20, 24]], calm: [[0, 4], [20, 24]], battle: [[8, 16], [24, 30], [6, 8]], final: [[24, 30], [14, 16]] }, enter: { battle: [30, 32], final: [30, 32] } },
  { title: 'Moonrise', emoji: '🌕', src: '/defenders/music/moonrise.mp3', bpm: 90, bars: 24, home: [2, 5, 9], chords: pc([[50, 53, 57], [50, 53, 57], [46, 50, 53], [46, 50, 53], [53, 57, 60], [53, 57, 60], [48, 52, 55], [48, 52, 55]]),
    cuts: { menu: [[0, 24]], calm: [[0, 8]], battle: [[8, 24]], final: [[16, 24]] } },
];
const MENU = 4;

export const band = new TrackBand(TRACKS);
let trackIdx = 0;
let playing = false;
let waitingTap = null; // removes the pending tap listeners
let scene = 'menu';
let rests = 0;

const stored = localStorage.getItem('ld:track');
// 'auto' rotates the playlist; a number loops that track. A choice saved for a removed track goes back to auto.
let selMode = stored !== null && stored !== 'auto' && Number(stored) >= 0 && Number(stored) < TRACKS.length ? Number(stored) : 'auto';
const pick = () => (selMode !== 'auto' ? Number(selMode) : scene === 'menu' ? MENU : trackIdx % MENU);

// The browser does not start sound before a tap: start on the next one.
function wake() {
  const c = band.ctx();
  if (!c || c.state === 'running' || waitingTap) return;
  const go = () => { band.ctx(); if (waitingTap) waitingTap(); };
  waitingTap = () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); waitingTap = null; };
  window.addEventListener('pointerdown', go); window.addEventListener('keydown', go);
}

// Drop the pending "start on next tap" listeners (the game screen is closing).
export function disposeMusic() { stopMusic(); if (waitingTap) waitingTap(); scene = 'menu'; band.reading(false); }

export function startMusic() {
  if (playing) return;
  playing = true;
  wake();
  band.setScene(scene);
  band.play(pick());
}
export function stopMusic() { playing = false; band.stop(); }
export function isMusicPlaying() { return playing; }
export function setMusicVolume(v) { band.setVolume(Math.max(0, Math.min(1, v))); }

/** The game tells which moment it is ('menu', 'calm', 'battle', 'final'); the part changes on the next bar. */
export function musicScene(s) {
  if (s === scene) return;
  const before = scene; scene = s;
  // in auto, a new song comes in every second rest
  if (selMode === 'auto' && s === 'calm' && before !== 'menu' && ++rests % 2 === 0) trackIdx++;
  if (s === 'menu') { rests = 0; trackIdx++; }
  band.setScene(s);
  if (playing && band.current !== pick()) band.play(pick());
  if (playing && selMode === 'auto' && s === 'battle' && rests % 2) band.prepare((trackIdx + 1) % MENU);
}
/** A question is on the screen: the music goes behind a curtain. */
export function musicReading(on) { band.reading(on); }

// ---- Track choice (menu and HUD) ----
export function getTracks() {
  return TRACKS.map((t) => ({ title: t.title, emoji: t.emoji }));
}

export function getTrackSelection() { return selMode; }

export function selectTrack(mode) {
  selMode = mode === 'auto' ? 'auto' : ((Number(mode) % TRACKS.length) + TRACKS.length) % TRACKS.length;
  localStorage.setItem('ld:track', String(selMode));
  if (selMode !== 'auto' && selMode < MENU) trackIdx = Number(selMode);
  if (playing) band.play(pick());
}
