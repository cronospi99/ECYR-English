/**
 * Guardado local de la clase mezclada (tema central): borrador, clases guardadas (máx. 30) y preferencias.
 * Claves propias (no tocan las del hilo v2): ecyr.thread.central.{draft,saved,prefs}.
 */
import type { CentralLesson, Seat } from './types';

const KEYS = { draft: 'ecyr.thread.central.draft', saved: 'ecyr.thread.central.saved', prefs: 'ecyr.thread.central.prefs' };
const MAX = 30;

const get = (k: string): unknown => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as unknown) : null;
  } catch {
    return null;
  }
};
const put = (k: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* modo privado o sin espacio */
  }
};

const isLesson = (x: unknown): x is CentralLesson => {
  const o = x as Partial<CentralLesson> | null;
  return !!o && o.version === 3 && Array.isArray(o.seats) && Array.isArray(o.scenes) && Array.isArray(o.routes) && Array.isArray(o.flow) && typeof o.themeId === 'string';
};

export const loadDraft = (): CentralLesson | null => {
  const d = get(KEYS.draft);
  return isLesson(d) ? d : null;
};
export const saveDraft = (l: CentralLesson) => put(KEYS.draft, l);
export const clearDraft = () => put(KEYS.draft, null);

export const listSaved = (): CentralLesson[] => {
  const a = get(KEYS.saved);
  return Array.isArray(a) ? a.filter(isLesson).sort((x, y) => y.updatedAt - x.updatedAt) : [];
};
export function saveLesson(l: CentralLesson): CentralLesson[] {
  const next = [{ ...l, updatedAt: Date.now() }, ...listSaved().filter((x) => x.id !== l.id)].slice(0, MAX);
  put(KEYS.saved, next);
  return next;
}
export function deleteSaved(id: string): CentralLesson[] {
  const next = listSaved().filter((x) => x.id !== id);
  put(KEYS.saved, next);
  return next;
}

export interface CentralPrefs {
  duration: number;
  seats: Seat[];
  userContext: string;
}
export const loadPrefs = (): CentralPrefs | null => {
  const p = get(KEYS.prefs) as Partial<CentralPrefs> | null;
  if (!p || typeof p.duration !== 'number' || !Array.isArray(p.seats)) return null;
  return { duration: p.duration, seats: p.seats as Seat[], userContext: typeof p.userContext === 'string' ? p.userContext : '' };
};
export const savePrefs = (p: CentralPrefs) => put(KEYS.prefs, p);
