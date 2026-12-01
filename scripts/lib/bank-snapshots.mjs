/** Builds the Fast Match and Taxi place snapshots (see scripts/build-bank-snapshots.mjs). */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function buildSnapshots() {
  // Fast Match: run the browser script in a sandbox with a fake `window`.
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/modules/fast-match/data.js'), 'utf8'), sandbox);
  const packs = sandbox.window.FM_PACKS;
  if (!Array.isArray(packs)) throw new Error('data.js does not define window.FM_PACKS');
  const fastmatch = packs.map((p) => ({
    id: p.id,
    name: p.name,
    icon: p.icon,
    items: p.items.map((s) => {
      const [w, emoji, es] = s.split('|');
      return { w: w.trim(), emoji: emoji.trim(), es: es.trim() };
    }),
  }));

  // Taxi places: import the overlay file directly (it has no imports; Node strips the types).
  const places = await import(pathToFileURL(path.join(ROOT, 'scripts/da-world-overlay/src/taxi/places.ts')).href);
  const all = [...places.CENTRE_PLACES, ...places.NEW_PLACES, ...places.COAST_SHOPS];
  const byType = new Map();
  for (const p of all) {
    const t = byType.get(p.type) ?? { type: p.type, lemma: p.type.replace(/^(an?|the)\s+/i, ''), emoji: p.emoji, clues: places.TYPE_CLUES[p.type] ?? [], places: [] };
    t.places.push(p.name);
    byType.set(p.type, t);
  }
  const types = [...byType.values()].sort((a, b) => a.lemma.localeCompare(b.lemma));
  return { fastmatch, taxi: { types }, placeCount: all.length };
}
