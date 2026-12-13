/* Weekly team points: pure helpers (no React, no storage). A board belongs to one class group; its teams
   collect points all week, and every Monday a new week starts from zero while past weeks stay as history. */
export interface WeeklyTeam { id: string; name: string; color: string }
export interface PointEntry { team: string; pts: number; at: string }
export interface WeeklyBoard { id: string; name: string; teams: WeeklyTeam[]; log: PointEntry[] }

/** Keep about half a school year of history per board. */
export const KEEP_WEEKS = 26;
export const MAX_TEAMS = 8;

/** Monday (local time) of the week that contains `d`, as YYYY-MM-DD. */
export function weekKey(d: Date | string): string {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Monday `n` weeks before (negative) or after the given week. */
export function shiftWeek(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return weekKey(new Date(y, m - 1, d + 7 * n, 12));
}

/** "Dec 7 – Dec 13" in English (the teacher area is in English). */
export function weekLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const a = new Date(y, m - 1, d, 12), b = new Date(y, m - 1, d + 6, 12);
  const f = (x: Date) => x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${f(a)} – ${f(b)}`;
}

/** Points per team in one week (teams with no points get 0). */
export function weekTotals(board: WeeklyBoard, key: string): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(board.teams.map((t) => [t.id, 0]));
  for (const e of board.log) if (e.team in out && weekKey(e.at) === key) out[e.team] = (out[e.team] ?? 0) + e.pts;
  return out;
}

/** Ids of the leading teams of a week (empty when nobody has points). */
export function leaders(totals: Record<string, number>): string[] {
  const vals = Object.values(totals);
  const top = vals.length ? Math.max(...vals) : 0;
  return top > 0 ? Object.keys(totals).filter((k) => totals[k] === top) : [];
}

/** Past weeks that have points, newest first, with their totals and winners. */
export function history(board: WeeklyBoard, current: string): { key: string; totals: Record<string, number>; winners: string[] }[] {
  const keys = [...new Set(board.log.map((e) => weekKey(e.at)))].filter((k) => k < current).sort().reverse();
  return keys.map((key) => { const totals = weekTotals(board, key); return { key, totals, winners: leaders(totals) }; });
}

/** Drops entries older than KEEP_WEEKS and entries of teams that no longer exist. */
export function prune(board: WeeklyBoard, now = new Date()): WeeklyBoard {
  const oldest = shiftWeek(weekKey(now), -KEEP_WEEKS);
  const ids = new Set(board.teams.map((t) => t.id));
  const log = board.log.filter((e) => ids.has(e.team) && weekKey(e.at) >= oldest);
  return log.length === board.log.length ? board : { ...board, log };
}
