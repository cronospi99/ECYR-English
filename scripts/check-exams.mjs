#!/usr/bin/env node
/**
 * Validates the Checkpoint exam files (src/content/generated/checkpoints/<level>-cp<N>.json)
 * against the schema and counts of docs/plan-checkpoint-exams.md.
 *
 *   npm run check:exams              every checkpoint file
 *   npm run check:exams -- a1-cp3    only those ids / paths
 *
 * Errors fail the run (exit 1); warnings are style advice (answer-key balance, option counts…).
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src/content/generated/checkpoints');

// ---- blueprint (section 2.2) ----------------------------------------------------------------
const TARGET = {
  a1: { listening: 15, reading: 15, grammar: 12, vocabulary: 12, minutes: 65, points: 3 },
  a2: { listening: 15, reading: 16, grammar: 14, vocabulary: 12, minutes: 75, points: 3 },
  b1: { listening: 16, reading: 17, grammar: 13, vocabulary: 10, minutes: 85, points: 4 },
};
const TOLERANCE = 2;
const SPEAKING_ORDER = ['interview', 'readAloud', 'picture', 'longTurn', 'roleplay'];
const SECTIONS = ['listening', 'reading', 'grammar', 'vocabulary', 'writing', 'speaking'];
// Speaking-focus checkpoints (3, 5, 8) keep speaking at 30 %; the rest weigh it 10 %.
const WEIGHTS_FOCUS = { speaking: 30, writing: 15, listening: 15, reading: 15, grammar: 15, vocabulary: 10 };
const WEIGHTS_LIGHT = { speaking: 10, writing: 15, listening: 20, reading: 20, grammar: 20, vocabulary: 15 };
const SPEAKING_FOCUS = new Set([3, 5, 8]);
const Q_TYPES = ['mc', 'vocab', 'heading', 'tf', 'gap', 'transform', 'error', 'order'];

// ---- vocabArt keys (public/visuals/vocab/art-map.js) -----------------------------------------
const win = {};
new Function('window', readFileSync(join(root, 'public/visuals/vocab/art-map.js'), 'utf8'))(win);
const ART = win.VOCAB_ART ?? {};
const norm = (w) => w.toLowerCase().replace(/[’']s\b/g, '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** Same lookup as vocabArt(): "teacher", "jobs:teacher" (scope:key) or a key with a default scope. */
function artExists(key, defaultScope) {
  const [scope, word] = key.includes(':') ? key.split(/:(.+)/) : [defaultScope, key];
  const w = word.replace(/-/g, ' ').toLowerCase().trim();
  const keys = [w, norm(word.replace(/-/g, ' ')), norm(word.replace(/-/g, ' ')).replace(/ /g, '-')];
  if (scope && keys.some((k) => ART[`${scope}:${k}`])) return true;
  return keys.some((k) => ART[k]);
}

// ---- helpers ---------------------------------------------------------------------------------
const files = (() => {
  const args = process.argv.slice(2);
  const all = existsSync(dir) ? readdirSync(dir).filter((f) => /^[a-z0-9]+-cp\d+\.json$/.test(f)).sort() : [];
  if (!args.length) return all.map((f) => join(dir, f));
  return args.map((a) => (a.endsWith('.json') ? (existsSync(a) ? a : join(dir, basename(a))) : join(dir, `${a}.json`)));
})();

let totalErrors = 0;
let totalWarnings = 0;
const seenIds = new Map();
const words = (s) => (String(s).trim().match(/[A-Za-zÀ-ÿ0-9'’-]+/g) ?? []).length;
const str = (v) => typeof v === 'string' && v.trim().length > 0;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

function check(file) {
  const errors = [];
  const warns = [];
  const err = (where, msg) => errors.push(`${where}: ${msg}`);
  const warn = (where, msg) => warns.push(`${where}: ${msg}`);
  const name = basename(file, '.json');
  let e;
  try {
    e = JSON.parse(readFileSync(file, 'utf8'));
  } catch (x) {
    return { name, errors: [`file: not valid JSON (${x.message})`], warns, counts: {} };
  }
  const m = /^([a-z0-9]+)-cp(\d+)$/.exec(name);
  const level = m?.[1] ?? '';
  const n = Number(m?.[2]);
  const T = TARGET[level];
  if (!T) err('file', `level "${level}" is not a checkpoint level (a1, a2, b1)`);
  if (e.id !== name) err('id', `"${e.id}" must equal the file name "${name}"`);
  if (seenIds.has(e.id)) err('id', `duplicate of ${seenIds.get(e.id)}`);
  seenIds.set(e.id, name);
  if (e.version !== 2) err('version', 'must be 2');
  if (String(e.level).toLowerCase() !== level) err('level', `"${e.level}" does not match the file`);
  if (e.kind !== 'checkpoint') err('kind', 'must be "checkpoint"');
  if (e.n !== n) err('n', `must be ${n}`);
  const units = [2 * n - 1, 2 * n];
  if (JSON.stringify(e.units) !== JSON.stringify(units)) err('units', `must be ${JSON.stringify(units)}`);
  if (JSON.stringify(e.covers) !== JSON.stringify(units)) err('covers', `must be ${JSON.stringify(units)} (the units it covers)`);
  if (e.after !== units[1]) err('after', `must be ${units[1]} (shown after that unit)`);
  if (!str(e.classes)) err('classes', 'missing (e.g. "5–6")');
  if (!str(e.title)) err('title', 'missing');
  else if (!e.title.includes(`${n}`) || !e.title.includes(`${units[0]}–${units[1]}`)) warn('title', `expected like "Checkpoint exam ${n} · Units ${units[0]}–${units[1]}"`);
  if (!str(e.intro_es)) err('intro_es', 'missing');
  if (!num(e.minutes)) err('minutes', 'missing');
  else if (T && e.minutes !== T.minutes) warn('minutes', `blueprint says ${T.minutes}`);

  // weights
  if (!e.weights) err('weights', 'missing');
  else {
    const sum = SECTIONS.reduce((a, s) => a + (num(e.weights[s]) ? e.weights[s] : 0), 0);
    if (sum !== 100) err('weights', `sum is ${sum}, must be 100`);
    const WEIGHTS = SPEAKING_FOCUS.has(n) ? WEIGHTS_FOCUS : WEIGHTS_LIGHT;
    for (const s of SECTIONS) if (e.weights[s] !== WEIGHTS[s]) warn('weights', `${s} is ${e.weights[s]}, blueprint says ${WEIGHTS[s]}`);
  }

  const partIds = new Set();
  const partId = (p, where) => {
    if (!str(p.id)) err(where, 'part id missing');
    else if (partIds.has(p.id)) err(where, `duplicate part id "${p.id}"`);
    partIds.add(p.id);
    for (const f of ['title', 'instructions']) if (!str(p[f])) err(where, `${f} missing`);
    if (!str(p.instructions_es)) warn(where, 'instructions_es missing');
  };

  const counts = {};
  const checkQuestions = (sec, p, where) => {
    const qs = p.questions;
    if (!Array.isArray(qs) || !qs.length) return err(where, 'questions missing or empty');
    const keyPos = {};
    qs.forEach((q, i) => {
      const w = `${where} q${i + 1}`;
      if (!Q_TYPES.includes(q.type)) return err(w, `unknown type "${q.type}"`);
      if (!str(q.q)) err(w, 'q is empty');
      if (!str(q.explain_es)) err(w, 'explain_es missing');
      if (['mc', 'vocab', 'heading'].includes(q.type)) {
        if (!Array.isArray(q.options) || q.options.some((o) => !str(o))) return err(w, 'options missing or with empty text');
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(w, `answer ${q.answer} is not an index of options (0-${q.options.length - 1})`);
        else keyPos[q.answer] = (keyPos[q.answer] ?? 0) + 1;
        if (q.options.length < 3 || q.options.length > 4) err(w, `needs 3 or 4 options, has ${q.options.length}`);
        else if (q.options.length === 4 && (sec === 'listening' || sec === 'reading') && level !== 'b1') warn(w, 'listening/reading use 3 options at A1-A2');
        if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) err(w, 'duplicate options');
        if (q.optionImages) {
          if (!Array.isArray(q.optionImages) || q.optionImages.length !== q.options.length) err(w, 'optionImages must have one key per option');
          else q.optionImages.forEach((k) => !artExists(k) && err(w, `optionImages key "${k}" is not in art-map.js`));
        }
      } else if (q.type === 'tf') {
        if (!['T', 'F', 'NG'].includes(q.answer)) err(w, 'tf answer must be "T", "F" or "NG"');
        if (q.answer === 'NG' && level !== 'b1') err(w, 'NG (not given) is only for B1');
      } else {
        if (!str(q.answer)) err(w, 'answer missing');
        if (q.type === 'gap' && !/_{2,}/.test(q.q ?? '')) err(w, 'gap question needs ___ for the blank');
        if (q.accept !== undefined && (!Array.isArray(q.accept) || q.accept.some((a) => !str(a)))) err(w, 'accept must be a list of non-empty strings');
        if (q.type === 'order' && !String(q.q).includes('/')) err(w, 'order question needs tiles separated by " / "');
      }
      if (q.notice !== undefined && (!str(q.notice?.text) || (q.notice.style && !['sign', 'message', 'label'].includes(q.notice.style)))) err(w, 'notice needs text and style sign|message|label');
      if (q.image !== undefined && (!str(q.image) || !artExists(q.image))) err(w, `image key "${q.image}" is not in art-map.js`);
      if (q.clip !== undefined) {
        if (sec !== 'listening') err(w, 'clip is only for listening');
        else if (!Number.isInteger(q.clip) || q.clip < 0 || q.clip >= (p.clips?.length ?? 0)) err(w, `clip ${q.clip} is out of range`);
      }
    });
    const mcs = qs.filter((q) => ['mc', 'vocab', 'heading'].includes(q.type)).length;
    for (const [k, c] of Object.entries(keyPos)) if (mcs >= 5 && c / mcs > 0.4) warn(where, `answer key ${'abcd'[k]}) is used in ${Math.round((c / mcs) * 100)}% of the mc items (max 40%)`);
    const tfs = qs.filter((q) => q.type === 'tf');
    if (tfs.length >= 2 && tfs.filter((q) => q.answer === 'F').length / tfs.length < 0.3) warn(where, 'fewer than 30% of the true/false items are False');
    return qs.length;
  };

  for (const sec of ['listening', 'reading', 'grammar', 'vocabulary']) {
    const parts = e[sec]?.parts;
    if (!Array.isArray(parts) || !parts.length) {
      err(sec, 'parts missing');
      counts[sec] = 0;
      continue;
    }
    let total = 0;
    parts.forEach((p, i) => {
      const where = `${sec}.${p.id ?? i}`;
      partId(p, where);
      if (!str(p.type)) err(where, 'type missing');
      if (sec === 'listening') {
        if (!Array.isArray(p.clips) || !p.clips.length) err(where, 'clips missing');
        else
          p.clips.forEach((c, ci) => {
            if (!Array.isArray(c.speakers) || !c.speakers.length) return err(`${where} clip${ci}`, 'speakers missing');
            c.speakers.forEach((s) => (!str(s.name) || !['male', 'female'].includes(s.voice) || !['us', 'uk', 'au'].includes(s.accent)) && err(`${where} clip${ci}`, 'speaker needs name, voice male|female, accent us|uk|au'));
            if (!Array.isArray(c.lines) || !c.lines.length) return err(`${where} clip${ci}`, 'lines missing');
            c.lines.forEach((l) => (!str(l.text) || !Number.isInteger(l.s) || l.s < 0 || l.s >= c.speakers.length) && err(`${where} clip${ci}`, 'every line needs text and a valid speaker index s'));
          });
        if (p.plays !== undefined && !num(p.plays)) err(where, 'plays must be a number');
        if (p.clips?.length > 1) p.questions?.forEach((q, qi) => q.clip === undefined && err(`${where} q${qi + 1}`, 'multi-clip part: every question needs "clip"'));
      }
      if (sec === 'reading' && p.text !== undefined) {
        const t = p.text;
        if (!str(t.title) || !str(t.genre) || !Array.isArray(t.paragraphs) || !t.paragraphs.length || t.paragraphs.some((x) => !str(x))) err(where, 'text needs title, genre and paragraphs');
        if (!Array.isArray(t.glossary) || t.glossary.some((g) => !Array.isArray(g) || g.length !== 2)) err(where, 'glossary must be [en, es] pairs');
      }
      if (sec === 'reading' && !p.text && !(p.questions ?? []).every((q) => q.notice)) warn(where, 'reading part without a text and with questions that have no notice');
      total += checkQuestions(sec, p, where) ?? 0;
    });
    counts[sec] = total;
    if (T && Math.abs(total - T[sec]) > TOLERANCE) err(sec, `${total} items; blueprint says ${T[sec]} (±${TOLERANCE})`);
    else if (T && total !== T[sec]) warn(sec, `${total} items; blueprint target is ${T[sec]}`);
  }

  // writing
  const tasks = e.writing?.tasks;
  if (!Array.isArray(tasks) || tasks.length !== 1) err('writing', 'a checkpoint has exactly 1 task');
  else
    tasks.forEach((t, i) => {
      const w = `writing.${t.id ?? i}`;
      if (!str(t.id)) err(w, 'id missing');
      for (const f of ['prompt', 'prompt_es', 'genre_es', 'model']) if (!str(t[f])) err(w, `${f} missing`);
      if (!Array.isArray(t.contentPoints) || t.contentPoints.some((c) => !str(c))) err(w, 'contentPoints missing');
      else if (T && t.contentPoints.length !== T.points) err(w, `needs ${T.points} content points`);
      if (!Array.isArray(t.criteria) || !t.criteria.length || t.criteria.some((c) => !str(c))) err(w, 'criteria missing');
      if (!num(t.minWords) || !num(t.maxWords) || t.minWords >= t.maxWords) err(w, 'minWords / maxWords invalid');
      else if (str(t.model)) {
        const wc = words(t.model);
        if (wc < t.minWords * 0.9 || wc > t.maxWords * 1.1) warn(w, `model answer has ${wc} words, target ${t.minWords}–${t.maxWords}`);
      }
    });

  // speaking
  const sp = e.speaking?.parts;
  if (!Array.isArray(sp) || sp.length !== 5) err('speaking', 'needs exactly 5 parts (interview, readAloud, picture, longTurn, roleplay)');
  else {
    let wsum = 0;
    sp.forEach((p, i) => {
      const w = `speaking.${p.id ?? i}`;
      partId(p, w);
      if (p.type !== SPEAKING_ORDER[i]) err(w, `part ${i + 1} must be "${SPEAKING_ORDER[i]}"`);
      if (!num(p.prepSeconds)) err(w, 'prepSeconds missing');
      if (!num(p.seconds) || p.seconds <= 0) err(w, 'seconds missing');
      if (!num(p.weight)) err(w, 'weight missing');
      else wsum += p.weight;
      const arts = (keys) => (Array.isArray(keys) ? keys : []).forEach((k) => !artExists(k, p.scope) && err(w, `image key "${k}" is not in art-map.js`));
      if (p.type === 'interview') {
        if (!Array.isArray(p.questions) || p.questions.length < 4 || p.questions.some((q) => !str(q.text) || !num(q.seconds))) err(w, 'questions: at least 4, each with text and seconds');
      }
      if (p.type === 'readAloud') {
        if (!str(p.text)) err(w, 'text missing');
        else if (T) {
          const wc = words(p.text);
          const [lo, hi] = { a1: [25, 45], a2: [45, 65], b1: [65, 95] }[level];
          if (wc < lo || wc > hi) warn(w, `text has ${wc} words, expected ${lo}–${hi}`);
        }
      }
      if (p.type === 'picture') {
        if (!Array.isArray(p.images) || !p.images.length) err(w, 'images missing');
        arts(p.images);
        if (!Array.isArray(p.prompts) || !p.prompts.length) err(w, 'prompts missing');
      }
      if (p.type === 'longTurn') {
        if (!str(p.topic)) err(w, 'topic missing');
        if (!Array.isArray(p.bullets) || p.bullets.length !== 3) err(w, 'needs 3 bullets');
        if (p.images) arts(p.images);
      }
      if (p.type === 'roleplay') {
        if (!str(p.situation)) err(w, 'situation missing');
        if (!Array.isArray(p.turns) || p.turns.length < 4) err(w, 'needs at least 4 turns');
        else {
          p.turns.forEach((t, ti) => {
            const tw = `${w} turn${ti + 1}`;
            if (!['answer', 'ask'].includes(t.kind) || !num(t.seconds)) err(tw, 'needs kind answer|ask and seconds');
            if (t.kind === 'answer' && !str(t.say)) err(tw, 'answer turn needs "say" (what the examiner says)');
            if (t.kind === 'ask' && (!str(t.cue) || !str(t.reply) || !str(t.expect))) err(tw, 'ask turn needs cue, expect and reply');
          });
          if (!p.turns.some((t) => t.kind === 'ask')) err(w, 'the student must ask at least one question');
        }
      }
    });
    if (wsum !== 100) err('speaking', `part weights sum to ${wsum}, must be 100`);
  }

  return { name, errors, warns, counts };
}

if (!files.length) {
  console.log('No checkpoint files found.');
  process.exit(0);
}
for (const f of files) {
  if (!existsSync(f)) {
    console.log(`FAIL ${basename(f)}: file not found`);
    totalErrors++;
    continue;
  }
  const r = check(f);
  totalErrors += r.errors.length;
  totalWarnings += r.warns.length;
  const c = r.counts;
  const summary = r.counts.listening !== undefined ? ` (L${c.listening} R${c.reading} G${c.grammar} V${c.vocabulary})` : '';
  console.log(`${r.errors.length ? 'FAIL' : 'ok  '} ${r.name}${summary}${r.warns.length ? `  ${r.warns.length} warning(s)` : ''}`);
  for (const x of r.errors) console.log(`   error: ${x}`);
  for (const x of r.warns) console.log(`   warn:  ${x}`);
}
console.log(`\n${files.length} file(s), ${totalErrors} error(s), ${totalWarnings} warning(s)`);
process.exit(totalErrors ? 1 : 0);
