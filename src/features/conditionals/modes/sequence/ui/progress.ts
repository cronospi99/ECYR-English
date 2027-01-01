/* Stars and discovered rules of this mode, kept on the device. */
import { read, write } from '../../../ui/storage';
import { CASES } from '../cases';
import { readSentence, type Connector } from '../plan';

const KEY = 'conditionals:sequence';
export const starsOf = (id: string) => read<number>(`${KEY}:stars:${id}`, 0);
export const saveStars = (id: string, n: number) => { if (n > starsOf(id)) write(`${KEY}:stars:${id}`, n); };
export const found = () => read<Connector[]>(`${KEY}:rules`, []);
/** A sentence that works writes its connector in the notebook. */
export function discover(line: string) {
  const { say } = readSentence(line), f = found();
  if (!f.includes(say)) write(`${KEY}:rules`, [...f, say]);
}
/** The first case without stars, or the first one. */
export const nextCase = () => CASES.find((c) => !starsOf(c.id))?.id ?? CASES[0].id;
export const caseAfter = (id: string) => CASES[CASES.findIndex((c) => c.id === id) + 1]?.id ?? null;
