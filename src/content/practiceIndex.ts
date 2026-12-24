/**
 * The Reading and Listening lists, by level and course unit. They work from a
 * light generated index (scripts/build-practice-index.mjs) and load a text's
 * file only when the text is opened.
 */
import type { LibReading, LibTrack } from './library';
import { forgetOnFail } from './forgetOnFail';
import type { CefrLevel } from './types';

export type PracticeKind = 'reading' | 'listening';

export interface PracticeItem {
  id: string;
  title: string;
  level: CefrLevel;
  /** Genre of a reading, kind of a track. */
  type: string;
  topic: string;
  emoji: string;
  words: number;
  questions: number;
  voices?: number;
  adult?: boolean;
  unit: number;
  /** Indices in the unit's grammar list, the main one first. */
  grammar: number[];
  /** Set when no point of the unit fits: the text's own grammar (the unit is the closest in topic). */
  own?: string;
  src: 'library' | 'unit';
  file: string;
}

export interface PracticeUnit {
  title: string;
  grammar: string[];
  /** Grammar index → id of the course dialogue for that point. */
  dialogues: Record<string, string>;
}

export interface PracticeIndex {
  units: Record<string, PracticeUnit>;
  items: PracticeItem[];
}

export interface UnitTag {
  unit: string;
  grammar: number[];
  own?: string;
  /** Literal quotes from the text that show the main point. */
  ev: string[];
}

export type PracticeText = { reading: LibReading; listening: LibTrack };

export const unitKey = (x: { level: CefrLevel; unit: number }) => `${x.level}-${x.unit}`;
export const sentenceCase = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();
export const unitLink = (level: CefrLevel, unit: number) => `/learn/${level.toLowerCase()}/${unit}`;

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, forgetOnFail(cache, key, load()));
  return cache.get(key) as Promise<T>;
}

export const loadPracticeIndex = (kind: PracticeKind): Promise<PracticeIndex> =>
  once(`index-${kind}`, async () => {
    const m = kind === 'reading' ? await import('./generated/practice-index-reading.json') : await import('./generated/practice-index-listening.json');
    return m.default as unknown as PracticeIndex;
  });

const loadTags = () => once('tags', async () => (await import('./generated/unit-tags.json')).default as unknown as Record<string, UnitTag>);

type Raw = { id: string; unit?: number | string; grammar?: number[]; ev?: string[] };
type TextFile = Raw[] | Record<string, Raw[]>;
const files = import.meta.glob<{ default: unknown }>(['./generated/library-readings-*.json', './generated/library-listening-*.json', './generated/unit-readings-*.json', './generated/unit-listening-*.json']);

/** One text with its tag, loading only the file that holds it. */
export async function loadPracticeText<K extends PracticeKind>(kind: K, item: PracticeItem): Promise<{ text: PracticeText[K]; tag: UnitTag }> {
  const path = `./generated/${item.file}.json`;
  const load = files[path];
  if (!load) throw new Error(`Missing file ${item.file}`);
  const data = (await once(path, load)).default as TextFile;
  const raw = (Array.isArray(data) ? data : Object.values(data).flat()).find((x) => x.id === item.id);
  if (!raw) throw new Error(`Missing ${kind} ${item.id}`);
  // What the text says about itself wins over unit-tags.json.
  const own = raw.unit != null;
  const ev = own ? (raw.ev ?? []) : ((await loadTags())[item.id]?.ev ?? []);
  const tag: UnitTag = { unit: unitKey(item), grammar: item.grammar, own: item.own, ev };
  return { text: { level: item.level, questions: [], ...raw } as unknown as PracticeText[K], tag };
}
