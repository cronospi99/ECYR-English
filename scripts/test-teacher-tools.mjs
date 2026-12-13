#!/usr/bin/env node
/** Pruebas de las herramientas del docente (panel, exportación .xlsx): npm run test:teacher */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const X = await jiti.import(path.join(ROOT, 'src/lib/xlsx.ts'));
const CI = await jiti.import(path.join(ROOT, 'src/lib/classInsights.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };

// --- xlsx basics
ok(X.crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'crc32 check value');
ok(X.colName(0) === 'A' && X.colName(25) === 'Z' && X.colName(26) === 'AA' && X.colName(701) === 'ZZ' && X.colName(702) === 'AAA', 'column names');
const used = new Set();
ok(X.safeSheetName('a/b:c*?[x]', used) === 'a b c   x', 'sheet name cleaned');
ok(X.safeSheetName('A B C   X', used) !== 'A B C   X', 'duplicate sheet names get a suffix');

// --- insights
const now = new Date('2026-12-13T15:00:00');
const day = (n) => new Date(now.getTime() - n * 86400000).toISOString();
const dk = (n) => { const d = new Date(now.getTime() - n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const base = () => ({ xp: 0, skillXp: {}, dailyXp: {}, streak: { current: 0, best: 0, lastDay: null }, units: {}, topics: {}, readings: {}, bank: {}, games: {}, activity: [], targetLevel: 'A1', dailyGoal: 30, updatedAt: day(0) });
const ana = { profile: { id: 'a', full_name: 'Ana <Pérez> & Co', email: 'ana@x.co' }, syncedAt: day(0), progress: { ...base(), xp: 300,
  dailyXp: { [dk(0)]: 20, [dk(2)]: 10, [dk(20)]: 5 },
  units: { 'A1-1': { score: 90, at: day(5) }, 'A1-2': { score: 40, at: day(3) } },
  activity: [
    { id: '1', kind: 'unit', title: 'U2', skill: 'grammar', xp: 10, score: 40, at: day(1) },
    { id: '2', kind: 'unit', title: 'U2', skill: 'grammar', xp: 10, score: 50, at: day(3) },
    { id: '3', kind: 'reading', title: 'R', skill: 'reading', xp: 10, score: 90, at: day(4) },
    { id: '4', kind: 'reading', title: 'R', skill: 'reading', xp: 10, score: 80, at: day(10) },
    { id: '5', kind: 'unit', title: 'old', skill: 'grammar', xp: 10, score: 100, at: day(90) },
  ] } };
const leo = { profile: { id: 'b', full_name: 'Leo', email: null }, syncedAt: null, progress: base() };
const ia = CI.studentInsight(ana, null, now);
ok(ia.activeDays14 === 2 && ia.activeDays30 === 3, `active days ${ia.activeDays14}/${ia.activeDays30}`);
ok(ia.acts7 === 3, `activities in 7 days = ${ia.acts7}`);
ok(ia.skillAvg.grammar === 45 && ia.skillAvg.reading === 85, 'skill averages ignore activity older than 60 days');
ok(ia.weakestSkill === 'grammar', 'weakest skill');
ok(ia.weakSpots.length === 1 && ia.weakSpots[0].key === 'A1-2', 'weak spots below 70');
ok(ia.reasons.some((r) => r.startsWith('Low Grammar')), 'reason for low skill');
const il = CI.studentInsight(leo, null, now);
ok(il.reasons[0] === 'No activity yet' && il.avgScore === null && il.weakestSkill === null, 'empty student');
const withUse = CI.studentInsight(leo, { minutes7: 12, minutes30: 40, activeDays30: 3, lastAt: day(1) }, now);
ok(withUse.daysIdle === 1 && !withUse.reasons.includes('No activity yet'), 'usage counts as activity');
const sum = CI.classSummary([ia, il]);
ok(sum.students === 2 && sum.active7 === 1 && sum.attention.length === 2, 'class summary');
ok(sum.hardest[0]?.key === 'A1-2', 'hardest item');
ok(CI.spotLabel('unit', 'B2-11') === 'B2 · Unit 11', 'unit label');
ok(CI.toFiveScale(0) === 1 && CI.toFiveScale(100) === 5 && CI.toFiveScale(70) === 3.8, 'five scale');

// --- workbook round trip (openpyxl when available)
const sheets = CI.gradeSheets([ana, leo], [ia, il], [{ student: 'Ana', task: 'Unit 2 quiz', due: day(-2), status: 'Pending', score: null, doneAt: null }]);
ok(sheets.map((s) => s.name).join('|') === 'Summary|Scores by item|Skills %|Tasks', 'sheet list');
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'xlsx-')), 'grades.xlsx');
fs.writeFileSync(file, X.buildXlsx(sheets));
const { spawnSync } = await import('node:child_process');
const py = spawnSync('python3', ['-I', '-c', `
import sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
print('|'.join(wb.sheetnames))
ws = wb['Summary']
print(ws['A2'].value, '|', ws['F2'].value, '|', ws['G2'].value, '|', ws.max_row)
print(wb['Scores by item']['D3'].value, wb['Scores by item']['E3'].value)
print(ws['A1'].font.b, ws.freeze_panes)
`, file], { encoding: 'utf8' });
if (py.status === 0) {
  const [names, row, item, style] = py.stdout.trim().split('\n');
  ok(names === 'Summary|Scores by item|Skills %|Tasks', `openpyxl sheets ${names}`);
  ok(row === 'Ana <Pérez> & Co | 65 | 3.6 | 3', `openpyxl summary row ${row}`);
  ok(item === 'A1 · Unit 2 40', `openpyxl item ${item}`);
  ok(style === 'True A2', `bold header + frozen row ${style}`);
} else console.log('  (openpyxl not available, skipped the round trip)', py.stderr.slice(0, 200));

// --- live quiz (questions from the level books, used unchanged)
const LQ = await jiti.import(path.join(ROOT, 'src/features/livequiz/team.ts'));
const fakeBook = { level: 'A1', units: [
  { n: 1, title: 'Hello', test: [{ q: 'Pick hi', options: ['hi', 'bye', 'cat'], answer: 0, explain: 'Greeting' }, { q: 'bad', options: ['x'], answer: 0 }], quiz: { q: 'Two?', options: ['one', 'two'], answer: 1 } },
  { n: 2, title: 'Family', test: [{ q: 'Mother?', options: ['mum', 'dad', 'son', 'aunt'], answer: 0 }] },
] };
const before = JSON.stringify(fakeBook);
LQ.putBook(fakeBook);
ok(LQ.pool(fakeBook).length === 3, 'pool skips invalid questions');
ok(LQ.pool(fakeBook, 2).length === 1, 'pool by unit');
const plan = LQ.planQuiz({ level: 'A1', unit: 0, rounds: 10, secs: 20 });
ok(plan.length === 3 && plan.every((q) => q.ms === 20000), 'plan size and time');
ok(plan.every((q) => LQ.answerOf(q) >= 0 && q.options[LQ.answerOf(q)] === LQ.sourceOf(q.id).options[LQ.sourceOf(q.id).answer]), 'right answer found after shuffling');
ok(!plan.some((q) => 'answer' in q), 'the round never carries the answer');
const g = LQ.liveQuizGame, q0 = plan.find((q) => q.id === 'A1-1-t0');
ok(g.judge(q0, { i: LQ.answerOf(q0) }) && !g.judge(q0, { i: (LQ.answerOf(q0) + 1) % 3 }), 'judge');
ok(g.parse({ i: 2 }, q0)?.i === 2 && g.parse({ i: 3 }, q0) === null && g.parse({ i: 1.5 }, q0) === null && g.parse('x', q0) === null, 'parse validates the option');
ok(g.reveal(q0).explain === 'Greeting', 'reveal explanation');
ok(LQ.limitFor(5) === 10000 && LQ.limitFor(90) === 60000, 'time limits clamped');
ok(JSON.stringify(fakeBook) === before, 'the book is not modified');
try {
  const L = await jiti.import(path.join(ROOT, 'src/content/levels.ts'));
  for (const lv of LQ.QUIZ_LEVELS) {
    const b = await L.loadLevel(lv);
    const n = LQ.pool(b).length;
    ok(n > 0, `${lv} has quiz questions`);
    console.log(`  ${lv}: ${n} live quiz questions`);
  }
} catch (e) { console.log('  (real level books not loadable here, skipped)', String(e).slice(0, 160)); }

// --- weekly team points
const W = await jiti.import(path.join(ROOT, 'src/lib/weeklyTeams.ts'));
ok(W.weekKey(new Date(2026, 11, 13, 20)) === '2026-12-07', 'sunday belongs to the week of monday 7');
ok(W.weekKey(new Date(2026, 11, 14, 8)) === '2026-12-14', 'monday starts a new week');
ok(W.shiftWeek('2026-12-07', -1) === '2026-11-30' && W.shiftWeek('2026-12-28', 1) === '2027-01-04', 'shift weeks across months and years');
const at = (y, m, d) => new Date(y, m - 1, d, 10).toISOString();
const board = { id: 'b', name: '7A', teams: [{ id: 'r', name: 'Red', color: '#f00' }, { id: 'g', name: 'Green', color: '#0f0' }], log: [
  { team: 'r', pts: 3, at: at(2026, 12, 8) }, { team: 'g', pts: 5, at: at(2026, 12, 9) }, { team: 'r', pts: -1, at: at(2026, 12, 13) },
  { team: 'r', pts: 4, at: at(2026, 12, 1) }, { team: 'x', pts: 9, at: at(2026, 12, 8) },
] };
const tot = W.weekTotals(board, '2026-12-07');
ok(tot.r === 2 && tot.g === 5 && !('x' in tot), `week totals ${JSON.stringify(tot)}`);
ok(W.leaders(tot).join() === 'g' && W.leaders({ r: 0, g: 0 }).length === 0 && W.leaders({ r: 2, g: 2 }).length === 2, 'leaders');
const hist = W.history(board, '2026-12-07');
ok(hist.length === 1 && hist[0].key === '2026-11-30' && hist[0].winners.join() === 'r', 'history of past weeks');
const pr = W.prune({ ...board, log: [...board.log, { team: 'g', pts: 1, at: at(2026, 1, 5) }] }, new Date(2026, 11, 13));
ok(pr.log.length === 4, `prune old weeks and removed teams (${pr.log.length})`);
ok(W.weekLabel('2026-12-07') === 'Dec 7 – Dec 13', `week label ${W.weekLabel('2026-12-07')}`);

// --- ready lesson plans (built from the units as they are)
const LP = await jiti.import(path.join(ROOT, 'src/lib/lessonPlans.ts'));
ok(JSON.stringify(LP.fitMinutes([5, 10, 12, 10, 10, 3], 60)) !== '' && LP.fitMinutes([5, 10, 12, 10, 10, 3], 60).reduce((a, b) => a + b) === 60, 'times add up to 60');
ok(LP.fitMinutes([5, 10, 12, 10, 10, 8, 2], 45).reduce((a, b) => a + b) === 45 && Math.min(...LP.fitMinutes([5, 10, 12, 10, 10, 8, 2], 45)) >= 2, 'times add up to 45, none under 2');
ok(LP.split([1, 2, 3, 4, 5], 2).map((x) => x.length).join() === '3,2' && LP.split([1], 3).flat().length === 1, 'split lists');
ok(LP.sessionsOf({ classes: '10–11' }) === 2 && LP.sessionsOf({ classes: '15–21' }) === 4 && LP.sessionsOf({}) === 1, 'classes per unit');
ok(LP.minutesOf('12 min') === 12 && LP.minutesOf(undefined) === 10, 'minutes of a dynamic');
try {
  const L = await jiti.import(path.join(ROOT, 'src/content/levels.ts'));
  let plans = 0, bad = 0;
  for (const lv of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
    const b = await L.loadLevel(lv);
    const snap = JSON.stringify(b);
    for (const u of b.units) for (let s = 1; s <= LP.sessionsOf(u); s++) for (const m of LP.DURATIONS) {
      const p = LP.buildPlan(lv, u, s, m);
      plans++;
      const total = p.stages.reduce((a, x) => a + x.minutes, 0);
      if (total !== m || p.stages.length < 4 || p.stages.some((x) => x.minutes < 2)) bad++;
      if (s === p.sessions && !p.stages.some((x) => x.kind === 'check')) bad++;
    }
    ok(JSON.stringify(b) === snap, `${lv} book unchanged after building plans`);
  }
  ok(bad === 0, `${plans} plans, ${bad} with problems`);
  const a1 = (await L.loadLevel('A1')).units[2];
  const p = LP.buildPlan('A1', a1, 2, 60);
  ok(p.stages.some((x) => x.links.some((l) => l.to === '/teacher/live-quiz?level=A1&unit=3&rounds=10')), 'last class links the Live Quiz of the unit');
  ok(LP.planText(p).startsWith('A1 · Unit 3'), 'plain text version');
} catch (e) { ok(false, 'plans from the real books: ' + String(e).slice(0, 200)); }
const LQ2 = await jiti.import(path.join(ROOT, 'src/features/livequiz/team.ts'));
const fp = LQ2.setFromParams(new URLSearchParams('level=B1&unit=3&rounds=5'));
ok(fp.level === 'B1' && fp.unit === 3 && fp.rounds === 5 && LQ2.setFromParams(new URLSearchParams('level=Z9&rounds=99')).level === 'A1', 'live quiz link settings');

console.log(`teacher tools: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
