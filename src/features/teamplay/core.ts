/* Team mode (QR) shared by "Where Is It?" and "Find Them!": pure rules, no React and no network,
   so scripts/test-*.mjs can import this file directly. */

export const MAX_TEAMS = 30;
export const RANK_POINTS = [100, 70, 50, 30] as const;
export const SPEED_MAX = 1000;
export const SPEED_MIN = 100;

export type TeamGameId = 'where-is-it' | 'find-them' | 'live-quiz';
export type Phase = 'lobby' | 'round' | 'reveal' | 'ended';
export type Scoring = 'order' | 'speed';

export const cleanName = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 18);
export const validCode = (c: string) => /^[A-Z0-9]{4,8}$/.test(c);

/** Points for the n-th correct team (1-based): 100 / 70 / 50 / 30, and 30 for everybody after that. */
export const rankPoints = (rank: number): number => (rank < 1 ? 0 : (RANK_POINTS[Math.min(rank, RANK_POINTS.length) - 1] as number));

/** Speed points: 1000 at 0 s, falling linearly to 100 at the time limit (never below 100 for a correct answer). */
export function speedPoints(ms: number, limitMs: number): number {
  const f = Math.min(1, Math.max(0, ms / Math.max(1, limitMs)));
  return Math.round(SPEED_MAX - (SPEED_MAX - SPEED_MIN) * f);
}

export interface Answer { peer: string; ok: boolean; /** ms since the round started */ ms: number }
export interface Scored { peer: string; ok: boolean; ms: number; pts: number; /** 1-based among the correct answers, 0 when wrong */ rank: number }

/** Scores a closed round. One attempt per team: only the first answer of each peer counts. Ties in time keep arrival order. */
export function scoreRound(scoring: Scoring, answers: Answer[], limitMs: number): Scored[] {
  const seen = new Set<string>();
  const first = answers.filter((a) => (seen.has(a.peer) ? false : (seen.add(a.peer), true)));
  const order = first.filter((a) => a.ok).sort((a, b) => a.ms - b.ms);
  const rankOf = new Map(order.map((a, i) => [a.peer, i + 1] as const));
  return first.map((a) => {
    const rank = rankOf.get(a.peer) ?? 0;
    const pts = !a.ok ? 0 : scoring === 'order' ? rankPoints(rank) : speedPoints(a.ms, limitMs);
    return { peer: a.peer, ok: a.ok, ms: a.ms, pts, rank };
  });
}

/** The round ends early when every team that is online has answered (and at least one is online). */
export const everyoneAnswered = (teams: { online: boolean; answered: boolean }[]): boolean => {
  const on = teams.filter((t) => t.online);
  return on.length > 0 && on.every((t) => t.answered);
};

export interface Ranked { peer: string; name: string; score: number }
/** Scoreboard order: score desc, then name. */
export const ranking = <T extends Ranked>(teams: T[]): T[] => [...teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
/** Podium places with shared places for equal scores (1, 1, 3...). */
export function places<T extends Ranked>(teams: T[]): (T & { place: number })[] {
  const r = ranking(teams);
  return r.map((t, i) => ({ ...t, place: r.findIndex((x) => x.score === t.score) + 1 || i + 1 }));
}

export const fmtSecs = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
