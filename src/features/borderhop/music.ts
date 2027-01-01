/* Border Hop's own background music: its glitch-hop, with a version for the menu, one to think and one for the winner.
   Same on/off preference as before ('events:music'); the events menu keeps its ragtime. */
import { isSoundtrackMuted, setSoundtrackMuted, startSoundtrack, stopSoundtrack } from '@/features/events/soundtracks';

export { musicPref, setMusicPref } from '@/features/events/menu/music';

let on = false;
/** Turning the music on here is an explicit choice, so it also lifts a mute left by another game. */
export function startMusic() {
  if (isSoundtrackMuted()) setSoundtrackMuted(false);
  startSoundtrack('glitch-hop'); // waits for the first gesture by itself if the browser needs one
  on = true;
}
export function stopMusic() {
  if (!on) return;
  on = false;
  stopSoundtrack();
}
export const musicPlaying = () => on;
