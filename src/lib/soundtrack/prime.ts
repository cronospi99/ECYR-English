/* Sound allowed from the tap that opens a game. Safari only starts a player inside the tap itself, and by the time the
   game has downloaded that tap is over. So the link to the game calls `prime`: it wakes the player of a game already
   visited, or starts an empty one that the game's conductor adopts when it opens. */
let warm: AudioContext | null = null, tm = 0;
const wakers = new Map<string, () => void>();

/** A game says how to wake its player, for the next time it is opened. */
export const onPrime = (game: string, wake: () => void) => { wakers.set(game, wake); };

/** Call it inside the tap. `to` is where the tap leads. */
export function prime(to: string) {
  const game = /^\/(doodle|youdraw)\b/.exec(to) && 'doodlelab';
  if (!game) return;
  const wake = wakers.get(game);
  if (wake) { wake(); return; }
  try {
    warm ??= new AudioContext({ latencyHint: 'interactive' });
    void warm.resume().catch(() => {});
    clearTimeout(tm); tm = window.setTimeout(() => { void takePrimed()?.close().catch(() => {}); }, 30_000); // the game never opened
  } catch { warm = null; /* no Web Audio */ }
}
export function takePrimed() { const c = warm; warm = null; clearTimeout(tm); return c; }
