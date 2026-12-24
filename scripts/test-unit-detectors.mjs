/** Regression cases for the grammar detectors, taken from the audits:  node scripts/test-unit-detectors.mjs */
import { COMPILED, matches, places } from './classify-units.mjs';

const uses = (point, ...chunks) => {
  const [key, i] = point.split(':');
  return places(matches(COMPILED[key][+i], chunks), chunks).length;
};
const cases = [
  // [point, sentences, expected number of uses]
  ['A2-5:0', ["We're going to Oaxaca next month."], 0],
  ['A1-15:0', ['Daniela and I are going to Oaxaca next month.'], 0],
  ['A2-5:0', ["We're going to record our first album."], 1],
  ['C2-4:1', ['People were dying of cholera, and the river got the blame.'], 0],
  ['B2-8:0', ['People were dying of cholera, and the river got the blame.'], 0],
  ['C2-3:0', ["Such works can't be compared directly with an original."], 0],
  ['B2-10:4', ['The colour red often appears on sale signs.'], 0],
  ['B2-10:4', ['Blue seems to suggest trust.'], 1],
  ['C1-7:0', ['It was a matter of who was doing the work.'], 0],
  ['B1-1:0', ['It was a matter of who was doing the work.'], 0],
  ['C1-7:0', ['Statements we have encountered before feel more true.'], 1],
  ['C1-7:0', ['It often fails to support the very claim it seeks.'], 1],
  ['C1-12:0', ['Had the objects been taken today, no museum would dream of displaying them.'], 1],
  ['C2-6:1', ['Had the objects been taken today, no museum would dream of displaying them.'], 1],
  ['C2-2:0', ['What struck me, over the following weeks, was how much there is to learn.'], 1],
  ['C1-2:1', ['What struck me, over the following weeks, was how much there is to learn.'], 1],
  ['B2-6:1', ["I've been talking to the owner. I have seen the plans."], 0],
  ['B2-6:1', ["I've been talking to the owner and I have seen the plans."], 1],
  ['B2-6:1', ["I've been talking to the owner.", "We've been waiting for months."], 2],
  ['A1-2:2', ['Boarding is at three forty.', 'Gate twelve at three forty.'], 1],
  ['A1-2:2', ['I get up at seven.', 'School starts at nine.'], 2],
];
let failed = 0;
for (const [point, chunks, want] of cases) {
  const got = uses(point, ...chunks);
  if (got !== want) failed++;
  console.log(`${got === want ? 'ok  ' : 'FAIL'} ${point} ${got}/${want} ${chunks.join(' ')}`);
}
process.exit(failed ? 1 : 0);
