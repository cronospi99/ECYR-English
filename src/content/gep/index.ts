/**
 * GEP English Exams practice (Global Language Training): two full practice
 * tests per level A1–C1 (Examen 1 and Examen 2), loaded lazily, and the
 * result bands. Examen 1 keeps its original files, routes and progress refs;
 * Examen 2 lives in <level>-2.json, opens with ?test=2 and has its own refs
 * (gep:b1:t2:listening).
 */
import type { GepLevel, GepTest } from './types';

export * from './types';

/** Practice tests per level: Examen 1 and Examen 2. */
export type GepTestNo = 1 | 2;
export const GEP_TESTS: GepTestNo[] = [1, 2];

const LOADERS: Record<GepTestNo, Record<GepLevel, () => Promise<{ default: unknown }>>> = {
  1: {
    A1: () => import('./a1.json'),
    A2: () => import('./a2.json'),
    B1: () => import('./b1.json'),
    B2: () => import('./b2.json'),
    C1: () => import('./c1.json'),
  },
  2: {
    A1: () => import('./a1-2.json'),
    A2: () => import('./a2-2.json'),
    B1: () => import('./b1-2.json'),
    B2: () => import('./b2-2.json'),
    C1: () => import('./c1-2.json'),
  },
};

export const loadGep = (l: GepLevel, n: GepTestNo = 1) => LOADERS[n][l]().then((m) => m.default as GepTest);

/** "2" → 2; anything else (missing, "1", junk) → 1, so old links keep opening Examen 1. */
export const parseGepTest = (s: string | null | undefined): GepTestNo => (s === '2' ? 2 : 1);

export const isGepLevel = (s: string | undefined): s is GepLevel => !!s && ['A1', 'A2', 'B1', 'B2', 'C1'].includes(s.toUpperCase());

export type GepSection = 'listening' | 'reading' | 'language' | 'writing' | 'speaking';

export const GEP_SECTIONS: { id: GepSection; title: string; es: string; icon: string; color: string; minutes: number; items: string; standard: boolean }[] = [
  { id: 'listening', title: 'Listening', es: 'Comprensión auditiva', icon: '🎧', color: 'var(--purple)', minutes: 30, items: '25 preguntas', standard: true },
  { id: 'reading', title: 'Reading', es: 'Comprensión de lectura', icon: '📖', color: 'var(--blue)', minutes: 35, items: '25 preguntas', standard: true },
  { id: 'language', title: 'Language Use', es: 'Gramática y vocabulario', icon: '🧩', color: 'var(--indigo)', minutes: 35, items: '50 preguntas', standard: true },
  { id: 'writing', title: 'Writing', es: 'Producción escrita', icon: '✍️', color: 'var(--orange)', minutes: 40, items: '2 tareas', standard: false },
  { id: 'speaking', title: 'Speaking', es: 'Producción oral', icon: '🎙️', color: 'var(--pink)', minutes: 12, items: '3 partes', standard: false },
];

export const gepSection = (id: string) => GEP_SECTIONS.find((s) => s.id === id);

export const GEP_BANDS: { min: number; label: string; es: string; color: string }[] = [
  { min: 90, label: 'Distinction', es: 'Distinción', color: 'var(--green)' },
  { min: 80, label: 'Merit', es: 'Mérito', color: 'var(--teal)' },
  { min: 70, label: 'Pass', es: 'Aprobado', color: 'var(--blue)' },
  { min: 0, label: 'Below level', es: 'No alcanza el nivel', color: 'var(--orange)' },
];

export const gepBand = (score: number) => GEP_BANDS.find((b) => score >= b.min)!;

/** Progress ref: Examen 1 keeps "gep:b1:listening"; Examen 2 is "gep:b1:t2:listening". */
export const gepRef = (level: GepLevel, part: string, n: GepTestNo = 1) => `gep:${level.toLowerCase()}:${n === 1 ? '' : `t${n}:`}${part}`;

/** App path for a level (and part) of one practice test: /gep/b1/exam, /gep/b1/exam?test=2. */
export const gepPath = (level: GepLevel, n: GepTestNo = 1, part?: string) => `/gep/${level.toLowerCase()}${part ? `/${part}` : ''}${n === 1 ? '' : `?test=${n}`}`;

/** "GEP B1 · Examen 2": how attempts are titled in the history, so Examen 1 and 2 read apart. */
export const gepName = (level: GepLevel, n: GepTestNo = 1) => `GEP ${level} · Examen ${n}`;

