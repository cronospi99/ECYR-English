/* Clue hunt packs: data only. The engine (src/features/cluehunt) is generic; an event is a JSON pack. */
/** `fr` is optional: packs with lang ["en"] only carry English. */
export interface Bi { en: string; fr?: string }
export type CardKind = 'clue' | 'question' | 'riddle' | 'mc' | 'tf';
export type ThemeId = 'diwali' | 'short-circuit' | 'cellphone-case';
export type CardSource = 'template' | 'planner' | 'canva' | 'draft';
export type CheckpointIcon = 'diya' | 'rangoli' | 'fireworks' | 'lotus' | 'lantern' | 'sweets' | 'rama' | 'lakshmi'
  | 'node-led' | 'spark' | 'zigzag-arc' | 'pcb-trace' | 'chip-IC' | 'screw' | 'smoke-puff' | 'switch'
  | 'chat-bubble' | 'check-single' | 'check-double' | 'phone-frame' | 'notification-banner' | 'heart-broken' | 'heart-full' | 'screenshot-corners' | 'typing-dots' | 'lock-screen'
  | (string & {});

export interface HuntCard {
  id: string;
  label: Bi;
  /** Shown until the card is solved (the full label may give the answer away). */
  shortLabel?: Bi;
  kind: CardKind;
  prompt: Bi;
  /** Optional for mc/tf (derived from options/correct). */
  answer?: Bi;
  /** kind 'mc': exactly 4 options (plain strings) and the index of the right one. */
  options?: string[];
  /** kind 'mc': 0-3; kind 'tf': boolean. One attempt only. */
  correct?: number | boolean;
  /** Regex sources tested on the normalized (and fuzzy-corrected) answer (not used by mc/tf). */
  accept?: string[];
  reject?: string[];
  /** If no accept matches and one of these does (e.g. Spanish answers): not a wrong attempt, ask for EN/FR. */
  nudge?: string[];
  /** Words (>= 5 letters) a student may misspell by one letter. */
  fuzzy?: string[];
  hint?: Bi;
  funFact: Bi;
  source: CardSource;
  enabled: boolean;
  needsConfirmation: boolean;
}

export interface HuntCheckpoint {
  id: string;
  /** Word printed on the hidden poster (UPPERCASE). */
  code: string;
  title: Bi;
  blurb: Bi;
  icon: CheckpointIcon;
  /** Literal text of that part of the story; shown on the phones once the checkpoint is open. */
  passage?: Bi;
  cards: HuntCard[];
}

export interface SupportLink { label: Bi; url: string; kind: string; teacherOnly: boolean }

export interface HuntPack {
  id: string;
  version: number;
  level?: string;
  lang?: string[];
  theme?: ThemeId;
  title: Bi;
  subtitle: Bi;
  scoring: { correct: number; hintCost: number; minPerCard: number };
  checkpoints: HuntCheckpoint[];
  supportLinks: SupportLink[];
  pending: string[];
}

/** Progress of one team (or one device in local mode). */
export interface TeamProg {
  /** Checkpoint ids opened with their code word. */
  unlocked: string[];
  /** cardId -> points won, hint used, ms since the start. */
  solved: Record<string, { pts: number; hint: boolean; t: number; /** mc/tf answered wrong: closed with 0 points */ miss?: boolean }>;
  /** Cards where the hint was used (even unsolved). */
  hints: string[];
  tries: number;
}

export interface HuntOpts { codes: boolean; drafts: boolean; /** Show each checkpoint's passage on the phones (default on). */ showText?: boolean }
