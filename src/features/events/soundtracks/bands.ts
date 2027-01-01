/* The bands of the event themes: the tunes that each soundtrack already had, played by real instruments, with a version
   for each moment (theme, calm, party) and effects in the key of each one (scripts/soundtrack/class-games/themes.py).
   index.ts decides what sounds; if the files of a theme cannot be loaded it goes back to the first soundtrack (the
   synthesizers of this folder). */
import { Conductor, pocketOf, type HitOpts, type Score } from '@/lib/soundtrack/conductor';
import checkup from '@/lib/soundtrack/scores/check-up.json';
import garden from '@/lib/soundtrack/scores/garden-party.json';
import bhangra from '@/lib/soundtrack/scores/bhangra.json';
import royal from '@/lib/soundtrack/scores/royal.json';
import diwali from '@/lib/soundtrack/scores/diwali.json';
import pop from '@/lib/soundtrack/scores/pop.json';
import circuit from '@/lib/soundtrack/scores/circuit.json';
import glitch from '@/lib/soundtrack/scores/glitch-hop.json';
import type { SoundtrackTheme } from '.';

export type Scene = 'theme' | 'calm' | 'party';
const FILES: Record<SoundtrackTheme, [string, unknown]> = { 'check-up': ['check-up', checkup], 'garden-party': ['garden-party', garden], 'festival-bhangra': ['bhangra', bhangra], 'british-royal': ['royal', royal], diwali: ['diwali', diwali], 'cellphone-case': ['pop', pop], 'short-circuit': ['circuit', circuit], 'glitch-hop': ['glitch-hop', glitch] };

export interface Band { id: SoundtrackTheme; con: Conductor; /** What a beat lasts (ms) and the beats of its wheel. */ beat: number; end: number; ok: boolean; close: (() => void) | null }
const bands = new Map<string, Band>();
/** `pocket`: a student's phone, only with its own effects. */
export function bandOf(id: SoundtrackTheme, pocket = false): Band {
  let b = bands.get(id + pocket);
  if (!b) {
    const [dir, score] = FILES[id], s = score as Score & { end: number };
    b = { id, con: new Conductor(pocket ? pocketOf(s) : s, `/audio/${dir}/`, { music: 0.55, fx: 0.72 }, { share: true, rest: true }), beat: 60_000 / s.bpm, end: s.end, ok: true, close: null };
    bands.set(id + pocket, b);
  }
  return b;
}
export type { HitOpts };
