/**
 * Teacher dashboard maths: per-student activity, average scores by skill, weak
 * spots and simple "needs attention" reasons, plus the rows of the Excel export.
 * Pure functions over the synced learner records (no network), so they are easy to test.
 */
import type { Skill } from '@/content/types';
import { ALL_SKILLS, SKILL_INFO } from '@/lib/planner';
import { dayKey } from '@/lib/date';
import { currentLevel, unitsDone, type ProgressData } from '@/store/progress';
import type { Cell, SheetSpec } from '@/lib/xlsx';

/** Minimal shape needed from a student (a subset of StudentData). */
export interface InsightStudent {
  profile: { id: string; full_name: string | null; email: string | null };
  progress: ProgressData;
  syncedAt: string | null;
}

export interface UsageRow {
  minutes7: number;
  minutes30: number;
  activeDays30: number;
  lastAt: string | null;
}

export interface WeakSpot {
  kind: 'unit' | 'topic' | 'reading' | 'bank';
  key: string;
  score: number;
  at: string;
}

export interface StudentInsight {
  id: string;
  name: string;
  email: string | null;
  level: string;
  xp: number;
  streak: number;
  units: number;
  /** Days with XP in the last 14 / 30 days (from the synced record). */
  activeDays14: number;
  activeDays30: number;
  /** Activities in the last 7 days. */
  acts7: number;
  xp7: number;
  /** Average score of scored activities in the last 60 days, by skill (null = no data). */
  skillAvg: Record<Skill, number | null>;
  avgScore: number | null;
  weakestSkill: Skill | null;
  weakSpots: WeakSpot[];
  last: string | null;
  daysIdle: number | null;
  usage: UsageRow | null;
  reasons: string[];
}

export const PASS = 70;
const DAY = 86_400_000;

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

function countActiveDays(dailyXp: Record<string, number>, days: number, now: Date): number {
  let n = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getTime() - i * DAY);
    if ((dailyXp[dayKey(d)] ?? 0) > 0) n++;
  }
  return n;
}

export function studentInsight(s: InsightStudent, usage: UsageRow | null = null, now = new Date()): StudentInsight {
  const p = s.progress;
  const since60 = now.getTime() - 60 * DAY;
  const since7 = now.getTime() - 7 * DAY;
  const byskill = Object.fromEntries(ALL_SKILLS.map((k) => [k, [] as number[]])) as Record<Skill, number[]>;
  const all: number[] = [];
  let acts7 = 0;
  let xp7 = 0;
  for (const a of p.activity) {
    const t = new Date(a.at).getTime();
    if (!Number.isFinite(t)) continue;
    if (t >= since7) {
      acts7++;
      xp7 += a.xp || 0;
    }
    if (t >= since60 && typeof a.score === 'number' && a.score >= 0 && a.score <= 100) {
      (byskill[a.skill] ??= []).push(a.score);
      all.push(a.score);
    }
  }
  const skillAvg = Object.fromEntries(ALL_SKILLS.map((k) => [k, avg(byskill[k] ?? [])])) as Record<Skill, number | null>;
  // Weakest skill: lowest average among skills with at least 2 scored activities.
  let weakestSkill: Skill | null = null;
  for (const k of ALL_SKILLS) {
    const v = skillAvg[k];
    if (v == null || (byskill[k]?.length ?? 0) < 2) continue;
    if (weakestSkill == null || v < (skillAvg[weakestSkill] ?? 101)) weakestSkill = k;
  }
  const weakSpots: WeakSpot[] = [];
  const push = (kind: WeakSpot['kind'], rec: Record<string, { score: number; at: string }>) =>
    Object.entries(rec ?? {}).forEach(([key, c]) => {
      if (c && typeof c.score === 'number' && c.score < PASS) weakSpots.push({ kind, key, score: c.score, at: c.at });
    });
  push('unit', p.units);
  push('topic', p.topics);
  push('reading', p.readings);
  push('bank', p.bank);
  weakSpots.sort((a, b) => a.score - b.score);

  const last = p.activity[0]?.at ?? s.syncedAt ?? null;
  const lastUse = [last, usage?.lastAt ?? null].filter(Boolean).sort().pop() ?? null;
  const daysIdle = lastUse ? Math.max(0, Math.floor((now.getTime() - new Date(lastUse).getTime()) / DAY)) : null;
  const avgScore = avg(all);

  const reasons: string[] = [];
  if (daysIdle == null) reasons.push('No activity yet');
  else if (daysIdle >= 7) reasons.push(`Inactive ${daysIdle} days`);
  if (avgScore != null && avgScore < 60) reasons.push(`Average ${avgScore}%`);
  if (weakestSkill && (skillAvg[weakestSkill] ?? 100) < 60) reasons.push(`Low ${SKILL_INFO[weakestSkill].label} (${skillAvg[weakestSkill]}%)`);
  if (weakSpots.length >= 3) reasons.push(`${weakSpots.length} items below ${PASS}%`);

  return {
    id: s.profile.id,
    name: s.profile.full_name || s.profile.email || 'Student',
    email: s.profile.email,
    level: currentLevel(p.units),
    xp: p.xp,
    streak: p.streak?.current ?? 0,
    units: unitsDone(p.units),
    activeDays14: countActiveDays(p.dailyXp ?? {}, 14, now),
    activeDays30: countActiveDays(p.dailyXp ?? {}, 30, now),
    acts7,
    xp7,
    skillAvg,
    avgScore,
    weakestSkill,
    weakSpots,
    last: lastUse,
    daysIdle,
    usage,
    reasons,
  };
}

export interface ClassSummary {
  students: number;
  active7: number;
  avgScore: number | null;
  /** Class average by skill over students with data, with how many students it covers. */
  skills: { skill: Skill; avg: number | null; n: number }[];
  attention: StudentInsight[];
  /** Minutes in the last 7 days, when the usage function is installed. */
  minutes7: number | null;
  /** Most failed units/topics across the class. */
  hardest: { kind: WeakSpot['kind']; key: string; students: number; avg: number }[];
}

export function classSummary(list: StudentInsight[]): ClassSummary {
  const skills = ALL_SKILLS.map((skill) => {
    const vals = list.map((s) => s.skillAvg[skill]).filter((v): v is number => v != null);
    return { skill, avg: avg(vals), n: vals.length };
  });
  const hard = new Map<string, { kind: WeakSpot['kind']; key: string; scores: number[] }>();
  list.forEach((s) =>
    s.weakSpots.forEach((w) => {
      const id = `${w.kind}:${w.key}`;
      const e = hard.get(id) ?? { kind: w.kind, key: w.key, scores: [] };
      e.scores.push(w.score);
      hard.set(id, e);
    }),
  );
  const withUsage = list.filter((s) => s.usage);
  return {
    students: list.length,
    active7: list.filter((s) => s.daysIdle != null && s.daysIdle < 7).length,
    avgScore: avg(list.map((s) => s.avgScore).filter((v): v is number => v != null)),
    skills,
    attention: list.filter((s) => s.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length || (b.daysIdle ?? 999) - (a.daysIdle ?? 999)),
    minutes7: withUsage.length ? Math.round(withUsage.reduce((n, s) => n + (s.usage?.minutes7 ?? 0), 0)) : null,
    hardest: [...hard.values()]
      .map((h) => ({ kind: h.kind, key: h.key, students: h.scores.length, avg: avg(h.scores) ?? 0 }))
      .sort((a, b) => b.students - a.students || a.avg - b.avg)
      .slice(0, 8),
  };
}

/** "A1-3" → "A1 · Unit 3"; other kinds keep their id. */
export function spotLabel(kind: WeakSpot['kind'], key: string): string {
  if (kind === 'unit') {
    const m = /^([A-C][12])-(\d+)$/i.exec(key);
    if (m) return `${m[1]!.toUpperCase()} · Unit ${m[2]}`;
  }
  const k = { unit: 'Unit', topic: 'Foundations', reading: 'Reading', bank: 'Vocabulary bank' }[kind];
  return `${k} · ${key}`;
}

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${dayKey(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** 0–100 → Colombian 1.0–5.0 scale (one decimal). */
export const toFiveScale = (pct: number) => Math.round((1 + (Math.max(0, Math.min(100, pct)) / 100) * 4) * 10) / 10;

export interface TaskExportRow {
  student: string;
  task: string;
  due: string | null;
  status: string;
  score: number | null;
  doneAt: string | null;
}

/** Sheets of the grades workbook: summary, scores by item, skills and (optionally) tasks. */
export function gradeSheets(students: InsightStudent[], insights: StudentInsight[], tasks: TaskExportRow[] = []): SheetSpec[] {
  const byId = new Map(insights.map((i) => [i.id, i]));
  const summary: Cell[][] = [
    ['Student', 'Email', 'Level', 'XP', 'Units done', 'Average %', 'Average 1–5', 'Weakest skill', 'Active days (30 d)', 'Minutes (7 d)', 'Minutes (30 d)', 'Activities (7 d)', 'Streak', 'Last activity', 'Needs attention'],
  ];
  const skills: Cell[][] = [['Student', ...ALL_SKILLS.map((k) => SKILL_INFO[k].label)]];
  const items: Cell[][] = [['Student', 'Email', 'Type', 'Item', 'Best score %', 'Score 1–5', 'Passed', 'Date']];
  const sorted = [...students].sort((a, b) => (a.profile.full_name ?? '').localeCompare(b.profile.full_name ?? ''));
  for (const s of sorted) {
    const i = byId.get(s.profile.id);
    if (!i) continue;
    summary.push([
      i.name,
      i.email ?? '',
      i.level,
      i.xp,
      i.units,
      i.avgScore,
      i.avgScore == null ? null : toFiveScale(i.avgScore),
      i.weakestSkill ? SKILL_INFO[i.weakestSkill].label : '',
      i.usage?.activeDays30 ?? i.activeDays30,
      i.usage ? Math.round(i.usage.minutes7) : null,
      i.usage ? Math.round(i.usage.minutes30) : null,
      i.acts7,
      i.streak,
      fmtDate(i.last),
      i.reasons.join('; '),
    ]);
    skills.push([i.name, ...ALL_SKILLS.map((k) => i.skillAvg[k])]);
    const groups: [WeakSpot['kind'], Record<string, { score: number; at: string }>][] = [
      ['unit', s.progress.units],
      ['topic', s.progress.topics],
      ['reading', s.progress.readings],
      ['bank', s.progress.bank],
    ];
    for (const [kind, rec] of groups)
      Object.entries(rec ?? {})
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
        .forEach(([key, c]) => items.push([i.name, i.email ?? '', kind, spotLabel(kind, key), c.score, toFiveScale(c.score), c.score >= PASS ? 'Yes' : 'No', fmtDate(c.at)]));
  }
  const sheets: SheetSpec[] = [
    { name: 'Summary', rows: summary },
    { name: 'Scores by item', rows: items },
    { name: 'Skills %', rows: skills },
  ];
  if (tasks.length)
    sheets.push({
      name: 'Tasks',
      rows: [['Student', 'Task', 'Due', 'Status', 'Score %', 'Done at'], ...tasks.map((t) => [t.student, t.task, fmtDate(t.due), t.status, t.score, fmtDate(t.doneAt)])],
    });
  return sheets;
}
