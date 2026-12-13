#!/usr/bin/env node
/**
 * Study tools logic: spaced-repetition schedule, My words merge/clean, study
 * counters merge and badge tiers. Bundles the TypeScript sources with rolldown
 * (Vite's bundler) and runs them in Node. npm run test:study
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'rolldown';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecyr-study-'));
const entry = path.join(tmp, 'entry.ts');
fs.writeFileSync(
  entry,
  `export * from '@/store/words';
export { cleanStudy, mergeStudy, initialStudy } from '@/store/study';
export { badgeState, badgeList } from '@/lib/achievements';
export { scoreAttempt, normalizeWords } from '@/lib/pronunciation';
export { placementNext, placementBlock } from '@/lib/placement';
export { initialProgress } from '@/store/progress';
export { dictationMatches, sentenceHas, buildListeningSprint } from '@/lib/listening';
export { levelStudyContent } from '@/lib/studyContent';
`,
);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis.window ?? { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: globalThis.localStorage };
await build({
  input: entry,
  cwd: ROOT,
  resolve: { alias: { '@': path.join(ROOT, 'src') } },
  platform: 'node',
  transform: { define: { 'import.meta.env': '{"DEV":false,"PROD":true}' } },
  logLevel: 'silent',
  output: { file: path.join(tmp, 'out.mjs'), format: 'esm', codeSplitting: false },
});
const m = await import(pathToFileURL(path.join(tmp, 'out.mjs')).href);

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  FAIL', msg); } };
const day = (n) => { const d = new Date(2026, 0, 10); d.setDate(d.getDate() + n); return m.normTerm ? d : d; };

// --- schedule ---
const fresh = { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
const now = new Date(2026, 0, 10, 12);
let s1 = m.schedule(fresh, 'good', now);
ok(s1.interval === 1 && s1.due === '2026-01-11', `good on a new card → 1 day (${s1.interval}, ${s1.due})`);
let s2 = m.schedule(s1, 'good', now);
ok(s2.interval === 3, `second good → 3 days (${s2.interval})`);
let s3 = m.schedule(s2, 'good', now);
ok(s3.interval >= 7 && s3.interval <= 8, `third good ≈ 7 days (${s3.interval})`);
const again = m.schedule(s3, 'again', now);
ok(again.interval === 0 && again.due === '2026-01-10' && again.lapses === 1 && again.reps === 0, 'again → due today, lapse counted');
ok(m.schedule(fresh, 'easy', now).interval > m.schedule(fresh, 'good', now).interval, 'easy > good');
ok(m.schedule(s2, 'hard', now).interval < m.schedule(s2, 'good', now).interval, 'hard < good');
let c = fresh; for (let i = 0; i < 30; i++) c = m.schedule(c, 'easy', now);
ok(c.interval <= 365 && c.ease <= 2.8, 'interval capped at a year, ease capped');
c = fresh; for (let i = 0; i < 30; i++) c = m.schedule(c, 'again', now);
ok(c.ease >= 1.3, 'ease floor 1.3');

// --- cleanWords ---
const dirty = { cards: { a: { term: '  Look   up ', due: 'bad', ease: 99, reps: -3, level: 'Z9' }, b: null, c: { term: '' } }, reviewsByDay: { '2026-01-01': 3, nope: 5 }, totalReviews: 'x', removed: { q: 1, r: '2026-01-01T00:00:00Z' } };
const cw = m.cleanWords(dirty);
ok(Object.keys(cw.cards).length === 1 && cw.cards['look up'], 'clean keeps valid card under normalised id');
ok(cw.cards['look up'].ease === 2.8 && cw.cards['look up'].reps === 0 && !cw.cards['look up'].level, 'clean clamps numbers and drops bad level');
ok(Object.keys(cw.reviewsByDay).length === 1 && cw.totalReviews === 0, 'clean filters review days');
ok(Object.keys(cw.removed).length === 1, 'clean filters tombstones');
ok(m.cleanWords(null) === null && m.cleanWords('x') === null, 'clean rejects non-objects');

// --- mergeWords ---
const card = (term, updatedAt, extra = {}) => ({ id: term, term, source: 'saved', addedAt: '2026-01-01T00:00:00Z', due: '2026-01-02', interval: 0, ease: 2.5, reps: 0, lapses: 0, updatedAt, ...extra });
const A = { cards: { run: card('run', '2026-01-05T00:00:00Z', { reps: 2 }), eat: card('eat', '2026-01-01T00:00:00Z') }, reviewsByDay: { '2026-01-05': 4 }, totalReviews: 10, removed: {}, updatedAt: '2026-01-05T00:00:00Z' };
const B = { cards: { run: card('run', '2026-01-03T00:00:00Z', { reps: 5 }), eat: card('eat', '2026-01-01T00:00:00Z'), go: card('go', '2026-01-04T00:00:00Z') }, reviewsByDay: { '2026-01-05': 2, '2026-01-06': 1 }, totalReviews: 7, removed: { eat: '2026-01-02T00:00:00Z' }, updatedAt: '2026-01-04T00:00:00Z' };
const M = m.mergeWords(A, B);
ok(M.cards.run.reps === 2, 'newer card copy wins');
ok(!M.cards.eat, 'card removed on another device after its last change stays removed');
ok(M.cards.go, 'new card from the other device arrives');
ok(M.reviewsByDay['2026-01-05'] === 4 && M.reviewsByDay['2026-01-06'] === 1 && M.totalReviews === 10, 'review counts keep the max');
const B2 = { ...B, cards: { ...B.cards, eat: card('eat', '2026-01-09T00:00:00Z') } };
const M2 = m.mergeWords(A, B2);
ok(M2.cards.eat && !M2.removed.eat, 'card saved again after removal comes back and drops its tombstone');

// --- dueCards ---
const due = m.dueCards({ x: card('x', '', { due: '2026-01-01' }), y: card('y', '', { due: '2026-02-01' }), z: card('z', '', { due: '2025-12-30' }) }, '2026-01-10');
ok(due.length === 2 && due[0].id === 'z', 'due list: only due cards, most overdue first');

// --- study counters ---
const sa = { ...m.initialStudy(), pron: { attempts: 5, best: 80, excellent: 1 }, placement: { level: 'B1', correct: 10, total: 15, at: '2026-01-02T00:00:00Z' }, certificates: { A1: '2026-01-05T00:00:00Z' } };
const sb = { ...m.initialStudy(), pron: { attempts: 3, best: 95, excellent: 2 }, placement: { level: 'B2', correct: 12, total: 15, at: '2026-01-03T00:00:00Z' }, certificates: { A1: '2026-01-01T00:00:00Z', A2: '2026-01-07T00:00:00Z' } };
const sm = m.mergeStudy(sa, sb);
ok(sm.pron.attempts === 5 && sm.pron.best === 95 && sm.pron.excellent === 2, 'study counters keep the max');
ok(sm.placement.level === 'B2', 'newest placement wins');
ok(sm.certificates.A1 === '2026-01-01T00:00:00Z' && sm.certificates.A2, 'first certificate date kept, others added');
ok(m.cleanStudy({ placement: { level: 'X' } }).placement === null, 'bad placement dropped');

// --- badges ---
const b = (value, goals) => m.badgeState({ id: 't', title: 't', how: '', icon: null, color: '', value, goals });
ok(b(0, [3, 7, 30, 100]).tier === null && b(0, [3, 7, 30, 100]).next === 3, 'no tier below first goal');
ok(b(7, [3, 7, 30, 100]).tier === 'silver', 'second goal → silver');
ok(b(500, [3, 7, 30, 100]).tier === 'diamond' && b(500, [3, 7, 30, 100]).next === null, 'all goals → diamond');
ok(b(1, [1]).tier === 'diamond', 'single-goal badge → top tier');
ok(Math.abs(b(5, [3, 7, 30, 100]).ratio - 0.5) < 1e-9, 'ratio between tiers');
const list = m.badgeList({ progress: m.initialProgress(), words: m.initialWords(), study: m.initialStudy(), gamePlays: 0 });
ok(list.length >= 12 && new Set(list.map((x) => x.id)).size === list.length, 'badge ids unique');
ok(list.every((x) => x.goals.every((g, i) => i === 0 || g > x.goals[i - 1])), 'badge goals increase');

// --- pronunciation scoring ---
const sc = (target, heard, conf = 0.9) => m.scoreAttempt(target, [{ transcript: heard, confidence: conf }]);
ok(sc('I would like a coffee, please.', 'i would like a coffee please').score >= 95, 'exact match scores high');
ok(sc('I would like a coffee, please.', 'I would like a copy please').score < 95, 'one wrong word lowers score');
ok(sc('I would like a coffee, please.', 'hello').score < 30, 'unrelated speech scores low');
const words = sc('She sells sea shells', 'she sells see shells').words;
ok(words.length === 4 && words[2].status !== 'ok' && words[0].status === 'ok', 'word-level marks');
ok(m.normalizeWords("Don't stop—it's 5 o'clock!").join(' ') === "don't stop it's 5 o'clock", 'normalise words');
ok(sc('twenty-one', 'twenty one').score >= 90, 'hyphen vs space');

// --- placement ---
ok(m.placementNext('A2', 5, 5).move === 'up', '5/5 → up');
ok(m.placementNext('A2', 1, 5).move === 'stop' && m.placementNext('A2', 1, 5).level === 'A1', '1/5 → stop below');
ok(m.placementNext('B1', 3, 5).move === 'stop' && m.placementNext('B1', 3, 5).level === 'B1', '3/5 → stays');
ok(m.placementNext('C2', 5, 5).move === 'stop' && m.placementNext('C2', 5, 5).level === 'C2', 'top level stops');
ok(m.placementNext('A1', 0, 5).level === 'A1', 'floor A1');

// --- quick listening ---
ok(m.dictationMatches('  Kitchen ', 'kitchen'), 'dictation ignores case and spaces');
ok(m.dictationMatches('kitchn', 'kitchen'), 'one typo allowed on long words');
ok(!m.dictationMatches('cta', 'cat'), 'no typo allowed on short words');
ok(!m.dictationMatches('', 'cat'), 'empty answer is wrong');
ok(m.sentenceHas('She cooks dinner every day.', 'cook'), 'finds -s ending');
ok(m.sentenceHas('We danced all night.', 'dance'), 'finds -ed ending on e-words');
ok(!m.sentenceHas('Look at the bookcase.', 'book'), 'does not match inside other words');
for (const lvl of ['A1', 'B2', 'C2']) {
  const c = await m.levelStudyContent(lvl);
  ok(c.words.length > 50 && c.sentences.length > 30, `${lvl} has study words and sentences`);
  ok(c.sentences.every((x) => /[.!?]["”’)]?$/.test(x.text)), `${lvl} sentences are whole sentences`);
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const qs = m.buildListeningSprint(c.words, c.sentences, lvl, rand);
  ok(qs.length === 8, `${lvl} sprint has 8 questions (got ${qs.length})`);
  ok(qs.filter((q) => q.type === 'choice').every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.options.includes(q.answer) && m.sentenceHas(q.audio, q.answer)), `${lvl} choice questions are answerable`);
  ok(qs.filter((q) => q.type === 'choice').every((q) => q.options.filter((o) => o !== q.answer).every((o) => !m.sentenceHas(q.audio, o))), `${lvl} distractors are not in the sentence`);
}

{
  let seed = 3;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const blk = await m.placementBlock('B1', 5, rand);
  ok(blk.length === 5 && blk.every((q) => q.answer >= 0 && q.answer < q.options.length), 'placement block has 5 answerable questions');
  const firsts = [];
  for (const l of ['A2', 'B1', 'B2', 'C1']) for (let r = 0; r < 4; r++) for (const q of await m.placementBlock(l, 5, rand)) firsts.push(q.answer === 0);
  ok(firsts.filter(Boolean).length < firsts.length * 0.7, 'right answer is not always first');
}
if (process.env.SHOW) {
  const c = await m.levelStudyContent('A2');
  console.log(JSON.stringify(m.buildListeningSprint(c.words, c.sentences, 'A2').map((q) => [q.type, q.audio, q.options?.join('/') ?? ''])));
  console.log(c.words.slice(0, 12).map((w) => w.term).join(' · '));
  console.log(c.sentences.slice(0, 6).map((x) => x.text).join(' | '));
  for (const l of ['A2', 'B2', 'C1']) for (const q of await m.placementBlock(l)) console.log(l, '|', q.q, '|', q.options.join(' / '));
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`study tools: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
