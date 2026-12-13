/**
 * "Complete the Words": the first sentence stays whole; after it, every second
 * word loses its second half, until ten words are blanked. One-letter words are
 * skipped (there is no half to remove). Punctuation stays outside the blank.
 */
export type CwToken = { kind: 'text'; text: string } | { kind: 'gap'; shown: string; missing: string; index: number };

export const CW_GAPS = 10;

export function buildCompleteWords(text: string, gaps = CW_GAPS): CwToken[] {
  const cut = text.search(/[.!?]\s/);
  const first = cut >= 0 ? text.slice(0, cut + 1) : text;
  const rest = cut >= 0 ? text.slice(cut + 1) : '';
  const out: CwToken[] = [{ kind: 'text', text: first }];
  let eligible = 0;
  let made = 0;
  for (const part of rest.split(/(\s+)/)) {
    const m = part.match(/^([A-Za-z]+)([^A-Za-z]*)$/);
    if (!m || made >= gaps || m[1]!.length < 2) {
      out.push({ kind: 'text', text: part });
      continue;
    }
    eligible += 1;
    if (eligible % 2 === 1) {
      out.push({ kind: 'text', text: part });
      continue;
    }
    const word = m[1]!;
    const keep = Math.floor(word.length / 2);
    out.push({ kind: 'gap', shown: word.slice(0, keep), missing: word.slice(keep), index: made });
    made += 1;
    if (m[2]) out.push({ kind: 'text', text: m[2] });
  }
  return out;
}

/** Case-insensitive, ignoring spaces. */
export const cwRight = (typed: string, missing: string) => typed.trim().toLowerCase() === missing.toLowerCase();
