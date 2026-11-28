/* Catalog of the "Bingo & Clue Hunt" menu (/events). Covers are drawn in code (features/events/menu/covers.tsx). */
export type EventKind = 'bingo' | 'hunt';
export type EventTheme = 'british-royal' | 'diwali' | 'cellphone-case' | 'short-circuit';
export type EventCover = 'royal' | 'diwali' | 'diwali-tv' | 'cellphone' | 'circuit';

export interface EventItem {
  kind: EventKind;
  slug: string;
  title: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  lang: string;
  theme: EventTheme;
  cover: EventCover;
  /** Where "Play" goes (the teacher's host screen / hub). */
  route: string;
  blurb: string;
  /** Bingo only: the "Classic big screen" host layout (same live engine as `route`). */
  classicRoute?: string;
  /** Clue hunts: one card per story; the versions by level (A1→C2), each opening /hunt/<id>. */
  versions?: { level: EventItem['level']; id: string; route: string }[];
  /** Needs phones and a room code (QR). */
  qr: boolean;
  /** Small age notice on the cover, e.g. 16 → "+16". */
  age?: number;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

const BASE: EventItem[] = [
  { kind: 'bingo', slug: 'british-family', title: 'Royal Family Bingo', level: 'A2', lang: 'EN', theme: 'british-royal', cover: 'royal', route: '/bingo/british-family/host', classicRoute: '/bingo/british-family/classic', blurb: 'Listen to the clue and find the royal on your card.', qr: true },
  { kind: 'bingo', slug: 'diwali', title: 'Diwali Bingo', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali', route: '/bingo/diwali/host', classicRoute: '/bingo/diwali/classic', blurb: 'Words and pictures of the festival of lights.', qr: true },
];

/* Every pack JSON in src/content/event-bingo that is not listed above shows up automatically, with both host modes. */
const packs = import.meta.glob('/src/content/event-bingo/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
const known = new Set(BASE.filter((e) => e.kind === 'bingo').map((e) => e.slug));
const tx = (v: unknown) => (typeof v === 'string' ? v : String((v as { en?: string } | undefined)?.en ?? ''));
const AUTO: EventItem[] = Object.entries(packs).flatMap(([path, raw]) => {
  const slug = path.replace(/^.*\//, '').replace(/\.json$/, '');
  if (known.has(slug)) return [];
  const diwali = raw.theme === 'diwali' || (!raw.theme && slug.includes('diwali'));
  const langs = ([] as unknown[]).concat(raw.lang ?? raw.langs ?? 'en').map((l) => String(l).toUpperCase()).join('/');
  const lv = String(raw.level ?? 'A2');
  return [{
    kind: 'bingo', slug, title: tx(raw.title) || slug, level: (LEVELS as readonly string[]).includes(lv) ? lv : 'A2', lang: langs || 'EN',
    theme: diwali ? 'diwali' : 'british-royal', cover: diwali ? 'diwali' : 'royal', route: `/bingo/${slug}/host`, classicRoute: `/bingo/${slug}/classic`,
    blurb: tx(raw.subtitle).split('.')[0] ?? '', qr: true,
  } as EventItem];
});
const BINGOS: EventItem[] = [...BASE.filter((e) => e.kind === 'bingo'), ...AUTO];

/* Clue hunts: every src/content/clue-hunts/<id>.json (not *.cases.json), grouped by `theme` = story. One card per story. */
const hunts = import.meta.glob(['/src/content/clue-hunts/*.json', '!/src/content/clue-hunts/*.cases.json'], { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
const STORY: Record<string, Partial<EventItem>> = {
  'cellphone-case': { title: 'The Cellphone Case', cover: 'cellphone', blurb: 'Read the clues and solve the case.', age: 16 },
  'short-circuit': { title: 'Short Circuit', cover: 'circuit', blurb: 'Follow the wires to find what went wrong.' },
  diwali: { title: 'Diwali Treasure & Clue Hunt', cover: 'diwali', blurb: 'Teams search for the clues and light the diyas.' },
};
const stories = new Map<string, EventItem>();
for (const [path, raw] of Object.entries(hunts)) {
  const id = path.replace(/^.*\//, '').replace(/\.json$/, '');
  const theme = String(raw.theme ?? id);
  const lv = String(raw.level ?? 'A2') as EventItem['level'];
  const langs = ([] as unknown[]).concat(raw.lang ?? raw.langs ?? 'en').map((l) => String(l).toUpperCase()).join('/') || 'EN';
  let ev = stories.get(theme);
  if (!ev) {
    const st = STORY[theme] ?? {};
    ev = { kind: 'hunt', slug: theme, title: st.title ?? tx(raw.title) ?? theme, level: lv, lang: langs, theme: theme as EventTheme, cover: st.cover ?? 'cellphone',
      route: `/hunt/${id}`, blurb: st.blurb ?? tx(raw.subtitle).split('.')[0] ?? '', qr: true, age: st.age, versions: [] };
    stories.set(theme, ev);
  }
  if ((LEVELS as readonly string[]).includes(lv)) ev.versions!.push({ level: lv, id, route: `/hunt/${id}` });
  if (langs.includes('FR')) ev.lang = langs;
}
for (const ev of stories.values()) {
  ev.versions!.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  ev.level = ev.versions![0]?.level ?? ev.level; ev.route = ev.versions![0]?.route ?? ev.route;
}
export const EVENTS: EventItem[] = [...BINGOS, ...stories.values()];
