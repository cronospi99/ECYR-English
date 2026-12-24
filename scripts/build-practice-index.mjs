/**
 * The light index behind the Reading and Listening lists: one row per text
 * (title, level, type, size, unit, grammar, file) so the pages never load every
 * text just to show a list.
 *
 *   node scripts/build-practice-index.mjs          write it
 *   node scripts/build-practice-index.mjs --check  fail when it is out of date
 *
 * Run it after adding or changing any reading, track or unit tag.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GEN, LEVELS, books, loadTexts, inlineTag, readJson, unitOf } from './lib/unit-data.mjs';

export function buildIndex() {
  const tags = readJson('unit-tags.json');
  const units = {};
  for (const level of LEVELS)
    for (const u of books[level].units) {
      let k = 0;
      const dialogues = {};
      u.grammar.forEach((g, i) => {
        // The same ids as the Dialogues tab: numbered over the points that have a dialogue.
        if (g.dialogue && g.dialogue.length > 1) dialogues[i] = `${level}-${u.n}-${k++}`;
      });
      units[`${level}-${u.n}`] = { title: u.title, grammar: u.grammar.map((g) => g.name), dialogues };
    }
  const items = { reading: [], listening: [] };
  for (const t of loadTexts()) {
    const g = inlineTag(t) ?? tags[t.id];
    if (!g || !unitOf(g.unit)) throw new Error(`${t.id}: no unit (run scripts/validate-unit-tags.mjs)`);
    const x = t.raw;
    items[t.kind].push({
      id: t.id,
      title: x.title,
      level: t.level,
      type: t.kind === 'reading' ? x.genre : x.kind,
      topic: x.topic ?? '',
      emoji: x.emoji ?? '',
      words: t.kind === 'reading' ? (x.words ?? t.words) : t.words,
      questions: x.questions?.length ?? 0,
      ...(t.kind === 'listening' ? { voices: x.speakers.length } : {}),
      ...(x.advisory ? { adult: true } : {}),
      unit: Number(g.unit.split('-')[1]),
      grammar: g.grammar,
      ...(g.weak ? { weak: true } : {}),
      src: t.src,
      file: t.file.replace(/\.json$/, ''),
    });
  }
  for (const list of Object.values(items)) list.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  const json = (kind) => {
    const used = Object.fromEntries(Object.entries(units));
    return `{"units":${JSON.stringify(used)},\n"items":[\n${items[kind].map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`;
  };
  return { 'practice-index-reading.json': json('reading'), 'practice-index-listening.json': json('listening') };
}

export const staleIndexFiles = () =>
  Object.entries(buildIndex())
    .filter(([file, text]) => !fs.existsSync(path.join(GEN, file)) || fs.readFileSync(path.join(GEN, file), 'utf8') !== text)
    .map(([file]) => file);

if (process.argv[1]?.endsWith('build-practice-index.mjs')) {
  if (process.argv.includes('--check')) {
    const stale = staleIndexFiles();
    if (stale.length) {
      console.error(`Out of date: ${stale.join(', ')}. Run: node scripts/build-practice-index.mjs`);
      process.exit(1);
    }
    console.log('Practice index up to date');
  } else {
    for (const [file, text] of Object.entries(buildIndex())) {
      fs.writeFileSync(path.join(GEN, file), text);
      console.log(`${file}: ${(text.length / 1024).toFixed(0)} KB`);
    }
  }
}
