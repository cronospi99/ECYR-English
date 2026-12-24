/* Unit challenges: the grammar and vocabulary of the course units, played as short hands-on missions.
   The packs (../data) are generated from the course content by scripts/build-impostor-units.mjs; each level loads on its own. */
import index from "../data/units-index.json";
import { pick, randInt, shuffle } from "../shared/random";

export type CourseLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const COURSE_LEVELS: CourseLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export type Format = "fix" | "build" | "judge" | "dialogue" | "match" | "gap" | "spell" | "listen" | "exam";

export interface UnitPack {
  n: number; t: string; th: string;
  g: string[]; // lesson names
  v: [term: string, def: string, gap: string][];
  s: [lesson: number, sentence: string][];
  f: [lesson: number, wrong: string, right: string, why: string][];
  d: [lesson: number, lines: string[]][]; // "Speaker|line"
  q: [q: string, options: string[], answer: number, why: string][];
}

export const FORMATS: Record<Format, { en: string; es: string; howEn: string; howEs: string }> = {
  fix: { en: "Fix the mistake", es: "Arregla el error", howEn: "Tap the word that is wrong, then write it well.", howEs: "Toca la palabra equivocada y luego corrígela." },
  build: { en: "Build the sentence", es: "Arma la frase", howEn: "Tap the words in the right order.", howEs: "Toca las palabras en el orden correcto." },
  judge: { en: "Good English?", es: "¿Está bien dicho?", howEn: "Decide if each sentence is correct.", howEs: "Decide si cada frase es correcta." },
  dialogue: { en: "Put the conversation in order", es: "Ordena la conversación", howEn: "Tap what comes next.", howEs: "Toca lo que sigue en la conversación." },
  match: { en: "Match the meanings", es: "Une los significados", howEn: "Tap a word, then its meaning.", howEs: "Toca una palabra y luego su significado." },
  gap: { en: "Fill the gaps", es: "Completa los espacios", howEn: "Choose the word that completes each sentence.", howEs: "Elige la palabra que completa cada frase." },
  spell: { en: "Spell the word", es: "Deletrea la palabra", howEn: "Read the meaning and tap the letters.", howEs: "Lee el significado y toca las letras." },
  listen: { en: "Listen and write", es: "Escucha y escribe", howEn: "Play the sentence and rebuild what you hear.", howEs: "Escucha la frase y vuelve a armarla." },
  exam: { en: "Unit test", es: "Prueba de la unidad", howEn: "Answer questions from the unit.", howEs: "Responde preguntas de la unidad." }
};

/* [number, title, theme] of every unit, small enough to ship with the game */
export const UNIT_INDEX = index as unknown as Record<CourseLevel, [number, string, string][]>;
export const refOf = (level: string, n: number) => `${level}-${n}`;
export const splitRef = (ref: string) => { const [level, n] = ref.split("-"); return { level: level as CourseLevel, n: Number(n) }; };
export function unitInfo(ref: string) {
  const { level, n } = splitRef(ref);
  const u = UNIT_INDEX[level]?.find((x) => x[0] === n);
  return u ? { level, n, title: u[1], theme: u[2] } : null;
}

const files: Record<CourseLevel, () => Promise<{ default: unknown }>> = {
  A1: () => import("../data/units-a1.json"), A2: () => import("../data/units-a2.json"), B1: () => import("../data/units-b1.json"),
  B2: () => import("../data/units-b2.json"), C1: () => import("../data/units-c1.json"), C2: () => import("../data/units-c2.json")
};
const loaded: Partial<Record<CourseLevel, UnitPack[]>> = {};
export async function loadPack(level: CourseLevel): Promise<UnitPack[]> {
  return (loaded[level] ||= (await files[level]()).default as UnitPack[]);
}
/* the pack of a unit once its level is loaded (null before, or offline) */
export const unitPack = (ref: string): UnitPack | null => { const { level, n } = splitRef(ref); return loaded[level]?.find((u) => u.n === n) || null; };
export const VOCAB = -1, TEST = -2;
export function lessonName(ref: string, lesson: number, es: boolean) {
  if (lesson === VOCAB) return es ? "Vocabulario" : "Vocabulary";
  if (lesson === TEST) return es ? "Prueba de la unidad" : "Unit test";
  return unitPack(ref)?.g[lesson] || "";
}

export type Round =
  | { k: "fix"; l: number; words: string[]; from: number; to: number; right: string[]; tail: string; tiles: string[]; full: string; why: string }
  | { k: "build"; l: number; words: string[]; tiles: string[] }
  | { k: "judge"; l: number; text: string; ok: boolean; right: string; why: string }
  | { k: "dialogue"; l: number; lines: { sp: string; line: string }[] }
  | { k: "match"; l: number; pairs: { term: string; def: string }[] }
  | { k: "gap"; l: number; items: { before: string; after: string; term: string }[]; bank: string[] }
  | { k: "spell"; l: number; term: string; def: string; letters: string[] }
  | { k: "listen"; l: number; text: string; words: string[]; tiles: string[] }
  | { k: "exam"; l: number; q: string; options: string[]; answer: string; why: string };
export interface Challenge { format: Format; ref: string; title: string; level: string; rounds: Round[] }

const words = (s: string) => s.split(" ");
export const bare = (w: string) => w.toLowerCase().replace(/^["']|[.,!?;:"]+$/g, "");
export const sameText = (a: string, b: string) => bare(a.trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ")) === bare(b);
/* tiles never start already solved */
const mixed = <T,>(a: T[]): T[] => { for (let i = 0; i < 6; i++) { const s = shuffle(a); if (s.some((x, k) => x !== a[k])) return s; } return a.slice().reverse(); };

/* one short spot where the sentences differ */
export function diff(wrong: string, right: string): [number, number, number] {
  const a = words(wrong), b = words(right);
  let i = 0;
  while (i < a.length && i < b.length && bare(a[i]) === bare(b[i])) i++;
  let x = a.length, y = b.length;
  while (x > i && y > i && bare(a[x - 1]) === bare(b[y - 1])) { x--; y--; }
  return [i, x, y];
}

/* questions already seen in this game do not come back until the unit runs out of them */
const seen = new Set<string>();
export const forgetSeen = () => seen.clear();
function draw<T>(items: T[], n: number, key: (t: T) => string): T[] {
  const mix = shuffle(items);
  const out = [...mix.filter((x) => !seen.has(key(x))), ...mix.filter((x) => seen.has(key(x)))].slice(0, n);
  out.forEach((x) => seen.add(key(x)));
  return out;
}

const easy = (level: string) => level === "A1" || level === "A2";
const makers: Record<Format, (u: UnitPack, level: string) => Round[]> = {
  fix: (u) => draw(u.f, 2, (x) => x[1]).map(([l, wrong, right, why]) => {
    const [i, x, y] = diff(wrong, right), W = words(wrong), R = words(right);
    /* a missing word: tapping either neighbour counts, and the correction shows both sides */
    const seg = R.slice(i, y);
    const extra = W.slice(i, x).filter((w) => !seg.some((r) => bare(r) === bare(w)));
    return { k: "fix", l, words: W, from: i, to: x, right: seg, tail: W.slice(x).join(" "), tiles: mixed([...seg, ...extra]), full: right, why };
  }),
  build: (u, lv) => draw(u.s.filter(([, s]) => { const n = words(s).length; return n >= 4 && n <= (easy(lv) ? 8 : 11); }), 2, (x) => x[1]).map(([l, s]) => ({ k: "build", l, words: words(s), tiles: mixed(words(s)) })),
  judge: (u) => {
    const nBad = 2 + randInt(2);
    const bad = draw(u.f, nBad, (x) => x[1]).map(([l, wrong, right, why]): Round => ({ k: "judge", l, text: wrong, ok: false, right, why }));
    const good = draw(u.s, 5 - bad.length, (x) => x[1]).map(([l, s]): Round => ({ k: "judge", l, text: s, ok: true, right: s, why: "" }));
    return bad.length ? shuffle([...bad, ...good]) : [];
  },
  dialogue: (u) => draw(u.d, 1, (x) => x[1].join()).map(([l, lines]) => ({ k: "dialogue", l, lines: lines.map((x) => { const i = x.indexOf("|"); return { sp: x.slice(0, i), line: x.slice(i + 1) }; }) })),
  match: (u) => { const p = draw(u.v, 4, (x) => "m" + x[0]); return p.length === 4 ? [{ k: "match", l: VOCAB, pairs: p.map(([term, def]) => ({ term, def })) }] : []; },
  gap: (u) => {
    const p = draw(u.v.filter((x) => x[2]), 3, (x) => "g" + x[0]);
    if (p.length < 3) return [];
    const extra = shuffle(u.v.filter((x) => !p.includes(x))).slice(0, 1).map((x) => x[0]);
    return [{ k: "gap", l: VOCAB, items: p.map(([term, , g]) => { const [before, after] = g.split("___"); return { before, after, term }; }), bank: shuffle([...p.map((x) => x[0]), ...extra]) }];
  },
  spell: (u) => { const p = draw(u.v.filter((x) => /^[a-z]{4,10}$/.test(x[0])), 2, (x) => "s" + x[0]); return p.length === 2 ? p.map(([term, def]) => ({ k: "spell", l: VOCAB, term, def, letters: mixed([...term]) })) : []; },
  listen: (u, lv) => draw(u.s.filter(([, s]) => { const n = words(s).length; return n >= 4 && n <= (easy(lv) ? 7 : 9); }), 2, (x) => x[1]).map(([l, s]) => {
    const w = words(s), other = shuffle(u.s.flatMap((x) => words(x[1]))).filter((x) => bare(x).length > 1 && !w.some((y) => bare(y) === bare(x)))[0];
    return { k: "listen", l, text: s, words: w, tiles: mixed(other ? [...w, bare(other)] : w) };
  }),
  exam: (u) => draw(u.q, 3, (x) => x[0]).map(([q, options, a, why]) => ({ k: "exam", l: TEST, q, options: shuffle(options), answer: options[a], why }))
};

/* the mission for a station: the format it asks for, or the closest one this unit has material for */
export function makeChallenge(ref: string, format: Format): Challenge | null {
  const u = unitPack(ref), info = unitInfo(ref);
  if (!u || !info) return null;
  const alt: Format[] = [format, ...shuffle<Format>(["build", "gap", "match", "listen"]), "exam"];
  for (const f of alt) {
    const rounds = makers[f](u, info.level);
    if (rounds.length) return { format: f, ref, title: info.title, level: info.level, rounds };
  }
  return null;
}
export const randomFormat = () => pick(Object.keys(FORMATS) as Format[]);
