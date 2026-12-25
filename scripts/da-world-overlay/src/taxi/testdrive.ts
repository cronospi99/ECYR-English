/**
 * The minute of driving `?perf=1` measures: the cab on rails through every kind of district, at a
 * steady 16 m/s, half of it in the afternoon, a quarter at sunset and a quarter by night. The
 * car's physics still runs (it costs what it costs) but the route decides where it ends up.
 */
import { tour, wishMood } from './look';
import type { PerfRun } from '../core/perf';
import type { DayNight } from '../city/daynight';
import type { CarBody } from './car';
import type { TaxiMode } from './mode';

/** Junctions, as avenue and street numbers. */
const ROUTE: [number, number][] = [[1, -3], [1, 2], [-3, 2], [-3, -2], [3, -2], [3, 4], [0, 4], [0, -3], [5, -3], [5, 3], [2, 3], [2, 0]];
const SPEED = 16, STEP = 0.5, LANE = 2.2, BEND = 5;

/** The route as points every half metre: x, z. Lanes on the right, corners rounded. */
export function routePoints(node: (k: number, j: number) => { x: number; z: number }, route = ROUTE, lane = LANE, bend = BEND): Float32Array {
  const c = route.map(([k, j]) => node(k, j)), legs: { x: number; z: number; ex: number; ez: number; dx: number; dz: number }[] = [];
  for (let i = 0; i + 1 < c.length; i++) {
    const dx = c[i + 1].x - c[i].x, dz = c[i + 1].z - c[i].z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    legs.push({ x: c[i].x - uz * lane, z: c[i].z + ux * lane, ex: c[i + 1].x - uz * lane, ez: c[i + 1].z + ux * lane, dx: ux, dz: uz });
  }
  // consecutive legs are square to each other: they meet where one's x crosses the other's z
  for (let i = 0; i + 1 < legs.length; i++) { const a = legs[i], b = legs[i + 1]; const x = Math.abs(a.dx) > 0.5 ? b.x : a.x, z = Math.abs(a.dx) > 0.5 ? a.z : b.z; a.ex = b.x = x; a.ez = b.z = z; }
  const raw: number[] = [];
  legs.forEach((l, i) => {
    const n = legs[i + 1], from = i ? bend : 0, len = Math.hypot(l.ex - l.x, l.ez - l.z), to = n ? len - bend : len;
    for (let s = from; s < to; s += STEP) raw.push(l.x + l.dx * s, l.z + l.dz * s);
    if (n) for (let t = 0; t < 1; t += 0.06) { const q = 1 - t; raw.push(q * q * (l.ex - l.dx * bend) + 2 * q * t * l.ex + t * t * (l.ex + n.dx * bend), q * q * (l.ez - l.dz * bend) + 2 * q * t * l.ez + t * t * (l.ez + n.dz * bend)); }
  });
  const out: number[] = [raw[0], raw[1]]; let need = STEP;
  for (let i = 2; i < raw.length; i += 2) {
    let ax = raw[i - 2], az = raw[i - 1]; const bx = raw[i], bz = raw[i + 1]; let d = Math.hypot(bx - ax, bz - az);
    while (d >= need) { const k = need / d; ax += (bx - ax) * k; az += (bz - az) * k; out.push(ax, az); d -= need; need = STEP; }
    need -= d;
  }
  return new Float32Array(out);
}
/** Where `metres` along the route is, and which way it points. Writes into `at`. */
export function along(p: Float32Array, metres: number, at: { x: number; z: number; yaw: number }): void {
  const n = p.length / 2, f = Math.max(0, Math.min(n - 2.01, metres / STEP)), i = Math.floor(f), k = f - i;
  at.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k; at.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k;
  const j = Math.min(n - 1, i + 3), h = Math.max(0, i - 2);
  at.yaw = Math.atan2(p[j * 2] - p[h * 2], p[j * 2 + 1] - p[h * 2 + 1]);
}
/** (On the taxi's page the look has its own hours: rain at night, the heaviest, then dusk and sun.) */
export const hourAt = (t: number): number => (t < 30 ? 16.2 : t < 45 ? 18.7 : 22.5);

export function testDrive(taxi: TaxiMode, clock: DayNight): PerfRun {
  let path: Float32Array | null = null, t = 0;
  const at = { x: 0, z: 0, yaw: 0 };
  const rail = (_dt: number, car: CarBody): void => {
    if (!path) return;
    along(path, t * SPEED, at);
    car.x = at.x; car.z = at.z; car.yaw = at.yaw; car.vx = Math.sin(at.yaw) * SPEED; car.vz = Math.cos(at.yaw) * SPEED;
  };
  return {
    name: 'taxi-route-1',
    start() { path = null; t = 0; tour(['rainy', 'dusk', 'clear']); taxi.startTest(rail); },
    ready() {
      const w = taxi.testWorld;
      if (!w) return false;
      path ??= routePoints((k, j) => w.nodeAt(k, j));
      return true;
    },
    tick(now) { t = now; clock.hours = hourAt(now); wishMood(now < 30 ? 'rainy' : now < 45 ? 'dusk' : 'clear'); },
    stop() { tour([]); taxi.endTest(); },
  };
}
