/* Stars and discovered rules of this mode, kept on the device. */
import { read, write } from '../../../ui/storage';
import { CASES } from '../cases';
import type { Rule } from '../story';

const KEY = 'conditionals:testimony';
export const starsOf = (id: string) => read<number>(`${KEY}:stars:${id}`, 0);
export const saveStars = (id: string, n: number) => { if (n > starsOf(id)) write(`${KEY}:stars:${id}`, n); };
export const found = () => read<Rule[]>(`${KEY}:rules`, []);
/** A sentence said well discovers its rules. */
export const discover = (rules: readonly Rule[]) => { const f = found(), all = [...new Set([...f, ...rules])]; if (all.length > f.length) write(`${KEY}:rules`, all); };
/** The guide opens by itself once. */
export const guided = () => read<boolean>(`${KEY}:guide`, false);
export const setGuided = () => write(`${KEY}:guide`, true);
/** The first case without stars, or the first one. */
export const nextCase = () => CASES.find((c) => !starsOf(c.id))?.id ?? CASES[0].id;
export const caseAfter = (id: string) => CASES[CASES.findIndex((c) => c.id === id) + 1]?.id ?? null;
