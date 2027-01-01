#!/usr/bin/env node
/** The Consequence Engine tutorial says what the game does: every claim of the script against the rules, the
 *  session and the sentences. node scripts/test-conditionals-tutorial.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'src/features/conditionals');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const load = (f) => jiti.import(path.join(ROOT, 'src/features', f));
const T = await load('tutorials/timeline.ts'), G = await load('conditionals/tutorial/script.ts'), P = await load('conditionals/tutorial/story.ts');
const S = await load('conditionals/session.ts'), { RIVER } = await load('conditionals/maps/river.ts'), { CREW } = await load('conditionals/crew.ts');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const LEVELS = ['easy', 'medium', 'hard'], { STORY, SWEPT, WON, IMAGINED, HARD } = P;
const said = (id) => G.CHAPTERS.find((c) => c.id === id).beats.map((b) => b.say).join(' ');

// --- the script
const steps = G.consequenceSteps(), beats = steps.flatMap((s) => s.beats), total = T.layout(steps, []).total;
ok(new Set(steps.map((s) => s.id)).size === steps.length && steps.every((s) => s.title[0] && s.title[1]), 'chapters have a name and their own id');
ok(beats.every((b) => b.say && b.es && b.say.split(' ').length <= 12), 'short phrases, all with their Spanish');
ok(new Set(beats.map((b) => b.mood ?? 'say')).size === 4, 'the voice changes its mood');
ok(total >= 60 && total <= 90, `detailed but short (${total.toFixed(0)} s)`);
ok(G.consequenceSteps(['goal', 'win']).length === 2, 'the script can be told in part');

// --- goal
const v = STORY.start.state.vars, first = S.newSession('easy').state.vars;
ok(first.current === 'strong' && LEVELS.every((d) => S.rulesFor(d).initial().vars.current === 'strong'), 'the river starts fast');
ok(S.rules(STORY.start).isWon(WON.state) && !S.rules(STORY.back).isWon(STORY.back.state), 'the goal: everyone across');

// --- move and result: a real move of Easy
ok(STORY.start.phase.k === 'plan' && STORY.start.offered.includes('close-gate') && STORY.start.offered.length === 4, 'the four conditions are those on the table');
const cards = P.plates(STORY.ask);
ok(cards.length === 3 && cards.filter((c) => c.kind === 'yes').length === 1, 'three results, only one right');
ok(cards.some((c) => c.kind === 'bad') && cards.some((c) => c.kind === 'no'), 'one has a mistake, one is false');

// --- jam
ok(STORY.jam.phase.k === 'predict' && STORY.jam.phase.why && STORY.jam.state.tides === STORY.ask.state.tides, 'a grammar mistake jams the machine, says why and costs nothing');
ok(STORY.done.phase.k === 'feedback', 'and it can be tried again');

// --- works
ok(v.current === 'strong' && STORY.done.state.vars.current === 'slow' && /gate/.test(STORY.done.phase.sentence.en) && /slow down/.test(STORY.done.phase.sentence.en), 'the gate closes and the river slows down');
ok(STORY.told.phase.crossed && STORY.told.phase.sentence.en === STORY.done.phase.sentence.en, 'a false prediction shows the truth');
ok(JSON.stringify(STORY.told.state) === JSON.stringify(STORY.done.state), 'and the action happens all the same, at the same price');

// --- tides
ok(LEVELS.every((d) => [...RIVER.actions, ...(RIVER.difficulties[d].patch ?? [])].every((a) => a.cost >= 1) && Object.values(RIVER.difficulties[d].tripCost).every((n) => n >= 1)), 'every action and every crossing costs tides');
ok(SWEPT.state.vars.raft === 'net' && SWEPT.extra > 0 && /current will carry it/.test(SWEPT.sentence), `the raft pushed too soon is swept away (+${SWEPT.extra})`);
ok(S.rules(STORY.done).canBoard(STORY.done.state) && !S.rules(STORY.start).actions(STORY.done.state).some((a) => a.id === 'launch'), 'with the river calm it is not');
{
  const stars = Array.from({ length: 14 }, (_, i) => WON.starsFor(WON.best + i));
  ok(stars[0] === 3 && stars.at(-1) === 1 && stars.every((n, i) => !i || n <= stars[i - 1]), `fewer tides, more stars (${stars.join('')})`);
}

// --- crew
ok(LEVELS.every((d) => { const r = RIVER.difficulties[d]; return [...r.neverTogether].sort().join() === 'X,Z' && [...r.rowers].sort().join() === 'X,Y'; }), 'X and Z never together; only X and Y row, in every level');
ok(CREW.X.role === 'lamp' && CREW.Z.role === 'fuel' && said('crew').includes(`${CREW.X.name} has a lamp, and ${CREW.Z.name} has fuel.`) && ['X', 'Y', 'Z'].every((k) => CREW[k].people.slice(0, RIVER.difficulties.easy.people[k]).every((n) => said('crew').split('. ').at(-1).includes(n) === RIVER.difficulties.easy.rowers.includes(k))), 'the names come from crew.ts, and everybody who rows in Easy is named');
ok(STORY.fire.phase.k === 'feedback' && STORY.fire.phase.stumble.kind === 'flare' && STORY.fire.state.tides > STORY.ready.state.tides, 'together they burn, and it costs');

// --- cross
ok(STORY.asked.phase.k === 'cross' && STORY.asked.phase.prompt && STORY.asked.state.tides === STORY.ready.state.tides, 'a new situation asks for a sentence before the trip');
ok(STORY.over.state.raftSide === 1 && !S.rules(STORY.over).isWon(STORY.over.state) && STORY.back.state.raftSide === 0 && P.count(STORY.trips[1]) === 1, 'somebody brings the raft back');
ok(P.count(STORY.trips[0]) === S.rules(STORY.ready).seats(STORY.ready.state), 'the drawn raft has the seats of Easy');

// --- powers
ok(STORY.jam.review.length === 1 && S.notebook(STORY.ready).length >= 2, 'the notebook keeps laws and corrections');
ok(S.rulesFor('easy').def.whatIfs === 0 && ['medium', 'hard'].every((d) => S.rulesFor(d).def.whatIfs === 3), 'What if…? exists in Medium and Hard, three times');
ok(IMAGINED.shown.state.tides === IMAGINED.asked.state.tides && IMAGINED.shown.whatIfs === IMAGINED.asked.whatIfs - 1, 'asking is free');
ok(LEVELS.filter((d) => S.rulesFor(d).def.rewind).join() === 'hard', 'going back in time belongs to Hard');
ok(JSON.stringify(HARD.undone.state) === JSON.stringify(HARD.start.state) && HARD.fell.state.tides > HARD.start.state.tides, 'and it gives the tides back');

// --- win
ok(WON.stars === 3 && WON.state.tides === WON.best, `the play of the tutorial is a best one (${WON.best} tides)`);
ok(LEVELS.every((d) => S.rulesFor(d).ways().length > 1), 'every level can be won in more than one way');
ok(WON.way === '-G', 'this time, with the guide rope and the basic raft (as the card of the end says)');

// --- the clips
const C = fs.readFileSync(path.join(DIR, 'tutorial/clips.ts'), 'utf8'), names = [...C.match(/SECONDS = \{([^}]+)\}/)[1].matchAll(/(\w+): /g)].map((m) => m[1]);
const film = path.join(DIR, 'tutorial/film');
for (const n of names) for (const e of ['webm', 'mp4', 'webp']) ok(fs.existsSync(path.join(film, `${n}.${e}`)), `film/${n}.${e}`);

console.log(`tutorial de Consequence Engine: ${pass} ok, ${fail} fallos (${total.toFixed(0)} s)`);
process.exit(fail ? 1 : 0);
