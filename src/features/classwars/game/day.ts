/* Class Wars — every match is a school day: a timetable of moments that change the game for a while.
   Entry (nobody can be hit), Recess (a place where everything pays double and walking is free), Pop
   quiz (one question for the whole class), Class change (everybody swaps places) and the Final bell
   (the last minute, answers count double). The host plans it; every screen gets it as events. */
import type { Game } from './constants';

export type Moment = 'entry' | 'recess' | 'exam' | 'swap' | 'bell';
export const MOMENTS: readonly Moment[] = ['entry', 'recess', 'exam', 'swap', 'bell'];
/** One moment: when it starts (match ms), how long, and its place (r = 0: everywhere). */
export interface DayEvent { k: Moment; at: number; ms: number; x: number; y: number; r: number; told?: boolean; begun?: boolean }

export const ENTRY_MS = 20000;
export const RECESS_MS = 30000;
export const RECESS_R = 420;
export const BELL_MS = 60000;
export const EXAM_MS = 20000;
/** Share of the class that has to get the pop quiz right for the class prize. */
export const EXAM_GOAL = 0.6;
/** How long before it starts a moment is announced. */
export const WARN: Record<Moment, number> = { entry: 0, recess: 10000, exam: 3000, swap: 4000, bell: 0 };

export function planDay(game: Game, durationMs: number): DayEvent[] {
  const ev = (k: Moment, at: number, ms: number): DayEvent => ({ k, at, ms, x: 0, y: 0, r: 0 });
  const out: DayEvent[] = [];
  if (game === 'arena' || game === 'kb') out.push(ev('entry', 0, ENTRY_MS));
  const cycle: Moment[] = game === 'climb' ? ['recess', 'exam'] : ['recess', 'exam', 'swap'];
  const gap = Math.max(45000, Math.min(120000, durationMs / 4));
  for (let at = gap, i = 0; at < durationMs - BELL_MS - 15000; at += gap, i++) {
    const k = cycle[i % cycle.length];
    out.push(ev(k, at, k === 'recess' ? RECESS_MS : k === 'swap' ? 4000 : 1000));
  }
  if (durationMs >= 150000) out.push(ev('bell', durationMs - BELL_MS, BELL_MS));
  return out;
}

export const inside = (e: Pick<DayEvent, 'x' | 'y' | 'r'>, x: number, y: number) => !e.r || (x - e.x) ** 2 + (y - e.y) ** 2 < e.r * e.r;
/** What a correct answer is multiplied by at this moment and place. */
export const dayGain = (e: DayEvent | null, x: number, y: number) => (e && (e.k === 'bell' || (e.k === 'recess' && inside(e, x, y))) ? 2 : 1);
