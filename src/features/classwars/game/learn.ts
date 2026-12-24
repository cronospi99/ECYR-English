/* Class Wars — what the match learns about the questions and the students: which ones the class
   misses, who needs a hand, and which question suits each student next. Pure functions + a small
   store in the teacher's browser (how hard each question has turned out to be in past matches). */
import type { Q } from './questions';

/** One question in this match: tries, misses, wrong options chosen and who missed it. */
export interface QStat { q: string; right: string; tries: number; wrong: number; picks: Record<string, number>; who: number[] }
/** The last results of a student (1 right, 0 wrong), newest at the end. */
export type Recent = number[];

export function note(stats: Map<string, QStat>, q: Q, choice: number, idx: number) {
  let s = stats.get(q.q);
  if (!s) stats.set(q.q, (s = { q: q.q, right: q.o[q.a], tries: 0, wrong: 0, picks: {}, who: [] }));
  s.tries++;
  if (choice === q.a) return;
  s.wrong++;
  const o = q.o[choice];
  if (o) s.picks[o] = (s.picks[o] ?? 0) + 1;
  if (!s.who.includes(idx)) s.who.push(idx);
}

const RECENT = 8;
export const remember = (r: Recent, ok: boolean) => { r.push(ok ? 1 : 0); if (r.length > RECENT) r.shift(); };
/** −1 needs easier questions, 1 ready for harder ones, 0 as they come. */
export function mood(r: Recent): -1 | 0 | 1 {
  if (r.length < 5) return 0;
  const hit = r.reduce((s, v) => s + v, 0) / r.length;
  return hit <= 0.5 ? -1 : hit >= 0.85 ? 1 : 0;
}

/** Share of misses expected for a question: this match and past ones, pulled to the middle while there is little data. */
export function hardness(q: Q, stats: Map<string, QStat>, past: Past): number {
  const s = stats.get(q.q), p = past[keyOf(q.q)];
  const tries = (s?.tries ?? 0) + (p?.[0] ?? 0), wrong = (s?.wrong ?? 0) + (p?.[1] ?? 0);
  return (wrong + 1.2) / (tries + 4);
}

/** The next `n` questions for a student: from the ones coming up in their bag, the easiest or the
    hardest first when they need it. Nothing is skipped for good: the rest stays in the bag. */
export function choose(order: number[], pos: number, n: number, m: -1 | 0 | 1, hard: (i: number) => number): void {
  if (!m) return;
  const window = order.slice(pos, pos + n * 3);
  if (window.length <= n) return;
  const best = window.map((i, k) => ({ i, k, h: hard(i) * m })).sort((a, b) => b.h - a.h || a.k - b.k);
  // half of the batch fits the student; the other half keeps coming as it was
  const fit = best.slice(0, Math.ceil(n / 2)).map((x) => x.i);
  const rest = window.filter((i) => !fit.includes(i));
  const out: number[] = [];
  while (fit.length || rest.length) { if (fit.length) out.push(fit.shift()!); if (rest.length) out.push(rest.shift()!); }
  for (let k = 0; k < out.length; k++) order[pos + k] = out[k];
}

/* ------------------------------------------------------- past matches */
/** question key → [tries, misses] */
export type Past = Record<string, [number, number]>;
const PAST = 'cw:hard', PAST_MAX = 3000;
export function keyOf(q: string) {
  let h = 5381;
  for (let i = 0; i < q.length; i++) h = ((h * 33) ^ q.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
export function loadPast(): Past { try { return (JSON.parse(localStorage.getItem(PAST) || '{}') as Past) ?? {}; } catch { return {}; } }
export function savePast(past: Past, stats: Iterable<QStat>) {
  for (const s of stats) {
    const k = keyOf(s.q), [t, w] = past[k] ?? [0, 0];
    // old matches fade: the group changes
    const f = t > 60 ? 0.5 : 1;
    delete past[k];
    past[k] = [Math.round(t * f) + s.tries, Math.round(w * f) + s.wrong];
  }
  const keys = Object.keys(past);
  for (const k of keys.slice(0, Math.max(0, keys.length - PAST_MAX))) delete past[k];
  try { localStorage.setItem(PAST, JSON.stringify(past)); } catch { /* ignore */ }
}

/* ------------------------------------------------------------- report */
export interface ReportRow { name: string; correct: number; wrong: number; help: 'low' | 'few' | null; unit: string }
export interface ReportQ { q: string; right: string; tries: number; wrong: number; pct: number; trap: string | null; names: string[] }
export interface Report { players: ReportRow[]; questions: ReportQ[]; answers: number; pct: number }

export function makeReport(players: { idx: number; name: string; correct: number; wrong: number; unit?: string }[], stats: Iterable<QStat>): Report {
  const names = new Map(players.map((p) => [p.idx, p.name]));
  const right = players.reduce((s, p) => s + p.correct, 0), wrong = players.reduce((s, p) => s + p.wrong, 0);
  const avg = players.length ? (right + wrong) / players.length : 0;
  const rows = players.map((p): ReportRow => {
    const n = p.correct + p.wrong;
    return { name: p.name, correct: p.correct, wrong: p.wrong, unit: p.unit ?? '', help: n >= 4 && p.correct / n < 0.5 ? 'low' : n < Math.max(2, avg * 0.3) ? 'few' : null };
  });
  const qs = [...stats].map((s): ReportQ => {
    const trap = Object.entries(s.picks).sort((a, b) => b[1] - a[1])[0];
    return { q: s.q, right: s.right, tries: s.tries, wrong: s.wrong, pct: Math.round(((s.tries - s.wrong) / s.tries) * 100), trap: trap ? trap[0] : null, names: s.who.map((i) => names.get(i)).filter((n): n is string => !!n) };
  });
  // what to review first: most students missing it, then the lowest share of right answers
  qs.sort((a, b) => b.names.length - a.names.length || a.pct - b.pct || b.tries - a.tries);
  const share = (r: ReportRow) => (r.correct + r.wrong ? r.correct / (r.correct + r.wrong) : 0);
  rows.sort((a, b) => share(a) - share(b));
  return { players: rows, questions: qs, answers: right + wrong, pct: right + wrong ? Math.round((right / (right + wrong)) * 100) : 0 };
}

const cell = (v: string | number) => { const s = String(v); return /^[=+\-@\t]/.test(s) || /[";\n]/.test(s) ? `"${(/^[=+\-@\t]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
/** The report as a spreadsheet file (semicolons: what Excel in Spanish opens straight away). */
export function reportCsv(r: Report, es: boolean): string {
  const L = es ? ['Estudiante', 'Unidad', 'Correctas', 'Falladas', '% de acierto', 'Pregunta', 'Respuesta correcta', 'Intentos', 'Falladas', '% de acierto', 'Error más común', 'Quiénes la fallaron']
    : ['Student', 'Unit', 'Right', 'Wrong', '% right', 'Question', 'Right answer', 'Tries', 'Wrong', '% right', 'Most common mistake', 'Who missed it'];
  const rows: (string | number)[][] = [L.slice(0, 5), ...r.players.map((p) => [p.name, p.unit, p.correct, p.wrong, p.correct + p.wrong ? Math.round((p.correct / (p.correct + p.wrong)) * 100) : '']), [], L.slice(5), ...r.questions.map((q) => [q.q, q.right, q.tries, q.wrong, q.pct, q.trap ?? '', q.names.join(', ')])];
  return '\ufeff' + rows.map((x) => x.map(cell).join(';')).join('\r\n');
}
