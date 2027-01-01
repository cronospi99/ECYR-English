/**
 * The sound of the walking city: the "stroll" of the tune box (tunes.ts, a copy of the one of the platform), low
 * enough to read with, and lower still while somebody asks a question or a voice speaks. The 🔊 button of the bar
 * silences it together with the voices. Taxi Rush has a sound of its own (taxi/audio.ts).
 */
import { TuneBox } from "./tunes";

export const tune = new TuneBox();
let speaking = false, reading = false;
const curtain = (): void => tune.setTalking(speaking || reading);

/** `on`: walking the city (not in the menu, not in the taxi); `card`: something to read is in front. */
export function tuneScreen(on: boolean, card: boolean): void {
  reading = card;
  curtain();
  tune.setScene(card ? "think" : "menu");
  tune.play(on ? "stroll" : null);
}
export function tuneSpeaking(on: boolean): void { speaking = on; curtain(); }
export function tuneMute(muted: boolean): void { tune.effects = !muted; tune.setMusic(!muted); }

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => tune.sleep(document.hidden));
}
