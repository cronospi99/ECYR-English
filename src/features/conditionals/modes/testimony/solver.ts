/* What a file proves. The worlds of a case are who lies and what happened; each record throws some away, by what it SAYS.
   Everything a case needs is worked out once here, the least number of tides included. Pure. */
import { left, not, worldsOf, type Prop, type World } from '../worlds';
import { caseOf, labelIn, type Case, type Line, type Told } from './cases';
import type { Label, Who } from './people';
import { slipsOf, type Slip } from './text';

/** One report on paper: which one of the line, in which of its good forms, or with a mistake. Kept as text in the session. */
export interface Claim { line: string; told: number; form: number; slip?: Slip }

/** What a record lets be true. The words of a recording are a fact; those of a witness depend on who is talking. */
export function weight(line: Line, t: Told): Prop {
  const says = t.says;
  if (!says) return () => true;
  if (line.kind === 'tape') return says;
  const by = t.report.by, lie = not(says), late = t.late ?? says;
  return (w) => { const l = labelIn(w, by); return l === 'honest' ? says(w) : l === 'liar' ? lie(w) : late(w); };
}

function createRules(def: Case) {
  const worlds = worldsOf({ vars: def.vars, base: def.base }), line = new Map(def.lines.map((l) => [l.id, l]));
  const told = (c: { line: string; told: number }) => line.get(c.line)!.told[c.told];
  /** Worlds that fit these records. */
  const fits = (claims: readonly { line: string; told: number }[], from: readonly World[] = worlds): World[] => left(from, claims.map((c) => ({ holds: weight(line.get(c.line)!, told(c)) })));
  /** What two records say cannot be true at once, whoever says it. */
  const clash = (a: { line: string; told: number }, b: { line: string; told: number }): boolean => { const p = told(a).says, q = told(b).says; return !!p && !!q && !worlds.some((w) => p(w) && q(w)); };
  /** A world where both are true. */
  const together = (a: { line: string; told: number }, b: { line: string; told: number }): World => worlds.find((w) => (told(a).says?.(w) ?? true) && (told(b).says?.(w) ?? true)) ?? worlds[0];
  const verdict = (w: World): Record<Who, Label> => Object.fromEntries(def.who.map((x) => [x, labelIn(w, x)])) as Record<Who, Label>;
  const agrees = (w: World, v: Partial<Record<Who, Label>>) => def.who.every((x) => labelIn(w, x) === v[x]);
  /** Every witness has the same label in all of them. */
  const settled = (ws: readonly World[]) => ws.length > 0 && def.who.every((x) => ws.every((w) => labelIn(w, x) === labelIn(ws[0], x)));
  const right = (id: string) => ({ line: id, told: 0 });
  /** Lines that open when these two are caught in a contradiction. */
  const opens = (a: Who, b: Who) => def.lines.filter((l) => l.after && (l.after.includes(a) || l.after.includes(b))).map((l) => l.id);

  // the truth is what every line, well written, leaves standing
  const truth = fits(def.lines.map((l) => right(l.id)));
  // the shortest way: the smallest group of lines that settles it and that can really be heard, one contradiction after another
  const reachable = (ids: readonly string[]): boolean => {
    const have = new Set(ids.filter((id) => !line.get(id)!.after)), open = new Set<string>();
    for (let again = true; again;) {
      again = false;
      for (const a of have) for (const b of have) if (a < b && clash(right(a), right(b))) for (const id of opens(line.get(a)!.by, line.get(b)!.by)) open.add(id);
      for (const id of ids) if (!have.has(id) && open.has(id)) { have.add(id); again = true; }
    }
    return have.size === ids.length;
  };
  const proofs: string[][] = [];
  let optimum = Infinity;
  for (const mask of Array.from({ length: 1 << def.lines.length }, (_, m) => m).sort((a, b) => bits(a) - bits(b) || a - b)) {
    if (bits(mask) > optimum) break;
    const ids = def.lines.filter((_, i) => mask & (1 << i)).map((l) => l.id);
    if (settled(fits(ids.map(right))) && reachable(ids)) { optimum = ids.length; proofs.push(ids); }
  }
  return { def, worlds, line: (id: string) => line.get(id)!, told, fits, clash, together, verdict, agrees, settled, opens, truth, optimum, proofs };
}
const bits = (n: number): number => (n === 0 ? 0 : (n & 1) + bits(n >> 1));
export type CaseRules = ReturnType<typeof createRules>;
const cache = new Map<string, CaseRules>();
export function caseRules(id: string): CaseRules {
  let r = cache.get(id);
  if (!r) cache.set(id, (r = createRules(caseOf(id))));
  return r;
}
export { slipsOf };
