/** Rules for the evidence quoted under a tag (unit-tags-review.json, decision files, validator). */
const straight = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** A quote without the "…" that marks it as starting or stopping inside a sentence. */
export const bareQuote = (q) => q.replace(/^…\s*|\s*…$/g, '');

export const isLiteral = (chunks, q) => bareQuote(q) !== '' && chunks.some((c) => c.includes(bareQuote(q)));

/** True when the quote begins where a sentence (or a piece of direct speech) begins. */
export function startsSentence(chunks, q) {
  const body = straight(q).replace(/^["'(]+/, '');
  return chunks.some((chunk) => {
    const s = straight(chunk);
    for (let at = s.indexOf(body); at >= 0; at = s.indexOf(body, at + 1)) {
      const before = s.slice(0, at);
      const opening = /[\s"'(—–-]*$/.exec(before)[0];
      const rest = before.slice(0, before.length - opening.length);
      if (!rest || /[.!?…:]["')\]]*$/.test(rest)) return true;
      // Direct speech opened after a comma: she says, 'A variety …
      if (/,$/.test(rest) && /["']/.test(opening) && /^[A-Z]/.test(body)) return true;
    }
    return false;
  });
}

/** What is wrong with the quotes of a tag; an empty list when they are fine. */
export function quoteProblems(chunks, ev, { own = false, single = false } = {}) {
  const out = [];
  if (!Array.isArray(ev) || ev.length > 3) return ['evidence must be a list of at most 3 quotes'];
  if (own && ev.length < (single ? 1 : 2)) out.push(`own grammar needs ${single ? 'a quote' : '2 quotes (or "single": true when the text has one use)'}, has ${ev.length}`);
  if (!own && !ev.length) out.push('evidence needs a quote');
  for (const q of ev) {
    if (typeof q !== 'string' || !isLiteral(chunks, q)) out.push(`quote not in the text: ${q}`);
    else if (own && !q.startsWith('…') && !startsSentence(chunks, q)) out.push(`quote starts inside a sentence (begin it with "…"): ${q}`);
  }
  return out;
}
