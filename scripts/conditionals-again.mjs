/* "Play it again" and "Next case" have to change the 3D scene, not only the panels: what the four `-ui` tests share for their run `again`.
   A case is played twice, then the next one. Each time it begins, what there is in the scene is written down. */
import assert from 'node:assert/strict';

/** The order of the games: the first case, the same one again and the next one. [case, already chosen, button at the end] */
export const AGAIN = (ids) => [[ids[0], false, 'again'], [ids[0], true, 'next'], [ids[1], true, 'cases']];

/** What there is in the scene (`window.__cndRoom`, only in development) and where: people and what blinks are left out. */
export const sceneNow = async (page) => {
  await page.waitForTimeout(1500);
  return page.evaluate(() => {
    const out = {}, at = window.__cndRoom.camera.position.clone(), walk = (o, in0) => {
      if (!o.visible || o.isBone || o.isSkinnedMesh || o.isLight || o.isPoints) return;
      if (o.isMesh) { const p = o.getWorldPosition(at.clone()), k = [o.name, o.geometry.attributes.position?.count, o.count ?? 1, Math.round(p.x * 4), Math.round(p.y * 4), Math.round(p.z * 4)].join('|'); out[k] = (out[k] ?? 0) + 1; }
      o.children.forEach((c) => walk(c, in0));
    };
    walk(window.__cndRoom.scene);
    return { title: document.querySelector('.cnd-where [lang]')?.textContent, moved: window.__cndRoom.hands.moved, things: out };
  });
};
/** 1 = the same things in the same places. */
export const alike = (a, b) => { const keys = new Set([...Object.keys(a.things), ...Object.keys(b.things)]); let same = 0, all = 0; for (const k of keys) { same += Math.min(a.things[k] ?? 0, b.things[k] ?? 0); all += Math.max(a.things[k] ?? 0, b.things[k] ?? 0); } return same / all; };

/** `starts` = the scene when each of the three games began; `ends` = when they finished. */
export function checkAgain({ starts, ends }) {
  const [one, two, three] = starts, pct = (a, b) => Number((alike(a, b) * 100).toFixed(1));
  const seen = { 'again / the beginning': pct(two, one), 'again / the end': pct(two, ends[0]), 'next / the end': pct(three, ends[1]), 'next / the case before': pct(three, one) };
  assert.ok(Object.keys(one.things).length > 3, 'there is something in the scene');
  assert.ok(alike(two, one) >= 0.97, `played again, the scene is as it was at the beginning: ${JSON.stringify(seen)}`);
  assert.ok(alike(two, ends[0]) < alike(two, one), `and not as it ended: ${JSON.stringify(seen)}`);
  assert.equal(two.title, one.title);
  assert.notEqual(three.title, one.title, 'the next case has another title');
  assert.ok(alike(three, one) < 0.995 && alike(three, ends[1]) < 0.995, `the next case has its own scene: ${JSON.stringify(seen)}`);
  assert.ok(starts.every((s) => !s.moved), 'each game begins with its own camera');
  return JSON.stringify(seen);
}
