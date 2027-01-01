/* What each clip of the tutorial shows, for the filming page only (scripts/conditionals-tutorial-film.html):
   the board it starts from, what happens at each second and where the camera looks. `at < 0` = before it starts. */
import type { Counts } from '../rules';
import type { Session } from '../session';
import type { SceneController, SceneEvent } from '../view';
import type * as Story from './story';

interface Tools {
  story: Pick<typeof Story, 'STORY' | 'SWEPT' | 'WON' | 'IMAGINED' | 'HARD' | 'MEDIUM'>;
  scene: SceneController;
  show: (s: Session, load?: Counts) => void;
  look: (place: string) => void;
  play: (e: SceneEvent extends infer E ? (E extends SceneEvent ? Omit<E, 'id'> : never) : never) => void;
}
export interface Recipe {
  /** Seconds of film. */
  seconds: number;
  /** The end melts into the beginning. */
  loop?: boolean;
  /** Seconds of the scene for each second of film. */
  speed?: number;
  /** Seconds the scene runs before the first picture. */
  warm?: number;
  steps: [at: number, run: (t: Tools) => void][];
}
const of = (x: number, y: number, z: number): Counts => ({ X: x, Y: y, Z: z });
const at = (s: Session, state: Session['state']): Session => ({ ...s, state });

export const RECIPES = {
  /** The fast river, the broken bridge and the people who wait. */
  river: { seconds: 6, loop: true, steps: [[-1, ({ show, story }) => show(story.STORY.start)]] },
  /** The gate comes down and the water calms. */
  gate: { seconds: 6, steps: [
    [-1, ({ show, story, look }) => { show(story.STORY.start); look('gate'); }],
    [0.3, ({ show, story }) => show(story.STORY.done)],
    [3.2, ({ look }) => look('all')],
  ] },
  /** The raft pushed into the fast river. */
  lost: { seconds: 4.5, steps: [
    [-1, ({ show, story }) => show(story.STORY.start)],
    [0.5, ({ show, story }) => show(at(story.STORY.start, story.SWEPT.state))],
  ] },
  /** X and Z on the same raft. */
  fire: { seconds: 4, steps: [
    [-1, ({ show, story, look }) => { show(story.STORY.ready, story.STORY.pair); look('raft'); }],
    [1.5, ({ play, story }) => play({ type: 'mishap', kind: 'flare', load: story.STORY.pair, from: 0 })],
  ] },
  /** Who crosses gets on. */
  board: { seconds: 4, speed: 1.25, steps: [
    [-1, ({ show, story, look }) => { show(story.STORY.ready); look('near'); }],
    [0.3, ({ show, story }) => show(story.STORY.ready, of(0, 1, 0))],
    [1.5, ({ show, story }) => show(story.STORY.ready, story.STORY.trips[0])],
  ] },
  /** One clean crossing, and somebody brings the raft back. */
  cross: { seconds: 8, speed: 1.2, steps: [
    [-1, ({ show, story }) => show(story.STORY.ready, story.STORY.trips[0])],
    [0.3, ({ show, story }) => show(story.STORY.over)],
    [4.4, ({ show, story }) => show(story.STORY.over, story.STORY.trips[1])],
    [6, ({ show, story }) => show(story.STORY.back)],
  ] },
  /** The stronger raft, only imagined. */
  imagine: { seconds: 4, loop: true, steps: [
    [-1, ({ show, story, scene, look }) => { show(story.MEDIUM); look('raft'); scene.setHolo(story.IMAGINED.shown.holo); }],
  ] },
  /** Back to the moment before the mistake. */
  rewind: { seconds: 3.5, steps: [
    [-1, ({ show, story }) => show(story.HARD.fell)],
    [0.5, ({ show, story }) => show(story.HARD.undone)],
  ] },
  /** Everybody is across. */
  win: { seconds: 5, steps: [
    [-1, ({ show, story, look }) => { show(at(story.STORY.ready, story.WON.state)); look('far'); }],
    [0.2, ({ scene }) => scene.celebrate?.()],
  ] },
} satisfies Record<string, Recipe>;
export type ClipName = keyof typeof RECIPES;

