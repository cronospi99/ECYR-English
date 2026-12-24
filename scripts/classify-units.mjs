/**
 * Puts every reading and listening text in a course unit and names the grammar
 * it shows, writing src/content/generated/unit-tags.json.
 *
 *   node scripts/classify-units.mjs              write the tags
 *   node scripts/classify-units.mjs --table A2   compact review table of one level
 *
 * Detectors (scripts/lib/unit-detectors.mjs) count the sentences that show each
 * grammar point, relative to how often it turns up in the texts of that level.
 * When no point of the level is clearly there, the text goes to the unit closest
 * in topic and is labelled with its own grammar (`own`), never with a unit point.
 * Decisions taken when the texts were reviewed one by one live in
 * scripts/unit-tags-review.json and win over the detectors:
 *   "id": "12:0,1"                     unit 12, main point 0, then 1
 *   "id": "12:0|quote|quote"           the same, with hand-picked evidence
 *   "id": "12:own=Third conditional|quote"   unit 12 by topic, the text's own grammar
 *   "id": "own=Imperatives|quote"      the same, unit chosen by topic
 * A quote may be a fragment: the whole sentence around it is kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DETECTORS, MACROS } from './lib/unit-detectors.mjs';
import { ROOT, GEN, LEVELS, books, loadTexts, inlineTag, unitOf } from './lib/unit-data.mjs';

const expand = (s) => {
  for (let i = 0; i < 3; i++) s = s.replace(/\{([A-Z_]+)\}/g, (x, k) => MACROS[k] ?? x);
  return new RegExp(s, 'gi');
};
export const COMPILED = Object.fromEntries(Object.entries(DETECTORS).map(([k, list]) => [k, list.map((d) => ({ ...d, re: d.list.map(expand) }))]));
// Structures that turn up in every text prove little: they only win when nothing else does.
const GENERIC = { 'C2-1:0': 0.3, 'C1-3:0': 0, 'C1-10:0': 0.75, 'C1-7:0': 0.6, 'A1-3:2': 0.55, 'A1-1:0': 0.85, 'B2-3:0': 0.8, 'A2-9:0': 0.3 };
const weight = (key, i) => GENERIC[`${key}:${i}`] ?? 1;
const straight = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** Sentences of a chunk as [start, end]; a closing quote stays with its sentence. */
function sentences(chunk) {
  const s = straight(chunk);
  const out = [];
  let from = 0;
  for (const m of s.matchAll(/(?<!\b(?:Mr|Mrs|Ms|Dr|St|e\.g|i\.e))[.!?]+["')]*(?=\s|$)/g)) {
    const to = m.index + m[0].length;
    out.push([from, to]);
    from = to;
    while (/\s/.test(s[from] ?? '')) from++;
  }
  if (from < s.length) out.push([from, s.length]);
  return out;
}

/** Non-overlapping matches of one point over the text, as [chunk, start, end, core]. */
export function matches(point, chunks) {
  const out = [];
  chunks.forEach((chunk, c) => {
    const s = straight(chunk);
    const skipped = point.skip ? sentences(chunk).filter(([x, y]) => point.skip.test(s.slice(x, y))) : [];
    const spans = [];
    point.re.forEach((re, k) => {
      re.lastIndex = 0;
      for (const m of s.matchAll(re)) {
        const lead = m[0].length - m[0].replace(/^[\s.!?;:,"]+/, '').length;
        const a = m.index + lead;
        const b = m.index + m[0].length;
        if (b > a && !point.reject?.test(chunk.slice(a, b)) && !skipped.some(([x, y]) => a >= x && a < y) && !spans.some(([x, y]) => a < y && b > x)) spans.push([a, b, k === 0, k]);
      }
    });
    spans.sort((x, y) => x[0] - y[0]);
    for (const [a, b, core, k] of spans) out.push([c, a, b, core, k]);
  });
  if (point.flags.includes('t') && new Set(out.map((m) => m[4])).size < point.re.length) return [];
  const core = out.filter((m) => m[3]);
  if (point.flags.includes('c') && !core.length) return [];
  if (point.flags.includes('d') && core.length < 2) {
    const sentenceOf = ([c, a]) => `${c}:${sentences(chunks[c]).findIndex(([, y]) => a < y)}`;
    if (!core.length || !out.some((m) => !m[3] && sentenceOf(m) === sentenceOf(core[0]))) return [];
  }
  return out;
}

/** The whole sentence(s) around a match; a very long one is cut at its commas, and the cut is marked "…". */
function quote(chunk, a, b) {
  const all = sentences(chunk);
  const first = all.find(([, y]) => a < y) ?? [0, chunk.length];
  const last = all.find(([, y]) => b <= y) ?? first;
  let [from] = first;
  let [, to] = last;
  const [head, tail] = [from, to];
  if (to - from > 200) {
    const s = straight(chunk);
    const cuts = [from, ...[...s.slice(from, to).matchAll(/[,;:—] /g)].map((m) => from + m.index + 2), to];
    const start = [...cuts].reverse().find((x) => x <= a && a - x > 30) ?? cuts.filter((x) => x <= a)[0] ?? from;
    const end = cuts.find((x) => x >= b && x - start > 80) ?? to;
    [from, to] = [start, end];
  }
  const text = chunk.slice(from, to).trim();
  return `${from > head ? '…' : ''}${to < tail ? text.replace(/[,;:—]$/, '') + '…' : text}`;
}

const bare = (q) => straight(q).toLowerCase().replace(/[^a-z0-9 ]+/g, '').trim();

const wordsOf = (s) => straight(s).toLowerCase().match(/[a-z0-9']+/g) ?? [];
/** "Boarding is at three forty." / "Gate twelve at three forty.": the same use said twice. */
function echoes(x, q, hit, next) {
  if (wordsOf(hit).length < 2 || !next || x.hit !== bare(hit) || x.next !== next) return false;
  const [a, b] = [new Set(wordsOf(x.q)), new Set(wordsOf(q))];
  return [...a].filter((w) => b.has(w)).length >= 0.6 * Math.min(a.size, b.size);
}

/** The different sentences that hold the matches (an echo of a sentence does not count again). */
export function places(found, chunks) {
  const seen = [];
  for (const [c, a, b, core, k] of found) {
    const q = quote(chunks[c], a, b);
    const n = bare(q);
    const hit = chunks[c].slice(a, b);
    const next = /^\s*([A-Za-z0-9']+)/.exec(chunks[c].slice(b))?.[1].toLowerCase() ?? ''; // "at three| forty"
    const same = seen.find((x) => x.n === n || x.n.includes(n) || (n.includes(x.n) && x.n.length > 12) || echoes(x, q, hit, next));
    if (same) {
      same.core ||= core;
      same.kinds.add(k);
    } else seen.push({ q, n, core, kinds: new Set([k]), hit: bare(hit), next, at: seen.length });
  }
  return seen;
}

/** Up to three quotes: whole readable sentences and the core pattern first. */
export function evidence(where, flags = '') {
  const rank = (x) => (x.q.includes('…') ? 8 : 0) + (x.core ? 0 : 4) + (x.q.length < 30 ? 2 : 0) + (x.q.length > 170 ? 1 : 0) + (/^[a-z]/.test(x.q) ? 1 : 0);
  let best = [...where].sort((x, y) => rank(x) - rank(y) || x.at - y.at);
  if (flags.includes('t')) {
    // One sentence for each time first.
    const picked = [];
    for (const k of [0, 1, 2]) {
      const x = best.find((y) => y.kinds.has(k) && !picked.includes(y));
      if (x && !picked.some((y) => y.kinds.has(k))) picked.push(x);
    }
    best = [...picked, ...best.filter((x) => !picked.includes(x))];
  }
  return best
    .slice(0, 3)
    .sort((x, y) => x.at - y.at)
    .map((x) => x.q);
}

const STOP = new Set('about after again always your their with from that this what when where there have been will would name good make take time very nice people thing things talking saying some more than them they only just like other into over each know look work part well even much many also being because'.split(' '));
const lexicon = {};
for (const l of LEVELS)
  for (const u of books[l].units) {
    const terms = (u.vocab ?? []).map((v) => v.term.toLowerCase().replace(/^to (be )?|^(a|an|the) /g, '').replace(/[….]+.*$/, '').trim());
    const theme = `${u.theme} ${u.title}`.toLowerCase().match(/[a-z]{4,}/g) ?? [];
    lexicon[`${l}-${u.n}`] = [...new Set([...terms, ...theme])].filter((w) => w.length > 3 && !STOP.has(w));
  }
const topicHits = (key, hay) =>
  lexicon[key].filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es|ed|ing)?\\b`).test(hay)).length;

function topicQuote(key, chunks) {
  const all = chunks.flatMap((c) => c.match(/[^.!?]+[.!?]?/g) ?? [c]).map((x) => x.trim()).filter((x) => x.length > 12 && x.length < 140);
  return all.map((x) => [topicHits(key, straight(x).toLowerCase()), x]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? chunks[0].slice(0, 100);
}

export const needFor = (point, words) => (point.flags.includes('r') || words < 130 ? 2 : words < 450 ? 3 : 4);

/** The author's `focus`, one structure per part, comparable with the books' names. */
const focusParts = (focus) => straight(focus).split(' / ').map((x) => x.trim()).filter(Boolean);
const names = (level) => books[level].units.flatMap((u) => u.grammar.map((g) => straight(g.name).toLowerCase()));

export function analyse(texts) {
  for (const t of texts) {
    t.points = {};
    for (const u of books[t.level].units) {
      const key = `${t.level}-${u.n}`;
      t.points[key] = COMPILED[key].map((p) => {
        const found = matches(p, t.chunks);
        return { p, found, where: places(found, t.chunks) };
      });
    }
  }
  // Mean sentences per 100 words of each point in each level.
  const mu = {};
  for (const l of LEVELS) {
    const mine = texts.filter((t) => t.level === l);
    const words = mine.reduce((n, t) => n + t.words, 0) || 1;
    for (const u of books[l].units) {
      const key = `${l}-${u.n}`;
      mu[key] = COMPILED[key].map((_, i) => (100 * mine.reduce((n, t) => n + t.points[key][i].where.length, 0)) / words);
    }
  }
  for (const t of texts) {
    const hay = straight(`${t.title} ${t.topic} ${t.chunks.join(' ')}`).toLowerCase();
    const parts = focusParts(t.focus);
    const all = names(t.level);
    const named = (x) => parts.some((f) => all.includes(f.toLowerCase()) ? straight(x.name).toLowerCase() === f.toLowerCase() : x.p.focus.test(f));
    // A focus that names nothing of this level asks for twice the evidence.
    const foreign =
      parts.length > 0 &&
      !books[t.level].units.some((u) => u.grammar.some((g, i) => named({ name: g.name, p: COMPILED[`${t.level}-${u.n}`][i] })));
    t.cands = Object.keys(t.points).map((key) => {
      const hits = topicHits(key, hay);
      const grammar = unitOf(key).grammar;
      const pts = t.points[key].map((x, i) => {
        const c = x.where.length;
        const need = needFor(x.p, t.words) * (foreign ? 2 : 1);
        const lift = (c + 0.3) / ((mu[key][i] * t.words) / 100 + 1.2);
        const focus = named({ name: grammar[i].name, p: x.p });
        let s = c >= need ? Math.sqrt(Math.min(c, 9)) * Math.min(lift, 3.5) * weight(key, i) : 0;
        // The author named it: fewer uses are enough, but never none.
        if (focus && c >= Math.min(need, 2)) s += 4;
        return { i, c, need, s, focus, ok: s > 0 };
      });
      const best = [...pts].sort((a, b) => b.s - a.s || b.c - a.c);
      const score = (best[0].s + 0.3 * (best[1]?.s ?? 0)) * (1 + 0.14 * Math.min(hits, 6)) + 0.12 * Math.min(hits, 8);
      return { key, pts, best, hits, score };
    });
    t.cands.sort((a, b) => b.score - a.score);
  }
  return mu;
}

/**
 * A review entry: "12:0,1|fragment|fragment" (unit points, quotes widened to their sentence), or
 * { "unit": "C1-12", "point": 0 | [1, 0], "ev": [...] } / { "unit"?, "own": "label", "ev": [...], "single"? }
 * with quotes used exactly as written.
 */
function parseReview(value) {
  if (typeof value === 'object') {
    const n = value.unit ? Number(value.unit.split('-')[1]) : null;
    return { n, grammar: value.own ? [] : [value.point].flat(), own: value.own ?? '', ev: value.ev ?? [], single: value.single, literal: true };
  }
  const [head, ...ev] = value.split('|');
  if (head.includes('own=')) throw new Error(`own grammar entries are objects with literal quotes: ${value}`);
  return { n: Number(head.split(':')[0]), grammar: head.split(':')[1].split(',').map(Number), own: '', ev, literal: false };
}

/** A fragment of a string review entry, widened to the whole sentence it comes from. */
function widen(t, fragment) {
  for (const chunk of t.chunks) {
    const at = straight(chunk).indexOf(straight(fragment));
    if (at >= 0) return quote(chunk, at, at + fragment.length);
  }
  throw new Error(`${t.id}: quote not in the text: ${fragment}`);
}

export function classify() {
  const texts = loadTexts();
  analyse(texts);
  const reviewFile = path.join(ROOT, 'scripts/unit-tags-review.json');
  const review = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8')) : {};
  const count = {};
  const tags = {};
  const load = (t, c) => count[`${t.kind}:${c.key}`] ?? 0;
  /** Closest in topic; a near-tie goes to the unit with fewer texts of that kind. */
  const byTopic = (t) => {
    const top = Math.max(...t.cands.map((c) => c.hits));
    return t.cands.filter((c) => c.hits >= 0.75 * top).sort((a, b) => load(t, a) - load(t, b) || b.hits - a.hits)[0];
  };

  const assign = (t, key, grammar, { ev = [], own = '', how = 'auto', literal = false, single = false } = {}) => {
    const cand = t.cands.find((c) => c.key === key);
    const list = [...new Set(grammar)];
    if (how === 'auto' && list.length) for (const x of cand.best) if (list.length < 3 && !list.includes(x.i) && x.c >= x.need && weight(key, x.i) > 0.6) list.push(x.i);
    // Own grammar is only ever quoted by hand: without a review entry its quotes are pending.
    let quotes = ev.length ? (literal ? ev : [...new Set(ev.map((q) => widen(t, q)))]) : list.length ? evidence(t.points[key][list[0]].where, t.points[key][list[0]].p.flags) : [];
    // Nothing to go on: the sentence closest to the unit's topic, to be reviewed by hand.
    const blind = list.length > 0 && !quotes.length;
    if (blind) quotes = [topicQuote(key, t.chunks)];
    const label = list.length ? '' : own || t.focus || '';
    tags[t.id] = { unit: key, grammar: list.slice(0, 3), ...(list.length ? {} : { own: label, ...(single ? { single: true } : {}) }), ev: quotes.slice(0, 3) };
    t.how = how;
    t.low = how === 'auto' && (!list.length || blind || cand.pts[list[0]].c <= cand.pts[list[0]].need);
    count[`${t.kind}:${key}`] = (count[`${t.kind}:${key}`] ?? 0) + 1;
  };

  const rest = [];
  for (const t of texts) {
    const inline = inlineTag(t);
    if (inline) {
      t.how = 'inline';
      continue;
    }
    const r = review[t.id] ? parseReview(review[t.id]) : null;
    if (r && r.n != null) assign(t, `${t.level}-${r.n}`, r.grammar, { ...r, how: 'review' });
    else if (r) assign(t, t.fileUnit != null ? `${t.level}-${t.fileUnit}` : byTopic(t).key, [], { ...r, how: 'review' });
    else if (t.fileUnit != null) {
      // Written for that unit: only the grammar point is to be found.
      const key = `${t.level}-${t.fileUnit}`;
      const cand = t.cands.find((c) => c.key === key);
      const exact = books[t.level].units.find((u) => u.n === t.fileUnit).grammar.findIndex((g) => straight(g.name) === straight(t.focus));
      assign(t, key, exact >= 0 ? [exact] : cand.best[0].ok ? [cand.best[0].i] : []);
    } else rest.push(t);
  }
  // Surest first; a near-tie goes to the unit that has fewer texts of that kind.
  rest.sort((a, b) => b.cands[0].score - b.cands[1].score - (a.cands[0].score - a.cands[1].score) || a.id.localeCompare(b.id));
  const none = [];
  for (const t of rest) {
    const near = t.cands.filter((c) => c.best[0].ok && c.score >= 0.9 * t.cands[0].score);
    const pick = near.sort((a, b) => b.score / (1 + 0.06 * load(t, b)) - a.score / (1 + 0.06 * load(t, a)))[0] ?? t.cands.find((c) => c.best[0].ok);
    if (pick) assign(t, pick.key, [pick.best[0].i]);
    else none.push(t);
  }
  for (const t of none) assign(t, byTopic(t).key, []);
  return { texts, tags };
}

if (process.argv[1]?.endsWith('classify-units.mjs')) {
  const { texts, tags } = classify();
  const at = process.argv.indexOf('--table');
  if (at >= 0) {
    // --table <level> <src> [from] [to]: what was decided and on which sentences.
    const [level, src, from = 0, to = 1000] = process.argv.slice(at + 1);
    const gold = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/unit-tags-gold.json'), 'utf8'));
    for (const t of texts.filter((x) => x.level === level && x.src === src && x.how !== 'inline' && !gold[x.id]).slice(+from, +to)) {
      const g = tags[t.id];
      const n = g.unit.split('-')[1];
      const what = g.grammar.length ? `${n}:${g.grammar.join(',')} ${unitOf(g.unit).grammar[g.grammar[0]].name.slice(0, 28)}` : `${n}:OWN`;
      console.log(`${t.id}${t.how === 'review' ? ' [R]' : ''} «${t.title.slice(0, 30)}» {${t.focus.slice(0, 45)}} => ${what}\n   ${g.ev.map((q) => q.slice(0, 75)).join(' | ')}`);
    }
  } else {
    const lines = Object.keys(tags)
      .sort()
      .map((id) => `${JSON.stringify(id)}: ${JSON.stringify(tags[id])}`);
    fs.writeFileSync(path.join(GEN, 'unit-tags.json'), `{\n${lines.join(',\n')}\n}\n`);
    const list = Object.values(tags);
    console.log(`${lines.length} texts tagged: ${list.filter((g) => g.grammar.length).length} with a unit point, ${list.filter((g) => !g.grammar.length).length} with their own grammar (${list.filter((g) => g.own === '').length} still unnamed)`);
  }
}
