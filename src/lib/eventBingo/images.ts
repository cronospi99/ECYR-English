/* Pictures of the bingo packs: which royal portraits exist, and preloading so no card shows up empty. */
import type { BPack } from './types';

/** Illustrated portraits cut from three 3x3 sheets (scripts/crop-royal-sheets.py) and the 4x3 sheet
 *  (scripts/crop-royal-extra.py). Anyone else, or a picture that fails to load, gets a drawn cameo. */
export const ROYAL_PHOTOS: ReadonlySet<string> = new Set([
  'andrew', 'anne', 'beatrice', 'catherine', 'charles-iii', 'diana', 'edward-viii', 'edward', 'elizabeth-ii', 'eugenie',
  'george-vi', 'harry', 'james', 'louise', 'margaret', 'mark-phillips', 'meghan', 'peter', 'philip', 'queen-mother',
  'sarah', 'sophie', 'wallis-simpson', 'william', 'zara',
  'albert', 'camilla', 'elizabeth-i', 'george-v', 'henry-viii', 'prince-george', 'prince-louis', 'princess-charlotte',
  'queen-mary', 'timothy-laurence', 'victoria',
]);
export const royalPhoto = (id: string) => `/modules/events/royal/${id}.webp`;
export const hasRoyalPhoto = (id: string) => ROYAL_PHOTOS.has(id);

/** Every picture a pack shows on its cards. */
export function packImages(pack: BPack): string[] {
  const urls = pack.items.map((it) => (pack.theme === 'british-royal' ? (hasRoyalPhoto(it.id) ? royalPhoto(it.id) : undefined) : it.img));
  return [...new Set(urls.filter((u): u is string => !!u))];
}

const loaded = new Map<string, Promise<void>>();
function loadOne(url: string): Promise<void> {
  let p = loaded.get(url);
  if (!p) {
    p = new Promise<void>((res) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => undefined).finally(() => res()); };
      im.onerror = () => { loaded.delete(url); res(); };
      im.src = url;
    });
    loaded.set(url, p);
  }
  return p;
}
/** Loads (and decodes) all of a pack's pictures; resolves when done or after `maxMs`, whichever comes first. */
export function preloadPackImages(pack: BPack, maxMs = 6000): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const all = Promise.all(packImages(pack).map(loadOne)).then(() => undefined);
  return Promise.race([all, new Promise<void>((r) => setTimeout(r, maxMs))]);
}
