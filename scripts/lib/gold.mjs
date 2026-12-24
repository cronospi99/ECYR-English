/** How many texts of the audited sample (unit-tags-gold.json) have the right main point. */
export function goldScore(gold, tagOf) {
  const wrong = [];
  let n = 0;
  for (const [id, accept] of Object.entries(gold)) {
    const g = tagOf(id);
    if (!g) continue;
    n++;
    const got = g.grammar.length ? `${g.unit}:${g.grammar[0]}` : 'own';
    if (!accept.includes(got)) wrong.push(`${id}: ${got}, expected ${accept.join(' or ')}`);
  }
  return { n, wrong, pct: n ? (100 * (n - wrong.length)) / n : 0 };
}
