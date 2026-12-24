/**
 * Puts every reading and listening text in a course unit and names the grammar
 * it shows, writing src/content/generated/unit-tags.json.
 *
 *   node scripts/classify-units.mjs              write the tags
 *   node scripts/classify-units.mjs --table A2   compact review table of one level
 *
 * Detectors (scripts/lib/unit-detectors.mjs) count each grammar point, relative
 * to how often it turns up in the texts of that level; the unit's vocabulary
 * breaks ties. Decisions taken when the texts were reviewed one by one live in
 * scripts/unit-tags-review.json and win over the detectors:
 *   "id": "12:0,1"                      unit 12, main point 0, then 1
 *   "id": "12:0|literal quote|another"  the same, with hand-picked evidence
 */
import fs from 'node:fs';
import path from 'node:path';
import { DETECTORS, MACROS } from './lib/unit-detectors.mjs';
import { ROOT, GEN, LEVELS, books, loadTexts, inlineTag } from './lib/unit-data.mjs';

const expand = (s) => {
  for (let i = 0; i < 3; i++) s = s.replace(/\{([A-Z_]+)\}/g, (x, k) => MACROS[k] ?? x);
  return new RegExp(s, 'gi');
};
const COMPILED = Object.fromEntries(Object.entries(DETECTORS).map(([k, list]) => [k, list.map((d) => ({ ...d, re: d.list.map(expand) }))]));
// Structures that turn up in every text prove little: they only win when nothing else does.
const GENERIC = { 'C2-1:0': 0.3, 'C1-3:0': 0.15, 'C1-10:0': 0.75, 'A1-3:2': 0.55, 'A1-1:0': 0.85, 'B2-3:0': 0.8 };
const weight = (key, i) => GENERIC[`${key}:${i}`] ?? 1;
const straight = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** Non-overlapping matches of one point over the text, as [chunk, start, end]. */
function matches(point, chunks) {
  const out = [];
  chunks.forEach((chunk, c) => {
    const s = straight(chunk);
    const spans = [];
    for (const re of point.re) {
      re.lastIndex = 0;
      for (const m of s.matchAll(re)) {
        const lead = m[0].length - m[0].replace(/^[\s.!?;:,"]+/, '').length;
        const a = m.index + lead;
        const b = m.index + m[0].length;
        if (b > a && !spans.some(([x, y]) => a < y && b > x)) spans.push([a, b]);
      }
    }
    spans.sort((x, y) => x[0] - y[0]);
    for (const [a, b] of spans) out.push([c, a, b]);
  });
  return out;
}

/** A literal quote around a match: its sentence, cut at word edges when long. */
function quote(chunk, a, b) {
  let from = a;
  while (from > 0 && !(/[.!?]/.test(chunk[from - 1]) && /\s/.test(chunk[from])) && a - from < 110) from--;
  let to = b;
  while (to < chunk.length && !/[.!?]/.test(chunk[to - 1]) && to - b < 110) to++;
  if (from > 0) while (from < a && !/\s/.test(chunk[from - 1])) from++;
  if (to < chunk.length) while (to > b && !/[\s.!?,;:]/.test(chunk[to])) to--;
  return chunk.slice(from, to).trim();
}

/** Up to three quotes, from different places. */
function evidence(found, chunks) {
  const out = [];
  const used = new Set();
  const step = Math.max(1, Math.floor(found.length / 3));
  const order = [...found.keys()].sort((i, j) => (i % step) - (j % step) || i - j);
  for (const i of order) {
    const [c, a, b] = found[i];
    const q = quote(chunks[c], a, b);
    if (out.length < 3 && q && !used.has(q) && !out.some((o) => o.includes(q) || q.includes(o))) {
      used.add(q);
      out.push(q);
    }
  }
  return out;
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

export const needFor = (point, words) => (point.flags.includes('r') || words < 130 ? 2 : 3);

export function analyse(texts) {
  for (const t of texts) {
    t.points = {};
    for (const u of books[t.level].units) {
      const key = `${t.level}-${u.n}`;
      t.points[key] = COMPILED[key].map((p) => ({ p, found: matches(p, t.chunks) }));
    }
  }
  // Mean matches per 100 words of each point in each level.
  const mu = {};
  for (const l of LEVELS) {
    const mine = texts.filter((t) => t.level === l);
    const words = mine.reduce((n, t) => n + t.words, 0) || 1;
    for (const u of books[l].units) {
      const key = `${l}-${u.n}`;
      mu[key] = COMPILED[key].map((_, i) => (100 * mine.reduce((n, t) => n + t.points[key][i].found.length, 0)) / words);
    }
  }
  for (const t of texts) {
    const hay = straight(`${t.title} ${t.topic} ${t.chunks.join(' ')}`).toLowerCase();
    t.cands = Object.keys(t.points).map((key) => {
      const hits = topicHits(key, hay);
      const pts = t.points[key].map((x, i) => {
        const c = x.found.length;
        const need = needFor(x.p, t.words);
        const lift = (c + 0.3) / ((mu[key][i] * t.words) / 100 + 1.2);
        let s = c >= need ? Math.sqrt(Math.min(c, 9)) * Math.min(lift, 3.5) : c * 0.15 * Math.min(lift, 2);
        s *= weight(key, i);
        const focus = !!t.focus && x.p.focus.test(t.focus);
        if (focus) s += c >= need ? 4 : c ? 2 : 0.8;
        return { i, c, need, s, focus };
      });
      const best = [...pts].sort((a, b) => b.s - a.s);
      const score = (best[0].s + 0.3 * (best[1]?.s ?? 0)) * (1 + 0.14 * Math.min(hits, 6)) + 0.12 * Math.min(hits, 8);
      return { key, pts, best, hits, score };
    });
    t.cands.sort((a, b) => b.score - a.score);
  }
  return mu;
}

function parseReview(value) {
  const [head, ...ev] = value.split('|');
  const [n, g] = head.split(':');
  return { n: Number(n), grammar: g.split(',').map(Number), ev };
}

export function classify() {
  const texts = loadTexts();
  analyse(texts);
  const reviewFile = path.join(ROOT, 'scripts/unit-tags-review.json');
  const review = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8')) : {};
  const count = {};
  const tags = {};

  const assign = (t, key, grammar, ev = [], how = 'auto') => {
    const cand = t.cands.find((c) => c.key === key);
    const main = cand.pts[grammar[0]];
    const list = [...new Set(grammar)];
    if (how === 'auto') for (const x of cand.best) if (list.length < 3 && !list.includes(x.i) && x.c >= x.need && weight(key, x.i) > 0.5) list.push(x.i);
    const found = t.points[key][grammar[0]].found;
    let quotes = ev.length ? ev : evidence(found, t.chunks);
    // No trace of the point (weak by definition): quote the sentence closest to the unit's topic instead.
    if (!quotes.length) quotes = [topicQuote(key, t.chunks)];
    const weak = main.c < main.need && !(ev.length >= 2 || (ev.length === 1 && t.words < 130));
    tags[t.id] = { unit: key, grammar: list.slice(0, 3), ev: quotes.slice(0, 3), ...(weak ? { weak: true } : {}) };
    t.how = how;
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
    if (r) assign(t, `${t.level}-${r.n}`, r.grammar, r.ev, 'review');
    else if (t.fileUnit != null) {
      // Written for that unit: only the grammar point is to be found.
      const key = `${t.level}-${t.fileUnit}`;
      const cand = t.cands.find((c) => c.key === key);
      const names = books[t.level].units.find((u) => u.n === t.fileUnit).grammar.map((g) => g.name);
      const exact = names.indexOf(t.focus);
      assign(t, key, [exact >= 0 ? exact : cand.best[0].i]);
    } else rest.push(t);
  }
  // Surest first; a near-tie goes to the unit that has fewer texts of that kind.
  rest.sort((a, b) => b.cands[0].score - b.cands[1].score - (a.cands[0].score - a.cands[1].score) || a.id.localeCompare(b.id));
  for (const t of rest) {
    const near = t.cands.filter((c) => c.score >= 0.72 * t.cands[0].score && c.best[0].c >= c.best[0].need);
    const load = (c) => count[`${t.kind}:${c.key}`] ?? 0;
    const pick = near.sort((a, b) => b.score / (1 + 0.12 * load(b)) - a.score / (1 + 0.12 * load(a)))[0] ?? t.cands[0];
    assign(t, pick.key, [pick.best[0].i]);
  }
  return { texts, tags };
}

if (process.argv[1]?.endsWith('classify-units.mjs')) {
  const { texts, tags } = classify();
  const at = process.argv.indexOf('--table');
  if (at >= 0) {
    const [level, kind] = [process.argv[at + 1], process.argv[at + 2]];
    for (const t of texts.filter((x) => x.level === level && (!kind || x.kind === kind) && x.how !== 'inline')) {
      const g = tags[t.id];
      const [, n] = g.unit.split('-');
      const cand = t.cands.find((c) => c.key === g.unit);
      const alts = t.cands
        .filter((c) => c.key !== g.unit)
        .slice(0, 3)
        .map((c) => `${c.key.split('-')[1]}:${c.best[0].i}(${c.best[0].c})`);
      console.log(
        `${t.id} ${t.title.slice(0, 34)} [${t.topic.slice(0, 24)}] {${t.focus.slice(0, 50)}} => ${n}:${g.grammar.map((i) => `${i}(${cand.pts[i].c})`).join(',')}${g.weak ? ' W' : ''}${t.how === 'review' ? ' R' : ''} | ${alts.join(' ')}`,
      );
    }
  } else {
    const lines = Object.keys(tags)
      .sort()
      .map((id) => `${JSON.stringify(id)}: ${JSON.stringify(tags[id])}`);
    fs.writeFileSync(path.join(GEN, 'unit-tags.json'), `{\n${lines.join(',\n')}\n}\n`);
    const weak = Object.values(tags).filter((g) => g.weak).length;
    console.log(`${lines.length} texts tagged, ${weak} weak`);
  }
}
