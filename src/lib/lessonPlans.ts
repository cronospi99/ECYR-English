/* Ready lesson plans: a full class (or the few classes a unit spans) put together from what each unit of the
   level books already has: goals, board layout, vocabulary, grammar points, class dynamics, speaking and
   writing tasks, the unit test and homework. Nothing is rewritten: every text is quoted as it is in the book.
   Pure (no React). */
import type { CefrLevel, Unit } from '@/content/types';

export type StageKind = 'warmup' | 'vocab' | 'grammar' | 'practice' | 'produce' | 'check' | 'homework';
export interface PlanLink { label: string; to: string }
export interface PlanStage {
  kind: StageKind;
  title: string;
  minutes: number;
  /** One line on what the class does, in the teacher's words of the app. */
  lead: string;
  /** Lines quoted from the book. */
  items: string[];
  detail?: string;
  links: PlanLink[];
}
export interface LessonPlan { level: CefrLevel; unit: number; title: string; session: number; sessions: number; minutes: number; stages: PlanStage[] }

export const DURATIONS = [45, 60, 90] as const;

/** How many classes the book gives the unit ("10–11" → 2), between 1 and 4. */
export function sessionsOf(u: Unit): number {
  const m = /(\d+)\s*[–-]\s*(\d+)/.exec(u.classes ?? '');
  if (!m) return 1;
  return Math.max(1, Math.min(4, Number(m[2]) - Number(m[1]) + 1));
}

/** "12 min" → 12 (default 10). */
export const minutesOf = (s?: string) => {
  const m = /(\d+)/.exec(s ?? '');
  return m ? Math.max(3, Math.min(40, Number(m[1]))) : 10;
};

/** Splits a list into `n` nearly equal consecutive parts. */
export function split<T>(list: readonly T[], n: number): T[][] {
  const out: T[][] = Array.from({ length: n }, () => []);
  list.forEach((x, i) => out[Math.min(n - 1, Math.floor((i * n) / Math.max(1, list.length)))]!.push(x));
  return out;
}

/** Scales stage times to the class length, keeping every stage at 2+ minutes and the total exact. */
export function fitMinutes(base: number[], total: number): number[] {
  const sum = base.reduce((a, b) => a + b, 0) || 1;
  const raw = base.map((m) => (m * total) / sum);
  const out = raw.map((m) => Math.max(2, Math.floor(m)));
  let diff = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((m, i) => ({ i, f: m - Math.floor(m) })).sort((a, b) => b.f - a.f);
  for (let k = 0; diff > 0; k++, diff--) out[order[k % order.length]!.i]! += 1;
  for (let k = 0; diff < 0 && k < out.length * 40; k++) {
    const i = out.indexOf(Math.max(...out));
    if (out[i]! > 2) { out[i]! -= 1; diff++; }
  }
  return out;
}

const unitLink = (level: CefrLevel, n: number, tab?: string, label = 'Open in the unit'): PlanLink =>
  ({ label, to: `/learn/${level.toLowerCase()}/${n}${tab ? `?tab=${tab}` : ''}` });
const quizLink = (level: CefrLevel, n: number, rounds: number): PlanLink =>
  ({ label: 'Start Live Quiz with this unit', to: `/teacher/live-quiz?level=${level}&unit=${n}&rounds=${rounds}` });

export function buildPlan(level: CefrLevel, u: Unit, session: number, minutes: number): LessonPlan {
  const sessions = sessionsOf(u);
  const s = Math.max(1, Math.min(sessions, session));
  const first = s === 1, last = s === sessions;
  const grammar = split(u.grammar, sessions)[s - 1] ?? [];
  const dyn = u.dynamics ?? [];
  const dynParts = split(dyn, sessions)[s - 1] ?? [];
  const speaking = split(u.speaking ?? [], sessions)[s - 1] ?? [];
  const vocab = split(u.vocab, sessions)[s - 1] ?? [];
  const board = split((u.board ?? []).slice(1), sessions)[s - 1] ?? [];
  const stages: PlanStage[] = [];

  stages.push(first
    ? { kind: 'warmup', title: 'Warm-up and goals', minutes: 5, lead: `Introduce the topic: ${u.theme}. Share what they will be able to do.`, items: u.overview.goals, detail: u.board?.length ? `Board: ${u.board[0]}` : undefined, links: [unitLink(level, u.n)] }
    : { kind: 'warmup', title: 'Quick recap', minutes: 6, lead: 'Five quick questions from this unit to bring back last class.', items: [], links: [quizLink(level, u.n, 5)] });

  if (vocab.length) stages.push({ kind: 'vocab', title: 'Vocabulary', minutes: 10, lead: `Present ${vocab.length} words from the unit with their meaning and an example.`, items: vocab.slice(0, 12).map((v) => v.term), links: [unitLink(level, u.n, 'vocab')] });

  if (grammar.length) stages.push({
    kind: 'grammar', title: grammar.length > 1 ? 'Grammar' : `Grammar: ${grammar[0]!.name}`, minutes: 8 + 4 * grammar.length,
    lead: 'Present the rule with the examples of the unit, then check with two or three quick questions.',
    items: grammar.map((g) => g.name),
    detail: board.length ? `Board layout: ${board.join(' · ')}` : undefined,
    links: [unitLink(level, u.n, 'grammar')],
  });

  const d = dynParts[0] ?? dyn[(s - 1) % Math.max(1, dyn.length)];
  if (d) stages.push({ kind: 'practice', title: `Practice: ${d.name}`, minutes: minutesOf(d.minutes), lead: d.mode ? `${d.mode}.` : 'Class activity.', items: [d.how ?? ''].filter(Boolean), detail: d.payoff, links: [unitLink(level, u.n, 'practice')] });
  const d2 = dynParts[1];
  if (d2 && minutes >= 60) stages.push({ kind: 'practice', title: `Practice: ${d2.name}`, minutes: minutesOf(d2.minutes), lead: d2.mode ? `${d2.mode}.` : 'Class activity.', items: [d2.how ?? ''].filter(Boolean), detail: d2.payoff, links: [unitLink(level, u.n, 'practice')] });

  if (last && u.writing) stages.push({ kind: 'produce', title: `Writing: ${u.writing.title}`, minutes: 12, lead: u.writing.length ? `Write ${u.writing.length}.` : 'Short writing task.', items: [u.writing.brief], detail: u.writing.criteria?.length ? `Criteria: ${u.writing.criteria.join(' · ')}` : undefined, links: [unitLink(level, u.n, 'produce')] });
  else if (speaking.length) stages.push({ kind: 'produce', title: 'Speaking', minutes: 10, lead: 'Pairs or small groups; monitor and note two common mistakes for feedback.', items: speaking.slice(0, 3).map((t) => t.text), links: [unitLink(level, u.n, 'produce')] });

  if (last) stages.push({ kind: 'check', title: 'Check: Live Quiz', minutes: 8, lead: 'Teams answer on their phones; review the questions most teams missed.', items: [], links: [quizLink(level, u.n, 10)] });
  else if (u.quiz) stages.push({ kind: 'check', title: 'Exit ticket', minutes: 3, lead: 'Everyone answers before leaving.', items: [u.quiz.q, ...u.quiz.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`)], detail: `Answer: ${String.fromCharCode(65 + u.quiz.answer)}. ${u.quiz.options[u.quiz.answer] ?? ''}`, links: [] });

  if (last && u.homework) stages.push({ kind: 'homework', title: `Homework: ${u.homework.title}`, minutes: 2, lead: 'Explain the task and the deadline.', items: [u.homework.task], links: [] });

  const fitted = fitMinutes(stages.map((x) => x.minutes), minutes);
  return { level, unit: u.n, title: u.title, session: s, sessions, minutes, stages: stages.map((x, i) => ({ ...x, minutes: fitted[i]! })) };
}

/** Plain-text version for copying or printing. */
export function planText(p: LessonPlan): string {
  let t = 0;
  const lines = [`${p.level} · Unit ${p.unit} · ${p.title}`, `Class ${p.session} of ${p.sessions} · ${p.minutes} min`, ''];
  for (const s of p.stages) {
    lines.push(`${t}–${t + s.minutes}′  ${s.title}`, `   ${s.lead}`);
    for (const it of s.items) lines.push(`   • ${it}`);
    if (s.detail) lines.push(`   ${s.detail}`);
    lines.push('');
    t += s.minutes;
  }
  return lines.join('\n').trim();
}
