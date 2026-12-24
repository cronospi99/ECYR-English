/** "Where Is It?" · Buscar personas — entrada del trozo perezoso: prepara una ronda completa. */
import { sceneOf, type SceneDef } from '../engine';
import type { Bodies } from './bodies';
import { Planner } from './plan';
import { buildPeopleRound, type Level, type PeopleRound } from './questions';
import { peopleScene, sceneDefOf } from './scenes';

export interface Plan extends PeopleRound { def: SceneDef }
let last: { id: string; planner: Planner } | null = null;

export async function planRound(room: string, level: Level, seed: number): Promise<Plan> {
  const s = peopleScene(room), base = sceneOf(room);
  if (!s || !base) throw new Error(`sin lugar: ${room}`);
  const bodies = (await import('./bodies.json')).default as unknown as Bodies;
  if (last?.id !== room) last = { id: room, planner: new Planner(s, bodies) };
  return { ...buildPeopleRound(last.planner, level, seed), def: sceneDefOf(s, base) };
}
