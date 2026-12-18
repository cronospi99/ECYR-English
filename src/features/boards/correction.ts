import { fmtAt, fmtOf, formatRange, replaceRange, segments, serialize, type Segment } from '@/lib/highlights';

/**
 * A teacher's correction lives in the card text itself, with the existing
 * invisible formatting marks, so it needs no new table and every device shows
 * it: the student's words stay, struck through in red, and the correct version
 * follows in bold green, underlined. Nothing the student wrote is deleted, and
 * "Remove corrections" gives the original text back.
 */
const WRONG = { strike: true, fg: 1 } as const; // TEXT_COLORS[1] red
const isFix = (g: Segment) => g.fg === 3 && g.bold && g.underline; // TEXT_COLORS[3] green
const isWrong = (g: Segment) => g.strike && g.fg === 1;

export const hasCorrections = (text: string) => segments(text).some((g) => isFix(g) || isWrong(g));

/** Marks the plain range [a, b) as wrong and puts `fix` right after it. */
export function applyCorrection(text: string, a: number, b: number, fix: string): string {
  const base = { ...fmtOf(fmtAt(text, a)), strike: false, fg: 0, color: null };
  const struck = formatRange(text, a, b, WRONG);
  const insert: Segment[] = [
    { ...base, text: ' ' },
    { ...base, bold: true, underline: true, fg: 3, text: fix.trim() },
  ];
  return replaceRange(struck, b, b, insert);
}

/** The student's original text: corrections out, strike-through off. */
export function clearCorrections(text: string): string {
  const out: Segment[] = [];
  for (const g of segments(text)) {
    if (isFix(g)) {
      const prev = out[out.length - 1];
      if (prev?.text.endsWith(' ')) prev.text = prev.text.slice(0, -1);
      continue;
    }
    out.push(isWrong(g) ? { ...g, strike: false, fg: 0 } : { ...g });
  }
  return serialize(out.filter((g) => g.text));
}

/** What the voice reads: struck words skipped (so a corrected card reads right), list markers dropped. */
export function speakable(text: string): string {
  return segments(text)
    .filter((g) => !g.strike)
    .map((g) => g.text)
    .join('')
    .replace(/^[ \t]*(?:[•☐☑]|\d+\.)[ \t]+/gm, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export interface Word {
  a: number;
  b: number;
  text: string;
  locked: boolean;
}

export function wordsOf(text: string): Word[] {
  const segs = segments(text);
  const plain = segs.map((g) => g.text).join('');
  const locked: boolean[] = [];
  for (const g of segs) for (let i = 0; i < g.text.length; i++) locked.push(isFix(g) || isWrong(g));
  const out: Word[] = [];
  for (const m of plain.matchAll(/\S+/g)) {
    const a = m.index;
    const b = a + m[0].length;
    out.push({ a, b, text: m[0], locked: locked.slice(a, b).some(Boolean) });
  }
  return out;
}

/** Trims edge punctuation off a selection so "goed." corrected to "went" keeps its full stop. */
export function trimRange(plain: string, a: number, b: number): [number, number] {
  while (a < b && /[“"'¿¡(]/.test(plain[a]!)) a++;
  while (b > a && /[.,!?;:”"')]/.test(plain[b - 1]!)) b--;
  return [a, b];
}

