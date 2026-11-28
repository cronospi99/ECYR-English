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
  /** Needs phones and a room code (QR). */
  qr: boolean;
  /** Small age notice on the cover, e.g. 16 → "+16". */
  age?: number;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export const EVENTS: EventItem[] = [
  { kind: 'bingo', slug: 'british-family', title: 'Royal Family Bingo', level: 'A2', lang: 'EN', theme: 'british-royal', cover: 'royal', route: '/bingo/british-family/host', blurb: 'Listen to the clue and find the royal on your card.', qr: true },
  { kind: 'bingo', slug: 'diwali', title: 'Diwali Bingo', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali', route: '/bingo/diwali/host', blurb: 'Words and pictures of the festival of lights.', qr: true },
  { kind: 'bingo', slug: 'diwali-classic', title: 'Diwali Bingo — classic big screen', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali-tv', route: '/hunt/diwali/bingo', blurb: 'One big screen, run by the teacher. No phones.', qr: false },
  { kind: 'hunt', slug: 'cellphone-case', title: 'The Cellphone Case', level: 'B1', lang: 'EN', theme: 'cellphone-case', cover: 'cellphone', route: '/hunt/cellphone-case', blurb: 'Read the clues and solve the case.', qr: true, age: 16 },
  { kind: 'hunt', slug: 'short-circuit', title: 'Short Circuit', level: 'B2', lang: 'EN', theme: 'short-circuit', cover: 'circuit', route: '/hunt/short-circuit', blurb: 'Follow the wires to find what went wrong.', qr: true },
  { kind: 'hunt', slug: 'diwali', title: 'Diwali Treasure & Clue Hunt', level: 'A2', lang: 'EN/FR', theme: 'diwali', cover: 'diwali', route: '/hunt/diwali', blurb: 'Teams search for the clues and light the diyas.', qr: true },
];
