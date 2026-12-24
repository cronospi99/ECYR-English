/** The minute of walking `?perf=1` measures: along the pavements of four streets, afternoon, sunset and night. */
import type { PerfRun } from '../core/perf';
import { HROADS, ROAD_W, SIDEWALK_W, VROADS } from '../city/layout';
import { along, hourAt, routePoints } from '../taxi/testdrive';

const SPEED = 3.4;

export function testWalk(o: { play(): void; rest(): void; goTo(x: number, z: number, facing: number): void; place(x: number, z: number, facing: number): void; setHour(h: number): void }): PerfRun {
  const out = ROAD_W / 2 + SIDEWALK_W / 2;
  // (the pavement to the right of each street's centre line)
  const path = routePoints((k, j) => ({ x: VROADS[k].cols[0] + ROAD_W / 2, z: HROADS[j].rows[0] + ROAD_W / 2 }), [[0, 0], [2, 0], [2, 2], [1, 2], [1, 3], [3, 3], [3, 1], [0, 1]], out, 1.6);
  const at = { x: 0, z: 0, yaw: 0 };
  let ready = false;
  return {
    name: 'walk-route-1',
    start() { ready = false; o.play(); along(path, 0, at); o.goTo(at.x, at.z, at.yaw); ready = true; },
    ready: () => ready,
    tick(t) { along(path, t * SPEED, at); o.setHour(hourAt(t)); o.place(at.x, at.z, at.yaw); },
    stop() { o.rest(); },
  };
}
