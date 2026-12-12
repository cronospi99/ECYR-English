#!/usr/bin/env node
/** Pruebas de la geometría de "Where Is It?": npm run test:whereisit */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { depthFor, check, place, snapDrop, produced, findTip, RELATIONS, ROOM } = await jiti.import(path.join(ROOT, 'src/features/whereisit/relations.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const box = (x, y, w, h, z = 0) => ({ x, y, w, h, z });

const table = box(0.4, 0.45, 0.2, 0.3, 2);
const cup = box(0.1, 0.5, 0.2, 0.22, 2);
const lamp = box(0.78, 0.4, 0.08, 0.3, 2);
const shop = box(0.1, 0.1, 0.2, 0.25, 2);
const street = box(0, 0.4, 1, 0.12, 0);
const AMONG = [box(0.2, 0.3, 0.1, 0.1, 2), box(0.7, 0.3, 0.1, 0.1, 2), box(0.45, 0.7, 0.1, 0.1, 2)];
const SZ = { w: 0.06, h: 0.08 };
const ball = (x, y, z = 3) => ({ x, y, ...SZ, z });

// 1) round trip: place() satisfies check() for every relation, with a suitable anchor set
const anchorsFor = (r) => {
  if (r === 'between' || r === 'on either side of') return [table, lamp];
  if (r === 'among' || r === 'amid') return AMONG;
  if (['opposite', 'across from', 'facing'].includes(r)) return [shop, street];
  if (['in', 'inside', 'within', 'in the middle of', 'in the corner of', 'at the back of'].includes(r)) return [r === 'in' ? cup : cup];
  if (r === 'against') return [box(0, 0, 1, 0.6, 0)];
  return [table];
};
for (const r of RELATIONS) {
  const A = anchorsFor(r);
  const p = place(r, SZ, A);
  ok(check(r, { ...SZ, ...p }, A), `round-trip ${r} ${JSON.stringify(p)}`);
}
// opposite without a street gap
{ const p = place('opposite', SZ, [table]); ok(check('opposite', { ...SZ, ...p }, [table]), 'opposite no street'); }
// room anchors
{
  const o = ball(0.5, 0.6);
  ok(check('in', o, [ROOM]), 'in room');
  ok(check('in the middle of', ball(0.47, 0.5), [ROOM]), 'middle of room');
  ok(!check('in the middle of', ball(0.05, 0.9), [ROOM]), 'not middle of room');
  ok(check('in the corner of', ball(0.02, 0.9), [ROOM]), 'corner of room');
  ok(!check('in the corner of', ball(0.5, 0.5), [ROOM]), 'not corner of room');
  ok(check('at the back of', ball(0.5, 0.4), [ROOM]), 'back of room');
  ok(!check('at the back of', ball(0.5, 0.85), [ROOM]), 'not back of room');
}

// 2) positives / negatives (anchor: table 0.4-0.6 x, 0.45-0.75 y)
const P = (r, o, A = [table]) => ok(check(r, o, A), `${r} should be TRUE ${JSON.stringify(o)}`);
const N = (r, o, A = [table]) => ok(!check(r, o, A), `${r} should be FALSE ${JSON.stringify(o)}`);
const onT = ball(0.47, table.y - SZ.h);
const aboveT = ball(0.47, table.y - SZ.h - 0.12);
const underT = ball(0.47, 0.66);
const rightT = ball(0.63, 0.67);
const farR = ball(0.9, 0.67);
const nearR = ball(0.75, 0.67);
const insideT = ball(0.47, 0.55);
const behindT = ball(0.55, 0.6, 1);
const frontT = ball(0.47, 0.72, 3);
const belowT = ball(0.47, 0.8);

for (const r of ['on', 'on top of']) { P(r, onT); N(r, aboveT); N(r, underT); N(r, farR); }
for (const r of ['above', 'over']) { P(r, aboveT); N(r, onT); N(r, underT); N(r, belowT); }
for (const r of ['under', 'beneath', 'underneath']) { P(r, underT); N(r, onT); N(r, aboveT); N(r, farR); }
P('below', belowT); N('below', onT); N('below', aboveT);
for (const r of ['in', 'inside', 'within']) { P(r, ball(0.12, 0.55), [cup]); N(r, ball(0.35, 0.55), [cup]); N(r, ball(0.28, 0.55), [cup]); }
N('outside', ball(0.12, 0.55), [cup]); P('outside', ball(0.34, 0.55), [cup]); N('outside', ball(0.9, 0.1), [cup]);
for (const r of ['next to', 'beside']) { P(r, rightT); N(r, nearR); N(r, farR); N(r, onT); N(r, behindT); }
P('alongside', rightT); N('alongside', nearR);
P('adjacent to', ball(0.62, 0.67)); N('adjacent to', ball(0.66, 0.67));
P('by', ball(0.65, 0.67)); N('by', nearR); N('by', farR);
P('near', nearR); P('near', rightT); N('near', farR); N('near', ball(0.02, 0.05));
P('at', rightT); N('at', farR);
P('behind', behindT); N('behind', ball(0.55, 0.6, 3)); N('behind', ball(0.9, 0.6, 1)); N('behind', ball(0.47, 0.9, 1));
P('in front of', frontT); N('in front of', ball(0.47, 0.6, 3)); N('in front of', ball(0.55, 0.6, 1)); N('in front of', ball(0.9, 0.72, 3)); N('in front of', ball(0.47, 0.2, 3));
// between / on either side of / among
P('between', ball(0.67, 0.6), [table, lamp]); N('between', ball(0.3, 0.6), [table, lamp]); N('between', ball(0.67, 0.1), [table, lamp]); N('between', ball(0.5, 0.6), [table, lamp]);
P('on either side of', ball(0.67, 0.6), [table, lamp]); N('on either side of', ball(0.67, 0.6), [table]);
P('among', ball(0.47, 0.42, 3), AMONG); N('among', ball(0.5, 0.6), [table, lamp]); N('among', ball(0.9, 0.95), [table, lamp, cup]);
// opposite / across from / facing
for (const r of ['opposite', 'across from']) {
  P(r, ball(0.15, 0.55), [box(0.75, 0.5, 0.15, 0.25, 2)]); // gap 0.54
  P(r, ball(0.15, 0.6), [shop, street].map((b, i) => (i === 0 ? box(0.1, 0.1, 0.2, 0.25, 2) : b))); // across the road (vertical)
  N(r, ball(0.65, 0.67)); N(r, ball(0.4, 0.2), [shop, street]);
}
P('facing', ball(0.8, 0.67)); N('facing', ball(0.65, 0.67)); N('facing', ball(0.97, 0.67, 3), [box(0.0, 0.5, 0.05, 0.25, 2)]);
// beyond
P('beyond', ball(0.47, 0.2, 1)); N('beyond', ball(0.47, 0.2, 3)); N('beyond', ball(0.47, 0.5, 1));
// against
P('against', ball(0.6, 0.67), [table]); N('against', ball(0.7, 0.67)); P('against', ball(0.5, 0.58), [box(0, 0, 1, 0.66, 0)]); N('against', ball(0.5, 0.3), [box(0, 0, 1, 0.66, 0)]);
// middle / corner / back of (anchor container)
const rug = box(0.2, 0.6, 0.4, 0.3, 0);
P('in the middle of', ball(0.37, 0.72), [rug]); N('in the middle of', ball(0.22, 0.62), [rug]); N('in the middle of', ball(0.8, 0.72), [rug]);
P('in the corner of', ball(0.21, 0.83), [rug]); P('in the corner of', ball(0.53, 0.61), [rug]); N('in the corner of', ball(0.37, 0.72), [rug]);
P('at the back of', ball(0.37, 0.62), [rug]); N('at the back of', ball(0.37, 0.82), [rug]);
N('on', onT, []); // no anchors

// 3) snapping
{
  const s = snapDrop(ball(0.47, table.y - SZ.h + 0.03), [{ anchor: table, surface: true }]);
  ok(Math.abs(s.y + s.h - table.y) < 1e-9, 'snap on surface top edge');
  ok(check('on', s, [table]), 'snapped is ON');
  const s2 = snapDrop(ball(0.47, table.y - SZ.h - 0.2), [{ anchor: table, surface: true }]);
  ok(s2.y === table.y - SZ.h - 0.2, 'no snap when far above');
  const s3 = snapDrop(ball(0.18, 0.52), [{ anchor: cup, container: true }]);
  ok(check('in', s3, [cup]), 'snap into container');
  const s4 = snapDrop(ball(0.25, 0.52), [{ anchor: cup, container: true }]);
  ok(check('in', s4, [cup]), 'clamp inside container');
}

// 4) produced relation (what the student made)
{
  ok(produced(rightT, [table])?.relation === 'next to', 'produced next to');
  ok(produced(onT, [{ ...table, container: false }])?.relation === 'on', 'produced on');
  ok(produced(underT, [{ ...table, container: false }])?.relation === 'under', 'produced under');
  ok(produced(rightT, [table], 'next to')?.relation === 'near', 'produced near when excluded');
  ok(produced(ball(0.67, 0.6), [table, lamp])?.relation === 'between', 'produced between');
  ok(produced(ball(0.02, 0.02), [table]) === null, 'produced null when far');
}
// 5) tips
{
  const tips = { 'in front of / opposite': 'tip1', 'above|over': 'tip2', 'between - among': 'tip3' };
  ok(findTip(tips, 'opposite', 'in front of') === 'tip1', 'tip order');
  ok(findTip(tips, 'over', 'above') === 'tip2', 'tip pipe');
  ok(findTip(tips, 'among', 'between') === 'tip3', 'tip dash');
  ok(findTip(tips, 'in', 'on') === undefined, 'no tip');
}
// 6) content: every follow item solvable, every describe item consistent
{
  const fs = await import('node:fs');
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/generated/where-is-it.json'), 'utf8'));
  const eng = await jiti.import(path.join(ROOT, 'src/features/whereisit/engine.ts'));
  const bad = [];
  for (const it of data.items) {
    const sc = data.scenes.find((s) => s.id === it.scene);
    if (!sc) { bad.push(`${it.id}: unknown scene`); continue; }
    const boxes = sc.anchors.map((a) => ({ x: a.x, y: a.y, w: a.w, h: a.h, z: a.z, surface: a.surface, container: a.container }));
    const bx = (id) => (id === 'room' ? ROOM : (() => { const a = sc.anchors.find((x) => x.id === id); return a ? { x: a.x, y: a.y, w: a.w, h: a.h, z: a.z, surface: a.surface, container: a.container } : null; })());
    const steps = it.steps?.length ? it.steps : [{ object: it.object, relation: it.relation, anchors: it.anchors }];
    for (const s of steps) {
      if (!sc.objects.some((o) => o.id === s.object)) bad.push(`${it.id}: unknown object ${s.object}`);
      if (s.anchors.some((a) => !bx(a))) bad.push(`${it.id}: unknown anchor in ${s.anchors}`);
      if (!RELATIONS.includes(s.relation)) bad.push(`${it.id}: unknown relation ${s.relation}`);
    }
    if (it.mode === 'follow') {
      // group steps by object: all of an object's steps must hold at once
      for (const oid of new Set(steps.map((s) => s.object))) {
        const def = sc.objects.find((o) => o.id === oid); const mine = steps.filter((s) => s.object === oid);
        if (!def || mine.some((s) => s.anchors.some((a) => !bx(a)))) continue;
        let found = false;
        for (let x = 0; x <= 1 - def.w + 1e-9 && !found; x += 0.01) for (let y = 0; y <= 1 - def.h + 1e-9 && !found; y += 0.01) {
          const snapped = snapDrop({ x, y, w: def.w, h: def.h, z: 0 }, sc.anchors.map((a, i) => ({ anchor: boxes[i], surface: a.surface, container: a.container })));
          for (const layer of ['auto', 'back']) {
            const o = { ...snapped, z: depthFor(snapped, boxes, layer) };
            if (mine.every((s) => check(s.relation, o, s.anchors.map(bx)))) { found = true; break; }
          }
        }
        if (!found) bad.push(`${it.id} [${it.level}] UNSOLVABLE follow: ${oid} ${mine.map((s) => s.relation + ' ' + s.anchors).join(' + ')}`);
      }
    } else {
      const def = sc.objects.find((o) => o.id === it.object);
      const A = eng.anchorsForRelation(sc, it.relation, it.anchors).map(bx);
      const ids = eng.anchorsForRelation(sc, it.relation, it.anchors);
      const others = sc.anchors.filter((a) => !ids.includes(a.id)).map((a) => bx(a.id));
      const pl = place(it.relation, def, A, others);
      const hid = others.filter((q) => { const c = ({ x: pl.x, y: pl.y, w: def.w, h: def.h }); const ox = Math.max(0, Math.min(c.x + c.w, q.x + q.w) - Math.max(c.x, q.x)), oy = Math.max(0, Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y)); return (ox * oy) / (c.w * c.h) >= 0.05; });
      if (hid.length) bad.push(`${it.id} [${it.level}] describe: placement of "${it.relation}" overlaps a non-target anchor`);
      const o = { x: pl.x, y: pl.y, w: def.w, h: def.h, z: pl.z };
      if (!check(it.relation, o, A)) bad.push(`${it.id} [${it.level}] describe: placing "${it.relation}" ${it.anchors} fails its own check`);
      const { options, correct } = eng.optionsFor(sc, it);
      if (options[correct].relation !== it.relation) bad.push(`${it.id}: keyed option "${options[correct].label}" is not relation "${it.relation}"`);
      options.forEach((op, i) => { if (i !== correct && op.relation && check(op.relation, o, eng.anchorsForRelation(sc, op.relation, it.anchors).map(bx))) bad.push(`${it.id} [${it.level}] describe AMBIGUOUS: distractor "${op.label}" also true at the placement`); });
    }
  }
  bad.forEach((m) => console.log('  CONTENT', m));
  if (process.argv.includes('--strict')) ok(!bad.length, `${bad.length} content problems`);
  else console.log(`  (${bad.length} content warnings; use --strict to fail on them)`);
}

// 4) team mode (QR): scoring, rounds and answer validation
{
  const core = await jiti.import(path.join(ROOT, 'src/features/teamplay/core.ts'));
  const tm = await jiti.import(path.join(ROOT, 'src/features/whereisit/team.ts'));
  const eng = await jiti.import(path.join(ROOT, 'src/features/whereisit/engine.ts'));
  // points by arrival order: 100 / 70 / 50 / 30, wrong 0
  ok([1, 2, 3, 4, 5, 9].map(core.rankPoints).join() === '100,70,50,30,30,30' && core.rankPoints(0) === 0, 'rankPoints');
  {
    const r = core.scoreRound('order', [
      { peer: 'a', ok: false, ms: 1000 }, { peer: 'b', ok: true, ms: 5000 }, { peer: 'c', ok: true, ms: 2000 },
      { peer: 'd', ok: true, ms: 9000 }, { peer: 'e', ok: true, ms: 12000 }, { peer: 'a', ok: true, ms: 1500 }, // 2nd answer of "a" ignored
    ], 45000);
    const pts = Object.fromEntries(r.map((x) => [x.peer, x.pts]));
    ok(JSON.stringify(pts) === JSON.stringify({ a: 0, b: 70, c: 100, d: 50, e: 30 }), `scoreRound order ${JSON.stringify(pts)}`);
    ok(r.find((x) => x.peer === 'c').rank === 1 && r.find((x) => x.peer === 'a').rank === 0, 'ranks');
  }
  ok(core.speedPoints(0, 60000) === 1000 && core.speedPoints(60000, 60000) === 100 && core.speedPoints(99999, 60000) === 100 && core.speedPoints(30000, 60000) === 550, 'speedPoints');
  ok(core.everyoneAnswered([{ online: true, answered: true }, { online: false, answered: false }]) && !core.everyoneAnswered([{ online: true, answered: false }]) && !core.everyoneAnswered([]), 'everyoneAnswered');
  ok(core.places([{ peer: 'a', name: 'A', score: 100 }, { peer: 'b', name: 'B', score: 100 }, { peer: 'c', name: 'C', score: 40 }]).map((x) => x.place).join() === '1,1,3', 'shared podium places');
  ok(core.cleanName('  Red   Team  extra long name here ') === 'Red Team extra lon', 'cleanName');

  // rounds: every level x scene (and all scenes) -> N rounds, each with >= 1 true answer and the intended one is valid
  for (const level of eng.LEVELS) for (const scene of ['random', ...eng.DATA.scenes.map((s) => s.id)]) {
    const plan = tm.planWii({ scene, level, rounds: 8 });
    ok(plan.length === 8, `plan ${level}/${scene}: ${plan.length} rounds`);
    ok(new Set(plan.map((q) => q.item)).size === plan.length, `plan ${level}/${scene}: repeated item`);
    for (const q of plan) {
      const valid = tm.validAnswers(q);
      ok(valid.length >= 1 && valid[0].rel === q.intended.rel && valid[0].anchor === q.intended.anchor, `${q.item}: intended first`);
      ok(tm.judgeWii(q, q.intended), `${q.item}: intended answer judged right`);
      ok(valid.every((a) => q.rels.includes(a.rel)) && q.rels.includes(q.intended.rel), `${q.item}: valid relations are selectable`);
      ok(!q.rels.some((r) => ['between', 'among', 'amid', 'on either side of'].includes(r)), `${q.item}: multi-anchor relation offered`);
      const sc = eng.sceneOf(q.scene);
      ok(sc.objects.some((o) => o.id === q.object) && sc.anchors.some((a) => a.id === q.intended.anchor), `${q.item}: ids exist`);
    }
  }
  // judging: several answers can be right; a geometric lie is wrong; junk is rejected
  {
    const q = tm.makeRound(eng.DATA.items.find((i) => i.scene === 'living-room' && i.mode === 'follow' && i.relation === 'on' && i.anchors[0] === 'sofa')); // something on the sofa
    ok(q.intended.rel === 'on' && q.intended.anchor === 'sofa', 'on-the-sofa intended');
    ok(tm.judgeWii(q, { rel: 'on', anchor: 'sofa' }), 'on the sofa right');
    ok(!tm.judgeWii(q, { rel: 'under', anchor: 'sofa' }), 'under the sofa wrong');
    ok(!tm.judgeWii(q, { rel: 'on', anchor: 'lamp' }), 'on the lamp wrong');
    const multi = eng.DATA.scenes.flatMap((sc) => tm.planWii({ scene: sc.id, level: 'B2', rounds: 20 })).map((q) => [q, tm.validAnswers(q)]).filter(([, v]) => v.length >= 2);
    ok(multi.length > 5, `rounds with several valid answers: ${multi.length}`);
    for (const [mq, v] of multi) ok(v.slice(1).every((a) => tm.judgeWii(mq, a)), `${mq.item}: every listed alternative is judged right`);
    ok(tm.parseWiiAns({ rel: 'between', anchor: 'sofa' }, q) === null && tm.parseWiiAns({ rel: 'on', anchor: 'nope' }, q) === null && tm.parseWiiAns(null, q) === null && tm.parseWiiAns({ rel: 5 }, q) === null, 'parse rejects junk');
    ok(tm.phrase(eng.sceneOf('living-room'), { rel: 'on', anchor: 'sofa' }) === "It's on the sofa.", 'phrase');
  }
  // Spanish advice for typical confusions
  ok(!!tm.tipFor([{ rel: 'near', anchor: 'x' }], 'next to') && !!tm.tipFor([{ rel: 'above', anchor: 'x' }], 'over') && tm.tipFor([{ rel: 'on', anchor: 'x' }], 'behind') === undefined, 'tipFor');
}

console.log(`\nwhere-is-it: ${pass} ok, ${fail} fail`);
process.exit(fail ? 1 : 0);
