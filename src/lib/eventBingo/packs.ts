/* Registry of bingo packs: every src/content/event-bingo/<slug>.json (normalised, tolerant of both shapes). */
import type { BItem, BLang, BPack, BTheme, Bi } from './types';
import { preloadPackImages } from './images';

const loaders = import.meta.glob('/src/content/event-bingo/*.json', { import: 'default' });
const cache = new Map<string, Promise<BPack | null>>();

const bi = (v: unknown): Bi => {
  if (typeof v === 'string') return { en: v };
  const o = (v ?? {}) as Record<string, unknown>;
  return { en: String(o.en ?? ''), ...(o.fr ? { fr: String(o.fr) } : {}) };
};
function imgUrl(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v) return undefined;
  if (v.startsWith('/') || v.startsWith('http')) return v;
  return `/modules/diwali/img/${v.replace(/\.webp$/, '')}.webp`; // bare names are Diwali pictures; other packs give a full /path
}

export function normalizePack(slug: string, raw: unknown): BPack | null {
  const r = raw as Record<string, unknown> | unknown[] | null;
  if (!r) return null;
  const list = (Array.isArray(r) ? r : (r.items as unknown[])) ?? [];
  const head = (Array.isArray(r) ? {} : r) as Record<string, unknown>;
  const items: BItem[] = list.map((x) => {
    const o = x as Record<string, unknown>;
    return {
      id: String(o.id), name: bi(o.name), years: o.years ? String(o.years) : undefined, rel: o.rel ? String(o.rel) : undefined,
      img: imgUrl(o.img), call: bi(o.call), extra: o.extra ? bi(o.extra) : undefined,
    };
  }).filter((i) => i.id && i.id !== 'undefined');
  const theme: BTheme = head.theme === 'diwali' || head.theme === 'medical' || head.theme === 'british-royal' ? head.theme
    : slug.includes('diwali') ? 'diwali' : slug.startsWith('medical') ? 'medical' : 'british-royal';
  const series = typeof head.series === 'string' && head.series ? head.series : slug.replace(/-(a1|a2|b1|b2|c1|c2)$/, '');
  const langs = (Array.isArray(head.langs) ? head.langs : head.lang ? String(head.lang).split(/[+,\s]+/) : items.some((i) => i.name.fr) ? ['en', 'fr'] : ['en']).filter((l) => l === 'en' || l === 'fr') as BLang[];
  return { slug, series, title: bi(head.title ?? head.name ?? slug), subtitle: head.subtitle ? bi(head.subtitle) : undefined, level: String(head.level ?? 'A2'), theme, langs: langs.length ? langs : ['en'], items };
}

export const bingoSlugs = (): string[] => Object.keys(loaders).map((k) => k.replace(/^.*\//, '').replace(/\.json$/, '')).sort();
export function loadBingoPack(slug: string): Promise<BPack | null> {
  const key = Object.keys(loaders).find((k) => k.endsWith(`/${slug}.json`));
  if (!key) return Promise.resolve(null);
  let p = cache.get(slug);
  // The pack resolves once its pictures are loaded (or after a few seconds), so no card appears without its picture.
  if (!p) { p = (loaders[key] as () => Promise<unknown>)().then((raw) => normalizePack(slug, raw)).then(async (pk) => { if (pk) await preloadPackImages(pk); return pk; }); cache.set(slug, p); }
  return p;
}
