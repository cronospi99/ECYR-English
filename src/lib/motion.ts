/* Movement in the whole platform has ONE switch: "Reduce motion" in Profile (settings.reduceMotion), shown as the class
   `reduce-motion` on <html>. The computer's own setting ("Animation effects" in Windows, "Reduce motion" on a Mac or an
   iPhone) is not read on purpose: a classroom PC that has it off would show the games without their effects.
   - Code asks `lessMotion()` or `useReducedMotion()` from here (never motion/react's hook or matchMedia).
   - CSS writes `html.reduce-motion .x { … }`; Tailwind's motion-reduce: / motion-safe: follow the same class (index.css).
   - The games in an iframe (public/modules) load `_bridge/motion.js`, which copies the class from the platform.
   scripts/test-motion.mjs fails if somebody reads the system setting again. No other imports here: engines use it too. */
import { useSyncExternalStore } from 'react';

const CLASS = 'reduce-motion', EVENT = 'ecyr:motion';

/** Did this person ask for less movement in the app? */
export const lessMotion = (): boolean => typeof document !== 'undefined' && document.documentElement.classList.contains(CLASS);

/** Called by the settings store when the switch changes. */
export function setLessMotion(on: boolean) {
  document.documentElement.classList.toggle(CLASS, on);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (f: () => void) => { window.addEventListener(EVENT, f); return () => window.removeEventListener(EVENT, f); };
export const useReducedMotion = (): boolean => useSyncExternalStore(subscribe, lessMotion, () => false);
