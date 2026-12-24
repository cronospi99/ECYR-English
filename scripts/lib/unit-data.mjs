/** Shared reader for the reading / listening texts and the six level books (used by the unit scripts). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const GEN = path.join(ROOT, 'src/content/generated');
export const readJson = (f) => JSON.parse(fs.readFileSync(path.join(GEN, f), 'utf8'));
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const books = Object.fromEntries(LEVELS.map((l) => [l, readJson(`level-${l.toLowerCase()}.json`)]));

export const plainText = (p) => p.replace(/^## /, '').replace(/\[\[[a-z0-9]+\|([^|\]]*)(?:\|[^\]]*)?\]\]/g, '$1');
export const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;

/** Every reading and listening text, library first, in file order. */
export function loadTexts() {
  const out = [];
  for (const file of fs.readdirSync(GEN).sort()) {
    const m = /^(library|unit)-(readings|listening)-.*\.json$/.exec(file);
    if (!m) continue;
    const [, src, what] = m;
    const data = readJson(file);
    const entries = Array.isArray(data) ? data.map((x) => [null, x]) : Object.entries(data).flatMap(([u, list]) => list.map((x) => [Number(u), x]));
    for (const [fileUnit, x] of entries) {
      const kind = what === 'readings' ? 'reading' : 'listening';
      const chunks = kind === 'reading' ? x.paragraphs.map(plainText) : x.lines.map((l) => l.text);
      out.push({ id: x.id, kind, src, file, fileUnit, level: x.level, title: x.title, topic: x.topic ?? '', focus: x.focus ?? '', chunks, words: wordCount(chunks.join(' ')), raw: x });
    }
  }
  return out;
}

/** `unit` written inside a text ("A2-12" or 12) wins over unit-tags.json. */
export function inlineTag(t) {
  const { unit, grammar, ev } = t.raw;
  if (unit == null) return null;
  return { unit: typeof unit === 'number' ? `${t.level}-${unit}` : String(unit), grammar: Array.isArray(grammar) && grammar.length ? grammar : [0], ev: ev ?? [] };
}

export const unitOf = (key) => {
  const [level, n] = String(key).split('-');
  return books[level]?.units.find((u) => String(u.n) === n);
};
