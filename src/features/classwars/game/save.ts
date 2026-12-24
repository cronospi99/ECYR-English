/* Class Wars — the match kept in the teacher's browser, so a reload (or a closed tab) does not lose
   the class's game. Two entries: the questions (written once) and the state (every 5 s). */
import type { HostConfig, HostState } from './host';
import type { Q } from './questions';

const STATE = 'cw:live', QUESTIONS = 'cw:live:q';
/** A match older than this is not offered again. */
export const SAVE_TTL = 30 * 60000;

export interface SavedMatch { v: 1; at: number; owner: string; cfg: Omit<HostConfig, 'questions'>; state: HostState }

export function writeQuestions(q: Q[]) { try { localStorage.setItem(QUESTIONS, JSON.stringify(q)); } catch { /* storage full: the match goes on without a copy */ } }
export function writeMatch(m: SavedMatch) { try { localStorage.setItem(STATE, JSON.stringify(m)); } catch { /* ignore */ } }
export function clearMatch() { try { localStorage.removeItem(STATE); localStorage.removeItem(QUESTIONS); } catch { /* ignore */ } }

/** The unfinished match of this teacher, if there is a recent one. */
export function savedMatch(owner: string, now = Date.now()): (SavedMatch & { cfg: HostConfig }) | null {
  try {
    const m = JSON.parse(localStorage.getItem(STATE) || 'null') as SavedMatch | null;
    const questions = JSON.parse(localStorage.getItem(QUESTIONS) || 'null') as Q[] | null;
    if (!m || m.v !== 1 || m.owner !== owner || now - m.at > SAVE_TTL || !Array.isArray(questions) || !questions.length || !m.state?.sim?.players?.length) return null;
    return { ...m, cfg: { ...m.cfg, questions } };
  } catch { return null; }
}
