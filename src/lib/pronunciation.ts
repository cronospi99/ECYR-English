/**
 * Pronunciation scoring from speech-recognition results (Web Speech API, free
 * and in the browser). The recogniser returns what it understood; we align it
 * word by word with the target sentence, so the learner sees which words came
 * out clearly, which were close and which were missed.
 */

export type WordStatus = 'ok' | 'close' | 'miss';

export interface WordMark {
  /** Word as written in the target (with its punctuation). */
  text: string;
  status: WordStatus;
  /** What the recogniser heard in its place, if anything. */
  heard?: string;
  sim: number;
}

export interface Attempt {
  score: number;
  words: WordMark[];
  heard: string;
  confidence: number;
}

const NUM: Record<string, string> = {
  '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten',
  '11': 'eleven', '12': 'twelve', '13': 'thirteen', '14': 'fourteen', '15': 'fifteen', '16': 'sixteen', '17': 'seventeen', '18': 'eighteen', '19': 'nineteen', '20': 'twenty',
};

const clean = (w: string) => w.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, '');

/** Lower-case words without punctuation; hyphens and dashes split words. */
export function normalizeWords(text: string): string[] {
  return text
    .replace(/[-–—/]/g, ' ')
    .split(/\s+/)
    .map(clean)
    .filter(Boolean);
}

/** Target tokens keep their written form for display, plus the normalised key. */
function targetTokens(text: string): { text: string; key: string }[] {
  const out: { text: string; key: string }[] = [];
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    const parts = raw.split(/[-–—/]/).filter(Boolean);
    parts.forEach((p, i) => {
      const key = clean(p);
      if (key) out.push({ text: parts.length > 1 && i < parts.length - 1 ? p + '-' : p, key });
    });
  }
  return out;
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n]!;
}

/** 0–1 similarity of two normalised words (numbers match their spelled form). */
function sim(a: string, b: string): number {
  const x = NUM[a] ?? a, y = NUM[b] ?? b;
  if (x === y) return 1;
  // Contractions: "dont" vs "don't".
  if (x.replace(/'/g, '') === y.replace(/'/g, '')) return 1;
  const d = lev(x, y);
  return Math.max(0, 1 - d / Math.max(x.length, y.length));
}

/** Aligns target and heard words (global alignment), returning per-target-word similarity. */
function align(target: string[], heard: string[]): { sim: number; heard?: string }[] {
  const m = target.length, n = heard.length;
  const GAP = -0.45;
  const S: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  const T: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) { S[i]![0] = i * GAP; T[i]![0] = 1; }
  for (let j = 1; j <= n; j++) { S[0]![j] = j * GAP * 0.6; T[0]![j] = 2; }
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const s = sim(target[i - 1]!, heard[j - 1]!);
      const diag = S[i - 1]![j - 1]! + (s * 2 - 1);
      const up = S[i - 1]![j]! + GAP; // target word missing
      const left = S[i]![j - 1]! + GAP * 0.6; // extra word heard
      const best = Math.max(diag, up, left);
      S[i]![j] = best;
      T[i]![j] = best === diag ? 0 : best === up ? 1 : 2;
    }
  const out: { sim: number; heard?: string }[] = new Array(m).fill(null).map(() => ({ sim: 0 }));
  let i = m, j = n;
  while (i > 0 || j > 0) {
    const t = i === 0 ? 2 : j === 0 ? 1 : T[i]![j]!;
    if (t === 0) {
      out[i - 1] = { sim: sim(target[i - 1]!, heard[j - 1]!), heard: heard[j - 1] };
      i--; j--;
    } else if (t === 1) i--;
    else j--;
  }
  return out;
}

const statusOf = (s: number): WordStatus => (s >= 0.84 ? 'ok' : s >= 0.5 ? 'close' : 'miss');

/** Scores the best of the recogniser's alternatives against the target sentence (0–100). */
export function scoreAttempt(target: string, alternatives: { transcript: string; confidence?: number }[]): Attempt {
  const tokens = targetTokens(target);
  const keys = tokens.map((t) => t.key);
  let best: Attempt = { score: 0, words: tokens.map((t) => ({ text: t.text, status: 'miss', sim: 0 })), heard: '', confidence: 0 };
  for (const alt of alternatives) {
    const heard = normalizeWords(alt.transcript);
    if (!heard.length || !keys.length) continue;
    const a = align(keys, heard);
    const mean = a.reduce((n, x) => n + x.sim, 0) / keys.length;
    const extra = Math.max(0, heard.length - keys.length);
    const conf = typeof alt.confidence === 'number' && alt.confidence > 0 ? alt.confidence : 0.85;
    const raw = mean * (1 - Math.min(0.25, extra * 0.05)) * (0.88 + 0.12 * conf);
    const score = Math.round(Math.max(0, Math.min(1, raw / 0.988)) * 100);
    if (score > best.score)
      best = {
        score,
        words: tokens.map((t, k) => ({ text: t.text, status: statusOf(a[k]!.sim), heard: a[k]!.heard, sim: a[k]!.sim })),
        heard: alt.transcript,
        confidence: conf,
      };
  }
  return best;
}

export const scoreLabel = (s: number) => (s >= 90 ? 'Excellent' : s >= 75 ? 'Great' : s >= 55 ? 'Good try' : 'Keep practising');

export const scoreHue = (s: number) => (s >= 90 ? 'green' : s >= 75 ? 'teal' : s >= 55 ? 'orange' : 'red');
export const scoreColor = (s: number) => `var(--${scoreHue(s)})`;
