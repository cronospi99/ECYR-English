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
  /** Needs phones and a room code (QR). */
  qr: boolean;
  /** Small age notice on the cover, e.g. 16 → "+16". */
  age?: number;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

const BASE: EventItem[] = [
  { kind: 'bingo', slug: 'british-family', title: 'Royal Family Bingo', level: 'A2', lang: 'EN', theme: 'british-royal', cover: 'royal', route: '/bingo/british-family/host', classicRoute: '/bingo/british-family/classic', blurb: 'Listen to the clue and find the royal on your card.', qr: true },
  { kind: 'bingo', slug: 'diwali', title: 'Diwali Bingo', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali', route: '/bingo/diwali/host', classicRoute: '/bingo/diwali/classic', blurb: 'Words and pictures of the festival of lights.', qr: true },
  { kind: 'hunt', slug: 'cellphone-case', title: 'The Cellphone Case', level: 'B1', lang: 'EN', theme: 'cellphone-case', cover: 'cellphone', route: '/hunt/cellphone-case', blurb: 'Read the clues and solve the case.', qr: true, age: 16 },
  { kind: 'hunt', slug: 'short-circuit', title: 'Short Circuit', level: 'B2', lang: 'EN', theme: 'short-circuit', cover: 'circuit', route: '/hunt/short-circuit', blurb: 'Follow the wires to find what went wrong.', qr: true },
  { kind: 'hunt', slug: 'diwali', title: 'Diwali Treasure & Clue Hunt', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali', route: '/hunt/diwali', blurb: 'Teams search for the clues and light the diyas.', qr: true },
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
export const EVENTS: EventItem[] = [...BASE.filter((e) => e.kind === 'bingo'), ...AUTO, ...BASE.filter((e) => e.kind !== 'bingo')];
