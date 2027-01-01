/* The session as the room has to show it, in 3D or drawn. */
import type { Fate } from '../physics/motion';
import { leanOf, type PieceId, type PlaceId } from '../room';
import type { Scene0 } from '../scene';
import type { Focus } from '../scene/camera';
import * as S from '../session';

export interface Dive { fate: Fate; side: -1 | 1; place: PlaceId | null }
export function viewOf(s: S.Session | null): { show: Scene0; focus: Focus; dive: Dive | null } {
  if (!s) return { show: { mode: 'bench', left: [], right: [], lean: null, loading: {} }, focus: 'all', dive: null };
  const p = s.phase;
  if (p.k === 'bench' || p.k === 'say') {
    const seen = p.k === 'say' ? s.entries[p.entry].seen : null, m = seen?.k === 'measure' ? seen.m : null, loading = {};
    if (m?.k === 'scale') return { show: { mode: 'bench', left: m.left, right: m.right, long: m.long, lean: leanOf((seen as { reading: 'level' }).reading), loading }, focus: 'bench', dive: null };
    if (m) return { show: { mode: 'bench', left: m.pieces, right: [], trial: m.place, gauge: (seen as { reading: 'yes' }).reading, lean: null, loading }, focus: 'trial', dive: null };
    const t = s.tool; return { show: { mode: 'bench', left: s.left, right: s.right, long: t.k === 'long', trial: t.k === 'load' ? t.place : null, lean: null, loading }, focus: t.k === 'load' ? 'trial' : 'bench', dive: null };
  }
  const show: Scene0 = { mode: 'load', left: [], right: [], lean: null, loading: S.whole(s) ?? s.loading, lit: p.k === 'load' ? s.lit : null };
  if (p.k === 'end') return { show, focus: 'dive', dive: { fate: 'steady', side: 1, place: null } };
  if (p.k === 'sink') return { show, focus: 'dive', dive: { fate: p.trouble.fault === 'jammed' ? 'gives-way' : p.trouble.fault, side: p.trouble.side === 'left' ? -1 : 1, place: p.trouble.place } };
  return { show, focus: 'load', dive: null };
}
/** Short marks of a group for the board: 1 2 5, or names. */
export const numbered = (p: PieceId) => /^n\d$/.test(p);
