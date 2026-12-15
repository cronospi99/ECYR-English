/* Catalog of the "Bingo & Clue Hunt" menu (/events). Covers are drawn in code (features/events/menu/covers.tsx). */
export type EventKind = 'bingo' | 'hunt';
import { themeFrom, type BTheme } from '@/lib/eventBingo/types';

export type EventTheme = BTheme | 'cellphone-case' | 'short-circuit';
export type EventCover = 'royal' | 'diwali' | 'diwali-tv' | 'cellphone' | 'circuit' | Exclude<BTheme, 'british-royal' | 'diwali'>;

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
  versions?: { level: EventItem['level']; id: string; route: string; /** Bingo versions: the Classic big screen of this level */ classicRoute?: string }[];
  /** Needs phones and a room code (QR). */
  qr: boolean;
  /** Small age notice on the cover, e.g. 16 → "+16". */
  age?: number;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

/* Bingo: every src/content/event-bingo/<series>-<level>.json (or <series>.json = the A2 version), grouped by `series`.
   One card per series with the level versions A1→C2; each version opens its own host (QR) and Classic big screen. */
const packs = import.meta.glob('/src/content/event-bingo/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
const tx = (v: unknown) => (typeof v === 'string' ? v : String((v as { en?: string } | undefined)?.en ?? ''));
const LEVEL_SUFFIX = /-(a1|a2|b1|b2|c1|c2)$/;
const SERIES: Record<string, Partial<EventItem>> = {
  'british-family': { title: 'Royal Family Bingo', theme: 'british-royal', cover: 'royal', blurb: 'Listen to the clue and find the royal on your card.' },
  diwali: { title: 'Diwali Bingo', theme: 'diwali', cover: 'diwali', blurb: 'Words and pictures of the festival of lights.' },
  medical: { title: 'Medical Bingo', theme: 'medical', cover: 'medical', blurb: 'Health words: listen to the clue and find the picture on your card.' },
  food: { title: 'Food & Cooking Bingo', theme: 'food', cover: 'food', blurb: 'Food words and cooking: listen to the clue and find it on your card.' },
  travel: { title: 'Travel & Airport Bingo', theme: 'travel', cover: 'travel', blurb: 'Airports, trips and getting around: listen to the clue and find the picture on your card.' },
  jobs: { title: 'Jobs & Work Bingo', theme: 'jobs', cover: 'jobs', blurb: 'Jobs and the workplace: listen to the clue and find the picture on your card.' },
  animals: { title: 'Animals & Nature Bingo', theme: 'animals', cover: 'animals', blurb: 'Animals and nature: listen to the clue and find the picture on your card.' },
};
const series = new Map<string, EventItem>();
for (const [path, raw] of Object.entries(packs)) {
  const slug = path.replace(/^.*\//, '').replace(/\.json$/, '');
  const id = typeof raw.series === 'string' && raw.series ? raw.series : slug.replace(LEVEL_SUFFIX, '');
  const lv = String(raw.level ?? slug.match(LEVEL_SUFFIX)?.[1]?.toUpperCase() ?? 'A2').toUpperCase() as EventItem['level'];
  const langs = ([] as unknown[]).concat(raw.lang ?? raw.langs ?? 'en').map((l) => String(l).toUpperCase()).join('/') || 'EN';
  const def = SERIES[id] ?? {};
  const theme = (def.theme ?? themeFrom(raw.theme, slug)) as EventTheme;
  let ev = series.get(id);
  if (!ev) {
    ev = { kind: 'bingo', slug: id, title: def.title ?? (tx(raw.title) || id), level: lv, lang: langs, theme, cover: def.cover ?? (theme === 'british-royal' ? 'royal' : theme as EventCover),
      route: `/bingo/${slug}/host`, classicRoute: `/bingo/${slug}/classic`, blurb: def.blurb ?? (tx(raw.subtitle).split('.')[0] ?? ''), qr: true, versions: [] };
    series.set(id, ev);
  }
  if ((LEVELS as readonly string[]).includes(lv)) ev.versions!.push({ level: lv, id: slug, route: `/bingo/${slug}/host`, classicRoute: `/bingo/${slug}/classic` });
  if (langs.includes('FR')) ev.lang = langs;
}
for (const ev of series.values()) {
  ev.versions!.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  const v0 = ev.versions![0];
  if (v0) { ev.level = v0.level; ev.route = v0.route; ev.classicRoute = v0.classicRoute; }
}
const BINGOS: EventItem[] = [...series.values()];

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
