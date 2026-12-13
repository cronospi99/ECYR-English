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

console.log(`teacher tools: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
