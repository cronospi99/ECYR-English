/* What each clip of the tutorial shows, for the filming page only (scripts/conditionals-tutorial-film.html):
   the board it starts from, what happens at each second and where the camera looks. `at < 0` = before it starts. */
import type { Counts } from '../rules';
import type { Session } from '../session';
import type { SceneController, SceneEvent } from '../view';
import type * as Story from './story';
import type { ClipName } from './clips';

interface Tools {
  story: Pick<typeof Story, 'STORY' | 'SWEPT' | 'WON' | 'IMAGINED' | 'HARD' | 'MEDIUM'>;
  scene: SceneController;
  show: (s: Session, load?: Counts) => void;
  look: (place: string) => void;
  play: (e: SceneEvent extends infer E ? (E extends SceneEvent ? Omit<E, 'id'> : never) : never) => void;
}
export interface Recipe {
  /** The end melts into the beginning. */
  loop?: boolean;
  /** Seconds of the scene for each second of film. */
  speed?: number;
  /** Seconds the scene runs before the first picture. */
  warm?: number;
  steps: [at: number, run: (t: Tools) => void][];
}
/** When the board of a clip is set: as soon as its scene starts to run. */
export const BEFORE = -99;
const of = (x: number, y: number, z: number): Counts => ({ X: x, Y: y, Z: z });
const at = (s: Session, state: Session['state']): Session => ({ ...s, state });

export const RECIPES: Record<ClipName, Recipe> = {
  /** The fast river, the broken bridge and the people who wait. */
  river: { loop: true, warm: 8, steps: [[BEFORE, ({ show, story }) => show(story.STORY.start)]] },
  /** The gate comes down and the water calms. */
  gate: { steps: [
    [BEFORE, ({ show, story, look }) => { show(story.STORY.start); look('gate'); }],
    [0.7, ({ show, story }) => show(story.STORY.done)],
    [3.4, ({ look }) => look('all')],
  ] },
  /** The raft pushed into the fast river. */
  lost: { warm: 8, steps: [
    [BEFORE, ({ show, story }) => show(story.STORY.start)],
    [3, ({ show, story }) => show(at(story.STORY.start, story.SWEPT.state))],
  ] },
  /** Everybody waits on the near bank. */
  crew: { loop: true, steps: [[BEFORE, ({ show, story, look }) => { show(story.STORY.ready); look('near'); }]] },
  /** X and Z on the same raft. */
  fire: { steps: [
    [BEFORE, ({ show, story, look }) => { show(story.STORY.ready, story.STORY.pair); look('raft'); }],
    [0.9, ({ play, story }) => play({ type: 'mishap', kind: 'flare', load: story.STORY.pair, from: 0 })],
  ] },
  /** Who crosses gets on. */
  board: { speed: 1.25, steps: [
    [BEFORE, ({ show, story, look }) => { show(story.STORY.ready); look('raft'); }],
    [0.4, ({ show, story }) => show(story.STORY.ready, of(0, 1, 0))],
    [1.3, ({ show, story }) => show(story.STORY.ready, story.STORY.trips[0])],
  ] },
  /** One clean crossing, and somebody brings the raft back. */
  cross: { speed: 1.2, steps: [
    [BEFORE, ({ show, story }) => show(story.STORY.ready, story.STORY.trips[0])],
    [0.2, ({ show, story }) => show(story.STORY.over)],
    [2, ({ show, story }) => show(story.STORY.over, story.STORY.trips[1])],
    [3, ({ show, story }) => show(story.STORY.back)],
  ] },
  /** The stronger raft, only imagined. */
  imagine: { loop: true, steps: [
    [BEFORE, ({ show, story, scene, look }) => { show(story.MEDIUM); look('raft'); scene.setHolo(story.IMAGINED.shown.holo); }],
  ] },
  /** Back to the moment before the mistake. */
  rewind: { warm: 6, steps: [
    [BEFORE, ({ show, story }) => show(story.HARD.start)],
    [-5, ({ show, story }) => show(story.HARD.fell)], // it has to happen to be undone
    [1, ({ show, story }) => show(story.HARD.undone)],
  ] },
  /** Everybody is across. */
  win: { steps: [
    [BEFORE, ({ show, story, look }) => { show(at(story.STORY.ready, story.WON.state)); look('far'); }],
    [0.2, ({ scene }) => scene.celebrate?.()],
  ] },
};
