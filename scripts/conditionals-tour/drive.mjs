/* Plays Consequence Engine in a browser by the best route the rules know, through the real buttons.
   The board is followed here with the same rules.ts, so the page needs no test hooks. */
import path from 'node:path';
import { createJiti } from 'jiti';

export const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const S = await at('session.ts');
const KINDS = ['X', 'Y', 'Z'];

export const tap = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }, sel);

/** What is on screen now: the phase of the machine, whether a law or a question waits, and who is aboard. */
const look = (page) => page.evaluate(() => {
  const c = document.querySelector('.cnd-console'), has = (s) => !!document.querySelector(s);
  return {
    end: has('.cnd-victory'), phase: c && [...c.classList].find((x) => x.startsWith('k-'))?.slice(2),
    yes: has('.cnd-console [data-kind="yes"]'), go: has('.cnd-console [data-testid="continue"]'), run: has('.cnd-console [data-testid="experiment"]'),
    cross: has('.cnd-console [data-testid="cross"]'), covered: has('.cnd-curtain.closed') || has('.cnd-loading'),
    sailing: has('.cnd-console.k-sail'), aboard: document.querySelectorAll('.cnd-seat.full').length, text: c?.innerText.slice(0, 4000) ?? '',
  };
});

/** Returns `step(until?)`: plays until the score panel, or until `until(look, state)` is true. `seen` is told of every new screen. */
export function player(page, { map = 'river', level = 'easy', variant = 0, seen = async () => {}, pause = 120, /** Watch every crossing to the end instead of skipping it. */ watch = false } = {}) {
  const rules = S.rulesFor(level, variant, map);
  let state = rules.initial(), last = '', doing = null, trips = 0;
  const best = (s) => rules.moves(s).find((m) => m.cost + rules.togo(m.to) === rules.togo(s));
  return async function play(until = () => false) {
    for (let i = 0; i < 900; i++) {
      const v = await look(page);
      if (v.covered || (!v.end && !v.phase)) { await page.waitForTimeout(pause); continue; }
      if (v.text !== last) { last = v.text; await seen(v.end ? 'end' : v.phase, state, v); }
      if (v.end) return { tides: state.tides, best: rules.optimum, trips };
      if (await until(v, state)) return null;
      if (v.sailing) { if (!watch) await tap(page, '[data-testid="skip-trip"]'); await page.waitForTimeout(pause); continue; }
      if (v.phase === 'plan') {
        // a sentence already known is done with one touch and comes straight back here
        if (doing) { state = rules.apply(state, doing).state; doing = null; }
        // several moves can be equally good and not all are on the table
        const offered = await page.evaluate(() => [...document.querySelectorAll('.cnd-console [data-action]')].map((e) => e.dataset.action));
        const m = rules.moves(state).find((x) => x.cost + rules.togo(x.to) === rules.togo(state) && offered.includes(x.action ?? 'board'));
        if (!m) throw new Error(`no good plate among ${offered}`);
        if (m.action) {
          if (!(await tap(page, `.cnd-console [data-action="${m.action}"]`))) throw new Error(`no plate for ${m.action}`);
          doing = m.action;
        } else await tap(page, '.cnd-console [data-action="board"]');
      } else if (v.phase === 'feedback') {
        if (doing) { state = rules.apply(state, doing).state; doing = null; }
        await tap(page, '.cnd-console [data-testid="continue"]');
      } else if (v.cross) {
        const m = best(state);
        if (m.action) await tap(page, '.cnd-console [data-testid="prepare"]');
        else {
          for (let n = v.aboard; n > 0; n--) { await tap(page, '.cnd-seat.full'); await page.waitForTimeout(30); }
          for (const k of KINDS) for (let n = 0; n < m.load[k]; n++) { await tap(page, `[data-kind-person="${k}"]`); await page.waitForTimeout(30); }
          await seen('aboard', state, v);
          if (!(await tap(page, '.cnd-console [data-testid="cross"]'))) throw new Error('cannot cross');
          state = rules.trip(state, m.load).state; trips++;
        }
      } else if (v.run) await tap(page, '.cnd-console [data-testid="experiment"]');
      else if (v.go) await tap(page, '.cnd-console [data-testid="continue"]');
      else if (v.yes) await tap(page, '.cnd-console [data-kind="yes"]');
      else throw new Error(`stuck in ${v.phase}: ${v.text.slice(0, 200)}`);
      await page.waitForTimeout(pause);
    }
    throw new Error('too many steps');
  };
}
