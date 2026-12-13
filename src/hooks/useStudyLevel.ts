import { useState } from 'react';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { useStudy } from '@/store/study';

/** The level the study tools open on: last one picked, else the placement result, else A1. */
const LEVEL_KEY = 'ecyr:study-level';

export function useStudyLevel(): [CefrLevel, (l: CefrLevel) => void] {
  const placed = useStudy((s) => s.placement?.level);
  const [level, setLevel] = useState<CefrLevel>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LEVEL_KEY) : null;
    return (CEFR_LEVELS as readonly string[]).includes(saved ?? '') ? (saved as CefrLevel) : placed ?? 'A1';
  });
  return [
    level,
    (l) => {
      setLevel(l);
      try {
        localStorage.setItem(LEVEL_KEY, l);
      } catch {
        /* private mode */
      }
    },
  ];
}

