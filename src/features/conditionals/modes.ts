/* The game's modes. Conditions, Deduction and Sequence can be played; the others are announced.
   A mode brings its own game screen (loaded when chosen) and its own maps or cases. */
import type { ComponentType } from 'react';
import type { Tx } from '@/lib/gameLang';

export type ModeId = 'conditions' | 'deduction' | 'sequence' | 'balance' | 'testimony';
export interface Mode {
  id: ModeId;
  title: Tx;
  /** What it trains, and for whom. */
  topic: string;
  level: string;
  state: 'ready' | 'soon';
  /** Its maps or cases, in playing order. */
  maps: readonly string[];
  load?: () => Promise<{ default: ComponentType<{ onExit: () => void }> }>;
}

export const MODES: readonly Mode[] = [
  { id: 'conditions', title: ['Conditions', 'Condiciones'], topic: 'zero to mixed conditionals', level: 'A2–C1', state: 'ready', maps: ['river'] },
  { id: 'deduction', title: ['Deduction', 'Deducción'], topic: 'must / might / can\'t', level: 'B1–C1', state: 'ready', maps: ['crank', 'lamp', 'raft', 'oar', 'rope', 'can'], load: () => import('./modes/deduction/DeductionGame') },
  { id: 'sequence', title: ['Sequence', 'Secuencia'], topic: 'before / after / until', level: 'A2–B2', state: 'ready', maps: ['maiden', 'homecoming', 'crates', 'silent', 'high-water', 'one-breath'], load: () => import('./modes/sequence/SequenceGame') },
  { id: 'balance', title: ['Balance', 'Equilibrio'], topic: 'comparatives, too / enough', level: 'A2–B1', state: 'ready', maps: ['lead', 'straight', 'odd', 'shelves', 'law', 'arm'], load: () => import('./modes/balance/BalanceGame') },
  { id: 'testimony', title: ['Testimony', 'Testimonios'], topic: 'reported speech', level: 'B1–B2', state: 'ready', maps: ['bell', 'cake', 'key', 'valve', 'compass', 'watch'], load: () => import('./modes/testimony/TestimonyGame') },
];
