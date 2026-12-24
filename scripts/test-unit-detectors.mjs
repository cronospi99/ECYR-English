/** Regression cases for the grammar detectors, taken from the audits:  node scripts/test-unit-detectors.mjs */
import { COMPILED, evidence, matches, places } from './classify-units.mjs';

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
  // third audit
  ['B1-14:0', ['The bridge was built in 1930.', 'It has been closed twice and it is being painted.'], 0],
  ['B1-14:0', ['The honey is collected by hand.', 'It can be stored for years.'], 2],
  ['A2-6:1', ['How can I help you?', 'Would you like popcorn?'], 0],
  ['A2-6:1', ['Could you spell your name?', 'Can I pay by card?'], 2],
  ['A2-9:0', ['I was shy then.', 'Now I speak a lot.'], 0],
  ['A2-9:0', ['I was shy then.', 'Now I speak a lot.', 'Next year I am going to teach.'], 3],
  ['A2-4:1', ['From next Monday there are new bins.', 'It was my first half marathon.'], 0],
  ['A2-4:1', ['First, wash your bottles.', 'Then put them in the bin.'], 2],
  ['C2-6:1', ['Were such funding to be found, the wall would need care.'], 1],
  ['C1-12:0', ['Should these steps not be taken, we fear the worst.'], 1],
  ['C1-12:0', ['Had the sea wall at Cliff Road not been reinforced, the house would be on the beach.'], 1],
  ['C2-6:2', ['It would need care for as long as anyone wished to stay.'], 0],
  ['C2-6:2', ['We can do it, provided we begin now.'], 1],
  ['B1-4:0', ['It was nine when the Wi-Fi stopped.'], 0],
  ['C2-2:0', ['Here is what I was trying to decide.'], 0],
  ['C1-2:1', ['Here is what I was trying to decide.'], 0],
  ['C2-2:0', ['What I need is a proper solution.'], 1],
  ['B2-9:1', ["I wasn't used to having free evenings."], 0],
  ['A1-2:0', ['How many legs does a spider have?', 'Where do penguins live?'], 2],
];
let failed = 0;
for (const [point, chunks, want] of cases) {
  const got = uses(point, ...chunks);
  if (got !== want) failed++;
  console.log(`${got === want ? 'ok  ' : 'FAIL'} ${point} ${got}/${want} ${chunks.join(' ')}`);
}
// A very long sentence is never cut silently, and a whole one is preferred.
const long = `We were walking along the old railway line, ${'past fields and farms and small quiet stations, '.repeat(4)}when the rain started.`;
const quoted = evidence(places(matches(COMPILED['B1-4'][0], [long, 'I was reading.']), [long, 'I was reading.']));
const marked = quoted.every((q) => long === q || q === 'I was reading.' || q.includes('…'));
if (!marked) failed++;
console.log(`${marked ? 'ok  ' : 'FAIL'} a cut quote carries "…": ${quoted.join(' | ')}`);
process.exit(failed ? 1 : 0);
