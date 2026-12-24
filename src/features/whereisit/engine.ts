import raw from '@/content/generated/where-is-it.json';
import { check, isRelation, place, RELATIONS, ROOM, type Box, type Relation } from './relations';
import { logical } from './logic';
import type { World } from './gfx/layout';

export interface AnchorDef { id: string; word: string; art: string | null; emoji?: string; crop?: number[]; prop?: string; x: number; y: number; w: number; h: number; z: number; surface: boolean; container: boolean }
export interface ObjectDef { id: string; word: string; art: string | null; emoji?: string; crop?: number[]; w: number; h: number }
export interface SceneDef {
  id: string; title: string; title_es: string; levels: string[]; anchors: AnchorDef[]; objects: ObjectDef[];
  /** people mode: the place in real metres (see people/scenes.ts) */
  world?: () => World;
}
export interface Step { object: string; relation: string; anchors: string[] }
export interface ItemDef extends Step {
  id: string; scene: string; level: string; mode: Mode;
  text?: string; options?: string[]; answer?: string | number; steps?: Step[];
}
interface Data { scenes: SceneDef[]; items: ItemDef[]; tips_es?: Record<string, string> }
export const DATA = raw as unknown as Data;
export const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
export type Mode = 'follow' | 'describe' | 'people';
export const ROUND_LENGTH = 10;

export const sceneOf = (id: string) => DATA.scenes.find((s) => s.id === id);
export const shuffle = <T,>(a: readonly T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

/** Rooms in play order: one room per round (park, kitchen, living room, classroom, street). */
export const ROOMS = DATA.scenes.map((s) => s.id);

/**
 * Items for a round. With a room: only that room, one item per object (so the 10 objects end up placed around it),
 * the chosen level first, then the nearest easier levels, then harder ones, and no anchor used more than twice when
 * there is a choice. Without a room (old mixed mode): the chosen level first, then easier levels, then anything left.
 */
export function buildRound(level: string, mode: Mode, n = ROUND_LENGTH, scene?: string | null): ItemDef[] {
  const valid = DATA.items.filter((i) => i.mode === mode && sceneOf(i.scene) && (!scene || i.scene === scene) && itemIsLogical(i));
  const rank = (l: string) => LEVELS.indexOf(l as (typeof LEVELS)[number]);
  const target = rank(level);
  if (!scene) {
    const same = valid.filter((i) => i.level === level);
    const lower = valid.filter((i) => rank(i.level) < target);
    const higher = valid.filter((i) => rank(i.level) > target);
    return [...shuffle(same), ...shuffle(lower), ...shuffle(higher)].slice(0, n);
  }
  const single = valid.filter((i) => !i.steps?.length);
  // the chosen level, then easier levels from the nearest down, then harder ones
  const order = [target, ...Array.from({ length: target }, (_, k) => target - 1 - k), ...Array.from({ length: LEVELS.length - 1 - target }, (_, k) => target + 1 + k)];
  const pool = order.flatMap((r) => shuffle(single.filter((i) => rank(i.level) === r)));
  const picked: ItemDef[] = [];
  const objs = new Set<string>();
  const uses: Record<string, number> = {};
  const take = (maxUse: number, repeatObjects: boolean) => {
    for (const it of pool) {
      if (picked.length >= n) return;
      if (picked.includes(it) || (!repeatObjects && objs.has(it.object))) continue;
      const a = it.anchors[0] ?? 'room';
      if ((uses[a] ?? 0) >= maxUse) continue;
      picked.push(it); objs.add(it.object); uses[a] = (uses[a] ?? 0) + 1;
    }
  };
  take(2, false); take(99, false); take(99, true);
  return shuffle(picked);
}
export const countFor = (level: string, mode: Mode) => DATA.items.filter((i) => i.mode === mode && i.level === level && itemIsLogical(i)).length;
/** False for an item whose answer would teach an illogical placement ("the teddy bear is in the armchair"). It stays in
 *  the content but is never shown. */
export const itemIsLogical = (it: ItemDef) => stepsOf(it).every((s) => logical(it.scene, s.object, s.relation, s.anchors[0]));

// --- round state (pure, so a team mode can reuse it later) ---------------------------------------
export interface RoundState { items: ItemDef[]; index: number; score: number; streak: number; best: number; correct: number; done: boolean }
export const newRound = (items: ItemDef[]): RoundState => ({ items, index: 0, score: 0, streak: 0, best: 0, correct: 0, done: false });
export function recordResult(s: RoundState, ok: boolean): RoundState {
  const streak = ok ? s.streak + 1 : 0;
  return { ...s, streak, best: Math.max(s.best, streak), correct: s.correct + (ok ? 1 : 0), score: s.score + (ok ? 10 + (streak >= 3 ? 5 : 0) : 0) };
}
export const nextItem = (s: RoundState): RoundState => (s.index + 1 >= s.items.length ? { ...s, done: true } : { ...s, index: s.index + 1 });

// --- text -----------------------------------------------------------------------------------------
export const stepsOf = (it: ItemDef): Step[] => (it.steps?.length ? it.steps : [{ object: it.object, relation: it.relation, anchors: it.anchors }]);

export function anchorBox(scene: SceneDef, id: string): Box | null {
  if (id === 'room') return ROOM;
  const a = scene.anchors.find((x) => x.id === id);
  return a ? { x: a.x, y: a.y, w: a.w, h: a.h, z: a.z, surface: a.surface, container: a.container } : null;
}
export function wordOf(scene: SceneDef, id: string): string {
  if (id === 'room') return 'room';
  return scene.anchors.find((x) => x.id === id)?.word ?? scene.objects.find((x) => x.id === id)?.word ?? id;
}
export function anchorPhrase(scene: SceneDef, ids: string[], relation: string): string {
  const w = ids.map((i) => `the ${wordOf(scene, i)}`);
  if (['opposite', 'across from', 'facing'].includes(relation) || !['between', 'among', 'amid', 'on either side of'].includes(relation)) return w[0] ?? '';
  return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0] ?? '';
}
export function instruction(scene: SceneDef, s: Step): string {
  return `Put the ${scene.objects.find((o) => o.id === s.object)?.word ?? s.object} ${s.relation} ${anchorPhrase(scene, s.anchors, s.relation)}.`;
}
/** Object words that take "are" (a pair of things). */
export const PLURAL = new Set(['scissors', 'glasses', 'slippers', 'socks', 'shoes']);
export const sentence = (scene: SceneDef, obj: string, relation: string, ids: string[]) => {
  const w = scene.objects.find((o) => o.id === obj)?.word ?? obj;
  return `The ${w} ${PLURAL.has(w) ? 'are' : 'is'} ${relation} ${anchorPhrase(scene, ids, relation)}.`;
};

/** Anchor ids a relation needs (between: 2, among: 3), borrowing other anchors of the scene when the item has fewer. */
export function anchorsForRelation(scene: SceneDef, relation: string, ids: string[]): string[] {
  const need = relation === 'between' || relation === 'on either side of' ? 2 : relation === 'among' || relation === 'amid' ? 3 : 1;
  if (ids.length >= need) return need === 1 ? ids.slice(0, 1) : ids;
  const extra = scene.anchors.filter((a) => !ids.includes(a.id)).map((a) => a.id);
  return [...ids, ...extra].slice(0, need);
}

const CONFUSABLE: Record<string, string[]> = {
  in: ['on', 'under', 'next to', 'behind'], on: ['in', 'above', 'under', 'next to'], under: ['on', 'behind', 'below', 'in'],
  'next to': ['near', 'between', 'in front of', 'behind'], behind: ['in front of', 'under', 'next to', 'in'],
  'in front of': ['behind', 'opposite', 'next to', 'near'], between: ['among', 'next to', 'near', 'opposite'],
  near: ['next to', 'opposite', 'by', 'between'], opposite: ['in front of', 'next to', 'near', 'across from'],
  above: ['over', 'on', 'below', 'under'], below: ['under', 'above', 'beneath', 'on'],
  amid: ['between', 'among', 'near', 'in'],
  over: ['above', 'on', 'under', 'across from'], among: ['between', 'near', 'next to', 'in'],
};
export const relationIn = (text: string): Relation | null => {
  // "the desk on the left" is the name of a piece, not a relation
  const t = text.toLowerCase().replace(/\bat the front of\b/g, 'FRONTOF').replace(/ on the (left|right)\b/g, '');
  let best: Relation | null = null;
  for (const r of RELATIONS) if (new RegExp(`(^|[^a-z])${r}([^a-z]|$)`).test(t) && (!best || r.length > best.length)) best = r;
  return best;
};
export interface Option { label: string; relation: Relation | null }
export function optionsFor(scene: SceneDef, it: ItemDef): { options: Option[]; correct: number } {
  const base = it.options?.length ? it.options : null;
  let opts: Option[];
  if (base) {
    opts = base.map((o) => (isRelation(o.toLowerCase()) ? { label: sentence(scene, it.object, o.toLowerCase(), anchorsForRelation(scene, o.toLowerCase(), it.anchors)), relation: o.toLowerCase() as Relation } : { label: o, relation: relationIn(o) }));
  } else {
    const rels = shuffle(CONFUSABLE[it.relation] ?? ['in', 'on', 'under', 'behind', 'next to']).filter((r) => r !== it.relation).slice(0, 3);
    opts = shuffle([it.relation, ...rels]).map((r) => ({ label: sentence(scene, it.object, r, anchorsForRelation(scene, r, it.anchors)), relation: r as Relation }));
  }
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();
  let correct = -1;
  const keyed = typeof it.answer === 'number' ? it.answer : -1;
  // swap any wrong option that is illogical in real life for a logical wrong one about the same furniture
  const used = new Set(opts.map((o) => o.relation));
  opts = opts.map((o, i) => {
    if (i === keyed || o.relation === it.relation || !o.relation || logical(scene.id, it.object, o.relation, anchorOf(scene, o.label) ?? it.anchors[0])) return o;
    const alt = (SWAP[it.relation] ?? SWAP_ANY).concat(SWAP_ANY).find((r) => !used.has(r as Relation) && r !== it.relation && logical(scene.id, it.object, r, it.anchors[0]) && wrongAt(scene, it, r));
    if (!alt) return o;
    used.add(alt as Relation);
    return { label: sentence(scene, it.object, alt, anchorsForRelation(scene, alt, it.anchors)), relation: alt as Relation };
  });
  if (typeof it.answer === 'number') correct = it.answer;
  else if (typeof it.answer === 'string') {
    const a = it.answer;
    correct = opts.findIndex((o) => norm(o.label) === norm(a));
    if (correct < 0) { const r = isRelation(a.toLowerCase()) ? a.toLowerCase() : relationIn(a); correct = opts.findIndex((o) => o.relation === r); }
  }
  if (correct < 0) correct = opts.findIndex((o) => o.relation === it.relation);
  return { options: opts, correct: Math.max(0, correct) };
}

/** Logical wrong options to try, by the correct relation (each is false where the correct one is true). */
const SWAP: Record<string, string[]> = {
  in: ['next to', 'in front of', 'on', 'under'], inside: ['next to', 'in front of', 'on'], within: ['next to', 'in front of'],
  on: ['under', 'next to', 'in front of', 'in'], 'on top of': ['under', 'next to', 'in front of'],
  under: ['on', 'next to', 'in front of'], beneath: ['on', 'next to', 'in front of'], underneath: ['on top of', 'next to', 'in front of'],
  below: ['next to', 'in front of', 'opposite'], behind: ['in front of', 'next to', 'on'], 'in front of': ['behind', 'next to'],
};
const SWAP_ANY = ['next to', 'in front of', 'behind', 'opposite'];
/** True when relation r is false where the item's object sits (so a swapped-in wrong option stays wrong). */
function wrongAt(scene: SceneDef, it: ItemDef, r: string): boolean {
  const def = scene.objects.find((o) => o.id === it.object);
  if (!def || !isRelation(r)) return false;
  const ids = anchorsForRelation(scene, it.relation, it.anchors);
  const A = ids.map((i) => anchorBox(scene, i)).filter((b): b is Box => !!b);
  const others = scene.anchors.filter((a) => !ids.includes(a.id)).map((a) => anchorBox(scene, a.id) as Box);
  const pl = place(it.relation, def, A, others);
  const B = anchorsForRelation(scene, r, it.anchors).map((i) => anchorBox(scene, i)).filter((b): b is Box => !!b);
  return !check(r, { x: pl.x, y: pl.y, w: def.w, h: def.h, z: pl.z }, B);
}
/** The anchor a hand-written option talks about (its last "the <word>"). */
function anchorOf(scene: SceneDef, label: string): string | undefined {
  const t = label.toLowerCase();
  let best: AnchorDef | undefined; let at = -1;
  for (const a of scene.anchors) { const i = t.lastIndexOf(`the ${a.word.toLowerCase()}`); if (i > at || (i === at && i >= 0 && best && a.word.length > best.word.length)) { at = i; best = a; } }
  return at >= 0 ? best?.id : undefined;
}

export type Layer = 'auto' | 'back' | 'front';
export const TIPS = DATA.tips_es;
