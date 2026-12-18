/**
 * GEP English Exams practice (Global Language Training): one full practice
 * test per level A1–C1, loaded lazily, and the result bands.
 */
import type { GepLevel, GepTest } from './types';

export * from './types';

const LOADERS: Record<GepLevel, () => Promise<{ default: unknown }>> = {
  A1: () => import('./a1.json'),
  A2: () => import('./a2.json'),
  B1: () => import('./b1.json'),
  B2: () => import('./b2.json'),
  C1: () => import('./c1.json'),
};

export const loadGep = (l: GepLevel) => LOADERS[l]().then((m) => m.default as GepTest);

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

export const gepRef = (level: GepLevel, part: string) => `gep:${level.toLowerCase()}:${part}`;
