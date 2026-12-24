/**
 * Finds a word or expression inside its example sentence, allowing normal inflection
 * ("break the ice" → "broke the ice", "pull someone's leg" → "pulling my leg").
 * Pure (no imports): the Vocabulary page and `scripts/validate-vocab-extra.mjs` share it.
 */
export type Span = [start: number, end: number];

const IRREGULAR: Record<string, string> = {
  be: "am is are was were been being i'm you're we're they're he's she's it's that's", have: 'has had having', do: 'does did done doing', go: 'goes went gone going',
  get: 'got gotten getting', make: 'made making', take: 'took taken taking', come: 'came coming', see: 'saw seen', give: 'gave given giving', find: 'found', think: 'thought',
  tell: 'told', become: 'became', leave: 'left', feel: 'felt', put: 'putting', bring: 'brought', begin: 'began begun', keep: 'kept', hold: 'held', write: 'wrote written',
  stand: 'stood', hear: 'heard', let: 'letting', mean: 'meant', set: 'setting', meet: 'met', run: 'ran running', pay: 'paid', sit: 'sat sitting', speak: 'spoke spoken',
  lie: 'lay lain lying lied', lay: 'laid', lead: 'led', read: 'read', grow: 'grew grown', lose: 'lost', fall: 'fell fallen', send: 'sent', build: 'built', understand: 'understood',
  draw: 'drew drawn', break: 'broke broken', spend: 'spent', cut: 'cutting', rise: 'rose risen', drive: 'drove driven', buy: 'bought', wear: 'wore worn', choose: 'chose chosen',
  catch: 'caught', blow: 'blew blown', hit: 'hitting', bite: 'bit bitten', burn: 'burnt', steal: 'stole stolen', throw: 'threw thrown', know: 'knew known', say: 'said',
  eat: 'ate eaten', drink: 'drank drunk', ring: 'rang rung', sing: 'sang sung', swim: 'swam swum', fly: 'flew flown flies', hang: 'hung', hide: 'hid hidden', ride: 'rode ridden',
  shake: 'shook shaken', shoot: 'shot', sleep: 'slept', sell: 'sold', fight: 'fought', sweep: 'swept', bend: 'bent', bleed: 'bled', feed: 'fed', win: 'won winning', dig: 'dug digging',
  stick: 'stuck', strike: 'struck', swing: 'swung', teach: 'taught', freeze: 'froze frozen', shine: 'shone', light: 'lit', bear: 'bore borne born', beat: 'beaten',
  bet: 'betting', burst: 'bursting', cost: 'costing', deal: 'dealt', dream: 'dreamt', forget: 'forgot forgotten', forgive: 'forgave forgiven', hurt: 'hurting', lend: 'lent',
  seek: 'sought', sink: 'sank sunk', slide: 'slid', spill: 'spilt', spin: 'spun', split: 'splitting', spread: 'spreading', spring: 'sprang sprung', swear: 'swore sworn', tear: 'tore torn',
  wake: 'woke woken', wind: 'wound', shut: 'shutting', quit: 'quitting', show: 'shown', sweat: 'sweating', smell: 'smelt', learn: 'learnt', leap: 'leapt', creep: 'crept',
};

const POSSESSIVE = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);
const POSS_SLOT = new Set(["one's", "someone's", "somebody's", 'your', "sb's"]);
const GAP_SLOT = new Set(['someone', 'somebody', 'something', 'sb', 'sth', 'somewhere']);

const clean = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");

export function tokens(s: string) {
  return [...clean(s).matchAll(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*'?/gu)].map((m) => ({ t: m[0], a: m.index, b: m.index + m[0].length }));
}

function sameWord(pat: string, word: string): boolean {
  // "parents'" or a closing quote: 'for sale'.
  const t = word.replace(/'$/, '');
  if (pat === t) return true;
  if (POSS_SLOT.has(pat)) return POSSESSIVE.has(t) || /'s?$/.test(t);
  if (pat === 'a' || pat === 'an') return t === 'a' || t === 'an';
  if (pat === 'be' && /'(s|re|m)$/.test(t)) return true;
  if (IRREGULAR[pat]?.split(' ').includes(t)) return true;
  if (pat.length < 2) return false;
  const stem = pat.replace(/e$/, '');
  const y = /[^aeiou]y$/.test(pat) ? pat.slice(0, -1) : null;
  const last = pat.slice(-1);
  return [
    `${pat}s`, `${pat}es`, `${pat}ed`, `${pat}d`, `${pat}ing`, `${stem}ing`, `${pat}${last}ed`, `${pat}${last}ing`, `${pat}'s`,
    ...(y ? [`${y}ies`, `${y}ied`] : []),
  ].includes(t);
}

/**
 * Spans (character ranges of `sentence`) covered by `phrase`, or null. `loose` lets up to three
 * words sit between the parts of an expression (idioms: "keep a close eye on").
 */
export function findPhrase(sentence: string, phrase: string, loose = false): Span[] | null {
  const words = tokens(sentence);
  const variants = expand(phrase);
  for (const variant of variants) {
    const hit = matchVariant(words, variant, loose);
    if (hit) return merge(sentence, hit);
  }
  return null;
}

/** "first/firstly", "a (little) bit", "not only… but also…" → the token lists to try. Each inner list is one "…" chunk. */
function expand(phrase: string): string[][][] {
  const raw = clean(phrase).trim();
  const alts = /\s\/\s/.test(raw) ? raw.split(/\s\/\s/) : [raw];
  const out: string[] = [];
  for (const alt of alts) {
    if (/\([^)]*\)/.test(alt)) out.push(alt.replace(/[()]/g, ''), alt.replace(/\([^)]*\)/g, ' '));
    else out.push(alt);
  }
  return out.flatMap((s) => {
    const chunks = s.split(/…|\.\.\./).map((c) => c.split(/\s+/).filter(Boolean)).filter((c) => c.length);
    // "his/her": try each side of a slash inside a word.
    let lists: string[][][] = [[]];
    for (const chunk of chunks) {
      let seqs: string[][] = [[]];
      for (const word of chunk) {
        const opts = word.includes('/') ? word.split('/').filter(Boolean) : [word];
        seqs = seqs.flatMap((q) => opts.map((o) => [...q, ...tokens(o).map((x) => x.t)])).slice(0, 12);
      }
      lists = lists.flatMap((l) => seqs.map((q) => [...l, q])).slice(0, 24);
    }
    return lists;
  });
}

function matchVariant(words: ReturnType<typeof tokens>, chunks: string[][], loose: boolean): Span[] | null {
  const spans: Span[] = [];
  let from = 0;
  for (const chunk of chunks) {
    const pat = chunk.filter((p, i) => !(GAP_SLOT.has(p) && i === chunk.length - 1));
    if (!pat.length) continue;
    let found: number[] | null = null;
    for (let start = from; start < words.length && !found; start++) found = follow(words, pat, 0, start, loose ? 3 : 0, true);
    if (!found) return null;
    for (const i of found) spans.push([words[i]!.a, words[i]!.b]);
    from = found[found.length - 1]! + 1;
  }
  return spans.length ? spans : null;
}

function follow(words: ReturnType<typeof tokens>, pat: string[], p: number, w: number, gap: number, first: boolean): number[] | null {
  if (p >= pat.length) return [];
  // "somebody", "sth"… stand for one to four words.
  if (GAP_SLOT.has(pat[p]!)) {
    for (let k = 1; k <= 4 && w + k <= words.length; k++) {
      const rest = follow(words, pat, p + 1, w + k, gap, false);
      if (rest) return rest;
    }
    return null;
  }
  const max = first ? 0 : gap;
  for (let k = 0; k <= max && w + k < words.length; k++) {
    if (!sameWord(pat[p]!, words[w + k]!.t)) continue;
    const rest = follow(words, pat, p + 1, w + k + 1, gap, false);
    if (rest) return [w + k, ...rest];
  }
  return null;
}

/** Joins neighbouring words into one range. */
function merge(sentence: string, spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const [a, b] of spans) {
    const prev = out[out.length - 1];
    if (prev && /^[\s-]*$/.test(sentence.slice(prev[1], a))) prev[1] = b;
    else out.push([a, b]);
  }
  return out;
}

/** The sentence with the spans replaced by a blank (one "____" per range). */
export function blank(sentence: string, spans: Span[]) {
  let out = sentence;
  for (const [a, b] of [...spans].reverse()) out = `${out.slice(0, a)}____${out.slice(b)}`;
  return out;
}

/** Words that are never part of the preposition in a dependent combination. */
const NOT_PREP = new Set(['be', 'a', 'an', 'the', 'sb', 'sth', 'someone', 'somebody', 'something']);

/** The preposition(s) of an item: "interested in" (head "interested") → "in"; "accuse somebody of" → "of". */
export function prepOf(x: { w: string; head?: string }): string {
  const list = x.w.replace(/…|\.\.\./g, ' ').split(/\s+/).filter(Boolean);
  if (!x.head) return /\s(somebody|someone|something|sb|sth)\b/.test(x.w) ? list[list.length - 1]! : x.w;
  const head = x.head.toLowerCase().split(' ');
  const rest = list.filter((t) => !head.includes(t.toLowerCase()) && !NOT_PREP.has(t.toLowerCase()));
  return rest.join(' ') || list[list.length - 1]!;
}

/** Where the gap of an item goes in its example: only the preposition for dependent combinations. */
export function gapSpan(x: { w: string; ex: string; head?: string }): Span[] | null {
  const prep = prepOf(x);
  if (prep === x.w) return findPhrase(x.ex, x.w);
  const whole = findPhrase(x.ex, x.w, true);
  // After the head word when the whole combination is not found as such.
  const from = whole ? whole[0]![0] : x.head ? (findPhrase(x.ex, x.head)?.[0]?.[1] ?? 0) : 0;
  const found = findPhrase(x.ex.slice(from), prep);
  return found ? found.map(([a, b]) => [a + from, b + from] as Span) : null;
}

/** Verbs Spanish speakers give a preposition they do not take. */
const BARE_VERBS = /^(enter|discuss|marry|reach|answer|phone|call|approach|lack|resemble|attend|contact|obey|follow|tell|ask|leave|influence|survive)$/i;

/** The verb of a "no preposition needed" item (enter, discuss, marry…): its wrong form adds one that the right form drops. */
export function extraPrep(x: { w: string; wrong?: string; right?: string }): string | null {
  if (!BARE_VERBS.test(x.w) || !x.wrong || !x.right) return null;
  const strip = (s: string) => s.replace(/\([^)]*\)/g, ' ').toLowerCase();
  const prep = strip(x.wrong).match(new RegExp(`\\b${x.w} (to|in|about|with|of|for|at|on)\\b`))?.[1];
  return prep && !new RegExp(`\\b${x.w} ${prep}\\b`).test(strip(x.right)) ? prep : null;
}
