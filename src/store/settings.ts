import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersonaId } from '@/lib/tts/voices';

export type ThemePref = 'system' | 'light' | 'dark';
/**
 * "auto": natural neural voices for sentences, the device's voice for single words;
 * "natural": natural voices for everything; "device": the device's voices only.
 * Natural voices fall back to the device by themselves.
 */
export type VoiceEngine = 'auto' | 'natural' | 'device';
/** Text size for the app's screens (games and drawing boards keep their own size). */
export type TextSize = 'normal' | 'large' | 'xl';

interface SettingsState {
  theme: ThemePref;
  spanishHints: boolean;
  /** "auto": Spanish lesson help shrinks with the level (from the middle of B1); "always": full help everywhere. */
  esHelp: 'auto' | 'always';
  accent: 'en-US' | 'en-GB';
  speechRate: number;
  voiceEngine: VoiceEngine;
  /** The learner's natural voice; null = the default for `accent` (Ava / Sonia). */
  voicePersona: PersonaId | null;
  name: string;
  /** Teacher free-practice mode: nothing is recorded (XP, activity, games). */
  practiceSandbox: boolean;
  /** Opt-in: calmer screens (no slides, bounces or confetti). Off by default: the app always animates. */
  reduceMotion: boolean;
  textSize: TextSize;
  /** Favorite games shown in the Games bar (max 4). null = never customised (English Run and Racers). */
  favoriteGames: string[] | null;
  /** Darker secondary text and separators. */
  moreContrast: boolean;
  setTheme: (t: ThemePref) => void;
  set: (p: Partial<Omit<SettingsState, 'set' | 'setTheme'>>) => void;
}

export function applyTheme(t: ThemePref) {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  try {
    localStorage.setItem('ecyr:theme', t);
  } catch {
    /* storage unavailable */
  }
}

/** Reflects the accessibility settings as classes on <html> (styles live in index.css). */
export function applyAccessibility(s: Pick<SettingsState, 'reduceMotion' | 'moreContrast'>) {
  const html = document.documentElement;
  html.classList.toggle('reduce-motion', s.reduceMotion);
  html.classList.toggle('more-contrast', s.moreContrast);
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      spanishHints: true,
      esHelp: 'auto',
      accent: 'en-US',
      speechRate: 0.95,
      voiceEngine: 'auto',
      voicePersona: null,
      name: '',
      practiceSandbox: false,
      reduceMotion: false,
      textSize: 'normal',
      favoriteGames: null,
      moreContrast: false,
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      set: (p) => set(p),
    }),
    {
      name: 'ecyr:settings',
      version: 1,
      // v0 "natural" meant the old Gemini voices; the new default is "auto".
      migrate: (old, version) => {
        const s = (old ?? {}) as Partial<SettingsState>;
        if (version < 1 && (s.voiceEngine as string) === 'natural') s.voiceEngine = 'auto';
        return s as SettingsState;
      },
    },
  ),
);
