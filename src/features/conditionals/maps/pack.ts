/* Everything a map brings to the game, in one object: its rules, its sentences and its names.
   session.ts, the console and the menus read this and never ask which map it is. */
import type { Tx } from '@/lib/gameLang';
import type { ActionCue } from '../feedback';
import type { Counts, DifficultyId, Kind, MapDef, RiverWorld, Rules, State, TripKind, World } from '../rules';
import type { ActionText, Cause, Gap, Line, TripSituation, WhatIf } from '../sentences';
import type { LiftWorld } from './lift';

/** The maps of Conditions and the types of each. */
export interface Worlds { river: RiverWorld; lift: LiftWorld }
export type MapId = keyof Worlds;
/** The board as the texts need to see it. */
export interface Scene<W extends World> { state: State<W>; rules: Rules<W>; difficulty: DifficultyId }
export interface Law<W extends World> extends Gap { id: W['law']; button: Tx; note?: Tx }
/** What the scene is told when something happens (view.ts adds who and when). */
export type Sign = { type: 'splash' } | { type: 'spark' } | { type: 'nobody' } | { type: 'law'; law: string } | { type: 'refused'; kind: string };

/** What the crossing tells the player before the button is pressed: nobody on, somebody missing, or good to go. */
export interface Boarding { state: 'empty' | 'warn' | 'ready'; say: Tx }
export type Rider = { k: Kind; name: string };

export interface MapPack<W extends World> {
  id: MapId;
  /** Closed maps are announced and cannot be played. */
  enabled: boolean;
  title: Line;
  def: MapDef<W>;

  /* ---------- to read ---------- */
  intro: { story: readonly Line[]; goal: Line; rules(d: DifficultyId): readonly Line[] };
  help: readonly Line[];
  glossary: Readonly<Record<string, Line>>;
  /** Other forms of the words of the glossary: "drifted" -> "drift". */
  forms: Readonly<Record<string, string>>;
  /** Names of the pieces, by the name the scene gives them. */
  parts: Readonly<Record<W['piece'], Line>>;
  /** Role and skill of one person and of two: "lamp · rows", "lamp · row". */
  crew: Readonly<Record<Kind, { one: Tx; two: Tx }>>;
  /** Words of the console that depend on the vehicle. */
  ui: Readonly<Record<'board' | 'ready' | 'whoGoes' | 'whoReturns' | 'done' | 'trip' | 'go' | 'return' | 'here' | 'experiment', Tx>>;

  /* ---------- boarding ---------- */
  /** The short instruction under "Who crosses?". It never says whom it is best to take. */
  boarding(v: Scene<W>, riders: readonly Rider[]): Boarding;
  /** Can this group take the vehicle over by itself? (the ones that light up when nobody is on). */
  drives(v: Scene<W>, k: Kind): boolean;
  /** Where somebody is who is not on the side of the vehicle. */
  elsewhere(raftSide: 0 | 1): Tx;

  /* ---------- actions ---------- */
  actions: Readonly<Record<W['action'], ActionText>>;
  /** Pieces that light up with each action; the first is the one to touch. */
  lights: Readonly<Record<W['action'] | 'board', readonly W['piece'][]>>;
  /** Does touching this piece choose this action? */
  touches(option: W['action'] | 'board', piece: W['piece']): boolean;
  cues: Readonly<Record<W['action'], ActionCue>>;
  /** The set of sentences for what this action does now. */
  outcome(v: Scene<W>, id: W['action'], outcome: string): string;
  /** Said under the sentence once it is done. */
  after(id: W['action'], stumble?: W['stumble']): Tx | undefined;
  /** What doing it shows to the scene, and the laws it teaches. */
  effect(id: W['action'], r: { splash: boolean; outcome: string; stumble?: W['stumble'] }): { sign?: Sign; laws: readonly W['law'][] };

  /** What the music follows: the water is calm, something was swept away or spoilt, something big came down. */
  mood(s: State<W>): { calm: boolean; lost: boolean; fallen: boolean };

  /* ---------- laws ---------- */
  experiments(d: DifficultyId): readonly Law<W>[];
  sign(law: W['law']): Sign;
  law(id: W['law'], d: DifficultyId): Line;

  /* ---------- trips ---------- */
  tripPrompt(s: TripSituation, d: DifficultyId): Gap;
  tripLine(load: Counts, from: 0 | 1): Line;
  tripLaws(v: Scene<W>): readonly W['law'][];
  /** Nothing moved: what the player is told (null = nothing, the button was not ready). */
  refused(v: Scene<W>, kind: TripKind<W>, load: Counts): { message: Line; note?: Tx; sign?: Sign; law?: W['law'] } | null;
  /** It went wrong and cost a tide (null = this is not one of those). */
  mishap(kind: TripKind<W>): { stumble: W['stumble']; law: W['law']; path: Tx; sentence?: Line } | null;
  path: { leg(from: 0 | 1): Tx; finished(trips: number): Tx; recalled: Tx };
  arrived: Tx;
  /** A way of winning (rules.ways()) in words. */
  wayName(key: string, d: DifficultyId): Tx;
  stuck: Line;

  /* ---------- imagining, explaining and the end ---------- */
  whatIfs(v: Scene<W>): W['whatIf'][];
  whatIf(id: W['whatIf'], s: State<W>): WhatIf;
  whatIfFacts(v: Scene<W>, id: W['whatIf']): Tx;
  cause(k: W['stumble'], how: W['action'] | 'trip'): Cause;
  mishapText: Readonly<Record<W['stumble'], Tx>>;
  /** Which board of the history "going back in time" returns to (default: the one before the last move). */
  rewindTo?(history: readonly State<W>[], k: W['stumble']): number;
  epilogue(v: Scene<W>, h: { burnt: boolean; stumbled: boolean }): Gap[];
}
