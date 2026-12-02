/* "Where Is It?" in team mode (pure): plan the rounds, list every true answer with the geometric checker
   and judge a team's "It's ___ the ___". Used by the host (judging) and the phones (drawing the round). */
import { DATA, LEVELS, anchorBox, anchorsForRelation, sceneOf, shuffle, stepsOf, wordOf, type ItemDef, type SceneDef } from './engine';
import { RELATIONS, check, findTip, isRelation, place, type Box } from './relations';
import type { TeamGame } from '../teamplay/live';

export const WII_LIMIT_MS = 45000;
export const WII_LEVELS = LEVELS;
/** These need 2+ anchors, so they cannot be sent as "It's ___ the ___". */
const MULTI = new Set(['between', 'among', 'amid', 'on either side of']);

export interface WiiSet { scene: string; level: string; rounds: number }
export const DEFAULT_WII: WiiSet = { scene: 'random', level: 'A1', rounds: 8 };
export interface WiiAns { rel: string; anchor: string }
export interface WiiQ {
  item: string; scene: string; level: string; object: string;
  x: number; y: number; z: number;
  /** relations a team can choose from (level and below, plus the one this round was made with) */
  rels: string[];
  /** the relation/anchor this round was written with (always counts as right) */
  intended: WiiAns;
}

const rankOf = (l: string) => LEVELS.indexOf(l as (typeof LEVELS)[number]);

/** Single-anchor relations taught up to `level`, in textbook order. */
export function relationsUpTo(level: string): string[] {
  const used = new Set<string>();
  for (const it of DATA.items) {
    if (rankOf(it.level) > rankOf(level)) continue;
    for (const s of stepsOf(it)) if (s.relation && isRelation(s.relation) && !MULTI.has(s.relation)) used.add(s.relation);
  }
  return RELATIONS.filter((r) => used.has(r));
}

/** An item can be a team round when it has ONE step, a single-anchor relation and anchors that really are in the scene. */
function usable(it: ItemDef): boolean {
  const sc = sceneOf(it.scene);
  const steps = stepsOf(it);
  if (!sc || steps.length !== 1) return false;
  const s = steps[0]!;
  if (!s.relation || !isRelation(s.relation) || MULTI.has(s.relation)) return false;
  if (!sc.objects.some((o) => o.id === s.object)) return false;
  return s.anchors.length > 0 && s.anchors.every((a) => sc.anchors.some((x) => x.id === a)); // not "room": teams pick from the anchors of the scene
}

export function makeRound(it: ItemDef, rels = relationsUpTo(it.level)): WiiQ | null {
  const sc = sceneOf(it.scene)!;
  const s = stepsOf(it)[0]!;
  const def = sc.objects.find((o) => o.id === s.object)!;
  const ids = anchorsForRelation(sc, s.relation, s.anchors);
  const boxes = ids.map((i) => anchorBox(sc, i)).filter((b): b is Box => !!b);
  if (!boxes.length) return null;
  const others = sc.anchors.filter((a) => !ids.includes(a.id)).map((a) => anchorBox(sc, a.id)!);
  const p = place(s.relation, def, boxes, others);
  const anchor = ids.find((i) => i !== 'room') ?? ids[0]!;
  return {
    item: it.id, scene: it.scene, level: it.level, object: s.object, x: p.x, y: p.y, z: p.z,
    rels: rels.includes(s.relation) ? rels : [...rels, s.relation].sort((a, b) => RELATIONS.indexOf(a as never) - RELATIONS.indexOf(b as never)),
    intended: { rel: s.relation, anchor },
  };
}

/** Rounds of a match: the chosen level first, then easier ones, then harder ones; one scene or all of them. */
export function planWii(set: WiiSet, rng: <T>(a: readonly T[]) => T[] = shuffle): WiiQ[] {
  const n = Math.max(1, Math.min(20, Math.floor(set.rounds) || 8));
  const level = WII_LEVELS.includes(set.level as never) ? set.level : 'A1';
  const rels = relationsUpTo(level);
  const pool = DATA.items.filter((i) => usable(i) && (set.scene === 'random' || i.scene === set.scene));
  const target = rankOf(level);
  const same = pool.filter((i) => rankOf(i.level) === target);
  const lower = pool.filter((i) => rankOf(i.level) < target);
  const higher = pool.filter((i) => rankOf(i.level) > target);
  const seen = new Set<string>();
  const out: WiiQ[] = [];
  for (const it of [...rng(same), ...rng(lower), ...rng(higher)]) {
    if (out.length >= n) break;
    const k = `${it.scene}|${it.object}|${stepsOf(it)[0]!.relation}|${stepsOf(it)[0]!.anchors.join(',')}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const q = makeRound(it, rels);
    if (q) out.push(q);
  }
  return out;
}

export const objBox = (sc: SceneDef, q: WiiQ): Box => {
  const d = sc.objects.find((o) => o.id === q.object)!;
  return { x: q.x, y: q.y, w: d.w, h: d.h, z: q.z };
};

/** Every (relation, anchor) the geometric checker accepts for this round; the intended one is always first. */
export function validAnswers(q: WiiQ): WiiAns[] {
  const sc = sceneOf(q.scene);
  if (!sc) return [q.intended];
  const box = objBox(sc, q);
  const out: WiiAns[] = [q.intended];
  for (const rel of q.rels) {
    if (!isRelation(rel) || MULTI.has(rel)) continue;
    for (const a of sc.anchors) {
      if (rel === q.intended.rel && a.id === q.intended.anchor) continue;
      const ab = anchorBox(sc, a.id);
      if (ab && check(rel, box, [ab])) out.push({ rel, anchor: a.id });
    }
  }
  return out;
}

export const phrase = (sc: SceneDef, a: WiiAns) => `It's ${a.rel} the ${wordOf(sc, a.anchor)}.`;

export function parseWiiAns(raw: unknown, q: WiiQ): WiiAns | null {
  const r = raw as Partial<WiiAns> | null;
  if (!r || typeof r.rel !== 'string' || typeof r.anchor !== 'string') return null;
  const sc = sceneOf(q.scene);
  if (!sc || !q.rels.includes(r.rel) || !sc.anchors.some((a) => a.id === r.anchor)) return null;
  return { rel: r.rel, anchor: r.anchor };
}

/** True when the relation sent is true for this object and anchor (several answers can be right). */
export function judgeWii(q: WiiQ, a: WiiAns): boolean {
  return validAnswers(q).some((v) => v.rel === a.rel && v.anchor === a.anchor);
}

/** Spanish advice when a wrong relation is a typical confusion with one of the right ones ("in front of" vs "opposite"...). */
export function tipFor(valid: WiiAns[], sent: string): string | undefined {
  for (const v of valid) {
    const tip = findTip(DATA.tips_es, v.rel, sent);
    if (tip) return tip;
  }
  return undefined;
}

export const wiiGame: TeamGame<WiiSet, WiiQ, WiiAns> = {
  id: 'where-is-it',
  scoring: 'order',
  limitMs: () => WII_LIMIT_MS,
  plan: (s) => planWii(s),
  parse: parseWiiAns,
  judge: judgeWii,
  reveal: (q) => ({ valid: validAnswers(q) }),
};
