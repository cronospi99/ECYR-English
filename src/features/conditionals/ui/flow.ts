/* Which screen is up and which panels are on top of it. A pure state machine,
   apart from the rules of the game (session.ts): screens never guess. */
import type { MapId } from '../maps';
import type { DifficultyId } from '../rules';

export type Screen = 'title' | 'levels' | 'opening' | 'game' | 'victory';
export type Overlay = 'pause' | 'settings' | 'notebook' | 'confirm';
/** Without `mapId`, the river. */
export interface Target { mapId?: MapId; difficulty: DifficultyId; variant: number; quick: boolean }
export type Confirm = 'restart' | 'levels';

export interface Flow {
  screen: Screen;
  /** Panels, the one on top last. Esc closes it. */
  overlays: Overlay[];
  /** What is being played. */
  target: Target | null;
  confirm: Confirm | null;
  /** Grows every time a new play-through has to be dealt. */
  run: number;
  /** Hard chosen on the level screen: its three cases are shown. */
  cases: boolean;
}

export type FlowEvent =
  | { type: 'play' }
  /** The Play button: straight through the hatch. */
  | { type: 'start'; target: Target }
  | { type: 'hard' }
  | { type: 'choose'; target: Target }
  | { type: 'doorDone' }
  | { type: 'pause' }
  | { type: 'open'; overlay: 'settings' | 'notebook' }
  | { type: 'close' }
  | { type: 'escape' }
  /** The window lost the focus or the tab was hidden. */
  | { type: 'blur' }
  | { type: 'restart'; progress: boolean }
  | { type: 'leave'; progress: boolean }
  | { type: 'confirm' }
  | { type: 'win' }
  /** From the victory screen: play again, or the next level, without the door. */
  | { type: 'again'; target: Target }
  | { type: 'exitVictory' };

export const initialFlow: Flow = { screen: 'title', overlays: [], target: null, confirm: null, run: 0, cases: false };

export const top = (f: Flow): Overlay | null => f.overlays[f.overlays.length - 1] ?? null;
/** Time, sound bed and particles stop while this is true. */
export const isPaused = (f: Flow) => f.screen === 'game' && f.overlays.length > 0;

const push = (f: Flow, o: Overlay): Flow => (f.overlays.includes(o) ? f : { ...f, overlays: [...f.overlays, o] });
const pop = (f: Flow): Flow => ({ ...f, overlays: f.overlays.slice(0, -1), confirm: top(f) === 'confirm' ? null : f.confirm });
const restarted = (f: Flow): Flow => ({ ...f, screen: 'game', overlays: [], confirm: null, run: f.run + 1 });
const left = (f: Flow): Flow => ({ ...f, screen: 'levels', overlays: [], confirm: null, target: null, cases: false });

export function flowReducer(f: Flow, e: FlowEvent): Flow {
  switch (e.type) {
    case 'play':
      return f.screen === 'title' && !f.overlays.length ? { ...f, screen: 'levels', cases: false } : f;
    case 'start':
      return f.screen === 'title' && !f.overlays.length ? { ...f, screen: 'opening', cases: false, target: e.target, run: f.run + 1 } : f;
    case 'hard':
      return f.screen === 'levels' ? { ...f, cases: true } : f;
    case 'choose':
      return f.screen === 'levels' && !f.overlays.length ? { ...f, screen: 'opening', target: e.target, run: f.run + 1 } : f;
    case 'doorDone':
      return f.screen === 'opening' ? { ...f, screen: 'game' } : f;
    case 'pause':
      return f.screen === 'game' && !f.overlays.length ? push(f, 'pause') : f;
    case 'open':
      if (f.screen === 'opening') return f;
      if (e.overlay === 'notebook' && f.screen !== 'game') return f;
      return push(f, e.overlay);
    case 'close':
      return f.overlays.length ? pop(f) : f;
    case 'escape':
      if (f.overlays.length) return pop(f);
      if (f.screen === 'game') return push(f, 'pause');
      if (f.screen === 'levels') return { ...f, screen: 'title', cases: false };
      if (f.screen === 'opening') return { ...f, screen: 'game' };
      return f;
    case 'blur':
      return f.screen === 'game' && !f.overlays.length ? push(f, 'pause') : f;
    case 'restart':
      if (f.screen !== 'game') return f;
      return e.progress ? { ...push(f, 'confirm'), confirm: 'restart' } : restarted(f);
    case 'leave':
      if (f.screen !== 'game') return f;
      return e.progress ? { ...push(f, 'confirm'), confirm: 'levels' } : left(f);
    case 'confirm':
      if (top(f) !== 'confirm') return f;
      return f.confirm === 'restart' ? restarted(f) : left(f);
    case 'win':
      return f.screen === 'game' ? { ...f, screen: 'victory', overlays: [], confirm: null } : f;
    case 'again':
      return f.screen === 'victory' ? { ...restarted(f), target: e.target } : f;
    case 'exitVictory':
      return f.screen === 'victory' ? left(f) : f;
  }
}
