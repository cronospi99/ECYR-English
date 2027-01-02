/* The house band of the Doodle Lab: original 1960s space-age music for Pass the Doodle and You Draw.
   120 beats per minute, so one second of any game clock is two beats and ten seconds are five bars.
   Everything is in F, effects included, and played by the same instruments (scripts/soundtrack). */
import { Conductor, type Score } from '@/lib/soundtrack/conductor';
import { onPrime, takePrimed } from '@/lib/soundtrack/prime';
import score from './score.json';

export const band = new Conductor(score as unknown as Score, '/audio/doodle-lab/', undefined, { warm: takePrimed });
onPrime('doodlelab', () => band.unlock());
export const BEAT = band.beat; // 500 ms
export const TITLES = { doodle: 'Doodle in Orbit', youdraw: 'You’re on the Air!' };
/** The last ten seconds of a turn have their own piece: five bars that land on zero. */
export const HURRY = 10_000;
if (import.meta.env.DEV) (window as unknown as { __band: unknown }).__band = band;
