/* Stars and discovered rules of this mode, kept on the device. */
import { read, write } from '../../../ui/storage';
import type { Certainty } from '../../worlds';
import { CASES, type Grammar } from '../cases';

const KEY = 'conditionals:deduction';
export interface Found { sure: Certainty[]; shapes: Grammar[] }
export const starsOf = (id: string) => read<number>(`${KEY}:stars:${id}`, 0);
export const saveStars = (id: string, n: number) => { if (n > starsOf(id)) write(`${KEY}:stars:${id}`, n); };
export const found = () => read<Found>(`${KEY}:rules`, { sure: [], shapes: [] });
/** A sentence said well discovers its rule. */
export function discover(say: Certainty, shape: Grammar) {
  const f = found();
  if (f.sure.includes(say) && f.shapes.includes(shape)) return;
  write(`${KEY}:rules`, { sure: [...new Set([...f.sure, say])], shapes: [...new Set([...f.shapes, shape])] });
}
/** The first case without stars, or the first one. */
export const nextCase = () => CASES.find((c) => !starsOf(c.id))?.id ?? CASES[0].id;
export const caseAfter = (id: string) => CASES[CASES.findIndex((c) => c.id === id) + 1]?.id ?? null;
