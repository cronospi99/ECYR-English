/* The session as the room has to show it, in 3D or drawn. */
import type { Who } from '../people';
import type { Room, Signal } from '../scene';
import type { Focus } from '../scene/camera';
import * as S from '../session';

/** Something that happens once in the room: a record travels, a cord falls, the press comes down. */
export type Beat = { n: number } & ({ k: 'file' | 'jam'; entry: number } | { k: 'drop'; pair: readonly [number, number] } | { k: 'seal' | 'dud' });
export const CORDS = 4;
export const boothOf = (s: S.Session, entry: number) => { const r = S.rules(s); return r.def.who.indexOf(r.line(s.entries[entry].line).by); };
const signal = (s: S.Session, w: Who): Signal => {
  const r = S.rules(s), all = r.def.lines.filter((l) => l.by === w), p = s.phase.k;
  if (['judge', 'refused', 'against', 'sink', 'end'].includes(p) && s.marks[w]) return s.marks[w]!;
  const st = all.map((l) => S.stateOf(s, l)); return st.includes('open') ? 'open' : st.includes('heard') ? 'heard' : 'shut';
};
export function roomOf(s: S.Session, speaking: Who | null): Room {
  const who = S.rules(s).def.who, p = s.phase;
  return {
    who, signals: who.map((w) => signal(s, w)), speaking: speaking ? who.indexOf(speaking) : null, records: s.entries.length,
    picked: p.k === 'desk' ? s.picked : 'pair' in p ? [...p.pair] : p.k === 'against' || p.k === 'sink' ? p.lines : [],
    cords: s.threads.slice(-CORDS).map(([a, b]) => [boothOf(s, a), boothOf(s, b)] as const), plate: p.k === 'file',
  };
}
export function focusOf(s: S.Session, speaking: Who | null): Focus {
  const p = s.phase, who = S.rules(s).def.who;
  if (speaking) return `witness:${who.indexOf(speaking)}`;
  if (p.k === 'file') return `witness:${boothOf(s, p.entry)}`;
  if (p.k === 'clash' || p.k === 'loose' || p.k === 'judge' || p.k === 'refused') return 'booths';
  if (p.k === 'objection') return `drawers:${p.wrong[0] % 2 ? 1 : -1}`;
  return 'all';
}
