/* Event bingo (QR): shared types + pure rules. The host is authoritative; clients only send intents. */
export type BLang = 'en' | 'fr';
/** Single list of bingo themes. A new series only needs its name here (plus CSS vars/icon/cover for its look). */
export const BTHEMES = ['british-royal', 'diwali', 'medical', 'food', 'travel', 'jobs', 'animals'] as const;
export type BTheme = (typeof BTHEMES)[number];
/** Themes with the light "picture card" look (white cards, tinted by CSS variables), like medical. */
export const LIGHT_THEMES: readonly BTheme[] = ['medical', 'food', 'travel', 'jobs', 'animals'];
/** Theme from an explicit value, else from the slug (diwali anywhere, or a slug that starts with the theme name), else royal. */
export function themeFrom(value: unknown, slug = ''): BTheme {
  if ((BTHEMES as readonly unknown[]).includes(value)) return value as BTheme;
  if (slug.includes('diwali')) return 'diwali';
  return BTHEMES.find((t) => t !== 'british-royal' && slug.startsWith(t)) ?? 'british-royal';
}
export type Bi = { en: string; fr?: string };

export interface BItem {
  id: string;
  name: Bi;
  /** Royal: "1926 – 2022". */
  years?: string;
  /** Royal: "Central figure". */
  rel?: string;
  /** Image URL (public/…); royal portraits are derived from the id. */
  img?: string;
  /** The clue shown on the big screen. */
  call: Bi;
  extra?: Bi;
}
export interface BPack {
  slug: string;
  /** Family of packs that are the same game at other levels (british-family, diwali, medical...). */
  series: string;
  title: Bi;
  subtitle?: Bi;
  level: string;
  theme: BTheme;
  langs: BLang[];
  items: BItem[];
}

export const CARD_SIZES = [6, 9, 12] as const;
export type CardSize = (typeof CARD_SIZES)[number];
export const MAX_PLAYERS = 60;
export const colsOf = (n: number) => (n === 6 ? 2 : 3);
export const rowsOf = (n: number) => Math.ceil(n / colsOf(n));

export type Phase = 'lobby' | 'live' | 'ended';
export type CallMode = 'word' | 'def';
export interface Settings { size: CardSize; auto: number; showNow: boolean; mode: CallMode }
export const DEFAULT_SETTINGS: Settings = { size: 12, auto: 0, showNow: false, mode: 'word' };
export const AUTO_CHOICES = [0, 10, 15, 20, 30] as const;
export const REVEAL_MS = 8000;

export interface PubPlayer { peer: string; name: string; online: boolean; n: number; fake: number; place: number }
export interface PubCurrent { id: string; no: number; revealed: boolean; at: number }
export interface Pub {
  pack: string; phase: Phase; set: Settings;
  current: PubCurrent | null; called: string[]; total: number;
  players: PubPlayer[]; winner: string | null; winners: { peer: string; name: string; place: number }[];
}

export function shuffle<T>(a: readonly T[], rnd: () => number = Math.random): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j]!, r[i]!]; }
  return r;
}
/** A random card of `n` distinct item ids that is not in `taken` (keys of sorted ids). */
export function makeCard(ids: readonly string[], n: number, taken: Set<string>): string[] {
  const k = Math.min(n, ids.length);
  let card: string[] = [];
  for (let tries = 0; tries < 40; tries++) {
    card = shuffle(ids).slice(0, k);
    if (!taken.has([...card].sort().join('|'))) break;
  }
  taken.add([...card].sort().join('|'));
  return card;
}
export const cleanName = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 18);

/** The host's rule for a mark: the item is on the card, was already called, and is not marked yet. */
export function canMark(card: readonly string[], marks: readonly string[], called: readonly string[], id: string): 'ok' | 'not-on-card' | 'already' | 'not-called' {
  if (!card.includes(id)) return 'not-on-card';
  if (marks.includes(id)) return 'already';
  if (!called.includes(id)) return 'not-called';
  return 'ok';
}
export const isBingo = (card: readonly string[], marks: readonly string[], called: readonly string[]) =>
  card.length > 0 && card.every((id) => marks.includes(id) && called.includes(id));

/** Player avatar colour from the name (stable). */
export function hueOf(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
