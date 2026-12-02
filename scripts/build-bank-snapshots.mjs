#!/usr/bin/env node
/**
 * Vocabulary Bank: snapshots of two sources that are not JSON in the app.
 *
 *   node scripts/build-bank-snapshots.mjs
 *
 *  - public/modules/fast-match/data.js (browser script, `window.FM_PACKS`, items "en|emoji|es")
 *      -> src/content/generated/fastmatch-words.json   [{ id, name, icon, items: [{ w, emoji, es }] }]
 *  - scripts/da-world-overlay/src/taxi/places.ts (NEW_PLACES + COAST_SHOPS + CENTRE_PLACES + TYPE_CLUES)
 *      -> src/content/generated/taxi-places.json        { types: [{ type, lemma, emoji, clues, places }] }
 *
 * Both outputs are committed. Re-run when Fast Match packs or Taxi places change
 * (audit-vocab-bank.mjs warns when a snapshot is stale). Needs Node >= 22.18 (imports places.ts directly).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSnapshots } from './lib/bank-snapshots.mjs';

const GEN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/content/generated');
const { fastmatch, taxi, placeCount } = await buildSnapshots();
fs.writeFileSync(path.join(GEN, 'fastmatch-words.json'), JSON.stringify(fastmatch, null, 1) + '\n');
fs.writeFileSync(path.join(GEN, 'taxi-places.json'), JSON.stringify(taxi, null, 1) + '\n');
console.log(`fastmatch-words.json: ${fastmatch.length} packs, ${fastmatch.reduce((n, p) => n + p.items.length, 0)} words`);
console.log(`taxi-places.json: ${placeCount} places, ${taxi.types.length} unique types`);
